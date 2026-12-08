
import React, { useEffect, useState } from "react";
import mammoth from "mammoth";
import api from "./api";
import {
  cacheCloudDocument,
  getCachedCloudDocuments
} from "./documentDB";

function DocumentViewer({ document, onClose }) {
  const [content, setContent] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let objectUrl = "";
    let cancelled = false;

    async function loadDocument() {
      try {
        setLoading(true);
        setError("");
        setContent("");
        setFileUrl("");

        let fileBlob;

        const currentUserId = String(document.userId || "");

        // Already available in IndexedDB
        if (document.file instanceof Blob) {
          fileBlob = document.file;
        }

        // Online: download from cloud and cache locally
        else if (navigator.onLine && document._id) {
          const response = await api.get(
            `/documents/${document._id}/view`,
            { responseType: "blob" }
          );

          fileBlob = response.data;

          if (currentUserId) {
            await cacheCloudDocument(
              document,
              fileBlob,
              currentUserId
            );
          }
        }

        // Offline: find previously cached cloud document
        else if (document._id && currentUserId) {
          const cachedDocuments = await getCachedCloudDocuments(
            currentUserId
          );

          const cachedDoc = cachedDocuments.find(
            (item) =>
              String(item.cloudId) === String(document._id)
          );

          if (!cachedDoc?.file) {
            throw new Error(
              "This document has not been saved for offline viewing."
            );
          }

          fileBlob = cachedDoc.file;
        } else {
          throw new Error("Document file not found.");
        }

        if (cancelled) return;

        objectUrl = URL.createObjectURL(fileBlob);
        setFileUrl(objectUrl);

        const mimeType =
          document.mimeType ||
          document.type ||
          fileBlob.type;

        if (
          mimeType ===
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ) {
          const arrayBuffer = await fileBlob.arrayBuffer();

          const result = await mammoth.convertToHtml({
            arrayBuffer
          });

          if (!cancelled) {
            setContent(result.value);
          }
        }

      } catch (err) {
        console.error("Document preview error:", err);

        if (!cancelled) {
          setError(
            err.message ||
            "Unable to preview this document."
          );
        }

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDocument();

    return () => {
      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [document]);

  const mimeType =
    document.mimeType ||
    document.type ||
    document.file?.type ||
    "";

  const isImage = mimeType.startsWith("image/");
  const isPDF = mimeType === "application/pdf";
  const isWord = mimeType.includes("wordprocessingml");

  return (
    <div className="main">
      <button onClick={onClose}>
        Back to My Documents
      </button>

      <h1>{document.fileName}</h1>

      {loading && <p>Loading document...</p>}

      {error && <p>{error}</p>}

      {!loading && !error && isImage && fileUrl && (
        <img
          src={fileUrl}
          alt={document.fileName}
          style={{
            maxWidth: "100%",
            maxHeight: "75vh",
            objectFit: "contain"
          }}
        />
      )}

      {!loading && !error && isPDF && fileUrl && (
        <iframe
          src={fileUrl}
          title={document.fileName}
          width="100%"
          height="600px"
        />
      )}

      {!loading && !error && isWord && (
        <div
          dangerouslySetInnerHTML={{
            __html: content
          }}
        />
      )}

      {!loading && !error &&
        !isImage && !isPDF && !isWord && (
          <p>Preview is not available for this file type.</p>
        )}
    </div>
  );
}

export default DocumentViewer;
