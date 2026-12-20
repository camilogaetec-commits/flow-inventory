import { Router } from 'express';
import Location from '../models/Location.js';
import Product from '../models/Product.js';
import { httpError, pick } from '../utils.js';

const router = Router();
const FIELDS = ['warehouse', 'code', 'sector', 'shelf', 'level', 'position', 'description', 'photoUrl', 'map', 'netsuite', 'count'];

// GET /api/locations?warehouse=<id>
router.get('/', async (req, res) => {
  const filter = { active: true };
  if (req.query.warehouse) filter.warehouse = req.query.warehouse;
  res.json(await Location.find(filter).sort({ code: 1 }).lean());
});

router.post('/', async (req, res) => {
  res.status(201).json(await Location.create(pick(req.body, FIELDS)));
});

router.patch('/:id', async (req, res) => {
  const loc = await Location.findByIdAndUpdate(req.params.id, pick(req.body, FIELDS), { new: true, runValidators: true });
  if (!loc) throw httpError(404, 'Ubicación no encontrada');
  res.json(loc);
});

// Baja lógica: no se borra para conservar la trazabilidad de movimientos antiguos.
router.delete('/:id', async (req, res) => {
  if (await Product.exists({ location: req.params.id, active: true })) {
    throw httpError(409, 'La ubicación tiene productos asignados. Reubícalos primero.');
  }
  const loc = await Location.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
  if (!loc) throw httpError(404, 'Ubicación no encontrada');
  res.json({ ok: true });
});

export default router;
