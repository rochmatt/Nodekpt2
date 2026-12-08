'use client';

import { Suspense, useState, useEffect } from 'react';
import { Wallet, X, XCircle, Loader2, RotateCcw, Trash2, AlertTriangle, Receipt } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../components/AuthProvider';
import { api } from '../../lib/api';
import { providerTag } from '../../lib/providerLabel';
import { useToast } from '../../components/Toast';
import OrderIdCell, { SearchBar } from '../../components/OrderIdCell';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';
import { PageSkeleton } from '../../components/Skeleton';

function formatPrice(p) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p);
}

// One-line clip; pair with a `title` attr for the full-text hover tooltip. Works
// because the table uses table-layout:fixed so each cell has a bounded width.
const ELLIPSIS = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

function getStatusClass(s) {
  const map = { PENDING_PAYMENT: styles.statusPendingPayment, PAID: styles.statusPaid, SELLER_REVIEW: styles.statusSellerReview, PROVISIONING: styles.statusProvisioning, ACTIVE: styles.statusActive, SUSPENDED: styles.statusSuspended, COMPLETED: styles.statusCompleted, CANCELLED: styles.statusCancelled, EXPIRED: styles.statusExpired };
  return map[s] || '';
}

function AdminOrdersPageInner() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  // The invoice document carries the buyer's tax data (NPWP/address), so it is gated on
  // tax.read — the same permission as its backend route and the /admin/orders/invoice page.
  const { hasPermission } = useAuth();
  const canInvoice = hasPermission('tax.read');
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refundFor, setRefundFor] = useState(null); // order pending manual-refund confirm
  const [refunding, setRefunding] = useState(false);
  const [ctVps, setCtVps] = useState(null);         // order whose live VPS is being cancel+terminated
  const [ctPreview, setCtPreview] = useState(null);
  const [ctForm, setCtForm] = useState({ mode: 'PARTIAL', amount: '', ack: false });
  const [ctBusy, setCtBusy] = useState(false);
  const { addToast } = useToast();

  // ESCAPE VALVE: a closed (CANCELLED/EXPIRED) order that was paid but never
  // refunded — e.g. a seller Terminate closed it without refund, after which
  // the seller has no buttons and the buyer can't dispute a closed order.
  const CLOSED = ['CANCELLED', 'EXPIRED'];
  const refundable = (o) =>
    CLOSED.includes(o.status) && Number(o.amount) > 0 &&
    o.paidAt && (o.transactions || []).length === 0;

  // A whole-order refund implies a CLOSED order. This second condition is the structural guard: the
  // API already filters out ancillary fee/add-on refunds, but that is a blocklist and blocklists get
  // out of date — `windows_install_fee_refund` slipped through it and put a green "✓ Refunded" pill on
  // KPT-0605, an ACTIVE Hetzner server the buyer had fully paid for. Status cannot slip: a live order
  // has not been refunded, whatever transactions hang off it.
  const refunded = (o) => CLOSED.includes(o.status) && (o.transactions || []).length > 0;

  async function doRefund(reason) {
    if (!refundFor) return;
    setRefunding(true);
    try {
      const r = await api.post(`/api/admin/orders/${refundFor.id}/refund`, { reason });
      addToast(`Refund Rp ${Number(r.refunded).toLocaleString('id-ID')} masuk ke wallet buyer.`, 'success');
      setRefundFor(null);
      loadOrders();
    } catch (e) { addToast(e.message || 'Gagal refund.', 'error'); }
    finally { setRefunding(false); }
  }

  // Admin Cancel + Terminate a LIVE customer VPS (order still ACTIVE, has a VPS).
  const terminable = (o) => o.vpsInstance?.id && o.vpsInstance.status !== 'DELETED' && !CLOSED.includes(o.status);
  async function openCancelTerminate(o) {
    setCtVps(o); setCtPreview(null); setCtForm({ mode: 'PARTIAL', amount: '', ack: false });
    try {
      const p = await api.get(`/api/admin/vps/${o.vpsInstance.id}/cancel-terminate/preview`);
      setCtPreview(p);
      setCtForm({ mode: p.billingMode === 'HOURLY' ? 'NONE' : 'PARTIAL', amount: String(p.proratedAmount ?? 0), ack: false });
    } catch (e) { addToast(e.message || 'Gagal memuat detail refund.', 'error'); setCtVps(null); }
  }
  async function submitCancelTerminate() {
    if (!ctVps || !ctForm.ack) return;
    setCtBusy(true);
    try {
      const body = { confirm: true, refundMode: ctForm.mode };
      if (ctForm.mode === 'PARTIAL') body.refundAmount = Math.max(0, Number(ctForm.amount) || 0);
      const r = await api.post(`/api/admin/vps/${ctVps.vpsInstance.id}/cancel-terminate`, body);
      const refunded = Number(r.refundAmount || 0);
      const refundText = refunded > 0 ? ` · refund Rp ${refunded.toLocaleString('id-ID')} ke wallet buyer` : '';
      if (r.vmDestroyPending) addToast(`Layanan dibatalkan${refundText}. Node ${r.node || '-'} tidak merespons, jadi VM akan dihapus otomatis begitu node online lagi.`, 'info');
      else addToast(`VPS diterminasi${refundText}.`, 'success');
      setCtVps(null);
      loadOrders();
    } catch (e) { addToast(e.message || 'Gagal batalkan + terminate.', 'error'); loadOrders(); }
    finally { setCtBusy(false); }
  }

  async function loadOrders() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (debouncedSearch) params.set('search', debouncedSearch);
      params.set('page', page.toString());
      const data = await api.get(`/api/admin/orders?${params.toString()}`);
      setOrders(data.orders || []);
      setPagination(data.pagination || { page: 1, totalPages: 1 });
    } catch { /* empty */ } finally { setLoading(false); }
  }

  // Search runs SERVER-SIDE over the whole table — the old client filter only
  // saw the 20 loaded rows, so an order past page 1 showed "no results" while
  // sitting in the DB. Debounce the keystrokes and snap back to page 1 so a new
  // query starts from the first page of ITS results, not wherever paging was.
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { loadOrders(); }, [page, statusFilter, debouncedSearch]);

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Semua Order</h1>
        <p className={styles.pageSubtitle}>Total: {pagination.total || orders.length} order</p>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Cari KPT-0001, buyer, seller, hostname, IP…" />
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          style={{ padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, background: '#fff' }}
        >
          <option value="">Semua Status</option>
          <option value="PENDING_PAYMENT">Pending Payment</option>
          <option value="PAID">Paid</option>
          <option value="SELLER_REVIEW">Seller Review</option>
          <option value="PROVISIONING">Provisioning</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="EXPIRED">Expired</option>
        </select>
        <span style={{ fontSize: 12, color: '#64748b' }}>
          Menampilkan <strong>{orders.length}</strong>{(debouncedSearch || statusFilter) ? ` dari ${pagination.total} cocok` : ` dari ${pagination.total}`}
        </span>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : orders.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>📦</div>
            <div className={styles.emptyTitle}>
              {(debouncedSearch || statusFilter) ? 'Tidak ada hasil pencarian' : 'Tidak ada order'}
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.card}>
          <ResponsiveTable
            data={orders}
            rowKey={(o) => o.id}
            // Every compact column carries an explicit PIXEL width; only `spec`
            // is left elastic so it soaks up whatever is left over. Percentages
            // were the bug: under table-layout:fixed a percentage can resolve
            // narrower than its own nowrap content, and the overflow does not
            // wrap or shrink — it spills into the next column (Status ran over
            // Buyer, Amount over Fee, and the "✓ Refunded" pill out past the
            // table edge, with the TANGGAL/AKSI headers colliding).
            //
            // Each width below = rendered content + the 2rem of th/td padding
            // ResponsiveTable applies. The widest driver is Status: the badge is
            // 0.7rem/nowrap, so "PENDING PAYMENT" alone needs ~113px.
            //
            // minWidth is what makes this safe on narrow viewports: below it the
            // .scroll wrapper takes over with a horizontal scrollbar instead of
            // letting cells overlap again. Do not shrink these to "make it fit"
            // — that is exactly how the overlap came back last time.
            tableStyle={{ tableLayout: 'fixed', width: '100%', minWidth: 1320 }}
            columns={[
              { key: 'orderId', header: 'Order ID', primary: true, headerStyle: { width: 92 }, cellStyle: { whiteSpace: 'nowrap' }, render: (o) => <OrderIdCell id={o.id} orderNumber={o.orderNumber} href={`/admin/orders/${o.id}`} /> },
              { key: 'status', header: 'Status', mobileHeader: true, headerStyle: { width: 144 }, render: (o) => <span className={`${styles.statusBadge} ${getStatusClass(o.status)}`}>{o.status.replace(/_/g, ' ')}</span> },
              {
                key: 'buyer', header: 'Buyer', headerStyle: { width: 168 },
                render: (o) => (
                  <div style={{ minWidth: 0 }}>
                    <div title={o.buyer?.name || ''} style={{ fontWeight: 600, fontSize: 13, ...ELLIPSIS }}>{o.buyer?.name || '-'}</div>
                    <div title={o.buyer?.email || ''} style={{ fontSize: 11, color: '#64748b', ...ELLIPSIS }}>{o.buyer?.email || '-'}</div>
                  </div>
                ),
              },
              { key: 'seller', header: 'Seller', headerStyle: { width: 100 }, cellStyle: { fontSize: 12 }, render: (o) => <div title={o.seller?.storeName || ''} style={ELLIPSIS}>{o.seller?.storeName || '-'}</div> },
              { key: 'package', header: 'Paket', headerStyle: { width: 128 }, cellStyle: { fontSize: 12 }, render: (o) => {
                const tag = providerTag(o.package?.bareMetalServerId ? 'BAREMETAL' : o.package?.fulfillmentType);
                return (
                  <div style={{ minWidth: 0 }}>
                    <div title={o.package?.name || ''} style={ELLIPSIS}>{o.package?.name || '-'}</div>
                    {o.package && <span style={{ display: 'inline-block', marginTop: 3, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 5, background: tag.bg, color: tag.fg }}>{tag.label}</span>}
                  </div>
                );
              } },
              // No width — the one elastic column, so it grows on a wide screen
              // instead of every neighbour being starved to feed it.
              { key: 'spec', header: 'Spec', cellStyle: { fontSize: '0.75rem', color: '#64748b' }, render: (o) => {
                // Bare metal orders use an umbrella package (vcpu/ram/disk = 0) so
                // the real hardware spec lives in order.specSnapshot. Detect by
                // specSnapshot.kind and render CPU + RAM + disk from there.
                const snap = o.specSnapshot;
                let full;
                if (o.package?.fulfillmentType === 'BAREMETAL') {
                  // Seller-owned dedicated: real box spec (package vcpu/ram/disk are placeholders).
                  const b = o.package?.bareMetalSpec;
                  full = (b && (b.cpu || b.ramGb || b.disks)) ? [b.cpu, b.ramGb ? `${b.ramGb} GB` : null, b.disks].filter(Boolean).join(' · ') : '—';
                } else if (snap && snap.kind === 'hetzner') {
                  const parts = [snap.cpu, snap.ramGb ? `${snap.ramGb} GB` : null, snap.disk].filter(Boolean);
                  full = parts.length ? parts.join(' · ') : '—';
                } else if (snap && snap.kind === 'metal') {
                  // Vultr bare metal: the package row holds a 1C/1G/25G placeholder.
                  const parts = [snap.cpu, snap.ramGb ? `${snap.ramGb} GB` : null, snap.diskGb ? `${snap.diskGb} GB` : null].filter(Boolean);
                  full = parts.length ? parts.join(' · ') : '—';
                } else {
                  // VPS: the spec the buyer bought (API-resolved: snapshot → variant →
                  // subscription's original order). The package columns only mirror the
                  // cheapest variant — KPT-1448 (NVMe 4 GB) used to read 1C · 2G · 10G.
                  const sp = o.orderedSpec || (o.package?.vcpu ? o.package : null);
                  if (!sp) {
                    full = '—';
                  } else {
                    const ram = !sp.ramMb ? '-' : sp.ramMb >= 1024 ? `${Number((sp.ramMb / 1024).toFixed(1))}G` : `${sp.ramMb}M`;
                    full = `${sp.vcpu}C · ${ram} · ${sp.diskGb || '-'}G`;
                  }
                }
                // Bare-metal hardware add-ons (extra RAM/storage the seller physically installed).
                // Shown as a chip because they are NOT part of the package spec — they live in the
                // AddonPurchase ledger, scoped to this order.
                const a = o.addons;
                const extra = a ? [a.ramGb > 0 ? `+${a.ramGb}G RAM` : null, a.diskGb > 0 ? `+${a.diskGb}G disk` : null].filter(Boolean).join(' ') : '';
                // Truncate to one line + full spec on hover (bare-metal specs are long).
                return (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span title={full} style={{ ...ELLIPSIS }}>{full}</span>
                    {extra && (
                      <span title={`Add-on: ${extra}${a.monthlyDelta ? ` (+${formatPrice(a.monthlyDelta)}/bln)` : ''}`}
                        style={{ flexShrink: 0, padding: '1px 6px', borderRadius: 10, fontSize: 10, fontWeight: 700, background: '#f0fdfa', border: '1px solid #99f6e4', color: '#0d9488' }}>
                        {extra}
                      </span>
                    )}
                    {a?.pending > 0 && (
                      <span title={`Menunggu seller memasang · Rp ${Number(a.pendingHeld).toLocaleString('id-ID')} ditahan`}
                        style={{ flexShrink: 0, padding: '1px 6px', borderRadius: 10, fontSize: 10, fontWeight: 700, background: '#fffbeb', border: '1px solid #fde68a', color: '#a16207' }}>
                        +{a.pending}G pending
                      </span>
                    )}
                  </span>
                );
              } },
              { key: 'amount', header: 'Amount', align: 'right', headerStyle: { width: 116 }, cellStyle: { fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap' }, render: (o) => formatPrice(Number(o.amount)) },
              { key: 'fee', header: 'Fee', align: 'right', headerStyle: { width: 108 }, cellStyle: { color: 'var(--accent-success)', fontSize: 12, whiteSpace: 'nowrap' }, render: (o) => {
                const base = Number(o.platformFee || 0);
                const win = Number(o.winInstallFee || 0);
                // The Windows install fee from a POST-DELIVERY reinstall lives in transactions, not in
                // platformFee, so the column read 0 for a converted server (e.g. KPT-0605: OS Windows,
                // fee 0). Show it as a distinct line so the fee actually collected is visible without
                // conflating it with the order-time platform fee.
                // When the whole order was refunded (force-unwind / undelivered), the order-time platform
                // fee was returned to the buyer along with walletApplied — but order.platformFee still
                // holds the gross value. Show it struck-through so the column does not read as revenue
                // that was actually handed back. Display-only: platformFee is never rewritten (the
                // finance aggregate already excludes CANCELLED, so the number itself stays intact).
                const feeReturned = refunded(o) && base > 0;
                return (
                  <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.25 }}>
                    {feeReturned
                      ? <span title="Biaya dikembalikan bersama refund order" style={{ textDecoration: 'line-through', color: '#94a3b8' }}>{formatPrice(base)}</span>
                      : <span>{formatPrice(base)}</span>}
                    {win > 0 && (
                      <span title="Biaya install Windows (reinstall setelah pengiriman) — ditagih lewat transaksi, bukan platformFee"
                        style={{ fontSize: 10.5, color: '#2563eb', fontWeight: 600 }}>
                        +{formatPrice(win)} install Win
                      </span>
                    )}
                  </span>
                );
              } },
              { key: 'ip', header: 'IP / Host', headerStyle: { width: 120 }, cellStyle: { fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }, render: (o) => {
                const v = o.vpsInstance?.ipAddress || o.hostname || '-';
                return <span title={v} style={{ display: 'block', ...ELLIPSIS }}>{v}</span>;
              } },
              { key: 'date', header: 'Tanggal', headerStyle: { width: 92 }, cellStyle: { fontSize: 11, color: '#64748b', whiteSpace: 'nowrap' }, render: (o) => new Date(o.createdAt).toLocaleDateString('id-ID') },
              {
                // Widest content here is the Refund button (icon + label + border),
                // not the "✓ Refunded" pill.
                key: 'action', header: 'Aksi', mobileFullWidth: true, headerStyle: { width: 124 },
                render: (o) => (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    {canInvoice && o.paidAt && (
                      <Link href={`/admin/orders/invoice/${o.orderNumber || o.id}`} title="Lihat invoice order ini"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: '#4338ca', background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: 7, padding: '5px 9px', textDecoration: 'none', whiteSpace: 'nowrap' }}>
                        <Receipt size={13} /> Invoice
                      </Link>
                    )}
                    {refundable(o) && (
                      <button type="button" onClick={() => setRefundFor(o)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c' }}
                        title="Order tertutup tapi dana buyer belum dikembalikan">
                        <RotateCcw size={13} /> Refund
                      </button>
                    )}
                    {refunded(o) && (
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#059669', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap' }}>✓ Refunded</span>
                    )}
                    {terminable(o) && (
                      <button type="button" onClick={() => openCancelTerminate(o)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c' }}
                        title="Batalkan + terminate VPS aktif (refund + hancurkan VM)">
                        <Trash2 size={13} /> Terminate
                      </button>
                    )}
                    {!(canInvoice && o.paidAt) && !refundable(o) && !refunded(o) && !terminable(o) && <span style={{ color: '#cbd5e1' }}>—</span>}
                  </div>
                ),
              },
            ]}
          />

          {pagination.totalPages > 1 && (
            <div className={styles.pagination}>
              <button className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{page} / {pagination.totalPages}</span>
              <button className={styles.pageBtn} disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next →</button>
            </div>
          )}
        </div>
      )}

      {refundFor && (
        <ManualRefundModal
          order={refundFor}
          busy={refunding}
          onConfirm={doRefund}
          onClose={() => { if (!refunding) setRefundFor(null); }}
        />
      )}

      {ctVps && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <EscapeToClose onClose={() => !ctBusy && setCtVps(null)} />
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(15,23,42,0.25)' }}>
            <div style={{ padding: '18px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#dc2626', textTransform: 'uppercase', letterSpacing: 0.4 }}>Batalkan + Terminate</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{ctVps.orderNumber}</div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{ctVps.vpsInstance?.ipAddress || ctVps.hostname || ''} · {ctVps.buyer?.email || ''}</div>
              </div>
              <button onClick={() => !ctBusy && setCtVps(null)} aria-label="Tutup" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 2 }}><X size={18} /></button>
            </div>
            <div style={{ margin: '12px 20px', padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, display: 'flex', gap: 9, alignItems: 'flex-start' }}>
              <AlertTriangle size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 12.5, color: '#b91c1c', lineHeight: 1.5 }}>{ctPreview?.adopted ? 'VM adopsi: akan di-RELEASE (server seller tetap jalan). Langganan dibatalkan.' : 'Menghancurkan VM secara PERMANEN + membatalkan langganan. Tidak bisa dibatalkan.'}</span>
            </div>
            {!ctPreview ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#94a3b8', fontSize: 13, padding: '4px 20px 12px' }}><Loader2 size={16} className="spin" /> …</div>
            ) : (
              <div style={{ padding: '0 20px 8px' }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 8 }}>Refund ke pembeli</div>
                {ctPreview.billingMode === 'HOURLY' ? (
                  <div style={{ fontSize: 12.5, color: '#64748b', padding: '2px 0 8px' }}>VPS hourly bayar sesuai pemakaian — tidak ada saldo prabayar. Diterminasi saja.</div>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                      {[{ m: 'PARTIAL', label: 'Parsial (prorata)' }, { m: 'FULL', label: 'Penuh' }, { m: 'NONE', label: 'Tanpa refund' }].map(({ m, label }) => {
                        const sel = ctForm.mode === m;
                        return (<button key={m} type="button" onClick={() => setCtForm((f) => ({ ...f, mode: m, amount: m === 'PARTIAL' ? String(ctPreview.proratedAmount ?? 0) : m === 'FULL' ? String(ctPreview.fullAmount) : '0' }))} style={{ padding: '6px 14px', borderRadius: 8, border: `1.5px solid ${sel ? '#0d9488' : '#e2e8f0'}`, background: sel ? '#f0fdfa' : '#fff', color: sel ? '#0f766e' : '#475569', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>{label}</button>);
                      })}
                    </div>
                    {ctForm.mode !== 'NONE' && (
                      <div>
                        <label style={{ display: 'block', fontSize: 12, color: '#64748b', marginBottom: 5 }}>Nominal refund</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 13, color: '#94a3b8' }}>Rp</span>
                          <input type="number" min="0" max={ctPreview.fullAmount} value={ctForm.mode === 'FULL' ? ctPreview.fullAmount : ctForm.amount} disabled={ctForm.mode === 'FULL'} onChange={(e) => setCtForm((f) => ({ ...f, amount: e.target.value }))} style={{ flex: 1, padding: '8px 11px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 14, outline: 'none', boxSizing: 'border-box', background: ctForm.mode === 'FULL' ? '#f8fafc' : '#fff' }} />
                        </div>
                        <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 5 }}>Penuh: Rp {Number(ctPreview.fullAmount).toLocaleString('id-ID')} · prorata: Rp {Number(ctPreview.proratedAmount).toLocaleString('id-ID')} · {ctPreview.daysRemaining ?? '?'}/{ctPreview.periodDays ?? '?'} hari belum terpakai</div>
                      </div>
                    )}
                  </>
                )}
                {ctPreview.alreadyRefunded && <div style={{ fontSize: 12, color: '#c2410c', marginTop: 8 }}>⚠ Order ini sudah pernah di-refund.</div>}
              </div>
            )}
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 20px', fontSize: 12.5, color: '#b91c1c', fontWeight: 600, cursor: 'pointer' }}>
              <input type="checkbox" checked={ctForm.ack} onChange={(e) => setCtForm((f) => ({ ...f, ack: e.target.checked }))} style={{ marginTop: 2 }} />
              Saya paham ini menghancurkan VM dan me-refund pembeli. Tidak bisa dibatalkan.
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '4px 20px 18px' }}>
              <button type="button" onClick={() => setCtVps(null)} disabled={ctBusy} style={{ padding: '9px 16px', borderRadius: 9, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Batal</button>
              <button type="button" onClick={submitCancelTerminate} disabled={ctBusy || !ctForm.ack || !ctPreview} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 9, border: 'none', background: (ctBusy || !ctForm.ack || !ctPreview) ? '#fca5a5' : '#dc2626', color: '#fff', fontSize: 13, fontWeight: 700, cursor: (ctBusy || !ctForm.ack || !ctPreview) ? 'default' : 'pointer' }}>
                {ctBusy ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />} {ctBusy ? 'Memproses…' : 'Batalkan + Terminate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Styled confirmation for the admin manual-refund escape valve (closed order,
 * money never returned). Mirrors the platform's other danger modals.
 */
function ManualRefundModal({ order, busy, onConfirm, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const [reason, setReason] = useState('');
  const PRESETS = ['Order dibatalkan tanpa refund', 'Seller terminate tanpa refund', 'Kesepakatan sengketa'];
  const rows = [
    ['Order', order.orderNumber || order.id?.slice(0, 8)],
    ['Buyer', order.buyer?.name || order.buyer?.email || '—'],
    ['Seller', order.seller?.storeName || '—'],
    ['Status', order.status],
    ['Refund', formatPrice(Number(order.amount))],
  ];

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: '100%', maxWidth: 430, background: '#fff', borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        <style>{'.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}'}</style>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 16px -4px rgba(220,38,38,0.3)' }}>
            <Wallet size={22} color="#dc2626" strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: '#64748b', textTransform: 'uppercase' }}>Refund Manual</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', marginTop: 1 }}>Kembalikan dana buyer?</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" disabled={busy}
            style={{ border: 'none', background: '#f1f5f9', color: '#475569', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 8, flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.55, margin: 0 }}>
            Order ini sudah tertutup tapi dana buyer belum pernah dikembalikan. Refund penuh masuk ke wallet buyer; kredit seller ditarik kembali. <strong style={{ color: '#0f172a' }}>Tidak bisa dibatalkan.</strong>
          </p>
          <div style={{ marginTop: 14, padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
            {rows.map(([label, value], i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: '#94a3b8', flexShrink: 0 }}>{label}</span>
                <span style={{ color: label === 'Refund' ? '#dc2626' : '#0f172a', fontWeight: label === 'Order' || label === 'Refund' ? 700 : 500, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: label === 'Order' ? 'var(--font-mono)' : 'inherit' }}>{value}</span>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>Alasan (tercatat di transaksi refund)</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              {PRESETS.map((p) => (
                <button key={p} type="button" onClick={() => setReason(p)} disabled={busy}
                  style={{ fontSize: 11.5, fontWeight: 600, padding: '4px 10px', borderRadius: 999, cursor: busy ? 'not-allowed' : 'pointer',
                    border: reason === p ? '1px solid #dc2626' : '1px solid #e2e8f0',
                    background: reason === p ? '#fef2f2' : '#fff', color: reason === p ? '#b91c1c' : '#475569' }}>
                  {p}
                </button>
              ))}
            </div>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} disabled={busy}
              rows={2} maxLength={300} placeholder="mis. Seller terminate tanpa refund"
              style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 56, padding: '9px 11px', fontSize: 13, lineHeight: 1.5, border: '1px solid #cbd5e1', borderRadius: 10, fontFamily: 'inherit', color: '#0f172a', outline: 'none' }}
              onFocus={(e) => { e.target.style.borderColor = '#94a3b8'; }}
              onBlur={(e) => { e.target.style.borderColor = '#cbd5e1'; }} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, padding: '16px 18px 18px' }}>
          <button type="button" onClick={onClose} disabled={busy}
            style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 14, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>
            Batal
          </button>
          <button type="button" onClick={() => onConfirm(reason.trim() || 'Refund manual oleh admin')} disabled={busy}
            style={{ flex: 1.5, padding: '10px 14px', borderRadius: 10, border: 'none', background: '#dc2626', color: '#fff', fontSize: 14, fontWeight: 700, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            {busy ? <Loader2 size={15} className="spin" /> : <XCircle size={15} />} Ya, refund sekarang
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminOrdersPageInner />
    </Suspense>
  );
}
