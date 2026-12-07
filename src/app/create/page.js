"use client";
import { useState, useEffect } from "react";
import { useWeb3 } from "../../context/Web3Context";
import { ethers } from "ethers";
import { uploadToIPFS } from "../../utils/ipfs";
import toast from "react-hot-toast";
import NexusERC1155ABI from "../../contracts/NexusERC1155ABI.json";
import { NFT_CONTRACT_ADDRESS } from "../../contracts/contractConfig";
import { useRouter } from "next/navigation";
import axios from "axios";

export default function CreateNFT() {
  const { signer, account } = useWeb3();
  const router = useRouter();
  
  const [form, setForm] = useState({ name: "", description: "", royalty: "0", supply: "1" });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [isMinting, setIsMinting] = useState(false);
  const [isDealer, setIsDealer] = useState(false);
  const [loadingRole, setLoadingRole] = useState(true);
  
  // Dealer Stats & Request State
  const [dealerRequest, setDealerRequest] = useState(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const [soldCount, setSoldCount] = useState(0);
  const [royaltyLocked, setRoyaltyLocked] = useState(false);

  useEffect(() => {
    const checkDealer = async () => {
      if (!account) {
        setLoadingRole(false);
        return;
      }
      try {
        const ethProvider = new ethers.BrowserProvider(window.ethereum);
        const contract = new ethers.Contract(NFT_CONTRACT_ADDRESS, NexusERC1155ABI.abi, ethProvider);
        const dealerRole = ethers.keccak256(ethers.toUtf8Bytes("DEALER_ROLE"));
        const hasRole = await contract.hasRole(dealerRole, account);
        setIsDealer(hasRole);
        
        if (!hasRole) {
          // Check if there is a pending request
          const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/dealer-requests/${account}`);
          if (res.data.request) {
            setDealerRequest(res.data.request);
          }
        } else {
          // Dealer is approved, fetch their sales stats
          const salesRes = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/dealer-sales/${account}`);
          const totalSold = salesRes.data.soldCount || 0;
          setSoldCount(totalSold);
          
          if (totalSold >= 50) {
            setForm(prev => ({ ...prev, royalty: "2" }));
            setRoyaltyLocked(true);
          } else {
            setForm(prev => ({ ...prev, royalty: "0" }));
            setRoyaltyLocked(true);
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingRole(false);
      }
    };
    checkDealer();
  }, [account]);

  const requestDealerStatus = async () => {
    try {
      setIsRequesting(true);
      const res = await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/request-dealer`, { address: account });
      setDealerRequest(res.data.request);
      toast.success("Dealer request submitted successfully!");
    } catch (e) {
      console.error(e);
      toast.error(e.response?.data?.error || "Failed to submit request");
    } finally {
      setIsRequesting(false);
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
    }
  };

  const handleUploadAndMint = async (e) => {
    e.preventDefault();
    if (!account || !signer) return toast.error("Please connect your wallet first!");
    if (!file || !form.name || !form.description) return toast.error("Please fill all fields and select an image!");

    const royaltyValue = parseFloat(form.royalty);
    if (isNaN(royaltyValue) || royaltyValue < 0 || royaltyValue > 10) {
      return toast.error("Royalty must be between 0% and 10%");
    }
    
    const supplyValue = parseInt(form.supply);
    if (isNaN(supplyValue) || supplyValue < 1) {
      return toast.error("Supply must be at least 1");
    }

    setIsMinting(true);
    const toastId = toast.loading("Uploading image to IPFS...");

    try {
      // 1. Upload Image to Pinata
      const imageURI = await uploadToIPFS(file);
      
      toast.loading("Uploading metadata to IPFS...", { id: toastId });
      
      // 2. Create Metadata JSON
      const metadata = {
        name: form.name,
        description: form.description,
        image: imageURI,
        royalty: royaltyValue
      };
      
      // 3. Upload Metadata to Pinata
      const metadataBlob = new Blob([JSON.stringify(metadata)], { type: "application/json" });
      const metadataFile = new File([metadataBlob], "metadata.json", { type: "application/json" });
      const tokenURI = await uploadToIPFS(metadataFile);

      toast.loading("Please confirm the transaction in MetaMask...", { id: toastId });

      // 4. Mint NFT on Smart Contract
      const contract = new ethers.Contract(NFT_CONTRACT_ADDRESS, NexusERC1155ABI.abi, signer);
      
      // Convert royalty % to basis points (e.g., 5% -> 500)
      const royaltyFraction = Math.floor(royaltyValue * 100); 
      
      const tx = await contract.mint(tokenURI, supplyValue, royaltyFraction);
      await tx.wait();

      toast.success("NFT successfully minted!", { id: toastId });
      
      router.push('/my-nfts');

    } catch (error) {
      console.error("Minting error:", error);
      toast.error(error.reason || error.message || "Failed to mint NFT", { id: toastId });
    } finally {
      setIsMinting(false);
    }
  };

  if (loadingRole) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isDealer) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <div className="text-6xl mb-4">🔒</div>
        <h1 className="text-3xl font-bold text-white mb-2">Dealership Required</h1>
        <p className="text-gray-400">Only approved dealers can mint new NFTs on this marketplace.</p>
        
        {!dealerRequest || dealerRequest.status !== "pending" ? (
          <button 
            onClick={requestDealerStatus}
            disabled={isRequesting}
            className="mt-6 px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 rounded-xl font-bold text-white shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50"
          >
            {isRequesting ? "Submitting..." : "Request Dealer Access"}
          </button>
        ) : (
          <div className="mt-6 px-8 py-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
            <p className="text-yellow-400 font-bold flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              Your request is pending admin approval.
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto mt-10 px-4 mb-20">
      <h2 className="text-4xl font-black mb-2 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">Create New NFT</h2>
      <p className="text-gray-400 mb-8">Mint your digital asset with multiple copies (ERC-1155).</p>

      {/* Dealer Progress Banner */}
      <div className="mb-6 p-4 rounded-xl bg-gray-900/50 border border-gray-700 flex items-center justify-between">
        <div>
          <h3 className="text-white font-bold mb-1">Dealer Status</h3>
          <p className="text-gray-400 text-sm">Total NFTs Sold: <span className="text-blue-400 font-bold">{soldCount}</span></p>
        </div>
        <div className="text-right">
          {soldCount >= 50 ? (
            <span className="bg-green-500/20 text-green-400 px-3 py-1 rounded-full text-xs font-bold border border-green-500/30">2% Royalty Unlocked</span>
          ) : (
            <span className="bg-yellow-500/20 text-yellow-400 px-3 py-1 rounded-full text-xs font-bold border border-yellow-500/30">Sell 50 NFTs to unlock 2% Royalty ({50 - soldCount} left)</span>
          )}
        </div>
      </div>

      <form onSubmit={handleUploadAndMint} className="bg-gray-800/80 p-8 rounded-3xl border border-gray-700 shadow-xl backdrop-blur-sm flex flex-col md:flex-row gap-10">
        
        {/* Left Side: Image Upload */}
        <div className="w-full md:w-1/3 flex flex-col">
          <p className="text-sm font-bold text-gray-400 mb-3 uppercase tracking-wider">Artwork</p>
          <div className="flex-1 min-h-[300px] border-2 border-dashed border-gray-600 rounded-2xl flex flex-col items-center justify-center relative overflow-hidden bg-gray-900/50 hover:bg-gray-900 transition-colors cursor-pointer group">
            {preview ? (
              <img src={preview} alt="Preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-6">
                <svg className="w-12 h-12 text-gray-500 mx-auto mb-3 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                <p className="text-gray-400 text-sm font-medium">Click to upload image</p>
                <p className="text-gray-500 text-xs mt-1">PNG, JPG, GIF up to 10MB</p>
              </div>
            )}
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleFileChange} 
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              required
            />
          </div>
        </div>

        {/* Right Side: Details */}
        <div className="w-full md:w-2/3 flex flex-col gap-6">
          <div>
            <label className="block text-sm font-bold text-gray-400 mb-2 uppercase tracking-wider">Name</label>
            <input 
              type="text" 
              value={form.name}
              onChange={(e) => setForm({...form, name: e.target.value})}
              className="w-full p-4 bg-gray-900 border border-gray-700 rounded-xl text-white outline-none focus:border-blue-500 transition-colors font-semibold"
              placeholder="e.g. CryptoPunk #1234"
              required
            />
          </div>

          <div className="flex-1">
            <label className="block text-sm font-bold text-gray-400 mb-2 uppercase tracking-wider">Description</label>
            <textarea 
              value={form.description}
              onChange={(e) => setForm({...form, description: e.target.value})}
              className="w-full p-4 bg-gray-900 border border-gray-700 rounded-xl text-white outline-none focus:border-blue-500 transition-colors resize-none h-full min-h-[150px]"
              placeholder="Provide a detailed description of your item..."
              required
            ></textarea>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-400 mb-2 uppercase tracking-wider">Copies (Supply)</label>
              <input 
                type="number" 
                min="1"
                value={form.supply}
                onChange={(e) => setForm({...form, supply: e.target.value})}
                className="w-full p-4 bg-gray-900 border border-gray-700 rounded-xl text-white outline-none focus:border-blue-500 transition-colors font-semibold"
                placeholder="e.g. 100"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-400 mb-2 uppercase tracking-wider">Royalty (%)</label>
              <input 
                type="number" 
                step="0.1"
                min="0"
                max="10"
                value={form.royalty}
                onChange={(e) => !royaltyLocked && setForm({...form, royalty: e.target.value})}
                disabled={royaltyLocked}
                className={`w-full p-4 bg-gray-900 border border-gray-700 rounded-xl text-white outline-none focus:border-blue-500 transition-colors font-semibold ${royaltyLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                placeholder="e.g. 5"
                required
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isMinting || !account}
            className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 rounded-xl font-black text-white shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2 mt-2"
          >
            {isMinting ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                Minting...
              </>
            ) : "Mint NFT"}
          </button>
        </div>
      </form>
    </div>
  );
}
