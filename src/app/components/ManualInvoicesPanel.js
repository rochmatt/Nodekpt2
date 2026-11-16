'use client';

/**
 * Manual (custom) invoices panel — shared by three role pages:
 *   role="seller"  /seller/invoices   create + list + cancel (bills own buyers)
 *   role="admin"   /admin/invoices    create + list + cancel (any buyer,
 *                                     optional seller = funds recipient)
 *   role="buyer"   /buyer/invoices    list + pay (wallet / gateway) + PDF
 *
 * API: /api/{role}/invoices (see backend routes/manualInvoices.js).
 */

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  FileText, Plus, Trash2, X, RefreshCw, Download, Wallet, CreditCard, Ban, Server, AlertTriangle,
} from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import QrPayModal from './QrPayModal';
import styles from './dashboard.module.css';
import { ListSkeleton } from './Skeleton';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');

const STATUS_BADGE = {
  UNPAID:    { bg: 'var(--tw-amber-100)', fg: 'var(--tw-amber-800)' },
  PAID:      { bg: 'var(--tw-emerald-100)', fg: 'var(--tw-emerald-800)' },
  CANCELLED: { bg: 'var(--bg-tertiary)', fg: 'var(--tw-slate-600)' },
};

export default function ManualInvoicesPanel({ role }) {
  const isIssuer = role === 'seller' || role === 'admin';
  const base = `/api/${role}/invoices`;
  const { addToast } = useToast();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  // Platform-wide unpaid aggregate (admin only). The list is paginated, so the
  // outstanding banner must NOT be summed from the client-side first page — it
  // would drop older unpaid invoices (incl. the most overdue) onto page 2+.
  const [summary, setSummary] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      const data = await api.get(`${base}${q}`);
      setRows(data.invoices || []);
      if (role === 'admin') {
        // Best-effort: the list must still render if the aggregate call fails.
        api.get(`${base}/summary`).then(setSummary).catch(() => {});
      }
    } catch (e) {
      addToast(e.message || 'Failed to load invoices', 'error');
    } finally { setLoading(false); }
  }, [base, role, statusFilter, addToast]);

  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);

  async function cancelInvoice(inv) {
    if (!confirm(`Cancel invoice ${inv.invoiceNumber}? This cannot be undone.`)) return;
    try {
      await api.post(`${base}/${inv.id}/cancel`, {});
      addToast('Invoice cancelled', 'success');
      load();
    } catch (e) { addToast(e.message || 'Cancel failed', 'error'); }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 8, flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileText size={20} /> Invoices
        </h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <select className="form-input" style={{ width: 140, padding: '6px 10px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All status</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PAID">Paid</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <button className="btn btn-secondary btn-sm" onClick={load} title="Refresh"><RefreshCw size={14} /></button>
          {isIssuer && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowCreate((v) => !v)} style={{ gap: 6 }}>
              <Plus size={14} /> New invoice
            </button>
          )}
        </div>
      </div>

      {isIssuer && showCreate && (
        <CreateForm role={role} base={base} onDone={() => { setShowCreate(false); load(); }} onCancel={() => setShowCreate(false)} />
      )}

      {/* Outstanding banner — mirrors the buyer/seller "Outstanding" KPI card.
          Makes the amber total legible as N *separate* bills (each paid on its
          own), not one lump sum. Fed by the server-side /summary aggregate (over
          ALL unpaid invoices, not the paginated first page), so the total, count
          and oldest-due stay accurate even when unpaid bills span later pages. */}
      {summary && summary.unpaidCount > 0 && (
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap',
          marginBottom: 12, padding: '10px 14px', borderRadius: 10,
          border: '1px solid var(--tw-amber-200)', background: 'var(--tw-amber-50)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} style={{ color: 'var(--tw-amber-800)', flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--tw-amber-800)' }}>{rupiah(summary.unpaidTotal)} outstanding</div>
              <div style={{ fontSize: 11, color: 'var(--tw-amber-700)' }}>
                {summary.unpaidCount} separate {summary.unpaidCount === 1 ? 'bill' : 'bills'}
                {summary.oldestDueAt ? ` · oldest due ${fmtDate(summary.oldestDueAt)}` : ''}
              </div>
            </div>
          </div>
          <div style={{ fontSize: 11, color: 'var(--tw-amber-700)' }}>Each invoice is paid individually.</div>
        </div>
      )}

      <div className={styles.card}>
        {loading ? (
          <ListSkeleton rows={5} cols={5} />
        ) : rows.length === 0 ? (
          <p style={{ color: 'var(--text-tertiary)', margin: 0 }}>
            {isIssuer ? 'No invoices yet — create one with "New invoice".' : 'No invoices for your account.'}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {rows.map((inv) => (
              <InvoiceRow key={inv.id} inv={inv} role={role} base={base} onChanged={load} onCancel={() => cancelInvoice(inv)} addToast={addToast} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function InvoiceRow({ inv, role, base, onChanged, onCancel, addToast }) {
  const [open, setOpen] = useState(false);
  const badge = STATUS_BADGE[inv.status] || STATUS_BADGE.UNPAID;
  const isBuyer = role === 'buyer';

  return (
    <div style={{ border: '1px solid var(--border-color)', borderRadius: 10, padding: '12px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', cursor: 'pointer' }} onClick={() => setOpen((v) => !v)}>
        <div style={{ minWidth: 220 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <code style={{ fontWeight: 700, fontSize: 13 }}>{inv.invoiceNumber}</code>
            <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 700, borderRadius: 4, background: badge.bg, color: badge.fg }}>{inv.status}</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{inv.title}</div>
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
            {role === 'buyer'
              ? `From: ${inv.seller?.storeName || 'NodeKPT'}`
              : `To: ${inv.buyer?.name || '-'} (${inv.buyer?.email || '-'})`}
            {' · '}{fmtDate(inv.createdAt)}
            {inv.dueAt ? ` · Due ${fmtDate(inv.dueAt)}` : ''}
          </div>
          {inv.service && (inv.service.orderNumber || inv.service.ip || inv.service.hostname) && (
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Server size={11} style={{ opacity: 0.7 }} />
              {[inv.service.orderNumber, inv.service.ip, inv.service.hostname].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{rupiah(inv.totalAmount)}</div>
          {role === 'seller' && inv.platformFee > 0 && (
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>you receive {rupiah(inv.subtotal - inv.platformFee)}</div>
          )}
          {/* Cancel is a first-class row action (not hidden behind the expander):
              a seller/admin issuer can void an UNPAID invoice. RENEWAL invoices are
              system-managed (backend 409s), so no button is shown for them.
              stopPropagation so the click cancels instead of toggling the row. */}
          {!isBuyer && inv.status === 'UNPAID' && inv.source !== 'RENEWAL' && (
            <button className="btn btn-secondary btn-sm" style={{ gap: 6, color: 'var(--tw-red-700)', marginTop: 8 }}
              onClick={(e) => { e.stopPropagation(); onCancel(); }}>
              <Ban size={13} /> Cancel invoice
            </button>
          )}
        </div>
      </div>

      {open && (
        <div style={{ marginTop: 10, borderTop: '1px dashed var(--border-color)', paddingTop: 10, overflowX: 'auto' }}>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ color: 'var(--text-tertiary)', textAlign: 'left' }}>
                <th style={{ padding: '2px 4px' }}>Description</th>
                <th style={{ padding: '2px 4px', textAlign: 'right' }}>Qty</th>
                <th style={{ padding: '2px 4px', textAlign: 'right' }}>Unit price</th>
                <th style={{ padding: '2px 4px', textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {(inv.items || []).map((it, i) => (
                <tr key={i}>
                  <td style={{ padding: '2px 4px' }}>{it.description}</td>
                  <td style={{ padding: '2px 4px', textAlign: 'right' }}>{it.qty}</td>
                  <td style={{ padding: '2px 4px', textAlign: 'right' }}>{rupiah(it.unitPrice)}</td>
                  <td style={{ padding: '2px 4px', textAlign: 'right' }}>{rupiah(it.qty * it.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {inv.notes && <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '8px 0 0' }}>Notes: {inv.notes}</p>}

          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            {(isBuyer || role === 'seller') && inv.hasPdf && (
              <a className="btn btn-secondary btn-sm" style={{ gap: 6 }} href={`${base}/${inv.id}/pdf`} target="_blank" rel="noreferrer">
                <Download size={13} /> PDF
              </a>
            )}
            {isBuyer && inv.status === 'UNPAID' && <PayButtons inv={inv} base={base} onChanged={onChanged} addToast={addToast} />}
            {/* Cancel moved to the always-visible row header (see above) so it no
                longer requires expanding the row. */}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
function PayButtons({ inv, base, onChanged, addToast }) {
  const [busy, setBusy] = useState(false);
  const [gateways, setGateways] = useState([]);
  const [gateway, setGateway] = useState('');
  const [qr, setQr] = useState(null); // in-app QRIS/VA payment (shared QrPayModal)

  useEffect(() => {
    api.get('/api/buyer/payment/gateways')
      .then((d) => {
        const list = d.gateways || d || [];
        setGateways(list);
        if (list[0]) setGateway(list[0].id || list[0].key || list[0]);
      })
      .catch(() => {});
  }, []);

  async function payWallet() {
    if (!confirm(`Pay ${rupiah(inv.totalAmount)} from your wallet balance?`)) return;
    setBusy(true);
    try {
      await api.post(`${base}/${inv.id}/pay`, { method: 'wallet' });
      addToast('Invoice paid from wallet', 'success');
      onChanged();
    } catch (e) { addToast(e.message || 'Payment failed', 'error'); }
    finally { setBusy(false); }
  }

  async function payGateway() {
    if (!gateway) return addToast('Choose a payment gateway first', 'error');
    setBusy(true);
    try {
      const r = await api.post(`${base}/${inv.id}/pay`, { method: 'gateway', gateway });
      if (r.qrImage || r.vaNumber) {
        // In-app QRIS / VA instruction — same modal as checkout & wallet top-up.
        setQr({
          image: r.qrImage || null, amount: inv.totalAmount,
          paymentUrl: r.paymentUrl || null, vaNumber: r.vaNumber || null, vaBank: r.vaBank || null,
        });
      } else if (r.paymentUrl) {
        window.location.href = r.paymentUrl; // gateway without in-app instruction → redirect
      } else {
        addToast('No payment URL returned', 'error');
      }
    } catch (e) { addToast(e.message || 'Payment failed', 'error'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <button className="btn btn-primary btn-sm" style={{ gap: 6 }} disabled={busy} onClick={(e) => { e.stopPropagation(); payWallet(); }}>
        <Wallet size={13} /> Pay with wallet
      </button>
      {gateways.length > 0 && (
        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
          <select className="form-input" style={{ width: 130, padding: '4px 8px', fontSize: 12 }} value={gateway} onChange={(e) => setGateway(e.target.value)} onClick={(e) => e.stopPropagation()}>
            {gateways.map((g) => {
              const id = g.id || g.key || g;
              return <option key={id} value={id}>{g.label || g.name || id}</option>;
            })}
          </select>
          <button className="btn btn-secondary btn-sm" style={{ gap: 6 }} disabled={busy} onClick={(e) => { e.stopPropagation(); payGateway(); }}>
            <CreditCard size={13} /> Pay via gateway
          </button>
        </span>
      )}
      <QrPayModal
        qr={qr}
        statusUrl={qr ? `${base}/${inv.id}` : ''}
        paidWhen={(d) => d?.invoice?.status === 'PAID'}
        onPaid={() => addToast('Payment received — invoice paid', 'success')}
        onClose={() => { setQr(null); onChanged(); }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Exported so SellerInvoicesPanel can reuse the exact same create experience.
export function CreateForm({ role, base, onDone, onCancel }) {
  const t = useTranslations('invoiceEditor');
  const { addToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ buyerEmail: '', title: '', notes: '', dueAt: '', sellerId: '' });
  const [items, setItems] = useState([{ description: '', qty: 1, unitPrice: '' }]);
  const [sellers, setSellers] = useState([]);
  const [products, setProducts] = useState([]); // flat options from the catalogue

  // Flatten packages (+ their variants) into pickable line-item presets.
  const flattenPackages = (packages) => {
    const out = [];
    for (const p of packages || []) {
      if (p.productType === 'VARIANT' && Array.isArray(p.variants) && p.variants.length) {
        for (const v of p.variants) {
          out.push({ key: `${p.id}:${v.id}`, label: `${p.name} — ${v.name}`, price: Number(v.priceMonthly || 0), packageId: p.id });
        }
      } else {
        out.push({ key: p.id, label: p.name, price: Number(p.priceMonthly || 0), packageId: p.id });
      }
    }
    return out;
  };

  // Admin can route funds to a seller; load a picker list (best-effort).
  useEffect(() => {
    if (role !== 'admin') return;
    api.get('/api/admin/invoices/sellers')
      .then((d) => setSellers(d.sellers || []))
      .catch(() => {});
  }, [role]);

  // Product catalogue: seller → own packages; admin → the chosen seller's.
  useEffect(() => {
    if (role === 'seller') {
      api.get('/api/seller/packages')
        .then((d) => setProducts(flattenPackages(d.packages)))
        .catch(() => {});
    }
  }, [role]);
  useEffect(() => {
    if (role !== 'admin') return;
    let cancelled = false;
    const request = form.sellerId ? api.get(`/api/admin/invoices/packages?sellerId=${form.sellerId}`) : Promise.resolve({ packages: [] });
    request.then(d => { if (!cancelled) setProducts(flattenPackages(d.packages)); })
      .catch(() => { if (!cancelled) setProducts([]); });
    return () => { cancelled = true; };
  }, [role, form.sellerId]);

  function addProduct(key) {
    const p = products.find((x) => x.key === key);
    if (!p) return;
    setItems((arr) => {
      // Replace a still-empty first row instead of stacking under it.
      const base = (arr.length === 1 && !arr[0].description && !arr[0].unitPrice) ? [] : arr;
      return [...base, { description: p.label, qty: 1, unitPrice: p.price, packageId: p.packageId }];
    });
  }

  const subtotal = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);

  function setItem(i, patch) {
    setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        buyerEmail: form.buyerEmail.trim(),
        title: form.title.trim(),
        notes: form.notes.trim() || null,
        dueAt: form.dueAt ? new Date(form.dueAt + 'T23:59:59.999+07:00').toISOString() : null,
        items: items.map((it) => ({
          description: it.description.trim(),
          qty: Number(it.qty) || 1,
          unitPrice: Number(it.unitPrice) || 0,
          ...(it.packageId ? { packageId: it.packageId } : {}),
        })),
      };
      if (role === 'admin' && form.sellerId) body.sellerId = form.sellerId;
      await api.post(base, body);
      addToast(t('success'), 'success');
      onDone();
    } catch (e2) { addToast(e2.message || t('failed'), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <div className={styles.card} style={{ marginBottom: 16 }}>
      <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('title')}</h3>
      <style>{`
        @media (max-width: 600px) { .miTopGrid { grid-template-columns: 1fr !important; } }
        @media (max-width: 560px) {
          .miLineRow { grid-template-columns: 1fr 1fr !important; }
          .miLineRow > *:nth-child(1) { grid-column: 1 / -1; }
          .miLineRow > *:nth-child(4) { grid-column: 1 / -1; }
        }
      `}</style>
      <form onSubmit={submit}>
        <div className="miTopGrid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 12 }}>
          <div className="form-group">
            <label htmlFor="invoice-buyer-email" className="form-label">{t('buyerEmail')}</label>
            <input className="form-input" id="invoice-buyer-email" type="email" required placeholder="buyer@example.com"
              value={form.buyerEmail} onChange={(e) => setForm({ ...form, buyerEmail: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">{t('subject')}</label>
            <input aria-label={t('subject')} className="form-input" required minLength={2} maxLength={150} placeholder={t('subjectPlaceholder')}
              value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">{t('due')}</label>
            <input aria-label={t('due')} className="form-input" type="date"
              value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} />
          </div>
          {role === 'admin' && (
            <div className="form-group">
              <label className="form-label">{t('seller')}</label>
              <select className="form-input" value={form.sellerId} onChange={(e) => setForm({ ...form, sellerId: e.target.value })}>
                <option value="">{t('platform')}</option>
                {sellers.map((s) => <option key={s.id} value={s.id}>{s.storeName || s.id}</option>)}
              </select>
            </div>
          )}
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">{t('notes')}</label>
            <input aria-label={t('notes')} className="form-input" maxLength={1000} placeholder={t('notesPlaceholder')}
              value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>

        <label className="form-label">{t('items')}</label>
        {items.map((it, i) => (
          <div key={i} className="miLineRow" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 80px 150px 34px', gap: 8, marginBottom: 8 }}>
            <input className="form-input" required placeholder={t('description')} aria-label={t('description')} maxLength={200}
              value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} />
            <input className="form-input" type="number" min={1} max={9999} required placeholder={t('qty')} aria-label={t('qty')}
              value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} />
            <input className="form-input" type="number" min={0} step="1" required placeholder={t('price')} aria-label={t('price')}
              value={it.unitPrice} onChange={(e) => setItem(i, { unitPrice: e.target.value })} />
            <button type="button" className="btn btn-secondary btn-sm" disabled={items.length <= 1}
              onClick={() => setItems((arr) => arr.filter((_, idx) => idx !== i))} title={t('remove', { number: i + 1 })} aria-label={t('remove', { number: i + 1 })}>
              <Trash2 size={13} />
            </button>
          </div>
        ))}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" style={{ gap: 6 }} disabled={items.length >= 20}
              onClick={() => setItems((arr) => [...arr, { description: '', qty: 1, unitPrice: '' }])}>
              <Plus size={13} /> {t('add')}
            </button>
            {products.length > 0 && (
              <select
                className="form-input"
                style={{ width: 260, padding: '6px 10px', fontSize: 13 }}
                value=""
                disabled={items.length >= 20}
                onChange={(e) => { if (e.target.value) addProduct(e.target.value); e.target.value = ''; }}
              >
                <option value="">{t('catalogue')}</option>
                {products.map((p) => (
                  <option key={p.key} value={p.key}>{p.label} — {rupiah(p.price)}</option>
                ))}
              </select>
            )}
            {role === 'admin' && !form.sellerId && (
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('pickSeller')}</span>
            )}
          </div>
          <div style={{ fontWeight: 800 }}>{t('total')}: {rupiah(subtotal)}</div>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}><X size={13} /> {t('cancel')}</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || subtotal <= 0}>
            {busy ? t('busy') : t('create')}
          </button>
        </div>
      </form>
    </div>
  );
}
