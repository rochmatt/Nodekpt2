'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Download, AlertTriangle, X, XCircle, Ban, Loader2, Pencil, Play, Pause, Trash2, Check, FileText, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import useStatusLabel from '../../lib/useStatusLabel';
import { isProxyProduct } from '../../lib/proxyLines';
import { useToast } from '../../components/Toast';
import OrderIdCell, { SearchBar } from '../../components/OrderIdCell';
import ResponsiveTable from '../../components/ResponsiveTable';
import ContactBuyer from '../../components/ContactBuyer';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';
import { PageSkeleton } from '../../components/Skeleton';

function formatPrice(p) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p);
}

function getStatusClass(s) {
  const map = {
    PENDING_PAYMENT: styles.statusPendingPayment, PAID: styles.statusPaid,
    SELLER_REVIEW: styles.statusSellerReview, PROVISIONING: styles.statusProvisioning,
    ACTIVE: styles.statusActive, SUSPENDED: styles.statusSuspended, DISPUTE: styles.statusSuspended,
    COMPLETED: styles.statusCompleted, CANCELLED: styles.statusCancelled, EXPIRED: styles.statusExpired,
  };
  return map[s] || '';
}

// Labels come from statusLabel.* (useStatusLabel); 'ALL' uses sellerOrders.statusAll.
const STATUS_FILTERS = ['ALL', 'PENDING_PAYMENT', 'PAID', 'SELLER_REVIEW', 'PROVISIONING', 'ACTIVE', 'SUSPENDED', 'DISPUTE', 'COMPLETED', 'CANCELLED', 'EXPIRED']
  .map((value) => ({ value }));

// Statuses where the buyer has paid → count toward seller revenue.
const PAID_STATES = ['PAID', 'SELLER_REVIEW', 'PROVISIONING', 'ACTIVE', 'SUSPENDED', 'DISPUTE', 'COMPLETED'];

function SellerOrdersPageInner() {
  const t = useTranslations('sellerOrders');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const tc = useTranslations('common');
  const [orders, setOrders] = useState(() => previewData('/api/seller/orders', { role: 'SELLER' })?.orders || []);
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(null);
  // Seeded from ?q= so an alert/notification can point at ONE order instead of dropping the seller
  // on a bare list — they clicked through and found nothing actionable, twice.
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fakturFor, setFakturFor] = useState(null);
  // sellerIsPkp derived from profile — controls visibility of Faktur Pajak button.
  const [sellerIsPkp, setSellerIsPkp] = useState(false);

  useEffect(() => {
    api.get('/api/seller/profile').then((d) => setSellerIsPkp(Boolean(d.profile?.isPkp))).catch(() => {});
  }, []);
  const [deliverFor, setDeliverFor] = useState(null); // order being delivered
  const [vpsActionId, setVpsActionId] = useState(null); // vpsId currently suspending/resuming
  const [terminateFor, setTerminateFor] = useState(null); // order pending terminate confirm
  const [terminating, setTerminating] = useState(false);
  const [cancelReqs, setCancelReqs] = useState([]); // pending buyer cancellation requests
  const [cancelBusy, setCancelBusy] = useState(null);
  const [cancelDecision, setCancelDecision] = useState(null); // { req, mode: 'approve' | 'reject' } — open styled modal
  const [decisionNote, setDecisionNote] = useState('');       // seller's note when rejecting
  const { addToast } = useToast();

  async function loadOrders() {
    try {
      const data = await api.get('/api/seller/orders');
      setOrders(data.orders || []);
    } catch { /* empty */ } finally { setLoading(false); }
  }
  async function loadCancelReqs() {
    try { const d = await api.get('/api/seller/cancel-requests?status=PENDING'); setCancelReqs(d.requests || []); }
    catch { setCancelReqs([]); }
  }

  useEffect(() => { loadOrders(); loadCancelReqs(); }, []);

  // Approve/Reject a buyer cancellation request. The confirmation + optional
  // reject note come from the styled SellerCancelDecisionModal (no native
  // confirm()/prompt()).
  async function decideCancel(req, approve, note) {
    setCancelBusy(req.id);
    try {
      const r = await api.post(`/api/seller/cancel-requests/${req.id}/${approve ? 'approve' : 'reject'}`, approve ? {} : { note: note?.trim() || undefined });
      addToast(approve ? (r.refundIdr > 0 ? t('cancelReqApprovedRefund', { amount: new Intl.NumberFormat('id-ID').format(r.refundIdr) }) : t('cancelReqApproved')) : t('cancelReqRejected'), 'success');
      setCancelDecision(null);
      setDecisionNote('');
      await Promise.all([loadCancelReqs(), loadOrders()]);
    } catch (e) { addToast(e.message || 'Error', 'error'); }
    finally { setCancelBusy(null); }
  }

  // Seller cancels an undelivered order directly — full refund to the buyer's wallet. Uses the
  // same styled modal as the buyer-request decision (mode 'seller'); the server re-checks eligibility.
  async function sellerCancelOrder(req, note) {
    setCancelBusy(req.id);
    try {
      const r = await api.post(`/api/seller/orders/${req.orderId}/cancel-refund`, { confirm: true, reason: note?.trim() || undefined });
      addToast(r.refundIdr > 0 ? t('sellerCancelDone', { amount: new Intl.NumberFormat('id-ID').format(r.refundIdr) }) : t('sellerCancelDoneNoRefund'), 'success');
      setCancelDecision(null);
      setDecisionNote('');
      await Promise.all([loadCancelReqs(), loadOrders()]);
    } catch (e) { addToast(e.message || t('sellerCancelFailed'), 'error'); }
    finally { setCancelBusy(null); }
  }

  // Undelivered own-product order (node VPS / manual / bare metal) with nothing provisioned yet.
  const canSellerCancel = (o) => ['PAID', 'SELLER_REVIEW'].includes(o.status)
    && ['AUTO', 'MANUAL', 'BAREMETAL'].includes(o.package?.fulfillmentType)
    && !o.vpsInstance && !o.subscriptionId
    && !(o.package?.fulfillmentType === 'AUTO' && o.approvedAt);

  async function handleApprove(orderId) {
    setApproving(orderId);
    try {
      await api.post(`/api/seller/orders/${orderId}/approve`);
      addToast(t('approveSuccess'), 'success');
      await loadOrders();
    } catch (err) {
      addToast(err.message || t('approveError'), 'error');
    } finally { setApproving(null); }
  }

  async function handleVpsAction(order, action) {
    const vpsId = order.vpsInstance?.id;
    if (!vpsId) return;
    setVpsActionId(`${vpsId}-${action}`);
    try {
      await api.post(`/api/seller/vps/${vpsId}/${action}`);
      addToast(action === 'suspend' ? t('vpsSuspended') : t('vpsResumed'), 'success');
      await loadOrders();
    } catch (err) {
      addToast(err.message || t('actionError'), 'error');
    } finally { setVpsActionId(null); }
  }

  async function handleTerminate() {
    const vpsId = terminateFor?.vpsInstance?.id;
    if (!vpsId) return;
    setTerminating(true);
    try {
      await api.post(`/api/seller/vps/${vpsId}/terminate`, { confirm: true });
      addToast(t('vpsTerminated'), 'success');
      setTerminateFor(null);
      await loadOrders();
    } catch (err) {
      addToast(err.message || t('terminateError'), 'error');
    } finally { setTerminating(false); }
  }

  // Pending buyer cancellation requests keyed by their order id, so each order
  // row can render its own decision buttons inline (in the action group) and
  // gate the normal fulfil/approve action until the seller decides.
  const cancelReqByOrderId = useMemo(
    () => Object.fromEntries(cancelReqs.map((r) => [r.orderId, r])),
    [cancelReqs],
  );

  const filtered = useMemo(() => {
    let r = orders;
    // A status filter must never hide an order that has a pending cancellation
    // request — its decision buttons now live in the row, so the seller would
    // otherwise be unable to act on it. Always keep those rows visible.
    if (statusFilter !== 'ALL') r = r.filter((o) => o.status === statusFilter || cancelReqByOrderId[o.id]);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      r = r.filter((o) =>
        o.id.toLowerCase().includes(q) ||
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.anchorOrderNumber || '').toLowerCase().includes(q) ||
        (o.buyer?.email || '').toLowerCase().includes(q) ||
        (o.buyer?.name || '').toLowerCase().includes(q) ||
        (o.package?.name || '').toLowerCase().includes(q) ||
        (o.hostname || '').toLowerCase().includes(q) ||
        ((o.vpsInstance?.ipAddress || o.renewalVps?.ipAddress) || '').toLowerCase().includes(q)
      );
    }
    return r;
  }, [orders, statusFilter, search, cancelReqByOrderId]);

  // History stats — total orders, revenue (paid states), active, completed.
  // HOURLY orders keep amount 0 at checkout; their value is what the meter charged.
  const stats = useMemo(() => {
    let revenue = 0, active = 0, completed = 0;
    for (const o of orders) {
      if (PAID_STATES.includes(o.status)) revenue += orderValue(o);
      if (o.status === 'ACTIVE' || o.status === 'SUSPENDED' || o.status === 'DISPUTE') active += 1;
      else if (o.status === 'COMPLETED') completed += 1;
    }
    return { total: orders.length, revenue, active, completed };
  }, [orders]);

  function exportCsv() {
    const head = ['Order', 'Buyer', 'Email', 'Product', 'Spec', 'Amount', 'Status', 'IP', 'Date'];
    const rows = filtered.map((o) => {
      // Bare-metal rows: the package vcpu/ramMb/diskGb are placeholders — export the
      // real box spec (bareMetalSpec) resolved by the API, matching the on-screen cell.
      let specStr;
      if (o.package?.fulfillmentType === 'BAREMETAL') {
        const b = o.bareMetalSpec;
        specStr = (b && (b.cpu || b.ramGb || b.disks))
          ? [b.cpu, b.ramGb ? `${b.ramGb}GB` : null, b.disks].filter(Boolean).join(' / ')
          : '-';
      } else {
        // orderedSpec = API-resolved bought spec (also covers renewal rows, which carry no snapshot).
        const sp = o.orderedSpec || (o.specSnapshot && o.specSnapshot.vcpu ? o.specSnapshot : o.package || {});
        const ram = sp.ramMb ? (sp.ramMb >= 1024 ? `${Math.round(sp.ramMb / 1024)}GB` : `${sp.ramMb}MB`) : '-';
        specStr = `${sp.vcpu || '-'}vCPU/${ram}/${sp.diskGb || '-'}GB`;
      }
      return [
        (o.isRenewal && o.anchorOrderNumber) ? o.anchorOrderNumber : (o.orderNumber || o.id),
        o.buyer?.name || '-',
        o.buyer?.email || '-',
        o.package?.name || '-',
        specStr,
        orderValue(o),
        o.status,
        o.vpsInstance?.ipAddress || o.renewalVps?.ipAddress || '-',
        new Date(o.createdAt).toISOString(),
      ];
    });
    const csv = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `nodekpt-seller-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <PageSkeleton />;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')} · {t('totalLabel')}: {orders.length}</p>
      </div>

      {/* Order-history stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16 }}>
        {[
          { label: t('statTotal'), value: stats.total, tone: { bg: '#f1f5f9', fg: '#334155' } },
          { label: t('statRevenue'), value: formatPrice(stats.revenue), tone: { bg: '#ecfdf5', fg: '#059669' } },
          { label: t('statActive'), value: stats.active, tone: { bg: '#eff6ff', fg: '#1d4ed8' } },
          { label: t('statCompleted'), value: stats.completed, tone: { bg: '#f5f3ff', fg: '#7c3aed' } },
        ].map((c, i) => (
          <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>{c.label}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: c.tone.fg, marginTop: 4, wordBreak: 'break-word' }}>{c.value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <SearchBar value={search} onChange={setSearch} placeholder={t('searchPlaceholder')} />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, background: '#fff' }}
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s.value} value={s.value}>{s.value === 'ALL' ? t('statusAll') : sl(s.value)}</option>
          ))}
        </select>
        <span style={{ fontSize: 12, color: '#64748b' }}>
          {t.rich('showingCount', { shown: filtered.length, total: orders.length, b: (c) => <strong>{c}</strong> })}
        </span>
        <button type="button" onClick={exportCsv} disabled={!filtered.length}
          className="btn btn-secondary btn-sm"
          style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Download size={14} /> {t('exportCsv')}
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>📦</div>
            <div className={styles.emptyTitle}>
              {orders.length === 0 ? t('emptyTitle') : t('noResults')}
            </div>
            <div className={styles.emptyDesc}>
              {orders.length === 0 ? t('emptyDesc') : t('noResultsDesc')}
            </div>
          </div>
        </div>
      ) : (
        <ResponsiveTable
          data={filtered}
          rowKey={(o) => o.id}
          rowStyle={(o) => (cancelReqByOrderId[o.id] ? { background: '#fffbeb' } : undefined)}
          columns={[
            { key: 'orderId', header: 'Order ID', primary: true, render: (o) => <OrderIdCell id={o.id} orderNumber={o.isRenewal && o.anchorOrderNumber ? o.anchorOrderNumber : o.orderNumber} href={`/seller/orders/${o.orderNumber || o.id}`} /> },
            { key: 'status', header: t('colStatus'), mobileHeader: true, render: (o) => (
              <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                <span className={`${styles.statusBadge} ${getStatusClass(o.status)}`}>{sl(o.status)}</span>
                {/* Renewal (auto-charge) order: the VPS already exists on the original
                    order — flag it so the "-" VPS cell isn't read as undelivered. */}
                {o.isRenewal && <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: 0.3, padding: '1px 6px', borderRadius: 999, background: '#eef2ff', color: '#4338ca', textTransform: 'uppercase' }}>{t('renewalTag')}</span>}
              </span>
            ) },
            {
              key: 'buyer', header: t('colBuyer'),
              render: (o) => (
                <>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{o.buyer?.name || '-'}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{o.buyer?.email || '-'}</div>
                  {o.buyerId && (
                    <ContactBuyer
                      buyerId={o.buyerId}
                      packageId={o.packageId}
                      buyerName={o.buyer?.name || o.buyer?.email || 'Pembeli'}
                      contextLabel={o.package?.name ? `${o.package.name} · ${o.orderNumber}` : o.orderNumber}
                      triggerLabel={t('contactBuyer')}
                      triggerStyle={{ marginTop: 6, padding: '4px 10px', fontSize: 11.5, borderRadius: 7, borderWidth: 1 }}
                    />
                  )}
                </>
              ),
            },
            {
              key: 'package', header: t('colPackage'),
              render: (o) => (
                <>
                  {o.package?.name || '-'}
                  {o.package?.fulfillmentType === 'MANUAL' && (
                    <span style={{ marginLeft: 6, fontSize: 10, background: '#fef3c7', color: '#92400e', padding: '1px 6px', borderRadius: 4 }}>MANUAL</span>
                  )}
                </>
              ),
            },
            {
              key: 'spec', header: t('colSpec'), cellStyle: { fontSize: '0.8rem' },
              // Three shapes, in order. The old code branched on `o.specSnapshot` being truthy — but a
              // BARE-METAL order always has one, holding cpu/ramGb/disks and NO vcpu, so it rendered
              // "undefinedC · undefinedM · undefinedG". Branch on the FIELD, not the object (line ~178
              // of this file already did it that way for the CSV export).
              render: (o) => {
                const snap = o.specSnapshot;
                // 0) Bare-metal (seller-owned dedicated): the package's vcpu/ramMb/diskGb are
                // placeholders (e.g. 1/64G/1G) — show the real box spec resolved by the API
                // (o.bareMetalSpec), never the VPS numbers. Falls back to '—' if unresolved.
                if (o.package?.fulfillmentType === 'BAREMETAL') {
                  const b = o.bareMetalSpec;
                  if (b && (b.cpu || b.ramGb || b.disks)) {
                    return [b.cpu, b.ramGb ? `${b.ramGb} GB` : null, b.disks].filter(Boolean).join(' · ') || '—';
                  }
                  return '—';
                }
                // 1) Physical hardware (bare metal / reseller): real CPU + RAM + disk strings.
                if (snap && !snap.vcpu && (snap.cpu || snap.ramGb || snap.disks || snap.disk)) {
                  const parts = [snap.cpu, snap.ramGb ? `${snap.ramGb} GB` : null, snap.disks || snap.disk].filter(Boolean);
                  return parts.length ? parts.join(' · ') : '—';
                }
                // 2) VPS: vcpu / ramMb / diskGb the buyer bought — orderedSpec is API-resolved
                //    (snapshot → variant → subscription's original order, so renewal rows that
                //    carry no snapshot don't fall back to the package's cheapest variant).
                const sp = o.orderedSpec || ((snap && snap.vcpu) ? snap : (o.package || {}));
                if (!sp.vcpu && !sp.ramMb && !sp.diskGb) return '—';
                const ram = sp.ramMb ? (sp.ramMb >= 1024 ? `${Math.round(sp.ramMb / 1024)}G` : `${sp.ramMb}M`) : '-';
                return `${sp.vcpu || '-'}C · ${ram} · ${sp.diskGb || '-'}G`;
              },
            },
            {
              key: 'amount', header: t('colAmount'), cellStyle: { fontWeight: 600 },
              render: (o) => {
                const hb = o.billingMode === 'HOURLY' ? o.hourlyBilling : null;
                if (!hb) return <><div>{formatPrice(Number(o.amount))}</div><PromoNotes o={o} /></>;
                const note = (text) => <div style={{ fontSize: 11, fontWeight: 500, color: '#64748b', marginTop: 2, lineHeight: 1.35 }}>{text}</div>;
                if (hb.billed > 0) {
                  return (
                    <div>
                      <div>{formatPrice(hb.billed)}</div>
                      {note(hb.minHours && hb.paidThrough
                        ? t('hourlyBlockPaid', { hours: hb.minHours, date: new Date(hb.paidThrough).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })
                        : t('hourlyBilled'))}
                    </div>
                  );
                }
                if (hb.held > 0) {
                  return (
                    <div>
                      <div>{formatPrice(hb.held)}</div>
                      {note(t('hourlyBlockHeld', { hours: hb.minHours }))}
                    </div>
                  );
                }
                if (hb.unpaidBlock > 0) {
                  return (
                    <div>
                      <div style={{ color: '#b91c1c' }}>{formatPrice(hb.unpaidBlock)}</div>
                      {note(t('hourlyBlockUnpaid', { hours: hb.minHours }))}
                    </div>
                  );
                }
                if (hb.pendingBlock > 0) {
                  return (
                    <div>
                      <div style={{ color: '#64748b' }}>{formatPrice(hb.pendingBlock)}</div>
                      {note(t('hourlyBlockOnDelivery', { hours: hb.minHours }))}
                    </div>
                  );
                }
                return <div><div>{formatPrice(0)}</div>{note(t('hourlyNotBilled'))}</div>;
              },
            },
            {
              key: 'vps', header: 'VPS',
              // Renewal orders don't own a VPS — show the subscription's running VPS
              // (o.renewalVps) so the cell isn't a bare "-" read as undelivered.
              render: (o) => {
                const vps = o.vpsInstance || o.renewalVps;
                return vps ? (
                  <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                    <div>{vps.ipAddress || '-'}</div>
                    <div style={{ color: '#64748b' }}>{sl(vps.status)}</div>
                  </div>
                ) : <span style={{ color: '#94a3b8' }}>-</span>;
              },
            },
            { key: 'date', header: t('colDate'), cellStyle: { fontSize: 11, color: '#64748b' }, render: (o) => new Date(o.createdAt).toLocaleDateString('id-ID') },
            {
              key: 'action', header: t('colAction'), mobileFullWidth: true,
              render: (o) => {
                const cReq = cancelReqByOrderId[o.id];
                // A pending buyer cancellation request GATES the normal
                // fulfil/approve action: the seller must first decide it here
                // (Approve = cancel + refund the order; Reject = keep it) before
                // the order can be provisioned/delivered.
                if (cReq) {
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
                      <span
                        title={cReq.reason ? `${t('cancelReqReason')}: ${cReq.reason}` : undefined}
                        style={{ fontSize: 10.5, fontWeight: 700, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 999, padding: '2px 8px', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}
                      >
                        <AlertTriangle size={11} /> {t('cancelReqInline')}
                      </span>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        <button
                          type="button" disabled={cancelBusy === cReq.id}
                          className={`${styles.actionBtn} ${styles.actionBtnSuccess}`}
                          onClick={() => { setDecisionNote(''); setCancelDecision({ req: cReq, mode: 'approve' }); }}
                        >
                          {cancelBusy === cReq.id ? '…' : t('cancelReqApprove')}
                        </button>
                        <button
                          type="button" disabled={cancelBusy === cReq.id}
                          className={styles.actionBtn} style={{ color: '#dc2626' }}
                          onClick={() => { setDecisionNote(''); setCancelDecision({ req: cReq, mode: 'reject' }); }}
                        >
                          {t('cancelReqReject')}
                        </button>
                      </div>
                    </div>
                  );
                }
                return (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {/* MANUAL → deliver credentials modal. BARE-METAL → the box is fulfilled from
                      the Bare-Metal dashboard's Deliver action (VPS Approve can't provision it),
                      so link there instead of showing an Approve that would error NO_NODE.
                      Everything else (AUTO VPS) → the provisioning Approve button. */}
                  {o.package?.fulfillmentType === 'MANUAL' && ['PAID', 'SELLER_REVIEW', 'ACTIVE'].includes(o.status) && (
                    <button className={`${styles.actionBtn} ${o.manualDelivery ? '' : styles.actionBtnSuccess}`} onClick={() => setDeliverFor(o)}>
                      {o.manualDelivery ? <><Pencil size={13} /> {t('editAccess')}</> : t('sendAccess')}
                    </button>
                  )}
                  {o.package?.fulfillmentType === 'BAREMETAL' && ['PAID', 'SELLER_REVIEW'].includes(o.status) && (
                    <Link href={`/seller/baremetal?deliver=${o.id}`} className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
                      {t('deliverBareMetal')}
                    </Link>
                  )}
                  {o.package?.fulfillmentType !== 'MANUAL' && o.package?.fulfillmentType !== 'BAREMETAL' && !isProxyProduct(o.package?.fulfillmentType) && (o.status === 'PAID' || o.status === 'SELLER_REVIEW') && (
                    <button className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} onClick={() => handleApprove(o.id)} disabled={approving === o.id}>
                      {approving === o.id ? '…' : <><CheckCircle2 size={13} /> {t('approve')}</>}
                    </button>
                  )}
                  {/* Proxy orders are auto-fulfilled (9proxy worker / 711 admin-assign) —
                      the seller has nothing to approve, so show a hint, not the Approve
                      button (which would only error PROXY_PRODUCT). */}
                  {isProxyProduct(o.package?.fulfillmentType) && ['PAID', 'SELLER_REVIEW'].includes(o.status) && (
                    <span className={styles.actionBtn} style={{ cursor: 'default', color: 'var(--text-muted)', borderStyle: 'dashed' }}>{t('proxyNoAction')}</span>
                  )}
                  {/* Faktur Pajak hanya muncul untuk seller PKP + order yang
                      sudah PAID. Buyer NPWP butuh nomor ini untuk klaim
                      kredit pajak; sangat aware dengan compliance pajak. */}
                  {sellerIsPkp && ['PAID', 'ACTIVE', 'PROVISIONING', 'SELLER_REVIEW'].includes(o.status) && (
                    <button
                      className={styles.actionBtn}
                      style={o.fakturPajakNumber
                        ? { background: '#f0fdf4', color: '#166534', borderColor: '#86efac' }
                        : { background: '#fef3c7', color: '#854d0e', borderColor: '#fde047' }}
                      onClick={() => setFakturFor(o)}
                      title={o.fakturPajakNumber ? `FP: ${o.fakturPajakNumber}` : t('fakturNotFilled')}
                    >
                      {o.fakturPajakNumber ? <Check size={13} /> : <FileText size={13} />} Faktur
                    </button>
                  )}
                  {/* Seller refuses an undelivered order: full refund to the buyer (e.g. its node was
                      retired, so it can never be provisioned). Server re-checks eligibility. */}
                  {canSellerCancel(o) && (
                    <button
                      type="button"
                      className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                      style={{ color: '#b91c1c' }}
                      disabled={cancelBusy === `seller:${o.id}`}
                      onClick={() => {
                        setDecisionNote('');
                        setCancelDecision({
                          mode: 'seller',
                          req: { id: `seller:${o.id}`, orderId: o.id, reason: null, order: { buyer: o.buyer, packageName: o.package?.name, amount: o.amount, orderNumber: o.orderNumber } },
                        });
                      }}
                    >
                      <XCircle size={13} /> {t('sellerCancelBtn')}
                    </button>
                  )}
                  {/* VPS lifecycle controls — only for provisioned VPS the seller
                      still manages (not already terminated/DELETED). */}
                  {o.vpsInstance && !['DELETED'].includes(o.vpsInstance.status) && (
                    <>
                      {o.vpsInstance.status === 'SUSPENDED' ? (
                        <button
                          className={styles.actionBtn}
                          onClick={() => handleVpsAction(o, 'resume')}
                          disabled={vpsActionId === `${o.vpsInstance.id}-resume`}
                          title={t('resumeTitle')}
                        >
                          {vpsActionId === `${o.vpsInstance.id}-resume` ? '…' : <><Play size={13} /> {t('resume')}</>}
                        </button>
                      ) : (
                        <button
                          className={styles.actionBtn}
                          style={{ background: '#fff7ed', color: '#9a3412', borderColor: '#fed7aa' }}
                          onClick={() => handleVpsAction(o, 'suspend')}
                          disabled={vpsActionId === `${o.vpsInstance.id}-suspend`}
                          title={t('suspendTitle')}
                        >
                          {vpsActionId === `${o.vpsInstance.id}-suspend` ? '…' : <><Pause size={13} /> {t('suspend')}</>}
                        </button>
                      )}
                      <button
                        className={`${styles.actionBtn} ${o.vpsInstance.adopted ? '' : styles.actionBtnDanger}`}
                        onClick={() => setTerminateFor(o)}
                        title={o.vpsInstance.adopted ? t('releaseTitle') : t('terminateTitle')}
                      >
                        {o.vpsInstance.adopted ? t('release') : <><Trash2 size={13} /> {t('terminate')}</>}
                      </button>
                    </>
                  )}
                </div>
                );
              },
            },
          ]}
        />
      )}

      {deliverFor && (
        <DeliverModal
          order={deliverFor}
          onClose={() => setDeliverFor(null)}
          onSaved={() => { setDeliverFor(null); loadOrders(); }}
        />
      )}

      {cancelDecision && (
        <SellerCancelDecisionModal
          t={t}
          decision={cancelDecision}
          note={decisionNote}
          onNoteChange={setDecisionNote}
          busy={cancelBusy === cancelDecision.req.id}
          onConfirm={() => (cancelDecision.mode === 'seller'
            ? sellerCancelOrder(cancelDecision.req, decisionNote)
            : decideCancel(cancelDecision.req, cancelDecision.mode === 'approve', decisionNote))}
          onClose={() => { if (cancelBusy !== cancelDecision.req.id) { setCancelDecision(null); setDecisionNote(''); } }}
        />
      )}

      {terminateFor && (
        <div
          onClick={() => !terminating && setTerminateFor(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
        >
          {(() => { const adopted = terminateFor.vpsInstance?.adopted; return (
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, maxWidth: 440, width: '100%', padding: 24, boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 600, color: adopted ? '#b45309' : '#dc2626' }}>
              {adopted ? t('releaseConfirmTitle') : t('terminateConfirmTitle')}
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: '0.875rem', color: '#475569', lineHeight: 1.55 }}>
              {t.rich(adopted ? 'releaseBody' : 'terminateBody', {
                id: terminateFor.vpsInstance?.ipAddress || terminateFor.orderNumber,
                buyer: terminateFor.buyer?.email,
                b: (c) => <strong>{c}</strong>,
              })}
            </p>
            {!adopted && (
              <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 9, padding: '10px 12px', marginBottom: 18 }}>
                <AlertTriangle size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: 1 }} />
                <div style={{ fontSize: 12.5, color: '#991b1b', lineHeight: 1.5 }}>{t('terminateNoRefundWarning')}</div>
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setTerminateFor(null)} disabled={terminating}
                style={{ padding: '8px 16px', borderRadius: 7, border: '1px solid var(--border)', background: '#fff', color: 'var(--text)', fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}>
                {tc('cancel')}
              </button>
              <button onClick={handleTerminate} disabled={terminating}
                style={{ padding: '8px 16px', borderRadius: 7, border: 'none', background: adopted ? '#d97706' : '#dc2626', color: '#fff', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', opacity: terminating ? 0.7 : 1 }}>
                {terminating ? tc('processing') : (adopted ? t('confirmRelease') : t('confirmTerminate'))}
              </button>
            </div>
          </div>
          ); })()}
        </div>
      )}

      {fakturFor && (
        <FakturPajakModal
          order={fakturFor}
          onClose={() => setFakturFor(null)}
          onSaved={() => { setFakturFor(null); loadOrders(); }}
        />
      )}
    </>
  );
}

/**
 * Styled confirmation modal for the seller's decision on a buyer cancellation
 * request. Replaces the native confirm()/prompt(). Two modes:
 *   approve → cancel the order + refund the buyer (danger/red)
 *   reject  → keep the order; optionally leave a note for the buyer (amber)
 */
function SellerCancelDecisionModal({ t, decision, note, onNoteChange, busy, onConfirm, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const req = decision.req;
  const order = req.order || {};
  const isApprove = decision.mode === 'approve';
  const isSeller = decision.mode === 'seller';           // seller-initiated cancel + full refund
  const isDanger = isApprove || isSeller;
  const accent = isDanger ? '#dc2626' : '#f59e0b';       // approve/seller = danger red; reject = amber
  const accentSoft = isDanger ? '#fef2f2' : '#fffbeb';
  const Icon = isDanger ? XCircle : Ban;

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: '100%', maxWidth: 440, background: '#fff', borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        <style>{`.spin { animation: spin 1s linear infinite; }`}</style>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, background: accentSoft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={22} color={accent} strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: '#64748b', textTransform: 'uppercase' }}>{isSeller ? t('sellerCancelEyebrow') : t('cancelReqTitle')}</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>{isSeller ? t('sellerCancelTitle') : isApprove ? t('cancelReqApproveTitle') : t('cancelReqRejectTitle')}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" disabled={busy}
            style={{ border: 'none', background: '#f1f5f9', color: '#475569', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 8, flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.55, margin: 0 }}>
            {isSeller ? t('sellerCancelDesc', { amount: formatPrice(Number(order.amount || 0)) }) : isApprove ? t('cancelReqConfirm') : t('cancelReqRejectDesc')}
          </p>

          {/* Order summary */}
          <div style={{ marginTop: 14, padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
            {[
              [t('colBuyer'), order.buyer?.name || order.buyer?.email || '-', false],
              [t('colPackage'), order.packageName || '-', false],
              [t('colAmount'), formatPrice(Number(order.amount || 0)), true],
            ].map(([label, value, strong]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: '#94a3b8', flexShrink: 0 }}>{label}</span>
                <span style={{ color: strong ? '#0f172a' : '#334155', fontWeight: strong ? 700 : 500, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ color: '#94a3b8', flexShrink: 0 }}>Order</span>
              <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>{order.orderNumber || req.orderId?.slice(0, 8)}</code>
            </div>
          </div>

          {/* Buyer's stated reason (context for the seller) */}
          {req.reason && (
            <div style={{ marginTop: 12, padding: '10px 12px', background: accentSoft, border: `1px solid ${accent}22`, borderRadius: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>{t('cancelReqBuyerReason')}</div>
              <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{req.reason}</div>
            </div>
          )}

          {/* Reject / seller cancel: optional note back to the buyer */}
          {!isApprove && (
            <div style={{ marginTop: 14 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>{isSeller ? t('sellerCancelReasonLabel') : t('cancelReqRejectPrompt')}</label>
              <textarea value={note} onChange={(e) => onNoteChange(e.target.value)} disabled={busy}
                rows={2} maxLength={500} placeholder={isSeller ? t('sellerCancelReasonPh') : t('cancelReqReasonPh')}
                style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 58, padding: '9px 11px', fontSize: 13, lineHeight: 1.5, border: '1px solid #cbd5e1', borderRadius: 10, fontFamily: 'inherit', color: '#0f172a', outline: 'none' }}
                onFocus={(e) => { e.target.style.borderColor = '#94a3b8'; }}
                onBlur={(e) => { e.target.style.borderColor = '#cbd5e1'; }} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', gap: 10, padding: '16px 18px 18px' }}>
          <button type="button" onClick={onClose} disabled={busy}
            style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 14, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap' }}>
            {t('cancelReqBack')}
          </button>
          <button type="button" onClick={onConfirm} disabled={busy}
            style={{ flex: 1.4, padding: '10px 14px', borderRadius: 10, border: 'none', background: accent, color: '#fff', fontSize: 14, fontWeight: 700, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, whiteSpace: 'nowrap' }}>
            {busy ? <Loader2 size={15} className="spin" /> : <Icon size={15} />} {isSeller ? t('sellerCancelConfirmBtn') : isApprove ? t('cancelReqApprove') : t('cancelReqReject')}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Modal for entering / editing the Faktur Pajak number issued by the seller's
 * e-Faktur DJP after the order is paid. The number is persisted on the Order
 * row and surfaces on the buyer's invoice + order detail page so the buyer's
 * NPWP can claim the input tax credit.
 */
function FakturPajakModal({ order, onClose, onSaved }) {
  const t = useTranslations('sellerOrders');
  const tc = useTranslations('common');
  const [number, setNumber] = useState(order.fakturPajakNumber || '');
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/api/seller/orders/${order.id}/faktur-pajak`, { number: number.trim() });
      addToast(number.trim() ? t('fakturSaved') : t('fakturDeleted'), 'success');
      onSaved();
    } catch (e) {
      addToast(e.message || t('saveError'), 'error');
      setSubmitting(false);
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16, zIndex: 1000,
    }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{
        background: '#fff', borderRadius: 12, padding: 20,
        maxWidth: 480, width: '100%',
      }}>
        <h3 style={{ margin: '0 0 8px', fontSize: 17 }}>{t('fakturModalTitle')}</h3>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: '#64748b' }}>
          {t.rich('fakturModalDesc', { order: order.orderNumber || order.id.slice(0, 8), b: (c) => <strong>{c}</strong> })}
        </p>
        <form onSubmit={submit}>
          <input
            className="form-input"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder={t('fakturPlaceholder')}
            maxLength={30}
            style={{ fontFamily: 'var(--font-mono)' }}
            autoFocus
          />
          <p style={{ fontSize: 11, color: '#64748b', marginTop: 6 }}>
            {t('fakturHint')}
          </p>

          <div style={{
            background: '#fef9c3', border: '1px solid #fde047',
            padding: 10, borderRadius: 8, marginTop: 12,
            fontSize: 12, color: '#854d0e',
          }}>
            {t.rich('fakturWarning', { b: (c) => <strong>{c}</strong> })}
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
            <button type="button" onClick={onClose} className="btn btn-sm btn-secondary">{tc('cancel')}</button>
            <button type="submit" disabled={submitting} className="btn btn-sm btn-primary">
              {submitting ? tc('saving') : tc('save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeliverModal({ order, onClose, onSaved }) {
  const t = useTranslations('sellerOrders');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [form, setForm] = useState({ ipAddress: '', port: '', username: '', password: '', accessNotes: '' });
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // Prefill existing delivery (if editing).
    api.get(`/api/seller/orders/${order.id}/manual-delivery`)
      .then((r) => {
        if (r.delivery) {
          setForm({
            ipAddress: r.delivery.ipAddress || '', port: r.delivery.port || '',
            username: r.delivery.username || '', password: r.delivery.password || '',
            accessNotes: r.delivery.accessNotes || '',
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [order.id]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/api/seller/orders/${order.id}/deliver`, {
        ipAddress: form.ipAddress || null,
        port: form.port ? parseInt(form.port, 10) : null,
        username: form.username || null,
        password: form.password || undefined,
        accessNotes: form.accessNotes || null,
      });
      addToast(t('deliverSuccess'), 'success');
      onSaved();
    } catch (err) { addToast(err.message || t('genericError'), 'error'); }
    finally { setBusy(false); }
  }

  const inp = { width: '100%', padding: '9px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, marginTop: 4 };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', zIndex: 1000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '6vh 16px', overflowY: 'auto' }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: 480, padding: 20, boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
        <h3 style={{ margin: '0 0 4px' }}>{t('deliverTitle')}</h3>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: '#64748b' }}>
          {order.orderNumber || order.id.slice(0, 8)} · {order.buyer?.name} · {order.package?.name}
        </p>
        {!loaded ? <div style={{ color: '#64748b' }}>{tc('loading')}</div> : (
          <form onSubmit={submit}>
            <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600 }}>{t('deliverIpHost')}</label>
                <input style={inp} value={form.ipAddress} onChange={(e) => setForm({ ...form, ipAddress: e.target.value })} placeholder="103.x.x.x" />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Port</label>
                <input style={inp} type="number" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} placeholder="22" />
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Username</label>
              <input style={inp} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="root / Administrator" />
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Password</label>
              <input style={inp} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>{t('deliverNotes')}</label>
              <textarea style={{ ...inp, minHeight: 70, resize: 'vertical' }} value={form.accessNotes} onChange={(e) => setForm({ ...form, accessNotes: e.target.value })} placeholder={t('deliverNotesPlaceholder')} />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" className={styles.actionBtn} onClick={onClose}>{tc('cancel')}</button>
              <button type="submit" className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} disabled={busy}>{busy ? tc('saving') : t('deliverSubmit')}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// Promotion facts frozen on the order: seller promo, voucher (and who funds it), affiliate commission.
function PromoNotes({ o }) {
  const tp = useTranslations('sellerPromo');
  const pills = []; // [short label, full sentence (tooltip), tone]
  const promo = Number(o.promoDiscount || 0);
  const voucher = Number(o.discountAmount || 0);
  if (promo > 0) {
    pills.push([tp('ordPromoShort', { amount: formatPrice(promo) }), tp('ordPromo', { name: o.specSnapshot?.promo?.name || '-', amount: formatPrice(promo) }), 'deal']);
  }
  if (voucher > 0) {
    const full = Number(o.platformSubsidy || 0) > 0
      ? tp('ordVoucherPlatform', { code: o.couponCode || '-', amount: formatPrice(voucher) })
      : tp('ordVoucher', { code: o.couponCode || '-', amount: formatPrice(voucher) });
    pills.push([tp('ordVoucherShort', { amount: formatPrice(voucher) }), full, 'deal']); // code in the tooltip: up to 20 chars
  }
  if (o.specSnapshot?.bonus) {
    const b = o.specSnapshot.bonus;
    const bonus = b.unit === 'MONTH' ? tp('bonusMonths', { n: b.value }) : tp('bonusDays', { n: b.value });
    pills.push([tp('ordBonusShort', { bonus }), tp('ordBonus', { bonus }), 'bonus']);
  }
  const c = o.affiliateCommission;
  if (c) {
    const stage = c.status === 'APPROVED' ? 'PAID' : c.status === 'VOID' ? 'VOID' : (o.paidAt ? 'HELD' : 'AWAITING_PAYMENT');
    const amount = formatPrice(Number(c.paidAmount ?? c.commissionAmount));
    pills.push([tp('ordAffiliateShort', { amount }), tp('ordAffiliate', { pct: Number(c.commissionPercent), amount, status: tp(`stage_${stage}`) }), `aff_${stage}`]);
  }
  if (!pills.length) return null;
  const TONES = {
    deal: ['#fff1f2', '#be123c'], bonus: ['#ecfdf5', '#047857'],
    aff_AWAITING_PAYMENT: ['#f1f5f9', '#475569'], aff_HELD: ['#fffbeb', '#b45309'], aff_PAID: ['#ecfdf5', '#047857'], aff_VOID: ['#f1f5f9', '#94a3b8'],
  };
  return (
    <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}>
      {pills.map(([label, full, tone]) => {
        const [bg, fg] = TONES[tone] || TONES.aff_AWAITING_PAYMENT;
        return (
          <span key={label} title={full} style={{ fontSize: 10, fontWeight: 600, lineHeight: 1.5, padding: '0 5px', borderRadius: 999, background: bg, color: fg, whiteSpace: 'nowrap', textDecoration: tone === 'aff_VOID' ? 'line-through' : 'none', cursor: 'help' }}>
            {label}
          </span>
        );
      })}
    </div>
  );
}

// What an order is worth to the seller list: hourly orders are created with amount 0
// and billed afterwards by the meter (o.hourlyBilling.billed, from GET /api/seller/orders).
function orderValue(o) {
  if (o.billingMode === 'HOURLY' && o.hourlyBilling) return Number(o.hourlyBilling.billed || 0);
  return Number(o.amount || 0);
}

export default function SellerOrdersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SellerOrdersPageInner />
    </Suspense>
  );
}
