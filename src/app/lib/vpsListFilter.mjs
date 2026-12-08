// My VPS list status chips (2026-12-03): every row sits in at most one status bucket;
// "due" (open renewal invoice) is counted on top of it. Tests: tests/vps-list-filter.test.mjs.
export const CHIPS = ['all', 'running', 'stopped', 'suspended', 'setup', 'due'];

const BUCKET = {
  RUNNING: 'running', ACTIVE: 'running',
  STOPPED: 'stopped', ERROR: 'stopped',
  SUSPENDED: 'suspended',
  CREATING: 'setup', PENDING: 'setup', PROCESSING: 'setup',
};

/** Row status → bucket, or null (e.g. UNKNOWN power state) = shown under All only. */
export function bucketOf({ status, processing = false, manual = false, delivered = false }) {
  if (manual) return delivered ? 'running' : 'setup';
  if (processing) return 'setup';
  return BUCKET[status] || null;
}

export function countChips(rows) {
  const c = Object.fromEntries(CHIPS.map((k) => [k, 0]));
  for (const r of rows) {
    c.all += 1;
    if (r.bucket) c[r.bucket] += 1;
    if (r.due) c.due += 1;
  }
  return c;
}

/** Rows for the chosen chip; a chip whose count fell to 0 (after a refresh) shows everything. */
export function applyChip(rows, chip) {
  if (chip === 'all' || !countChips(rows)[chip]) return rows;
  return rows.filter((r) => (chip === 'due' ? r.due : r.bucket === chip));
}
