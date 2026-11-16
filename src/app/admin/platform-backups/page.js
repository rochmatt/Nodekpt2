'use client';

/**
 * Admin page for platform-level backups (DB, uploads, config, source → R2).
 * Distinct from /admin/backups, which manages per-VPS hypervisor snapshots.
 *
 * Capabilities:
 *   - Table of all backup entries (newest first), grouped visually by tier
 *   - "Backup Now" button — triggers POST /run on the backend
 *   - Per-row Download (presigned R2 URL) + Delete
 *   - Retention sweep button
 */

import { useCallback, useEffect, useState } from 'react';
import { HardDriveDownload, Play, Download, Trash2, Database, FolderArchive, KeyRound, FileCode2, Lock, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

function fmtBytes(n) {
  const b = Number(n || 0);
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
  if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB';
  return (b / 1073741824).toFixed(2) + ' GB';
}

const TYPE_META = {
  database: { Icon: Database,     label: 'Database',  desc: 'PostgreSQL dump (pg_dump)' },
  uploads:  { Icon: FolderArchive, label: 'Uploads',  desc: 'Folder uploads/' },
  config:   { Icon: KeyRound,     label: 'Config',    desc: '.env + ecosystem (encrypted)' },
  source:   { Icon: FileCode2,    label: 'Source',    desc: 'frontend/ + backend/' },
};

const TIER_META = {
  daily:   { bg: '#eff6ff', fg: '#1e40af', label: 'Daily' },
  weekly:  { bg: '#f0fdf4', fg: '#166534', label: 'Weekly' },
  monthly: { bg: '#fef3c7', fg: '#92400e', label: 'Monthly' },
};

const STATUS_META = {
  PENDING: { bg: '#fef3c7', fg: '#92400e' },
  READY:   { bg: '#d1fae5', fg: '#065f46' },
  FAILED:  { bg: '#fee2e2', fg: '#991b1b' },
};

export default function AdminPlatformBackupsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    try {
      const d = await api.get('/api/admin/platform-backups');
      setData(d);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function runNow() {
    if (!confirm('Jalankan backup sekarang? Proses bisa beberapa menit.')) return;
    setBusy('run');
    try {
      const r = await api.post('/api/admin/platform-backups/run', { force: true });
      const ok = (r.results || []).filter((x) => x.ok).length;
      const fail = (r.results || []).length - ok;
      addToast(`Backup selesai: ${ok} ok${fail ? `, ${fail} gagal` : ''}`, fail ? 'error' : 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Backup gagal', 'error');
    } finally { setBusy(null); }
  }

  async function download(id) {
    setBusy('dl-' + id);
    try {
      const r = await api.get(`/api/admin/platform-backups/${id}/download`);
      // Open in a new tab so the browser starts the download via the presigned URL.
      window.open(r.url, '_blank');
    } catch (e) {
      addToast(e.message || 'Gagal generate download URL', 'error');
    } finally { setBusy(null); }
  }

  async function del(id) {
    if (!confirm('Hapus backup ini secara permanen? File di R2 juga akan dihapus kalau tidak ada entry lain yang reference.')) return;
    setBusy('del-' + id);
    try {
      await api.delete(`/api/admin/platform-backups/${id}`);
      addToast('Backup dihapus', 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal hapus', 'error');
    } finally { setBusy(null); }
  }

  async function sweep() {
    if (!confirm('Jalankan retention sweep? Akan hapus semua entry yang sudah expired (per kebijakan retensi).')) return;
    setBusy('sweep');
    try {
      const r = await api.post('/api/admin/platform-backups/sweep', {});
      addToast(`Sweep: ${r.deletedRows || 0} entry, ${r.deletedObjects || 0} object dihapus`, 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Sweep gagal', 'error');
    } finally { setBusy(null); }
  }

  if (loading) return <PageSkeleton />;

  const r2Configured = !!data?.r2Configured;
  const backups = data?.backups || [];

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <HardDriveDownload size={24} color="#0d9488" /> Platform Backup
        </h1>
        <p className={styles.pageSubtitle}>
          Backup database, uploads, config, dan source ke Cloudflare R2. Daily 7 hari + Weekly 4 minggu + Monthly 12 bulan.
        </p>
      </div>

      {!r2Configured && (
        <div style={{
          background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 9,
          padding: '12px 16px', marginBottom: 16,
          display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#78350f',
        }}>
          <AlertCircle size={18} color="#b45309" style={{ flexShrink: 0 }} />
          <div>
            <strong>R2 belum dikonfigurasi.</strong>{' '}
            Backup tidak bisa jalan. Isi credentials di <a href="/admin/settings?category=storage" style={{ color: '#b45309', textDecoration: 'underline', fontWeight: 600 }}>Settings → Storage</a>.
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={runNow} disabled={busy === 'run' || !r2Configured}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Play size={15} /> {busy === 'run' ? 'Memproses…' : 'Backup Sekarang'}
        </button>
        <button className="btn btn-secondary" onClick={load} disabled={!!busy}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={15} /> Refresh
        </button>
        <button className="btn btn-secondary" onClick={sweep} disabled={busy === 'sweep'}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Trash2 size={15} /> {busy === 'sweep' ? 'Menyapu…' : 'Retention Sweep'}
        </button>
      </div>

      {/* Type overview cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 20 }}>
        {Object.entries(TYPE_META).map(([key, m]) => {
          const count = backups.filter((b) => b.type === key && b.status === 'READY').length;
          const latest = backups.find((b) => b.type === key && b.status === 'READY');
          const M = m.Icon;
          return (
            <div key={key} className={styles.card} style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <M size={18} color="#6b7280" />
                <strong style={{ fontSize: 14 }}>{m.label}</strong>
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 8 }}>{m.desc}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>{count}</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                {latest ? `Terbaru: ${new Date(latest.createdAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}` : 'Belum ada'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Backups table */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Semua Backup ({backups.length})</h3>
        {backups.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
            <HardDriveDownload size={40} color="#cbd5e1" />
            <div style={{ marginTop: 10, fontSize: 14 }}>Belum ada backup.</div>
            <div style={{ fontSize: 12 }}>Klik "Backup Sekarang" untuk menjalankan pertama kali.</div>
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Tier</th>
                  <th>Size</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Expires</th>
                  <th>R2 Key</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((b) => {
                  const meta = TYPE_META[b.type] || { Icon: HardDriveDownload, label: b.type };
                  const tierMeta = TIER_META[b.tier] || { bg: '#e2e8f0', fg: '#475569', label: b.tier };
                  const statMeta = STATUS_META[b.status] || { bg: '#e2e8f0', fg: '#475569' };
                  const M = meta.Icon;
                  return (
                    <tr key={b.id}>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                          <M size={14} color="#6b7280" /> {meta.label}
                          {b.encrypted && <Lock size={11} color="#94a3b8" title="Encrypted" />}
                        </span>
                      </td>
                      <td>
                        <span style={{ padding: '2px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, background: tierMeta.bg, color: tierMeta.fg }}>
                          {tierMeta.label}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{fmtBytes(b.sizeBytes)}</td>
                      <td>
                        <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 700, borderRadius: 999, background: statMeta.bg, color: statMeta.fg }}>
                          {b.status}
                        </span>
                      </td>
                      <td style={{ fontSize: 12 }}>{new Date(b.createdAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td style={{ fontSize: 12, color: '#94a3b8' }}>
                        {b.expiresAt ? new Date(b.expiresAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: '#64748b', maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {b.r2Key}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button className="btn btn-secondary btn-sm"
                          disabled={busy === 'dl-' + b.id || b.status !== 'READY'}
                          onClick={() => download(b.id)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 4 }}
                          title="Download via presigned URL (15 menit)">
                          <Download size={12} />
                        </button>
                        <button className="btn btn-sm"
                          disabled={busy === 'del-' + b.id}
                          onClick={() => del(b.id)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' }}
                          title="Hapus permanen">
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 12, lineHeight: 1.5 }}>
        Backup harian otomatis berjalan via worker maintenance. Config tarball selalu di-encrypt dengan <code>NODE_CREDS_KEY</code> sebelum upload.
        Download URL berlaku 15 menit (presigned).
      </p>
    </>
  );
}
