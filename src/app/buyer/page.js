'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  Server, Package, Wallet, Cpu, Database, HardDrive, Globe, ChevronLeft, ChevronRight,
  Store, ArrowRight, Receipt, LifeBuoy, CheckCircle2, AlertTriangle, CalendarClock,
  ShoppingCart, RefreshCcw, FileText,
} from 'lucide-react';
import { api } from '../lib/api';
import useStatusLabel from '../lib/useStatusLabel';
import { useAuth } from '../components/AuthProvider';
import { ListSkeleton } from '../components/Skeleton';
import styles from '../components/dashboard.module.css';
import h from '../components/buyerHome.module.css';
import reviewStyles from '../components/purchaseReview.module.css';
import BuyerOrderMenu from '../components/BuyerOrderMenu';
import { buildBuyerSummary } from '../lib/buyerDashboard.mjs';
import { publicVmAddress } from '../lib/vmAddress.mjs';

const TZ = 'Asia/Jakarta';

function formatPrice(price) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(price);
}

function formatRAM(mb) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

function getStatusClass(status) {
  const map = {
    PENDING_PAYMENT: styles.statusPendingPayment,
    PAID: styles.statusPaid,
    SELLER_REVIEW: styles.statusSellerReview,
    PROVISIONING: styles.statusProvisioning,
    ACTIVE: styles.statusActive,
    SUSPENDED: styles.statusSuspended,
    CANCELLED: styles.statusCancelled,
    EXPIRED: styles.statusExpired,
    RUNNING: styles.statusRunning,
    STOPPED: styles.statusStopped,
    CREATING: styles.statusCreating,
    ERROR: styles.statusError,
  };
  return map[status] || '';
}

// Match Lovable's per-kind icon/colour for the Recent Orders rows.
function packageKind(pkg) {
  const kind = String(pkg?.kind || '').toUpperCase();
  const name = String(pkg?.name || '').toLowerCase();
  if (kind === 'BARE_METAL' || kind === 'BAREMETAL' || name.includes('bare metal')) return 'bare';
  if (kind === 'PROXY' || name.includes('proxy')) return 'proxy';
  return 'vps';
}

const DUE_ICON = { invoice: FileText, order: ShoppingCart, pastDue: AlertTriangle };
const DUE_KIND = { invoice: 'kindInvoice', order: 'kindOrder', pastDue: 'kindPastDue' };

export default function BuyerDashboard() {
  const { user } = useAuth();
  const t = useTranslations('buyerDash');
  const rt = useTranslations('purchaseReview');
  const locale = useLocale();
  const [reviewSummary, setReviewSummary] = useState(null);
  const [reviewError, setReviewError] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [ordersAvailable, setOrdersAvailable] = useState(false);
  async function retryReviews() {
    setReviewLoading(true);
    try { const data = await api.get('/api/buyer/orders'); if (!Array.isArray(data.orders)) throw new Error('ORDERS_MISSING'); setOrders(data.orders); setOrdersAvailable(true); setReviewSummary(data.reviewSummary || null); setReviewError(!data.reviewSummary); }
    catch { setReviewError(true); }
    finally { setReviewLoading(false); }
  }
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const [orders, setOrders] = useState([]);
  const [vpsData, setVpsData] = useState({ instances: [] });
  const [vpsPage, setVpsPage] = useState(0);
  const [wallet, setWallet] = useState({ balance: 0, recentRefunds: [] });
  // null = that request failed; the summary then never claims "all paid".
  const [invoices, setInvoices] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [ordersData, vpsRes, walletData, invoiceData, subData] = await Promise.all([
          api.get('/api/buyer/orders'),
          api.get('/api/buyer/vps'),
          api.get('/api/buyer/wallet').catch(() => ({ balance: 0, recentRefunds: [] })),
          api.get('/api/buyer/renewal-invoices/open').catch(() => null),
          api.get('/api/buyer/subscriptions').catch(() => null),
        ]);
        setOrders(ordersData.orders || []);
        setOrdersAvailable(Array.isArray(ordersData.orders));
        setReviewSummary(ordersData.reviewSummary || null);
        setReviewError(!ordersData.reviewSummary);
        setVpsData(vpsRes || { instances: [] });
        setWallet({
          balance: Number(walletData.balance || 0),
          recentRefunds: walletData.recentRefunds || [],
        });
        setInvoices(Array.isArray(invoiceData?.invoices) ? invoiceData.invoices : null);
        setSubscriptions(Array.isArray(subData?.subscriptions) ? subData.subscriptions : null);
      } catch {
        setReviewError(true);
        setInvoices(null);
        setSubscriptions(null);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return <ListSkeleton rows={4} cols={4} />;
  }

  const vpsInstances = vpsData.instances || [];
  const summary = buildBuyerSummary({ orders, vpsData, invoices, subscriptions });
  const { services, status } = summary;
  const firstName = (user?.name || '').split(' ')[0] || (user?.email || '').split('@')[0] || 'there';
  const today = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(new Date());
  const shortDate = (v) => new Date(v).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
  const statusText = {
    due: () => t('home.statusDue', { count: status.count, amount: formatPrice(status.amount) }),
    down: () => t('home.statusDown', { count: status.count }),
    renewing: () => t('home.statusRenewing', { count: status.count }),
    unknown: () => t('home.statusUnknown'),
    clear: () => t('home.statusClear'),
  }[status.key]();
  const StatusIcon = status.key === 'clear' ? CheckCircle2 : status.key === 'renewing' ? CalendarClock : AlertTriangle;
  const dueRows = summary.due.slice(0, 5);
  const renewalRows = summary.renewals.slice(0, Math.max(0, 6 - dueRows.length));
  const sideFailed = invoices === null || subscriptions === null;
  const other = Math.max(0, services.total - services.running - services.notRunning);
  const pct = (n) => (services.total ? `${(n * 100) / services.total}%` : '0%');

  return (
    <div className={h.page}>
      <section className={h.hero} data-dash-hero aria-labelledby="dash-greeting">
        <div>
          <p className={h.date}>{today}</p>
          <h1 id="dash-greeting" className={h.title}>{t('home.greeting', { name: firstName })}</h1>
          <p className={h.status} data-dash-status data-key={status.key}>
            <StatusIcon size={18} strokeWidth={2} aria-hidden="true" />
            <span>{statusText}</span>
          </p>
          <div className={h.actions}>
            <Link href="/marketplace" className="btn btn-primary btn-sm"><Store size={15} aria-hidden="true" /> {t('browseVps')}</Link>
            <Link href="/buyer/wallet" className="btn btn-secondary btn-sm"><Wallet size={15} aria-hidden="true" /> {t('walletTopUp')}</Link>
            <Link href="/buyer/support" className="btn btn-secondary btn-sm"><LifeBuoy size={15} aria-hidden="true" /> {t('home.openTicket')}</Link>
          </div>
        </div>
        <div className={h.tiles}>
          <Link href="/buyer/wallet" className={h.tile} data-dash-wallet>
            <span className={h.tileLabel}><Wallet size={14} aria-hidden="true" /> {t('walletBalance')}</span>
            <span className={h.tileValue}>{formatPrice(wallet.balance)}</span>
            <span className={h.tileFoot}>{t('walletTopUp')} <ArrowRight size={13} aria-hidden="true" /></span>
          </Link>
          <Link href={summary.due[0]?.href || '/buyer/invoices'} className={h.tile} data-dash-due>
            <span className={h.tileLabel}><Receipt size={14} aria-hidden="true" /> {t('home.amountDue')}</span>
            <span className={h.tileValue}>{formatPrice(summary.amountDue)}</span>
            {summary.amountDue > 0
              ? <span className={h.tileFoot}>{t('home.payNow')} <ArrowRight size={13} aria-hidden="true" /></span>
              : <span className={`${h.tileFoot} ${h.tileFootMuted}`}>{t('home.nothingToPay')}</span>}
          </Link>
        </div>
      </section>

      <BuyerOrderMenu orders={ordersAvailable ? orders : null} onRetry={retryReviews} retrying={reviewLoading} />

      <div className={h.grid}>
        <section className={h.card} aria-labelledby="dash-services">
          <div className={h.cardHead}>
            <h2 id="dash-services" className={h.cardTitle}>{t('home.servicesTitle')}</h2>
            <Link href="/buyer/vps" className={h.cardLink}>{t('viewAll')} <ArrowRight size={13} aria-hidden="true" /></Link>
          </div>
          <div className={h.bigRow}>
            <span className={h.big}>{services.running}</span>
            <span className={h.bigHint}>{t('home.runningOf', { total: services.total })}</span>
          </div>
          <div className={h.meter} aria-hidden="true">
            <span className={h.segRun} style={{ width: pct(services.running) }} />
            <span className={h.segDown} style={{ width: pct(services.notRunning) }} />
            <span className={h.segOther} style={{ width: pct(other) }} />
          </div>
          <ul className={h.legend}>
            <li><span className={`${h.dot} ${h.segRun}`} />{t('home.running')}<b>{services.running}</b></li>
            <li><span className={`${h.dot} ${h.segDown}`} />{t('home.notRunning')}<b>{services.notRunning}</b></li>
            <li><span className={`${h.dot} ${h.segOther}`} />{t('home.other')}<b>{other}</b></li>
          </ul>
        </section>

        <section className={h.card} aria-labelledby="dash-upcoming">
          <div className={h.cardHead}>
            <h2 id="dash-upcoming" className={h.cardTitle}>{t('home.upcomingTitle')}</h2>
            <Link href="/buyer/invoices" className={h.cardLink}>{t('viewAll')} <ArrowRight size={13} aria-hidden="true" /></Link>
          </div>
          {sideFailed && <p className={h.error} role="alert" data-due-error>{t('home.upcomingError')}</p>}
          {dueRows.length + renewalRows.length === 0 ? (
            !sideFailed && (
              <div className={h.empty} data-due-empty>
                <CheckCircle2 size={28} strokeWidth={1.75} aria-hidden="true" />
                <span className={h.emptyTitle}>{t('home.upcomingEmpty')}</span>
                <span className={h.emptyDesc}>{t('home.upcomingEmptyDesc')}</span>
              </div>
            )
          ) : (
            <ul className={h.dueList}>
              {dueRows.map((d) => {
                const Icon = DUE_ICON[d.kind];
                return (
                  <li key={`${d.kind}-${d.id}`} className={h.dueRow} data-due-row={d.kind}>
                    <span className={`${h.dueIcon} ${h.dueIconWarn}`}><Icon size={16} aria-hidden="true" /></span>
                    <span className={h.dueMain}>
                      <span className={h.dueName}>{d.label}</span>
                      <span className={h.dueMeta}>{t(`home.${DUE_KIND[d.kind]}`)}{d.ref ? ` · ${d.ref}` : ''} · {t('home.dueOn', { date: shortDate(d.dueAt) })}</span>
                    </span>
                    <span className={h.dueSide}>
                      <span className={h.dueAmount}>{formatPrice(d.amount)}</span>
                      <Link href={d.href} className={h.duePay}>{t('home.pay')}</Link>
                    </span>
                  </li>
                );
              })}
              {renewalRows.map((r) => (
                <li key={`renewal-${r.id}`} className={h.dueRow} data-due-row="renewal">
                  <span className={h.dueIcon}><RefreshCcw size={16} aria-hidden="true" /></span>
                  <span className={h.dueMain}>
                    <Link href={r.href} className={h.dueName}>{r.label}</Link>
                    <span className={h.dueMeta}>{t(r.autoRenew ? 'home.renewsOn' : 'home.endsOn', { date: shortDate(r.at) })}</span>
                  </span>
                  <span className={h.dueSide}>
                    <span className={h.dueAmount}>{formatPrice(r.amount)}</span>
                    <span className={h.dueTag}>{t(r.autoRenew ? 'home.autoRenew' : 'home.noAutoRenew')}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>{t('myVps')}</h2>
          <Link href="/buyer/vps" className="btn btn-secondary btn-sm">{t('viewAll')}</Link>
        </div>

        {vpsInstances.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Server size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('emptyVpsTitle')}</div>
            <div className={styles.emptyDesc}>{t('emptyVpsDesc')}</div>
            <Link href="/marketplace" className="btn btn-primary btn-sm">{t('browseMarket')}</Link>
          </div>
        ) : (
          <>
          <div className={styles.vpsGrid}>
            {vpsInstances.slice(vpsPage * 10, vpsPage * 10 + 10).map((vps) => (
              <Link key={vps.id} href={`/buyer/vps/${vps.order?.orderNumber || vps.id}`} className={h.vpsLink} data-vps-card>
                <article className={styles.vpsCard}>
                  <div className={styles.vpsHeader}>
                    <span className={styles.vpsName}>{vps.hostname || vps.order?.package?.name || 'VPS'}</span>
                    <span className={`${styles.statusBadge} ${getStatusClass(vps.status)}`}>
                      {sl(vps.status)}
                    </span>
                  </div>
                  <div className={styles.vpsSpecs}>
                    {/* Effective spec = provisioned base (specs, else package) + purchased add-ons. */}
                    <div className={styles.vpsSpec}><Cpu size={12} color="#9ca3af" />{(((vps.specs?.vcpu ?? vps.order?.package?.vcpu) || 0) + (vps.addonVcpu || 0)) || '-'} vCPU</div>
                    <div className={styles.vpsSpec}><Database size={12} color="#9ca3af" />{(() => { const r = ((vps.specs?.ramMb ?? vps.order?.package?.ramMb) || 0) + (vps.addonRamMb || 0); return r ? formatRAM(r) : '-'; })()}</div>
                    <div className={styles.vpsSpec}><HardDrive size={12} color="#9ca3af" />{(((vps.specs?.diskGb ?? vps.order?.package?.diskGb) || 0) + (vps.addonDiskGb || 0)) || '-'} GB</div>
                    {/* NAT VPS: the router endpoint, never the unreachable private IP. */}
                    <div className={`${styles.vpsSpec} ${h.vpsAddrRow}`}><Globe size={12} color="#9ca3af" /><span className={h.vpsAddress}>{publicVmAddress(vps) || t('ipPending')}</span></div>
                  </div>
                  <span className={h.vpsManage}>{t('home.manage')} <ArrowRight size={13} aria-hidden="true" /></span>
                </article>
              </Link>
            ))}
          </div>
          {vpsInstances.length > 10 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 14 }}>
              <button type="button" onClick={() => setVpsPage((p) => Math.max(0, p - 1))} disabled={vpsPage === 0}
                className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, opacity: vpsPage === 0 ? 0.5 : 1 }}>
                <ChevronLeft size={14} /> {t('prev')}
              </button>
              <span style={{ fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 600 }}>{vpsPage + 1} / {Math.ceil(vpsInstances.length / 10)}</span>
              <button type="button" onClick={() => setVpsPage((p) => Math.min(Math.ceil(vpsInstances.length / 10) - 1, p + 1))} disabled={vpsPage >= Math.ceil(vpsInstances.length / 10) - 1}
                className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, opacity: vpsPage >= Math.ceil(vpsInstances.length / 10) - 1 ? 0.5 : 1 }}>
                {t('next')} <ChevronRight size={14} />
              </button>
            </div>
          )}
          </>
        )}
      </div>

      {reviewError ? <aside className={reviewStyles.reminder} aria-label={rt('section')}><p role="alert">{rt('summaryError')}</p><button type="button" className={reviewStyles.button} onClick={retryReviews} disabled={reviewLoading}>{rt(reviewLoading ? 'loading' : 'retry')}</button></aside> : reviewSummary?.ready > 0 && <aside className={reviewStyles.reminder} aria-label={rt('section')}><div><strong>{rt('nudge', { count: reviewSummary.ready })}</strong><p>{rt('nudgeHint')}</p></div><Link href="/buyer/orders?review=ready" className={reviewStyles.button}>{rt('openReady')}</Link></aside>}

      {/* Recent Orders — Lovable-style list. */}
      <section className={`${styles.card} ${styles.dashRecent}`}>
        <div className={styles.dashRecentHead}>
          <div>
            <h2 className={styles.dashRecentTitle}>{t('recentOrders')}</h2>
            <p className={styles.dashRecentSubtitle}>{t('recentOrdersSub')}</p>
          </div>
          <Link href="/buyer/orders" className={styles.dashRecentAll}>
            {t('viewAll')} <ArrowRight size={14} />
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className={styles.emptyState} style={{ padding: '2.5rem 1rem' }}>
            <div className={styles.emptyIcon}><Package size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('emptyOrdersTitle')}</div>
            <div className={styles.emptyDesc}>{t('emptyOrdersDesc')}</div>
          </div>
        ) : (
          <ul className={styles.dashRecentList}>
            {orders.slice(0, 5).map((order) => {
              const kind = packageKind(order.package);
              const Icon = kind === 'bare' ? HardDrive : kind === 'proxy' ? Globe : Server;
              const kindClass = kind === 'bare' ? 'kindBare' : kind === 'proxy' ? 'kindProxy' : 'kindVps';
              return (
                <li key={order.id} className={styles.dashRecentRow}>
                  <div className={`${styles.dashRecentIcon} ${styles[kindClass]}`}>
                    <Icon size={16} strokeWidth={2} />
                  </div>
                  <div className={styles.dashRecentBody}>
                    <div className={styles.dashRecentTopLine}>
                      <span className={styles.dashRecentName}>{order.package?.name || '-'}</span>
                      <span className={styles.dashRecentPrice}>{formatPrice(Number(order.amount))}</span>
                    </div>
                    <div className={styles.dashRecentSeller}>{order.seller?.storeName || '-'}</div>
                    <div className={styles.dashRecentFootLine}>
                      <span className={`${styles.statusBadge} ${getStatusClass(order.status)}`}>
                        {sl(order.status)}
                      </span>
                      <span className={styles.dashRecentDate}>{shortDate(order.createdAt)}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
