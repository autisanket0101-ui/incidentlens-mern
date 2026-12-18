import 'dotenv/config';
import mongoose from 'mongoose';
import { seedSamples } from './seed-data.js';

if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI in server/.env before seeding.');
  process.exit(1);
}
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const count = await seedSamples();
  console.log(count ? `Loaded ${count} sample incidents.` : 'Workspace already contains incidents. No records were changed.');
} catch (error) {
  console.error('Seeding failed:', error.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
