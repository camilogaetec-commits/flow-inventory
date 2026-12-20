import { Router } from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Movement from '../models/Movement.js';
import { escapeRegex, httpError, pick } from '../utils.js';

const router = Router();
const FIELDS = ['code', 'name', 'category', 'unit', 'min', 'location', 'photoUrl', 'notes', 'netsuite'];

function clean(data) {
  if (data.location === '') data.location = null;
  return data;
}

// Código automático por categoría: MAT-0001, HER-0001… (si el bodeguero no ingresa uno)
const PREFIX = { 'Material eléctrico': 'MAT', Herramientas: 'HER', Equipos: 'EQP', Repuestos: 'REP', EPP: 'EPP', Otros: 'OTR' };
async function nextCode(category, session) {
  const prefix = PREFIX[category] || 'OTR';
  const last = await Product.findOne({ code: new RegExp(`^${prefix}-\\d{4}$`) }).sort({ code: -1 }).session(session).lean();
  const n = last ? Number(last.code.slice(prefix.length + 1)) + 1 : 1;
  return `${prefix}-${String(n).padStart(4, '0')}`;
}

// GET /api/products?q=texto&location=<id>
router.get('/', async (req, res) => {
  const filter = { active: true };
  if (req.query.location) filter.location = req.query.location;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: rx }, { code: rx }];
  }
  res.json(await Product.find(filter).sort({ name: 1 }).lean());
});

router.get('/:id', async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product) throw httpError(404, 'Producto no encontrado');
  res.json(product);
});

// Crea el producto y, si trae stock inicial, registra la "Entrada" en la misma transacción.
router.post('/', async (req, res) => {
  const data = clean(pick(req.body, FIELDS));
  const initial = Math.max(0, Number(req.body.stock) || 0);
  const person = String(req.body.person || '').trim();

  const session = await mongoose.startSession();
  let product;
  try {
    await session.withTransaction(async () => {
      if (!String(data.code || '').trim()) data.code = await nextCode(data.category, session);
      [product] = await Product.create([{ ...data, stock: initial }], { session });
      if (initial > 0) {
        await Movement.create(
          [{ product: product._id, location: product.location, type: 'Entrada', qty: initial, stockAfter: initial, person, ref: 'Stock inicial' }],
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json(product);
});

// Edita datos del producto. El stock no se puede modificar aquí: solo con movimientos.
router.patch('/:id', async (req, res) => {
  const data = clean(pick(req.body, FIELDS));
  const product = await Product.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
  if (!product) throw httpError(404, 'Producto no encontrado');
  res.json(product);
});

export default router;
