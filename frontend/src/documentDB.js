
import { openDB } from "idb";

const DB_NAME = "SmartDocDB";
const STORE_NAME = "documents";

const dbPromise = openDB(DB_NAME, 3, {
  upgrade(db, oldVersion, newVersion, transaction) {
    let store;

    if (!db.objectStoreNames.contains(STORE_NAME)) {
      store = db.createObjectStore(STORE_NAME, {
        keyPath: "id",
        autoIncrement: true
      });
    } else {
      store = transaction.objectStore(STORE_NAME);
    }

    if (!store.indexNames.contains("category")) {
      store.createIndex("category", "category");
    }

    if (!store.indexNames.contains("fileName")) {
      store.createIndex("fileName", "fileName");
    }

    if (!store.indexNames.contains("userId")) {
      store.createIndex("userId", "userId");
    }

    if (!store.indexNames.contains("syncStatus")) {
      store.createIndex("syncStatus", "syncStatus");
    }
  }
});

// Save document locally for offline use
export async function saveDocument(document) {
  const db = await dbPromise;

  if (!document.userId) {
    throw new Error("User ID is required to save offline documents.");
  }

  return db.add(STORE_NAME, {
    ...document,
    folderId: document.folderId || null,
    syncStatus: "pending",
    uploadedAt: document.uploadedAt || new Date().toISOString()
  });
}

// Get documents belonging to a user
export async function getDocuments(userId) {
  if (!userId) return [];

  const db = await dbPromise;
  const documents = await db.getAll(STORE_NAME);

  return documents.filter(
    (doc) => String(doc.userId) === String(userId)
  );
}

// Get pending documents
export async function getPendingDocuments(userId) {
  const documents = await getDocuments(userId);

  return documents.filter(
    (doc) => doc.syncStatus === "pending"
  );
}

// Mark document as synced
export async function markDocumentSynced(id, cloudId, userId) {
  const db = await dbPromise;
  const existing = await db.get(STORE_NAME, id);

  if (!existing || String(existing.userId) !== String(userId)) {
    throw new Error("Document not found or access denied");
  }

  return db.put(STORE_NAME, {
    ...existing,
    syncStatus: "synced",
    cloudId
  });
}

// Delete document
export async function deleteDocument(id, userId) {
  const db = await dbPromise;
  const existing = await db.get(STORE_NAME, id);

  if (!existing || String(existing.userId) !== String(userId)) {
    throw new Error("Document not found or access denied");
  }

  return db.delete(STORE_NAME, id);
}

// Update document
export async function updateDocument(id, updates, userId) {
  const db = await dbPromise;
  const existing = await db.get(STORE_NAME, id);

  if (!existing || String(existing.userId) !== String(userId)) {
    throw new Error("Document not found or access denied");
  }

  return db.put(STORE_NAME, {
    ...existing,
    ...updates,
    id,
    userId
  });
}

// Search documents
export async function searchDocuments(searchText, userId) {
  const documents = await getDocuments(userId);
  const search = (searchText || "").toLowerCase().trim();

  if (!search) return documents;

  return documents.filter((doc) =>
    (doc.fileName || "").toLowerCase().includes(search) ||
    (doc.category || "").toLowerCase().includes(search)
  );
}

// Get all local documents
export async function getAllDocuments() {
  const db = await dbPromise;
  return db.getAll(STORE_NAME);
}

// Check local documents
export async function checkLocalDocuments() {
  const db = await dbPromise;
  const documents = await db.getAll(STORE_NAME);

  console.log("Total local documents:", documents.length);
  console.log("Local documents:", documents);

  return documents;
}

// Delete legacy document after successful cloud upload
export async function deleteLegacyDocument(id) {
  const db = await dbPromise;
  const existing = await db.get(STORE_NAME, id);

  if (!existing || existing.userId) {
    throw new Error("Legacy document not found.");
  }

  return db.delete(STORE_NAME, id);
}


// Cache cloud documents for offline viewing
export async function cacheCloudDocument(cloudDocument, fileBlob, userId) {
  const db = await dbPromise;

  const documents = await db.getAll(STORE_NAME);

  const existing = documents.find(
    (doc) =>
      doc.cloudId === String(cloudDocument._id) &&
      String(doc.userId) === String(userId)
  );

  const cachedDocument = {
    ...(existing || {}),
    fileName: cloudDocument.fileName,
    category: cloudDocument.category || "Other",
    folderId: cloudDocument.folderId || null,
    file: fileBlob,
    fileType: cloudDocument.mimeType || fileBlob.type,
    fileSize: cloudDocument.size || fileBlob.size,
    userId: String(userId),
    cloudId: String(cloudDocument._id),
    syncStatus: "synced",
    uploadedAt: cloudDocument.uploadedAt || new Date().toISOString()
  };

  if (existing) {
    return db.put(STORE_NAME, {
      ...cachedDocument,
      id: existing.id
    });
  }

  return db.add(STORE_NAME, cachedDocument);
}

// Get cached cloud documents for offline use
export async function getCachedCloudDocuments(userId) {
  if (!userId) return [];

  const db = await dbPromise;
  const documents = await db.getAll(STORE_NAME);

  return documents
    .filter(
      (doc) =>
        doc.cloudId &&
        doc.file &&
        String(doc.userId) === String(userId)
    )
    .map((doc) => ({
      ...doc,
      _id: doc.cloudId
    }));
}

// Save folder locally
export async function saveLocalFolder(folderName, userId) {
  const db = await dbPromise;

  if (!folderName?.trim() || !userId) {
    throw new Error("Folder name and User ID are required.");
  }

  return db.add(FOLDER_STORE, {
    folderName: folderName.trim(),
    userId: String(userId),
    syncStatus: "pending",
    createdAt: new Date().toISOString()
  });
}

// Get local folders
export async function getLocalFolders(userId) {
  if (!userId) return [];

  const db = await dbPromise;
  const folders = await db.getAll(FOLDER_STORE);

  return folders.filter(
    folder => String(folder.userId) === String(userId)
  );
}

// Rename local folder
export async function renameLocalFolder(id, folderName, userId) {
  const db = await dbPromise;
  const folder = await db.get(FOLDER_STORE, id);

  if (!folder || String(folder.userId) !== String(userId)) {
    throw new Error("Folder not found.");
  }

  return db.put(FOLDER_STORE, {
    ...folder,
    folderName: folderName.trim(),
    syncStatus: folder.cloudId ? "pending-update" : "pending"
  });
}

// Delete local folder and move its documents to My Documents
export async function deleteLocalFolder(id, userId) {
  const db = await dbPromise;

  const tx = db.transaction(
    [FOLDER_STORE, STORE_NAME],
    "readwrite"
  );

  const folder = await tx.objectStore(FOLDER_STORE).get(id);

  if (!folder || String(folder.userId) !== String(userId)) {
    tx.abort();
    throw new Error("Folder not found.");
  }

  const documents = await tx.objectStore(STORE_NAME).getAll();

  for (const doc of documents) {
    if (
      String(doc.folderId) === String(id) &&
      String(doc.userId) === String(userId)
    ) {
      await tx.objectStore(STORE_NAME).put({
        ...doc,
        folderId: null
      });
    }
  }

  await tx.objectStore(FOLDER_STORE).delete(id);
  await tx.done;
}

// Get folders waiting for cloud sync
export async function getPendingFolders(userId) {
  const folders = await getLocalFolders(userId);

  return folders.filter(
    folder =>
      folder.syncStatus === "pending" ||
      folder.syncStatus === "pending-update"
  );
}

// Mark folder as synced
export async function markFolderSynced(id, cloudId, userId) {
  const db = await dbPromise;
  const folder = await db.get(FOLDER_STORE, id);

  if (!folder || String(folder.userId) !== String(userId)) {
    throw new Error("Folder not found.");
  }

  return db.put(FOLDER_STORE, {
    ...folder,
    cloudId: String(cloudId),
    syncStatus: "synced"
  });
}