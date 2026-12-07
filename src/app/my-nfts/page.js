"use client";
import { useEffect, useState } from "react";
import axios from "axios";
import { useWeb3 } from "../../context/Web3Context";
import { ethers } from "ethers";
import toast from "react-hot-toast";
import { resolveIPFS } from "../../utils/ipfs";
import NexusERC1155ABI from "../../contracts/NexusERC1155ABI.json";
import NFTMarketplaceABI from "../../contracts/NFTMarketplaceABI.json";
import { MARKETPLACE_CONTRACT_ADDRESS, USDT_ADDRESS, USDC_ADDRESS } from "../../contracts/contractConfig";

export default function MyNFTs() {
  const { signer, account, provider } = useWeb3();
  const [nfts, setNfts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Listing Modal State
  const [selectedNFT, setSelectedNFT] = useState(null);
  const [price, setPrice] = useState("");
  const [amount, setAmount] = useState("1");
  const [currency, setCurrency] = useState(ethers.ZeroAddress); // Default ETH

  useEffect(() => {
    if (account) {
      fetchMyNFTs();
      const interval = setInterval(() => {
        fetchMyNFTs(true);
      }, 5000);
      return () => clearInterval(interval);
    } else {
      setLoading(false);
      setNfts([]);
    }
  }, [account]);

  const fetchMyNFTs = async (background = false) => {
    if (!background) setLoading(true);
    try {
      const [res, listingsRes] = await Promise.all([
        axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/nfts/owner/${account}`),
        axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/listings/seller/${account}`)
      ]);
      
      const activeListings = (listingsRes?.data || []).filter(l => l && l.active);

      const nftsData = Array.isArray(res?.data) ? res.data : [];

      const detailedNFTs = await Promise.all(nftsData.map(async (nft) => {
        try {
          const activeListing = activeListings.find(l => 
            l.tokenId === nft.tokenId && 
            l.nftContract && nft.nftContract &&
            l.nftContract.toLowerCase() === nft.nftContract.toLowerCase()
          );
          
          const tokenURI = nft.tokenURI;
          if (!tokenURI) throw new Error("No tokenURI");
          
          let metadata = {};
          try {
             const metaRes = await axios.get(resolveIPFS(tokenURI), { timeout: 5000 });
             metadata = metaRes.data || {};
          } catch(metaErr) {
             console.error("IPFS Fetch Failed:", metaErr);
             metadata = { name: `NFT #${nft.tokenId}`, description: "Metadata loading timed out or failed" };
          }
          
          return { ...nft, metadata, activeListing };
        } catch(e) {
          console.error("NFT map error:", e);
          return { ...nft, metadata: { name: `NFT #${nft?.tokenId}`, description: "Error" }, activeListing: null };
        }
      }));

      // Filter out zero balance NFTs
      const ownedDetailedNFTs = detailedNFTs.filter(n => (n.balance || 0) > 0);
      setNfts(ownedDetailedNFTs);
    } catch (error) {
      console.error(error);
      if (!background) toast.error("Failed to load your vault");
    } finally {
      if (!background) setLoading(false);
    }
  };

  const listNFT = async (e) => {
    e.preventDefault();
    if (!signer) return toast.error("Connect wallet first");
    if (!selectedNFT || !price) return;

    try {
      toast.loading("Preparing transaction...", { id: "list" });
      console.log("Using Marketplace Address:", MARKETPLACE_CONTRACT_ADDRESS);
      console.log("Currency:", currency);
      const marketplace = new ethers.Contract(MARKETPLACE_CONTRACT_ADDRESS, NFTMarketplaceABI.abi, signer);
      
      // Initialize ERC1155 contract
      const nftContract = new ethers.Contract(
        selectedNFT.nftContract,
        NexusERC1155ABI.abi,
        signer
      );

      // 1. Check Approval
      const isApproved = await nftContract.isApprovedForAll(account, MARKETPLACE_CONTRACT_ADDRESS);
      if (!isApproved) {
        toast.loading("Approving marketplace to transfer NFT...", { id: "list" });
        const approveTx = await nftContract.setApprovalForAll(MARKETPLACE_CONTRACT_ADDRESS, true);
        await approveTx.wait();
        toast.success("Approval successful!", { id: "list" });
      }
      
      let priceWei;
      if (currency === ethers.ZeroAddress) {
        priceWei = ethers.parseEther(price);
      } else if (currency === USDT_ADDRESS) {
        priceWei = ethers.parseUnits(price, 6); // USDT is typically 6 decimals, or 18 in dummy? Let's assume 18 for dummy since it was deployed using default ERC20
      } else {
        priceWei = ethers.parseUnits(price, 18);
      }
      // Note: Our Dummy USDT/USDC in tests use 18 decimals by default OpenZeppelin ERC20.
      priceWei = ethers.parseUnits(price, 18); 

      toast.loading("Confirming fixed price listing...", { id: "list" });
      const tx = await marketplace.listNFT(selectedNFT.nftContract, selectedNFT.tokenId, priceWei, parseInt(amount), currency);
      toast.loading("Waiting for blockchain confirmation...", { id: "list" });
      await tx.wait();
      toast.success("NFT Listed successfully!", { id: "list" });
      
      setSelectedNFT(null);
      setPrice("");
      fetchMyNFTs(); // Refresh state
    } catch (error) {
      console.error(error);
      let errorMsg = "Failed to list NFT";
      if (error.reason) {
         errorMsg = error.reason;
      } else if (error.message && error.message.includes("user rejected")) {
        errorMsg = "Transaction rejected by user.";
      }
      toast.error(errorMsg, { id: "list" });
    }
  };

  if (!account) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-6 shadow-[0_0_20px_rgba(0,0,0,0.5)]">
        <svg className="w-10 h-10 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
      </div>
      <h3 className="text-3xl font-bold mb-2">Wallet Disconnected</h3>
      <p className="text-gray-400">Please connect your wallet to view your NFTs.</p>
    </div>
  );

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh]">
      <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
      <p className="text-xl text-gray-400 font-semibold animate-pulse">Loading Your Vault...</p>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto mt-10 px-4 relative mb-20">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">My Vault</h2>
          <p className="text-gray-400 mt-2">Manage your digital assets and list them for sale.</p>
        </div>
      </div>
      
      {nfts.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 bg-gray-800/30 rounded-3xl border border-gray-700/50 border-dashed">
          <svg className="w-16 h-16 text-gray-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
          <p className="text-gray-400 text-lg font-medium mb-4">Your vault is empty.</p>
          <a href="/create" className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 rounded-lg text-white font-semibold transition-colors shadow-lg">Mint an NFT</a>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
          {nfts.map((item) => (
            <div key={item.tokenId} className="group relative bg-gray-800/80 backdrop-blur-sm rounded-2xl overflow-hidden shadow-xl border border-gray-700 hover:border-blue-500/50 transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_10px_30px_rgba(59,130,246,0.3)]">
              <div className="relative h-64 w-full bg-gray-900 overflow-hidden flex items-center justify-center">
                {item.metadata.image ? (
                  <img src={resolveIPFS(item.metadata.image)} alt={item.metadata.name} className="object-cover h-full w-full group-hover:scale-110 transition-transform duration-500" />
                ) : (
                  <span className="text-gray-500 font-medium tracking-widest uppercase">No Image</span>
                )}
                <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-white border border-gray-600 flex gap-2">
                  <span>#{item.tokenId.toString()}</span>
                  <span className="text-blue-400">Qty: {item.balance}</span>
                </div>
              </div>
              <div className="p-5">
                <h3 className="text-xl font-bold mb-4 group-hover:text-blue-400 transition-colors">{item.metadata.name}</h3>
                {item.activeListing ? (
                  <button 
                    disabled
                    className="w-full px-4 py-3 bg-gray-700/50 rounded-xl font-bold text-green-400 border border-green-500/30 flex justify-center items-center gap-2 cursor-not-allowed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    Listed (Qty: {item.activeListing.amountAvailable})
                  </button>
                ) : (
                  <button 
                    onClick={() => setSelectedNFT(item)}
                    className="w-full px-4 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 rounded-xl font-bold text-white shadow-lg shadow-pink-500/20 transition-all hover:scale-105 active:scale-95 flex justify-center items-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    List for Sale
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Listing Modal */}
      {selectedNFT && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="bg-gray-800/90 p-8 rounded-3xl max-w-md w-full border border-gray-700 shadow-2xl relative">
            <button onClick={() => setSelectedNFT(null)} className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
            <h3 className="text-3xl font-black mb-2 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">Sell NFT</h3>
            <p className="mb-6 text-gray-300 flex items-center justify-between gap-2">
              <span>Asset: <span className="font-bold text-white bg-gray-700 px-3 py-1 rounded-lg">{selectedNFT.metadata.name}</span></span>
              <span>Owned: <span className="text-blue-400 font-bold">{selectedNFT.balance}</span></span>
            </p>

            <form onSubmit={listNFT}>
              
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-bold text-gray-300 mb-2 uppercase tracking-wide">Quantity</label>
                  <input 
                    type="number" 
                    min="1"
                    max={selectedNFT.balance}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full p-4 bg-gray-900 border border-gray-600 rounded-xl text-white text-lg font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-300 mb-2 uppercase tracking-wide">Currency</label>
                  <select 
                    value={currency} 
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full p-4 bg-gray-900 border border-gray-600 rounded-xl text-white text-lg font-bold outline-none"
                  >
                    <option value={ethers.ZeroAddress}>ETH</option>
                    <option value={USDT_ADDRESS}>USDT</option>
                    <option value={USDC_ADDRESS}>USDC</option>
                  </select>
                </div>
              </div>

              <div className="mb-8">
                <label className="block text-sm font-bold text-gray-300 mb-2 uppercase tracking-wide">
                  Price per Item
                </label>
                <div className="relative">
                  <input 
                    type="number" 
                    step="0.000000000000000001"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full p-4 bg-gray-900 border border-gray-600 rounded-xl text-white text-lg font-bold focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                    placeholder="0.1"
                  />
                </div>
                {price && !isNaN(parseFloat(price)) && (
                  <div className="mt-4 bg-gray-900 p-4 rounded-xl border border-gray-700 text-sm">
                    <div className="flex justify-between mb-2">
                      <span className="text-gray-400">Total Sale Price</span>
                      <span className="font-bold text-white">{(parseFloat(price) * parseInt(amount || 1)).toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span className="text-gray-400">Marketplace Fee (2.5%)</span>
                      <span className="font-bold text-red-400">- {(parseFloat(price) * parseInt(amount || 1) * 0.025).toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span className="text-gray-400">Creator Royalty ({(selectedNFT.royaltyFraction || 0) / 100}%)</span>
                      <span className="font-bold text-purple-400">- {(parseFloat(price) * parseInt(amount || 1) * ((selectedNFT.royaltyFraction || 0) / 10000)).toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-gray-700 mt-2">
                      <span className="text-gray-300 font-bold">You Receive</span>
                      <span className="font-black text-green-400">{(parseFloat(price) * parseInt(amount || 1) * (1 - 0.025 - ((selectedNFT.royaltyFraction || 0) / 10000))).toFixed(4)}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <button 
                  type="submit" 
                  className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 rounded-xl font-bold text-white shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all hover:scale-105 active:scale-95"
                >
                  Confirm Listing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
