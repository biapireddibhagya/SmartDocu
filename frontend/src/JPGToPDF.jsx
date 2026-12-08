
import React, { useState } from "react";
import html2pdf from "html2pdf.js";

function JPGToPDF() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleConvert = async () => {
    if (files.length === 0) {
      setMessage("Please select JPG images.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const container = document.createElement("div");

      for (const file of files) {
        const imageUrl = URL.createObjectURL(file);
        const image = document.createElement("img");

        image.src = imageUrl;
        image.style.width = "100%";
        image.style.maxHeight = "260mm";
        image.style.objectFit = "contain";
        image.style.display = "block";
        image.style.marginBottom = "10px";

        container.appendChild(image);

        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = reject;
        });
      }

      await html2pdf()
        .set({
          margin: 10,
          filename: "JPG-Images.pdf",
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2 },
          jsPDF: {
            unit: "mm",
            format: "a4",
            orientation: "portrait"
          },
          pagebreak: { mode: ["css", "legacy"] }
        })
        .from(container)
        .save();

      setMessage("PDF downloaded successfully!");

    } catch (error) {
      console.error("JPG to PDF error:", error);
      setMessage("Unable to convert images.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main">
      <h1>JPG to PDF</h1>

      <p>Select one or more JPG images and convert them into PDF.</p>

      <input
        type="file"
        accept=".jpg,.jpeg,image/jpeg"
        multiple
        onChange={(e) => {
          setFiles(Array.from(e.target.files));
          setMessage("");
        }}
      />

      {files.length > 0 && (
        <p>{files.length} image(s) selected</p>
      )}

      <br />

      <button onClick={handleConvert} disabled={loading}>
        {loading ? "Converting..." : "Convert to PDF"}
      </button>

      {message && <p>{message}</p>}
    </div>
  );
}

export default JPGToPDF;
