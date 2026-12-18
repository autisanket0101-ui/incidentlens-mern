import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { seedSamples } from '../server/src/seed-data.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(new URL('../server/package.json', import.meta.url));
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const dataPath = resolve(root, 'server/.mongodb');
mkdirSync(dataPath, { recursive: true });
let mongo;
const children = [];
let stopping = false;

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  await mongoose.disconnect();
  await mongo?.stop({ doCleanup: false });
  process.exit(code);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

try {
  mongo = await MongoMemoryServer.create({
    binary: { version: '7.0.24' },
    instance: { dbPath: dataPath, storageEngine: 'wiredTiger' }
  });
  const uri = mongo.getUri('incidentlens');
  await mongoose.connect(uri);
  const count = await seedSamples();
  console.log('MongoDB connected. ' + (count ? 'Loaded ' + count + ' sample incidents.' : 'Existing incidents preserved.'));
  await mongoose.disconnect();
  const env = { ...process.env, MONGODB_URI: uri, PORT: '5000' };
  children.push(spawn(process.execPath, ['src/index.js'], { cwd: resolve(root, 'server'), env, stdio: 'inherit' }));
  children.push(spawn(process.execPath, [resolve(root, 'client/node_modules/vite/bin/vite.js'), '--host', '127.0.0.1'], {
    cwd: resolve(root, 'client'), env, stdio: 'inherit'
  }));
  children.forEach(child => {
    child.on('exit', code => stop(code || 0));
    child.on('error', error => { console.error(error.message); stop(1); });
  });
  if (process.argv.includes('--verify')) {
    let verified = false;
    for (let i = 0; i < 30 && !stopping; i++) {
      try {
        const health = await (await fetch('http://127.0.0.1:5000/api/health')).json();
        const summary = await (await fetch('http://127.0.0.1:5000/api/summary')).json();
        if (health.database === 'connected' && summary.total > 0) {
          console.log('Verified API database connection and ' + summary.total + ' incidents.');
          verified = true;
          break;
        }
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    if (!verified) console.error('API verification failed.');
    await stop(verified ? 0 : 1);
  }
} catch (error) {
  console.error('Local startup failed:', error.message);
  await stop(1);
}
