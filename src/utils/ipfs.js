export const resolveIPFS = (url) => {
  if (!url) return "";
  if (url.startsWith("ipfs://")) {
    return url.replace("ipfs://", process.env.NEXT_PUBLIC_IPFS_GATEWAY);
  }
  return url;
};

export const uploadToIPFS = async (fileOrJson) => {
  if (fileOrJson instanceof File) {
    if (fileOrJson.type === "application/json") {
      const text = await fileOrJson.text();
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/metadata/upload-json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: text
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      return data.ipfsHash;
    } else {
      const formData = new FormData();
      formData.append("file", fileOrJson);
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/metadata/upload-image`, {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      return data.ipfsHash;
    }
  }
  throw new Error("Invalid input");
};
