
import React, { useState } from "react";
import mammoth from "mammoth";
import html2pdf from "html2pdf.js";

function WordToPDF() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleConvert = async () => {
    if (!file) {
      setMessage("Please select a Word document.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const arrayBuffer = await file.arrayBuffer();

      const result = await mammoth.convertToHtml({
        arrayBuffer
      });

      const container = document.createElement("div");
      container.innerHTML = result.value;

      container.style.width = "190mm";
      container.style.padding = "10mm";
      container.style.background = "#ffffff";
      container.style.color = "#000000";
      container.style.fontFamily = "Arial, sans-serif";

      container.querySelectorAll("table").forEach((table) => {
        table.style.width = "100%";
        table.style.borderCollapse = "collapse";

        table.querySelectorAll("td, th").forEach((cell) => {
          cell.style.border = "1px solid #000";
          cell.style.padding = "6px";
        });
      });

      const options = {
        margin: 10,
        filename: file.name.replace(/\.docx$/i, "") + ".pdf",
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: {
          unit: "mm",
          format: "a4",
          orientation: "portrait"
        }
      };

      await html2pdf()
        .set(options)
        .from(container)
        .save();

      setMessage("PDF downloaded successfully!");
    } catch (error) {
      console.error("Word to PDF error:", error);
      setMessage("Unable to convert this Word document.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main">
      <h1>Word to PDF</h1>

      <p>Convert your Word document into PDF.</p>

      <input
        type="file"
        accept=".docx"
        onChange={(e) => {
          setFile(e.target.files[0]);
          setMessage("");
        }}
      />

      <br /><br />

      <button onClick={handleConvert} disabled={loading}>
        {loading ? "Converting..." : "Convert to PDF"}
      </button>

      {message && <p>{message}</p>}
    </div>
  );
}

export default WordToPDF;
