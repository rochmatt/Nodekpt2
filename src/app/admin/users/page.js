'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Users, ShieldCheck, Store, ShoppingCart, Clock, UserX, AlertCircle,
  Search, RefreshCw, Filter, ExternalLink,
} from 'lucide-react';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

function StatCard({ Icon, value, label, color = '#0d9488' }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon} style={{ background: `${color}1a`, color }}>
        <Icon size={20} strokeWidth={1.8} />
      </div>
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
    </div>
  );
}

function RoleBadge({ role }) {
  const cfg = {
    ADMIN:  { bg: '#fef3c7', fg: '#92400e' },
    SELLER: { bg: '#e0f2fe', fg: '#075985' },
    BUYER:  { bg: '#ccfbf1', fg: '#115e59' },
  }[role] || { bg: '#e2e8f0', fg: '#475569' };
  return (
    <span style={{
      display: 'inline-block', padding: '2px 8px', fontSize: 11,
      fontWeight: 600, borderRadius: 999, letterSpacing: 0.02,
      background: cfg.bg, color: cfg.fg,
    }}>{role}</span>
  );
}

const ADMIN_ROLE_COLORS = {
  SUPER:     { bg: '#fee2e2', fg: '#991b1b', label: 'Super' },
  FINANCE:   { bg: '#e0f2fe', fg: '#075985', label: 'Finance' },
  CS:        { bg: '#ede9fe', fg: '#5b21b6', label: 'CS' },
  MODERATOR: { bg: '#fef3c7', fg: '#92400e', label: 'Moderator' },
  STAFF:     { bg: '#e2e8f0', fg: '#475569', label: 'Staff' },
};

function AdminSubRoleBadge({ adminRole }) {
  if (!adminRole) return <span style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>—</span>;
  const cfg = ADMIN_ROLE_COLORS[adminRole];
  if (!cfg) return null;
  return (
    <span style={{
      display: 'inline-block', padding: '2px 8px', fontSize: 11,
      fontWeight: 700, borderRadius: 999, letterSpacing: 0.02,
      background: cfg.bg, color: cfg.fg,
    }}>{cfg.label}</span>
  );
}

function StatusPill({ user }) {
  if (user.isBanned) return <span style={{ padding: '2px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, background: '#fee2e2', color: '#991b1b' }}>Banned</span>;
  if (!user.isVerified) return <span style={{ padding: '2px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>Unverified</span>;
  return <span style={{ padding: '2px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, background: '#d1fae5', color: '#065f46' }}>Aktif</span>;
}

export default function AdminUsersPage() {
  const [stats, setStats] = useState(() => previewData('/api/admin/users/stats', { role: 'ADMIN' })?.stats || null);
  const [users, setUsers] = useState(() => previewData('/api/admin/users', { role: 'ADMIN' })?.users || []);
  const [pagination, setPagination] = useState(() => previewData('/api/admin/users', { role: 'ADMIN' })?.pagination || { page: 1, limit: 25, total: 3, totalPages: 1 });
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const { addToast } = useToast();

  const filtersActive = useMemo(
    () => !!(search || role || status || adminRoleFilter),
    [search, role, status, adminRoleFilter]
  );

  const loadStats = useCallback(async () => {
    try {
      const data = await api.get('/api/admin/users/stats');
      setStats(data.stats);
    } catch { /* ignore */ }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page, limit: 25, sortBy: 'createdAt', sortDir: 'desc' });
      if (search) qs.set('search', search);
      if (role)   qs.set('role', role);
      if (status) qs.set('status', status);
      if (adminRoleFilter) qs.set('adminRole', adminRoleFilter);
      const data = await api.get(`/api/admin/users?${qs.toString()}`);
      setUsers(data.users || []);
      setPagination(data.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 });
    } catch (e) {
      addToast(e.message || 'Gagal memuat users', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, role, status, adminRoleFilter, addToast]);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { loadUsers(); }, [loadUsers]);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  function resetFilters() {
    setSearchInput(''); setSearch(''); setRole(''); setStatus(''); setAdminRoleFilter(''); setPage(1);
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Manajemen Users</h1>
          <p className={styles.pageSubtitle}>
            Kelola semua pengguna platform — buyer, seller, admin
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => { loadStats(); loadUsers(); }} style={{ gap: 6 }}>
          <RefreshCw size={14} strokeWidth={2} /> Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 24 }}>
        <StatCard Icon={Users}        value={stats?.totalUsers ?? '–'}     label="Total Users"        color="#0d9488" />
        <StatCard Icon={ShoppingCart} value={stats?.buyers ?? '–'}         label="Buyers"             color="#8b5cf6" />
        <StatCard Icon={Store}        value={stats?.sellers ?? '–'}        label="Sellers"            color="#0ea5e9" />
        <StatCard Icon={ShieldCheck}  value={stats?.admins ?? '–'}         label="Admins"             color="#f59e0b" />
        <StatCard Icon={UserX}        value={stats?.banned ?? '–'}         label="Banned"             color="#ef4444" />
        <StatCard Icon={AlertCircle}  value={stats?.unverified ?? '–'}     label="Unverified"         color="#94a3b8" />
        <StatCard Icon={Users}        value={stats?.recentSignups7d ?? '–'} label="Signup 7 Hari"     color="#10b981" />
      </div>

      {/* Filters bar */}
      <div className={styles.card} style={{ padding: '1rem 1.25rem', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 280px', minWidth: 240 }}>
            <Search size={16} strokeWidth={2} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
            <input
              className="form-input"
              placeholder="Cari nama atau email…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              style={{ paddingLeft: 36 }}
            />
          </div>

          <select className={styles.filterSelect} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">Semua Role</option>
            <option value="ADMIN">Admin</option>
            <option value="SELLER">Seller</option>
            <option value="BUYER">Buyer</option>
          </select>

          <select className={styles.filterSelect} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="banned">Banned</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </select>

          {(role === 'ADMIN' || role === '') && (
            <select className={styles.filterSelect} value={adminRoleFilter} onChange={(e) => { setAdminRoleFilter(e.target.value); setPage(1); }}>
              <option value="">Sub-role: Semua</option>
              <option value="SUPER">Super</option>
              <option value="FINANCE">Finance</option>
              <option value="CS">CS</option>
              <option value="MODERATOR">Moderator</option>
              <option value="STAFF">Staff</option>
            </select>
          )}

          {filtersActive && (
            <button className="btn btn-secondary btn-sm" onClick={resetFilters} style={{ gap: 4 }}>
              <Filter size={14} /> Reset
            </button>
          )}

          <span style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--text-tertiary)' }}>
            {loading ? 'Memuat…' : `${pagination.total} user${pagination.total !== 1 ? 's' : ''}`}
          </span>
        </div>
      </div>

      {/* Users table */}
      <div className={styles.card} style={{ padding: 0 }}>
        {loading && users.length === 0 ? (
          <PageSkeleton />
        ) : users.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>👤</div>
            <div className={styles.emptyTitle}>Tidak ada user yang cocok</div>
            <div className={styles.emptyDesc}>Coba ubah filter atau cari dengan kata kunci lain.</div>
          </div>
        ) : (
          <ResponsiveTable
            data={users}
            rowKey={(u) => u.id}
            columns={[
              {
                key: 'user', header: 'User', primary: true,
                render: (u) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, #0d9488, #0ea5e9)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14, flexShrink: 0 }}>
                      {(u.name || '?').charAt(0).toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        <Link href={`/admin/users/${u.id}`} style={{ color: 'inherit' }}>{u.name}</Link>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{u.email}</div>
                      {u.sellerProfile?.storeName && (
                        <div style={{ fontSize: 11, color: 'var(--accent-secondary)', marginTop: 2 }}>🏪 {u.sellerProfile.storeName}</div>
                      )}
                    </div>
                  </div>
                ),
              },
              { key: 'status', header: 'Status', mobileHeader: true, render: (u) => <StatusPill user={u} /> },
              {
                key: 'role', header: 'Role',
                render: (u) => (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                    <RoleBadge role={u.role} />
                    {u.role === 'ADMIN' && <AdminSubRoleBadge adminRole={u.adminRole} />}
                  </div>
                ),
              },
              {
                key: '2fa', header: '2FA',
                render: (u) => u.is2faEnabled
                  ? <span style={{ color: '#10b981', fontWeight: 600, fontSize: 12 }}>✓ Aktif</span>
                  : <span style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>—</span>,
              },
              { key: 'orders', header: 'Orders', render: (u) => u._count?.orders || 0 },
              { key: 'date', header: 'Daftar', cellStyle: { fontSize: 12, color: 'var(--text-secondary)' }, render: (u) => new Date(u.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) },
              {
                key: 'action', header: 'Aksi', align: 'right', mobileFullWidth: true,
                render: (u) => (
                  <Link href={`/admin/users/${u.id}`} className="btn btn-secondary btn-sm" style={{ gap: 4 }}><ExternalLink size={13} /> Detail</Link>
                ),
              },
            ]}
          />
        )}

        {pagination.totalPages > 1 && (
          <div className={styles.pagination} style={{ padding: '1rem' }}>
            <button
              className={styles.pageBtn}
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >← Prev</button>
            <span style={{ fontSize: 13, padding: '0 12px', color: 'var(--text-secondary)' }}>
              Halaman {pagination.page} dari {pagination.totalPages}
            </span>
            <button
              className={styles.pageBtn}
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            >Next →</button>
          </div>
        )}
      </div>
    </>
  );
}
