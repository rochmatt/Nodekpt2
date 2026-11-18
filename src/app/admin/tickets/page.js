'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Clock, FileText, BookOpen, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

function getStatusClass(s) {
  const map = { OPEN: styles.statusOpen, IN_PROGRESS: styles.statusInProgress, RESOLVED: styles.statusResolved, CLOSED: styles.statusClosed };
  return map[s] || '';
}
function getPriorityColor(p) {
  const map = { LOW: '#55efc4', MEDIUM: '#fdcb6e', HIGH: '#e17055', URGENT: '#d63031' };
  return map[p] || 'var(--text-muted)';
}
function fmtMin(min) {
  if (min == null) return '—';
  if (min < 60) return `${min} mnt`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} jam` : `${Math.floor(h / 24)} hari`;
}

function StatCard({ label, value, danger }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statLabel}>{label}</div>
      <div className={styles.statValue} style={danger && value > 0 ? { color: '#dc2626' } : {}}>{value ?? '—'}</div>
    </div>
  );
}

export default function AdminTicketsPage() {
  const { addToast } = useToast();
  const [tickets, setTickets] = useState(() => previewData('/api/admin/tickets', { role: 'ADMIN' })?.tickets || []);
  const [stats, setStats] = useState(() => previewData('/api/admin/tickets/stats', { role: 'ADMIN' }));
  const [admins, setAdmins] = useState(() => previewData('/api/admin/tickets/assignees', { role: 'ADMIN' })?.admins || []);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(null);

  const [filter, setFilter] = useState({
    status: '', priority: '', category: '', assignedTo: '', search: '', slaBreached: false, mine: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filter.status) qs.set('status', filter.status);
      if (filter.priority) qs.set('priority', filter.priority);
      if (filter.category) qs.set('category', filter.category);
      if (filter.assignedTo) qs.set('assignedTo', filter.assignedTo);
      if (filter.search.trim()) qs.set('search', filter.search.trim());
      if (filter.slaBreached) qs.set('slaBreached', '1');
      if (filter.mine) qs.set('mine', '1');

      const [t, st, ad] = await Promise.all([
        api.get(`/api/admin/tickets?${qs}`),
        api.get('/api/admin/tickets/stats'),
        api.get('/api/admin/tickets/assignees'),
      ]);
      setTickets(t.tickets || []);
      setStats(st);
      setAdmins(ad.admins || []);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [filter, addToast]);

  useEffect(() => { load(); }, [load]);

  async function handleStatus(ticketId, status) {
    setUpdating(ticketId);
    try {
      await api.put(`/api/admin/tickets/${ticketId}`, { status });
      addToast(`Status diubah ke ${status}`, 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setUpdating(null); }
  }

  if (loading) return <PageSkeleton />;

  const sc = stats?.statusCounts || {};

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Support Tickets</h1>
          <p className={styles.pageSubtitle}>
            Triage + balas tiket dari user dan seller.{' '}
            <Link href="/admin/macros" style={{ color: 'var(--primary, #6366f1)' }}>
              <BookOpen size={13} style={{ verticalAlign: -2 }} /> Kelola macro →
            </Link>
          </p>
        </div>
      </div>

      {/* ===== Stats strip ===== */}
      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 18 }}>
        <StatCard label="Open" value={sc.OPEN || 0} />
        <StatCard label="In progress" value={sc.IN_PROGRESS || 0} />
        <StatCard label="Belum di-assign" value={stats?.unassigned} />
        <StatCard label="Urgent terbuka" value={stats?.urgent} danger />
        <StatCard label="SLA breached" value={stats?.slaBreached} danger />
        <StatCard label="Avg balasan pertama (30h)" value={stats?.avgFirstResponseMin != null ? fmtMin(stats.avgFirstResponseMin) : '—'} />
      </div>

      {/* ===== Filter bar ===== */}
      <div className={styles.card} style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              className={styles.searchInput}
              placeholder="Cari subject / nama / email"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
              style={{ paddingLeft: 30, width: '100%' }}
            />
          </div>
          <select className={styles.filterSelect} value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}>
            <option value="">Semua status</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>
          <select className={styles.filterSelect} value={filter.priority} onChange={(e) => setFilter((f) => ({ ...f, priority: e.target.value }))}>
            <option value="">Semua prioritas</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
          <select className={styles.filterSelect} value={filter.category} onChange={(e) => setFilter((f) => ({ ...f, category: e.target.value }))}>
            <option value="">Semua kategori</option>
            <option value="TECHNICAL">Technical</option>
            <option value="BILLING">Billing</option>
            <option value="ACCOUNT">Account</option>
            <option value="ABUSE">Abuse</option>
            <option value="OTHER">Other</option>
          </select>
          <select className={styles.filterSelect} value={filter.assignedTo} onChange={(e) => setFilter((f) => ({ ...f, assignedTo: e.target.value, mine: false }))}>
            <option value="">Semua assignee</option>
            <option value="unassigned">Belum di-assign</option>
            {admins.map((a) => (
              <option key={a.id} value={a.id}>{a.name || a.email}</option>
            ))}
          </select>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <input type="checkbox" checked={filter.mine} onChange={(e) => setFilter((f) => ({ ...f, mine: e.target.checked, assignedTo: '' }))} />
            Saya
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#b91c1c' }}>
            <input type="checkbox" checked={filter.slaBreached} onChange={(e) => setFilter((f) => ({ ...f, slaBreached: e.target.checked }))} />
            <AlertTriangle size={14} /> SLA breached
          </label>
        </div>
      </div>

      {/* ===== Tickets table ===== */}
      {tickets.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><FileText size={36} /></div>
            <div className={styles.emptyTitle}>Tidak ada tiket sesuai filter</div>
          </div>
        </div>
      ) : (
        <ResponsiveTable
          data={tickets}
          rowKey={(t) => t.id}
          columns={[
            {
              key: 'subject', header: 'Subject', primary: true,
              render: (t) => (
                <>
                  <Link href={`/admin/tickets/${t.id}`} style={{ color: 'var(--primary, #6366f1)', fontWeight: 600 }}>{t.subject}</Link>
                  {(t.tags || []).length > 0 && (
                    <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                      {t.tags.map((tag) => (
                        <span key={tag} style={{ fontSize: 10, background: '#f1f5f9', color: '#475569', padding: '1px 6px', borderRadius: 4 }}>{tag}</span>
                      ))}
                    </div>
                  )}
                </>
              ),
            },
            { key: 'status', header: 'Status', mobileHeader: true, render: (t) => <span className={`${styles.statusBadge} ${getStatusClass(t.status)}`}>{t.status.replace(/_/g, ' ')}</span> },
            {
              key: 'sla', header: 'SLA',
              render: (t) => t.slaBreached
                ? <span title="SLA terlewat" style={{ color: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700 }}><AlertTriangle size={13} /> SLA</span>
                : <Clock size={14} style={{ color: '#94a3b8' }} />,
            },
            {
              key: 'user', header: 'User', cellStyle: { fontSize: 12 },
              render: (t) => (
                <>
                  <div style={{ fontWeight: 600 }}>{t.user?.name || '—'}</div>
                  <div style={{ color: 'var(--text-muted)' }}>{t.user?.email}</div>
                </>
              ),
            },
            { key: 'category', header: 'Kategori', cellStyle: { fontSize: 12 }, render: (t) => t.category || <span style={{ color: '#94a3b8' }}>—</span> },
            { key: 'assignee', header: 'Assignee', cellStyle: { fontSize: 12 }, render: (t) => t.assignedTo?.name || <span style={{ color: '#94a3b8' }}>Belum</span> },
            { key: 'priority', header: 'Prioritas', render: (t) => <span style={{ color: getPriorityColor(t.priority), fontWeight: 700, fontSize: 12 }}>{t.priority}</span> },
            {
              key: 'created', header: 'Dibuat', cellStyle: { fontSize: 12, color: 'var(--text-muted)' },
              render: (t) => (
                <>
                  {new Date(t.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}
                  <div>· {t._count?.replies || 0} balasan</div>
                </>
              ),
            },
            {
              key: 'action', header: 'Aksi', mobileFullWidth: true,
              render: (t) => (
                <select className={styles.filterSelect} value={t.status} onChange={(e) => handleStatus(t.id, e.target.value)} disabled={updating === t.id} style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In progress</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>
              ),
            },
          ]}
        />
      )}
    </>
  );
}
