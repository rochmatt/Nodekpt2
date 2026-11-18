'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Users, Store, ShoppingCart, Package, Server, Boxes, Clock, Ticket,
  Wallet, TrendingUp, ShieldCheck, AlertTriangle, Scale, Monitor,
} from 'lucide-react';
import { previewData } from '@/preview/api.mjs';
import { api } from '../lib/api';
import DisputeWidget from '../components/DisputeWidget';
import AttentionWidget from '../components/AttentionWidget';
import ClientBalancesPanel from '../components/ClientBalancesPanel';
import styles from '../components/dashboard.module.css';
import { PageSkeleton } from '../components/Skeleton';

function formatPrice(p) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p);
}

function StatCard({ Icon, value, label, color = '#0d9488' }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon} style={{ background: `${color}1a`, color }}>
        <Icon size={22} strokeWidth={1.8} />
      </div>
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
    </div>
  );
}

export default function AdminDashboard() {
  const initialStatsData = useMemo(() => previewData('/api/admin/stats', { role: 'ADMIN' }), []);
  const [stats, setStats] = useState(() => initialStatsData?.stats || null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/api/admin/stats')
      .then((data) => setStats(data.stats))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;

  if (!stats) return (
    <div className={styles.card}>
      <div className={styles.emptyState}>
        <div className={styles.emptyIcon}>
          <AlertTriangle size={48} strokeWidth={1.5} color="#f59e0b" />
        </div>
        <div className={styles.emptyTitle}>Gagal memuat data</div>
        <div className={styles.emptyDesc}>Pastikan kamu memiliki akses admin</div>
      </div>
    </div>
  );

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Admin Dashboard</h1>
          <p className={styles.pageSubtitle}>Overview platform NodeKPT</p>
        </div>
      </div>

      <AttentionWidget />

      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`}>
        <StatCard Icon={Users}        value={stats.totalUsers}     label="Total Users"  color="#0d9488" />
        <StatCard Icon={Store}        value={stats.totalSellers}   label="Sellers"      color="#0ea5e9" />
        <StatCard Icon={ShoppingCart} value={stats.totalBuyers}    label="Buyers"       color="#8b5cf6" />
        <StatCard Icon={Package}      value={stats.totalOrders}    label="Total Orders" color="#f59e0b" />
        <StatCard Icon={Server}       value={stats.activeVps}      label="VPS Aktif"    color="#10b981" />
        <StatCard Icon={Boxes}        value={stats.totalPackages}  label="Paket Aktif"  color="#0d9488" />
        <StatCard Icon={Ticket}       value={stats.openTickets}    label="Open Tickets" color="#06b6d4" />
        <StatCard Icon={Scale}        value={stats.activeDisputes ?? 0} label="Sengketa Aktif"
          color={(stats.awaitingAdminDisputes ?? 0) > 0 ? '#dc2626' : '#ec4899'} />
      </div>

      <ClientBalancesPanel />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '1rem', marginTop: '0.5rem' }}>
        <div className={styles.card}>
          <div className={styles.statIcon} style={{ background: '#10b9811a', color: '#10b981', width: 56, height: 56 }}>
            <Wallet size={28} strokeWidth={1.8} />
          </div>
          <div className={styles.statValue}>{formatPrice(Number(stats.platformRevenue))}</div>
          <div className={styles.statLabel}>Platform Revenue (Komisi)</div>
        </div>
        <div className={styles.card}>
          <div className={styles.statIcon} style={{ background: '#0ea5e91a', color: '#0ea5e9', width: 56, height: 56 }}>
            <TrendingUp size={28} strokeWidth={1.8} />
          </div>
          <div className={styles.statValue}>{stats.recentOrderCount}</div>
          <div className={styles.statLabel}>Order (30 Hari Terakhir)</div>
        </div>
      </div>

      {stats.winstaller && (
        <div className={styles.card} style={{ marginTop: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1rem' }}>
            <div className={styles.statIcon} style={{ background: '#2563eb1a', color: '#2563eb', width: 44, height: 44 }}>
              <Monitor size={22} strokeWidth={1.8} />
            </div>
            <div>
              <h3 className={styles.cardTitle} style={{ margin: 0 }}>Winstaller — Konversi Linux → Windows</h3>
              <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>Penggunaan tool publik /winstaller</p>
            </div>
          </div>

          <div className={`${styles.statsGrid} ${styles.statsGridCompact}`}>
            <StatCard Icon={Monitor}       value={stats.winstaller.total}   label="Total Konversi"   color="#2563eb" />
            <StatCard Icon={Clock}         value={stats.winstaller.last7d}  label="7 Hari Terakhir"  color="#0ea5e9" />
            <StatCard Icon={ShieldCheck}   value={stats.winstaller.success} label="Berhasil"         color="#10b981" />
            <StatCard Icon={AlertTriangle} value={stats.winstaller.failed}  label="Gagal"            color="#dc2626" />
          </div>

          {(() => {
            const w = stats.winstaller;
            const done = w.success + w.failed;
            const rate = done > 0 ? Math.round((w.success / done) * 100) : null;
            const versions = Object.entries(w.byVersion || {});
            return (
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 12, fontSize: 13, color: '#475569' }}>
                {rate !== null && <span>Tingkat sukses: <strong style={{ color: '#0f172a' }}>{rate}%</strong></span>}
                {w.running > 0 && <span>Sedang berjalan: <strong style={{ color: '#0f172a' }}>{w.running}</strong></span>}
                <span>30 hari: <strong style={{ color: '#0f172a' }}>{w.last30d}</strong></span>
                {versions.length > 0 && (
                  <span>Per versi: <strong style={{ color: '#0f172a' }}>{versions.map(([v, n]) => `${v} (${n})`).join(' · ')}</strong></span>
                )}
              </div>
            );
          })()}

          {stats.winstaller.total === 0 && (
            <p style={{ marginTop: 10, fontSize: 12.5, color: '#94a3b8' }}>
              Belum ada data — statistik mulai terkumpul sejak fitur pencatatan ini dipasang.
            </p>
          )}
        </div>
      )}

      <DisputeWidget />

      {/* Quick actions */}
      <div className={styles.card} style={{ marginTop: '1.5rem' }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>Quick Actions</h3>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link href="/admin/users" className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
            <Users size={16} strokeWidth={1.8} /> Kelola Users
          </Link>
          <Link href="/admin/orders" className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
            <Package size={16} strokeWidth={1.8} /> Semua Order
          </Link>
          <Link href="/admin/tickets" className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
            <Ticket size={16} strokeWidth={1.8} /> Support Tickets
          </Link>
          <Link href="/admin/disputes" className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
            <Scale size={16} strokeWidth={1.8} /> Mediasi Sengketa
          </Link>
        </div>
      </div>
    </>
  );
}
