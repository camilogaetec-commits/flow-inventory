import { Router } from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Movement from '../models/Movement.js';
import { escapeRegex, httpError, pick } from '../utils.js';

const router = Router();
const FIELDS = ['code', 'barcode', 'name', 'category', 'unit', 'min', 'location', 'photoUrl', 'notes', 'netsuite'];

function clean(data) {
  if (data.location === '') data.location = null;
  if (Object.hasOwn(data, 'barcode')) {
    if (data.barcode != null && typeof data.barcode !== 'string') throw httpError(400, 'El código de barras debe ser texto.');
    const barcode = (data.barcode || '').trim();
    if (barcode && !/^[A-Za-z0-9][A-Za-z0-9._\/-]{0,127}$/.test(barcode)) throw httpError(400, 'Código de barras inválido: usa letras, números, punto, guion o barra, hasta 128 caracteres.');
    data.barcode = barcode || null;
  }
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
  if (typeof req.query.barcode === 'string') filter.barcode = req.query.barcode.trim();
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: rx }, { code: rx }, { barcode: rx }];
  }
  res.json(await Product.find(filter).sort({ name: 1 }).lean());
});

router.get('/:id', async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product) throw httpError(404, 'Producto no encontrado');
  res.json(product);
});

// Requisitos del levantamiento. Marca/modelo/observaciones se conservan en notes.
function validateCapture(data, stock) {
  const filled = value => typeof value === 'string' && value.trim().length > 0;
  const categories = ['Material eléctrico', 'Herramientas', 'Equipos', 'Repuestos', 'EPP', 'Otros'];
  const units = ['unidad', 'metro', 'rollo', 'caja', 'kg', 'litro', 'set', 'par'];
  const validQty = value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value)) && Number(value) >= 0;
  if (!filled(data.name) || !filled(data.photoUrl)) throw httpError(400, 'Nombre y fotografía son obligatorios.');
  if (!data.location || !mongoose.isValidObjectId(data.location)) throw httpError(400, 'Selecciona una ubicación válida.');
  if (!categories.includes(data.category) || !units.includes(data.unit)) throw httpError(400, 'Categoría y unidad son obligatorias.');
  if (!validQty(stock) || !validQty(data.min)) throw httpError(400, 'Cantidad y stock mínimo son obligatorios y no negativos.');
  const notes = String(data.notes || '');
  if (!/^Marca:[ \t]*\S[^\r\n]*/mi.test(notes) || !/^Modelo\/referencia:[ \t]*\S[^\r\n]*/mi.test(notes) || !/^Observaciones:[ \t]*\S[^\r\n]*/mi.test(notes)) {
    throw httpError(400, 'Completa marca, modelo/referencia y observaciones. Usa Sin marca, No identificado o Sin observaciones cuando corresponda.');
  }
}

// Crea el producto y, si trae stock inicial, registra la "Entrada" en la misma transacción.
router.post('/', async (req, res) => {
  const data = clean(pick(req.body, FIELDS));
  validateCapture(data, req.body.stock);
  if (data.barcode && await Product.exists({ barcode: data.barcode })) throw httpError(409, 'Este código de barras ya está registrado.');
  const initial = Number(req.body.stock);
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
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.barcode) throw httpError(409, 'Este código de barras ya está registrado.');
    throw err;
  } finally {
    await session.endSession();
  }
  res.status(201).json(product);
});

// Edita datos del producto. El stock no se puede modificar aquí: solo con movimientos.
router.patch('/:id', async (req, res) => {
  const data = clean(pick(req.body, FIELDS));
  const previous = await Product.findById(req.params.id).lean();
  if (!previous) throw httpError(404, 'Producto no encontrado');
  validateCapture({ ...previous, ...data }, previous.stock);
  if (data.barcode && await Product.exists({ barcode: data.barcode, _id: { $ne: req.params.id } })) throw httpError(409, 'Este código de barras ya está registrado.');
  let product;
  try { product = await Product.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }); }
  catch (err) {
    if (err.code === 11000 && err.keyPattern?.barcode) throw httpError(409, 'Este código de barras ya está registrado.');
    throw err;
  }
  if (!product) throw httpError(404, 'Producto no encontrado');
  res.json(product);
});

export default router;
