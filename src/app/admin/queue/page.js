'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity, Clock, AlertTriangle, CheckCircle2, Server,
  RefreshCw, Play, Trash2, Hourglass, Stethoscope, Pencil, X, RefreshCcw,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../components/AuthProvider';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const STAGE_LABEL = {
  QUEUED:           { label: 'Queued',           color: '#94a3b8' },
  ACQUIRING_LOCK:   { label: 'Acquiring Lock',   color: '#94a3b8' },
  CLONING:          { label: 'Cloning',          color: '#0ea5e9' },
  AWAITING_CLONE:   { label: 'Awaiting Clone',   color: '#0ea5e9' },
  CONFIGURING:      { label: 'Configuring',      color: '#8b5cf6' },
  STARTING:         { label: 'Starting',         color: '#f59e0b' },
  AWAITING_NETWORK: { label: 'Awaiting Network', color: '#f59e0b' },
  COMPLETED:        { label: 'Completed',        color: '#10b981' },
  FAILED:           { label: 'Failed',           color: '#ef4444' },
};

function timeAgo(date) {
  if (!date) return null;
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return `${s}d lalu`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}j lalu`;
  return `${Math.floor(h / 24)}h lalu`;
}

function HealthCell({ node }) {
  const ago = timeAgo(node.healthCheckedAt);
  if (!node.healthCheckedAt) {
    return <span style={{ color: '#94a3b8', fontSize: 12 }} title="Belum pernah dicek">● Belum dicek</span>;
  }
  if (node.healthOk) {
    return (
      <div>
        <span style={{ color: '#10b981', fontSize: 12, fontWeight: 600 }}>● Sehat</span>
        <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{ago}</div>
      </div>
    );
  }
  return (
    <div>
      <span style={{ color: '#ef4444', fontSize: 12, fontWeight: 600 }} title={node.healthError || ''}>● Down</span>
      <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{ago}</div>
      {node.healthError && (
        <div style={{ fontSize: 10, color: '#b91c1c', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}
             title={node.healthError}>{node.healthError}</div>
      )}
    </div>
  );
}

function ResourceCell({ node }) {
  const hasData = node.totalCpu || node.totalRamMb || node.totalDiskGb;
  if (!hasData) {
    return <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>—</span>;
  }
  return (
    <div style={{ fontSize: 11, lineHeight: 1.35 }}>
      {node.totalCpu && (
        <div>CPU: <strong>{node.usedCpu || 0}/{node.totalCpu}</strong></div>
      )}
      {node.totalRamMb && (
        <div>RAM: <strong>{Math.round((node.usedRamMb || 0)/1024)}/{Math.round(node.totalRamMb/1024)}</strong> GB</div>
      )}
      {node.totalDiskGb && (
        <div>Disk: <strong>{node.usedDiskGb || 0}/{node.totalDiskGb}</strong> GB</div>
      )}
      {node.lastSyncAt && (
        <div style={{ color: 'var(--text-tertiary)', marginTop: 2, fontSize: 10 }}>
          {timeAgo(node.lastSyncAt)}
        </div>
      )}
    </div>
  );
}

function SyncButton({ nodeId, onDone }) {
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();
  async function sync() {
    setBusy(true);
    try {
      const r = await api.post(`/api/admin/queue/nodes/${nodeId}/sync`);
      addToast(`✓ Resource ter-sync`, 'success');
      onDone?.();
    } catch (e) { addToast(e.message || 'Gagal sync', 'error'); }
    finally { setBusy(false); }
  }
  return (
    <button className="btn btn-sm btn-secondary" disabled={busy} onClick={sync} title="Sync resource"
            style={{ gap: 4, padding: '4px 10px' }}>
      <RefreshCcw size={12} />
    </button>
  );
}

function RecheckButton({ nodeId, onDone }) {
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();
  async function recheck() {
    setBusy(true);
    try {
      const r = await api.post(`/api/admin/queue/nodes/${nodeId}/healthcheck`);
      addToast(
        r.ok
          ? `✓ Node sehat (${r.latency}ms)`
          : `✗ Node down: ${r.node?.healthError || 'unknown'}`,
        r.ok ? 'success' : 'error'
      );
      onDone?.();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }
  return (
    <button className="btn btn-sm btn-secondary" disabled={busy} onClick={recheck} style={{ gap: 4 }}>
      <Stethoscope size={12} /> {busy ? 'Cek…' : 'Re-check'}
    </button>
  );
}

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

export default function AdminQueuePage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('users.write');
  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [jobState, setJobState] = useState('active');
  const [nodesLoad, setNodesLoad] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [editingNode, setEditingNode] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, j, n] = await Promise.all([
        api.get('/api/admin/queue/stats'),
        api.get(`/api/admin/queue/jobs?state=${jobState}&limit=50`),
        api.get('/api/admin/queue/nodes-load'),
      ]);
      setStats(s);
      setJobs(j.jobs || []);
      setNodesLoad(n.nodes || []);
    } catch (e) {
      addToast(e.message || 'Gagal memuat queue', 'error');
    } finally {
      setLoading(false);
    }
  }, [jobState, addToast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    // Auto-refresh every 5s if viewing active or waiting
    if (jobState === 'completed' || jobState === 'failed') return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load, jobState]);

  async function handleRetry(id) {
    setBusy(id);
    try {
      await api.post(`/api/admin/queue/jobs/${id}/retry`);
      addToast('Job di-retry', 'success');
      load();
    } catch (e) { addToast(e.message, 'error'); }
    finally { setBusy(null); }
  }

  async function handleRemove(id) {
    if (!confirm('Hapus job ini dari queue?')) return;
    setBusy(id);
    try {
      await api.delete(`/api/admin/queue/jobs/${id}`);
      addToast('Job dihapus', 'success');
      load();
    } catch (e) { addToast(e.message, 'error'); }
    finally { setBusy(null); }
  }

  if (loading && !stats) return <PageSkeleton />;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Provisioning Queue</h1>
          <p className={styles.pageSubtitle}>Monitor queue + per-node load + dead-letter jobs</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={load} style={{ gap: 6 }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 24 }}>
        <StatCard Icon={Hourglass}    value={stats?.queue?.waiting ?? '–'}    label="Waiting"        color="#94a3b8" />
        <StatCard Icon={Activity}     value={stats?.queue?.active ?? '–'}     label="Active"         color="#0ea5e9" />
        <StatCard Icon={Clock}        value={stats?.queue?.delayed ?? '–'}    label="Delayed"        color="#f59e0b" />
        <StatCard Icon={CheckCircle2} value={stats?.queue?.completed ?? '–'}  label="Completed"      color="#10b981" />
        <StatCard Icon={AlertTriangle} value={stats?.queue?.failed ?? '–'}    label="Failed"         color="#ef4444" />
        <StatCard Icon={AlertTriangle} value={stats?.failed24h ?? '–'}        label="Failed (24h)"   color="#dc2626" />
      </div>

      {/* Per-node load */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Per-Node Load (24 Jam)</h3>
        {nodesLoad.length === 0 ? (
          <p style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>Belum ada node terdaftar.</p>
        ) : (
          <ResponsiveTable
            data={nodesLoad}
            rowKey={(r) => r.node.id}
            columns={[
              {
                key: 'node', header: 'Node', primary: true,
                render: (r) => (
                  <>
                    <div style={{ fontWeight: 600 }}>{r.node.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>{r.node.hostname}</div>
                  </>
                ),
              },
              { key: 'health', header: 'Health', mobileHeader: true, render: (r) => <HealthCell node={r.node} /> },
              { key: 'type', header: 'Type', render: (r) => <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: '#e2e8f0', color: '#475569' }}>{r.node.type}</span> },
              { key: 'seller', header: 'Seller', cellStyle: { fontSize: 12 }, render: (r) => r.node.seller?.storeName || '—' },
              { key: 'resources', header: 'Resources', render: (r) => <ResourceCell node={r.node} /> },
              { key: 'concurrent', header: 'Concurrent', render: (r) => r.node.maxConcurrent },
              { key: 'rate', header: 'Rate Limit', render: (r) => `${r.node.rateLimitPerMinute}/min` },
              { key: 'inProgress', header: 'In Progress', render: (r) => <strong>{r.inProgress}</strong> },
              { key: 'done', header: 'Selesai (24h)', render: (r) => r.completed24h },
              { key: 'failed', header: 'Gagal (24h)', render: (r) => <span style={{ color: r.failed24h > 0 ? '#dc2626' : 'inherit', fontWeight: r.failed24h > 0 ? 700 : 400 }}>{r.failed24h}</span> },
              ...(canWrite ? [{
                key: 'action', header: 'Aksi', align: 'right', mobileFullWidth: true,
                render: (r) => (
                  <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                    <RecheckButton nodeId={r.node.id} onDone={load} />
                    <SyncButton nodeId={r.node.id} onDone={load} />
                    <button className="btn btn-sm btn-secondary" onClick={() => setEditingNode(r.node)} title="Edit konfigurasi node" style={{ gap: 4, padding: '4px 10px' }}><Pencil size={12} /></button>
                  </div>
                ),
              }] : []),
            ]}
          />
        )}
      </div>

      {/* Jobs */}
      <div className={styles.card}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
          <h3 className={styles.cardTitle}>Jobs</h3>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['active', 'waiting', 'delayed', 'failed', 'completed'].map((s) => (
              <button
                key={s}
                onClick={() => setJobState(s)}
                className="btn btn-sm"
                style={{
                  background: jobState === s ? 'var(--accent-primary)' : '#fff',
                  color: jobState === s ? '#fff' : 'var(--text-primary)',
                  border: jobState === s ? 'none' : '1px solid var(--border-color)',
                }}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {jobs.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Server size={48} strokeWidth={1.5} color="#94a3b8" /></div>
            <div className={styles.emptyTitle}>Tidak ada job {jobState}</div>
          </div>
        ) : (
          <ResponsiveTable
            data={jobs}
            rowKey={(j) => j.id}
            columns={[
              { key: 'job', header: 'Job', primary: true, cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 11 }, render: (j) => <span style={{ fontFamily: 'var(--font-mono)' }}>{j.id}</span> },
              { key: 'order', header: 'Order', cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (j) => j.data?.orderId?.slice(0, 8) },
              { key: 'node', header: 'Node', cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (j) => j.data?.nodeId?.slice(0, 8) },
              { key: 'attempts', header: 'Attempts', render: (j) => j.attemptsMade },
              {
                key: 'progress', header: 'Progress',
                render: (j) => typeof j.progress === 'number' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 100 }}>
                    <div style={{ flex: 1, minWidth: 60, height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ width: `${j.progress}%`, height: '100%', background: '#0d9488' }} />
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{j.progress}%</span>
                  </div>
                ) : '—',
              },
              { key: 'age', header: 'Age', cellStyle: { fontSize: 12, color: 'var(--text-tertiary)' }, render: (j) => j.timestamp ? `${Math.floor((Date.now() - j.timestamp) / 1000)}s ago` : '—' },
              { key: 'error', header: 'Error', cellStyle: { fontSize: 11, color: '#dc2626', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis' }, render: (j) => j.failedReason || '—' },
              ...(canWrite ? [{
                key: 'action', header: 'Aksi', align: 'right', mobileFullWidth: true,
                render: (j) => (
                  <>
                    {jobState === 'failed' && (
                      <button className="btn btn-sm btn-secondary" style={{ gap: 4 }} disabled={busy === j.id} onClick={() => handleRetry(j.id)}><Play size={12} /> Retry</button>
                    )}
                    <button className="btn btn-sm" style={{ color: '#b91c1c', marginLeft: 4 }} disabled={busy === j.id} onClick={() => handleRemove(j.id)}><Trash2 size={12} /></button>
                  </>
                ),
              }] : []),
            ]}
          />
        )}
      </div>

      {editingNode && (
        <AdminNodeEditModal
          node={editingNode}
          onClose={() => setEditingNode(null)}
          onSaved={() => { setEditingNode(null); load(); }}
        />
      )}
    </>
  );
}

// ============================================================================
// AdminNodeEditModal — override node config from admin perspective
// ============================================================================
function AdminNodeEditModal({ node, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: node.name || '',
    location: node.location || '',
    status: node.status || 'ACTIVE',
    maxConcurrent: node.maxConcurrent || 2,
    rateLimitPerMinute: node.rateLimitPerMinute || 5,
  });
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put(`/api/admin/queue/nodes/${node.id}`, {
        name: form.name,
        location: form.location || null,
        status: form.status,
        maxConcurrent: parseInt(form.maxConcurrent, 10),
        rateLimitPerMinute: parseInt(form.rateLimitPerMinute, 10),
      });
      addToast('Konfigurasi node tersimpan', 'success');
      onSaved();
    } catch (e) {
      addToast(e.message || 'Gagal menyimpan', 'error');
    } finally { setBusy(false); }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)',
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      paddingTop: 40, zIndex: 9000, backdropFilter: 'blur(2px)',
    }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: '#fff', borderRadius: 14, padding: 24,
        maxWidth: 520, width: '95%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 48px rgba(15,23,42,0.2)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Override Node — {node.name}</h3>
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              Admin dapat menyetel ulang config milik seller untuk governance marketplace.
            </p>
          </div>
          <button onClick={onClose} className="btn btn-sm btn-secondary" style={{ padding: '4px 8px' }}>
            <X size={14} />
          </button>
        </div>

        <form onSubmit={submit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 12 }}>
            <div className="form-group">
              <label className="form-label">Nama</label>
              <input className="form-input" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-input" value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Lokasi</label>
              <input className="form-input" value={form.location || ''}
                onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Max Concurrent</label>
              <input className="form-input" type="number" min={1} max={20}
                value={form.maxConcurrent}
                onChange={(e) => setForm({ ...form, maxConcurrent: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Rate Limit / menit</label>
              <input className="form-input" type="number" min={1} max={100}
                value={form.rateLimitPerMinute}
                onChange={(e) => setForm({ ...form, rateLimitPerMinute: e.target.value })} required />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan Override'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
