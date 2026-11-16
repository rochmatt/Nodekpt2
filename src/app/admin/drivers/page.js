'use client';

/**
 * Super-admin driver-download manager. Upload driver / software installers
 * (GPU drivers etc.) that bare-metal Windows buyers download + install from
 * their "Kelola Bare-metal" page. Backend: /api/admin/drivers (CRUD) — files
 * served to buyers via /api/drivers/:id/download.
 */

import { useState, useEffect, useCallback } from 'react';
import { Cpu, Upload, Trash2, Download, Loader2, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

function fmtSize(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)} KB`;
  return `${n} B`;
}

export default function AdminDriversPage() {
  const { addToast } = useToast();
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ label: '', description: '', url: '', category: 'gpu' });
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => api.get('/api/admin/drivers')
    .then((d) => setDrivers(d.drivers || []))
    .catch(() => setDrivers([])), []);
  useEffect(() => { load().finally(() => setLoading(false)); }, [load]);

  async function upload(e) {
    e.preventDefault();
    const url = form.url.trim();
    if (!form.label.trim()) { addToast('Label is required.', 'error'); return; }
    if (!file && !url) { addToast('Upload a file OR paste a download URL.', 'error'); return; }
    if (file && url) { addToast('Choose one: a file OR a URL, not both.', 'error'); return; }
    if (url && !/^https?:\/\//i.test(url)) { addToast('URL must start with http:// or https://', 'error'); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('label', form.label.trim());
      fd.append('category', form.category);
      if (form.description.trim()) fd.append('description', form.description.trim());
      if (file) fd.append('file', file);
      else fd.append('externalUrl', url);
      await api.post('/api/admin/drivers', fd);
      addToast(url ? 'Download link added.' : 'File uploaded.', 'success');
      setForm({ label: '', description: '', url: '', category: form.category }); setFile(null);
      const inp = document.getElementById('driver-file-input'); if (inp) inp.value = '';
      await load();
    } catch (err) {
      addToast(err.message || 'Upload failed.', 'error');
    } finally { setUploading(false); }
  }

  async function toggleActive(d) {
    setBusyId(d.id);
    try { await api.put(`/api/admin/drivers/${d.id}`, { isActive: !d.isActive }); await load(); }
    catch (err) { addToast(err.message || 'Update failed.', 'error'); }
    finally { setBusyId(null); }
  }

  async function remove(d) {
    if (!confirm(`Delete "${d.label}"? This also removes the file. Buyers will no longer see it.`)) return;
    setBusyId(d.id);
    try { await api.delete(`/api/admin/drivers/${d.id}`); addToast('Driver deleted.', 'success'); await load(); }
    catch (err) { addToast(err.message || 'Delete failed.', 'error'); }
    finally { setBusyId(null); }
  }

  const inp = { width: '100%', padding: '9px 11px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 14, marginTop: 4, boxSizing: 'border-box' };

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Downloads</h1>
          <p className={styles.pageSubtitle}>Driver installers for bare-metal Windows buyers + proxy client apps (.exe / .apk) for proxy buyers. Upload a file or paste a URL.</p>
        </div>
      </div>

      {/* Upload form */}
      <div className={styles.card}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div className={styles.statIcon} style={{ background: '#0d94881a', color: '#0d9488', width: 42, height: 42 }}><Upload size={20} /></div>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>Upload a driver</h3>
        </div>
        <form onSubmit={upload} style={{ maxWidth: 560 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Category *</label>
          <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            style={{ ...inp, marginBottom: 12 }}>
            <option value="gpu">GPU / Driver — shown to bare-metal Windows buyers</option>
            <option value="proxy-app">Proxy App — shown to proxy buyers (Windows .exe / Android .apk)</option>
          </select>

          <label style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Label *</label>
          <input style={inp} value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
            placeholder="e.g. NVIDIA GPU Driver (Data Center / RTX)" />

          <label style={{ fontSize: 13, fontWeight: 600, color: '#475569', display: 'block', marginTop: 12 }}>Description / install notes</label>
          <textarea style={{ ...inp, minHeight: 64, resize: 'vertical' }} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Which GPU/model this targets + a one-line install note (e.g. run as Administrator, reboot after)." />

          <p style={{ fontSize: 12.5, color: '#64748b', margin: '14px 0 4px' }}>Provide the driver <strong>one of two ways</strong>: upload a file, or paste a download URL you host elsewhere (e.g. NVIDIA's official link).</p>
          <p style={{ fontSize: 12, color: '#b45309', margin: '0 0 4px', display: 'flex', alignItems: 'flex-start', gap: 6 }}>
            {/* One text node next to the icon — loose text + <strong> became three flex columns. */}
            <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Uploads are capped at ~100 MB (site limit). For bigger drivers (full GPU installers are often 500MB+), use the <strong>Download URL</strong> option instead.</span>
          </p>

          <label style={{ fontSize: 13, fontWeight: 600, color: '#475569', display: 'block', marginTop: 8 }}>A) Upload file (.exe / .msi / .apk / .zip / .7z, ≤ ~100 MB)</label>
          <input id="driver-file-input" type="file" accept=".exe,.msi,.apk,.zip,.7z,.dmg" disabled={!!form.url.trim()}
            onChange={(e) => setFile(e.target.files?.[0] || null)} style={{ ...inp, padding: 8, opacity: form.url.trim() ? 0.5 : 1 }} />
          {file && <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{file.name} · {fmtSize(file.size)}</div>}

          <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 12, fontWeight: 700, margin: '10px 0' }}>— OR —</div>

          <label style={{ fontSize: 13, fontWeight: 600, color: '#475569', display: 'block' }}>B) Download URL</label>
          <input style={{ ...inp, opacity: file ? 0.5 : 1 }} type="url" value={form.url} disabled={!!file}
            onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
            placeholder="https://…/nvidia-driver.exe" />

          <button type="submit" disabled={uploading}
            style={{ marginTop: 16, display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 18px', borderRadius: 9, border: 'none', background: uploading ? '#94a3b8' : '#0d9488', color: '#fff', fontSize: 14, fontWeight: 700, cursor: uploading ? 'default' : 'pointer' }}>
            {uploading ? <Loader2 size={16} className="spin" /> : <Upload size={16} />} {uploading ? 'Saving…' : 'Save driver'}
          </button>
        </form>
      </div>

      {/* List */}
      <div className={styles.card} style={{ marginTop: 20 }}>
        <h3 className={styles.cardTitle} style={{ marginTop: 0 }}>Uploaded drivers ({drivers.length})</h3>
        {loading ? (
          <PageSkeleton />
        ) : drivers.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Cpu size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>No drivers yet</div>
            <div className={styles.emptyDesc}>Upload one above — it appears on bare-metal buyers' manage page.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {drivers.map((d) => (
              <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', border: '1px solid #eef2f6', borderRadius: 10, background: d.isActive ? '#fff' : '#f8fafc', opacity: d.isActive ? 1 : 0.7 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {d.label}
                    <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: d.category === 'proxy-app' ? '#ede9fe' : '#e0f2fe', color: d.category === 'proxy-app' ? '#6d28d9' : '#0369a1' }}>
                      {d.category === 'proxy-app' ? 'PROXY APP' : 'GPU / DRIVER'}
                    </span>
                    {!d.isActive && <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8' }}>(hidden)</span>}
                  </div>
                  {d.description && <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>{d.description}</div>}
                  <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 3 }}>
                    {d.isExternal
                      ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>🔗 URL · <span style={{ color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 320, display: 'inline-block', verticalAlign: 'bottom', whiteSpace: 'nowrap' }}>{d.externalUrl}</span></span>
                      : `${d.originalName} · ${fmtSize(d.sizeBytes)}`}
                  </div>
                </div>
                <a href={d.downloadUrl} title="Download" {...(d.isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})} style={{ color: '#0d9488', display: 'inline-flex', padding: 6 }}><Download size={17} /></a>
                <button type="button" onClick={() => toggleActive(d)} disabled={busyId === d.id} title={d.isActive ? 'Hide from buyers' : 'Show to buyers'}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', padding: 6 }}>
                  {d.isActive ? <Eye size={17} /> : <EyeOff size={17} />}
                </button>
                <button type="button" onClick={() => remove(d)} disabled={busyId === d.id} title="Delete"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#dc2626', padding: 6 }}>
                  {busyId === d.id ? <Loader2 size={17} className="spin" /> : <Trash2 size={17} />}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <p style={{ marginTop: 14, fontSize: 12.5, color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <AlertTriangle size={14} /> Drivers are shown to bare-metal buyers whose server runs Windows. Files are served publicly at /api/drivers/:id/download.
      </p>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 1s linear infinite; }`}</style>
    </>
  );
}
