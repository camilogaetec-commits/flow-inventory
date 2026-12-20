import mongoose from 'mongoose';

// Posición física dentro de una bodega (Sector → Estante → Nivel → Posición).
// En NetSuite corresponde a un "Bin". El código (p. ej. A-02-1) debe ser igual al Bin Number.
const locationSchema = new mongoose.Schema(
  {
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    sector: { type: String, trim: true },
    shelf: { type: String, trim: true },
    level: { type: String, trim: true },
    position: { type: String, trim: true },
    description: { type: String, trim: true },
    photoUrl: { type: String },
    // Posición en el plano, en % del ancho/alto de la imagen (independiente de la resolución).
    map: {
      x: { type: Number, min: 0, max: 100 },
      y: { type: Number, min: 0, max: 100 },
      w: { type: Number, min: 1, max: 100, default: 10 },
      h: { type: Number, min: 1, max: 100, default: 12 },
    },
    netsuite: {
      binId: { type: String, trim: true }, // internalId del Bin en NetSuite
    },
    // Avance del levantamiento físico
    count: {
      status: { type: String, enum: ['pendiente', 'contado'], default: 'pendiente' },
      at: { type: Date },
      by: { type: String, trim: true },
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

locationSchema.index({ warehouse: 1, code: 1 }, { unique: true });

export default mongoose.model('Location', locationSchema);
