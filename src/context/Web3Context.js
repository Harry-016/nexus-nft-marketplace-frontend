"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { ethers } from "ethers";

const Web3Context = createContext();

export function Web3Provider({ children }) {
  const [account, setAccount] = useState("");
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isWrongNetwork, setIsWrongNetwork] = useState(false);

  const connectWallet = async () => {
    if (typeof window !== "undefined" && typeof window.ethereum !== "undefined") {
      try {
        await window.ethereum.request({ method: "eth_requestAccounts" });
        const _provider = new ethers.BrowserProvider(window.ethereum);
        const _signer = await _provider.getSigner();
        const address = await _signer.getAddress();
        const network = await _provider.getNetwork();

        setProvider(_provider);
        setSigner(_signer);
        setAccount(address.toLowerCase());
        setChainId(network.chainId.toString());
        
        const expectedChainId = process.env.NEXT_PUBLIC_SEPOLIA_CHAIN_ID || "11155111";
        
        if (network.chainId.toString() !== expectedChainId) {
          setIsWrongNetwork(true);
          try {
            await window.ethereum.request({
              method: 'wallet_switchEthereumChain',
              params: [{ chainId: '0xaa36a7' }], // Sepolia chainId in hex
            });
            setIsWrongNetwork(false);
          } catch (switchError) {
            console.error("Please switch to Sepolia network manually.", switchError);
          }
        } else {
          setIsWrongNetwork(false);
        }
      } catch (error) {
        console.error("Connection error", error);
      }
    } else {
      console.error("MetaMask not found");
      alert("Please install MetaMask to use this application.");
    }
  };

  const disconnectWallet = () => {
    setAccount("");
    setProvider(null);
    setSigner(null);
    setChainId(null);
    setIsWrongNetwork(false);
  };

  useEffect(() => {
    if (typeof window.ethereum !== "undefined") {
      // Connect automatically if previously connected
      window.ethereum.request({ method: 'eth_accounts' }).then(async (accounts) => {
        if (accounts.length > 0) {
          await connectWallet();
        }
      });

      window.ethereum.on("accountsChanged", async (accounts) => {
        if (accounts.length === 0) {
          disconnectWallet();
        } else {
          // Re-instantiate provider and signer for the new account
          await connectWallet();
        }
      });
      
      window.ethereum.on("chainChanged", () => {
        window.location.reload();
      });
    }
  }, []);

  return (
    <Web3Context.Provider value={{ account, provider, signer, chainId, connectWallet, disconnectWallet, isWrongNetwork }}>
      {children}
    </Web3Context.Provider>
  );
}

export const useWeb3 = () => useContext(Web3Context);
