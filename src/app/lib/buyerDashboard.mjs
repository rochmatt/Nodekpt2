// Buyer dashboard summary: what is due, what renews soon, how many services run.
// Pure so the status sentence and the cards come from the same numbers (node tests: tests/buyer-dashboard.test.mjs).

const DAY = 864e5;
const RUNNING = new Set(['RUNNING', 'ACTIVE']);
const DOWN = new Set(['STOPPED', 'ERROR', 'SUSPENDED']);
// Reseller lines /api/buyer/vps returns next to node instances (same status vocabulary).
const RESELLER_KEYS = ['webhorizonVps', 'hosthatchVps', 'vpstttVps', 'cloudekaVps', 'vultrVps', 'datalixVps', 'manualVps'];

const time = (v) => new Date(v).getTime();

/**
 * invoices / subscriptions = null means that request failed: the summary then never claims "all clear".
 * @returns {{ amountDue:number, due:object[], renewals:object[], services:{total:number,running:number,notRunning:number}, status:{key:string,count:number,amount:number} }}
 */
export function buildBuyerSummary({ orders = [], vpsData = {}, invoices = [], subscriptions = [], now = Date.now() }) {
  const due = [];
  for (const inv of invoices || []) {
    due.push({ kind: 'invoice', id: inv.invoiceNumber, label: inv.invoiceNumber, ref: inv.orderNumber || null, dueAt: inv.dueAt, amount: Number(inv.amount) || 0, href: '/buyer/invoices' });
  }
  for (const o of orders) {
    const amount = Number(o.amount) || 0;
    if (o.status !== 'PENDING_PAYMENT' || amount <= 0) continue; // hourly orders charge nothing upfront
    due.push({ kind: 'order', id: o.id, label: o.package?.name || o.orderNumber || '', ref: o.orderNumber || null, dueAt: o.createdAt, amount, href: `/buyer/orders/${o.id}` });
  }
  const invoiced = new Set((invoices || []).map((i) => i.subscriptionId).filter(Boolean));
  const subName = (s) => s.vpsInstance?.hostname || s.package?.name || '';
  const renewals = [];
  for (const s of subscriptions || []) {
    if (invoiced.has(s.id)) continue; // the open invoice already stands for this renewal
    if (s.status === 'PAST_DUE') {
      due.push({ kind: 'pastDue', id: s.id, label: subName(s), ref: null, dueAt: s.nextBillingAt, amount: Number(s.amount) || 0, href: `/buyer/subscriptions/${s.id}` });
    } else if (s.status === 'ACTIVE') {
      const at = s.autoRenew ? s.nextBillingAt : (s.currentPeriodEnd || s.nextBillingAt);
      if (at && time(at) <= now + 14 * DAY) renewals.push({ id: s.id, label: subName(s), at, amount: Number(s.amount) || 0, autoRenew: !!s.autoRenew, href: `/buyer/subscriptions/${s.id}` });
    }
  }
  due.sort((a, b) => time(a.dueAt) - time(b.dueAt));
  renewals.sort((a, b) => time(a.at) - time(b.at));

  const rows = [...(vpsData.instances || []), ...RESELLER_KEYS.flatMap((k) => vpsData[k] || [])];
  const running = rows.filter((r) => RUNNING.has(r.status)).length;
  const notRunning = rows.filter((r) => DOWN.has(r.status)).length;
  const amountDue = due.reduce((sum, d) => sum + d.amount, 0);
  const soon = renewals.filter((r) => time(r.at) <= now + 7 * DAY).length;

  let status = { key: 'clear', count: 0, amount: 0 };
  if (due.length) status = { key: 'due', count: due.length, amount: amountDue };
  else if (notRunning) status = { key: 'down', count: notRunning, amount: 0 };
  else if (invoices == null || subscriptions == null) status = { key: 'unknown', count: 0, amount: 0 };
  else if (soon) status = { key: 'renewing', count: soon, amount: 0 };

  return { amountDue, due, renewals, services: { total: rows.length, running, notRunning }, status };
}
