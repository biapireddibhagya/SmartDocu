
import React, { useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { jsPDF } from "jspdf";
import { Upload, Download, FileText } from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

function PDFCompressor() {
  const [file, setFile] = useState(null);
  const [compressed, setCompressed] = useState(null);
  const [quality, setQuality] = useState(0.6);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFile = (e) => {
    const selected = e.target.files[0];

    if (!selected) return;

    if (selected.type !== "application/pdf") {
      setMessage("Please select a PDF file.");
      return;
    }

    setFile(selected);
    setCompressed(null);
    setMessage("");
  };

  const compressPDF = async () => {
    if (!file) {
      setMessage("Please upload a PDF first.");
      return;
    }

    try {
      setLoading(true);
      setMessage("Compressing PDF...");

      const buffer = await file.arrayBuffer();

      const pdf = await pdfjsLib.getDocument({
        data: new Uint8Array(buffer)
      }).promise;

      const result = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "a4"
      });

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);

        const viewport = page.getViewport({ scale: 1.5 });

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({
          canvasContext: context,
          viewport: viewport
        }).promise;

        const image = canvas.toDataURL(
          "image/jpeg",
          quality
        );

        if (i > 1) {
          result.addPage("a4", "portrait");
        }

        result.addImage(
          image,
          "JPEG",
          0,
          0,
          result.internal.pageSize.getWidth(),
          result.internal.pageSize.getHeight()
        );

        canvas.width = 0;
        canvas.height = 0;
      }

      const blob = result.output("blob");

      setCompressed(blob);
      setMessage("PDF compression completed!");
    } catch (error) {
      console.error(error);
      setMessage("PDF compression failed. Try another PDF.");
    } finally {
      setLoading(false);
    }
  };

  const downloadPDF = () => {
    if (!compressed) return;

    const url = URL.createObjectURL(compressed);
    const link = document.createElement("a");

    link.href = url;
    link.download = "SmartDoc_Compressed.pdf";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="compressor">
      <h1>PDF Compressor</h1>

      <p>Reduce your PDF size inside SmartDoc.</p>

      <label className="image-upload">
        <Upload size={30} />
        <h3>Choose PDF</h3>

        <input
          type="file"
          accept="application/pdf"
          onChange={handleFile}
          hidden
        />
      </label>

      {file && (
        <div className="image-details">
          <FileText size={25} />
          <h3>{file.name}</h3>
          <p>
            Original Size: {(file.size / 1024).toFixed(2)} KB
          </p>
          <p>Pages will be converted into optimized images.</p>
        </div>
      )}

      <div className="target-section">
        <h3>Image Quality</h3>

        <select
          value={quality}
          onChange={(e) => setQuality(Number(e.target.value))}
        >
          <option value="0.3">Low - Smaller file</option>
          <option value="0.6">Medium - Balanced</option>
          <option value="0.85">High - Better quality</option>
        </select>
      </div>

      <button onClick={compressPDF} disabled={loading}>
        {loading ? "Compressing..." : "Compress PDF"}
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

          <button onClick={downloadPDF}>
            <Download size={18} /> Download PDF
          </button>
        </div>
      )}
    </div>
  );
}

export default PDFCompressor;
