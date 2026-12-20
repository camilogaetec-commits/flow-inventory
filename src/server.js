import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import multer from 'multer';
import { connectDB } from './db.js';
import { requireAccessKey, requireDb } from './middleware.js';
import { LOCAL_UPLOAD_DIR } from './services/storage.js';
import warehouses from './routes/warehouses.js';
import locations from './routes/locations.js';
import products from './routes/products.js';
import movements from './routes/movements.js';
import uploads from './routes/uploads.js';
import search from './routes/search.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');

// Solo necesario si el frontend se sirve desde otro dominio.
if (process.env.CORS_ORIGIN) {
  app.use(cors({ origin: process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) }));
}
app.use(express.json({ limit: '1mb' }));

// Render usa esta ruta como health check.
app.get('/api/health', (req, res) => {
  const db = mongoose.connection.readyState === 1;
  res.status(db ? 200 : 503).json({ ok: db, db: db ? 'conectada' : 'desconectada', version: '0.3.0' });
});

app.use('/api', requireAccessKey, requireDb);
app.use('/api/warehouses', warehouses);
app.use('/api/locations', locations);
app.use('/api/products', products);
app.use('/api/movements', movements);
app.use('/api/uploads', uploads); // fotos que SÍ se guardan: productos, estantes y plano
app.use('/api/search', search); // foto de consulta: NO se guarda
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

if (process.env.NODE_ENV !== 'production') app.use('/uploads', express.static(LOCAL_UPLOAD_DIR));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Manejo de errores centralizado (Express 5 captura los errores de funciones async).
app.use((err, req, res, next) => {
  if (err.code === 11000) return res.status(409).json({ error: 'Ya existe un registro con ese código.' });
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ error: err.message });
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Error interno del servidor' : err.message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Flow Inventory escuchando en http://localhost:${PORT}`));

if (process.env.MONGODB_URI) {
  connectDB(process.env.MONGODB_URI).catch((e) => console.error('No se pudo conectar a MongoDB:', e.message));
} else {
  console.warn('Falta MONGODB_URI: la API responderá 503 hasta configurarla.');
}
