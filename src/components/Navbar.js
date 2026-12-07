"use client";
import { useWeb3 } from "../context/Web3Context";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const { account, connectWallet, disconnectWallet, isWrongNetwork, balance } = useWeb3();
  const pathname = usePathname();

  const navLinks = [
    { name: "Explore", path: "/explore" },
    { name: "Create", path: "/create" },
    { name: "My Vault", path: "/my-nfts" },
    { name: "Dashboard", path: "/dashboard" },
    { name: "Admin", path: "/admin" },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-gray-900/80 backdrop-blur-md border-b border-gray-800">
      {isWrongNetwork && (
        <div className="bg-red-500 text-white text-center py-2 text-sm font-bold">
          ⚠️ You are on the wrong network. Please switch to Sepolia Testnet in your wallet.
        </div>
      )}
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
        <Link href="/">
          <div className="flex items-center gap-2 cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
            </div>
            <h1 className="text-2xl font-black tracking-tight">
              Nexus<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">NFT</span>
            </h1>
          </div>
        </Link>
        
        <div className="flex gap-8 items-center">
          <div className="hidden lg:flex gap-6">
            {navLinks.map((link) => (
              <Link 
                key={link.name} 
                href={link.path}
                className={`font-semibold transition-colors duration-200 ${
                  pathname === link.path 
                    ? "text-blue-400" 
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>
          
          {account ? (
            <div className="flex items-center gap-4 bg-gray-800 p-2 pl-4 rounded-full border border-gray-700">
              <div className="flex flex-col items-end">
                <span className="text-sm font-bold text-white">
                  {account.slice(0, 6)}...{account.slice(-4)}
                </span>
                <span className="text-xs text-blue-400 font-medium">
                  {balance ? Number(balance).toFixed(4) : "0.00"} ETH
                </span>
              </div>
              <button 
                onClick={disconnectWallet}
                className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-full transition-colors"
                title="Disconnect"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
              </button>
            </div>
          ) : (
            <button 
              onClick={connectWallet}
              className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white rounded-xl font-bold shadow-lg shadow-purple-500/20 transition-all hover:scale-105 active:scale-95"
            >
              Connect Wallet
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
