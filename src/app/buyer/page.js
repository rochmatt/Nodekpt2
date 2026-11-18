'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Server, Package, Clock, Wallet, Cpu, Database, HardDrive, Globe,
  ChevronLeft, ChevronRight, Store, ArrowUpRight, ArrowRight,
  Receipt, TrendingUp,
} from 'lucide-react';
import { previewData } from '@/preview/api.mjs';
import { api } from '../lib/api';
import useStatusLabel from '../lib/useStatusLabel';
import { useAuth } from '../components/AuthProvider';
import { ListSkeleton } from '../components/Skeleton';
import styles from '../components/dashboard.module.css';
import reviewStyles from '../components/purchaseReview.module.css';
import BuyerOrderMenu from '../components/BuyerOrderMenu';
import PageHeading from '../components/refresh/PageHeading';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

function formatPrice(price) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
}
function formatRupiah(price) {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(price);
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

export default function BuyerDashboard() {
  const { user } = useAuth();
  const t = useTranslations('buyerDash');
  const rt = useTranslations('purchaseReview');
  const initialOrdersData = useMemo(() => previewData('/api/buyer/orders', { role: 'BUYER' }), []);
  const initialVpsData = useMemo(() => previewData('/api/buyer/vps', { role: 'BUYER' }), []);
  const initialWalletData = useMemo(() => previewData('/api/buyer/wallet', { role: 'BUYER' }), []);

  const [reviewSummary, setReviewSummary] = useState(() => initialOrdersData?.reviewSummary || null);
  const [reviewError, setReviewError] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [ordersAvailable, setOrdersAvailable] = useState(true);
  async function retryReviews() {
    setReviewLoading(true);
    try { const data = await api.get('/api/buyer/orders'); if (!Array.isArray(data.orders)) throw new Error('ORDERS_MISSING'); setOrders(data.orders); setOrdersAvailable(true); setReviewSummary(data.reviewSummary || null); setReviewError(!data.reviewSummary); }
    catch { setReviewError(true); }
    finally { setReviewLoading(false); }
  }
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const [orders, setOrders] = useState(() => initialOrdersData?.orders || []);
  const [vpsInstances, setVpsInstances] = useState(() => initialVpsData?.instances || []);
  const [vpsPage, setVpsPage] = useState(0);
  const [wallet, setWallet] = useState(() => ({
    balance: Number(initialWalletData?.balance || 250000),
    recentRefunds: initialWalletData?.recentRefunds || [],
  }));
  const [loading, setLoading] = useState(false);
  const [weekAgo] = useState(() => Date.now() - 7 * 24 * 60 * 60 * 1000);

  useEffect(() => {
    async function load() {
      try {
        const [ordersData, vpsData, walletData] = await Promise.all([
          api.get('/api/buyer/orders'),
          api.get('/api/buyer/vps'),
          api.get('/api/buyer/wallet').catch(() => ({ balance: 0, recentRefunds: [] })),
        ]);
        setOrders(ordersData.orders || []);
        setOrdersAvailable(Array.isArray(ordersData.orders));
        setReviewSummary(ordersData.reviewSummary || null);
        setReviewError(!ordersData.reviewSummary);
        setVpsInstances(vpsData.instances || []);
        setWallet({
          balance: Number(walletData.balance || 0),
          recentRefunds: walletData.recentRefunds || [],
        });
      } catch {
        setReviewError(true);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return <ListSkeleton rows={4} cols={4} />;
  }

  const activeVps = vpsInstances.filter((v) => v.status === 'RUNNING').length;
  const pendingOrders = orders.filter((o) => ['PENDING_PAYMENT', 'PAID', 'SELLER_REVIEW', 'PROVISIONING'].includes(o.status)).length;

  // "+ N this week" trend for total orders — count orders in the last 7 days.
  const ordersThisWeek = orders.filter((o) => new Date(o.createdAt).getTime() >= weekAgo).length;

  const firstName = (user?.name || '').split(' ')[0] || (user?.email || '').split('@')[0] || 'there';

  return (
    <>
      <PageHeading eyebrow={t('eyebrow')}
        title={<>{t('welcomeBackPrefix')}, <span className="nk:text-accent-foreground">{firstName}</span>.</>}
        description={t('heroDesc')} actions={<Button asChild><Link href="/marketplace"><Store aria-hidden="true" />{t('browseVps')}<ArrowUpRight aria-hidden="true" /></Link></Button>} />

      <BuyerOrderMenu orders={ordersAvailable ? orders : null} onRetry={retryReviews} retrying={reviewLoading} />

      {/* Stats grid — 2 col on mobile, 4 col on md+. */}
      <div className={styles.dashStatsGrid}>
        <Card className={styles.dashStat}>
          <div className={styles.dashStatTop}>
            <div className={`${styles.dashStatIcon} ${styles.dashStatIconSky}`}><Server size={18} strokeWidth={2} /></div>
          </div>
          <div className={styles.dashStatValue}>{activeVps}</div>
          <div className={styles.dashStatLabel}>{t('statActiveVps')}</div>
          <div className={styles.dashStatHint}>{t('statActiveVpsHint')}</div>
        </Card>
        <Card className={styles.dashStat}>
          <div className={styles.dashStatTop}>
            <div className={`${styles.dashStatIcon} ${styles.dashStatIconAmber}`}><Package size={18} strokeWidth={2} /></div>
            {ordersThisWeek > 0 && (
              <span className={styles.dashStatTrend}>
                <TrendingUp size={12} strokeWidth={2.25} /> +{ordersThisWeek}
              </span>
            )}
          </div>
          <div className={styles.dashStatValue}>{orders.length}</div>
          <div className={styles.dashStatLabel}>{t('statOrders')}</div>
          <div className={styles.dashStatHint}>{t('statOrdersHint', { count: ordersThisWeek })}</div>
        </Card>
        <Card className={styles.dashStat}>
          <div className={styles.dashStatTop}>
            <div className={`${styles.dashStatIcon} ${styles.dashStatIconOrange}`}><Clock size={18} strokeWidth={2} /></div>
          </div>
          <div className={styles.dashStatValue}>{pendingOrders}</div>
          <div className={styles.dashStatLabel}>{t('statPending')}</div>
          <div className={styles.dashStatHint}>{t('statPendingHint')}</div>
        </Card>
        <Card className={styles.dashStat}>
          <div className={styles.dashStatTop}>
            <div className={`${styles.dashStatIcon} ${styles.dashStatIconViolet}`}><HardDrive size={18} strokeWidth={2} /></div>
          </div>
          <div className={styles.dashStatValue}>{vpsInstances.length}</div>
          <div className={styles.dashStatLabel}>{t('statVps')}</div>
          <div className={styles.dashStatHint}>{t('statVpsHint')}</div>
        </Card>
      </div>

      {/* Wallet Balance card — always visible so buyers see their balance. */}
      <div className={styles.dashWallet}>
        <div className={styles.dashWalletEyebrow}>
          <Wallet size={13} className={styles.ico} strokeWidth={2} />
          {t('walletBalance')}
        </div>
        <div className={styles.dashWalletValueRow}>
          <span className={styles.dashWalletCurrency}>Rp</span>
          <span className={styles.dashWalletValue}>{formatRupiah(wallet.balance)}</span>
        </div>
        <p className={styles.dashWalletHint}>{t('walletHint')}</p>
        <div className={styles.dashWalletActions}>
          <Link href="/buyer/wallet" className="btn btn-primary">
            {t('walletTopUp')} <ArrowRight size={14} />
          </Link>
          <Link href="/buyer/wallet" className="btn btn-secondary">
            <Receipt size={14} /> {t('walletHistory')}
          </Link>
        </div>
      </div>

      {/* VPS Instances (unchanged section, kept for buyers who own servers). */}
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
              <Card key={vps.id} className={styles.vpsCard}>
                <div className={styles.vpsHeader}>
                  <Link href={`/buyer/vps/${vps.id}`} className={styles.vpsName}>{vps.hostname || vps.order?.package?.name || 'VPS'}</Link>
                  <span className={`${styles.statusBadge} ${getStatusClass(vps.status)}`}>
                    {sl(vps.status)}
                  </span>
                </div>
                <div className={styles.vpsSpecs}>
                  {/* Effective spec = provisioned base (specs, else package) + purchased add-ons. */}
                  <div className={styles.vpsSpec}><Cpu size={12} color="#9ca3af" />{(((vps.specs?.vcpu ?? vps.order?.package?.vcpu) || 0) + (vps.addonVcpu || 0)) || '-'} vCPU</div>
                  <div className={styles.vpsSpec}><Database size={12} color="#9ca3af" />{(() => { const r = ((vps.specs?.ramMb ?? vps.order?.package?.ramMb) || 0) + (vps.addonRamMb || 0); return r ? formatRAM(r) : '-'; })()}</div>
                  <div className={styles.vpsSpec}><HardDrive size={12} color="#9ca3af" />{(((vps.specs?.diskGb ?? vps.order?.package?.diskGb) || 0) + (vps.addonDiskGb || 0)) || '-'} GB</div>
                  <div className={styles.vpsSpec}><Globe size={12} color="#9ca3af" />{vps.ipAddress || t('ipPending')}</div>
                </div>
              </Card>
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
                      <span className={styles.dashRecentDate}>
                        {new Date(order.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
