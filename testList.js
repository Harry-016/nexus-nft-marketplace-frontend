const { ethers } = require("ethers");
const NFTMarketplaceABI = require("./src/contracts/NFTMarketplaceABI.json");
const NFTCollectionABI = require("./src/contracts/NFTCollectionABI.json");
require("dotenv").config({ path: "../contracts/.env" });

async function main() {
  const provider = new ethers.JsonRpcProvider("https://ethereum-sepolia-rpc.publicnode.com");
  const wallet = new ethers.Wallet("a25555859265b8c291cacb59e744f105bcdecf31590fa3bd732a3a6069bfc02c", provider);
  
  const nftContractAddress = "0x123de4Ddde3177dfd384AE53088296E95bFB2283";
  const marketplaceAddress = "0x08B2D5097E2d0b38a3AFe67F75A27e8fA8bD423c";

  const nft = new ethers.Contract(nftContractAddress, NFTCollectionABI.abi, wallet);
  const marketplace = new ethers.Contract(marketplaceAddress, NFTMarketplaceABI.abi, wallet);

  console.log("Wallet address:", wallet.address);

  // Mint an NFT
  console.log("Minting NFT...");
  let tx = await nft.mintNFT("ipfs://test", 500); // 5% royalty
  const receipt = await tx.wait();
  
  // Get tokenId from event
  let tokenId;
  for (const log of receipt.logs) {
    try {
      const parsed = nft.interface.parseLog(log);
      if (parsed.name === "Transfer" && parsed.args[0] === ethers.ZeroAddress) {
        tokenId = parsed.args[2];
      }
    } catch (e) {}
  }
  console.log("Minted token:", tokenId.toString());

  console.log("Approving marketplace...");
  tx = await nft.setApprovalForAll(marketplaceAddress, true);
  await tx.wait();
  console.log("Approved");

  console.log("Listing NFT...");
  try {
    tx = await marketplace.listNFT(nftContractAddress, tokenId, ethers.parseEther("0.1"));
    await tx.wait();
    console.log("Listed successfully!");
  } catch (error) {
    console.error("Listing failed:", error.reason || error);
  }
}

main().catch(console.error);
