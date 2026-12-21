import mongoose from 'mongoose';

// Material o artículo. En NetSuite corresponde a un "Inventory Item".
const productSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true }, // si llega vacío, la API asigna MAT-0001, HER-0001…
    barcode: { type: String, trim: true, maxlength: 128 }, // opcional, conserva ceros iniciales
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: 'Otros' },
    unit: { type: String, required: true, trim: true, default: 'unidad' },
    // El stock SOLO cambia mediante movimientos (ver routes/movements.js).
    stock: { type: Number, default: 0, min: 0 },
    min: { type: Number, default: 0, min: 0 },
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    photoUrl: { type: String },
    notes: { type: String, trim: true },
    netsuite: {
      internalId: { type: String, trim: true },
      itemId: { type: String, trim: true }, // "Item Name/Number" en NetSuite
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ barcode: 1 }, { unique: true, partialFilterExpression: { barcode: { $type: 'string' } } });
productSchema.index({ name: 1 });
productSchema.index({ location: 1 });

export default mongoose.model('Product', productSchema);
