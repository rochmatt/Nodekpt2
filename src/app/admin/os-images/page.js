'use client';

import { useCallback, useEffect, useState } from 'react';
import { Disc, Plus, Pencil, Trash2, RefreshCw, X, Server } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';

const FAMILY_EMOJI = {
  ubuntu: '🟧', debian: '🌀', alma: '🐂', centos: '🌐', rocky: '🪨', windows: '🪟', custom: '💿',
};

export default function AdminOsImagesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/api/admin/os-images');
      setItems(r.items || []);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function save(form) {
    try {
      if (editing?.id) await api.put(`/api/admin/os-images/${editing.id}`, form);
      else await api.post('/api/admin/os-images', form);
      addToast('OS image disimpan', 'success');
      setEditing(null);
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal simpan', 'error');
    }
  }

  async function remove(id) {
    if (!confirm('Hapus OS image ini dari catalog?')) return;
    try {
      await api.delete(`/api/admin/os-images/${id}`);
      addToast('Dihapus', 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal hapus', 'error');
    }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Memuat…</div>;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>OS Image Catalog</h1>
          <p className={styles.pageSubtitle}>Standar OS template yang harus dijaga oleh seller — buyer pakai untuk reinstall</p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button onClick={() => setEditing('new')} className="btn btn-sm"
            style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <Plus size={14} /> Buat OS
          </button>
        </div>
      </div>

      {/* Sync script reminder */}
      <div style={{
        marginBottom: 16, padding: 12, background: '#eff6ff', border: '1px solid #bfdbfe',
        borderRadius: 8, fontSize: 12, color: '#1e40af',
      }}>
        <strong>📜 Seller Sync Script:</strong> Seller jalankan di node PVE mereka:
        <pre style={{ margin: '8px 0 0', background: '#fff', padding: 8, borderRadius: 6, fontSize: 11, overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
{`curl -fsSL https://nodekpt.com/api/public/seller-iso-sync.sh | bash`}
        </pre>
        Script akan baca catalog public ini, download missing templates, dan setup sebagai cloud-init template.
      </div>

      {items.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>💿</div>
            <div className={styles.emptyTitle}>Belum ada OS image</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 }}>
          {items.map((o) => (
            <div key={o.id} className={styles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 22 }}>{FAMILY_EMOJI[o.family] || '💿'}</div>
                  <div>
                    <div style={{ fontWeight: 700 }}>{o.name}</div>
                    <div style={{ fontSize: 10, color: '#64748b' }}>
                      <code>{o.slug}</code>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button onClick={() => setEditing(o)} className="btn btn-sm"
                    style={{ background: '#3b82f6', color: '#fff', padding: '4px 8px' }}>
                    <Pencil size={11} />
                  </button>
                  <button onClick={() => remove(o.id)} className="btn btn-sm"
                    style={{ background: '#ef4444', color: '#fff', padding: '4px 8px' }}>
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#475569', display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div>📛 Template: <code>{o.templateName}</code></div>
                <div>🏷 Version: <strong>{o.version}</strong>{' · '}arch: {o.arch}</div>
                <div>👤 Default user: <code>{o.defaultUsername || 'root'}</code></div>
                <div>
                  <Server size={10} style={{ display: 'inline', marginRight: 3 }} />
                  Terdeteksi di {o.detectedNodeCount} node
                </div>
                {!o.isActive && (
                  <span style={{
                    display: 'inline-block', padding: '2px 6px', background: '#fee2e2',
                    color: '#991b1b', borderRadius: 999, fontSize: 9, fontWeight: 700, marginTop: 4,
                  }}>INACTIVE</span>
                )}
                {o.isDefault && (
                  <span style={{
                    display: 'inline-block', padding: '2px 6px', background: '#d1fae5',
                    color: '#065f46', borderRadius: 999, fontSize: 9, fontWeight: 700, marginTop: 4,
                  }}>POPULER</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <RescueIsoSection />

      <EditorModal
        open={!!editing}
        initial={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSave={save}
      />
    </>
  );
}

// ISO rescue per node Proxmox (2026-12-04, spec docs/superpowers/specs/2026-12-04-rescue-mode-design.md).
function RescueIsoSection() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notes, setNotes] = useState({});
  const { addToast } = useToast();
  const load = useCallback(async () => {
    try { setData(await api.get('/api/admin/rescue-iso')); } catch (e) { setData({ error: e.message || 'Gagal memuat' }); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const download = async (n) => {
    setBusy(n.nodeId);
    setNotes((m) => ({ ...m, [n.nodeId]: null }));
    try {
      await api.post(`/api/admin/rescue-iso/${n.nodeId}`, {});
      addToast(`Unduhan ISO rescue dimulai di ${n.name}. Muat ulang beberapa menit lagi.`, 'success');
      await load();
    } catch (e) {
      setNotes((m) => ({ ...m, [n.nodeId]: e.message || 'Gagal memulai unduhan' }));
    } finally { setBusy(null); }
  };
  const rel = data?.release;
  return (
    <section className={styles.card} style={{ marginTop: 20 }} data-rescue-iso>
      <h2 style={{ margin: '0 0 4px', fontSize: 16 }}>ISO Rescue (mode rescue buyer)</h2>
      <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
        Buyer VPS node bisa boot SystemRescue dari tab Konsol. ISO harus ada di node tempat VPS berjalan.
        VPS Windows UEFI dengan Secure Boot tidak bisa memakainya.
      </p>
      {!data ? <p style={{ fontSize: 13 }}>Memuat…</p> : data.error ? <p role="alert" style={{ fontSize: 13 }}>{data.error}</p> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ textAlign: 'left' }}><th style={{ padding: '6px 8px' }}>Node</th><th style={{ padding: '6px 8px' }}>ISO rescue</th><th style={{ padding: '6px 8px' }}>Storage</th><th style={{ padding: '6px 8px' }}>Aksi</th></tr></thead>
            <tbody>
              {data.nodes.map((n) => (
                <tr key={n.nodeId} style={{ borderTop: '1px solid var(--border-color)', verticalAlign: 'top' }} data-rescue-iso-node={n.name}>
                  <td style={{ padding: '8px' }}>{n.name}</td>
                  <td style={{ padding: '8px' }}>{n.error ? 'Node tidak menjawab' : n.version ? `SystemRescue ${n.version}` : n.downloading ? 'Sedang diunduh…' : 'Belum ada'}</td>
                  <td style={{ padding: '8px' }}>{n.storage ? `${n.storage} (${n.freeGb} GB kosong)` : '—'}</td>
                  <td style={{ padding: '8px' }}>
                    {!n.error && n.version !== rel?.version && !n.downloading && (n.canDownload ? (
                      <button type="button" className="btn btn-sm" disabled={busy === n.nodeId} onClick={() => download(n)}>{busy === n.nodeId ? 'Memulai…' : 'Unduh ke node'}</button>
                    ) : (
                      <span style={{ fontSize: 12 }}>Token API node ini tidak punya izin unduh. Unduh manual di Proxmox: {n.storage || 'local'} → ISO Images → Download from URL.</span>
                    ))}
                    {notes[n.nodeId] && <p role="alert" style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--tw-red-700)' }}>{notes[n.nodeId]}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rel && <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>
            Versi {rel.version}: <code>{rel.url}</code> · SHA-256 <code>{rel.sha256}</code> · nama file <code>{rel.filename}</code>
          </p>}
        </div>
      )}
    </section>
  );
}

function EditorModal({ open, initial, onClose, onSave }) {
  const [form, setForm] = useState({});
  useEffect(() => {
    if (open) {
      setForm(initial ? { ...initial } : {
        slug: '', name: '', family: 'ubuntu', version: '',
        templateName: '', downloadUrl: '', checksumSha256: '',
        cloudInitReady: true, arch: 'x86_64', defaultUsername: 'root',
        description: '', isActive: true, isDefault: false, sortOrder: 0,
      });
    }
  }, [open, initial]);

  if (!open) return null;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function submit(e) {
    e.preventDefault();
    const out = { ...form };
    out.sortOrder = +out.sortOrder || 0;
    // Trim empty optional string fields → null
    ['downloadUrl', 'checksumSha256', 'description', 'defaultUsername', 'iconUrl'].forEach((k) => {
      if (out[k] === '') out[k] = null;
    });
    if (initial?.id) {
      // PUT — exclude slug (immutable)
      delete out.slug;
    }
    onSave(out);
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
    }}>
      <EscapeToClose onClose={onClose} />
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit}
        style={{
          background: '#fff', borderRadius: 12, padding: 24,
          maxWidth: 580, width: '100%', maxHeight: '90vh', overflowY: 'auto',
          boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{initial ? 'Edit' : 'Buat'} OS Image</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <Field label="Slug (lowercase, dash, dot)" span={1}>
            <input value={form.slug || ''} onChange={(e) => set('slug', e.target.value)} required
              disabled={!!initial?.id} maxLength={60} className="input"
              placeholder="ubuntu-22.04" />
          </Field>
          <Field label="Family">
            <select value={form.family} onChange={(e) => set('family', e.target.value)} className="input">
              {['ubuntu', 'debian', 'alma', 'centos', 'rocky', 'windows', 'custom'].map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </Field>
          <Field label="Display name" span={2}>
            <input value={form.name || ''} onChange={(e) => set('name', e.target.value)} required maxLength={120} className="input"
              placeholder="Ubuntu 22.04 LTS" />
          </Field>
          <Field label="Version">
            <input value={form.version || ''} onChange={(e) => set('version', e.target.value)} required className="input"
              placeholder="22.04" />
          </Field>
          <Field label="Architecture">
            <select value={form.arch || 'x86_64'} onChange={(e) => set('arch', e.target.value)} className="input">
              <option value="x86_64">x86_64</option>
              <option value="arm64">arm64</option>
            </select>
          </Field>
          <Field label="Template Name (PVE)" span={2}>
            <input value={form.templateName || ''} onChange={(e) => set('templateName', e.target.value)} required maxLength={120}
              className="input" style={{ fontFamily: 'var(--font-mono)' }}
              placeholder="nodekpt-ubuntu-2204-cloudinit" />
          </Field>
          <Field label="Default Username">
            <input value={form.defaultUsername || ''} onChange={(e) => set('defaultUsername', e.target.value)} className="input"
              placeholder="ubuntu" />
          </Field>
          <Field label="Cloud-init Ready">
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, paddingTop: 8 }}>
              <input type="checkbox" checked={!!form.cloudInitReady}
                onChange={(e) => set('cloudInitReady', e.target.checked)} />
              cloud-init compatible
            </label>
          </Field>
          <Field label="Download URL (untuk sync script)" span={2}>
            <input value={form.downloadUrl || ''} onChange={(e) => set('downloadUrl', e.target.value)} className="input"
              placeholder="https://cloud-images.ubuntu.com/jammy/current/jammy-server-cloudimg-amd64.img" />
          </Field>
          <Field label="Checksum SHA256 (64 char)" span={2}>
            <input value={form.checksumSha256 || ''} onChange={(e) => set('checksumSha256', e.target.value)} maxLength={64}
              className="input" style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }} />
          </Field>
          <Field label="Description" span={2}>
            <textarea value={form.description || ''} onChange={(e) => set('description', e.target.value)}
              maxLength={500} rows={2} className="input" style={{ width: '100%' }} />
          </Field>
          <Field label="Sort order">
            <input type="number" value={form.sortOrder || 0} onChange={(e) => set('sortOrder', e.target.value)} className="input" />
          </Field>
          <Field span={1}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, paddingTop: 8 }}>
              <input type="checkbox" checked={!!form.isActive} onChange={(e) => set('isActive', e.target.checked)} />
              Aktif
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, marginTop: 4 }}>
              <input type="checkbox" checked={!!form.isDefault} onChange={(e) => set('isDefault', e.target.checked)} />
              Default (populer)
            </label>
          </Field>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button type="button" onClick={onClose} className="btn btn-sm btn-secondary">Batal</button>
          <button type="submit" className="btn btn-sm" style={{ background: '#0d9488', color: '#fff' }}>
            Simpan
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, span = 1, children }) {
  return (
    <div style={{ gridColumn: span === 2 ? '1 / -1' : undefined }}>
      {label && <label style={{ display: 'block', fontSize: 11, color: '#64748b', marginBottom: 4 }}>{label}</label>}
      {children}
    </div>
  );
}
