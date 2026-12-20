import { Router } from 'express';
import multer from 'multer';
import { httpError } from '../utils.js';

/**
 * Consulta por foto: la imagen es SOLO CONSULTIVA.
 * - Se recibe en memoria (memoryStorage), nunca toca disco ni Cloudinary.
 * - No se registra en MongoDB.
 * - El buffer se descarta al terminar la petición.
 * NO usar services/storage.js en esta ruta.
 */
const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith('image/') ? cb(null, true) : cb(httpError(400, 'Solo se permiten imágenes')),
});

// POST /api/search/photo  (multipart, campo "photo") → { candidates: [{ product, score }] }
router.post('/photo', upload.single('photo'), async (req, res) => {
  if (!req.file) throw httpError(400, 'Falta la imagen (campo "photo")');
  try {
    // Próxima etapa: enviar req.file.buffer al modelo de visión, obtener texto de la etiqueta
    // (marca, modelo, código) y buscar coincidencias en Product. Devolver solo IDs y puntajes.
    throw httpError(501, 'La identificación visual aún no está disponible. Busca por nombre o código.');
  } finally {
    req.file.buffer = null; // se libera explícitamente; nada queda persistido
  }
});

export default router;
