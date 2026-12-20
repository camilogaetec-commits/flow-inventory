import { Router } from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Movement from '../models/Movement.js';
import { httpError } from '../utils.js';

const router = Router();

// GET /api/movements?limit=50&product=<id>
router.get('/', async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 50));
  const filter = req.query.product ? { product: req.query.product } : {};
  res.json(await Movement.find(filter).sort({ createdAt: -1 }).limit(limit).lean());
});

/**
 * POST /api/movements
 *  - Entrada / Salida: { product, type, qty, person, ref, notes }
 *  - Ajuste (conteo físico): { product, type: 'Ajuste', countedQty, person, notes }
 *    deja el stock en countedQty y registra la diferencia.
 */
router.post('/', async (req, res) => {
  const { product, type, person, ref, notes } = req.body;
  if (!['Entrada', 'Salida', 'Ajuste'].includes(type)) throw httpError(400, 'Tipo de movimiento inválido');

  const session = await mongoose.startSession();
  let movement = null;
  try {
    await session.withTransaction(async () => {
      if (type === 'Ajuste') {
        const counted = Number(req.body.countedQty);
        if (!(counted >= 0)) throw httpError(400, 'La cantidad contada debe ser 0 o más');
        const before = await Product.findOne({ _id: product, active: true }).session(session);
        if (!before) throw httpError(404, 'Producto no encontrado');
        const delta = Math.round((counted - before.stock) * 100) / 100;
        if (delta === 0) return; // sin diferencia: no se registra movimiento
        // Condición sobre el stock leído: si alguien lo cambió entre medio, la transacción se reintenta/falla.
        const updated = await Product.findOneAndUpdate(
          { _id: product, stock: before.stock },
          { $set: { stock: counted } },
          { new: true, session }
        );
        if (!updated) throw httpError(409, 'El stock cambió mientras contabas. Vuelve a intentarlo.');
        [movement] = await Movement.create(
          [{ product: updated._id, location: updated.location, type, qty: Math.abs(delta), delta, stockAfter: counted, person, ref: ref || 'Conteo físico', notes }],
          { session }
        );
        return;
      }

      const qty = Number(req.body.qty);
      if (!(qty > 0)) throw httpError(400, 'La cantidad debe ser mayor que 0');
      // Para una salida, la condición stock >= qty evita stock negativo aunque dos personas registren a la vez.
      const filter = { _id: product, active: true };
      if (type === 'Salida') filter.stock = { $gte: qty };
      const updated = await Product.findOneAndUpdate(
        filter,
        { $inc: { stock: type === 'Entrada' ? qty : -qty } },
        { new: true, session }
      );
      if (!updated) {
        const exists = await Product.exists({ _id: product }).session(session);
        throw exists ? httpError(409, 'Stock insuficiente') : httpError(404, 'Producto no encontrado');
      }
      [movement] = await Movement.create(
        [{ product: updated._id, location: updated.location, type, qty, delta: type === 'Entrada' ? qty : -qty, stockAfter: updated.stock, person, ref, notes }],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
  if (!movement) return res.json({ ok: true, unchanged: true });
  res.status(201).json(movement);
});

export default router;
