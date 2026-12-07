import "./globals.css";
import { Toaster } from "react-hot-toast";
import { Web3Provider } from "../context/Web3Context";
import Navbar from "../components/Navbar";

export const metadata = {
  title: "NFT Marketplace",
  description: "A complete Web3 NFT Marketplace DApp",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-900 text-white">
        <Web3Provider>
          <Navbar />
          <main className="p-8">
            {children}
          </main>
          <Toaster position="bottom-right" />
        </Web3Provider>
      </body>
    </html>
  );
}
