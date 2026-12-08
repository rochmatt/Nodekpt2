'use client';

/**
 * Admin — 711Proxy (PROXY_711) control panel.
 *
 * Sections, in the order an operator actually works:
 *   1. Pool      — upstream accounting + the pre-system BASELINE (quota already
 *                  bought and hand-assigned before this system existed). This is a
 *                  RECONCILIATION REFERENCE; it does NOT gate sales.
 *   2. Purchases — each bulk top-up = the COGS ledger. FX is frozen per purchase,
 *                  so historical cost never moves when the rate does.
 *   3. CDKeys    — THE ACTUAL SELLABLE STOCK. Keys are generated in the 711Proxy
 *                  dashboard and pasted here; a buyer receives one instantly on
 *                  payment. Sales are gated on holding an UNUSED key of exactly
 *                  the SKU's size, because it is unestablished whether 711Proxy
 *                  debits the balance at generation or at redemption — counting
 *                  keys in hand is correct under either.
 *   4. Catalogue — SKUs. The server enforces sell > COGS and sell < 711Proxy
 *                  retail, so a losing or uncompetitive price is rejected with a
 *                  readable 400 rather than silently listed.
 *   5. Queues    — LEGACY manual-assign path (retired 2026-07-27), kept so any
 *                  pre-switch order can still be completed by hand.
 *
 * All copy is hardcoded Indonesian, consistent with the rest of /admin (this area
 * is not i18n'd yet).
 */
import { useEffect, useState, useCallback } from 'react';
import { Globe, RefreshCw, Plus, Check, X, AlertTriangle, Upload, ImageOff } from 'lucide-react';
import { api } from '../../lib/api';
import { useImageCrop } from '../../components/ImageCropDialog';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const rupiah = (n) => (n == null ? '—' : 'Rp ' + Number(n).toLocaleString('id-ID'));
const KIND_LABEL = { RESIDENTIAL_GB: 'Residential — GB', RESIDENTIAL_IP: 'Residential — IP' };

function Card({ title, children, action }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', marginBottom: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 13.5 }}>{title}</strong>
        {action}
      </div>
      <div style={{ padding: 14 }}>{children}</div>
    </div>
  );
}

export default function AdminProxy711Page() {
  const { addToast } = useToast();
  const [status, setStatus] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);
  const [links, setLinks] = useState([]);
  const [queue, setQueue] = useState([]);
  const [keys, setKeys] = useState([]);
  const [keyInv, setKeyInv] = useState(null);
  const [keyForm, setKeyForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [baseForm, setBaseForm] = useState(null);   // { kind, baselineQty, assigned, lowThreshold }
  const [purForm, setPurForm] = useState(null);
  const [skuForm, setSkuForm] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, p, pr, l, q, k] = await Promise.all([
        api.get('/api/admin/proxy711/status'),
        api.get('/api/admin/proxy711/purchases'),
        api.get('/api/admin/proxy711/products'),
        api.get('/api/admin/proxy711/member-links'),
        api.get('/api/admin/proxy711/queue'),
        api.get('/api/admin/proxy711/cdkeys'),
      ]);
      setStatus(s); setPurchases(p.purchases || []); setProducts(pr.products || []);
      setLinks(l.links || []); setQueue(q.queue || []);
      setKeys(k.cdkeys || []); setKeyInv(k.inventory || null);
    } catch (e) {
      addToast(e.message || 'Gagal memuat data 711Proxy', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function act(fn, okMsg) {
    setBusy(true);
    try { await fn(); if (okMsg) addToast(okMsg, 'success'); await load(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }

  // Cover thumbnail — same /uploads/packages/ pipeline as the 9proxy line.
  async function uploadCover(p, file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return addToast('Gambar maksimal 2 MB', 'error');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`/api/admin/proxy711/products/${p.id}/image`, fd);
      addToast('Cover diperbarui', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Upload gagal', 'error'); }
    finally { setBusy(false); }
  }

  async function removeCover(p) {
    if (!confirm('Hapus cover produk ini?')) return;
    setBusy(true);
    try {
      await api.delete(`/api/admin/proxy711/products/${p.id}/image`);
      addToast('Cover dihapus', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }

  if (loading && !status) return <PageSkeleton />;

  const pools = status?.pools || [];

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Globe size={22} /> 711Proxy
        </h1>
        <p className={styles.pageSubtitle}>
          Jual proxy residential (GB &amp; IP) sekali bayar dari saldo enterprise 711Proxy. Assign manual lewat dashboard 711Proxy.
        </p>
      </div>

      {/* Line switch + config summary */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
        <div style={{ flex: '1 1 180px', background: status?.enabled ? '#dcfce7' : '#fef3c7', border: `1px solid ${status?.enabled ? '#86efac' : '#fde68a'}`, borderRadius: 10, padding: '10px 12px' }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: status?.enabled ? '#166534' : '#92400e' }}>PENJUALAN</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: status?.enabled ? '#166534' : '#92400e' }}>
            {status?.enabled ? 'AKTIF' : 'NONAKTIF'}
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            Ubah di Settings → <code>proxy711.enabled</code>
          </div>
        </div>
        <div style={{ flex: '1 1 180px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 12px' }}>
          <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>Kode undangan</div>
          <div style={{ fontSize: 15, fontWeight: 800, fontFamily: 'var(--font-mono)' }}>{status?.inviteCode || '— belum diisi'}</div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>SLA assign {status?.assignSlaHours}j · berlaku {status?.validityDays}h</div>
        </div>
        <div style={{ flex: '1 1 180px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 12px' }}>
          <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>Katalog</div>
          <div style={{ fontSize: 15, fontWeight: 800 }}>{status?.products?.active || 0} aktif / {status?.products?.total || 0}</div>
          {status?.products?.outOfStockActive > 0 && (
            <div style={{ fontSize: 11, color: '#b45309', marginTop: 2 }}>{status.products.outOfStockActive} SKU aktif tak muat stok</div>
          )}
        </div>
      </div>

      {/* ---------------- POOLS ---------------- */}
      <Card
        title="Stok pool upstream"
        action={<button className="btn btn-secondary btn-sm" onClick={load} disabled={busy}><RefreshCw size={13} /> Muat ulang</button>}
      >
        <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.55 }}>
          <strong>Baseline</strong> = kuota yang sudah kamu beli SEBELUM sistem ini ada, dan <strong>assigned</strong> = yang sudah kamu bagikan manual ke member.
          Isi keduanya sekali saat go-live dari dashboard enterprise; kalau tidak, rekonsiliasi akan selalu melaporkan selisih palsu.
          Total stok = baseline + seluruh pembelian tercatat.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 640 }}>
            <thead><tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'right' }}>
              <th style={{ textAlign: 'left', padding: '7px 10px' }}>Pool</th>
              <th style={{ padding: '7px 10px' }}>Baseline</th>
              <th style={{ padding: '7px 10px' }}>Total dibeli</th>
              <th style={{ padding: '7px 10px' }}>Ter-assign</th>
              <th style={{ padding: '7px 10px' }}>Ditahan</th>
              <th style={{ padding: '7px 10px' }}>Sisa</th>
              <th style={{ padding: '7px 10px' }} />
            </tr></thead>
            <tbody>
              {pools.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid #f1f5f9', textAlign: 'right' }}>
                  <td style={{ textAlign: 'left', padding: '7px 10px' }}>
                    {KIND_LABEL[p.kind] || p.kind}
                    {p.low && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>STOK RENDAH</span>}
                  </td>
                  <td style={{ padding: '7px 10px' }}>{p.baselineQty}</td>
                  <td style={{ padding: '7px 10px' }}>{p.purchased}</td>
                  <td style={{ padding: '7px 10px' }}>{p.assigned}</td>
                  <td style={{ padding: '7px 10px', color: p.reserved > 0 ? '#b45309' : '#94a3b8' }}>{p.reserved}</td>
                  <td style={{ padding: '7px 10px', fontWeight: 800, color: p.assignable > 0 ? '#15803d' : '#dc2626' }}>
                    {p.assignable} {p.unit}
                    {p.assignablePct != null && <span style={{ color: '#94a3b8', fontWeight: 400 }}> ({p.assignablePct}%)</span>}
                  </td>
                  <td style={{ padding: '7px 10px' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setBaseForm({ kind: p.kind, baselineQty: String(p.baselineQty), assigned: String(p.assigned), lowThreshold: String(p.lowThreshold) })}>
                      Set baseline
                    </button>
                  </td>
                </tr>
              ))}
              {!pools.length && <tr><td colSpan={7} style={{ padding: 16, textAlign: 'center', color: '#94a3b8' }}>Belum ada pool.</td></tr>}
            </tbody>
          </table>
        </div>

        {baseForm && (
          <div className="p711form" style={{ marginTop: 12, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong style={{ fontSize: 12.5 }}>Baseline — {KIND_LABEL[baseForm.kind]}</strong>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>Baseline (pra-sistem)
                <input type="number" step="0.0001" className="form-input" value={baseForm.baselineQty} onChange={(e) => setBaseForm({ ...baseForm, baselineQty: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>Sudah ter-assign
                <input type="number" step="0.0001" className="form-input" value={baseForm.assigned} onChange={(e) => setBaseForm({ ...baseForm, assigned: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>Ambang stok rendah
                <input type="number" step="0.0001" className="form-input" value={baseForm.lowThreshold} onChange={(e) => setBaseForm({ ...baseForm, lowThreshold: e.target.value })} />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setBaseForm(null)} disabled={busy}>Batal</button>
              <button className="btn btn-primary btn-sm" disabled={busy}
                onClick={() => act(async () => {
                  await api.put(`/api/admin/proxy711/pools/${baseForm.kind}`, {
                    baselineQty: baseForm.baselineQty, assigned: baseForm.assigned, lowThreshold: baseForm.lowThreshold,
                  });
                  setBaseForm(null);
                }, 'Baseline disimpan')}>Simpan</button>
            </div>
          </div>
        )}
      </Card>

      {/* ---------------- PURCHASES ---------------- */}
      <Card
        title={`Pembelian upstream (${purchases.length})`}
        action={!purForm && <button className="btn btn-primary btn-sm" onClick={() => setPurForm({ kind: 'RESIDENTIAL_GB', qty: '', qtyBonus: '', amountNative: '', currency: 'USD', upstreamRef: '', purchasedAt: '', note: '' })}><Plus size={13} /> Catat pembelian</button>}
      >
        {purForm && (
          <div className="p711form" style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, padding: 12, marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label style={{ flex: '1 1 150px', fontSize: 12 }}>Pool
                <select className="form-input" value={purForm.kind} onChange={(e) => setPurForm({ ...purForm, kind: e.target.value })}>
                  <option value="RESIDENTIAL_GB">Residential — GB</option>
                  <option value="RESIDENTIAL_IP">Residential — IP</option>
                </select>
              </label>
              <label style={{ flex: '1 1 110px', fontSize: 12 }}>Jumlah
                <input type="number" step="0.0001" className="form-input" value={purForm.qty} placeholder="1000" onChange={(e) => setPurForm({ ...purForm, qty: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 110px', fontSize: 12 }}>Bonus
                <input type="number" step="0.0001" className="form-input" value={purForm.qtyBonus} placeholder="0" onChange={(e) => setPurForm({ ...purForm, qtyBonus: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 110px', fontSize: 12 }}>Nominal
                <input type="number" step="0.0001" className="form-input" value={purForm.amountNative} placeholder="650" onChange={(e) => setPurForm({ ...purForm, amountNative: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 90px', fontSize: 12 }}>Mata uang
                <select className="form-input" value={purForm.currency} onChange={(e) => setPurForm({ ...purForm, currency: e.target.value })}>
                  <option>USD</option><option>EUR</option>
                </select>
              </label>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>Tanggal
                <input type="date" className="form-input" value={purForm.purchasedAt} onChange={(e) => setPurForm({ ...purForm, purchasedAt: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 150px', fontSize: 12 }}>No. order 711Proxy
                <input className="form-input" value={purForm.upstreamRef} onChange={(e) => setPurForm({ ...purForm, upstreamRef: e.target.value })} />
              </label>
            </div>
            <div style={{ fontSize: 11.5, color: '#475569' }}>
              Kurs dibekukan saat disimpan, jadi biaya historis tidak berubah walau kurs bergerak. Bonus menurunkan biaya per unit.
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setPurForm(null)} disabled={busy}>Batal</button>
              <button className="btn btn-primary btn-sm" disabled={busy}
                onClick={() => act(async () => { await api.post('/api/admin/proxy711/purchases', purForm); setPurForm(null); }, 'Pembelian dicatat')}>Simpan</button>
            </div>
          </div>
        )}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 680 }}>
            <thead><tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'right' }}>
              <th style={{ textAlign: 'left', padding: '7px 10px' }}>Tanggal</th>
              <th style={{ textAlign: 'left', padding: '7px 10px' }}>Ref</th>
              <th style={{ padding: '7px 10px' }}>Jumlah</th>
              <th style={{ padding: '7px 10px' }}>Nominal</th>
              <th style={{ padding: '7px 10px' }}>Biaya IDR</th>
              <th style={{ padding: '7px 10px' }}>Per unit</th>
              <th style={{ padding: '7px 10px' }} />
            </tr></thead>
            <tbody>
              {purchases.map((r) => (
                <tr key={r.id} style={{ borderTop: '1px solid #f1f5f9', textAlign: 'right' }}>
                  <td style={{ textAlign: 'left', padding: '7px 10px' }}>{new Date(r.purchasedAt).toLocaleDateString('id-ID')}</td>
                  <td style={{ textAlign: 'left', padding: '7px 10px', fontFamily: 'var(--font-mono)' }}>{r.upstreamRef || '—'}</td>
                  <td style={{ padding: '7px 10px' }}>{r.qtyEffective}{r.qtyBonus > 0 && <span style={{ color: '#15803d' }}> (+{r.qtyBonus})</span>}</td>
                  <td style={{ padding: '7px 10px' }}>{r.currency} {r.amountNative}</td>
                  <td style={{ padding: '7px 10px' }}>{rupiah(r.costIdr)}</td>
                  <td style={{ padding: '7px 10px' }}>{rupiah(r.unitCostIdr)}</td>
                  <td style={{ padding: '7px 10px' }}>
                    <button className="btn btn-secondary btn-sm" style={{ color: '#dc2626' }} disabled={busy}
                      onClick={() => { if (confirm('Hapus catatan pembelian ini? Stok pool akan dikurangi.')) act(() => api.delete(`/api/admin/proxy711/purchases/${r.id}`), 'Dihapus'); }}>Hapus</button>
                  </td>
                </tr>
              ))}
              {!purchases.length && <tr><td colSpan={7} style={{ padding: 16, textAlign: 'center', color: '#94a3b8' }}>Belum ada pembelian tercatat.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ---------------- CDKEY INVENTORY ---------------- */}
      <Card
        title={`Inventaris CDKey${keyInv ? ` — ${(keyInv.groups.find((g) => g.status === 'UNUSED') ? keyInv.groups.filter((g) => g.status === 'UNUSED').reduce((s2, g) => s2 + g.count, 0) : 0)} siap jual` : ''}`}
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            {keyInv?.deadStock > 0 && (
              <button className="btn btn-secondary btn-sm" disabled={busy}
                onClick={() => act(() => api.post('/api/admin/proxy711/cdkeys/expire-stale', {}), 'Kunci kedaluwarsa ditandai')}>
                Tandai {keyInv.deadStock} kedaluwarsa
              </button>
            )}
            {!keyForm && <button className="btn btn-primary btn-sm" onClick={() => setKeyForm({ kind: 'RESIDENTIAL_IP', qty: '', codes: '', expiresAt: '', batchRef: '' })}><Plus size={13} /> Impor CDKey</button>}
          </div>
        }
      >
        <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.55 }}>
          Ini <strong>stok jual yang sebenarnya</strong> — customer menerima CDKey secara instan, tanpa perlu jadi Invited Member.
          Generate kunci di dashboard 711Proxy (CDKey → Residential Proxies-GB/IP → Generate), lalu tempel di sini.
          <strong> Jumlah per kunci harus SAMA PERSIS</strong> dengan qty SKU-nya — kunci 50 IP tidak bisa memenuhi SKU 100 IP.
        </p>

        {keyInv && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            {keyInv.groups.map((g) => (
              <span key={g.status + g.qty + g.unit} style={{
                fontSize: 11.5, fontWeight: 700, padding: '3px 9px', borderRadius: 999,
                background: g.status === 'UNUSED' ? '#dcfce7' : g.status === 'DELIVERED' ? '#e0f2fe' : '#f1f5f9',
                color: g.status === 'UNUSED' ? '#166534' : g.status === 'DELIVERED' ? '#075985' : '#475569',
              }}>{g.qty} {g.unit} · {g.status} · {g.count}</span>
            ))}
            {keyInv.expiringSoon > 0 && (
              <span style={{ fontSize: 11.5, fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>
                {keyInv.expiringSoon} kedaluwarsa &lt;14 hari
              </span>
            )}
          </div>
        )}

        {keyForm && (
          <div className="p711form" style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, padding: 12, marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label style={{ flex: '1 1 150px', fontSize: 12 }}>Jenis
                <select className="form-input" value={keyForm.kind} onChange={(e) => setKeyForm({ ...keyForm, kind: e.target.value })}>
                  <option value="RESIDENTIAL_IP">Residential — IP</option>
                  <option value="RESIDENTIAL_GB">Residential — GB</option>
                </select>
              </label>
              <label style={{ flex: '1 1 120px', fontSize: 12 }}>Jumlah per kunci
                <input type="number" step="0.0001" className="form-input" value={keyForm.qty} placeholder="50" onChange={(e) => setKeyForm({ ...keyForm, qty: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>Kedaluwarsa (opsional)
                <input type="date" className="form-input" value={keyForm.expiresAt} onChange={(e) => setKeyForm({ ...keyForm, expiresAt: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>Label batch
                <input className="form-input" value={keyForm.batchRef} placeholder="2026-07-27" onChange={(e) => setKeyForm({ ...keyForm, batchRef: e.target.value })} />
              </label>
            </div>
            <label style={{ fontSize: 12 }}>CDKey (satu per baris)
              <textarea className="form-input" rows={5} value={keyForm.codes} placeholder={'KEY-XXXX-1111\nKEY-XXXX-2222'} onChange={(e) => setKeyForm({ ...keyForm, codes: e.target.value })} />
            </label>
            <div style={{ fontSize: 11.5, color: '#475569' }}>Kode dienkripsi saat disimpan dan hanya dibuka untuk pembeli yang sudah bayar.</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setKeyForm(null)} disabled={busy}>Batal</button>
              <button className="btn btn-primary btn-sm" disabled={busy}
                onClick={() => act(async () => { const r = await api.post('/api/admin/proxy711/cdkeys', keyForm); setKeyForm(null); addToast(`${r.imported} CDKey diimpor`, 'success'); }, null)}>Impor</button>
            </div>
          </div>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 660 }}>
            <thead><tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'left' }}>
              <th style={{ padding: '7px 10px' }}>Kode</th>
              <th style={{ padding: '7px 10px' }}>Jumlah</th>
              <th style={{ padding: '7px 10px' }}>Status</th>
              <th style={{ padding: '7px 10px' }}>Order</th>
              <th style={{ padding: '7px 10px' }}>Kedaluwarsa</th>
              <th style={{ padding: '7px 10px' }}>Batch</th>
              <th style={{ padding: '7px 10px' }} />
            </tr></thead>
            <tbody>
              {keys.slice(0, 60).map((k) => (
                <tr key={k.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '7px 10px', fontFamily: 'var(--font-mono)' }}>{k.codeHint || '—'}</td>
                  <td style={{ padding: '7px 10px' }}>{k.qty} {k.unit}</td>
                  <td style={{ padding: '7px 10px' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '1px 7px', borderRadius: 999,
                      background: k.status === 'UNUSED' ? '#dcfce7' : k.status === 'DELIVERED' ? '#e0f2fe' : '#f1f5f9',
                      color: k.status === 'UNUSED' ? '#166534' : k.status === 'DELIVERED' ? '#075985' : '#475569' }}>{k.status}</span>
                  </td>
                  <td style={{ padding: '7px 10px' }}>{k.orderNumber || '—'}</td>
                  <td style={{ padding: '7px 10px' }}>{k.expiresAt ? new Date(k.expiresAt).toLocaleDateString('id-ID') : '—'}</td>
                  <td style={{ padding: '7px 10px', color: '#94a3b8' }}>{k.batchRef || '—'}</td>
                  <td style={{ padding: '7px 10px', textAlign: 'right' }}>
                    {(k.status === 'UNUSED' || k.status === 'RESERVED') && (
                      <button className="btn btn-secondary btn-sm" style={{ color: '#dc2626' }} disabled={busy}
                        onClick={() => { const r = prompt('Alasan write-off:'); if (r !== null) act(() => api.post('/api/admin/proxy711/cdkeys/revoke', { ids: [k.id], reason: r }), 'Kunci di-write-off'); }}>
                        Write-off
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!keys.length && <tr><td colSpan={7} style={{ padding: 16, textAlign: 'center', color: '#94a3b8' }}>Belum ada CDKey. Impor dulu supaya produk bisa dijual.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ---------------- CATALOGUE ---------------- */}
      <Card
        title={`Katalog (${products.length})`}
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            {status?.products?.outOfStockActive > 0 && (
              <button className="btn btn-secondary btn-sm" disabled={busy}
                onClick={() => act(() => api.post('/api/admin/proxy711/products/deactivate-out-of-stock', {}), 'SKU tak muat stok dinonaktifkan')}>
                <AlertTriangle size={13} /> Nonaktifkan yang tak muat
              </button>
            )}
            {!skuForm && <button className="btn btn-primary btn-sm" onClick={() => setSkuForm({ poolKind: 'RESIDENTIAL_GB', qty: '', name: '', description: '', priceMonthly: '', retailRefIdr: '', cogsIdr: '', isActive: false })}><Plus size={13} /> SKU baru</button>}
          </div>
        }
      >
        {skuForm && (
          <div className="p711form" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label style={{ flex: '1 1 150px', fontSize: 12 }}>Pool
                <select className="form-input" value={skuForm.poolKind} onChange={(e) => setSkuForm({ ...skuForm, poolKind: e.target.value })}>
                  <option value="RESIDENTIAL_GB">Residential — GB</option>
                  <option value="RESIDENTIAL_IP">Residential — IP</option>
                </select>
              </label>
              <label style={{ flex: '1 1 200px', fontSize: 12 }}>Nama produk
                <input className="form-input" value={skuForm.name} placeholder="Residential 5 GB" onChange={(e) => setSkuForm({ ...skuForm, name: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 100px', fontSize: 12 }}>Jumlah
                <input type="number" step="0.0001" className="form-input" value={skuForm.qty} placeholder="5" onChange={(e) => setSkuForm({ ...skuForm, qty: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>Harga jual
                <input type="number" className="form-input" value={skuForm.priceMonthly} placeholder="184000" onChange={(e) => setSkuForm({ ...skuForm, priceMonthly: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>Retail 711Proxy
                <input type="number" className="form-input" value={skuForm.retailRefIdr} placeholder="254925" onChange={(e) => setSkuForm({ ...skuForm, retailRefIdr: e.target.value })} />
              </label>
              <label style={{ flex: '1 1 130px', fontSize: 12 }}>COGS (opsional)
                <input type="number" className="form-input" value={skuForm.cogsIdr} placeholder="otomatis dari pembelian" onChange={(e) => setSkuForm({ ...skuForm, cogsIdr: e.target.value })} />
              </label>
            </div>
            <label style={{ fontSize: 12 }}>Deskripsi (opsional)
              <textarea className="form-input" rows={2} value={skuForm.description} placeholder="Mis. Cocok untuk multi-akun, verifikasi, dan tugas pendek. Kuota masuk ke akun 711Proxy-mu." onChange={(e) => setSkuForm({ ...skuForm, description: e.target.value })} />
            </label>
            <div style={{ fontSize: 11.5, color: '#475569' }}>
              Harga jual harus <strong>di atas COGS</strong> dan <strong>di bawah harga retail 711Proxy</strong> — kalau tidak, sistem menolak: customer yang teliti akan beli langsung ke 711Proxy.
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setSkuForm(null)} disabled={busy}>Batal</button>
              <button className="btn btn-primary btn-sm" disabled={busy}
                onClick={() => act(async () => { await api.post('/api/admin/proxy711/products', skuForm); setSkuForm(null); }, 'SKU dibuat (masih nonaktif)')}>Simpan</button>
            </div>
          </div>
        )}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 780 }}>
            <thead><tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'right' }}>
              <th style={{ textAlign: 'center', padding: '7px 10px', width: 64 }}>Cover</th>
              <th style={{ textAlign: 'left', padding: '7px 10px' }}>Produk</th>
              <th style={{ padding: '7px 10px' }}>Jumlah</th>
              <th style={{ padding: '7px 10px' }}>Harga</th>
              <th style={{ padding: '7px 10px' }}>COGS</th>
              <th style={{ padding: '7px 10px' }}>Margin</th>
              <th style={{ padding: '7px 10px' }}>Stok</th>
              <th style={{ padding: '7px 10px' }}>Aktif</th>
              <th style={{ padding: '7px 10px' }} />
            </tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid #f1f5f9', textAlign: 'right' }}>
                  <td style={{ padding: '7px 10px', textAlign: 'center' }}>
                    <CoverCell product={p} onUpload={(file) => uploadCover(p, file)} onRemove={() => removeCover(p)} busy={busy} />
                  </td>
                  <td style={{ textAlign: 'left', padding: '7px 10px' }}>
                    {p.name}
                    <div style={{ fontSize: 10.5, color: '#94a3b8' }}>{KIND_LABEL[p.poolKind] || p.poolKind}</div>
                  </td>
                  <td style={{ padding: '7px 10px' }}>{p.qty} {p.unit}</td>
                  <td style={{ padding: '7px 10px' }}>{rupiah(p.priceIdr)}</td>
                  <td style={{ padding: '7px 10px', color: '#b45309' }}>{rupiah(p.cogsIdr)}</td>
                  <td style={{ padding: '7px 10px', fontWeight: 700, color: p.marginPct != null && p.marginPct < 30 ? '#dc2626' : '#15803d' }}>
                    {p.marginPct != null ? `${p.marginPct}%` : '—'}
                  </td>
                  <td style={{ padding: '7px 10px', color: p.inStock ? '#15803d' : '#dc2626' }}>
                    {p.inStock ? `${p.keysAvailable} kunci` : 'habis'}
                  </td>
                  <td style={{ padding: '7px 10px' }}>
                    <button className="btn btn-secondary btn-sm" disabled={busy}
                      onClick={() => act(() => api.put(`/api/admin/proxy711/products/${p.id}`, { isActive: !p.isActive }), p.isActive ? 'Dinonaktifkan' : 'Diaktifkan')}>
                      {p.isActive ? 'ON' : 'OFF'}
                    </button>
                  </td>
                  <td style={{ padding: '7px 10px' }}>
                    <button className="btn btn-secondary btn-sm" style={{ color: '#dc2626' }} disabled={busy}
                      onClick={() => { if (confirm(`Hapus/nonaktifkan "${p.name}"?`)) act(() => api.delete(`/api/admin/proxy711/products/${p.id}`), 'Selesai'); }}>Hapus</button>
                  </td>
                </tr>
              ))}
              {!products.length && <tr><td colSpan={9} style={{ padding: 16, textAlign: 'center', color: '#94a3b8' }}>Belum ada SKU.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ---------------- MEMBER LINKS ---------------- */}
      <Card title={`Verifikasi akun 711Proxy (${links.length})`}>
        <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 10px', lineHeight: 1.55 }}>
          Cek email berikut di dashboard enterprise → <strong>Invited Members</strong>. Jika ada, klik Verifikasi —
          order customer yang menunggu akan otomatis masuk antrean assign.
        </p>
        {!links.length ? <p style={{ color: '#94a3b8', margin: 0 }}>Tidak ada yang menunggu verifikasi.</p> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {links.map((l) => (
              <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px' }}>
                <div style={{ fontSize: 12.5 }}>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>{l.memberEmail}</strong>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>
                    {l.user?.name || l.user?.email} · diajukan {new Date(l.createdAt).toLocaleString('id-ID')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-primary btn-sm" disabled={busy}
                    onClick={() => act(() => api.post(`/api/admin/proxy711/member-links/${l.id}/verify`, {}), 'Terverifikasi')}>
                    <Check size={13} /> Verifikasi
                  </button>
                  <button className="btn btn-secondary btn-sm" style={{ color: '#dc2626' }} disabled={busy}
                    onClick={() => { const r = prompt('Alasan penolakan:'); if (r !== null) act(() => api.post(`/api/admin/proxy711/member-links/${l.id}/reject`, { reason: r }), 'Ditolak'); }}>
                    <X size={13} /> Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* ---------------- ASSIGN QUEUE ---------------- */}
      <Card title={`Antrean assign (${queue.length})`}>
        <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 10px', lineHeight: 1.55 }}>
          Uang customer <strong>sudah terpotong</strong> di antrean ini. Assign kuota di dashboard 711Proxy
          (Assign Proxies → pilih member → isi jumlah), lalu klik Konfirmasi dengan referensi transaksinya.
          Konfirmasi inilah yang memindahkan stok dari <em>ditahan</em> ke <em>ter-assign</em>.
        </p>
        {!queue.length ? <p style={{ color: '#94a3b8', margin: 0 }}>Antrean kosong.</p> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {queue.map((q) => (
              <div key={q.orderId} style={{ border: `1px solid ${q.slaBreached ? '#fecaca' : '#e2e8f0'}`, background: q.slaBreached ? '#fef2f2' : '#fff', borderRadius: 8, padding: '9px 11px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 12.5 }}>
                    <strong>{q.orderNumber}</strong> · {q.qty} {q.unit} · {rupiah(q.amount)}
                    <div style={{ color: '#94a3b8', fontSize: 11 }}>
                      {q.buyer?.email} · member: {q.memberEmail || '— belum ada'} ({q.memberStatus || '-'}) · {q.ageHours}j
                      {q.slaBreached && <strong style={{ color: '#dc2626' }}> · SLA TERLAMPAUI</strong>}
                    </div>
                    {q.lastError && <div style={{ color: '#b91c1c', fontSize: 11 }}>{q.lastError}</div>}
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#e0f2fe', color: '#075985' }}>{q.status}</span>
                </div>
                {q.status === 'ASSIGNING' && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                    <button className="btn btn-primary btn-sm" disabled={busy}
                      onClick={() => {
                        const ref = prompt('Referensi transaksi assign di 711Proxy (opsional):') ?? '';
                        act(() => api.post(`/api/admin/proxy711/orders/${q.orderId}/confirm-assign`, { upstreamRef: ref }), 'Assign dikonfirmasi — kuota terkirim');
                      }}>
                      <Check size={13} /> Konfirmasi assign
                    </button>
                    <button className="btn btn-secondary btn-sm" style={{ color: '#dc2626' }} disabled={busy}
                      onClick={() => { const r = prompt('Alasan gagal:'); if (r !== null) act(() => api.post(`/api/admin/proxy711/orders/${q.orderId}/mark-failed`, { reason: r }), 'Ditandai gagal'); }}>
                      Tandai gagal
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

/* Inline cover-image cell (same UX as the 9proxy admin): a 56×56 thumb; clicking
   it (or the empty placeholder) opens the file picker, and a small badge removes
   the current cover. Reuses the /uploads/packages/ pipeline via the backend. */
function CoverCell({ product, onUpload, onRemove, busy }) {
  const inputId = `cover711-input-${product.id}`;
  const [cropDialog, cropFile] = useImageCrop();
  const hasImage = !!product.image;
  const tooltip = 'Klik untuk upload cover\n'
    + 'Format: JPG · PNG · WEBP · GIF · SVG\n'
    + 'Rasio ideal: 16:10 (mis. 800×500 / 1600×1000)\n'
    + 'Maks 2 MB';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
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
