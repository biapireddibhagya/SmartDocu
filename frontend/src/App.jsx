
import React, { useState, useEffect, useRef } from "react";

import {
  ShieldCheck,
  Search,
  Upload,
  FileText,
  Image,
  FolderOpen,
  Settings,
  Home,
  File,
  HardDrive,
  ArrowLeft,
  LogOut
} from "lucide-react";

import {
  getAllDocuments,
  deleteLegacyDocument,
  deleteDocument,
  saveDocument,
  getDocuments,
  getPendingDocuments,
  markDocumentSynced,
  cacheCloudDocument,
  getCachedCloudDocuments
} from "./documentDB";

import Login from "./components/Login";
import Signup from "./components/Signup";
import ResetPassword from "./components/ResetPassword";
import ImageCompressor from "./ImageCompressor";
import PDFCompressor from "./PDFCompressor";
import DocumentViewer from "./DocumentViewer";
import SplitPDF from "./SplitPDF";
import PDFToWord from "./PDFToWord";
import WordToPDF from "./WordToPDF";
import JPGToPDF from "./JPGToPDF";

import api from "./api";
import "./App.css";

function App() {
    // RESET PASSWORD PAGE
 
  // AUTHENTICATION STATES
  const [token, setToken] = useState(
    () => localStorage.getItem("token")
  );

  const [authPage, setAuthPage] = useState("login");

  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  // APPLICATION STATES
  const [search, setSearch] = useState("");
  const [page, setPage] = useState("dashboard");
  const [documents, setDocuments] = useState([]);
  const [category, setCategory] = useState("Education");
  const [filterCategory, setFilterCategory] = useState("All");
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  const syncInProgressRef = useRef(false);
  const fileInputRef = useRef(null);

  // ONLINE / OFFLINE STATUS
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // RESET PASSWORD PAGE

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // DOCUMENT CATEGORIES
  const categories = [
    { name: "Education", icon: FileText },
    { name: "Personal", icon: FolderOpen },
    { name: "Financial", icon: File },
    { name: "Certificates", icon: ShieldCheck },
    { name: "Other", icon: HardDrive }
  ];

  // LOGIN
  const handleLogin = (data) => {
    if (!data.token) {
      alert("Login successful, but token was not received.");
      return;
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));

    setToken(data.token);
    setUser(data.user || null);
    setPage("dashboard");
  };

  // LOGOUT
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setToken(null);
    setUser(null);
    setDocuments([]);
    setSelectedDocument(null);
    setPage("dashboard");
    setAuthPage("login");
  };

  // LOAD DOCUMENTS
  const loadDocuments = async () => {
    try {
      setLoading(true);

      const currentUserId = user?.id || user?._id;

      if (!currentUserId) {
        setDocuments([]);
        return;
      }

      // OFFLINE DOCUMENTS
      if (!navigator.onLine) {
        const localDocuments = await getDocuments(
          String(currentUserId)
        );

        setDocuments(localDocuments);
        return;
      }

      // CLOUD DOCUMENTS
      try {
        const response = await api.get("/documents");

        const pendingDocuments = await getPendingDocuments(
          String(currentUserId)
        );

        setDocuments([
          ...response.data,
          ...pendingDocuments
        ]);

      } catch (apiError) {
        console.error(
          "Cloud loading failed. Loading local documents:",
          apiError
        );

        const localDocuments = await getDocuments(
          String(currentUserId)
        );

        setDocuments(localDocuments);
      }

    } catch (error) {
      console.error("Loading documents failed:", error);
      alert("Could not load documents.");

    } finally {
      setLoading(false);
    }
  };

  // AUTOMATICALLY LOAD DOCUMENTS
  useEffect(() => {
    if (token && page === "documents") {
      loadDocuments();
    }
  }, [page, token, user]);

  // UPLOAD DOCUMENT
  const handleUpload = async (e) => {
    const selectedFile = e.target.files[0];

    if (!selectedFile) return;

    if (selectedFile.size > 20 * 1024 * 1024) {
      alert("Maximum file size is 20 MB.");
      e.target.value = "";
      return;
    }

    const currentUserId = user?.id || user?._id;

    if (!currentUserId) {
      alert("Please login again. User information not found.");
      e.target.value = "";
      return;
    }

    try {
      // INTERNET AVAILABLE
      if (navigator.onLine) {
        const formData = new FormData();

        formData.append("file", selectedFile);
        formData.append("category", category);

        await api.post("/documents/upload", formData);

        alert("Document uploaded successfully!");

        await loadDocuments();
      }

      // INTERNET NOT AVAILABLE
      else {
        await saveDocument({
          fileName: selectedFile.name,
          file: selectedFile,
          fileType: selectedFile.type,
          fileSize: selectedFile.size,
          category: category,
          userId: String(currentUserId),
          syncId: crypto.randomUUID()
        });

        alert(
          "Internet is not available. Document saved locally and is waiting for sync."
        );

        await loadDocuments();
      }

    } catch (error) {
      console.error("Upload failed:", error);

      alert(
        error.response?.data?.message ||
        "Document upload failed!"
      );

    } finally {
      e.target.value = "";
    }
  };

  // SYNC PENDING DOCUMENTS
  const handleSyncPendingDocuments = async () => {
    const currentUserId = user?.id || user?._id;

    if (!navigator.onLine || !currentUserId) return;
    if (syncInProgressRef.current) return;

    syncInProgressRef.current = true;

    try {
      const userId = String(currentUserId);

      const pendingDocuments = await getPendingDocuments(userId);

      let syncedCount = 0;

      for (const doc of pendingDocuments) {
        if (!navigator.onLine) break;
        if (!doc.file) continue;

        const formData = new FormData();

        formData.append("file", doc.file, doc.fileName);
        formData.append("category", doc.category || "Other");

        const syncId =
          doc.syncId || `${currentUserId}-${doc.id}`;

        formData.append("syncId", syncId);

        const response = await api.post(
          "/documents/upload",
          formData
        );

        const cloudId = response.data?.document?._id;

        if (!cloudId) {
          throw new Error("Cloud document ID not received.");
        }

        await markDocumentSynced(
          doc.id,
          cloudId,
          userId
        );

        syncedCount++;
      }

      await loadDocuments();

      if (syncedCount > 0) {
        alert(`${syncedCount} document(s) synced successfully!`);
      }

    } catch (error) {
      console.error("Document sync failed:", error);

    } finally {
      syncInProgressRef.current = false;
    }
  };

  // AUTOMATIC SYNC
  useEffect(() => {
    if (!user) return;

    const syncDocuments = () => {
      if (navigator.onLine) {
        handleSyncPendingDocuments();
      }
    };

    window.addEventListener("online", syncDocuments);

    // App open ayinappudu pending documents sync cheyyali
    syncDocuments();

    return () => {
      window.removeEventListener("online", syncDocuments);
    };
  }, [user]);

  // DELETE DOCUMENT
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/documents/${id}`);

      alert("Document deleted successfully!");

      await loadDocuments();

    } catch (error) {
      console.error("Delete failed:", error);

      alert(
        error.response?.data?.message ||
        "Delete failed!"
      );
    }
  };

  // RENAME DOCUMENT
  const handleRename = async (doc) => {
    const newName = prompt(
      "Enter new document name:",
      doc.fileName
    );

    if (!newName || !newName.trim()) return;

    try {
      await api.put(`/documents/${doc._id}`, {
        fileName: newName.trim()
      });

      alert("Document renamed successfully!");

      await loadDocuments();

    } catch (error) {
      console.error("Rename failed:", error);

      alert(
        error.response?.data?.message ||
        "Rename failed!"
      );
    }
  };

  // DOWNLOAD DOCUMENT - ONLINE AND OFFLINE
  const handleDownload = async (doc) => {
    try {
      let fileBlob;

      const currentUserId = user?.id || user?._id;

      if (navigator.onLine && doc._id) {
        const response = await api.get(
          `/documents/${doc._id}/download`,
          { responseType: "blob" }
        );

        fileBlob = response.data;

        // Save downloaded cloud document locally
        await cacheCloudDocument(
          doc,
          fileBlob,
          String(currentUserId)
        );

      } else {
        // Use locally available document
        if (doc.file) {
          fileBlob = doc.file;

        } else {
          const cachedDocuments = await getCachedCloudDocuments(
            String(currentUserId)
          );

          const cachedDoc = cachedDocuments.find(
            (item) => String(item.cloudId) === String(doc._id)
          );

          if (!cachedDoc?.file) {
            alert(
              "This document is not available offline. Please download it once while online."
            );
            return;
          }

          fileBlob = cachedDoc.file;
        }
      }

      const url = URL.createObjectURL(fileBlob);

      const link = window.document.createElement("a");

      link.href = url;
      link.download = doc.fileName;

      window.document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

    } catch (error) {
      console.error("Download failed:", error);
      alert("Document download failed!");
    }
  };

  // IMPORT OLD LOCAL DOCUMENTS TO CLOUD
  const handleImportOldDocuments = async () => {
    const currentUserId = user?.id || user?._id;

    if (!currentUserId) {
      alert("User information not found. Please login again.");
      return;
    }

    try {
      setImporting(true);

      const localDocuments = await getAllDocuments();

      const oldDocuments = localDocuments.filter((doc) => {
        return (
          !doc.userId ||
          String(doc.userId) === String(currentUserId)
        );
      });

      if (oldDocuments.length === 0) {
        alert("No old local documents found.");
        return;
      }

      const confirmImport = window.confirm(
        `${oldDocuments.length} old document(s) found. Import them to cloud?`
      );

      if (!confirmImport) return;

      let successCount = 0;
      let failedCount = 0;

      for (const doc of oldDocuments) {
        try {
          if (!doc.file || !(doc.file instanceof Blob)) {
            failedCount++;
            continue;
          }

          if (doc.file.size > 20 * 1024 * 1024) {
            failedCount++;
            continue;
          }

          const formData = new FormData();

          formData.append(
            "file",
            doc.file,
            doc.fileName || "document"
          );

          formData.append(
            "category",
            doc.category || "Other"
          );

          await api.post("/documents/upload", formData);

          if (doc.userId) {
            await deleteDocument(
              doc.id,
              currentUserId
            );
          } else {
            await deleteLegacyDocument(doc.id);
          }

          successCount++;

        } catch (error) {
          console.error(
            "Import failed:",
            doc.fileName,
            error
          );

          failedCount++;
        }
      }

      await loadDocuments();

      alert(
        `Import completed!\nSuccessful: ${successCount}\nFailed: ${failedCount}`
      );

    } catch (error) {
      console.error("Import error:", error);

      alert("Unable to import old documents.");

    } finally {
      setImporting(false);
    }
  };
if (window.location.pathname.startsWith("/reset-password/")) {
  return <ResetPassword />;
}
  // LOGIN / SIGNUP PAGE
  if (!token) {
    if (authPage === "signup") {
      return (
        <Signup
          onShowLogin={() => setAuthPage("login")}
        />
      );
    }

    return (
      <Login
        onLogin={handleLogin}
        onShowSignup={() => setAuthPage("signup")}
      />
    );
  }

  // SPLIT PDF
  if (page === "split-pdf") {
    return (
      <div className="main">
        <button onClick={() => setPage("dashboard")}>
          <ArrowLeft size={18} /> Back to Dashboard
        </button>

        <SplitPDF />
      </div>
    );
  }

  // PDF TO WORD
  if (page === "pdf-to-word") {
    return (
      <div className="main">
        <button onClick={() => setPage("dashboard")}>
          <ArrowLeft size={18} /> Back to Dashboard
        </button>

        <PDFToWord />
      </div>
    );
  }

  // WORD TO PDF
  if (page === "word-to-pdf") {
    return (
      <div className="main">
        <button onClick={() => setPage("dashboard")}>
          <ArrowLeft size={18} /> Back to Dashboard
        </button>

        <WordToPDF />
      </div>
    );
  }

  // JPG TO PDF
  if (page === "jpg-to-pdf") {
    return (
      <div className="main">
        <button onClick={() => setPage("dashboard")}>
          <ArrowLeft size={18} /> Back to Dashboard
        </button>

        <JPGToPDF />
      </div>
    );
  }

  // DOCUMENT VIEWER
  if (selectedDocument) {
    return (
      <DocumentViewer
        document={selectedDocument}
        onClose={() => setSelectedDocument(null)}
      />
    );
  }

  // SETTINGS PAGE
  if (page === "settings") {
    return (
      <div className="main">
        <button onClick={() => setPage("dashboard")}>
          <ArrowLeft size={18} /> Back to Dashboard
        </button>

        <h1>Settings</h1>

        <p>Manage your SmartDoc application.</p>

        <div className="storage">
          <Settings />

          <div>
            <h3>Application Settings</h3>
            <p>App Name: SmartDoc</p>
            <p>Version: 1.0</p>
          </div>
        </div>

        <div className="storage">
          <ShieldCheck />

          <div>
            <h3>Cloud Storage</h3>
            <p>Your documents are stored securely in cloud storage.</p>
          </div>
        </div>

        <button onClick={handleLogout}>
          <LogOut size={18} /> Logout
        </button>
      </div>
    );
  }

  // MY DOCUMENTS PAGE
  if (page === "documents") {
    const filteredDocuments = documents.filter((doc) => {
      const matchesSearch = (doc.fileName || "")
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesCategory =
        filterCategory === "All" ||
        doc.category === filterCategory;

      return matchesSearch && matchesCategory;
    });

    return (
      <div className="main">
        <button onClick={() => setPage("dashboard")}>
          <ArrowLeft size={18} /> Back to Dashboard
        </button>

        <h1>My Documents</h1>

        <button
          className="upload-btn"
          onClick={() => fileInputRef.current.click()}
        >
          <Upload size={18} /> Upload Document
        </button>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="Education">Education</option>
          <option value="Personal">Personal</option>
          <option value="Financial">Financial</option>
          <option value="Certificates">Certificates</option>
          <option value="Other">Other</option>
        </select>

        <input
          type="file"
          ref={fileInputRef}
          hidden
          onChange={handleUpload}
          accept="image/*,.pdf,.doc,.docx"
        />

        <button
          onClick={handleImportOldDocuments}
          disabled={importing}
          className="import-button"
        >
          {importing
            ? "Importing..."
            : "Import Old Documents"}
        </button>

        <div className="document-filters">
          <input
            type="text"
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="All">All Categories</option>
            <option value="Education">Education</option>
            <option value="Personal">Personal</option>
            <option value="Financial">Financial</option>
            <option value="Certificates">Certificates</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {loading ? (
          <p>Loading your documents...</p>
        ) : filteredDocuments.length === 0 ? (
          <p>No documents found. Please upload documents first.</p>
        ) : (
          <div className="documents-list">
            {filteredDocuments.map((doc) => (
              <div
                className="image-details"
                key={doc._id || doc.id}
              >
                <FileText size={25} />

                <h3>{doc.fileName}</h3>

                <p>Category: {doc.category}</p>

                <p>
                  File Size: {(
                    (doc.size || doc.fileSize || 0) / 1024
                  ).toFixed(2)} KB
                </p>

                <p>
                  File Type: {doc.mimeType || doc.fileType || "Unknown"}
                </p>

                <p>
                  Uploaded Date:{" "}
                  {doc.uploadedAt
                    ? new Date(doc.uploadedAt).toLocaleDateString("en-IN")
                    : "Not synced yet"}
                </p>

                <button onClick={() => setSelectedDocument(doc)}>
                  View
                </button>

                {doc._id && (
                  <>
                    <button onClick={() => handleRename(doc)}>
                      Rename
                    </button>

                    <button onClick={() => handleDelete(doc._id)}>
                      Delete
                    </button>
                  </>
                )}

                <button onClick={() => handleDownload(doc)}>
                  Download
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // IMAGE COMPRESSOR
  if (page === "image") {
    return (
      <div className="main">
        <button onClick={() => setPage("dashboard")}>
          <ArrowLeft size={18} /> Back to Dashboard
        </button>

        <ImageCompressor />
      </div>
    );
  }

  // PDF COMPRESSOR
  if (page === "pdf") {
    return (
      <div className="main">
        <button onClick={() => setPage("dashboard")}>
          <ArrowLeft size={18} /> Back to Dashboard
        </button>

        <PDFCompressor />
      </div>
    );
  }

  // DASHBOARD
  return (
    <div className="app">
      <aside className="sidebar">
        <h2>
          <ShieldCheck /> SmartDoc
        </h2>

        <nav>
          <p
            className="active"
            onClick={() => setPage("dashboard")}
            style={{ cursor: "pointer" }}
          >
            <Home /> Dashboard
          </p>

          <p
            onClick={() => {
              setFilterCategory("All");
              setPage("documents");
            }}
            style={{ cursor: "pointer" }}
          >
            <FolderOpen /> My Documents
          </p>

          <p
            onClick={() => setPage("image")}
            style={{ cursor: "pointer" }}
          >
            <Image /> Image Compressor
          </p>

          <p
            onClick={() => setPage("pdf")}
            style={{ cursor: "pointer" }}
          >
            <FileText /> PDF Compressor
          </p>
        </nav>

        <div className="sidebar-bottom">
          <ShieldCheck />
          <span>Your documents, your control.</span>
        </div>
      </aside>

      <main className="main">
        <header>
          <div>
            <h1>Welcome to SmartDoc</h1>

            <p>
              {user?.name
                ? `Hello, ${user.name}`
                : "All your important documents in one place."}
            </p>
          </div>

          <p
            style={{
              color: isOnline ? "green" : "orange",
              fontWeight: "bold"
            }}
          >
            {isOnline ? "● Online" : "● Offline Mode"}
          </p>
          <button
  className="mobile-documents-btn"
  onClick={() => {
    setFilterCategory("All");
    setPage("documents");
  }}
>
  <FolderOpen size={18} />
  My Documents
</button>
          <button
            className="upload-btn"
            onClick={() => fileInputRef.current.click()}
          >
            <Upload size={18} /> Upload Document
          </button>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="category-select"
          >
            <option value="Education">Education</option>
            <option value="Personal">Personal</option>
            <option value="Financial">Financial</option>
            <option value="Certificates">Certificates</option>
            <option value="Other">Other</option>
          </select>

          <input
            type="file"
            ref={fileInputRef}
            hidden
            onChange={handleUpload}
            accept="image/*,.pdf,.doc,.docx"
          />

          <button onClick={handleLogout}>
            <LogOut size={18} /> Logout
          </button>
        </header>

        <section className="search-box">
          <Search />

          <input
            placeholder="Search your documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </section>

        <h2>Quick Access</h2>

        <section className="categories">
          {categories.map((item) => {
            const Icon = item.icon;

            return (
              <div
                className="category-card"
                key={item.name}
                onClick={() => {
                  setFilterCategory(item.name);
                  setPage("documents");
                }}
                style={{ cursor: "pointer" }}
              >
                <Icon size={30} />

                <h3>{item.name}</h3>

                <p>Documents</p>
              </div>
            );
          })}
        </section>

        <h2>Smart Tools</h2>

        <section className="tools">
          <div className="tool-card">
            <Image size={32} />
            <h3>Image Compressor</h3>
            <p>Reduce photo size easily.</p>

            <button onClick={() => setPage("image")}>
              Open Tool
            </button>
          </div>

          <div className="tool-card">
            <FileText size={32} />
            <h3>PDF Compressor</h3>
            <p>Reduce PDF file size easily.</p>

            <button onClick={() => setPage("pdf")}>
              Open Tool
            </button>
          </div>

          <div className="tool-card">
            <FileText size={32} />
            <h3>Split PDF</h3>
            <p>Split PDF into selected pages.</p>

            <button onClick={() => setPage("split-pdf")}>
              Open Tool
            </button>
          </div>

          <div className="tool-card">
            <FileText size={32} />
            <h3>JPG to PDF</h3>
            <p>Convert JPG images into PDF documents.</p>

            <button onClick={() => setPage("jpg-to-pdf")}>
              Open Tool
            </button>
          </div>

          <div className="tool-card">
            <FileText size={32} />
            <h3>PDF to Word</h3>
            <p>Convert PDF files into Word documents.</p>

            <button onClick={() => setPage("pdf-to-word")}>
              Open Tool
            </button>
          </div>

          <div className="tool-card">
            <FileText size={32} />
            <h3>Word to PDF</h3>
            <p>Convert Word documents into PDF files.</p>

            <button onClick={() => setPage("word-to-pdf")}>
              Open Tool
            </button>
          </div>
        </section>

        <section className="storage">
          <HardDrive />

          <div>
            <h3>Your Personal Cloud Document Vault</h3>
            <p>Store and access your documents from your account.</p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
