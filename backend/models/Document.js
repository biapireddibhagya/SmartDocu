
const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    fileName: {
      type: String,
      required: true
    },

    category: {
      type: String,
      default: "Other"
    },

    folderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Folder",
      default: null,
      index: true
    },

    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    mimeType: {
      type: String,
      required: true
    },

    size: {
      type: Number,
      required: true
    },

    // Offline sync duplicate protection
    syncId: {
      type: String,
      default: undefined
    },

    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }
);

// Unique sync ID for each user; existing documents without
// syncId are excluded from this index.
documentSchema.index(
  { userId: 1, syncId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      syncId: { $type: "string" }
    }
  }
);

module.exports = mongoose.model("Document", documentSchema);
