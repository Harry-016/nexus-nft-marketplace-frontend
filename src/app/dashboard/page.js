"use client";
import { useEffect, useState } from "react";
import { useWeb3 } from "../../context/Web3Context";
import { ethers } from "ethers";
import toast from "react-hot-toast";
import NFTMarketplaceABI from "../../contracts/NFTMarketplaceABI.json";
import { MARKETPLACE_CONTRACT_ADDRESS } from "../../contracts/contractConfig";
import { USDT_ADDRESS, USDC_ADDRESS } from "../../contracts/contractConfig";
import axios from "axios";

export default function Dashboard() {
  const { account, signer } = useWeb3();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (account) {
      fetchMyListings();
      const interval = setInterval(() => {
        fetchMyListings(true);
      }, 5000);
      return () => clearInterval(interval);
    } else {
      setLoading(false);
    }
  }, [account]);

  const fetchMyListings = async (background = false) => {
    if (!background) setLoading(true);
    try {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/listings`);
      const allListings = res.data.listings;
      const myListings = allListings.filter(l => l.seller.toLowerCase() === account.toLowerCase());
      
      const detailedListings = await Promise.all(myListings.map(async (listing) => {
        try {
          const tokenURI = listing.nft?.tokenURI;
          if (!tokenURI) throw new Error("No tokenURI");
          const metaRes = await axios.get(resolveIPFS(tokenURI), { timeout: 5000 });
          return { ...listing, nft: { ...listing.nft, metadata: metaRes.data } };
        } catch(e) {
          return { ...listing, nft: { ...listing.nft, metadata: { name: `Token #${listing.tokenId}`, description: "Metadata loading failed" } } };
        }
      }));
      
      setListings(detailedListings);
    } catch (error) {
      console.error("Failed to fetch listings:", error);
    } finally {
      if (!background) setLoading(false);
    }
  };

  const resolveIPFS = (url) => {
    if (!url) return "";
    return url.replace("ipfs://", "https://gateway.pinata.cloud/ipfs/");
  };

  const getCurrencySymbol = (address) => {
    if (!address || address === ethers.ZeroAddress) return "ETH";
    if (address.toLowerCase() === USDT_ADDRESS.toLowerCase()) return "USDT";
    if (address.toLowerCase() === USDC_ADDRESS.toLowerCase()) return "USDC";
    return "TOKEN";
  };

  const cancelListing = async (listing) => {
    if (!signer) return toast.error("Connect wallet first!");
    try {
      toast.loading("Canceling listing...", { id: "cancel" });
      const contract = new ethers.Contract(MARKETPLACE_CONTRACT_ADDRESS, NFTMarketplaceABI.abi, signer);
      
      const tx = await contract.cancelListing(listing.listingId);
      
      await tx.wait();
      toast.success("Listing canceled!", { id: "cancel" });
      fetchMyListings(); // Refresh
    } catch (error) {
      console.error(error);
      toast.error(error.reason || "Failed to cancel listing", { id: "cancel" });
    }
  };

  if (!account) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-6 shadow-[0_0_20px_rgba(0,0,0,0.5)]">
        <svg className="w-10 h-10 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
      </div>
      <h3 className="text-3xl font-bold mb-2">Wallet Disconnected</h3>
      <p className="text-gray-400">Please connect your wallet to view your dashboard.</p>
    </div>
  );

  if (loading) return (
    <div className="flex justify-center items-center h-[60vh]">
      <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h2 className="text-4xl font-black mb-8 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400 drop-shadow-lg">Seller Dashboard</h2>
      
      {listings.length === 0 ? (
        <div className="bg-gray-800/50 rounded-2xl p-12 text-center border border-gray-700/50">
          <p className="text-xl text-gray-400 mb-4">You have no active listings.</p>
          <a href="/my-nfts" className="text-blue-400 hover:text-blue-300 font-bold transition-colors">Go to Vault to list NFTs</a>
        </div>
      ) : (
        <div className="bg-gray-800/80 backdrop-blur-sm rounded-2xl overflow-hidden shadow-2xl border border-gray-700">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-900/80 border-b border-gray-700">
                <tr>
                  <th className="p-5 font-bold text-gray-400 tracking-wider">Item</th>
                  <th className="p-5 font-bold text-gray-400 tracking-wider">Qty Left</th>
                  <th className="p-5 font-bold text-gray-400 tracking-wider">Price per Copy</th>
                  <th className="p-5 font-bold text-gray-400 tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700/50">
                {listings.map((item) => (
                  <tr key={item._id} className="hover:bg-gray-700/30 transition-colors">
                    <td className="p-5">
                      <div className="flex items-center gap-4">
                        <div className="h-16 w-16 rounded-xl overflow-hidden bg-gray-900 border border-gray-600 flex-shrink-0">
                          {item.nft?.metadata?.image ? (
                            <img src={resolveIPFS(item.nft?.metadata?.image)} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-xs text-gray-500">No Img</div>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-lg text-white">{item.nft?.metadata?.name || `Token #${item.tokenId}`}</p>
                          <p className="text-sm text-gray-500">ID: {item.tokenId.toString()}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-5">
                      <span className="font-bold text-white">
                        {item.amountAvailable}
                      </span>
                    </td>
                    <td className="p-5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">
                          {ethers.formatUnits(item.pricePerItem, 18)} {getCurrencySymbol(item.currency)}
                        </span>
                      </div>
                    </td>
                    <td className="p-5 text-right">
                      <div className="flex justify-end gap-3">
                        <button 
                          onClick={() => cancelListing(item)}
                          className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 font-semibold rounded-lg transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
