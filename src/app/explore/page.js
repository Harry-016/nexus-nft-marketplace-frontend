"use client";
import { useEffect, useState } from "react";
import axios from "axios";
import { useWeb3 } from "../../context/Web3Context";
import { ethers } from "ethers";
import toast from "react-hot-toast";
import { resolveIPFS } from "../../utils/ipfs";
import NFTMarketplaceABI from "../../contracts/NFTMarketplaceABI.json";
import ERC20ABI from "../../contracts/ERC20ABI.json";
import { MARKETPLACE_CONTRACT_ADDRESS, USDT_ADDRESS, USDC_ADDRESS } from "../../contracts/contractConfig";

export default function Explore() {
  const { signer, account } = useWeb3();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Buy Modal State
  const [selectedListing, setSelectedListing] = useState(null);
  const [buyAmount, setBuyAmount] = useState("1");

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      fetchData(true);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async (background = false) => {
    if (!background) setLoading(true);
    try {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/listings`);
      const detailedListings = await Promise.all(res.data.listings.map(async (listing) => {
        try {
          const tokenURI = listing.nft?.tokenURI;
          if (!tokenURI) throw new Error("No tokenURI");
          const metaRes = await axios.get(resolveIPFS(tokenURI), { timeout: 5000 });
          return { ...listing, metadata: metaRes.data };
        } catch(e) {
          return { ...listing, metadata: { name: `NFT #${listing.tokenId}`, description: "Metadata loading timed out or failed" } };
        }
      }));
      setListings(detailedListings);
    } catch (error) {
      console.error(error);
      if (!background) toast.error("Failed to load marketplace data");
    } finally {
      if (!background) setLoading(false);
    }
  };

  const getCurrencySymbol = (address) => {
    if (!address || address === ethers.ZeroAddress) return "ETH";
    if (address.toLowerCase() === USDT_ADDRESS.toLowerCase()) return "USDT";
    if (address.toLowerCase() === USDC_ADDRESS.toLowerCase()) return "USDC";
    return "TOKEN";
  };

  const executeBuy = async (e) => {
    e.preventDefault();
    if (!signer) return toast.error("Connect wallet first");
    if (!selectedListing) return;
    
    if (selectedListing.seller.toLowerCase() === account?.toLowerCase()) {
      return toast.error("You cannot buy your own listing");
    }

    try {
      toast.loading("Preparing transaction...", { id: "buy" });
      const contract = new ethers.Contract(MARKETPLACE_CONTRACT_ADDRESS, NFTMarketplaceABI.abi, signer);
      
      const qty = parseInt(buyAmount);
      if (qty < 1 || qty > selectedListing.amountAvailable) {
         return toast.error("Invalid quantity", { id: "buy" });
      }

      // Calculate total price in BigInt
      // pricePerItem is stored as string in DB from the contract
      const pricePerItem = BigInt(selectedListing.pricePerItem);
      const totalPrice = pricePerItem * BigInt(qty);

      if (selectedListing.currency === ethers.ZeroAddress) {
        // ETH Payment
        const tx = await contract.buyNFT(selectedListing.listingId, qty, { value: totalPrice });
        toast.loading("Waiting for blockchain confirmation...", { id: "buy" });
        await tx.wait();
      } else {
        // ERC-20 Payment
        const erc20 = new ethers.Contract(selectedListing.currency, ERC20ABI.abi, signer);
        
        // Check allowance
        toast.loading("Checking ERC-20 Allowance...", { id: "buy" });
        const allowance = await erc20.allowance(account, MARKETPLACE_CONTRACT_ADDRESS);
        
        if (allowance < totalPrice) {
          toast.loading(`Approving ${getCurrencySymbol(selectedListing.currency)} spending (1-time)...`, { id: "buy" });
          // Infinite approval
          const approveTx = await erc20.approve(MARKETPLACE_CONTRACT_ADDRESS, ethers.MaxUint256);
          await approveTx.wait();
          toast.success("Approval granted!", { id: "buy" });
        }

        toast.loading("Executing purchase transaction...", { id: "buy" });
        const tx = await contract.buyNFT(selectedListing.listingId, qty);
        toast.loading("Waiting for blockchain confirmation...", { id: "buy" });
        await tx.wait();
      }
      
      toast.success("Purchase successful!", { id: "buy" });
      setSelectedListing(null);
      setBuyAmount("1");
      fetchData(); // Refresh
    } catch (error) {
      console.error(error);
      toast.error(error.reason || "Purchase failed", { id: "buy" });
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh]">
      <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
      <p className="text-xl text-gray-400 font-semibold animate-pulse">Loading Marketplace...</p>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto mt-10 px-4 mb-20">
      <div className="flex justify-between items-center mb-12">
        <div>
          <h2 className="text-5xl font-black mb-2 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400 drop-shadow-lg">Explore Collection</h2>
          <p className="text-gray-400 mt-2">Discover and collect unique digital assets.</p>
        </div>
      </div>

      {listings.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 bg-gray-800/30 rounded-3xl border border-gray-700/50 border-dashed">
          <svg className="w-16 h-16 text-gray-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <p className="text-gray-400 text-lg font-medium">No active listings right now.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
          {listings.map((item) => (
            <div key={item.listingId} className="group relative bg-gray-800/80 backdrop-blur-sm rounded-2xl overflow-hidden shadow-xl border border-gray-700 hover:border-purple-500/50 transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_10px_30px_rgba(147,51,234,0.3)]">
              <div className="relative h-64 w-full bg-gray-900 overflow-hidden flex items-center justify-center">
                {item.metadata.image ? (
                  <img src={resolveIPFS(item.metadata.image)} alt={item.metadata.name} className="object-cover h-full w-full group-hover:scale-110 transition-transform duration-500" />
                ) : (
                  <span className="text-gray-500 font-medium tracking-widest uppercase">No Image</span>
                )}
                <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-white border border-gray-600 flex gap-2">
                  <span>#{item.tokenId.toString()}</span>
                  <span className="text-blue-400">Qty: {item.amountAvailable}</span>
                </div>
              </div>
              <div className="p-5">
                <h3 className="text-xl font-bold mb-1 group-hover:text-purple-400 transition-colors">{item.metadata.name}</h3>
                <p className="text-sm text-gray-400 mb-4 line-clamp-2 leading-relaxed">{item.metadata.description}</p>
                <div className="pt-4 border-t border-gray-700/50 flex justify-between items-end mt-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1 uppercase font-bold tracking-wider">Price</p>
                    <div className="flex items-center gap-1.5">
                      <p className="font-extrabold text-lg text-white">
                        {ethers.formatUnits(item.pricePerItem, 18)} {getCurrencySymbol(item.currency)}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedListing(item)}
                    className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 rounded-xl font-bold text-white shadow-lg shadow-purple-500/20 transition-all hover:scale-105 active:scale-95"
                  >
                    Buy
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Buy Modal */}
      {selectedListing && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="bg-gray-800/90 p-8 rounded-3xl max-w-md w-full border border-gray-700 shadow-2xl relative">
            <button onClick={() => setSelectedListing(null)} className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
            <h3 className="text-3xl font-black mb-2 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">Complete Purchase</h3>
            
            <div className="mb-6 bg-gray-900 p-4 rounded-xl border border-gray-700">
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-400">NFT</span>
                <span className="font-bold text-white">{selectedListing.metadata.name}</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-400">Price per item</span>
                <span className="font-bold text-blue-400">{ethers.formatUnits(selectedListing.pricePerItem, 18)} {getCurrencySymbol(selectedListing.currency)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400">Available Qty</span>
                <span className="font-bold text-white">{selectedListing.amountAvailable}</span>
              </div>
            </div>

            <form onSubmit={executeBuy}>
              <div className="mb-6">
                <label className="block text-sm font-bold text-gray-300 mb-2 uppercase tracking-wide">Quantity to Buy</label>
                <input 
                  type="number" 
                  min="1"
                  max={selectedListing.amountAvailable}
                  required
                  value={buyAmount}
                  onChange={(e) => setBuyAmount(e.target.value)}
                  className="w-full p-4 bg-gray-900 border border-gray-600 rounded-xl text-white text-lg font-bold outline-none"
                />
              </div>

              <div className="flex justify-between items-center mb-8 border-t border-gray-700 pt-4">
                <span className="text-xl font-bold text-white">Total</span>
                <span className="text-2xl font-black text-green-400">
                  {(parseFloat(ethers.formatUnits(selectedListing.pricePerItem, 18)) * parseInt(buyAmount || 1)).toFixed(4)} {getCurrencySymbol(selectedListing.currency)}
                </span>
              </div>

              <button 
                type="submit" 
                className="w-full py-4 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 rounded-xl font-bold text-white shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all hover:scale-105 active:scale-95"
              >
                Buy Now
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
