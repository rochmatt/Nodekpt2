'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  Wallet, ShoppingCart, Package, Clock, Sparkles, ChevronRight,
  TrendingUp, Server, HardDrive, Globe, Plus, Receipt, AlertTriangle,
} from 'lucide-react';
import { api } from '../lib/api';
import useStatusLabel from '../lib/useStatusLabel';
import { useAuth } from '../components/AuthProvider';
import styles from '../components/sellerDashboard.module.css';
import { PageSkeleton } from '../components/Skeleton';

function formatRupiah(price) {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(price);
}

function packageKind(pkg) {
  const kind = String(pkg?.kind || '').toUpperCase();
  const name = String(pkg?.name || '').toLowerCase();
  if (kind === 'BARE_METAL' || kind === 'BAREMETAL' || name.includes('bare metal')) return 'bare';
  if (kind === 'PROXY' || name.includes('proxy')) return 'proxy';
  return 'vps';
}

function getOrderPillClass(status) {
  switch (status) {
    case 'ACTIVE':
    case 'PAID':
      return styles.pillActive;
    case 'PENDING':
    case 'PENDING_PAYMENT':
    case 'SELLER_REVIEW':
      return styles.pillPending;
    case 'CANCELLED':
    case 'REJECTED':
      return styles.pillCancelled;
    default:
      return styles.pillExpired;
  }
}

export default function SellerDashboard() {
  const { user } = useAuth();
  const t = useTranslations('sellerDash');
  const locale = useLocale();
  const sl = useStatusLabel();
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [profileData, ordersData, nodesData] = await Promise.all([
          api.get('/api/seller/profile').catch(() => ({ profile: null })),
          api.get('/api/seller/orders').catch(() => ({ orders: [] })),
          api.get('/api/seller/nodes').catch(() => ({ nodes: [] })),
        ]);
        setProfile(profileData.profile);
        setOrders(ordersData.orders || []);
        setNodes(nodesData.nodes || profileData.profile?.nodes || []);
      } catch {
        /* empty */
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <PageSkeleton />;

  const pendingOrders = orders.filter(
    (o) => o.status === 'PAID' || o.status === 'SELLER_REVIEW' || o.status === 'PENDING'
  ).length;

  // Same rule as the node dot below: checked and not healthy = offline.
  const offlineNodes = nodes.filter((n) => !n.healthOk && n.healthCheckedAt).length;

  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const salesThisWeek = orders.filter((o) => new Date(o.createdAt).getTime() >= weekAgo).length;

  const firstName =
    (profile?.storeName || user?.name || '').split(' ')[0] ||
    (user?.email || '').split('@')[0] ||
    'Seller';

  return (
    <div className={styles.page} data-seller-dash>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <div className={styles.eyebrow}>
            <Sparkles size={12} strokeWidth={2.2} />
            {t('eyebrow')}
          </div>
          <h1 className={styles.title}>
            {t('welcomeBackPrefix')}, <span className={styles.accent}>{firstName}</span>.
          </h1>
          <p className={styles.subtitle}>{t('heroDesc')}</p>
          {(pendingOrders > 0 || offlineNodes > 0) && (
            <p className={styles.attention} data-seller-attention>
              <AlertTriangle size={15} aria-hidden="true" />
              <span className={styles.attentionLabel}>{t('attentionLabel')}</span>
              {pendingOrders > 0 && <Link href="/seller/orders">{t('attentionOrders', { count: pendingOrders })}</Link>}
              {offlineNodes > 0 && <Link href="/seller/nodes">{t('attentionNodes', { count: offlineNodes })}</Link>}
            </p>
          )}
        </div>
        <div className={styles.headerActions}>
          <Link href="/seller/nodes" className={styles.btnSecondary}>
            <Server size={15} color="#059669" />
            {t('manageNodes')}
          </Link>
          <Link href="/seller/packages" className={styles.btnPrimary}>
            <Plus size={15} />
            {t('createPackage')}
          </Link>
        </div>
      </div>

      {/* Top 12-Column Grid */}
      <div className={styles.topGrid}>
        {/* Saldo Seller Card (5 cols) */}
        <div className={styles.balanceCard}>
          <div className={styles.balanceTop}>
            <div>
              <span className={styles.balanceEyebrow}>
                <Wallet size={14} /> {t('balanceReady')}
              </span>
              <div className={styles.balanceAmount}>
                Rp {formatRupiah(Number(profile?.balance || 0))}
              </div>
              <p className={styles.balanceHint}>
                {t('balanceInstantHint')}
              </p>
            </div>
            <div className={styles.balanceIconWrap}>
              <Wallet size={20} />
            </div>
          </div>
          <div className={styles.balanceActions}>
            <Link href="/seller/finance" className={styles.balanceBtnPrimary}>
              {t('withdraw')} <ChevronRight size={14} />
            </Link>
            <Link href="/seller/finance" className={styles.balanceBtnSecondary}>
              <Receipt size={14} /> {t('payoutHistory')}
            </Link>
          </div>
        </div>

        {/* 3 Stat Cards (7 cols) */}
        <div className={styles.statsGroup}>
          <div className={styles.statCard}>
            <div className={styles.statTop}>
              <div className={`${styles.statIconBox} ${styles.statIconAmber}`}>
                <ShoppingCart size={18} strokeWidth={2} />
              </div>
              {salesThisWeek > 0 && (
                <span className={`${styles.statBadge} ${styles.statBadgeTrend}`}>
                  <TrendingUp size={11} strokeWidth={2.2} /> {t('salesThisWeek', { count: salesThisWeek })}
                </span>
              )}
            </div>
            <div>
              <div className={styles.statValue}>{profile?.totalSales || 0}</div>
              <div className={styles.statLabel}>{t('statSales')}</div>
              <div className={styles.statSubtitle}>{t('statSalesSub')}</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statTop}>
              <div className={`${styles.statIconBox} ${styles.statIconSky}`}>
                <Package size={18} strokeWidth={2} />
              </div>
              <span className={`${styles.statBadge} ${styles.statBadgeMarketplace}`}>
                {t('badgeMarketplace')}
              </span>
            </div>
            <div>
              <div className={styles.statValue}>{profile?._count?.packages || 0}</div>
              <div className={styles.statLabel}>{t('statPackages')}</div>
              <div className={styles.statSubtitle}>{t('statPackagesSub')}</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statTop}>
              <div className={`${styles.statIconBox} ${styles.statIconRose}`}>
                <Clock size={18} strokeWidth={2} />
              </div>
              <span className={`${styles.statBadge} ${styles.statBadgeDeploy}`}>
                {t('badgeAutoDeploy')}
              </span>
            </div>
            <div>
              <div className={styles.statValue}>{pendingOrders}</div>
              <div className={styles.statLabel}>{t('statPending')}</div>
              <div className={styles.statSubtitle}>{t('statPendingSub')}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 12-Column Grid */}
      <div className={styles.bottomGrid}>
        {/* Node Terhubung (5 cols) */}
        <div className={`${styles.sectionCard} ${styles.nodesSection}`}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>{t('nodesTitle')}</h2>
              <p className={styles.sectionSubtitle}>{t('nodesSub')}</p>
            </div>
            <Link href="/seller/nodes" className={styles.sectionLink}>
              {t('viewAllNodes')} <ChevronRight size={13} />
            </Link>
          </div>

          {nodes.length === 0 ? (
            <div className={styles.emptyCard}>
              <Server size={32} color="#94a3b8" />
              <div className={styles.emptyTitle}>{t('emptyNodesTitle')}</div>
              <div className={styles.emptySubtitle}>{t('emptyNodesDesc')}</div>
              <Link href="/seller/nodes" className={styles.btnPrimary} style={{ marginTop: 8 }}>
                <Plus size={14} /> {t('addNode')}
              </Link>
            </div>
          ) : (
            <div className={styles.nodesList}>
              {nodes.slice(0, 4).map((node) => {
                const ramTotal = Math.round((node.totalRamMb || 0) / 1024);
                const ramUsed = Math.round((node.usedRamMb || 0) / 1024);
                const ramPct =
                  node.totalRamMb && node.totalRamMb > 0
                    ? Math.round(((node.usedRamMb || 0) * 100) / node.totalRamMb)
                    : 0;
                const isRamHigh = ramPct >= 85;

                return (
                  <Link key={node.id} href="/seller/nodes" className={styles.nodeItem}>
                    <div className={styles.nodeItemTop}>
                      <div className={styles.nodeNameWrap}>
                        <span
                          className={`${styles.nodeStatusDot} ${
                            node.healthOk ? styles.dotGreen : node.healthCheckedAt ? styles.dotRed : styles.dotGray
                          }`}
                        />
                        <span className={styles.nodeName}>{node.name}</span>
                        <span className={styles.nodeBadge}>
                          {node.type === 'VIRTFUSION' ? 'VirtFusion' : node.type || 'Node'}
                        </span>
                      </div>
                      <span className={styles.nodeBadge}>
                        {node._count?.vpsInstances || 0} VM
                      </span>
                    </div>

                    <div className={styles.nodeMeta}>
                      <span>{node.location || t('defaultDatacenter')}</span>
                      <span className={styles.nodeRamText}>
                        RAM: <strong style={{ color: isRamHigh ? '#e11d48' : 'inherit' }}>{ramPct}%</strong> ({ramUsed}/{ramTotal} GB)
                      </span>
                    </div>

                    <div className={styles.meterTrack}>
                      <div
                        className={`${styles.meterFill} ${isRamHigh ? styles.meterRose : styles.meterGreen}`}
                        style={{ width: `${Math.min(ramPct, 100)}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Pesanan Terbaru (7 cols) */}
        <div className={`${styles.sectionCard} ${styles.ordersSection}`}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>{t('recentOrders')}</h2>
              <p className={styles.sectionSubtitle}>{t('recentOrdersSub')}</p>
            </div>
            <Link href="/seller/orders" className={styles.sectionLink}>
              {t('viewAll')} <ChevronRight size={13} />
            </Link>
          </div>

          {orders.length === 0 ? (
            <div className={styles.emptyCard}>
              <Package size={32} color="#94a3b8" />
              <div className={styles.emptyTitle}>{t('emptyRecentTitle')}</div>
              <div className={styles.emptySubtitle}>{t('emptyRecentDesc')}</div>
            </div>
          ) : (
            <div className={styles.ordersList}>
              {orders.slice(0, 5).map((o) => {
                const kind = packageKind(o.package);
                const Icon = kind === 'bare' ? HardDrive : kind === 'proxy' ? Globe : Server;

                return (
                  <div key={o.id} className={styles.orderItem}>
                    <div className={styles.orderLeft}>
                      <div className={styles.orderIconBox}>
                        <Icon size={16} strokeWidth={2} />
                      </div>
                      <div className={styles.orderBody}>
                        <div className={styles.orderTitleRow}>
                          <span className={styles.orderTitle}>{o.package?.name || t('packageFallback')}</span>
                          <span className={`${styles.orderStatusPill} ${getOrderPillClass(o.status)}`}>
                            {sl(o.status)}
                          </span>
                        </div>
                        <div className={styles.orderBuyer}>{o.buyer?.name || t('customerFallback')}</div>
                      </div>
                    </div>
                    <div className={styles.orderRight}>
                      <div className={styles.orderPrice}>Rp {formatRupiah(Number(o.amount))}</div>
                      <div className={styles.orderDate}>
                        {new Date(o.createdAt).toLocaleDateString(locale, {
                          timeZone: 'Asia/Jakarta',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
