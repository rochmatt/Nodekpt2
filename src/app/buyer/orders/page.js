'use client';

import { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ReviewEntry } from '../../components/ReviewForm';
import PurchaseReviewDialog from '../../components/PurchaseReviewDialog';
import reviewStyles from '../../components/purchaseReview.module.css';
import { useTranslations } from 'next-intl';
import {
  Package, Server, Cpu, Globe, Wallet, Loader2, CheckCircle2, Download, Plus, ShoppingBag,
  Search, X, Filter,
} from 'lucide-react';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import useStatusLabel from '../../lib/useStatusLabel';
import ExpiryReminder from '../../components/ExpiryReminder';
import OrderIdCell from '../../components/OrderIdCell';
import ResponsiveTable from '../../components/ResponsiveTable';
import { ListSkeleton } from '../../components/Skeleton';
import styles from '../../components/dashboard.module.css';
import { isProxyProduct } from '../../lib/proxyLines';
import { fmtDiskGb } from '../../lib/diskTb';
import { ORDER_STATUS_GROUP as STATUS_GROUP, isListedOrder, matchesOrderStatus, readOrderStatusFilter } from '../../lib/buyerOrderNavigation';

// Soft search field: no hard border — a light fill that lifts to white + a
// gentle teal ring on focus. Scoped to this page (the shared SearchBar still
// serves the seller/admin order lists unchanged).
function OrderSearch({ value, onChange, placeholder }) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 340,
      padding: '0 14px', height: 40, borderRadius: 10, border: 'none',
      background: focused ? 'var(--bg-card)' : 'var(--bg-secondary)',
      boxShadow: focused ? '0 0 0 3px rgba(13,148,136,0.14)' : 'none',
      transition: 'background .12s, box-shadow .12s',
    }}>
      <Search size={16} color={focused ? '#0d9488' : '#94a3b8'} style={{ flexShrink: 0 }} />
      <input
        type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 13.5, color: 'var(--text-primary)' }}
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', display: 'flex', padding: 2, flexShrink: 0 }}>
          <X size={15} />
        </button>
      )}
    </div>
  );
}

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
function formatPrice(price) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
}

function getStatusClass(status) {
  const map = {
    PENDING_PAYMENT: styles.statusPendingPayment,
    PAID: styles.statusPaid,
    SELLER_REVIEW: styles.statusSellerReview,
    PROVISIONING: styles.statusProvisioning,
    ACTIVE: styles.statusActive,
    SUSPENDED: styles.statusSuspended,
    DISPUTE: styles.statusSuspended,
    COMPLETED: styles.statusCompleted,
    CANCELLED: styles.statusCancelled,
    EXPIRED: styles.statusExpired,
  };
  return map[status] || '';
}


// VARIANT orders freeze the purchased plan's spec onto specSnapshot; the base
// package columns only mirror the cheapest variant, so prefer the snapshot.
// orderedSpec (API-resolved) also covers renewal orders, which carry no snapshot.
function orderSpec(order) {
  const s = order.orderedSpec || order.specSnapshot;
  const snap = (s && typeof s === 'object' && s.vcpu) ? s : null;
  return {
    vcpu: snap?.vcpu ?? order.package?.vcpu,
    ramMb: snap?.ramMb ?? order.package?.ramMb,
    diskGb: snap?.diskGb ?? order.package?.diskGb,
  };
}

function specText(o, t) {
  if (isProxyProduct(o.package?.fulfillmentType)) {
    const ips = o.package?.proxyConfig?.numberOfIps;
    return ips ? t('proxyIp', { count: ips }) : t('proxyResidential');
  }
  // BAREMETAL: package vcpu/ramMb/diskGb are placeholders — show the real box spec
  // resolved by the API (o.bareMetalSpec), never the VPS numbers.
  if (o.package?.fulfillmentType === 'BAREMETAL') {
    const b = o.bareMetalSpec;
    if (b && (b.cpu || b.ramGb || b.disks)) {
      return [b.cpu, b.ramGb ? `${b.ramGb} GB` : null, b.disks].filter(Boolean).join(' · ');
    }
    return '—';
  }
  const sp = orderSpec(o);
  const ram = sp.ramMb ? (sp.ramMb >= 1024 ? `${(sp.ramMb / 1024).toFixed(0)} GB` : `${sp.ramMb} MB`) : '-';
  return `${sp.vcpu || '-'} vCPU · ${ram} · ${sp.diskGb ? fmtDiskGb(sp.diskGb) : '- GB'}`;
}

// Product category derived from the package fulfillment type.
function categoryOf(o) {
  const f = o.package?.fulfillmentType;
  if (isProxyProduct(f)) return 'proxy';
  if (f === 'BAREMETAL' || f === 'HETZNER_ROBOT' || f === 'KIMSUFI_OVH') return 'baremetal';
  return 'vps';
}
const CAT_META = {
  vps:       { labelKey: 'catVps',       Icon: Server, bg: 'var(--tint-blue-bg)',   fg: 'var(--tint-blue-fg)' },
  baremetal: { labelKey: 'catBareMetal', Icon: Cpu,    bg: 'var(--tint-violet-bg)', fg: 'var(--tint-violet-fg)' },
  proxy:     { labelKey: 'catProxy',     Icon: Globe,  bg: 'var(--tint-cyan-bg)',   fg: 'var(--tint-cyan-fg)' },
};

const PAID_STATES = ['PAID', 'SELLER_REVIEW', 'PROVISIONING', 'ACTIVE', 'SUSPENDED', 'DISPUTE', 'COMPLETED'];

const STATUS_FILTERS = [
  { id: 'all', labelKey: 'fltAll' },
  { id: 'active', labelKey: 'fltActive' },
  { id: 'processing', labelKey: 'fltProcessing' },
  { id: 'pending', labelKey: 'fltPending' },
  { id: 'delivered', labelKey: 'filterDelivered' },
  { id: 'completed', labelKey: 'fltCompleted' },
  { id: 'cancelled', labelKey: 'fltCancelled' },
];
const CATEGORY_FILTERS = [
  { id: 'all', labelKey: 'catAll' },
  { id: 'vps', labelKey: 'catVps' },
  { id: 'baremetal', labelKey: 'catBareMetal' },
  { id: 'proxy', labelKey: 'catProxy' },
];

export default function BuyerOrdersPage() {
  return <Suspense fallback={<ListSkeleton rows={5} cols={5} />}><BuyerOrdersContent /></Suspense>;
}
function BuyerOrdersContent() {
  const rt = useTranslations('purchaseReview');
  const searchParams = useSearchParams();
  const queryReview = searchParams.get('review');
  const reviewF = ['ready', 'reviewed'].includes(queryReview) ? queryReview : 'all';
  const statusF = readOrderStatusFilter(searchParams.get('status'));
  const setStatusF = value => {
    const url = new URL(window.location.href);
    if (value === 'all') url.searchParams.delete('status'); else url.searchParams.set('status', value);
    window.history.pushState(null, '', url.pathname + url.search);
  };
  const triggerRef = useRef(null);
  const fallbackRef = useRef(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [version, setVersion] = useState(0);
  const t = useTranslations('buyerOrders');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const [orders, setOrders] = useState(() => previewData('/api/buyer/orders', { role: 'BUYER' })?.orders || []);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [catF, setCatF] = useState('all');

  useEffect(() => {
    let active = true;
    api.get('/api/buyer/orders')
      .then(data => {
        if (!Array.isArray(data.orders) || !data.reviewSummary) throw new Error('ORDERS_METADATA_UNAVAILABLE');
        if (active) { setOrders(data.orders); setLoadError(false); }
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [version]);
  const retryOrders = () => { setLoading(true); setVersion(n => n + 1); };
  const updateReview = eligibility => setOrders(previous => previous.map(o => o.id === selectedOrder.id ? { ...o, reviewEligibility: eligibility } : o));
  const closeReview = () => {
    setSelectedOrder(null);
    if (!triggerRef.current?.isConnected) requestAnimationFrame(() => fallbackRef.current?.focus());
  };
  const counts = useMemo(() => orders.reduce((result, o) => {
    if (o.reviewEligibility?.reason === 'refresh_required') result.unknown++;
    if (o.reviewEligibility?.eligible) result.ready++;
    if (o.reviewEligibility?.existingReview) result.reviewed++;
    return result;
  }, { ready: 0, reviewed: 0, unknown: 0 }), [orders]);

  const stats = useMemo(() => {
    let spend = 0, processing = 0, active = 0, completed = 0, count = 0;
    for (const o of orders) {
      // Spend counts every renewal cycle (lifetime money); count + state buckets
      // collapse renewals into their anchor so they match the collapsed list.
      if (PAID_STATES.includes(o.status)) spend += Number(o.amount || 0);
      if (o.isRenewal) continue;
      count += 1;
      const g = STATUS_GROUP[o.status];
      if (g === 'processing') processing += 1;
      else if (g === 'active') active += 1;
      else if (g === 'completed') completed += 1;
    }
    return { spend, processing, active, completed, count };
  }, [orders]);

  // Search/status/category predicate WITHOUT the renewal collapse — reused by the
  // collapsed on-screen list AND the renewal-inclusive CSV export (so the export
  // keeps every real charge and still reconciles to lifetime spend).
  const matchesFilters = useCallback((o) => {
    if (reviewF === 'ready' && !o.reviewEligibility?.eligible) return false;
    if (reviewF === 'reviewed' && !o.reviewEligibility?.existingReview) return false;
    if (!matchesOrderStatus(o, statusF)) return false;
    if (catF !== 'all' && categoryOf(o) !== catF) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.id.toLowerCase().includes(q) ||
      (o.orderNumber || '').toLowerCase().includes(q) ||
      (o.package?.name || '').toLowerCase().includes(q) ||
      (o.seller?.storeName || '').toLowerCase().includes(q) ||
      (o.hostname || '').toLowerCase().includes(q) ||
      (o.status || '').toLowerCase().includes(q)
    );
  }, [search, statusF, catF, reviewF]);

  // On-screen: collapse subscription renewal cycles to their anchor (WHMCS-style).
  const filtered = useMemo(() => orders.filter((o) => isListedOrder(o, statusF, reviewF) && matchesFilters(o)), [orders, matchesFilters, reviewF, statusF]);

  function exportCsv() {
    const head = ['Order', 'Subscription', 'Product', 'Category', 'Seller', 'Spec', 'Billing', 'Amount', 'Status', 'Date'];
    // Export includes renewal cycles (collapsed on screen) so every real charge is
    // present and the total reconciles to lifetime spend; the order column shows the
    // stable anchor number, consistent with the rest of the UI.
    const rows = orders.filter(matchesFilters).map((o) => [
      o.orderNumber || o.id,          // own per-cycle number → maps 1:1 to its invoice/Faktur
      o.anchorOrderNumber || '',      // stable subscription anchor, for grouping renewal cycles
      o.package?.name || '-',
      categoryOf(o),
      o.seller?.storeName || '-',
      specText(o, t),
      o.billingCycle || '-',
      Number(o.amount || 0),
      o.status,
      new Date(o.createdAt).toISOString(),
    ]);
    const csv = [head, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `nodekpt-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <ListSkeleton rows={5} cols={5} />;
  if (loadError) return <div role="alert" className={styles.card}><p>{rt('ordersError')}</p><button type="button" className={reviewStyles.button} onClick={retryOrders}>{rt('retry')}</button></div>;

  const TONE = {
    green: { bg: 'var(--status-paid-bg)', fg: 'var(--status-paid-fg)' },
    amber: { bg: 'var(--status-warn-bg)', fg: 'var(--status-warn-fg)' },
    gray:  { bg: 'var(--status-neutral-bg)', fg: 'var(--status-neutral-fg)' },
  };
  const STAT_CARDS = [
    { key: 'spend', Icon: Wallet, label: t('statTotalSpend'), value: rupiah(stats.spend), badge: t('statOrdersCount', { count: stats.count }), tone: 'green' },
    { key: 'processing', Icon: Loader2, label: t('statProcessing'), value: stats.processing, badge: t('badgeAwaitingServer'), tone: 'amber' },
    { key: 'active', Icon: Server, label: t('statActive'), value: stats.active, badge: t('badgeLive'), tone: 'green' },
    { key: 'completed', Icon: CheckCircle2, label: t('statCompleted'), value: stats.completed, badge: stats.completed > 0 ? t('badgeThisMonth') : null, tone: 'gray' },
  ];

  return (
    <>
      {/* Header */}
      <div className={styles.pageHeader} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase',
            padding: '4px 11px', borderRadius: 999, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-bd)', marginBottom: 10,
          }}>
            <Package size={12} /> {t('heroBadge')}
          </span>
          <h1 className={styles.pageTitle} style={{ marginTop: 0 }}>{t('heroTitle')}</h1>
          <p className={styles.pageSubtitle} style={{ maxWidth: 580 }}>{t('heroDesc', { count: stats.count })}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {orders.length > 0 && (
            <button type="button" onClick={exportCsv} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Download size={14} /> {t('exportCsv')}
            </button>
          )}
          <Link href="/marketplace" className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={14} /> {t('orderAgain')}
          </Link>
        </div>
      </div>

      {orders.length > 0 && (
        <>
          {/* Stats */}
          <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 20 }}>
            {STAT_CARDS.map(({ key, Icon, label, value, badge, tone }) => (
              <div key={key} className={styles.statCard}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                  <div className={styles.statIcon}><Icon size={22} /></div>
                  {badge && (
                    <span style={{ fontSize: 10.5, fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: TONE[tone].bg, color: TONE[tone].fg, whiteSpace: 'nowrap' }}>
                      {badge}
                    </span>
                  )}
                </div>
                <div className={styles.statValue}>{value}</div>
                <div className={styles.statLabel}>{label}</div>
              </div>
            ))}
          </div>

          {/* Filters — wrapped in one card: status + search on top, a divider,
              then category + result count below (matches the reference). */}
          <div className={styles.card} style={{ padding: 'clamp(14px, 2vw, 20px)', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {STATUS_FILTERS.map((f) => {
                  const sel = statusF === f.id;
                  return (
                    <button type="button" key={f.id} aria-pressed={sel} onClick={() => setStatusF(f.id)}
                      style={{
                        padding: '6px 15px', borderRadius: 999, fontSize: 13, cursor: 'pointer',
                        fontWeight: sel ? 600 : 500,
                        border: `1px solid ${sel ? 'var(--tint-accent-bd)' : 'var(--border-color)'}`,
                        background: sel ? 'var(--tint-accent-bg)' : 'var(--bg-card)', color: sel ? 'var(--tint-accent-fg)' : 'var(--text-tertiary)',
                        transition: 'all .12s',
                      }}>
                      {t(f.labelKey)}
                    </button>
                  );
                })}
              </div>
              <OrderSearch value={search} onChange={setSearch} placeholder={t('searchPlaceholder')} />
            </div>

            <div style={{ borderTop: '1px solid var(--bg-secondary)', margin: '14px 0' }} />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#94a3b8', marginRight: 2 }}>
                  <Filter size={13} /> {t('catLabel')}
                </span>
                {CATEGORY_FILTERS.map((f) => {
                  const sel = catF === f.id;
                  return (
                    <button type="button" key={f.id} onClick={() => setCatF(f.id)}
                      style={{
                        padding: '5px 13px', borderRadius: 999, fontSize: 12.5, cursor: 'pointer',
                        fontWeight: sel ? 600 : 500,
                        border: `1px solid ${sel ? 'var(--tint-accent-bd)' : 'var(--border-color)'}`,
                        background: sel ? 'var(--tint-accent-bg)' : 'var(--bg-card)', color: sel ? 'var(--tint-accent-fg)' : 'var(--text-tertiary)',
                        transition: 'all .12s',
                      }}>
                      {t(f.labelKey)}
                    </button>
                  );
                })}
              </div>
              <span style={{ fontSize: 12.5, color: 'var(--text-tertiary)', flexShrink: 0 }}>
                {t('showing')} <strong>{filtered.length}</strong> {t('ordersWord')}
              </span>
            </div>
            <div className={reviewStyles.filters} role="group" aria-label={rt('filterLabel')} ref={fallbackRef} tabIndex={-1}>
              {['all', 'ready', 'reviewed'].map(value => <button type="button" key={value} aria-pressed={reviewF === value} onClick={() => {
                const url = new URL(window.location.href);
                if (value === 'all') url.searchParams.delete('review'); else url.searchParams.set('review', value);
                window.history.pushState(null, '', url.pathname + url.search);
              }}>{rt(value === 'reviewed' ? 'done' : value)}{value !== 'all' ? ` (${value === 'ready' && counts.unknown ? '?' : counts[value]})` : ''}</button>)}
            </div>
            {counts.unknown > 0 && <div role="status" className={reviewStyles.entry}><span>{rt('unknownReviews', { count: counts.unknown })}</span><button type="button" className={reviewStyles.button} onClick={retryOrders}>{rt('retry')}</button></div>}
            {reviewF !== 'all' && <p className={reviewStyles.filterHint}>{rt('filterHint')}</p>}
          </div>
        </>
      )}

      {filtered.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Package size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>
              {orders.length === 0 ? t('emptyTitle') : t('emptySearchTitle')}
            </div>
            <div className={styles.emptyDesc}>
              {orders.length === 0 ? t('emptyDesc') : (statusF !== 'all' || catF !== 'all' || reviewF !== 'all') ? t('noneInFilter') : t('emptySearchDesc')}
            </div>
            {orders.length === 0 && <Link href="/marketplace" className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><ShoppingBag size={14} /> {t('openMarket')}</Link>}
          </div>
        </div>
      ) : (
        <ResponsiveTable
          data={filtered}
          rowKey={(o) => o.id}
          columns={[
            {
              key: 'order', header: t('thOrder'), primary: true,
              render: (o) => {
                const cm = CAT_META[categoryOf(o)];
                const { Icon } = cm;
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <span style={{ width: 40, height: 40, borderRadius: 11, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: cm.bg, color: cm.fg }}>
                      <Icon size={19} />
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                      <OrderIdCell id={o.id} orderNumber={o.orderNumber} href={`/buyer/orders/${o.orderNumber || o.id}`} />
                      <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.package?.name || '-'}</span>
                      <span style={{ fontSize: 11.5, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {specText(o, t)}{o.seller?.storeName ? ` · ${o.seller.storeName}` : ''}
                      </span>
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'category', header: t('thCategory'),
              render: (o) => {
                const c = CAT_META[categoryOf(o)];
                const { Icon } = c;
                return (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: c.bg, color: c.fg }}>
                    <Icon size={12} /> {t(c.labelKey)}
                  </span>
                );
              },
            },
            { key: 'date', header: t('thDate'), render: (o) => <span style={{ fontSize: 12.5, color: 'var(--text-tertiary)' }}>{new Date(o.createdAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span> },
            { key: 'price', header: t('thTotal'), cellStyle: { fontWeight: 700, fontVariantNumeric: 'tabular-nums' }, render: (o) => formatPrice(Number(o.amount)) },
            {
              key: 'status', header: t('thStatus'), mobileHeader: true,
              // Stack the expiry reminder under the status badge, but ONLY for a
              // service that truly lapses: ACTIVE + has an end date + won't auto-renew
              // (manual RDP et al). Auto-renewing subs would be misled by "expires in N".
              render: (o) => (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 5 }}>
                  <span className={`${styles.statusBadge} ${getStatusClass(o.status)}`}>{sl(o.status)}</span>
                  {o.status === 'ACTIVE' && o.expiresAt && !o.autoRenew && <ExpiryReminder expiresAt={o.expiresAt} />}
                </div>
              ),
            },
            {
              key: 'action', header: t('thAction'), mobileFullWidth: true,
              render: (o) => (
                <div className={reviewStyles.listActions}>
                  <Link href={`/buyer/orders/${o.orderNumber || o.id}`} className="btn btn-secondary btn-sm">{t('actDetail')}</Link>
                  <ReviewEntry data={o.reviewEligibility} onRetry={retryOrders} onOpen={event => { triggerRef.current = event.currentTarget; setSelectedOrder(o); }} />
                </div>
              ),
            },
          ]}
        />
      )}
      {selectedOrder && <PurchaseReviewDialog key={selectedOrder.id} orderId={selectedOrder.id} order={selectedOrder} triggerRef={triggerRef} onClose={closeReview} onChange={updateReview} />}
    </>
  );
}
