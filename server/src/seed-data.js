import { Incident } from './model.js';

// Demo records only. No external monitoring data or credentials are included.
const samples = [
  ['Checkout requests failing', 'Checkout API', 'Critical', 'Investigating', 'A recent change increased checkout errors.', 'Alex'],
  ['Login response time increased', 'Login API', 'High', 'Reported', 'Users are waiting longer to sign in.', 'Priya'],
  ['Search results delayed', 'Search API', 'Medium', 'Reported', 'Search results arrive slowly.', ''],
  ['Database connection recovered', 'Database', 'High', 'Resolved', 'Connection pool reached its limit.', 'Sam']
];

export async function seedSamples() {
  if (await Incident.exists({})) return 0;
  const now = Date.now();
  const records = samples.map(([title, service, severity, status, description, owner], i) => {
    const createdAt = new Date(now - (i + 1) * 86400000 / 2);
    const resolvedAt = status === 'Resolved' ? new Date(+createdAt + 45 * 60000) : null;
    const rootCause = resolvedAt ? 'Connection pool configuration corrected.' : '';
    const timeline = [{ message: 'Sample incident reported', author: owner || 'Unassigned', at: createdAt }];
    if (status === 'Investigating') timeline.push({ message: 'Investigating the checkout error increase.', author: owner, at: new Date(+createdAt + 600000) });
    if (resolvedAt) timeline.push({ message: 'Resolved: ' + rootCause, author: owner, at: resolvedAt });
    return { title, service, severity, status, description, owner, createdAt, resolvedAt, rootCause, timeline };
  });
  const inserted = await Incident.insertMany(records);
  return inserted.length;
}
