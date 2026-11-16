'use client';

/**
 * Admin Kimsufi (OVH) — Phase-A scaffold. Shows config/status + counts and
 * guides the admin to fill in OVH credentials. The live catalogue/order/cancel
 * UI lands once the OVH API integration phase is built.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Server, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api';

export default function AdminKimsufiPage() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => api.get('/api/admin/kimsufi/status').then(setStatus).catch(() => setStatus(null)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>;

  const configured = !!status?.configured;
  const enabled = !!status?.enabled;

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Server size={22} color="#0d9488" /> Kimsufi (OVH) Servers
        </h1>
        <button className="btn btn-secondary btn-sm" onClick={() => { setLoading(true); load(); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div style={{ padding: 16, borderRadius: 12, border: `1px solid ${configured ? '#bbf7d0' : '#fde68a'}`, background: configured ? '#f0fdf4' : '#fffbeb', marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          {configured
            ? <CheckCircle2 size={20} color="#16a34a" style={{ flexShrink: 0, marginTop: 2 }} />
            : <AlertTriangle size={20} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />}
          <div>
            <div style={{ fontWeight: 700, color: configured ? '#166534' : '#92400e' }}>
              {configured ? (enabled ? 'Kimsufi aktif' : 'Kredensial OK — master switch masih OFF') : 'Belum dikonfigurasi'}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, color: configured ? '#15803d' : '#78350f', lineHeight: 1.5 }}>
              {configured
                ? 'Integrasi katalog & order OVH diaktifkan di fase berikutnya. Untuk sekarang panel ini menampilkan status + data tersimpan.'
                : <>Isi <strong>OVH Application Key, Application Secret & Consumer Key</strong> di <Link href="/admin/settings" style={{ color: '#0d9488', fontWeight: 600 }}>Settings → Kimsufi (OVH)</Link> (dari api.ovh.com/createApp), lalu nyalakan master switch. Stack ini ditagih <strong>per bulan</strong> (beda dari Hetzner yang per jam).</>}
            </p>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginBottom: 18 }}>
        <StatCard label="Reselling" value={enabled ? 'AKTIF' : 'OFF'} />
        <StatCard label="Kredensial OVH" value={configured ? '✓' : '—'} />
        <StatCard label="Mode order" value={status?.liveOrders ? 'REAL' : 'Dry-run'} />
        <StatCard label="Endpoint" value={status?.endpoint || '—'} />
        <StatCard label="Katalog tersedia" value={status?.counts?.availableCatalog ?? 0} />
        <StatCard label="Server aktif" value={status?.counts?.activeServers ?? 0} />
        <StatCard label="Gagal" value={status?.counts?.failedServers ?? 0} sub={`margin ${status?.pricing?.marginPercent ?? '—'}% · pajak ${status?.pricing?.feePercent ?? '—'}%`} />
      </div>

      <p style={{ fontSize: 13, color: '#64748b' }}>
        Kredensial & margin diatur di <Link href="/admin/settings" style={{ color: '#0d9488' }}>Settings → Kimsufi (OVH)</Link>. Billing <strong>per bulan</strong> (lewat sistem langganan), bukan per jam seperti Hetzner.
      </p>
    </div>
  );
}

function StatCard({ label, value, sub }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
      <div style={{ fontSize: 12, color: '#64748b' }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}
