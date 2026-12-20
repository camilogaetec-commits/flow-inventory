import mongoose from 'mongoose';

// Registro inmutable de entradas y salidas. Es la trazabilidad del stock.
const movementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    // Ajuste = corrección por conteo físico (qty es la diferencia absoluta, delta lleva el signo)
    type: { type: String, enum: ['Entrada', 'Salida', 'Ajuste'], required: true },
    qty: { type: Number, required: true, min: 0 },
    delta: { type: Number },
    stockAfter: { type: Number }, // stock resultante, útil para auditoría
    person: { type: String, trim: true },
    ref: { type: String, trim: true }, // OC, guía, vale, proyecto…
    notes: { type: String, trim: true },
    source: { type: String, enum: ['app', 'netsuite'], default: 'app' },
    netsuite: {
      synced: { type: Boolean, default: false },
      transactionId: { type: String },
    },
  },
  { timestamps: true }
);

movementSchema.index({ createdAt: -1 });
movementSchema.index({ product: 1, createdAt: -1 });

export default mongoose.model('Movement', movementSchema);
