"use client";
import { useEffect, useState } from "react";
import { useWeb3 } from "../../context/Web3Context";
import { ethers } from "ethers";
import toast from "react-hot-toast";
import NFTMarketplaceABI from "../../contracts/NFTMarketplaceABI.json";
import NexusERC1155ABI from "../../contracts/NexusERC1155ABI.json";
import { NFT_CONTRACT_ADDRESS, MARKETPLACE_CONTRACT_ADDRESS, USDT_ADDRESS, USDC_ADDRESS } from "../../contracts/contractConfig";
import axios from "axios";

export default function AdminDashboard() {
  const { account, signer } = useWeb3();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const [treasury, setTreasury] = useState({ eth: "0", usdt: "0", usdc: "0" });
  const [withdrawAddress, setWithdrawAddress] = useState("");
  
  // Dealer Request State
  const [pendingRequests, setPendingRequests] = useState([]);
  const [dealerAddress, setDealerAddress] = useState("");

  useEffect(() => {
    checkAdmin();
  }, [account]);

  useEffect(() => {
    if (isAdmin) {
      fetchTreasuryBalances();
      fetchPendingRequests();
    }
  }, [isAdmin]);

  const checkAdmin = async () => {
    if (!account) {
      setLoading(false);
      return;
    }
    try {
      const ethProvider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(NFT_CONTRACT_ADDRESS, NexusERC1155ABI.abi, ethProvider);
      
      const defaultAdminRole = "0x0000000000000000000000000000000000000000000000000000000000000000";
      const hasRole = await contract.hasRole(defaultAdminRole, account);
      setIsAdmin(hasRole);
    } catch (error) {
      console.error("Admin check failed:", error);
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  };

  const fetchTreasuryBalances = async () => {
    try {
      const ethProvider = new ethers.BrowserProvider(window.ethereum);
      const marketplace = new ethers.Contract(MARKETPLACE_CONTRACT_ADDRESS, NFTMarketplaceABI.abi, ethProvider);
      
      const ethBal = await marketplace.treasuryBalances(ethers.ZeroAddress);
      const usdtBal = await marketplace.treasuryBalances(USDT_ADDRESS);
      const usdcBal = await marketplace.treasuryBalances(USDC_ADDRESS);

      setTreasury({
        eth: ethers.formatEther(ethBal),
        usdt: ethers.formatUnits(usdtBal, 18), // assuming Dummy tokens are 18 decimals
        usdc: ethers.formatUnits(usdcBal, 18)
      });
    } catch (error) {
      console.error("Failed to fetch treasury:", error);
    }
  };

  const fetchPendingRequests = async () => {
    try {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/dealer-requests`);
      setPendingRequests(res.data);
    } catch (error) {
      console.error("Failed to fetch pending requests:", error);
    }
  };

  const grantDealer = async (addressToGrant) => {
    if (!signer) return toast.error("Connect wallet");
    if (!ethers.isAddress(addressToGrant)) return toast.error("Invalid address");
    try {
      toast.loading("Granting Dealer Role...", { id: "role" });
      const contract = new ethers.Contract(NFT_CONTRACT_ADDRESS, NexusERC1155ABI.abi, signer);
      const dealerRole = ethers.keccak256(ethers.toUtf8Bytes("DEALER_ROLE"));
      const tx = await contract.grantRole(dealerRole, addressToGrant);
      await tx.wait();
      toast.success("Dealer Role Granted!", { id: "role" });
      
      // Update backend DB if it was a request
      await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/approve-dealer`, { address: addressToGrant }).catch(() => {});
      
      setDealerAddress("");
      fetchPendingRequests();
    } catch (error) {
      console.error(error);
      toast.error(error.reason || "Transaction failed", { id: "role" });
    }
  };

  const revokeDealer = async (addressToRevoke) => {
    if (!signer) return toast.error("Connect wallet");
    if (!ethers.isAddress(addressToRevoke)) return toast.error("Invalid address");
    try {
      toast.loading("Revoking Dealer Role...", { id: "role" });
      const contract = new ethers.Contract(NFT_CONTRACT_ADDRESS, NexusERC1155ABI.abi, signer);
      const dealerRole = ethers.keccak256(ethers.toUtf8Bytes("DEALER_ROLE"));
      const tx = await contract.revokeRole(dealerRole, addressToRevoke);
      await tx.wait();
      toast.success("Dealer Role Revoked!", { id: "role" });
      setDealerAddress("");
    } catch (error) {
      console.error(error);
      toast.error(error.reason || "Transaction failed", { id: "role" });
    }
  };

  const withdrawFees = async (currencyAddress) => {
    if (!signer) return toast.error("Connect wallet");
    
    // Default to connected account if no custom address provided
    const targetAddress = withdrawAddress.trim() === "" ? account : withdrawAddress.trim();
    if (!ethers.isAddress(targetAddress)) return toast.error("Invalid target address");

    try {
      toast.loading(`Withdrawing fees to ${targetAddress.substring(0, 6)}...`, { id: "withdraw" });
      const marketplace = new ethers.Contract(MARKETPLACE_CONTRACT_ADDRESS, NFTMarketplaceABI.abi, signer);
      const tx = await marketplace.withdrawFeesTo(currencyAddress, targetAddress);
      await tx.wait();
      toast.success("Fees withdrawn successfully!", { id: "withdraw" });
      fetchTreasuryBalances();
    } catch (error) {
      console.error(error);
      toast.error(error.reason || "Failed to withdraw fees", { id: "withdraw" });
    }
  };

  if (loading) return (
    <div className="flex justify-center items-center h-[60vh]">
      <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  if (!isAdmin) return (
    <div className="flex flex-col items-center justify-center h-[60vh]">
      <div className="text-6xl mb-4">🚫</div>
      <h1 className="text-3xl font-bold text-white mb-2">Access Denied</h1>
      <p className="text-gray-400">You do not have administrative privileges for this contract.</p>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 mb-20">
      <h1 className="text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400 mb-8">Admin Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Treasury Section */}
        <div className="bg-gray-800/80 border border-gray-700 p-6 rounded-2xl shadow-xl flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-white font-bold text-2xl flex items-center gap-2">
              <svg className="w-6 h-6 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path></svg>
              Treasury Wallet
            </h3>
            <span className="bg-green-500/10 text-green-400 border border-green-500/20 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest">Marketplace Fees (2.5%)</span>
          </div>

          <div className="mb-4">
            <label className="text-xs text-gray-400 uppercase tracking-wider font-bold block mb-1">Target Withdrawal Address</label>
            <input 
              type="text"
              placeholder="Leave empty to withdraw to your wallet"
              value={withdrawAddress}
              onChange={(e) => setWithdrawAddress(e.target.value)}
              className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white outline-none focus:border-blue-500 font-mono text-sm"
            />
          </div>

          <div className="space-y-4 flex-1">
            <div className="flex justify-between items-center bg-gray-900/50 p-4 rounded-xl border border-gray-700">
              <div>
                <p className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-1">Ethereum</p>
                <p className="text-white font-black text-xl">{treasury.eth} ETH</p>
              </div>
              <button onClick={() => withdrawFees(ethers.ZeroAddress)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-bold text-sm text-white transition-colors">Withdraw</button>
            </div>
            
            <div className="flex justify-between items-center bg-gray-900/50 p-4 rounded-xl border border-gray-700">
              <div>
                <p className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-1">Tether (USDT)</p>
                <p className="text-white font-black text-xl">{treasury.usdt} USDT</p>
              </div>
              <button onClick={() => withdrawFees(USDT_ADDRESS)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-bold text-sm text-white transition-colors">Withdraw</button>
            </div>
            
            <div className="flex justify-between items-center bg-gray-900/50 p-4 rounded-xl border border-gray-700">
              <div>
                <p className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-1">USD Coin (USDC)</p>
                <p className="text-white font-black text-xl">{treasury.usdc} USDC</p>
              </div>
              <button onClick={() => withdrawFees(USDC_ADDRESS)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-bold text-sm text-white transition-colors">Withdraw</button>
            </div>
          </div>
        </div>

        {/* Dealer Management */}
        <div className="bg-gray-800/80 border border-gray-700 p-6 rounded-2xl shadow-xl flex flex-col">
          <h3 className="text-white font-bold text-2xl mb-2 flex items-center gap-2">
            <svg className="w-6 h-6 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
            Dealerships
          </h3>
          <p className="text-sm text-gray-400 mb-6">Manage approved creators who can mint fractional NFTs.</p>
          
          <div className="mb-8 border-b border-gray-700 pb-6">
            <h4 className="text-gray-300 font-bold mb-3">Pending Requests</h4>
            {pendingRequests.length === 0 ? (
              <p className="text-gray-500 text-sm italic">No pending requests at the moment.</p>
            ) : (
              <div className="space-y-3">
                {pendingRequests.map(req => (
                  <div key={req._id} className="flex justify-between items-center bg-gray-900/50 p-3 rounded-lg border border-gray-700">
                    <span className="text-gray-300 font-mono text-sm break-all">{req.userAddress}</span>
                    <button 
                      onClick={() => grantDealer(req.userAddress)}
                      className="px-3 py-1 bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded border border-green-500/30 text-xs font-bold transition-colors"
                    >
                      Approve
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <h4 className="text-gray-300 font-bold mb-3">Manual Override</h4>
          <input 
            type="text"
            placeholder="0x... (Wallet Address)"
            value={dealerAddress}
            onChange={(e) => setDealerAddress(e.target.value)}
            className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white outline-none focus:border-blue-500 mb-4 font-mono text-sm"
          />
          
          <div className="flex gap-4">
            <button 
              onClick={() => grantDealer(dealerAddress)}
              className="flex-1 px-4 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 rounded-xl font-bold text-white transition-all shadow-lg"
            >
              Grant Role
            </button>
            <button 
              onClick={() => revokeDealer(dealerAddress)}
              className="flex-1 px-4 py-3 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 rounded-xl font-bold text-white transition-all shadow-lg"
            >
              Revoke Role
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
