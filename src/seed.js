// Carga datos de ejemplo: npm run seed  (solo agrega lo que no existe)
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import Warehouse from './models/Warehouse.js';
import Location from './models/Location.js';
import Product from './models/Product.js';
import Movement from './models/Movement.js';

if (!process.env.MONGODB_URI) {
  console.error('Define MONGODB_URI en .env');
  process.exit(1);
}
await connectDB(process.env.MONGODB_URI);

const wh =
  (await Warehouse.findOne({ name: 'Bodega central' })) ||
  (await Warehouse.create({ name: 'Bodega central', netsuite: { locationId: '' } }));

const locs = [
  { code: 'A-01-1', sector: 'A', shelf: '01', level: '1', description: 'Cables', map: { x: 18, y: 30, w: 10, h: 16 } },
  { code: 'A-02-1', sector: 'A', shelf: '02', level: '1', description: 'Protecciones eléctricas', map: { x: 18, y: 56, w: 10, h: 16 } },
  { code: 'B-01-1', sector: 'B', shelf: '01', level: '1', description: 'Conectores', map: { x: 45, y: 30, w: 10, h: 16 } },
  { code: 'B-02-2', sector: 'B', shelf: '02', level: '2', description: 'Rieles y canalización', map: { x: 45, y: 56, w: 10, h: 16 } },
  { code: 'C-01-1', sector: 'C', shelf: '01', level: '1', description: 'Equipos de piso', map: { x: 75, y: 40, w: 18, h: 26 } },
];
const byCode = {};
for (const l of locs) {
  byCode[l.code] =
    (await Location.findOne({ warehouse: wh._id, code: l.code })) || (await Location.create({ ...l, warehouse: wh._id }));
}

const items = [
  { code: 'MAT-CAB-006', name: 'Cable solar 6 mm² rojo', category: 'Material eléctrico', unit: 'rollo', stock: 12, min: 4, loc: 'A-01-1' },
  { code: 'MAT-CAB-001', name: 'Cable EVA 2,5 mm²', category: 'Material eléctrico', unit: 'metro', stock: 180, min: 50, loc: 'A-01-1' },
  { code: 'MAT-PRO-216', name: 'Interruptor termomagnético 2x16A', category: 'Material eléctrico', unit: 'unidad', stock: 3, min: 5, loc: 'A-02-1' },
  { code: 'MAT-CON-MC4', name: 'Conector MC4 (par)', category: 'Material eléctrico', unit: 'set', stock: 46, min: 20, loc: 'B-01-1' },
  { code: 'EQP-INV-5K', name: 'Inversor híbrido 5 kW', category: 'Equipos', unit: 'unidad', stock: 2, min: 1, loc: 'C-01-1' },
];
for (const it of items) {
  if (await Product.exists({ code: it.code })) continue;
  const { loc, ...data } = it;
  const p = await Product.create({ ...data, location: byCode[loc]._id });
  await Movement.create({ product: p._id, location: p.location, type: 'Entrada', qty: p.stock, stockAfter: p.stock, person: 'Seed', ref: 'Stock inicial' });
}

console.log('Datos de ejemplo cargados.');
await mongoose.disconnect();
