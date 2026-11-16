'use client';

/**
 * WordPress-style menu builder.
 *
 *   Left  — "Tambah item menu": pick from Custom Link, Halaman (CMS pages),
 *           Post (blog). Adds top-level items to the structure.
 *   Right — "Struktur Menu": ordered list. Each item can move up/down, be
 *           indented into a sub-item (depth 1) or out-dented, label-edited,
 *           or removed.
 *
 * Data model = flat array of { label, href, depth(0|1) } (same idea WP uses
 * internally). A depth-1 item becomes a dropdown child of the nearest preceding
 * depth-0 item when rendered (see siteContent.toNavTree). Keeping it flat makes
 * reorder + indent trivial and robust.
 *
 * Props: { value, onChange, pages, posts }
 */

import { useState } from 'react';
import { ChevronDown, ChevronUp, ChevronRight, ChevronLeft, Trash2, Plus, Link2, FileText, Newspaper } from 'lucide-react';

const TEAL = '#0d9488';

export default function MenuBuilder({ value, onChange, pages = [], posts = [] }) {
  const items = Array.isArray(value) ? value : [];
  const [open, setOpen] = useState('custom'); // which source accordion is open

  const setItems = (next) => onChange(next);
  const addItems = (newOnes) => onChange([...items, ...newOnes.map((n) => ({ ...n, depth: 0 }))]);

  // ---- structure ops ----
  const update = (i, patch) => setItems(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const remove = (i) => setItems(items.filter((_, j) => j !== i));
  const swap = (i, j) => {
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
  };
  const indent = (i) => { if (i > 0) update(i, { depth: 1 }); };  // only if there's a parent above
  const outdent = (i) => update(i, { depth: 0 });

  return (
    // grid-1-sm: the two panels stack on a phone (280px + the list ran ~690px off-screen).
    <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '280px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
      {/* ── Left: sources ── */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
        <div style={{ padding: '10px 14px', fontWeight: 700, fontSize: 13, background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
          Tambah item menu
        </div>

        <Accordion title="Custom Link" icon={Link2} open={open === 'custom'} onToggle={() => setOpen(open === 'custom' ? '' : 'custom')}>
          <CustomLinkPicker onAdd={(item) => addItems([item])} />
        </Accordion>

        <Accordion title="Halaman" icon={FileText} open={open === 'pages'} onToggle={() => setOpen(open === 'pages' ? '' : 'pages')}>
          <CheckListPicker
            options={pages.map((p) => ({ label: p.title, href: `/p/${p.slug}` }))}
            emptyText="Belum ada halaman publish."
            onAdd={addItems}
          />
        </Accordion>

        <Accordion title="Post (Blog)" icon={Newspaper} open={open === 'posts'} onToggle={() => setOpen(open === 'posts' ? '' : 'posts')}>
          <CheckListPicker
            options={posts.map((p) => ({ label: p.title, href: `/blog/${p.slug}` }))}
            emptyText="Belum ada post publish."
            onAdd={addItems}
          />
        </Accordion>
      </div>

      {/* ── Right: structure ── */}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>
          Susun urutan dengan panah ▲▼. Klik <ChevronRight size={12} style={{ verticalAlign: -2 }} /> untuk jadikan sub-item (dropdown), <ChevronLeft size={12} style={{ verticalAlign: -2 }} /> untuk kembalikan ke menu utama.
        </div>
        {items.length === 0 ? (
          <div style={{ border: '1px dashed #cbd5e1', borderRadius: 10, padding: 30, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
            Belum ada item. Tambahkan dari panel kiri.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {items.map((it, i) => {
              const sub = Number(it.depth) === 1;
              return (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  marginLeft: sub ? 32 : 0,
                  background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '8px 10px',
                }}>
                  {sub && <span style={{ fontSize: 10, fontWeight: 700, color: TEAL, background: '#f0fdfa', padding: '2px 6px', borderRadius: 4 }}>sub</span>}
                  <input value={it.label || ''} onChange={(e) => update(i, { label: e.target.value })}
                    placeholder="Label" style={inputStyle} />
                  <input value={it.href || ''} onChange={(e) => update(i, { href: e.target.value })}
                    placeholder="/path atau https://…" style={{ ...inputStyle, flex: 1.3, fontFamily: 'var(--font-mono)', fontSize: 12 }} />
                  <IconBtn title="Naik" onClick={() => swap(i, i - 1)} disabled={i === 0}><ChevronUp size={14} /></IconBtn>
                  <IconBtn title="Turun" onClick={() => swap(i, i + 1)} disabled={i === items.length - 1}><ChevronDown size={14} /></IconBtn>
                  {sub
                    ? <IconBtn title="Jadikan menu utama" onClick={() => outdent(i)}><ChevronLeft size={14} /></IconBtn>
                    : <IconBtn title="Jadikan sub-item" onClick={() => indent(i)} disabled={i === 0}><ChevronRight size={14} /></IconBtn>}
                  <IconBtn title="Hapus" danger onClick={() => remove(i)}><Trash2 size={14} /></IconBtn>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const inputStyle = { flex: 1, minWidth: 0, padding: '7px 10px', border: '1px solid #e2e8f0', borderRadius: 7, fontSize: 13, outline: 'none', background: '#fff' };

function IconBtn({ children, onClick, title, danger, disabled }) {
  return (
    <button type="button" onClick={onClick} title={title} disabled={disabled}
      style={{ flexShrink: 0, width: 30, height: 30, borderRadius: 7, border: '1px solid #e2e8f0',
        background: danger ? '#fee2e2' : '#fff', color: disabled ? '#cbd5e1' : (danger ? '#991b1b' : '#475569'),
        cursor: disabled ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </button>
  );
}

function Accordion({ title, icon: Icon, open, onToggle, children }) {
  return (
    <div style={{ borderBottom: '1px solid #f1f5f9' }}>
      <button type="button" onClick={onToggle}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#334155' }}>
        <Icon size={15} color="#64748b" /> {title}
        <ChevronDown size={15} color="#94a3b8" style={{ marginLeft: 'auto', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
      </button>
      {open && <div style={{ padding: '0 14px 14px' }}>{children}</div>}
    </div>
  );
}

function CustomLinkPicker({ onAdd }) {
  const [label, setLabel] = useState('');
  const [href, setHref] = useState('');
  function add() {
    if (!label.trim() || !href.trim()) return;
    onAdd({ label: label.trim(), href: href.trim() });
    setLabel(''); setHref('');
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Teks link (mis. Promo)" style={pickerInput} />
      <input value={href} onChange={(e) => setHref(e.target.value)} placeholder="/path atau https://…" style={{ ...pickerInput, fontFamily: 'var(--font-mono)', fontSize: 12 }} />
      <button type="button" className="btn btn-secondary btn-sm" onClick={add} disabled={!label.trim() || !href.trim()}
        style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <Plus size={14} /> Add to Menu
      </button>
    </div>
  );
}

function CheckListPicker({ options, emptyText, onAdd }) {
  const [checked, setChecked] = useState({});
  if (!options.length) return <div style={{ fontSize: 12, color: '#94a3b8' }}>{emptyText}</div>;
  const toggle = (i) => setChecked((c) => ({ ...c, [i]: !c[i] }));
  function add() {
    const picked = options.filter((_, i) => checked[i]);
    if (picked.length) onAdd(picked);
    setChecked({});
  }
  const anyChecked = Object.values(checked).some(Boolean);
  return (
    <div>
      <div style={{ maxHeight: 180, overflowY: 'auto', border: '1px solid #f1f5f9', borderRadius: 8, padding: 8, marginBottom: 8 }}>
        {options.map((o, i) => (
          <label key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 2px', fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={!!checked[i]} onChange={() => toggle(i)} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.label}</span>
          </label>
        ))}
      </div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={add} disabled={!anyChecked}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <Plus size={14} /> Add to Menu
      </button>
    </div>
  );
}

const pickerInput = { width: '100%', boxSizing: 'border-box', padding: '7px 10px', border: '1px solid #e2e8f0', borderRadius: 7, fontSize: 13, outline: 'none' };
