'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Wallet, ShoppingCart, Package, Clock, Wrench, MapPin,
  Sparkles, Store, ArrowUpRight, ArrowRight, Receipt, TrendingUp,
  Server, HardDrive, Globe,
} from 'lucide-react';
import { previewData } from '@/preview/api.mjs';
import { api } from '../lib/api';
import useStatusLabel from '../lib/useStatusLabel';
import { useAuth } from '../components/AuthProvider';
import styles from '../components/dashboard.module.css';
import { PageSkeleton } from '../components/Skeleton';

function formatPrice(price) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
}
function formatRupiah(price) {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(price);
}

function getStatusClass(status) {
  const map = {
    PENDING_PAYMENT: styles.statusPendingPayment, PAID: styles.statusPaid,
    PROVISIONING: styles.statusProvisioning, ACTIVE: styles.statusActive,
    SUSPENDED: styles.statusSuspended, CANCELLED: styles.statusCancelled,
    PENDING: styles.statusPending, APPROVED: styles.statusApproved, REJECTED: styles.statusRejected,
    SELLER_REVIEW: styles.statusPending, // awaiting the seller's approve — was an unstyled label
  };
  return map[status] || '';
}


function packageKind(pkg) {
  const kind = String(pkg?.kind || '').toUpperCase();
  const name = String(pkg?.name || '').toLowerCase();
  if (kind === 'BARE_METAL' || kind === 'BAREMETAL' || name.includes('bare metal')) return 'bare';
  if (kind === 'PROXY' || name.includes('proxy')) return 'proxy';
  return 'vps';
}

export default function SellerDashboard() {
  const { user } = useAuth();
  const t = useTranslations('sellerDash');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const initialProfileData = useMemo(() => previewData('/api/seller/profile', { role: 'SELLER' }), []);
  const initialOrdersData = useMemo(() => previewData('/api/seller/orders', { role: 'SELLER' }), []);
  const [profile, setProfile] = useState(() => initialProfileData?.profile || null);
  const [orders, setOrders] = useState(() => initialOrdersData?.orders || []);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [profileData, ordersData] = await Promise.all([
          api.get('/api/seller/profile'),
          api.get('/api/seller/orders'),
        ]);
        setProfile(profileData.profile);
        setOrders(ordersData.orders || []);
      } catch { /* empty */ } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <PageSkeleton />;

  const pendingOrders = orders.filter((o) => o.status === 'PAID').length;

  // "+ N this week" trend for sales — orders in the last 7 days.
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const salesThisWeek = orders.filter((o) => new Date(o.createdAt).getTime() >= weekAgo).length;

  const firstName = (profile?.storeName || user?.name || '').split(' ')[0] || (user?.email || '').split('@')[0] || 'seller';

  return (
    <>
      {/* Hero — eyebrow + welcome + description + Manage Packages CTA. */}
      <div className={styles.dashHero}>
        <span className={styles.dashEyebrow}>
          <Sparkles size={12} strokeWidth={2.25} />
          {t('eyebrow')}
        </span>
        <h1 className={styles.dashHeroTitle}>
          {t('welcomeBackPrefix')}, <span className={styles.accent}>{firstName}</span>.
        </h1>
        <p className={styles.dashHeroDesc}>{t('heroDesc')}</p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link href="/seller/packages" className={styles.dashHeroCta}>
            <Package size={16} className={styles.ico} strokeWidth={2} />
            {t('managePackages')}
            <ArrowUpRight size={14} strokeWidth={2} />
          </Link>
          {/* Every seller is APPROVED (KYC was dropped in 2026-06); only a store an admin has set to
              PENDING / REJECTED — hidden from the marketplace — needs to see this. */}
          {profile?.kycStatus && profile.kycStatus !== 'APPROVED' && (
            <span className={`${styles.statusBadge} ${getStatusClass(profile.kycStatus)}`} style={{ alignSelf: 'center' }}>
              {t('kycLabel', { status: profile.kycStatus })}
            </span>
          )}
        </div>
      </div>

      {/* Stats grid — 2 col on mobile, 4 col on md+. */}
      <div className={styles.dashStatsGrid}>
        <div className={styles.dashStat}>
          <div className={styles.dashStatTop}>
            <div className={`${styles.dashStatIcon} ${styles.dashStatIconTeal}`}><Wallet size={18} strokeWidth={2} /></div>
          </div>
          <div className={styles.dashStatValue}>{formatPrice(Number(profile?.balance || 0))}</div>
          <div className={styles.dashStatLabel}>{t('statBalance')}</div>
          <div className={styles.dashStatHint}>{t('statBalanceHint')}</div>
        </div>
        <div className={styles.dashStat}>
          <div className={styles.dashStatTop}>
            <div className={`${styles.dashStatIcon} ${styles.dashStatIconAmber}`}><ShoppingCart size={18} strokeWidth={2} /></div>
            {salesThisWeek > 0 && (
              <span className={styles.dashStatTrend}>
                <TrendingUp size={12} strokeWidth={2.25} /> +{salesThisWeek}
              </span>
            )}
          </div>
          <div className={styles.dashStatValue}>{profile?.totalSales || 0}</div>
          <div className={styles.dashStatLabel}>{t('statSales')}</div>
          <div className={styles.dashStatHint}>{t('statSalesHint', { count: salesThisWeek })}</div>
        </div>
        <div className={styles.dashStat}>
          <div className={styles.dashStatTop}>
            <div className={`${styles.dashStatIcon} ${styles.dashStatIconViolet}`}><Package size={18} strokeWidth={2} /></div>
          </div>
          <div className={styles.dashStatValue}>{profile?._count?.packages || 0}</div>
          <div className={styles.dashStatLabel}>{t('statPackages')}</div>
          <div className={styles.dashStatHint}>{t('statPackagesHint')}</div>
        </div>
        <div className={styles.dashStat}>
          <div className={styles.dashStatTop}>
            <div className={`${styles.dashStatIcon} ${styles.dashStatIconOrange}`}><Clock size={18} strokeWidth={2} /></div>
          </div>
          <div className={styles.dashStatValue}>{pendingOrders}</div>
          <div className={styles.dashStatLabel}>{t('statPending')}</div>
          <div className={styles.dashStatHint}>{t('statPendingHint')}</div>
        </div>
      </div>

      {/* Wallet / Seller Balance — Withdraw + History. */}
      <div className={styles.dashWallet}>
        <div className={styles.dashWalletEyebrow}>
          <Wallet size={13} className={styles.ico} strokeWidth={2} />
          {t('sellerBalance')}
        </div>
        <div className={styles.dashWalletValueRow}>
          <span className={styles.dashWalletCurrency}>Rp</span>
          <span className={styles.dashWalletValue}>{formatRupiah(Number(profile?.balance || 0))}</span>
        </div>
        <p className={styles.dashWalletHint}>{t('balanceHint')}</p>
        <div className={styles.dashWalletActions}>
          <Link href="/seller/finance" className="btn btn-primary">
            {t('withdraw')} <ArrowRight size={14} />
          </Link>
          <Link href="/seller/finance" className="btn btn-secondary">
            <Receipt size={14} /> {t('history')}
          </Link>
        </div>
      </div>

      {/* Nodes overview (unchanged data, kept as-is when present). */}
      {profile?.nodes && profile.nodes.length > 0 && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('nodesTitle')}</h2>
            <Link href="/seller/nodes" className="btn btn-secondary btn-sm">{t('manage')}</Link>
          </div>
          <div className={styles.vpsGrid}>
            {profile.nodes.map((node) => (
              <div key={node.id} className={styles.vpsCard}>
                <div className={styles.vpsHeader}>
                  <span className={styles.vpsName}>{node.name}</span>
                  <span className={`${styles.statusBadge} ${getStatusClass(node.status)}`}>{sl(node.status)}</span>
                </div>
                <div className={styles.vpsSpecs}>
                  <div className={styles.vpsSpec}><Wrench size={12} color="#9ca3af" style={{ marginRight: 4 }} />{node.type}</div>
                  <div className={styles.vpsSpec}><MapPin size={12} color="#9ca3af" style={{ marginRight: 4 }} />{node.location || '-'}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Orders — Lovable-style list rows. Subtitle = buyer name. */}
      <section className={`${styles.card} ${styles.dashRecent}`}>
        <div className={styles.dashRecentHead}>
          <div>
            <h2 className={styles.dashRecentTitle}>{t('recentOrders')}</h2>
            <p className={styles.dashRecentSubtitle}>{t('recentOrdersSub')}</p>
          </div>
          <Link href="/seller/orders" className={styles.dashRecentAll}>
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
            {orders.slice(0, 5).map((o) => {
              const kind = packageKind(o.package);
              const Icon = kind === 'bare' ? HardDrive : kind === 'proxy' ? Globe : Server;
              const kindClass = kind === 'bare' ? 'kindBare' : kind === 'proxy' ? 'kindProxy' : 'kindVps';
              return (
                <li key={o.id} className={styles.dashRecentRow}>
                  <div className={`${styles.dashRecentIcon} ${styles[kindClass]}`}>
                    <Icon size={16} strokeWidth={2} />
                  </div>
                  <div className={styles.dashRecentBody}>
                    <div className={styles.dashRecentTopLine}>
                      <span className={styles.dashRecentName}>{o.package?.name || '-'}</span>
                      <span className={styles.dashRecentPrice}>{formatPrice(Number(o.amount))}</span>
                    </div>
                    <div className={styles.dashRecentSeller}>{o.buyer?.name || '-'}</div>
                    <div className={styles.dashRecentFootLine}>
                      <span className={`${styles.statusBadge} ${getStatusClass(o.status)}`}>
                        {sl(o.status)}
                      </span>
                      <span className={styles.dashRecentDate}>
                        {new Date(o.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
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
