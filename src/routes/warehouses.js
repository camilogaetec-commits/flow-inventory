import { Router } from 'express';
import Warehouse from '../models/Warehouse.js';
import { httpError, pick } from '../utils.js';

const router = Router();
const FIELDS = ['name', 'address', 'planUrl', 'netsuite'];

router.get('/', async (req, res) => {
  res.json(await Warehouse.find().sort({ name: 1 }).lean());
});

router.post('/', async (req, res) => {
  res.status(201).json(await Warehouse.create(pick(req.body, FIELDS)));
});

router.patch('/:id', async (req, res) => {
  const wh = await Warehouse.findByIdAndUpdate(req.params.id, pick(req.body, FIELDS), { new: true, runValidators: true });
  if (!wh) throw httpError(404, 'Bodega no encontrada');
  res.json(wh);
});

export default router;
