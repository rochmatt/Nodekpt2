'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Globe, RefreshCw, Plus, Trash2, AlertTriangle, CheckCircle2, Wallet,
  Power, PowerOff, KeyRound, RotateCcw, Pencil, Upload, ImageOff,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useImageCrop } from '../../components/ImageCropDialog';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const TEAL = '#0d9488';

export default function AdminProxyPage() {
  const notify = useToast();
  const toast = {
    success: (m) => notify.addToast(m, 'success'),
    error: (m) => notify.addToast(m, 'error'),
  };
  const [balance, setBalance] = useState(null);
  const [products, setProducts] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null); // product being edited, or null for create
  const [form, setForm] = useState({ name: '', numberOfIps: 10, priceMonthly: '', description: '', isActive: false });
  const formRef = useRef(null);
  // Scroll the editor into view when Edit is clicked on a row far down the list —
  // otherwise the form opens at the top and looks like nothing happened.
  useEffect(() => {
    if (showForm && editing) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [showForm, editing]);

  const blankForm = { name: '', numberOfIps: 10, priceMonthly: '', description: '', isActive: false };
  function resetForm() { setForm(blankForm); setEditing(null); setShowForm(false); }
  function openCreate() {
    if (showForm && !editing) { resetForm(); return; }
    setEditing(null); setForm(blankForm); setShowForm(true);
  }
  function startEdit(p) {
    setEditing(p);
    setForm({
      name: p.name || '',
      numberOfIps: p.proxyConfig?.numberOfIps ?? 5,
      priceMonthly: p.priceMonthly != null ? String(Math.round(Number(p.priceMonthly))) : '',
      description: p.description || '',
      isActive: !!p.isActive,
    });
    setShowForm(true);
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bal, prod, del] = await Promise.all([
        api.get('/api/admin/proxy/balance').catch((e) => ({ error: e.message })),
        api.get('/api/admin/proxy/products').catch(() => ({ products: [] })),
        api.get('/api/admin/proxy/deliveries?status=FAILED').catch(() => ({ deliveries: [] })),
      ]);
      setBalance(bal);
      setProducts(prod.products || []);
      setDeliveries(del.deliveries || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function submitProduct(e) {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Nama produk wajib diisi');
    if (Number(form.numberOfIps) < 5) return toast.error('Minimal 5 IP per kode (batas 9proxy)');
    if (!form.priceMonthly) return toast.error('Harga bulanan wajib diisi');
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        numberOfIps: Number(form.numberOfIps),
        priceMonthly: Number(form.priceMonthly),
        description: form.description.trim() || '',
        isActive: form.isActive,
      };
      if (editing) {
        await api.put(`/api/admin/proxy/products/${editing.id}`, payload);
        toast.success('Produk diperbarui');
      } else {
        await api.post('/api/admin/proxy/products', payload);
        toast.success('Produk proxy dibuat');
      }
      resetForm();
      load();
    } catch (e) { toast.error(e.message || 'Gagal menyimpan produk'); }
    finally { setBusy(false); }
  }

  async function toggleActive(p) {
    setBusy(true);
    try {
      await api.put(`/api/admin/proxy/products/${p.id}`, { isActive: !p.isActive });
      toast.success(p.isActive ? 'Produk dinonaktifkan' : 'Produk diaktifkan');
      load();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  }

  async function uploadCover(p, file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast.error('Gambar maksimal 2 MB');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      // FormData → cookies + CSRF token handled by api.post via apiFetch
      await api.post(`/api/admin/proxy/products/${p.id}/image`, fd);
      toast.success('Cover diperbarui');
      load();
    } catch (e) { toast.error(e.message || 'Upload gagal'); }
    finally { setBusy(false); }
  }

  async function removeCover(p) {
    if (!confirm('Hapus cover produk ini?')) return;
    setBusy(true);
    try {
      await api.delete(`/api/admin/proxy/products/${p.id}/image`);
      toast.success('Cover dihapus');
      load();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  }

  async function removeProduct(p) {
    if (!confirm(`Hapus / nonaktifkan "${p.name}"?`)) return;
    setBusy(true);
    try {
      const r = await api.delete(`/api/admin/proxy/products/${p.id}`);
      toast.success(r.deleted ? 'Produk dihapus' : 'Produk punya order → dinonaktifkan');
      load();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  }

  async function retryDelivery(d) {
    setBusy(true);
    try {
      await api.post(`/api/admin/proxy/deliveries/${d.orderId}/retry`, {});
      toast.success('Fulfillment di-retry');
      load();
    } catch (e) {
      if (e.code || /reconcile|tidak aman/i.test(e.message)) {
        toast.error('Retry tidak aman — cek 9proxy dashboard, lalu pakai "Tempel kode".');
      } else toast.error(e.message);
    } finally { setBusy(false); }
  }

  async function markDelivered(d) {
    const code = prompt(`Tempel share code dari 9proxy dashboard untuk order ${d.order?.orderNumber || d.orderId.slice(0, 8)} (${d.numberOfIps} IP):`);
    if (!code || !code.trim()) return;
    setBusy(true);
    try {
      await api.post(`/api/admin/proxy/deliveries/${d.orderId}/mark-delivered`, { code: code.trim() });
      toast.success('Kode dikirim ke buyer (DELIVERED)');
      load();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  }

  const notConfigured = balance && balance.configured === false;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 700, color: '#0f172a', margin: 0 }}>
            <Globe size={22} color={TEAL} /> Proxy (9proxy)
          </h1>
          <p style={{ color: '#64748b', fontSize: 13, margin: '4px 0 0' }}>
            Jual share code residential 9proxy. Kode di-generate otomatis dari saldo akun saat order dibayar.
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={15} className={loading ? 'pxSpin' : ''} /> Refresh
        </button>
      </div>

      {/* Balance / status */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        {notConfigured ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b45309' }}>
            <AlertTriangle size={18} />
            <span style={{ fontSize: 14 }}>
              API key 9proxy belum diset. Buka <Link href="/admin/settings" style={{ color: TEAL, fontWeight: 600 }}>Settings → Proxy</Link> untuk mengisinya.
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Wallet size={26} color={TEAL} />
              <div>
                <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>SALDO IP TERSEDIA</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
                  {loading ? '…' : (balance?.availableIps ?? '—')} <span style={{ fontSize: 14, color: '#94a3b8', fontWeight: 600 }}>IP</span>
                </div>
              </div>
            </div>
            <Badge ok={balance?.enabled} okText="Jualan AKTIF" offText="Jualan OFF" />
            <Badge ok={!balance?.sandbox} okText="PRODUCTION" offText="SANDBOX" prodStyle />
          </div>
        )}
      </div>

      {/* Products */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', margin: 0 }}>Produk Proxy</h2>
          <button className="btn btn-primary btn-sm" onClick={openCreate} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={15} /> Produk Baru
          </button>
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>
          <b>Cover:</b> rasio 16:10 (mis. 800×500 atau 1600×1000) · format JPG/PNG/WEBP/GIF/SVG · maks 2 MB · auto-konversi ke WEBP saat upload.
        </p>

        {showForm && (
          <form ref={formRef} onSubmit={submitProduct} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16, marginBottom: 16, scrollMarginTop: 80 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 12 }}>
              {editing ? `Edit: ${editing.name}` : 'Produk Baru'}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <Field label="Nama produk">
                <input className="pxIpt" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Residential 10 IP" />
              </Field>
              <Field label="Jumlah IP (min 5)">
                <input className="pxIpt" type="number" min={5} value={form.numberOfIps} onChange={(e) => setForm({ ...form, numberOfIps: e.target.value })} />
              </Field>
              <Field label="Harga / bulan (Rp)">
                <input className="pxIpt" type="number" min={0} value={form.priceMonthly} onChange={(e) => setForm({ ...form, priceMonthly: e.target.value })} placeholder="50000" />
              </Field>
            </div>
            <Field label="Deskripsi (opsional)" style={{ marginTop: 12 }}>
              <textarea className="pxIpt" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Residential proxy by IP, redeem via 9proxy." />
            </Field>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 13, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Langsung aktifkan (tampil di katalog buyer)
            </label>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Menyimpan…' : (editing ? 'Simpan Perubahan' : 'Simpan Produk')}</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={resetForm}>Batal</button>
            </div>
          </form>
        )}

        {products.length === 0 ? (
          <Empty text={loading ? 'Memuat…' : 'Belum ada produk proxy. Buat yang pertama.'} />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                  <Th>Cover</Th><Th>Produk</Th><Th>IP</Th><Th>Harga/bln</Th><Th>Order</Th><Th>Status</Th><Th />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <Td>
                      <CoverCell product={p} onUpload={(file) => uploadCover(p, file)} onRemove={() => removeCover(p)} busy={busy} />
                    </Td>
                    <Td><div style={{ fontWeight: 600, color: '#0f172a' }}>{p.name}</div>
                      {p.description && <div style={{ color: '#94a3b8', fontSize: 12 }}>{p.description.slice(0, 60)}</div>}</Td>
                    <Td>{p.proxyConfig?.numberOfIps ?? '—'}</Td>
                    <Td>{rupiah(p.priceMonthly)}</Td>
                    <Td>{p._count?.orders ?? 0}</Td>
                    <Td>{p.isActive
                      ? <span style={{ color: TEAL, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}><CheckCircle2 size={14} /> Aktif</span>
                      : <span style={{ color: '#94a3b8', fontWeight: 600 }}>Nonaktif</span>}</Td>
                    <Td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <IconBtn title="Edit" onClick={() => startEdit(p)} disabled={busy}><Pencil size={15} /></IconBtn>
                        <IconBtn title={p.isActive ? 'Nonaktifkan' : 'Aktifkan'} onClick={() => toggleActive(p)} disabled={busy}>
                          {p.isActive ? <PowerOff size={15} /> : <Power size={15} />}
                        </IconBtn>
                        <IconBtn title="Hapus" onClick={() => removeProduct(p)} disabled={busy} danger><Trash2 size={15} /></IconBtn>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Failed / held deliveries */}
      <div className={styles.card}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', margin: '0 0 4px' }}>
          Fulfillment Tertahan {deliveries.length > 0 && <span style={{ color: '#dc2626' }}>({deliveries.length})</span>}
        </h2>
        <p style={{ color: '#64748b', fontSize: 12.5, margin: '0 0 14px' }}>
          Order yang sudah dibayar tapi kode gagal di-generate (mis. saldo kurang). Top up 9proxy lalu <b>Retry</b>, atau <b>Tempel kode</b> dari dashboard 9proxy bila saldo mungkin sudah terpotong.
        </p>
        {deliveries.length === 0 ? (
          <Empty text={loading ? 'Memuat…' : 'Tidak ada yang tertahan. 🎉'} />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                  <Th>Order</Th><Th>Buyer</Th><Th>IP</Th><Th>Alasan</Th><Th /></tr>
              </thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.orderId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <Td><div style={{ fontWeight: 600, color: '#0f172a' }}>{d.order?.orderNumber || d.orderId.slice(0, 8)}</div>
                      <div style={{ color: '#94a3b8', fontSize: 12 }}>{rupiah(d.order?.amount)}</div></Td>
                    <Td>{d.order?.buyer?.email || '—'}</Td>
                    <Td>{d.numberOfIps}</Td>
                    <Td><span style={{ color: '#b45309', fontSize: 12 }}>{d.lastError?.slice(0, 80)}</span></Td>
                    <Td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        {d.safeToRetry && (
                          <button className="btn btn-secondary btn-sm" onClick={() => retryDelivery(d)} disabled={busy} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <RotateCcw size={14} /> Retry
                          </button>
                        )}
                        <button className="btn btn-primary btn-sm" onClick={() => markDelivered(d)} disabled={busy} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <KeyRound size={14} /> Tempel kode
                        </button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`
        .pxIpt { width: 100%; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 7px; padding: 8px 10px; font-size: 13px; outline: none; font-family: inherit; }
        .pxIpt:focus { border-color: ${TEAL}; box-shadow: 0 0 0 3px rgba(13,148,136,.15); }
        .pxSpin { animation: pxSp 1s linear infinite; }
        @keyframes pxSp { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

function Badge({ ok, okText, offText, prodStyle }) {
  const on = !!ok;
  const color = prodStyle ? (on ? '#b45309' : '#64748b') : (on ? TEAL : '#94a3b8');
  const bg = prodStyle ? (on ? '#fffbeb' : '#f1f5f9') : (on ? '#f0fdfa' : '#f1f5f9');
  return (
    <span style={{ fontSize: 12, fontWeight: 700, color, background: bg, border: `1px solid ${color}33`, borderRadius: 999, padding: '4px 12px' }}>
      {on ? okText : offText}
    </span>
  );
}
function Field({ label, children, style }) {
  return <label style={{ display: 'block', ...style }}>
    <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 5 }}>{label}</span>
    {children}
  </label>;
}
/* Inline cover-image cell: shows a 56×56 thumb, hover overlay reveals upload
   + delete shortcuts. Clicking the thumb (or the empty placeholder) opens the
   file picker — no separate "Upload" page needed. */
function CoverCell({ product, onUpload, onRemove, busy }) {
  const inputId = `cover-input-${product.id}`;
  const [cropDialog, cropFile] = useImageCrop();
  const hasImage = !!product.image;
  const tooltip = 'Klik untuk upload cover\n'
    + 'Format: JPG · PNG · WEBP · GIF · SVG\n'
    + 'Rasio ideal: 16:10 (mis. 800×500 / 1600×1000)\n'
    + 'Maks 2 MB';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
      {cropDialog}
      <div style={{ position: 'relative', width: 56, height: 56 }}>
        <label htmlFor={inputId} style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: 56, height: 56, borderRadius: 10,
          border: hasImage ? '1px solid #e2e8f0' : '1px dashed #cbd5e1',
          background: hasImage ? '#fff' : '#f8fafc',
          cursor: busy ? 'wait' : 'pointer', overflow: 'hidden',
        }} title={tooltip}>
          {hasImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.image} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <Upload size={18} color="#94a3b8" />
          )}
        </label>
      <input
        id={inputId} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" style={{ display: 'none' }}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) cropFile(f).then((out) => { if (out) onUpload(out); }); }}
        disabled={busy}
      />
        {hasImage && (
          <button type="button" onClick={onRemove} disabled={busy} title="Hapus cover"
            style={{
              position: 'absolute', top: -6, right: -6, width: 20, height: 20,
              borderRadius: 999, border: '1px solid #fecaca', background: '#fff',
              color: '#dc2626', cursor: busy ? 'wait' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
              boxShadow: '0 2px 6px rgba(0,0,0,.1)',
            }}>
            <ImageOff size={11} />
          </button>
        )}
      </div>
      {!hasImage && (
        <span style={{ fontSize: 10, color: '#94a3b8', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
          16:10 · maks 2MB
        </span>
      )}
    </div>
  );
}

function Th({ children }) { return <th style={{ padding: '8px 10px', fontWeight: 600, fontSize: 12 }}>{children}</th>; }
function Td({ children }) { return <td style={{ padding: '10px 10px', verticalAlign: 'top' }}>{children}</td>; }
function Empty({ text }) { return <div style={{ textAlign: 'center', color: '#94a3b8', padding: 24, fontSize: 13 }}>{text}</div>; }
function IconBtn({ children, title, onClick, disabled, danger }) {
  return <button title={title} onClick={onClick} disabled={disabled} style={{
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32,
    borderRadius: 7, border: '1px solid #e2e8f0', background: '#fff', cursor: disabled ? 'default' : 'pointer',
    color: danger ? '#dc2626' : '#475569', opacity: disabled ? 0.5 : 1,
  }}>{children}</button>;
}
