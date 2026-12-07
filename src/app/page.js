export default function Home() {
  return (
    <div className="relative flex flex-col items-center justify-center min-h-[80vh] overflow-hidden">
      
      {/* Background Effects */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/20 rounded-full blur-[100px] -z-10"></div>
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-600/20 rounded-full blur-[100px] -z-10"></div>

      <div className="text-center max-w-4xl z-10">

        <h1 className="text-6xl md:text-8xl font-black mb-6 tracking-tighter leading-tight">
          Discover, Collect & <br/> 
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500">
            Trade NFTs
          </span>
        </h1>
        
        <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
          The ultimate Web3 marketplace for digital assets. Mint your artwork, list for sale, and explore exclusive collections.
        </p>
        
        <div className="flex gap-4 justify-center">
          <a href="/explore" className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold rounded-xl transition-all hover:scale-105 shadow-lg shadow-purple-500/20">
            Explore Collection
          </a>
          <a href="/create" className="px-8 py-4 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl transition-all border border-gray-700 hover:border-gray-500">
            Create NFT
          </a>
        </div>
      </div>
    </div>
  );
}
