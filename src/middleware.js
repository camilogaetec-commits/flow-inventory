import crypto from 'node:crypto';
import mongoose from 'mongoose';

/**
 * Protección mínima mientras no exista login: si APP_ACCESS_KEY está definida,
 * cada llamada a la API debe enviar el encabezado x-access-key con ese valor.
 */
export function requireAccessKey(req, res, next) {
  const key = process.env.APP_ACCESS_KEY;
  if (!key) return next();
  const got = Buffer.from(req.get('x-access-key') || '');
  const expected = Buffer.from(key);
  if (got.length === expected.length && crypto.timingSafeEqual(got, expected)) return next();
  res.status(401).json({ error: 'Clave de acceso inválida' });
}

export function requireDb(req, res, next) {
  if (mongoose.connection.readyState === 1) return next();
  res.status(503).json({ error: 'Base de datos no disponible' });
}
