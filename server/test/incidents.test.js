import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Incident } from '../src/model.js';

let mongo;
const app = createApp();
before(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  await mongoose.connect(mongo.getUri());
});
// This connection belongs exclusively to the temporary test database.
beforeEach(async () => {
  await Incident.deleteMany({});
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
  const created = await request(app).post('/api/incidents')
    .send({ title: 'Customer login delayed', service: 'Login API' }).expect(201);
  await request(app).post('/api/demo/seed').expect(409);
  const list = await request(app).get('/api/incidents').expect(200);
  assert.deepEqual(list.body, [created.body]);
});

test('sample data loads once and repeated requests leave all four records unchanged', async () => {
  const seeded = await request(app).post('/api/demo/seed').expect(201);
  assert.equal(seeded.body.count, 4);
  const original = (await request(app).get('/api/incidents').expect(200)).body;
  assert.equal(original.length, 4);
  await request(app).post('/api/demo/seed').expect(409);
  const list = await request(app).get('/api/incidents').expect(200);
  assert.deepEqual(list.body, original);
});

test('read-back preserves a normalized title, defaults and reporting history', async () => {
  const created = await request(app).post('/api/incidents')
    .send({ title: '  Delayed orders  ', service: 'Checkout API', owner: 'Alex' }).expect(201);
  const id = created.body._id;
  const stored = await Incident.findById(id).lean();
  assert.equal(stored.title, 'Delayed orders');
  assert.equal(stored.severity, 'Medium');
  assert.equal(stored.status, 'Reported');
  assert.equal(stored.timeline.length, 1);
  assert.equal(stored.timeline[0].message, 'Incident reported');
  assert.equal(stored.timeline[0].author, 'Alex');
  const read = await request(app).get('/api/incidents/' + id).expect(200);
  assert.deepEqual(read.body, created.body);
});

test('only one concurrent resolution succeeds and subsequent edits cannot rewrite history', async () => {
  const created = await request(app).post('/api/incidents')
    .send({ title: 'Connection timeout', service: 'Database' }).expect(201);
  const path = '/api/incidents/' + created.body._id;
  const causes = ['Reverted deployment', 'Restored database connection'];
  const results = await Promise.all(causes.map(rootCause =>
    request(app).post(path + '/resolve').send({ rootCause })
  ));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 404]);
  const winner = results.findIndex(r => r.status === 200);
  await request(app).patch(path).send({ status: 'Reported' }).expect(404);
  await request(app).post(path + '/notes').send({ message: 'Late update' }).expect(404);
  const { body } = await request(app).get(path).expect(200);
  assert.deepEqual(body, results[winner].body);
  assert.equal(body.status, 'Resolved');
  assert.ok(body.resolvedAt);
  assert.equal(body.rootCause, causes[winner]);
  assert.equal(body.timeline.length, 2);
  assert.equal(body.timeline[1].message, 'Resolved: ' + causes[winner]);
});

test('service stays degraded until the last active incident is resolved', async () => {
  const service = 'Search API';
  async function report(severity) {
    const { body } = await request(app).post('/api/incidents')
      .send({ title: severity + ' search issue', service, severity }).expect(201);
    return '/api/incidents/' + body._id + '/resolve';
  }
  async function check(health, active, critical) {
    const { body } = await request(app).get('/api/summary').expect(200);
    assert.deepEqual(body.health.find(s => s.name === service), { name: service, health, active });
    assert.equal(body.active, active);
    assert.equal(body.critical, critical);
    assert.equal(body.severity.reduce((sum, s) => sum + s.count, 0), active);
  }
  const low = await report('Low');
  const critical = await report('Critical');
  await check('Down', 2, 1);
  await request(app).post(critical).send({ rootCause: 'Restored index' }).expect(200);
  await check('Degraded', 1, 0);
  await request(app).post(low).send({ rootCause: 'Updated cache' }).expect(200);
  await check('Healthy', 0, 0);
});
