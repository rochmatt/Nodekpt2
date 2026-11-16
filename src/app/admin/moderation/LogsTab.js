'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

const ACTIONS = ['ALLOW', 'REDACT', 'HOLD', 'BLOCK'];
const SURFACES = ['CHAT', 'REVIEW', 'PRODUCT', 'PROFILE', 'USERNAME'];

const ACTION_COLOR = {
  ALLOW:  { bg: '#dcfce7', fg: '#166534' },
  REDACT: { bg: '#e0e7ff', fg: '#3730a3' },
  HOLD:   { bg: '#fef3c7', fg: '#92400e' },
  BLOCK:  { bg: '#fee2e2', fg: '#991b1b' },
};

export default function LogsTab() {
  const { addToast } = useToast();
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState({ surface: '', action: '', userId: '' });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(filter).forEach(([k, v]) => { if (v) qs.set(k, v); });
      const r = await api.get(`/api/admin/moderation/logs?${qs}`);
      setLogs(r.logs || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [filter, addToast]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <select className="form-input" style={{ maxWidth: 140 }} value={filter.surface} onChange={(e) => setFilter({ ...filter, surface: e.target.value })}>
          <option value="">Semua surface</option>
          {SURFACES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="form-input" style={{ maxWidth: 140 }} value={filter.action} onChange={(e) => setFilter({ ...filter, action: e.target.value })}>
          <option value="">Semua action</option>
          {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <input className="form-input" style={{ maxWidth: 260 }} placeholder="Filter user ID" value={filter.userId} onChange={(e) => setFilter({ ...filter, userId: e.target.value })} />
        <span style={{ marginLeft: 'auto', alignSelf: 'center', fontSize: 12, color: 'var(--text-muted)' }}>{logs.length} log</span>
      </div>

      {loading ? <div className="spinner" /> : logs.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 30 }}>Tidak ada log dengan filter ini.</p>
      ) : (
        <div style={{ overflow: 'auto', border: '1px solid var(--border)', borderRadius: 7 }}>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                <th style={{ padding: '8px 12px' }}>Time</th>
                <th style={{ padding: '8px 12px' }}>User</th>
                <th style={{ padding: '8px 12px' }}>Surface</th>
                <th style={{ padding: '8px 12px' }}>Action</th>
                <th style={{ padding: '8px 12px' }}>Hits</th>
                <th style={{ padding: '8px 12px' }}>Snippet</th>
                <th style={{ padding: '8px 12px' }}>IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => {
                const c = ACTION_COLOR[l.action] || { bg: '#f1f5f9', fg: '#475569' };
                return (
                  <tr key={l.id} style={{ borderTop: '1px solid var(--border)' }}>
                    <td style={{ padding: '6px 12px', whiteSpace: 'nowrap' }}>{new Date(l.createdAt).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                    <td style={{ padding: '6px 12px' }}>
                      <div>{l.user?.name || l.userId.slice(0, 8)}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{l.user?.email}</div>
                    </td>
                    <td style={{ padding: '6px 12px' }}>{l.surface}</td>
                    <td style={{ padding: '6px 12px' }}>
                      <span style={{ background: c.bg, color: c.fg, fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>{l.action}</span>
                    </td>
                    <td style={{ padding: '6px 12px' }}>
                      {Array.isArray(l.hits) && l.hits.length > 0 ? l.hits.map((h, i) => (
                        <span key={i} style={{ fontSize: 10, background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: 4, marginRight: 4, fontWeight: 600 }}>{h.category}</span>
                      )) : '—'}
                    </td>
                    <td style={{ padding: '6px 12px', maxWidth: 300, fontFamily: 'monospace', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {l.snippet || '—'}
                    </td>
                    <td style={{ padding: '6px 12px', fontSize: 10, color: 'var(--text-muted)' }}>{l.ipAddress || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
