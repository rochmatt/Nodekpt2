'use client';

/**
 * Admin fraud monitoring console — two-tab view.
 *
 *   Signals: paginated list of FraudSignal rows with filters (kind, action,
 *            reviewed/un-reviewed) and a per-row "Mark Reviewed" action.
 *   Blocks:  manage the RiskBlock blocklist (IP, email, domain, phone prefix).
 *
 * Backed by /api/admin/fraud/* — caller must have fraud.read; mutations need
 * fraud.write. Permission gate enforced server-side.
 */

import { useEffect, useState } from 'react';
import { Shield, Trash2, AlertTriangle, Plus, Check, RefreshCw, BellRing, UserX, Activity } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';

const ACTION_STYLE = {
  ALLOW:     { bg: '#f0fdf4', color: '#166534', label: 'ALLOW' },
  FLAG:      { bg: '#fef3c7', color: '#854d0e', label: 'FLAG' },
  CHALLENGE: { bg: '#ffedd5', color: '#9a3412', label: 'CHALLENGE' },
  BLOCK:     { bg: '#fee2e2', color: '#991b1b', label: 'BLOCK' },
};

export default function AdminFraudPage() {
  const [tab, setTab] = useState('signals');

  return (
    <div className="flush-x-sm" style={{ padding: '24px 20px', maxWidth: 1200, margin: '0 auto' }}>
      <header style={{ marginBottom: 20 }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, margin: 0 }}>
          <Shield size={22} color="#0d9488" /> Fraud Detection
        </h1>
        <p style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
          Signals scored by risk engine + admin-managed blocklist.
        </p>
      </header>

      <StatsCards />

      <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid #e2e8f0' }}>
        <TabButton active={tab === 'signals'} onClick={() => setTab('signals')}>Signals</TabButton>
        <TabButton active={tab === 'blocks'} onClick={() => setTab('blocks')}>Blocklist</TabButton>
      </div>

      {tab === 'signals' ? <SignalsTab /> : <BlocksTab />}
    </div>
  );
}

function StatsCards() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    api.get('/api/admin/fraud/stats').then(setStats).catch(() => {});
  }, []);

  if (!stats) return null;

  const cards = [
    { Icon: Activity, color: '#0d9488', bg: '#f0fdfa', label: 'Signals 24h', value: Object.values(stats.last24h).reduce((a, b) => a + b, 0) },
    { Icon: BellRing, color: '#dc2626', bg: '#fee2e2', label: 'BLOCK 24h', value: stats.recentBlocks24h },
    { Icon: AlertTriangle, color: '#f59e0b', bg: '#fef3c7', label: 'Belum Direview (7h)', value: stats.unreviewed },
    { Icon: UserX, color: '#6366f1', bg: '#eef2ff', label: 'Auto-Suspend 24h', value: stats.autoSuspends24h },
  ];

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
      gap: 10, marginBottom: 18,
    }}>
      {cards.map((c, i) => (
        <div key={i} style={{
          background: '#fff', border: '1px solid #e2e8f0',
          borderRadius: 10, padding: 14,
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{
            width: 38, height: 38, borderRadius: 9,
            background: c.bg, color: c.color,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <c.Icon size={18} strokeWidth={2.2} />
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{c.value}</div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{c.label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function TabButton({ active, children, onClick }) {
  return (
    <button onClick={onClick} style={{
      background: 'transparent', border: 'none', padding: '10px 16px',
      fontSize: 13, fontWeight: 600,
      color: active ? '#0d9488' : '#64748b',
      borderBottom: `2px solid ${active ? '#0d9488' : 'transparent'}`,
      cursor: 'pointer', marginBottom: -1,
    }}>{children}</button>
  );
}

/* ---------- Signals ---------- */

function SignalsTab() {
  const [data, setData] = useState(null);
  const [filters, setFilters] = useState({ kind: '', action: '', unreviewed: false, page: 1 });
  const { addToast } = useToast();

  async function load() {
    try {
      const qs = new URLSearchParams();
      if (filters.kind) qs.set('kind', filters.kind);
      if (filters.action) qs.set('action', filters.action);
      if (filters.unreviewed) qs.set('unreviewed', '1');
      qs.set('page', String(filters.page));
      const d = await api.get(`/api/admin/fraud/signals?${qs.toString()}`);
      setData(d);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
  }

  useEffect(() => { load(); }, [filters]);

  async function review(id) {
    const note = window.prompt('Catatan review (opsional):') || '';
    try {
      await api.post(`/api/admin/fraud/signals/${id}/review`, { note });
      addToast('Ditandai sebagai sudah direview', 'success');
      load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
        <select value={filters.kind} onChange={(e) => setFilters({ ...filters, kind: e.target.value, page: 1 })} className="form-input" style={{ width: 'auto' }}>
          <option value="">Semua kind</option>
          <option value="REGISTER">REGISTER</option>
          <option value="LOGIN">LOGIN</option>
          <option value="ORDER">ORDER</option>
          <option value="PAYMENT">PAYMENT</option>
        </select>
        <select value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value, page: 1 })} className="form-input" style={{ width: 'auto' }}>
          <option value="">Semua action</option>
          <option value="ALLOW">ALLOW</option>
          <option value="FLAG">FLAG</option>
          <option value="CHALLENGE">CHALLENGE</option>
          <option value="BLOCK">BLOCK</option>
        </select>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
          <input type="checkbox" checked={filters.unreviewed} onChange={(e) => setFilters({ ...filters, unreviewed: e.target.checked, page: 1 })} />
          Belum direview
        </label>
        <button onClick={load} className="btn btn-sm btn-secondary" style={{ marginLeft: 'auto' }}>
          <RefreshCw size={12} /> Refresh
        </button>
      </div>

      {!data ? (
        <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
      ) : data.items.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Tidak ada signal yang cocok.</div>
      ) : (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
          {data.items.map((s) => (
            <SignalRow key={s.id} signal={s} onReview={() => review(s.id)} />
          ))}
        </div>
      )}

      {data && data.pagination.totalPages > 1 && (
        <div style={{ marginTop: 12, display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })} className="btn btn-sm btn-secondary">Prev</button>
          <span style={{ alignSelf: 'center', fontSize: 12 }}>
            Halaman {data.pagination.page} dari {data.pagination.totalPages}
          </span>
          <button disabled={filters.page >= data.pagination.totalPages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })} className="btn btn-sm btn-secondary">Next</button>
        </div>
      )}
    </>
  );
}

function SignalRow({ signal, onReview }) {
  const a = ACTION_STYLE[signal.action] || ACTION_STYLE.ALLOW;
  const reviewed = Boolean(signal.reviewedAt);

  return (
    // Wraps on a phone: the Review button drops under the details instead of squeezing
    // them into a ~75px column (the email was cut off).
    <div style={{
      padding: 14, borderBottom: '1px solid #f1f5f9',
      display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap',
      background: reviewed ? '#f8fafc' : '#fff',
    }}>
      <div style={{
        background: a.bg, color: a.color,
        padding: '4px 10px', borderRadius: 6,
        fontSize: 10, fontWeight: 800, letterSpacing: 0.5,
        flexShrink: 0, minWidth: 70, textAlign: 'center',
      }}>{a.label}</div>

      <div style={{ flex: '1 1 180px', minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{signal.kind}</span>
          <span style={{ fontSize: 12, color: '#64748b' }}>· score {signal.score}</span>
          {signal.user && (
            <span style={{ fontSize: 12, color: '#64748b', minWidth: 0, overflowWrap: 'anywhere' }}>
              · <strong>{signal.user.email}</strong>
            </span>
          )}
          {!signal.user && (
            <span style={{ fontSize: 12, color: '#64748b' }}>
              · {signal.subject}
            </span>
          )}
          <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 'auto' }}>
            {new Date(signal.createdAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' })}
          </span>
        </div>

        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
          IP: <code>{signal.ip || '—'}</code>
        </div>

        {Array.isArray(signal.signals) && signal.signals.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
            {signal.signals.map((sig, i) => (
              <span key={i} style={{
                background: '#f1f5f9', color: '#475569',
                fontSize: 10, padding: '2px 8px', borderRadius: 999,
              }} title={sig.detail || ''}>
                {sig.code} +{sig.weight}
              </span>
            ))}
          </div>
        )}

        {reviewed && (
          <div style={{ fontSize: 11, color: '#16a34a', marginTop: 6 }}>
            ✓ Direview {new Date(signal.reviewedAt).toLocaleString('id-ID')}
            {signal.reviewNote && <span>: {signal.reviewNote}</span>}
          </div>
        )}
      </div>

      {!reviewed && (
        <button
          onClick={onReview}
          className="btn btn-sm btn-primary"
          style={{ flexShrink: 0, marginLeft: 'auto' }}
        >
          <Check size={12} /> Review
        </button>
      )}
    </div>
  );
}

/* ---------- Blocks ---------- */

function BlocksTab() {
  const [blocks, setBlocks] = useState([]);
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState({ kind: 'IP', value: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();

  async function load() {
    try {
      const qs = filter ? `?kind=${filter}` : '';
      const d = await api.get(`/api/admin/fraud/blocks${qs}`);
      setBlocks(d.blocks);
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  useEffect(() => { load(); }, [filter]);

  async function addBlock(e) {
    e.preventDefault();
    if (!form.value.trim()) return;
    setBusy(true);
    try {
      await api.post('/api/admin/fraud/blocks', form);
      addToast('Block ditambahkan', 'success');
      setForm({ kind: form.kind, value: '', reason: '' });
      load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }

  async function remove(id) {
    if (!confirm('Hapus block ini?')) return;
    try {
      await api.delete(`/api/admin/fraud/blocks/${id}`);
      addToast('Block dihapus', 'success');
      load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  return (
    <>
      <form onSubmit={addBlock} style={{
        background: '#fff', border: '1px solid #e2e8f0',
        borderRadius: 10, padding: 14, marginBottom: 14,
        display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap',
      }}>
        <div style={{ flex: '0 0 140px' }}>
          <label style={labelStyle}>Kind</label>
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className="form-input">
            <option value="IP">IP</option>
            <option value="EMAIL">EMAIL</option>
            <option value="EMAIL_DOMAIN">EMAIL_DOMAIN</option>
            <option value="PHONE_PREFIX">PHONE_PREFIX</option>
          </select>
        </div>
        <div style={{ flex: '1 1 200px' }}>
          <label style={labelStyle}>Value</label>
          <input
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            placeholder={form.kind === 'IP' ? '203.0.113.42' : form.kind === 'EMAIL_DOMAIN' ? 'guerrillamail.com' : form.kind === 'PHONE_PREFIX' ? '+6285555' : 'abuser@example.com'}
            className="form-input"
            style={{ fontFamily: 'var(--font-mono)' }}
          />
        </div>
        <div style={{ flex: '1 1 200px' }}>
          <label style={labelStyle}>Alasan (opsional)</label>
          <input
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            className="form-input"
            placeholder="Spam abuse, dll."
          />
        </div>
        <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
          <Plus size={12} /> Tambah Block
        </button>
      </form>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="form-input" style={{ width: 'auto' }}>
          <option value="">Semua jenis</option>
          <option value="IP">IP</option>
          <option value="EMAIL">EMAIL</option>
          <option value="EMAIL_DOMAIN">EMAIL_DOMAIN</option>
          <option value="PHONE_PREFIX">PHONE_PREFIX</option>
        </select>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
        {blocks.length === 0 ? (
          <div style={{ padding: 30, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Belum ada block.</div>
        ) : blocks.map((b) => (
          <div key={b.id} style={{
            padding: '12px 16px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
          }}>
            <span style={{
              background: '#f1f5f9', color: '#475569',
              fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 700,
              minWidth: 110, textAlign: 'center',
            }}>{b.kind}</span>
            <code style={{ fontSize: 13, color: '#0f172a', fontFamily: 'var(--font-mono)' }}>{b.value}</code>
            {b.reason && <span style={{ fontSize: 11, color: '#64748b' }}>· {b.reason}</span>}
            {b.expiresAt && (
              <span style={{ fontSize: 11, color: '#94a3b8' }}>
                · expires {new Date(b.expiresAt).toLocaleDateString('id-ID')}
              </span>
            )}
            <button
              onClick={() => remove(b.id)}
              style={{
                marginLeft: 'auto',
                background: 'transparent', border: 'none',
                color: '#dc2626', cursor: 'pointer', padding: 4,
              }}
              title="Hapus"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

const labelStyle = {
  display: 'block', fontSize: 11, fontWeight: 600,
  color: '#64748b', marginBottom: 4, letterSpacing: 0.4,
};
