
const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const cors = require("cors");
const multer = require("multer");
require("dotenv").config();

const Document = require("./models/Document");
const Folder = require("./models/Folder");
const verifyToken = require("./middleware/authMiddleware");

const app = express();

app.use(cors({
  origin: [
    "http://localhost:5173",
    "https://smartdocu.onrender.com"
  ]
}));

app.use(express.json());

// Multer memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024
  }
});

let gridFSBucket;

// User Schema
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  resetPasswordToken: {
  type: String,
  default: null
},
resetPasswordExpires: {
  type: Date,
  default: null
}
});

const User = mongoose.model("User", userSchema);

// BREVO EMAIL SERVICE
async function sendPasswordResetEmail(to, resetLink) {
  if (!process.env.BREVO_API_KEY) {
    throw new Error("BREVO_API_KEY is missing.");
  }

  const response = await fetch(
    "https://api.brevo.com/v3/smtp/email",
    {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        sender: {
          name: "SmartDoc",
          email: "biapireddibhagya@gmail.com"
        },
        to: [{ email: to }],
        subject: "SmartDoc Password Reset",
        textContent:
          `Use this link to reset your SmartDoc password. It expires in 15 minutes: ${resetLink}`
      })
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message || "Brevo email sending failed."
    );
  }

  return result;
}




// SIGNUP API
app.post("/api/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Please fill all fields."
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters."
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase()
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name,
      email,
      password: hashedPassword
    });

    await newUser.save();

    res.status(201).json({
      message: "Signup successful."
    });

  } catch (error) {
    console.error("Signup error:", error);

    res.status(500).json({
      message: "Signup failed."
    });
  }
});

// FORGOT PASSWORD API
app.post("/api/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Please enter your email."
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim()
    });

    // Same response for existing and non-existing accounts
    if (!user) {
      return res.json({
        message: "If the account exists, a reset email will be sent."
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    user.resetPasswordToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;

    await user.save();

    const resetLink =
      `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

    try {
    await sendPasswordResetEmail(user.email, resetLink);
    } catch (emailError) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();

      throw emailError;
    }

    res.json({
      message: "If the account exists, a reset email will be sent."
    });

  } catch (error) {
    console.error("Forgot password error:", error.message);

    res.status(500).json({
      message: "Unable to process password reset request."
    });
  }
});


 // RESET PASSWORD API
app.post("/api/reset-password/:token", async (req, res) => {
  try {
    const { password } = req.body;
    const { token } = req.params;

    if (!password || password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters."
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        message: "Reset link is invalid or expired."
      });
    }

    user.password = await bcrypt.hash(password, 10);

    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;

    await user.save();

    res.json({
      message: "Password reset successful. Please login."
    });

  } catch (error) {
    console.error("Reset password error:", error);

    res.status(500).json({
      message: "Password reset failed."
    });
  }
});

// LOGIN API
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Please enter email and password."
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase()
    });

    if (!user) {
      return res.status(401).json({
        message: "Account not found. Please sign up."
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Incorrect password."
      });
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      message: "Login failed."
    });
  }
});


// UPLOAD DOCUMENT API
app.post(
  "/api/documents/upload",
  verifyToken,
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message: "Please select a file."
        });
      }
// CHECK DUPLICATE OFFLINE SYNC
if (req.body.syncId) {
  const existingDocument = await Document.findOne({
    userId: req.userId,
    syncId: req.body.syncId
  });

  if (existingDocument) {
    return res.status(200).json({
      message: "Document already synced.",
      document: existingDocument
    });
  }
}
      // CHECK FOLDER OWNERSHIP
      let folderId = null;

      if (req.body.folderId) {
        const folder = await Folder.findOne({
          _id: req.body.folderId,
          userId: req.userId
        });

        if (!folder) {
          return res.status(404).json({
            message: "Folder not found."
          });
        }

        folderId = folder._id;
      }

      const fileId = await new Promise((resolve, reject) => {
        const uploadStream = gridFSBucket.openUploadStream(
          req.file.originalname,
          {
            contentType: req.file.mimetype,
            metadata: {
              userId: req.userId
            }
          }
        );

        uploadStream.on("error", reject);

        uploadStream.on("finish", () => {
          resolve(uploadStream.id);
        });

        uploadStream.end(req.file.buffer);
      });

      try {
        const newDocument = await Document.create({
          userId: req.userId,
          fileName: req.file.originalname,
          category: req.body.category || "Other",
          folderId,
          fileId,
          mimeType: req.file.mimetype,
          syncId: req.body.syncId || undefined,
          size: req.file.size
        });

        res.status(201).json({
          message: "Document uploaded successfully.",
          document: newDocument
        });

      } catch (error) {
        await gridFSBucket.delete(fileId);
        throw error;
      }

    } catch (error) {
      console.error("Upload error:", error);

      res.status(500).json({
        message: "Document upload failed."
      });
    }
  }
);



// CREATE FOLDER API
app.post("/api/folders", verifyToken, async (req, res) => {
  try {
    const folderName = req.body.folderName?.trim();

    if (!folderName) {
      return res.status(400).json({
        message: "Folder name is required."
      });
    }

    const existingFolder = await Folder.findOne({
      userId: req.userId,
      folderName: {
        $regex: `^${folderName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i"
      }
    });

    if (existingFolder) {
      return res.status(409).json({
        message: "Folder already exists."
      });
    }

    const newFolder = await Folder.create({
      userId: req.userId,
      folderName
    });

    res.status(201).json({
      message: "Folder created successfully.",
      folder: newFolder
    });

  } catch (error) {
    console.error("Create folder error:", error);

    res.status(500).json({
      message: "Could not create folder."
    });
  }
});

 // GET USER FOLDERS API
app.get("/api/folders", verifyToken, async (req, res) => {
  try {
    const folders = await Folder.find({
      userId: req.userId
    }).sort({ createdAt: -1 });

    res.json(folders);

  } catch (error) {
    console.error("Fetch folders error:", error);

    res.status(500).json({
      message: "Could not load folders."
    });
  }
});



// GET USER DOCUMENTS API
app.get("/api/documents", verifyToken, async (req, res) => {
  try {
    const query = {
      userId: req.userId
    };

    // FILTER DOCUMENTS BY FOLDER
    if (req.query.folderId === "none") {
      query.folderId = null;
    } else if (req.query.folderId) {
      const folder = await Folder.findOne({
        _id: req.query.folderId,
        userId: req.userId
      });

      if (!folder) {
        return res.status(404).json({
          message: "Folder not found."
        });
      }

      query.folderId = folder._id;
    }

    const documents = await Document.find(query)
      .sort({ uploadedAt: -1 });

    res.json(documents);

  } catch (error) {
    console.error("Fetch documents error:", error);

    res.status(500).json({
      message: "Could not load documents."
    });
  }
});



 // RENAME FOLDER API
app.put("/api/folders/:id", verifyToken, async (req, res) => {
  try {
    const folderName = req.body.folderName?.trim();

    if (!folderName) {
      return res.status(400).json({
        message: "Folder name is required."
      });
    }

    const folder = await Folder.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!folder) {
      return res.status(404).json({
        message: "Folder not found."
      });
    }

    const duplicate = await Folder.findOne({
      userId: req.userId,
      folderName: {
        $regex: `^${folderName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i"
      },
      _id: { $ne: folder._id }
    });

    if (duplicate) {
      return res.status(409).json({
        message: "Folder already exists."
      });
    }

    folder.folderName = folderName;
    await folder.save();

    res.json({
      message: "Folder renamed successfully.",
      folder
    });

  } catch (error) {
    console.error("Rename folder error:", error);

    res.status(500).json({
      message: "Could not rename folder."
    });
  }
});


// DELETE FOLDER API

app.delete("/api/folders/:id", verifyToken, async (req, res) => {
  try {
    const folder = await Folder.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!folder) {
      return res.status(404).json({
        message: "Folder not found."
      });
    }

    // Move folder documents to My Documents
    await Document.updateMany(
      {
        userId: req.userId,
        folderId: folder._id
      },
      {
        $set: { folderId: null }
      }
    );

    // Delete only folder
    await Folder.deleteOne({
      _id: folder._id,
      userId: req.userId
    });

    res.json({
      message: "Folder deleted successfully. Documents moved to My Documents."
    });

  } catch (error) {
    console.error("Delete folder error:", error);

    res.status(500).json({
      message: "Could not delete folder."
    });
  }
});



// COMMON VIEW / DOWNLOAD FUNCTION
async function streamDocument(req, res, asAttachment) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid document ID."
      });
    }

    const doc = await Document.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!doc) {
      return res.status(404).json({
        message: "Document not found."
      });
    }

    const fileExists = await mongoose.connection.db
      .collection("uploads.files")
      .findOne({ _id: doc.fileId });

    if (!fileExists) {
      return res.status(404).json({
        message: "File not found in storage."
      });
    }

    const disposition = asAttachment ? "attachment" : "inline";

    res.setHeader(
      "Content-Type",
      doc.mimeType || "application/octet-stream"
    );

    res.setHeader(
      "Content-Disposition",
      `${disposition}; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`
    );

    res.setHeader("X-Content-Type-Options", "nosniff");

    const downloadStream = gridFSBucket.openDownloadStream(doc.fileId);

    downloadStream.on("error", (error) => {
      console.error("File stream error:", error);

      if (!res.headersSent) {
        res.status(404).json({
          message: "Unable to read file."
        });
      } else {
        res.destroy();
      }
    });

    downloadStream.pipe(res);

  } catch (error) {
    console.error("Document stream error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        message: "Could not open document."
      });
    }
  }
}

// VIEW DOCUMENT API
app.get(
  "/api/documents/:id/view",
  verifyToken,
  (req, res) => streamDocument(req, res, false)
);

// DOWNLOAD DOCUMENT API
app.get(
  "/api/documents/:id/download",
  verifyToken,
  (req, res) => streamDocument(req, res, true)
);

// RENAME DOCUMENT API
app.put("/api/documents/:id", verifyToken, async (req, res) => {
  try {
    const { fileName } = req.body;

    if (!fileName || !fileName.trim()) {
      return res.status(400).json({
        message: "Please enter a valid file name."
      });
    }

    const doc = await Document.findOneAndUpdate(
      {
        _id: req.params.id,
        userId: req.userId
      },
      {
        fileName: fileName.trim()
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!doc) {
      return res.status(404).json({
        message: "Document not found."
      });
    }

    res.json({
      message: "Document renamed successfully.",
      document: doc
    });

  } catch (error) {
    console.error("Rename error:", error);

    res.status(500).json({
      message: "Rename failed."
    });
  }
});


// MOVE DOCUMENT TO FOLDER API
app.put(
  "/api/documents/:id/move",
  verifyToken,
  async (req, res) => {
    try {
      const { folderId } = req.body;

      let selectedFolderId = null;

      // If folderId is provided, verify folder ownership
      if (folderId) {
        const folder = await Folder.findOne({
          _id: folderId,
          userId: req.userId
        });

        if (!folder) {
          return res.status(404).json({
            message: "Folder not found."
          });
        }

        selectedFolderId = folder._id;
      }

      const doc = await Document.findOneAndUpdate(
        {
          _id: req.params.id,
          userId: req.userId
        },
        {
          folderId: selectedFolderId
        },
        {
          new: true,
          runValidators: true
        }
      );

      if (!doc) {
        return res.status(404).json({
          message: "Document not found."
        });
      }

      res.json({
        message: "Document moved successfully.",
        document: doc
      });

    } catch (error) {
      console.error("Move document error:", error);

      res.status(500).json({
        message: "Could not move document."
      });
    }
  }
);

// DELETE DOCUMENT API
app.delete("/api/documents/:id", verifyToken, async (req, res) => {
  try {
    const doc = await Document.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!doc) {
      return res.status(404).json({
        message: "Document not found."
      });
    }

    await gridFSBucket.delete(doc.fileId);
    await Document.deleteOne({ _id: doc._id });

    res.json({
      message: "Document deleted successfully."
    });

  } catch (error) {
    console.error("Delete error:", error);

    res.status(500).json({
      message: "Delete failed."
    });
  }
});

// SERVER START
const PORT = process.env.PORT || 5000;

if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
  console.error("MONGO_URI or JWT_SECRET is missing in .env");
  process.exit(1);
}

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected Successfully!");

    gridFSBucket = new mongoose.mongo.GridFSBucket(
      mongoose.connection.db,
      {
        bucketName: "uploads"
      }
    );

    console.log("GridFS Storage Ready!");

    app.listen(PORT, () => {
      console.log(`SmartDoc server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
  });

// Upload error handling
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message: "File upload error. Maximum file size is 20 MB."
    });
  }

  console.error("Server error:", error);

  res.status(500).json({
    message: "Internal server error."
  });
});
