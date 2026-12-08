
import React, { useState } from "react";
import imageCompression from "browser-image-compression";
import { Upload, Download, Image as ImageIcon } from "lucide-react";

function ImageCompressor() {
  const [file, setFile] = useState(null);
  const [compressed, setCompressed] = useState(null);
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState(500);

  const handleFile = (e) => {
    const selected = e.target.files[0];

    if (!selected) return;

    if (!selected.type.startsWith("image/")) {
      setMessage("Please select an image file.");
      return;
    }

    setFile(selected);
    setCompressed(null);
    setMessage("");
  };

  const compressImage = async () => {
    if (!file) {
      setMessage("Please upload an image first.");
      return;
    }

    try {
      setMessage("Compressing image...");

      const options = {
        maxSizeMB: target / 1024,
        maxWidthOrHeight: 1920,
        useWebWorker: true
      };

      const result = await imageCompression(file, options);

      setCompressed(result);

      setMessage("Image compression completed!");
    } catch (error) {
      setMessage("Compression failed. Try another image.");
    }
  };

  const downloadImage = () => {
    if (!compressed) return;

    const url = URL.createObjectURL(compressed);
    const link = document.createElement("a");

    link.href = url;
    link.download = "SmartDoc_Compressed.jpg";
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="compressor">
      <h1>Image Compressor</h1>

      <p>Reduce your image size inside SmartDoc.</p>

      <label className="image-upload">
        <Upload size={30} />
        <h3>Choose Image</h3>
        <input
          type="file"
          accept="image/*"
          onChange={handleFile}
          hidden
        />
      </label>

      {file && (
        <div className="image-details">
          <ImageIcon />
          <h3>{file.name}</h3>
          <p>Original: {(file.size / 1024).toFixed(2)} KB</p>
        </div>
      )}

      <div className="target-section">
        <h3>Target Size</h3>

        <select
          value={target}
          onChange={(e) => setTarget(Number(e.target.value))}
        >
          <option value="100">100 KB</option>
          <option value="200">200 KB</option>
          <option value="500">500 KB</option>
          <option value="1024">1 MB</option>
        </select>
      </div>

      <button onClick={compressImage}>
        Compress Image
      </button>

      {message && <p className="message">{message}</p>}

      {compressed && (
        <div className="result">
          <h3>Compression Result</h3>

          <p>
            Original: {(file.size / 1024).toFixed(2)} KB
          </p>

          <p>
            Compressed: {(compressed.size / 1024).toFixed(2)} KB
          </p>

          <img
            src={URL.createObjectURL(compressed)}
            alt="Compressed preview"
            width="200"
          />

          <button onClick={downloadImage}>
            <Download size={18} /> Download Image
          </button>
        </div>
      )}
    </div>
  );
}

export default ImageCompressor;
