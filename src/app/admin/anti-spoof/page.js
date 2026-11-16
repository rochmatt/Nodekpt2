'use client';

import { useCallback, useEffect, useState } from 'react';
import { Shield, ShieldAlert, ShieldCheck, RefreshCw, Play, Lock, AlertTriangle, Ban } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';

const REASON_LABEL = {
  firewall_disabled: 'VM firewall dimatikan',
  ipset_missing: 'IPSet "nodekpt-allowed" hilang',
  ipset_entry_missing: 'Expected IP tidak ada di IPSet',
  ipset_extra_entries: 'Ada IP asing di IPSet',
  rule_missing: 'Anti-spoof DROP rule hilang',
};

export default function AdminAntiSpoofPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null);
  const [bulkRunning, setBulkRunning] = useState(false);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/admin/anti-spoof/compliance');
      setData(r);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function enforce(vpsId) {
    setActing(vpsId);
    try {
      const r = await api.post(`/api/admin/vps/${vpsId}/anti-spoof/enforce`, {});
      addToast(r.ok ? 'Anti-spoof re-applied' : ('Gagal: ' + r.error), r.ok ? 'success' : 'error');
      await load();
    } catch (e) { addToast(e.message || 'Gagal enforce', 'error'); }
    finally { setActing(null); }
  }

  async function unsuspend(vpsId) {
    if (!confirm('Unsuspend VPS ini? Pastikan situasi keamanan sudah diverifikasi.')) return;
    setActing(vpsId);
    try {
      const r = await api.post(`/api/admin/vps/${vpsId}/anti-spoof/unsuspend`, {});
      addToast(r.ok ? 'VPS unsuspended' : 'Gagal', r.ok ? 'success' : 'error');
      await load();
    } catch (e) { addToast(e.message || 'Gagal unsuspend', 'error'); }
    finally { setActing(null); }
  }

  async function enforceAll() {
    if (!confirm('Bulk enforce anti-spoof ke SEMUA VPS RUNNING/STOPPED? Operasi cukup berat.')) return;
    setBulkRunning(true);
    try {
      const r = await api.post('/api/admin/anti-spoof/enforce-all', {});
      addToast(`Selesai: ok=${r.ok} fail=${r.fail} total=${r.total}`, 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBulkRunning(false); }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Memuat…</div>;
  if (!data) return <div style={{ padding: 40, color: '#ef4444' }}>Gagal memuat data.</div>;

  const s = data.summary;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Anti-Spoofing Security</h1>
          <p className={styles.pageSubtitle}>
            Proteksi network layer 2/3 — kunci VM hanya bisa kirim/terima paket dari IP yang dialokasikan marketplace
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button onClick={enforceAll} disabled={bulkRunning} className="btn btn-sm"
            style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <Lock size={14} /> {bulkRunning ? 'Running…' : 'Enforce All'}
          </button>
        </div>
      </div>

      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}><Shield size={18} /></div>
          <div className={styles.statValue}>{s.runningTotal}</div>
          <div className={styles.statLabel}>VPS Running</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#047857' }}><ShieldCheck size={18} /></div>
          <div className={styles.statValue}>{s.firewallEnabled}</div>
          <div className={styles.statLabel}>Firewall Enabled</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fef3c7', color: '#92400e' }}><AlertTriangle size={18} /></div>
          <div className={styles.statValue}>{s.unprotected}</div>
          <div className={styles.statLabel}>Unprotected</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fee2e2', color: '#b91c1c' }}><ShieldAlert size={18} /></div>
          <div className={styles.statValue}>{s.driftDetected}</div>
          <div className={styles.statLabel}>Drift Detected</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fee2e2', color: '#b91c1c' }}><Ban size={18} /></div>
          <div className={styles.statValue}>{s.suspendedForSecurity}</div>
          <div className={styles.statLabel}>Suspended (Security)</div>
        </div>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          VPS dengan Drift / Suspended Karena Security
        </h3>
        {data.driftList.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>🛡</div>
            <div className={styles.emptyTitle}>Semua VPS Aman</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Tidak ada drift terdeteksi. Anti-spoof firewall aktif di semua VPS yang ter-protect.
            </div>
          </div>
        ) : (
          <ResponsiveTable
            data={data.driftList}
            rowKey={(v) => v.vpsId}
            columns={[
              { key: 'hostname', header: 'Hostname', primary: true, cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (v) => <span style={{ fontFamily: 'var(--font-mono)' }}>{v.hostname || v.vpsId.slice(0, 8)}</span> },
              {
                key: 'status', header: 'Status', mobileHeader: true,
                render: (v) => {
                  const isSuspended = v.suspendReason === 'SECURITY_DRIFT';
                  return <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999, background: isSuspended ? '#fee2e2' : '#fef3c7', color: isSuspended ? '#991b1b' : '#92400e' }}>{isSuspended ? 'SUSPENDED' : v.status}</span>;
                },
              },
              { key: 'ip', header: 'IP', cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (v) => v.ipAddress || '-' },
              { key: 'node', header: 'Node', cellStyle: { fontSize: 12, color: '#64748b' }, render: (v) => v.nodeName || '-' },
              { key: 'buyer', header: 'Buyer', render: (v) => v.buyerName || '-' },
              { key: 'drift', header: 'Drift Reason', cellStyle: { fontSize: 11, color: '#dc2626', maxWidth: 220 }, render: (v) => v.firewallDriftReason ? (REASON_LABEL[v.firewallDriftReason.split(',')[0]?.trim()] || v.firewallDriftReason) : '-' },
              { key: 'audit', header: 'Last Audit', cellStyle: { fontSize: 11, color: '#64748b' }, render: (v) => v.firewallLastAuditAt ? new Date(v.firewallLastAuditAt).toLocaleString('id-ID') : 'never' },
              {
                key: 'action', header: 'Aksi', align: 'right', mobileFullWidth: true,
                render: (v) => {
                  const isSuspended = v.suspendReason === 'SECURITY_DRIFT';
                  return (
                    <>
                      <button onClick={() => enforce(v.vpsId)} disabled={acting === v.vpsId} className="btn btn-sm" style={{ background: '#0d9488', color: '#fff', marginRight: 4 }}><Lock size={11} /> Re-enforce</button>
                      {isSuspended && (
                        <button onClick={() => unsuspend(v.vpsId)} disabled={acting === v.vpsId} className="btn btn-sm" style={{ background: '#f59e0b', color: '#fff' }}><Play size={11} /> Unsuspend</button>
                      )}
                    </>
                  );
                },
              },
            ]}
          />
        )}
      </div>

      <div style={{
        marginTop: 12, padding: 12, background: '#eff6ff',
        border: '1px solid #bfdbfe', borderRadius: 8, fontSize: 12, color: '#1e40af',
      }}>
        <Shield size={14} style={{ display: 'inline', marginRight: 6 }} />
        <strong>Strict mode:</strong> Worker audit tiap 30 menit. Saat drift terdeteksi → otomatis re-enforce + SUSPEND VPS
        + email admin + audit log. Buyer harus hubungi support / admin untuk unsuspend.
      </div>
    </>
  );
}
