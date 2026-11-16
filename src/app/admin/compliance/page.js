'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';

const REASON_LABEL = {
  no_schedule: 'Belum ada jadwal backup',
  frequency_too_low: 'Frekuensi backup di bawah minimum',
  retain_count_low: 'Slot backup kurang dari minimum',
  retain_days_low: 'Retain days kurang dari minimum',
  warm_tier_missing: 'Warm tier storage belum dikonfigurasi node',
};

export default function ComplianceDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/admin/compliance');
      setData(r);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Memuat…</div>;
  if (!data) return <div style={{ padding: 40, color: '#ef4444' }}>Gagal memuat data.</div>;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Backup Compliance</h1>
          <p className={styles.pageSubtitle}>VPS yang tidak comply dengan backup policy yang di-assign ke paketnya</p>
        </div>
        <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}><ShieldCheck size={18} /></div>
          <div className={styles.statValue}>{data.totalMandated}</div>
          <div className={styles.statLabel}>VPS Mandated</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#047857' }}><CheckCircle2 size={18} /></div>
          <div className={styles.statValue}>{data.compliantCount}</div>
          <div className={styles.statLabel}>Compliant</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fee2e2', color: '#b91c1c' }}><ShieldAlert size={18} /></div>
          <div className={styles.statValue}>{data.nonCompliantCount}</div>
          <div className={styles.statLabel}>Non-Compliant</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#f3e8ff', color: '#7c3aed' }}><AlertTriangle size={18} /></div>
          <div className={styles.statValue}>{data.compliancePct}%</div>
          <div className={styles.statLabel}>Compliance Rate</div>
        </div>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>VPS Non-Compliant ({data.items?.length || 0})</h3>
        {(!data.items || data.items.length === 0) ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>✅</div>
            <div className={styles.emptyTitle}>Semua VPS Compliant!</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Bagus. Semua VPS yang di-assign policy memenuhi syarat backup.
            </div>
          </div>
        ) : (
          <ResponsiveTable
            data={data.items}
            rowKey={(v) => v.vpsId}
            columns={[
              { key: 'hostname', header: 'Hostname', primary: true, cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 12 }, render: (v) => <span style={{ fontFamily: 'var(--font-mono)' }}>{v.hostname || v.vpsId.slice(0, 8)}</span> },
              { key: 'policy', header: 'Policy', mobileHeader: true, render: (v) => <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999, background: '#f3e8ff', color: '#7c3aed' }}>{v.policy}</span> },
              { key: 'node', header: 'Node', cellStyle: { fontSize: 12, color: '#64748b' }, render: (v) => v.nodeName },
              {
                key: 'issue', header: 'Issue',
                render: (v) => (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12 }}>
                    {v.reasons.map((r, i) => <li key={i} style={{ color: '#dc2626' }}>{REASON_LABEL[r.code] || r.message}</li>)}
                  </ul>
                ),
              },
              {
                key: 'action', header: 'Aksi', align: 'right', mobileFullWidth: true,
                render: (v) => <Link href={`/admin/orders?vpsId=${v.vpsId}`} className="btn btn-sm" style={{ background: '#3b82f6', color: '#fff', fontSize: 11 }}>Detail</Link>,
              },
            ]}
          />
        )}
      </div>

      <div style={{
        marginTop: 12, padding: 12, background: '#fffbeb',
        border: '1px solid #fde68a', borderRadius: 8, fontSize: 12, color: '#92400e',
      }}>
        <AlertTriangle size={14} style={{ display: 'inline', marginRight: 6 }} />
        <strong>Soft enforcement:</strong> Sistem hanya menampilkan non-compliance, tidak auto-fix.
        Untuk membantu buyer comply, hubungi seller terkait warm/cold tier yang missing, atau buka tiket support.
      </div>
    </>
  );
}
