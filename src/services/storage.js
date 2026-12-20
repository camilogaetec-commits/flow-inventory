import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import { httpError } from '../utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };

/**
 * Guarda una imagen y devuelve su URL pública.
 * - Producción: Cloudinary (variable CLOUDINARY_URL). El disco de Render no es persistente.
 * - Desarrollo local sin Cloudinary: carpeta ./uploads servida en /uploads.
 */
export async function saveImage(buffer, mimetype, folder = 'flow-inventory') {
  if (process.env.CLOUDINARY_URL) {
    cloudinary.config({ secure: true }); // lee CLOUDINARY_URL del entorno
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder, resource_type: 'image' }, (err, result) => (err ? reject(err) : resolve(result.secure_url)))
        .end(buffer);
    });
  }
  if (process.env.NODE_ENV === 'production') {
    throw httpError(503, 'Almacenamiento de imágenes no configurado (falta CLOUDINARY_URL)');
  }
  await fs.mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
  const name = `${crypto.randomUUID()}.${EXT[mimetype] || 'jpg'}`;
  await fs.writeFile(path.join(LOCAL_UPLOAD_DIR, name), buffer);
  return `/uploads/${name}`;
}
