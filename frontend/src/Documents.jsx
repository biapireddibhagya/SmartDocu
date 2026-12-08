
import React, { useEffect, useState } from "react";
import {
  Upload, Search, FileText, Image,
  Download, Trash2, Eye, Pencil
} from "lucide-react";

import {
  saveDocument,
  getDocuments,
  deleteDocument,
  updateDocument
} from "./documentDB";

function Documents() {
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [message, setMessage] = useState("");

  const categories = [
    "Education",
    "Personal",
    "Financial",
    "Certificates",
    "Other"
  ];

  const currentUser = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  const currentUserId = currentUser?.id || currentUser?._id;

  const loadDocuments = async () => {
    if (!currentUserId) {
      setDocuments([]);
      return;
    }

    const data = await getDocuments(String(currentUserId));
    setDocuments(data);
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files);

    try {
      for (const file of files) {
        if (
          file.type !== "application/pdf" &&
          !file.type.startsWith("image/")
        ) {
          setMessage("Only PDF and image files are supported.");
          continue;
        }

        await saveDocument({
          fileName: file.name,
          category: "Other",
          mimeType: file.type,
          file: file,
          userId: currentUserId
        });
      }

      await loadDocuments();
      setMessage("Documents uploaded successfully!");
    } catch (error) {
      console.error("Upload error:", error);
      setMessage("Unable to upload documents.");
    } finally {
      e.target.value = "";
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this document?")) return;

    await deleteDocument(id, String(currentUserId));
    await loadDocuments();
    setMessage("Document deleted successfully!");
  };

  const handleRename = async (doc) => {
    const newName = window.prompt(
      "Enter new document name:",
      doc.fileName
    );

    if (!newName || !newName.trim()) return;

    await updateDocument(doc.id, {
      fileName: newName.trim()
    });

    await loadDocuments();
    setMessage("Document renamed successfully!");
  };

  const handleCategory = async (doc, newCategory) => {
    await updateDocument(doc.id, {
      category: newCategory
    });

    await loadDocuments();
  };

  const handlePreview = (doc) => {
    const url = URL.createObjectURL(doc.file);
    window.open(url, "_blank");

    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const handleDownload = (doc) => {
    const url = URL.createObjectURL(doc.file);
    const link = document.createElement("a");

    link.href = url;
    link.download = doc.fileName;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch =
      doc.fileName.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      category === "All" || doc.category === category;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="documents-page">
      <div className="documents-header">
        <div>
          <h1>My Documents</h1>
          <p>All your important files in one place.</p>
        </div>

        <label className="upload-btn">
          <Upload size={18} />
          Upload Files

          <input
            type="file"
            accept="image/*,application/pdf"
            multiple
            hidden
            onChange={handleUpload}
          />
        </label>
      </div>

      <div className="documents-search">
        <Search size={20} />

        <input
          type="text"
          placeholder="Search certificates and documents..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="category-filters">
        <button
          className={category === "All" ? "selected" : ""}
          onClick={() => setCategory("All")}
        >
          All
        </button>

        {categories.map((item) => (
          <button
            key={item}
            className={category === item ? "selected" : ""}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {message && (
        <p className="document-message">{message}</p>
      )}

      <div className="document-count">
        {filteredDocuments.length} Documents
      </div>

      <div className="document-list">
        {filteredDocuments.map((doc) => (
          <div className="document-card" key={doc.id}>
            <div className="document-icon">
              {doc.mimeType === "application/pdf" ? (
                <FileText size={30} />
              ) : (
                <Image size={30} />
              )}
            </div>

            <div className="document-info">
              <h3>{doc.fileName}</h3>

              <p>
                {doc.category} •
                {(doc.file.size / 1024).toFixed(2)} KB
              </p>

              <select
                value={doc.category}
                onChange={(e) =>
                  handleCategory(doc, e.target.value)
                }
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="document-actions">
              <button title="Preview" onClick={() => handlePreview(doc)}>
                <Eye size={18} />
              </button>

              <button title="Download" onClick={() => handleDownload(doc)}>
                <Download size={18} />
              </button>

              <button title="Rename" onClick={() => handleRename(doc)}>
                <Pencil size={18} />
              </button>

              <button title="Delete" onClick={() => handleDelete(doc.id)}>
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}

        {filteredDocuments.length === 0 && (
          <div className="empty-documents">
            <FileText size={45} />
            <h3>No Documents Found</h3>
            <p>Upload your first document to get started.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Documents;
