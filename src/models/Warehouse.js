import mongoose from 'mongoose';

// Bodega física. En NetSuite corresponde a una "Location".
const warehouseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    address: { type: String, trim: true },
    planUrl: { type: String }, // foto o croquis del recinto usado como fondo del mapa
    netsuite: {
      locationId: { type: String, trim: true }, // internalId de la Location en NetSuite
    },
  },
  { timestamps: true }
);

export default mongoose.model('Warehouse', warehouseSchema);
