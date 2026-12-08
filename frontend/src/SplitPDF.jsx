
import React, { useState } from "react";
import { PDFDocument } from "pdf-lib";

function SplitPDF() {
  const [file, setFile] = useState(null);
  const [pageRange, setPageRange] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSplit = async () => {
    if (!file) {
      setMessage("Please select a PDF file.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const bytes = await file.arrayBuffer();
      const originalPDF = await PDFDocument.load(bytes);
      const totalPages = originalPDF.getPageCount();

      const pages = pageRange
        .split(",")
        .flatMap((part) => {
          const [start, end] = part.trim().split("-").map(Number);
          if (!start || !Number.isFinite(start)) return [];

          if (end) {
            return Array.from(
              { length: end - start + 1 },
              (_, i) => start + i
            );
          }

          return [start];
        });

      if (
        pages.length === 0 ||
        pages.some((page) => page < 1 || page > totalPages)
      ) {
        setMessage(`Enter valid page numbers (1-${totalPages}).`);
        return;
      }

      const newPDF = await PDFDocument.create();
      const copiedPages = await newPDF.copyPages(
        originalPDF,
        pages.map((page) => page - 1)
      );

      copiedPages.forEach((page) => newPDF.addPage(page));

      const pdfBytes = await newPDF.save();
      const blob = new Blob([pdfBytes], {
        type: "application/pdf"
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "Split-Document.pdf";
      link.click();

      URL.revokeObjectURL(url);
      setMessage("PDF split successfully!");
    } catch (error) {
      console.error("Split PDF error:", error);
      setMessage("Unable to split this PDF.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main">
      <h1>Split PDF</h1>
      <p>Select a PDF and enter the pages you want.</p>

      <input
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => {
          setFile(e.target.files[0]);
          setMessage("");
        }}
      />

      <p>Example: 1-3, 5, 7-9</p>

      <input
        type="text"
        placeholder="Enter page numbers"
        value={pageRange}
        onChange={(e) => setPageRange(e.target.value)}
      />

      <button onClick={handleSplit} disabled={loading}>
        {loading ? "Splitting..." : "Split & Download"}
      </button>

      {message && <p>{message}</p>}
    </div>
  );
}

export default SplitPDF;
