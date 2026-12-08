
import React, { useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType
} from "docx";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

function PDFToWord() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleConvert = async () => {
    if (!file) {
      setMessage("Please select a PDF file.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const data = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data }).promise;

      const sections = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();

        const items = content.items.filter(
          (item) => item.str && item.str.trim()
        );

        const lines = [];
        let currentLine = [];

        items.forEach((item, index) => {
          const previous = items[index - 1];

          if (
            previous &&
            Math.abs(previous.transform[5] - item.transform[5]) > 3
          ) {
            lines.push(currentLine);
            currentLine = [];
          }

          currentLine.push(item);
        });

        if (currentLine.length) {
          lines.push(currentLine);
        }

        lines.forEach((line) => {
          const firstItem = line[0];
          const fontSize = Math.abs(firstItem.transform[3]) || 12;

          const textRuns = line.map((item) => {
            const itemFontSize =
              Math.abs(item.transform[3]) || fontSize;

            return new TextRun({
              text: item.str,
              size: Math.round(itemFontSize * 2),
              bold: /bold/i.test(item.fontName || ""),
              italics: /italic|oblique/i.test(item.fontName || "")
            });
          });

          sections.push(
            new Paragraph({
              children: textRuns,
              alignment: AlignmentType.LEFT,
              spacing: {
                after: 100
              }
            })
          );
        });

        if (i < pdf.numPages) {
          sections.push(
            new Paragraph({
              children: [],
              pageBreakBefore: true
            })
          );
        }
      }

      const wordDocument = new Document({
        sections: [
          {
            children: sections
          }
        ]
      });

      const blob = await Packer.toBlob(wordDocument);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = file.name.replace(/\.pdf$/i, "") + ".docx";
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setMessage("Editable Word document downloaded!");
    } catch (error) {
      console.error("PDF to Word conversion error:", error);
      setMessage("Unable to convert this PDF.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main">
      <h1>PDF to Word</h1>

      <p>
        Convert PDF text into an editable Word document.
      </p>

      <input
        type="file"
        accept=".pdf,application/pdf"
        onChange={(e) => {
          setFile(e.target.files[0]);
          setMessage("");
        }}
      />

      <button onClick={handleConvert} disabled={loading}>
        {loading ? "Converting..." : "Convert to Word"}
      </button>

      {message && <p>{message}</p>}
    </div>
  );
}

export default PDFToWord;
