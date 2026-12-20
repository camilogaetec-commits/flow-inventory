import { Router } from 'express';
import multer from 'multer';
import { saveImage } from '../services/storage.js';
import { httpError } from '../utils.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith('image/') ? cb(null, true) : cb(httpError(400, 'Solo se permiten imágenes')),
});

// POST /api/uploads  (multipart/form-data, campo "photo") → { url }
router.post('/', upload.single('photo'), async (req, res) => {
  if (!req.file) throw httpError(400, 'Falta la imagen (campo "photo")');
  const url = await saveImage(req.file.buffer, req.file.mimetype);
  res.status(201).json({ url });
});

export default router;
