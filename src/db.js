import mongoose from 'mongoose';

export async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  // MONGODB_DB permite usar el mismo cluster de Flow Energy con una base separada (por defecto flow_inventory).
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, dbName: process.env.MONGODB_DB || 'flow_inventory' });
  console.log('MongoDB conectado:', mongoose.connection.name);
}
