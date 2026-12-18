import 'dotenv/config';
import mongoose from 'mongoose';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI in server/.env before starting.');
  process.exit(1);
}
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const app = createApp();
  const path = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  app.use(express.static(path));
  app.get('/{*path}', (_req, res) => res.sendFile(path + 'index.html'));
  const server = app.listen(process.env.PORT || 5000, () => console.log('IncidentLens API on port ' + (process.env.PORT || 5000)));
  const shutdown = () => server.close(async () => { await mongoose.disconnect(); process.exit(0); });
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
} catch (error) {
  console.error('Database startup failed:', error.message); process.exit(1);
}

