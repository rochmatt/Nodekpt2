'use client';

import { useMemo } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';

/**
 * Row-based editor for `bareMetal.marginTiers` (JSON array of
 * `{ maxIdr, marginIdr }`). Reads/writes the value as an array; leaves
 * validation + persistence to the parent (Admin Settings page).
 *
 * The last row can have `maxIdr = null` (catch-all for anything above the
 * highest declared bracket) — its input shows "∞ / catch-all" and the
 * placeholder hints it's optional.
 */

const rupiah = (n) => new Intl.NumberFormat('id-ID').format(Number(n || 0));

function coerce(v) {
  if (Array.isArray(v)) return v.map((t) => ({
    maxIdr: t && t.maxIdr != null && t.maxIdr !== '' ? String(t.maxIdr) : '',
    marginIdr: t && t.marginIdr != null ? String(t.marginIdr) : '',
  }));
  return [];
}

function serialize(rows) {
  return rows
    .map((r) => ({
      maxIdr: r.maxIdr === '' || r.maxIdr == null ? null : Number(r.maxIdr),
      marginIdr: Number(r.marginIdr) || 0,
    }))
    // Drop malformed rows (no margin) but keep null-max catch-alls.
    .filter((r) => r.marginIdr >= 0);
}

export default function MarginTierEditor({ value, onChange, dirty }) {
  const rows = useMemo(() => coerce(value), [value]);

  const set = (nextRows) => onChange(serialize(nextRows));

  const updateRow = (i, patch) => {
    const next = [...rows];
    next[i] = { ...next[i], ...patch };
    set(next);
  };
  const addRow = () => set([...rows, { maxIdr: '', marginIdr: '' }]);
  const removeRow = (i) => set(rows.filter((_, idx) => idx !== i));
  const moveRow = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };

  const preview = (row) => {
    const cap = row.maxIdr === '' ? '∞' : `< Rp ${rupiah(row.maxIdr)}`;
    const margin = row.marginIdr === '' ? '—' : `Rp ${rupiah(row.marginIdr)}`;
    return `${cap} → margin ${margin}`;
  };

  return (
    <div style={{ marginBottom: 12, border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 8, padding: 12, background: '#fafbfc' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <label style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
          Tier margin bare metal (Hetzner + Kimsufi)
          {dirty && <span style={{ marginLeft: 8, color: '#f59e0b', fontSize: 12 }}>● changed</span>}
        </label>
        <button
          type="button"
          onClick={addRow}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff', fontSize: 12, cursor: 'pointer' }}
        >
          <Plus size={13} /> Tambah tier
        </button>
      </div>

      <p style={{ fontSize: 12, color: '#64748b', marginTop: 0, marginBottom: 10, lineHeight: 1.5 }}>
        Tabel tier menentukan margin flat IDR berdasarkan bracket harga pre-margin (native × kurs × (1+fee%)). Baris terakhir dengan <code>maxIdr</code> kosong bertindak sebagai catch-all untuk harga di atas semua bracket. Kosongkan tabel untuk kembali ke <code>marginPercent</code> per-provider.
      </p>

      {rows.length === 0 ? (
        <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
          Belum ada tier. Semua produk pakai <strong>% margin</strong> dari settings Hetzner/Kimsufi.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 6 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '30px 1fr 1fr 1.5fr 90px', gap: 8, fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, padding: '4px 4px' }}>
            <span>#</span>
            <span>Max harga (IDR)</span>
            <span>Margin flat (IDR)</span>
            <span>Preview</span>
            <span style={{ textAlign: 'right' }}>Aksi</span>
          </div>
          {rows.map((row, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '30px 1fr 1fr 1.5fr 90px', gap: 8, alignItems: 'center', padding: 4, borderRadius: 6, background: i % 2 === 0 ? '#fff' : 'transparent' }}>
              <span style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>{i + 1}</span>
              <input
                type="number"
                inputMode="numeric"
                value={row.maxIdr}
                onChange={(e) => updateRow(i, { maxIdr: e.target.value })}
                placeholder="kosong = catch-all"
                style={{ padding: '6px 8px', border: '1px solid #cbd5e1', borderRadius: 5, fontSize: 13 }}
              />
              <input
                type="number"
                inputMode="numeric"
                value={row.marginIdr}
                onChange={(e) => updateRow(i, { marginIdr: e.target.value })}
                placeholder="mis. 50000"
                style={{ padding: '6px 8px', border: '1px solid #cbd5e1', borderRadius: 5, fontSize: 13 }}
              />
              <span style={{ fontSize: 12, color: '#475569' }}>{preview(row)}</span>
              <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => moveRow(i, -1)} disabled={i === 0}
                  title="Naikkan"
                  style={{ padding: 4, border: '1px solid #e2e8f0', borderRadius: 4, background: '#fff', cursor: i === 0 ? 'not-allowed' : 'pointer', opacity: i === 0 ? 0.4 : 1 }}>
                  <ArrowUp size={12} />
                </button>
                <button type="button" onClick={() => moveRow(i, 1)} disabled={i === rows.length - 1}
                  title="Turunkan"
                  style={{ padding: 4, border: '1px solid #e2e8f0', borderRadius: 4, background: '#fff', cursor: i === rows.length - 1 ? 'not-allowed' : 'pointer', opacity: i === rows.length - 1 ? 0.4 : 1 }}>
                  <ArrowDown size={12} />
                </button>
                <button type="button" onClick={() => removeRow(i)}
                  title="Hapus tier"
                  style={{ padding: 4, border: '1px solid #fecaca', borderRadius: 4, background: '#fff', color: '#dc2626', cursor: 'pointer' }}>
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
