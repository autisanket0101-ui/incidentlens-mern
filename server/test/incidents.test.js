import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';

let mongo;
const app = createApp();
before(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  await mongoose.connect(mongo.getUri());
});
after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

test('incident lifecycle updates service health and analytics', async () => {
  const created = await request(app).post('/api/incidents').send({
    title: 'Checkout failure', service: 'Checkout API', severity: 'Critical', owner: 'Alex'
  }).expect(201);
  const id = created.body._id;
  let summary = (await request(app).get('/api/summary').expect(200)).body;
  assert.equal(summary.critical, 1);
  assert.equal(summary.health.find(s => s.name === 'Checkout API').health, 'Down');
  const noted = await request(app).post('/api/incidents/' + id + '/notes')
    .send({ message: 'Investigating failed requests', author: 'Alex' }).expect(200);
  assert.equal(noted.body.status, 'Investigating');
  assert.equal(noted.body.timeline.length, 2);
  await request(app).patch('/api/incidents/' + id).send({ owner: 'Priya', severity: 'High' }).expect(200);
  summary = (await request(app).get('/api/summary').expect(200)).body;
  assert.equal(summary.health.find(s => s.name === 'Checkout API').health, 'Degraded');
  const resolved = await request(app).post('/api/incidents/' + id + '/resolve')
    .send({ rootCause: 'Corrected the connection configuration.' }).expect(200);
  assert.equal(resolved.body.status, 'Resolved');
  assert.ok(resolved.body.resolvedAt);
  summary = (await request(app).get('/api/summary').expect(200)).body;
  assert.equal(summary.active, 0);
  assert.equal(summary.resolved, 1);
  assert.equal(summary.health.find(s => s.name === 'Checkout API').health, 'Healthy');
  await request(app).post('/api/incidents/' + id + '/notes').send({ message: 'Late note' }).expect(404);
  const list = await request(app).get('/api/incidents?status=Resolved').expect(200);
  assert.equal(list.body.length, 1);
});

test('validates input and protects resolution state', async () => {
  await request(app).post('/api/incidents').send({ title: 'Hi', service: 'Checkout API' }).expect(400);
  await request(app).post('/api/incidents').send({ title: 'Valid title', service: 'Unknown' }).expect(400);
  await request(app).post('/api/incidents').send({ title: 'Valid title', service: 'Database', status: 'Resolved' }).expect(400);
  await request(app).get('/api/incidents/bad-id').expect(400);
  await request(app).get('/api/incidents?severity=Urgent').expect(400);
  await request(app).post('/api/incidents/000000000000000000000000/resolve').send({ rootCause: '' }).expect(400);
  await request(app).post('/api/incidents').set('Content-Type', 'application/json').send('{').expect(400);
});

test('sample data cannot overwrite existing records', async () => {
  await request(app).post('/api/demo/seed').expect(409);
});
