import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createItem, getItems, deleteItem } from '../controllers/itemController.js';
import auth from '../middleware/auth.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.fieldname}${path.extname(file.originalname)}`);
  }
});

// Updated Multer configuration with file size and image type limits
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 1024 * 1024 * 1 // 1 MB limit per file
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed'));
    }
    cb(null, true);
  }
});

// Middleware for handling the file upload and errors
const uploadMiddleware = upload.array('images', 2);

// The POST route now includes a custom error handler for Multer
router.post('/', auth, (req, res) => {
  uploadMiddleware(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      // A Multer error occurred when uploading.
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: "File is too large. Maximum size is 1MB." });
      }
      // Handle other potential Multer errors (e.g., too many files)
      return res.status(400).json({ message: err.message });
    } else if (err) {
      return res.status(400).json({ message: err.message });
    }

    createItem(req, res);
  });
});

router.get('/', auth, getItems);
router.delete('/:id', auth, deleteItem);

export default router;