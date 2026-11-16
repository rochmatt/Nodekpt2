'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Edit3, Power, Save, X, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

const CATEGORIES = ['PROFANITY', 'CONTACT', 'EXTERNAL_LINK', 'SCAM', 'SARA', 'CUSTOM'];
const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const ACTIONS    = ['ALLOW', 'REDACT', 'HOLD', 'BLOCK'];
const SURFACES   = ['ANY', 'CHAT', 'REVIEW', 'PRODUCT', 'PROFILE', 'USERNAME'];
const PATTERN_TYPES = ['literal', 'keyword', 'regex'];

const SEV_COLOR = {
  LOW:      { bg: '#f1f5f9', fg: '#475569' },
  MEDIUM:   { bg: '#fef3c7', fg: '#92400e' },
  HIGH:     { bg: '#fed7aa', fg: '#9a3412' },
  CRITICAL: { bg: '#fee2e2', fg: '#991b1b' },
};
const ACTION_COLOR = {
  ALLOW:  { bg: '#dcfce7', fg: '#166534' },
  REDACT: { bg: '#e0e7ff', fg: '#3730a3' },
  HOLD:   { bg: '#fef3c7', fg: '#92400e' },
  BLOCK:  { bg: '#fee2e2', fg: '#991b1b' },
};

function Pill({ map, value }) {
  const c = map[value] || { bg: '#f1f5f9', fg: '#475569' };
  return <span style={{ background: c.bg, color: c.fg, fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>{value}</span>;
}

export default function RulesTab() {
  const { addToast } = useToast();
  const [rules, setRules]   = useState([]);
  const [counts, setCounts] = useState([]);
  const [filter, setFilter] = useState({ category: '', surface: '', q: '', enabled: '' });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null | "new" | rule object
  const [busy, setBusy] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(filter).forEach(([k, v]) => { if (v) qs.set(k, v); });
      const r = await api.get(`/api/admin/moderation/rules?${qs}`);
      setRules(r.rules || []);
      setCounts(r.counts || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [filter, addToast]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    const isNew = editing === 'new' || !editing.id;
    const data = isNew ? { ...editing } : editing;
    if (data === 'new') return;
    if (!data.pattern || !data.pattern.trim()) {
      addToast('Pattern wajib diisi', 'error'); return;
    }
    setBusy('save');
    try {
      if (isNew) {
        await api.post('/api/admin/moderation/rules', data);
        addToast('Rule dibuat', 'success');
      } else {
        await api.put(`/api/admin/moderation/rules/${data.id}`, data);
        addToast('Rule diperbarui', 'success');
      }
      setEditing(null);
      await load();
    } catch (e) { addToast(e.message || 'Gagal menyimpan', 'error'); }
    finally { setBusy(null); }
  }

  async function toggleEnabled(rule) {
    setBusy(rule.id);
    try {
      await api.put(`/api/admin/moderation/rules/${rule.id}`, { enabled: !rule.enabled });
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  async function remove(rule) {
    if (!confirm(`Hapus rule "${rule.pattern}"?`)) return;
    setBusy(rule.id);
    try {
      await api.delete(`/api/admin/moderation/rules/${rule.id}`);
      addToast('Rule dihapus', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(null); }
  }

  async function bulkImport() {
    const lines = bulkText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return addToast('Tidak ada baris untuk diimport', 'error');
    const rows = lines.map((pattern) => ({
      category: 'PROFANITY', severity: 'HIGH', action: 'HOLD',
      surface: 'ANY', patternType: 'literal', pattern, enabled: true,
    }));
    setBusy('bulk');
    try {
      const r = await api.post('/api/admin/moderation/rules/bulk', { rules: rows });
      addToast(`Created ${r.created}, skipped ${r.skipped}, failed ${r.failed}`, 'success');
      setBulkText(''); setBulkOpen(false);
      await load();
    } catch (e) { addToast(e.message || 'Bulk import gagal', 'error'); }
    finally { setBusy(null); }
  }

  const countByCategory = Object.fromEntries(counts.map((c) => [c.category, c._count?._all ?? c._count]));

  return (
    <>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <select className="form-input" style={{ maxWidth: 170 }} value={filter.category} onChange={(e) => setFilter({ ...filter, category: e.target.value })}>
          <option value="">Semua kategori</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c} ({countByCategory[c] || 0})</option>)}
        </select>
        <select className="form-input" style={{ maxWidth: 130 }} value={filter.surface} onChange={(e) => setFilter({ ...filter, surface: e.target.value })}>
          <option value="">Semua surface</option>
          {SURFACES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="form-input" style={{ maxWidth: 130 }} value={filter.enabled} onChange={(e) => setFilter({ ...filter, enabled: e.target.value })}>
          <option value="">Semua</option>
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </select>
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 8, top: 10, color: 'var(--text-muted)' }} />
          <input className="form-input" style={{ paddingLeft: 28, width: 200 }} placeholder="Cari pattern..." value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <button className="btn btn-sm" onClick={() => setBulkOpen(true)}>Bulk import</button>
          <button className="btn btn-sm btn-primary" onClick={() => setEditing('new')}>
            <Plus size={12} /> Rule baru
          </button>
        </div>
      </div>

      {loading ? <div className="spinner" /> : rules.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 30 }}>Tidak ada rule.</p>
      ) : (
        <div style={{ overflow: 'auto', border: '1px solid var(--border)', borderRadius: 7 }}>
          <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                <th style={{ padding: '8px 12px' }}>Pattern</th>
                <th style={{ padding: '8px 12px' }}>Type</th>
                <th style={{ padding: '8px 12px' }}>Cat</th>
                <th style={{ padding: '8px 12px' }}>Sev</th>
                <th style={{ padding: '8px 12px' }}>Action</th>
                <th style={{ padding: '8px 12px' }}>Surface</th>
                <th style={{ padding: '8px 12px' }}>Lang</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>—</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} style={{ borderTop: '1px solid var(--border)', opacity: r.enabled ? 1 : 0.45 }}>
                  <td style={{ padding: '8px 12px', fontFamily: 'monospace' }}>{r.pattern}</td>
                  <td style={{ padding: '8px 12px', fontSize: 11, color: 'var(--text-muted)' }}>{r.patternType}</td>
                  <td style={{ padding: '8px 12px' }}><Pill map={{}} value={r.category} /></td>
                  <td style={{ padding: '8px 12px' }}><Pill map={SEV_COLOR} value={r.severity} /></td>
                  <td style={{ padding: '8px 12px' }}><Pill map={ACTION_COLOR} value={r.action} /></td>
                  <td style={{ padding: '8px 12px', fontSize: 11 }}>{r.surface}</td>
                  <td style={{ padding: '8px 12px', fontSize: 11, color: 'var(--text-muted)' }}>{r.language || '—'}</td>
                  <td style={{ padding: '8px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button className="btn btn-sm" disabled={busy === r.id} onClick={() => toggleEnabled(r)} title={r.enabled ? 'Disable' : 'Enable'}>
                      <Power size={12} />
                    </button>
                    <button className="btn btn-sm" disabled={busy === r.id} onClick={() => setEditing(r)} style={{ marginLeft: 4 }}>
                      <Edit3 size={12} />
                    </button>
                    <button className="btn btn-sm" disabled={busy === r.id} onClick={() => remove(r)} style={{ marginLeft: 4, color: '#dc2626' }}>
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <RuleModal
          rule={editing === 'new' ? newRule() : editing}
          isNew={editing === 'new'}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSave={save}
          busy={busy === 'save'}
        />
      )}

      {bulkOpen && (
        <BulkModal
          value={bulkText} onChange={setBulkText}
          onClose={() => setBulkOpen(false)}
          onSubmit={bulkImport}
          busy={busy === 'bulk'}
        />
      )}
    </>
  );
}

function newRule() {
  return {
    category: 'PROFANITY', severity: 'HIGH', action: 'HOLD',
    surface: 'ANY', patternType: 'literal', pattern: '', label: '', notes: '',
    language: 'id', enabled: true,
  };
}

function RuleModal({ rule, isNew, onChange, onClose, onSave, busy }) {
  function set(k, v) { onChange({ ...rule, [k]: v }); }
  return (
    <div style={overlay} onClick={onClose}>
      <div style={modal} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{isNew ? 'Rule baru' : 'Edit rule'}</h3>
          <button className="btn btn-sm" onClick={onClose}><X size={14} /></button>
        </div>
        <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <Field label="Pattern *">
            <input className="form-input" value={rule.pattern} onChange={(e) => set('pattern', e.target.value)} autoFocus />
          </Field>
          <Field label="Pattern type">
            <select className="form-input" value={rule.patternType} onChange={(e) => set('patternType', e.target.value)}>
              {PATTERN_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Category">
            <select className="form-input" value={rule.category} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Severity">
            <select className="form-input" value={rule.severity} onChange={(e) => set('severity', e.target.value)}>
              {SEVERITIES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Action">
            <select className="form-input" value={rule.action} onChange={(e) => set('action', e.target.value)}>
              {ACTIONS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Surface">
            <select className="form-input" value={rule.surface} onChange={(e) => set('surface', e.target.value)}>
              {SURFACES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Language (opsional)">
            <input className="form-input" value={rule.language || ''} onChange={(e) => set('language', e.target.value)} placeholder="id / en" />
          </Field>
          <Field label="Label (opsional)">
            <input className="form-input" value={rule.label || ''} onChange={(e) => set('label', e.target.value)} />
          </Field>
          <div style={{ gridColumn: '1 / -1' }}>
            <Field label="Notes (opsional)">
              <textarea className="form-input" rows={2} value={rule.notes || ''} onChange={(e) => set('notes', e.target.value)} />
            </Field>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
              <input type="checkbox" checked={!!rule.enabled} onChange={(e) => set('enabled', e.target.checked)} />
              Enabled
            </label>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
          <button className="btn btn-sm" onClick={onClose} disabled={busy}>Batal</button>
          <button className="btn btn-sm btn-primary" onClick={onSave} disabled={busy}>
            <Save size={12} /> {busy ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}

function BulkModal({ value, onChange, onClose, onSubmit, busy }) {
  return (
    <div style={overlay} onClick={onClose}>
      <div style={{ ...modal, maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Bulk import — PROFANITY (literal, HOLD)</h3>
          <button className="btn btn-sm" onClick={onClose}><X size={14} /></button>
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '0 0 8px' }}>
          Satu baris satu kata. Akan diimport sebagai PROFANITY/literal/HIGH/HOLD. Duplikat (kategori+pattern sama) di-skip.
        </p>
        <textarea className="form-input" rows={10} value={value} onChange={(e) => onChange(e.target.value)} placeholder={'kata1\nkata2\nkata3'} />
        <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
          <button className="btn btn-sm" onClick={onClose} disabled={busy}>Batal</button>
          <button className="btn btn-sm btn-primary" onClick={onSubmit} disabled={busy}>{busy ? 'Mengimport...' : 'Import'}</button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</label>
      {children}
    </div>
  );
}

const overlay = {
  position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16,
};
const modal = {
  background: '#fff', borderRadius: 8, padding: 20, width: '100%', maxWidth: 720,
  maxHeight: '92vh', overflow: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,.25)',
};
