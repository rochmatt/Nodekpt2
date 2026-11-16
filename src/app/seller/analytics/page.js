'use client';

import { useEffect, useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
  Wallet, TrendingUp, ShoppingCart, Target,
  Users, Repeat, Star, AlertTriangle, Package, MapPin, CreditCard, Ticket,
  ArrowUpRight, ArrowDownRight, PieChart, RefreshCw, Layers,
  PiggyBank, Undo2, Coins,
} from 'lucide-react';
import { api } from '../../lib/api';
import { LineChart, BarList, DonutChart } from '../../components/Charts';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';
import SellerMoneyNav from '../../components/SellerMoneyNav';
import m from '../../components/sellerMoney.module.css';

const RANGES = [
  { key: '7d', labelKey: 'range7d' },
  { key: '30d', labelKey: 'range30d' },
  { key: '90d', labelKey: 'range90d' },
  { key: 'month', labelKey: 'rangeMonth' },
  { key: 'all', labelKey: 'rangeAll' },
];

const STATUS_LABEL = {
  PENDING_PAYMENT: 'statusPendingPayment',
  PAID: 'statusPaid',
  SELLER_REVIEW: 'statusSellerReview',
  PROVISIONING: 'statusProvisioning',
  ACTIVE: 'statusActive',
  SUSPENDED: 'statusSuspended',
  DISPUTE: 'statusDispute',
  CANCELLED: 'statusCancelled',
  EXPIRED: 'statusExpired',
};

function formatIDR(n) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n || 0);
}
function formatIDRCompact(n) {
  if (!Number.isFinite(n)) n = 0;
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return 'Rp ' + (n / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (abs >= 1_000_000) return 'Rp ' + (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'jt';
  if (abs >= 1_000) return 'Rp ' + (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'rb';
  return 'Rp ' + Math.round(n);
}
function formatPct(v, digits = 1) {
  return `${(v * 100).toFixed(digits)}%`;
}
// Fractional change cur vs prev, or null when there's no comparable baseline.
function pctChange(cur, prev) {
  if (prev == null || prev === 0) return null;
  return (cur - prev) / Math.abs(prev);
}

const cardStyle = { background: 'var(--bg-card, #fff)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg, 10px)', padding: '1.5rem', boxShadow: 'var(--shadow-xs)' };

function Kpi({ icon: Icon, label, value, sub, delta, wide = false }) {
  return (
    <div className={m.metric}>
      <div className={styles.statIcon}><Icon size={20} /></div>
      <div className={m.value}>{value}</div>
      <div className={m.label}>{label}</div>
      {delta != null && <DeltaBadge value={delta} />}
      {sub && <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// Period-over-period change badge (up = green, down = red, flat = muted).
function DeltaBadge({ value }) {
  const t = useTranslations('sellerAnalytics');
  const up = value >= 0;
  const color = value === 0 ? 'var(--text-tertiary)' : up ? '#16a34a' : '#dc2626';
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11.5, fontWeight: 600, color, marginTop: 4 }}>
      <Arrow size={13} />{Math.abs(value * 100).toFixed(1)}%
      <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>{t('vsPrev')}</span>
    </div>
  );
}

function rangeButtonStyle(active) {
  return {
    padding: '6px 14px',
    borderRadius: 7,
    border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-color)'}`,
    background: active ? 'var(--accent-primary)' : 'var(--bg-card, #fff)',
    color: active ? '#fff' : 'var(--text-primary)',
    fontSize: 13, fontWeight: 500, cursor: 'pointer',
    transition: 'all 0.15s',
  };
}

export default function SellerAnalyticsPage() {
  const t = useTranslations('sellerAnalytics');
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setBusy(true); setData(null); setError(false);
      return api.get(`/api/seller/analytics?range=${range}`)
      .then((res) => { if (!cancelled) { setData(res); setError(false); } })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setBusy(false); });
    });
    return () => { cancelled = true; };
  }, [range, refresh]);

  const loading = busy || (!data && !error);

  const revenueSeries = useMemo(() => {
    if (!data?.revenueTrend) return [];
    return data.revenueTrend.map((d) => ({ date: d.date, value: d.revenue }));
  }, [data]);

  const statusSeries = useMemo(() => {
    if (!data?.statusMix) return [];
    return data.statusMix.map((s) => ({ label: STATUS_LABEL[s.status] ? t(STATUS_LABEL[s.status]) : s.status, value: s.count }));
  }, [data, t]);

  const gatewaySeries = useMemo(() => {
    if (!data?.paymentGatewayMix) return [];
    return data.paymentGatewayMix.map((g) => ({ label: g.gateway, value: g.amount }));
  }, [data]);

  const productTypeSeries = useMemo(() => {
    if (!data?.revenueByType) return [];
    return data.revenueByType.map((r) => ({ label: t(`type_${r.type}`), value: r.revenue }));
  }, [data, t]);

  const ratingDist = useMemo(() => {
    if (!data?.quality?.ratingDistribution) return [];
    const total = data.quality.ratingDistribution.reduce((s, r) => s + r.count, 0);
    return data.quality.ratingDistribution.slice().reverse().map((r) => ({
      label: t('stars', { n: r.rating }),
      value: r.count,
      sub: total ? `${Math.round((r.count / total) * 100)}%` : '0%',
    }));
  }, [data, t]);

  const netSeries = useMemo(() => {
    if (!data?.revenueTrend) return [];
    return data.revenueTrend.map((d) => ({ date: d.date, value: d.net }));
  }, [data]);

  const trendSummary = useMemo(() => {
    const rows = data?.revenueTrend || [];
    if (!rows.length) return null;
    const total = rows.reduce((s, d) => s + d.revenue, 0);
    const netTotal = rows.reduce((s, d) => s + d.net, 0);
    const best = rows.reduce((m, d) => (d.revenue > m.revenue ? d : m), rows[0]);
    return { total, netTotal, avg: total / rows.length, best };
  }, [data]);

  return (
    <>
      <SellerMoneyNav />
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      {/* Range filter */}
      <div className={m.toolbar} style={{ marginBottom: 20 }}>
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={range === r.key} onClick={() => setRange(r.key)}
            style={rangeButtonStyle(range === r.key)}
          >
            {t(r.labelKey)}
          </button>
        ))}
        <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setRefresh(v=>v+1)}><RefreshCw size={14} /> {t('refresh')}</button>
        <button className="btn btn-secondary btn-sm" disabled={!data || busy} onClick={() => {
          const csv = ['Date,Revenue,Seller earnings after refunds', ...data.revenueTrend.map(r=>[r.date,r.revenue,r.net].join(','))].join('\n');
          const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); const a=document.createElement('a');a.href=url;a.download=`seller-analytics-${range}.csv`;a.click();URL.revokeObjectURL(url);
        }}>{t('exportCsv')}</button>
        {data && <time dateTime={data.generatedAt}>{new Date(data.generatedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</time>}
      </div>

      {loading && (
        <PageSkeleton />
      )}

      {!loading && !data && (
        <div style={{ ...cardStyle, textAlign: 'center', color: 'var(--text-tertiary)' }}>
          {t('loadError')} <button className="btn btn-secondary btn-sm" onClick={()=>setRefresh(v=>v+1)}>{t('refresh')}</button>
        </div>
      )}

      {!loading && data && (
        <>
          <section className={m.hero} style={{ marginBottom: 20 }} aria-label={t('netHero')}>
            <div><p className={m.eyebrow}>{t('netHero')}</p><div className={m.amount}>{formatIDR(data.kpi.netAfterRefunds)}</div>
              <p className={m.note}>{t('ledgerBasis')}</p>
              {data.previous && pctChange(data.kpi.netAfterRefunds,data.previous.netAfterRefunds) !== null && <DeltaBadge value={pctChange(data.kpi.netAfterRefunds,data.previous.netAfterRefunds)} />}
            </div>
            <dl className={m.receipt}>
              <dt>{t('kpiRevenue')}</dt><dd>{formatIDR(data.kpi.revenue)}</dd>
              <dt>{t('platformFeeOnly')}</dt><dd>− {formatIDR(data.kpi.platformFees)}</dd>
              <dt>{t('taxDeductions')}</dt><dd>− {formatIDR(data.kpi.taxes)}</dd>
              <dt>{t('sellerRefund')}</dt><dd>− {formatIDR(data.kpi.refundClawback)}</dd>
              <dt>{t('affiliateFees')}</dt><dd>− {formatIDR(data.kpi.affiliateFees)}</dd>
            </dl>
          </section>
          {/* KPI strip — revenue/orders/AOV carry a period-over-period delta */}
          <div className={m.metrics}>
            {/* Revenue spans the row on phones/tablets: the other 8 tiles then pair up evenly. */}
            <Kpi wide icon={Wallet} label={t('kpiRevenue')} value={formatIDR(data.kpi.revenue)} sub={t('kpiNet', { value: formatIDRCompact(data.kpi.netEarnings) })} delta={data.previous ? pctChange(data.kpi.revenue, data.previous.revenue) : null} />
            <Kpi icon={Undo2} label={t('kpiRefunds')} value={formatIDR(data.kpi.refunds)} sub={data.kpi.refunds > 0 ? t('kpiNetAfterRefunds', { value: formatIDRCompact(data.kpi.netAfterRefunds) }) : t('kpiNoRefunds')} />
            <Kpi icon={ShoppingCart} label={t('kpiPaidOrders')} value={data.kpi.orders} sub={t('paidBasis')} delta={data.previous ? pctChange(data.kpi.orders, data.previous.orders) : null} />
            <Kpi icon={TrendingUp} label={t('kpiAov')} value={formatIDRCompact(data.kpi.aov)} delta={data.previous ? pctChange(data.kpi.aov, data.previous.aov) : null} />
            <Kpi icon={Target} label={t('kpiConversion')} value={formatPct(data.kpi.conversionRate)} sub={t('cohortBasis', { paid: data.kpi.cohortPaidOrders, total: data.kpi.totalOrders })} />
            <Kpi icon={Users} label={t('kpiUniqueBuyers')} value={data.kpi.uniqueBuyers} />
            <Kpi icon={Coins} label={t('kpiRevPerBuyer')} value={formatIDRCompact(data.kpi.revenuePerBuyer)} />
            <Kpi icon={Repeat} label={t('kpiAutoRenew')} value={formatPct(data.kpi.autoRenewRate)} sub={t('autoRenewScope')} />
          </div>
          {data.previous && (
            <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', margin: '-0.5rem 0 1.25rem' }}>
              {t('deltaFootnote')}
            </div>
          )}

          {/* Revenue analysis: where the money goes + new vs recurring */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}><PieChart size={16} style={{ verticalAlign: -3, marginRight: 6 }} />{t('revenueBreakdown')}</h2>
              </div>
              <RevenueBreakdown
                gross={data.kpi.revenue}
                fee={data.kpi.platformFees + data.kpi.taxes + data.kpi.affiliateFees}
                net={data.kpi.netEarnings}
                discount={data.kpi.discounts}
                refunds={data.kpi.refundClawback}
                netAfterRefunds={data.kpi.netAfterRefunds}
                t={t}
              />
            </div>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}><RefreshCw size={16} style={{ verticalAlign: -3, marginRight: 6 }} />{t('revNewVsRecurring')}</h2>
              </div>
              <NewVsRecurring split={data.revenueSplit} t={t} />
            </div>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}><Layers size={16} style={{ verticalAlign: -3, marginRight: 6 }} />{t('revByType')}</h2>
              </div>
              {productTypeSeries.length === 0 ? (
                <div style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>{t('noRevenueYet')}</div>
              ) : (
                <DonutChart data={productTypeSeries} formatValue={formatIDRCompact} />
              )}
            </div>
          </div>

          {/* Revenue trend — gross + net lines, with a summary strip */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('revenueTrend')}</h2>
              <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('perDay', { range: range === 'all' ? t('sinceFirst') : t(RANGES.find((r) => r.key === range)?.labelKey || 'rangeAll') })}</span>
            </div>
            <LineChart
              data={revenueSeries}
              secondary={netSeries}
              primaryLabel={t('legendGross')}
              secondaryLabel={t('legendNet')}
              formatY={formatIDRCompact}
              label={t('revenuePerDay')}
            />
            {trendSummary && (
              <div className={styles.statStripGrid} style={{ marginTop: '1rem' }}>
                <div className={styles.statStripItem}><div><div style={{ fontSize: 20, fontWeight: 600, color: 'var(--text-primary)' }}>{formatIDRCompact(trendSummary.avg)}</div><div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('trendAvgDay')}</div></div></div>
                <div className={styles.statStripItem}><div><div style={{ fontSize: 20, fontWeight: 600, color: 'var(--text-primary)' }}>{formatIDRCompact(trendSummary.best.revenue)}</div><div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('trendBestDay', { date: trendSummary.best.date })}</div></div></div>
                <div className={styles.statStripItem}><div><div style={{ fontSize: 20, fontWeight: 600, color: 'var(--text-primary)' }}>{formatIDRCompact(trendSummary.total)}</div><div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('trendTotal')}</div></div></div>
                <div className={styles.statStripItem}><div><div style={{ fontSize: 20, fontWeight: 600, color: 'var(--accent-secondary)' }}>{formatIDRCompact(trendSummary.netTotal)}</div><div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('trendNetTotal')}</div></div></div>
              </div>
            )}
          </div>

          {/* Two-column: Status mix + Quality */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t('statusDist')}</h2>
              </div>
              <DonutChart data={statusSeries} />
            </div>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t('storeQuality')}</h2>
              </div>
              <div style={{ display: 'flex', gap: '1.25rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                <QualityStat icon={Star} label={t('qRating')} value={data.quality.avgRating ? data.quality.avgRating.toFixed(2) : '—'} sub={t('qReviews', { count: data.quality.reviewCount })} />
                <QualityStat icon={Star} label={t('qRatingRange')} value={data.quality.inRangeAvgRating ? data.quality.inRangeAvgRating.toFixed(2) : '—'} sub={t('qReviews', { count: data.quality.inRangeReviewCount })} />
                <QualityStat icon={AlertTriangle} label={t('qDispute')} value={data.quality.disputeCount} sub={t('disputeCohort', { rate: formatPct(data.quality.disputeRate) })} />
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 8 }}>{t('ratingDistLabel')}</div>
              <BarList data={ratingDist} formatValue={(v) => v} accent="var(--accent-warning)" />
            </div>
          </div>

          {/* Top packages + Top nodes */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}><Package size={16} style={{ verticalAlign: -3, marginRight: 6 }} />{t('topPackages')}</h2>
              </div>
              {data.topPackages.length === 0 ? (
                <div style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>{t('noPackagesSold')}</div>
              ) : (
                <BarList
                  data={data.topPackages.map((p) => ({ label: p.name, value: p.revenue, sub: t('ordersCount', { count: p.orders }) }))}
                  formatValue={formatIDRCompact}
                />
              )}
            </div>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}><MapPin size={16} style={{ verticalAlign: -3, marginRight: 6 }} />{t('topNodes')}</h2>
              </div>
              {data.topNodes.length === 0 ? (
                <div style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>{t('noVpsProvisioned')}</div>
              ) : (
                <BarList
                  data={data.topNodes.map((n) => ({ label: `${n.name} · ${n.location}`, value: n.revenue, sub: t('vpsCount', { count: n.orders }) }))}
                  formatValue={formatIDRCompact}
                  accent="var(--accent-secondary)"
                />
              )}
            </div>
          </div>

          {/* Payment gateway + Coupon performance */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}><CreditCard size={16} style={{ verticalAlign: -3, marginRight: 6 }} />{t('paymentMethod')}</h2>
              </div>
              <DonutChart data={gatewaySeries} formatValue={formatIDRCompact} />
            </div>
            <div style={cardStyle}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}><Ticket size={16} style={{ verticalAlign: -3, marginRight: 6 }} />{t('couponPerf')}</h2>
              </div>
              <ResponsiveTable
                columns={[
                  { key: 'code', header: t('colCode'), primary: true, render: (r) => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{r.code}</span> },
                  { key: 'redemptions', header: t('colRedemptions'), align: 'right', render: (r) => r.redemptions },
                  { key: 'discount', header: t('colDiscount'), align: 'right', render: (r) => formatIDR(r.discount) },
                  { key: 'revenue', header: t('colRevenue'), align: 'right', render: (r) => formatIDR(r.revenue) },
                ]}
                data={data.couponPerformance}
                rowKey={(r) => r.code}
                empty={t('noCoupons')}
              />
            </div>
          </div>

          {/* Retention strip */}
          <div style={cardStyle}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>{t('retention')}</h2>
            </div>
            <div className={styles.statStripGrid}>
              <div className={styles.statStripItem}>
                <div><div style={{ fontSize: 22, fontWeight: 600, color: 'var(--text-primary)' }}>{data.retention.newBuyers}</div><div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('retNew')}</div></div>
              </div>
              <div className={styles.statStripItem}>
                <div><div style={{ fontSize: 22, fontWeight: 600, color: 'var(--text-primary)' }}>{data.retention.repeatBuyers}</div><div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('retRepeat')}</div></div>
              </div>
              <div className={styles.statStripItem}>
                <div><div style={{ fontSize: 22, fontWeight: 600, color: 'var(--text-primary)' }}>{formatPct(data.retention.repeatRate)}</div><div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('retRepeatRate')}</div></div>
              </div>
              <div className={styles.statStripItem}>
                <div><div style={{ fontSize: 22, fontWeight: 600, color: 'var(--text-primary)' }}>{data.retention.autoRenewCount}</div><div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('retAutoRenew')}</div></div>
              </div>
            </div>
          </div>

          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'right', marginTop: '0.75rem' }}>
            {t('lastRefreshed', { time: new Date(data.generatedAt).toLocaleTimeString('id-ID') })}
          </div>
        </>
      )}
    </>
  );
}

function QualityStat({ icon: Icon, label, value, sub }) {
  return (
    <div style={{ flex: 1, minWidth: 100 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-tertiary)', fontSize: 12, marginBottom: 4 }}>
        <Icon size={14} />
        <span>{label}</span>
      </div>
      <div style={{ fontSize: 22, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

// Where the gross revenue goes: net (kept) + platform fee = gross; refunds
// deducted to the true take-home; discounts noted.
function RevenueBreakdown({ gross, fee, net, discount, refunds = 0, netAfterRefunds, t }) {
  const feePct = gross ? fee / gross : 0;
  const refundPct = gross ? refunds / gross : 0;
  const shownNet = refunds > 0 ? (netAfterRefunds ?? net - refunds) : net;
  const shownNetPct = gross ? shownNet / gross : 0;
  return (
    <div>
      <div style={{ display: 'flex', height: 12, borderRadius: 999, overflow: 'hidden', background: 'var(--border-color)', marginBottom: 14 }}>
        <div style={{ width: `${Math.max(0, Math.min(100, shownNetPct * 100))}%`, background: 'var(--accent-primary)' }} title={t('brNet')} />
        <div style={{ width: `${feePct * 100}%`, background: 'var(--text-tertiary)', opacity: 0.45 }} title={t('brFee')} />
        {refunds > 0 && <div style={{ width: `${refundPct * 100}%`, background: 'var(--accent-danger)', opacity: 0.55 }} title={t('brRefunds')} />}
      </div>
      <BreakdownRow label={t('brGross')} value={formatIDR(gross)} strong />
      <BreakdownRow label={t('brFee')} value={`− ${formatIDR(fee)}`} sub={formatPct(feePct)} muted />
      {refunds > 0 && <BreakdownRow label={t('brRefunds')} value={`− ${formatIDR(refunds)}`} sub={formatPct(refundPct)} muted />}
      <div style={{ borderTop: '1px solid var(--border-color)', margin: '8px 0' }} />
      <BreakdownRow label={refunds > 0 ? t('brNetAfterRefunds') : t('brNet')} value={formatIDR(shownNet)} sub={formatPct(shownNetPct)} strong accent />
      {discount > 0 && (
        <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 12 }}>
          {t('brDiscountNote', { value: formatIDR(discount) })}
        </div>
      )}
    </div>
  );
}

function BreakdownRow({ label, value, sub, strong, muted, accent }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '5px 0' }}>
      <span style={{ fontSize: 13, color: muted ? 'var(--text-tertiary)' : 'var(--text-secondary)' }}>{label}</span>
      <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8 }}>
        {sub && <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{sub}</span>}
        <span style={{ fontSize: strong ? 15 : 13, fontWeight: strong ? 700 : 500, color: accent ? 'var(--accent-primary)' : 'var(--text-primary)' }}>{value}</span>
      </span>
    </div>
  );
}

// Split of in-range revenue between first-time orders and later renewals.
function NewVsRecurring({ split, t }) {
  const nw = split?.newRevenue || 0;
  const rc = split?.recurringRevenue || 0;
  const total = nw + rc;
  const nwPct = total ? nw / total : 0;
  const rcPct = total ? rc / total : 0;
  return (
    <div>
      <div style={{ display: 'flex', height: 12, borderRadius: 999, overflow: 'hidden', background: 'var(--border-color)', marginBottom: 14 }}>
        <div style={{ width: `${nwPct * 100}%`, background: 'var(--accent-primary)' }} />
        <div style={{ width: `${rcPct * 100}%`, background: 'var(--accent-secondary)' }} />
      </div>
      <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
        <SplitStat swatch="var(--accent-primary)" label={t('revNew')} value={formatIDRCompact(nw)} sub={t('ordersCount', { count: split?.newOrders || 0 })} />
        <SplitStat swatch="var(--accent-secondary)" label={t('revRecurring')} value={formatIDRCompact(rc)} sub={t('ordersCount', { count: split?.recurringOrders || 0 })} />
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 12 }}>
        {t('recurringShare', { pct: formatPct(rcPct, 0) })}
      </div>
    </div>
  );
}

function SplitStat({ swatch, label, value, sub }) {
  return (
    <div style={{ flex: 1, minWidth: 120 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 4 }}>
        <span style={{ width: 9, height: 9, borderRadius: 2, background: swatch, display: 'inline-block' }} />{label}
      </div>
      <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}
