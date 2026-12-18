import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Incident, services, severities, statuses } from './model.js';

function validate(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Expected a JSON object.';
  const allowed = ['title', 'description', 'service', 'severity', 'owner', 'status'];
  if (Object.keys(body).some(k => !allowed.includes(k))) return 'Unknown fields are not allowed.';
  if (Object.values(body).some(v => typeof v !== 'string')) return 'All fields must be strings.';
  if ((!partial || 'title' in body) && (!body.title || body.title.trim().length < 3 || body.title.trim().length > 120)) return 'Title must contain 3–120 characters.';
  if ((!partial || 'service' in body) && !services.includes(body.service)) return 'Invalid service.';
  if ('severity' in body && !severities.includes(body.severity)) return 'Invalid severity.';
  if ('status' in body && !['Reported', 'Investigating'].includes(body.status)) return 'Use the resolve endpoint to resolve an incident.';
  if ((body.description?.length || 0) > 2000 || (body.owner?.length || 0) > 80) return 'A field exceeds its length limit.';
  if (partial && !Object.keys(body).length) return 'Provide at least one field.';
  return null;
}
const entry = (message, author) => ({ message, author: author || 'Unassigned', at: new Date() });
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '16kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
  app.param('id', (_req, res, next, id) => {
    if (!/^[a-f\d]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid incident ID.' });
    next();
  });
  app.get('/api/summary', async (_req, res) => {
    const records = await Incident.find().select('service severity status createdAt resolvedAt').lean();
    const active = records.filter(i => i.status !== 'Resolved');
    const resolved = records.filter(i => i.resolvedAt);
    const health = services.map(name => {
      const issues = active.filter(i => i.service === name);
      return { name, active: issues.length, health: issues.some(i => i.severity === 'Critical') ? 'Down' : issues.length ? 'Degraded' : 'Healthy' };
    });
    const days = Array.from({ length: 7 }, (_, n) => {
      const date = new Date(); date.setUTCHours(0, 0, 0, 0); date.setUTCDate(date.getUTCDate() - 6 + n);
      const key = date.toISOString().slice(0, 10);
      return { date: key, count: records.filter(i => i.createdAt.toISOString().slice(0, 10) === key).length };
    });
    res.json({ total: records.length, active: active.length, critical: active.filter(i => i.severity === 'Critical').length,
      resolved: resolved.length, avgMinutes: resolved.length ? Math.round(resolved.reduce((s, i) => s + (i.resolvedAt - i.createdAt) / 60000, 0) / resolved.length) : null,
      health, days, severity: severities.map(name => ({ name, count: active.filter(i => i.severity === name).length })) });
  });
  app.get('/api/incidents', async (req, res) => {
    const filter = {};
    for (const [key, values] of [['status', statuses], ['severity', severities], ['service', services]]) {
      if (req.query[key] !== undefined && !values.includes(req.query[key])) return res.status(400).json({ error: 'Invalid ' + key + ' filter.' });
      if (req.query[key]) filter[key] = req.query[key];
    }
    res.json(await Incident.find(filter).sort({ createdAt: -1 }).limit(500));
  });
  app.post('/api/incidents', async (req, res) => {
    const error = validate(req.body);
    if (error) return res.status(400).json({ error });
    const incident = await Incident.create({ ...req.body, timeline: [entry('Incident reported', req.body.owner)] });
    res.status(201).json(incident);
  });
  app.get('/api/incidents/:id', async (req, res) => {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ error: 'Incident not found.' });
    res.json(incident);
  });
  app.patch('/api/incidents/:id', async (req, res) => {
    const error = validate(req.body, true);
    if (error) return res.status(400).json({ error });
    const incident = await Incident.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'Resolved' } },
      { $set: req.body, $push: { timeline: entry('Incident details updated', req.body.owner) } }, { new: true, runValidators: true });
    if (!incident) return res.status(404).json({ error: 'Active incident not found.' });
    res.json(incident);
  });
  app.post('/api/incidents/:id/notes', async (req, res) => {
    const { message, author } = req.body || {};
    if (typeof message !== 'string' || !message.trim() || message.length > 1000 || (author !== undefined && (typeof author !== 'string' || author.length > 80))) return res.status(400).json({ error: 'Provide a note up to 1000 characters and an author up to 80 characters.' });
    const incident = await Incident.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'Resolved' } },
      { $push: { timeline: entry(message.trim(), author) }, $set: { status: 'Investigating' } }, { new: true, runValidators: true });
    if (!incident) return res.status(404).json({ error: 'Active incident not found.' });
    res.json(incident);
  });
  app.post('/api/incidents/:id/resolve', async (req, res) => {
    const { rootCause } = req.body || {};
    if (typeof rootCause !== 'string' || !rootCause.trim() || rootCause.length > 2000) return res.status(400).json({ error: 'A resolution note of up to 2000 characters is required.' });
    const incident = await Incident.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'Resolved' } },
      { $set: { status: 'Resolved', rootCause: rootCause.trim(), resolvedAt: new Date() }, $push: { timeline: entry('Resolved: ' + rootCause.trim().slice(0, 980)) } }, { new: true, runValidators: true });
    if (!incident) return res.status(404).json({ error: 'Active incident not found.' });
    res.json(incident);
  });
  app.post('/api/demo/seed', async (_req, res) => {
    if (await Incident.exists({})) return res.status(409).json({ error: 'Sample data can only be loaded into an empty workspace.' });
    const samples = [
      ['Checkout requests failing', 'Checkout API', 'Critical', 'Investigating', 'A recent change increased checkout errors.', 'Alex'],
      ['Login response time increased', 'Login API', 'High', 'Reported', 'Users are waiting longer to sign in.', 'Priya'],
      ['Search results delayed', 'Search API', 'Medium', 'Reported', 'Search results arrive slowly.', ''],
      ['Database connection recovered', 'Database', 'High', 'Resolved', 'Connection pool reached its limit.', 'Sam']
    ];
    const now = Date.now();
    const created = await Incident.insertMany(samples.map(([title, service, severity, status, description, owner], i) => {
      const createdAt = new Date(now - (i + 1) * 86400000 / 2);
      return { title, service, severity, status, description, owner, createdAt,
        resolvedAt: status === 'Resolved' ? new Date(+createdAt + 45 * 60000) : null,
        rootCause: status === 'Resolved' ? 'Connection pool configuration corrected.' : '',
        timeline: [{ message: 'Sample incident reported', author: owner || 'Unassigned', at: createdAt }] };
    }));
    res.status(201).json({ count: created.length });
  });
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: 'Invalid incident.' });
    console.error(error);
    res.status(500).json({ error: 'Unexpected server error.' });
  });
  return app;
}

