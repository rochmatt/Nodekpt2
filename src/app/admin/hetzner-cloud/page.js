'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Cloud, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ProviderTransactionsPanel from '../../components/ProviderTransactionsPanel';
import historyStyles from '../../components/providerTransactions.module.css';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const TEAL = '#0d9488';

const STATUS_COLOR = {
  ACTIVE: '#16a34a', PROVISIONING: '#0891b2', ORDERING: '#ca8a04',
  SUSPENDED: '#ea580c', FAILED: '#dc2626', CANCELLED: '#64748b',
};

function Stat({ label, value, sub }) {
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', background: '#fff', minWidth: 150 }}>
      <div style={{ fontSize: 12, color: '#64748b' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
    </div>
  );
}

export default function AdminHetznerCloudPage() {
  const [tab, setTab] = useState('servers');
  const { addToast } = useToast();
  const [status, setStatus] = useState(null);
  const [servers, setServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(null); // { id, refund }
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const [s, srv] = await Promise.all([
        api.get('/api/admin/hetzner-cloud/status'),
        api.get('/api/admin/hetzner-cloud/servers'),
      ]);
      setStatus(s); setServers(srv.servers || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const doSync = async () => {
    setSyncing(true);
    try {
      const r = await api.post('/api/admin/hetzner-cloud/sync', {});
      addToast(`Katalog tersinkron: ${r.plans} plan (${r.types} type)`, 'success');
      await load();
    } catch (e) { addToast(e.message || 'Sync gagal', 'error'); }
    finally { setSyncing(false); }
  };

  const doCancel = async (id, refund) => {
    setBusy(id);
    try {
      const r = await api.post(`/api/admin/hetzner-cloud/servers/${id}/cancel`, { refund });
      addToast(`Server di-cancel${r.refunded ? ` + refund ${rupiah(r.refunded)}` : ''}`, 'success');
      setConfirmCancel(null);
      await load();
    } catch (e) { addToast(e.message || 'Cancel gagal', 'error'); }
    finally { setBusy(null); }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>;

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0 }}>
          <Cloud size={24} color={TEAL} /> Hetzner Cloud VPS
        </h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={doSync} disabled={syncing}>
            <RefreshCw size={14} style={{ animation: syncing ? 'spin 0.8s linear infinite' : 'none' }} /> {syncing ? 'Sync…' : 'Sync katalog'}
          </button>
          <Link href="/admin/settings?category=hetznerCloud" className="btn btn-primary btn-sm">Settings</Link>
        </div>
      </div>

      <nav className={historyStyles.tabs} aria-label="Tampilan Hetzner Cloud">
        <button type="button" className={`${historyStyles.tab} ${tab === 'servers' ? historyStyles.activeTab : ''}`} aria-pressed={tab === 'servers'} onClick={() => setTab('servers')}>Daftar server</button>
        <button type="button" className={`${historyStyles.tab} ${tab === 'transactions' ? historyStyles.activeTab : ''}`} aria-pressed={tab === 'transactions'} onClick={() => setTab('transactions')}>Riwayat Transaksi</button>
      </nav>
      {tab === 'transactions' && <ProviderTransactionsPanel provider="hetzner-cloud"/>}
      <div hidden={tab !== 'servers'}>
      {status && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
          <Stat label="Status" value={status.enabled ? (status.liveOrders ? 'LIVE' : 'Dry-run') : 'OFF'}
            sub={status.tokenConfigured ? 'Token terpasang' : 'Token belum diisi'} />
          <Stat label="Plan tersedia" value={status.planCount} sub={`${status.regionCount} region`} />
          <Stat label="Server aktif" value={status.activeServers} sub={`${status.failedServers} failed`} />
          <Stat label="Margin" value={`${status.marginPercent}%`} sub={`fee ${status.feePercent}%`} />
          <Stat label="Sync terakhir" value={status.lastSyncAt ? new Date(status.lastSyncAt).toLocaleString('id-ID') : '—'} />
        </div>
      )}

      <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, background: '#fff', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b' }}>
              {['Order', 'Buyer', 'Plan', 'Region', 'IP', 'Status', 'Rp/jam', 'Aksi'].map((h) => (
                <th key={h} style={{ padding: '10px 12px', fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {servers.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>Belum ada order.</td></tr>
            ) : servers.map((s) => (
              <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '10px 12px', fontWeight: 600, color: '#0f172a' }}>{s.orderNumber || s.id.slice(0, 8)}</td>
                <td style={{ padding: '10px 12px', color: '#475569' }}>{s.buyerEmail || '—'}</td>
                <td style={{ padding: '10px 12px' }}>{s.serverType}{s.hcloudId ? ` · #${s.hcloudId}` : ''}</td>
                <td style={{ padding: '10px 12px', textTransform: 'uppercase' }}>{s.location}</td>
                <td style={{ padding: '10px 12px' }}><code>{s.ip || '—'}</code></td>
                <td style={{ padding: '10px 12px' }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: STATUS_COLOR[s.status] || '#475569', background: `${STATUS_COLOR[s.status] || '#475569'}14`, padding: '3px 9px', borderRadius: 999 }}>{s.status}</span>
                  {s.lastError && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.lastError}>{s.lastError}</div>}
                </td>
                <td style={{ padding: '10px 12px' }}>{rupiah(s.hourlyRateIdr)}</td>
                <td style={{ padding: '10px 12px' }}>
                  {['ORDERING', 'PROVISIONING', 'ACTIVE', 'SUSPENDED'].includes(s.status) && (
                    confirmCancel?.id === s.id ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn btn-sm" disabled={busy === s.id} onClick={() => doCancel(s.id, false)} style={{ background: '#dc2626', color: '#fff', border: 'none' }}>Cancel</button>
                        <button className="btn btn-sm" disabled={busy === s.id} onClick={() => doCancel(s.id, true)} style={{ background: '#b91c1c', color: '#fff', border: 'none' }}>Cancel + Refund</button>
                        <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => setConfirmCancel(null)}>Batal</button>
                      </div>
                    ) : (
                      <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => setConfirmCancel({ id: s.id })}>Cancel…</button>
                    )
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
