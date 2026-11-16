'use client';

import { useState } from 'react';
import { FlaskConical, Send } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

const SURFACES = ['CHAT', 'REVIEW', 'PRODUCT', 'PROFILE', 'USERNAME'];

export default function TestTab() {
  const { addToast } = useToast();
  const [text, setText] = useState('');
  const [surface, setSurface] = useState('CHAT');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!text.trim()) return addToast('Masukkan text untuk dicoba', 'error');
    setBusy(true);
    try {
      const r = await api.post('/api/admin/moderation/test', { text, surface });
      setResult(r);
    } catch (e) { addToast(e.message || 'Test gagal', 'error'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
        Tester live: ketik text, pilih surface (chat / review / product / profile / username), lihat rule mana yang match.
        Preview saja — tidak menambah strike atau log.
      </p>
      <div style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select className="form-input" style={{ maxWidth: 160 }} value={surface} onChange={(e) => setSurface(e.target.value)}>
            {SURFACES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <button className="btn btn-sm btn-primary" onClick={run} disabled={busy}>
            <FlaskConical size={12} /> {busy ? 'Testing...' : 'Test'}
          </button>
        </div>
        <textarea
          className="form-input"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tempel text untuk dicoba di sini..."
        />
      </div>

      {result && (
        <div style={{ marginTop: 16, border: '1px solid var(--border)', borderRadius: 7, padding: 12, background: '#fff' }}>
          <h4 style={{ margin: '0 0 8px' }}>
            Total hit: <strong>{result.totalHits}</strong>
            {result.totalHits === 0 && <span style={{ color: '#15803d', marginLeft: 8, fontSize: 12 }}>(clean — akan ALLOW)</span>}
          </h4>

          {result.ruleHits?.length > 0 && (
            <>
              <h5 style={{ margin: '8px 0 4px', fontSize: 12, color: 'var(--text-muted)' }}>Rule hits ({result.ruleHits.length})</h5>
              <HitsTable hits={result.ruleHits} />
            </>
          )}

          {result.contactHits?.length > 0 && (
            <>
              <h5 style={{ margin: '12px 0 4px', fontSize: 12, color: 'var(--text-muted)' }}>Built-in contact hits ({result.contactHits.length})</h5>
              <HitsTable hits={result.contactHits} />
            </>
          )}
        </div>
      )}
    </>
  );
}

function HitsTable({ hits }) {
  return (
    <div style={{ overflow: 'auto', border: '1px solid var(--border)', borderRadius: 6 }}>
      <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
            <th style={{ padding: '6px 10px' }}>Category</th>
            <th style={{ padding: '6px 10px' }}>Severity</th>
            <th style={{ padding: '6px 10px' }}>Action</th>
            <th style={{ padding: '6px 10px' }}>Snippet</th>
            <th style={{ padding: '6px 10px' }}>Pattern</th>
          </tr>
        </thead>
        <tbody>
          {hits.map((h, i) => (
            <tr key={i} style={{ borderTop: '1px solid var(--border)' }}>
              <td style={{ padding: '6px 10px' }}>{h.category}</td>
              <td style={{ padding: '6px 10px' }}>{h.severity}</td>
              <td style={{ padding: '6px 10px' }}>{h.action}</td>
              <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>{h.snippet}</td>
              <td style={{ padding: '6px 10px', fontFamily: 'monospace', color: 'var(--text-muted)' }}>{h.pattern}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
