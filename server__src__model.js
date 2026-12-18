import mongoose from 'mongoose';
export const services = ['Checkout API', 'Login API', 'Search API', 'Database'];
export const severities = ['Critical', 'High', 'Medium', 'Low'];
export const statuses = ['Reported', 'Investigating', 'Resolved'];
const entrySchema = new mongoose.Schema({
  message: { type: String, required: true, maxlength: 1000 },
  author: { type: String, default: 'Unassigned', maxlength: 80 },
  at: { type: Date, default: Date.now }
});
const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  description: { type: String, default: '', maxlength: 2000 },
  service: { type: String, enum: services, required: true },
  severity: { type: String, enum: severities, default: 'Medium' },
  status: { type: String, enum: statuses, default: 'Reported' },
  owner: { type: String, default: '', maxlength: 80 },
  rootCause: { type: String, default: '', maxlength: 2000 },
  resolvedAt: { type: Date, default: null },
  timeline: [entrySchema]
}, { timestamps: true, versionKey: false });
schema.index({ status: 1, service: 1 });
export const Incident = mongoose.model('Incident', schema);

