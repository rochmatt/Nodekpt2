'use client';

/**
 * Admin WebHorizon VPS fulfillment console. Lists WebHorizon orders awaiting
 * fulfillment and lets the owner DELIVER them (enter the IP + root password
 * after placing/paying the order at clients.webhorizon.net) or CANCEL + refund
 * the buyer. Manual completion step of the semi-manual model (mirrors /admin/qde).
 */
import { useEffect, useState } from 'react';
import { Cloud, RefreshCw, Send, XCircle, AlertTriangle, ExternalLink, RotateCw, X, Loader2, Wallet, KeyRound, Disc } from 'lucide-react';
import { api } from '../../lib/api';
import PackageCoverGrid from '../../components/PackageCoverGrid';
import ActiveResellerVps from '../../components/ActiveResellerVps';
import EscapeToClose from '../../components/EscapeToClose';

const idr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

const inputStyle = {
  width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7,
  fontSize: 13, color: '#0f172a', background: '#fff', boxSizing: 'border-box',
};
const btn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px',
  borderRadius: 7, border: '1px solid transparent', fontSize: 13, fontWeight: 700,
  cursor: 'pointer',
};

export default function AdminWebHorizonPage() {
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null); // { type: 'ok' | 'err', text }
  const [forms, setForms] = useState({});
  const [busy, setBusy] = useState(null);
  const [cancelFor, setCancelFor] = useState(null); // item pending cancel+refund confirmation
  // Bandwidth alert relay — WebHorizon's usage % lives only in the emails it
  // sends us; the admin retypes the order number + % from that email.
  const [bw, setBw] = useState({ orderNumber: '', usedPercent: '', limitText: '1024 GB', resetText: '' });
  const [bwBusy, setBwBusy] = useState(false);

  const load = () => {
    setLoading(true);
    api.get('/api/admin/webhorizon/pending')
      .then((d) => setItems(d.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const setField = (id, k, v) => setForms((f) => ({ ...f, [id]: { ...(f[id] || {}), [k]: v } }));
  // Default login user by requested OS: Windows → Administrator, else root.
  const defaultUser = (it) => (it.osType === 'windows' ? 'Administrator' : 'root');

  const deliver = async (it) => {
    const id = it.id;
    const form = forms[id] || {};
    if (!form.ip && !form.password) { setMsg({ type: 'err', text: 'Isi minimal IP atau password.' }); return; }
    setBusy(id);
    try {
      const username = (form.username && form.username.trim()) || defaultUser(it);
      await api.post(`/api/admin/webhorizon/${id}/deliver`, { ...form, username, osType: it.osType });
      setMsg({ type: 'ok', text: 'VPS terkirim ke buyer — order jadi ACTIVE.' });
      load();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal mengirim.' }); }
    finally { setBusy(null); }
  };

  // Auto-fill IP/IPv6/serverId from the WebHorizon VirtFusion API — matches the
  // box by an entered server ID (UUID) or by the order number (box name).
  const autofill = async (it) => {
    setBusy(`${it.id}:vf`);
    try {
      const sid = (forms[it.id]?.vfServerId || '').trim();
      const r = await api.get(`/api/admin/webhorizon/${it.id}/vf-autofill${sid ? `?serverId=${encodeURIComponent(sid)}` : ''}`);
      if (!r?.ok) { setMsg({ type: 'err', text: r?.error || 'Tak bisa ambil dari VirtFusion.' }); return; }
      setForms((f) => ({ ...f, [it.id]: {
        ...(f[it.id] || {}),
        ip: r.ip || f[it.id]?.ip, ipv6: r.ipv6 || f[it.id]?.ipv6,
        hostname: r.hostname || f[it.id]?.hostname, vfServerId: r.vfServerId || f[it.id]?.vfServerId,
      } }));
      setMsg({ type: 'ok', text: `Terisi dari VirtFusion — IP ${r.ip || '(kosong)'}${r.suspended ? ' · ⚠ server SUSPENDED' : ''}` });
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal ambil dari VirtFusion.' }); }
    finally { setBusy(null); }
  };

  // Confirmed from the styled CancelRefundModal (no native confirm()). `reason`
  // is admin-typed (e.g. "Stok habis") and reaches the buyer via the refund tx.
  const cancel = async (id, reason) => {
    setBusy(id);
    try {
      const r = await api.post(`/api/admin/webhorizon/${id}/cancel`, { reason: (reason || '').trim() || 'Dibatalkan admin' });
      setMsg({ type: 'ok', text: `Dibatalkan + refund ${idr(r.refunded)}.` });
      load();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal membatalkan.' }); }
    finally { setBusy(null); setCancelFor(null); }
  };

  const sendBandwidthAlert = async () => {
    const orderNumber = bw.orderNumber.trim();
    const usedPercent = Number(bw.usedPercent);
    if (!orderNumber) { setMsg({ type: 'err', text: 'Isi nomor order (mis. KPT-0428).' }); return; }
    if (!Number.isFinite(usedPercent) || usedPercent < 1 || usedPercent > 100) {
      setMsg({ type: 'err', text: 'Persentase harus 1–100.' }); return;
    }
    setBwBusy(true);
    try {
      const r = await api.post('/api/admin/webhorizon/bandwidth-alert', {
        orderNumber, usedPercent, limitText: bw.limitText.trim(), resetText: bw.resetText.trim(),
      });
      setMsg({ type: 'ok', text: `Peringatan ${r.usedPercent}% terkirim ke ${r.buyer?.name || r.buyer?.email || 'buyer'}.` });
      setBw((b) => ({ ...b, orderNumber: '', usedPercent: '', resetText: '' }));
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal mengirim peringatan.' }); }
    finally { setBwBusy(false); }
  };

  const reseed = async () => {
    setBusy('reseed');
    try {
      const r = await api.post('/api/admin/webhorizon/reseed', {});
      setMsg({ type: 'ok', text: `Katalog di-reseed (${r.seeded} plan, ${r.variants ?? 0} varian).` });
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal reseed.' }); }
    finally { setBusy(null); }
  };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cloud size={22} color="#1e40af" /> WebHorizon VPS — Fulfillment
        </h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={reseed} disabled={busy === 'reseed'} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: busy === 'reseed' ? 0.6 : 1 }}>
            <RotateCw size={15} /> Reseed katalog
          </button>
          <button onClick={load} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>
      <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
        Order yang dibayar buyer muncul di sini. Buat + bayar order-nya di{' '}
        <a href="https://clients.webhorizon.net" target="_blank" rel="noreferrer" style={{ color: '#1e40af', fontWeight: 600 }}>
          clients.webhorizon.net <ExternalLink size={12} style={{ verticalAlign: -1 }} />
        </a>
        , lalu isi IP + password root di bawah untuk mengirim VPS ke buyer.
      </p>

      <PendingUpstreamCancels />
      <BuyerReinstalls />


      {msg && (
        <div style={{
          padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13.5, fontWeight: 600,
          background: msg.type === 'ok' ? '#f0fdf4' : '#fef2f2',
          color: msg.type === 'ok' ? '#166534' : '#991b1b',
          border: `1px solid ${msg.type === 'ok' ? '#bbf7d0' : '#fecaca'}`,
        }}>{msg.text}</div>
      )}

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
      ) : !items?.length ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', background: '#fff', border: '1px dashed #e2e8f0', borderRadius: 12 }}>
          <Cloud size={30} style={{ opacity: 0.4 }} /><div style={{ marginTop: 8 }}>Tidak ada order WebHorizon yang menunggu.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.map((it) => (
            <div key={it.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                <div>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 15 }}>{it.orderNumber || it.orderId?.slice(0, 8)}</div>
                  <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                    {it.buyer?.name || it.buyer?.email || '—'} · plan {it.productId} · {idr(it.monthlyPriceIdr)}/bln
                  </div>
                  {it.os && (
                    <div style={{ fontSize: 12, marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, padding: '3px 10px', borderRadius: 8, background: it.osType === 'windows' ? '#eff6ff' : '#f0fdf4', border: `1px solid ${it.osType === 'windows' ? '#bfdbfe' : '#bbf7d0'}`, color: it.osType === 'windows' ? '#1d4ed8' : '#15803d' }}>
                      OS diminta: {it.os}{it.osType === 'windows' ? ' · install Windows, user Administrator' : ''}
                    </div>
                  )}
                  {/* Order-time add-ons the buyer chose — the owner must select
                      the matching Traffic + IP options in the WHMCS order form. */}
                  {it.addons && (it.addons.traffic || it.addons.ip) && (
                    <div style={{ fontSize: 12, marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, padding: '3px 10px', borderRadius: 8, background: '#fff7ed', border: '1px solid #fed7aa', color: '#c2410c' }}>
                      Add-on: {[it.addons.traffic, it.addons.ip].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>{it.status}</span>
                  {it.vfServerId && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>VirtFusion #{it.vfServerId}</div>}
                </div>
              </div>
              {it.lastError && (
                <div style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 7, padding: '6px 10px', marginBottom: 12, display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                  <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} /> {it.lastError}
                </div>
              )}

              <div style={{ marginBottom: 10 }}>
                <button disabled={busy === `${it.id}:vf`} onClick={() => autofill(it)}
                  style={{ ...btn, background: '#ecfeff', border: '1px solid #a5f3fc', color: '#0e7490', opacity: busy === `${it.id}:vf` ? 0.6 : 1, fontSize: 12.5 }}>
                  {busy === `${it.id}:vf` ? <Loader2 size={14} className="spin" /> : <Cloud size={14} />} Ambil IP dari VirtFusion
                </button>
                <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 8 }}>otomatis cocokkan box bernama “{it.orderNumber}”, atau isi server ID dulu</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 10 }}>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>IP publik
                  <input style={inputStyle} placeholder="185.x.x.x" value={forms[it.id]?.ip || ''} onChange={(e) => setField(it.id, 'ip', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>User login
                  <input style={inputStyle} placeholder={defaultUser(it)} value={forms[it.id]?.username ?? defaultUser(it)} onChange={(e) => setField(it.id, 'username', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Password {defaultUser(it) === 'Administrator' ? 'Administrator' : 'root'}
                  <input style={inputStyle} placeholder="••••••••" value={forms[it.id]?.password || ''} onChange={(e) => setField(it.id, 'password', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Hostname (opsional)
                  <input style={inputStyle} placeholder="vps.example.com" value={forms[it.id]?.hostname || ''} onChange={(e) => setField(it.id, 'hostname', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>VirtFusion server ID (UUID, opsional)
                  <input style={inputStyle} placeholder="14e2a93d-4564-…" value={forms[it.id]?.vfServerId || ''} onChange={(e) => setField(it.id, 'vfServerId', e.target.value)} />
                </label>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button disabled={busy === it.id} onClick={() => deliver(it)} style={{ ...btn, background: '#1e40af', color: '#fff', opacity: busy === it.id ? 0.6 : 1 }}>
                  <Send size={15} /> Kirim ke buyer
                </button>
                <button disabled={busy === it.id} onClick={() => setCancelFor(it)} style={{ ...btn, background: '#fff', border: '1px solid #fecaca', color: '#b91c1c', opacity: busy === it.id ? 0.6 : 1 }}>
                  <XCircle size={15} /> Batalkan + refund
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {cancelFor && (
        <CancelRefundModal
          item={cancelFor}
          busy={busy === cancelFor.id}
          onConfirm={(reason) => cancel(cancelFor.id, reason)}
          onClose={() => { if (busy !== cancelFor.id) setCancelFor(null); }}
        />
      )}

      {/* Bandwidth alert relay — WebHorizon has no usage API, so the admin
          copies the order number + % from the WebHorizon warning email and we
          forward it to the buyer. */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18, marginTop: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={17} color="#ea580c" /> Peringatan bandwidth ke buyer
        </div>
        <p style={{ margin: '6px 0 14px', fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>
          WebHorizon tidak menyediakan API pemakaian bandwidth — angkanya cuma ada di email peringatan
          yang masuk ke kita. Salin nomor order + persentase dari email itu, sistem meneruskannya ke email &amp; dashboard buyer yang benar.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 12 }}>
          <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Nomor order
            <input style={inputStyle} placeholder="KPT-0428" value={bw.orderNumber}
              onChange={(e) => setBw((b) => ({ ...b, orderNumber: e.target.value }))} />
          </label>
          <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Pemakaian (%)
            <input style={inputStyle} type="number" min={1} max={100} placeholder="90" value={bw.usedPercent}
              onChange={(e) => setBw((b) => ({ ...b, usedPercent: e.target.value }))} />
          </label>
          <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Kuota (opsional)
            <input style={inputStyle} placeholder="1024 GB" value={bw.limitText}
              onChange={(e) => setBw((b) => ({ ...b, limitText: e.target.value }))} />
          </label>
          <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Reset (opsional)
            <input style={inputStyle} placeholder="21 Agustus 2026" value={bw.resetText}
              onChange={(e) => setBw((b) => ({ ...b, resetText: e.target.value }))} />
          </label>
        </div>
        <button disabled={bwBusy} onClick={sendBandwidthAlert}
          style={{ ...btn, background: '#ea580c', color: '#fff', opacity: bwBusy ? 0.6 : 1 }}>
          {bwBusy ? <Loader2 size={15} className="spin" /> : <Send size={15} />} Kirim ke buyer
        </button>
        <p style={{ margin: '10px 0 0', fontSize: 11.5, color: '#94a3b8', lineHeight: 1.5 }}>
          Isi 100% untuk memberi tahu buyer bahwa kecepatan sudah dibatasi. Di bawah 100% = peringatan dini.
        </p>
      </div>

      <ActiveResellerVps line="webhorizon" />

      <PackageCoverGrid
        basePath="/api/admin/webhorizon"
        title="Cover Produk WebHorizon"
        hint="Klik gambar untuk mengganti cover tiap produk region. Gambar lama otomatis diganti (bukan ditambah), jadi yang baru langsung jadi cover."
      />
    </div>
  );
}

/**
 * Styled confirmation for CANCEL + refund — replaces the native confirm().
 * Danger-framed (irreversible: the order is cancelled and the buyer's balance
 * is refunded in full). Closes on overlay/Esc unless a request is in flight.
 */
/**
 * Manual-cancel to-do list. Cancelling a WebHorizon order stops charging the
 * BUYER, but WebHorizon has no cancel API — the VPS keeps running and keeps
 * invoicing US until someone cancels it at clients.webhorizon.net. Every row
 * here is money going out for nothing, so it shows how many days it has been
 * bleeding and stays put until explicitly ticked off.
 */
function PendingUpstreamCancels() {
  const [items, setItems] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState(null);

  const load = () => api.get('/api/admin/webhorizon/pending-upstream')
    .then((r) => setItems(r.items || []))
    .catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  async function markDone(it) {
    if (!window.confirm(
      `Konfirmasi: VPS ini SUDAH kamu batalkan di clients.webhorizon.net?\n\n`
      + `Order ${it.orderNumber || '-'} · VF #${it.vfServerId}\n\n`
      + 'Tandai selesai hanya kalau benar-benar sudah dibatalkan di sana — kita tidak punya API untuk memverifikasinya.'
    )) return;
    setBusyId(it.id); setMsg(null);
    try {
      await api.post(`/api/admin/webhorizon/${it.id}/upstream-released`);
      setMsg({ ok: true, text: `Order ${it.orderNumber || ''} ditandai selesai.` });
      load();
    } catch (e) { setMsg({ ok: false, text: e.message || 'Gagal menandai' }); }
    finally { setBusyId(null); }
  }

  if (!items || !items.length) return null;
  const total = items.reduce((n, i) => n + Number(i.monthlyPriceIdr || 0), 0);

  return (
    <div style={{ marginBottom: 18, padding: 14, background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <AlertTriangle size={18} color="#b91c1c" />
        <span style={{ fontSize: 14, fontWeight: 800, color: '#991b1b' }}>
          {items.length} VPS perlu dibatalkan manual di WebHorizon
        </span>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, fontWeight: 700, color: '#991b1b' }}>
          ± {idr(total)}/bulan terbuang
        </span>
      </div>
      <div style={{ fontSize: 12.5, color: '#991b1b', lineHeight: 1.55, margin: '6px 0 10px' }}>
        Buyer sudah berhenti ditagih, tapi WebHorizon tidak punya API cancel — VPS ini masih menagih kita.
        Batalkan di{' '}
        <a href="https://clients.webhorizon.net" target="_blank" rel="noreferrer" style={{ color: '#991b1b', fontWeight: 700 }}>
          clients.webhorizon.net <ExternalLink size={11} style={{ verticalAlign: -1 }} />
        </a>{' '}lalu tandai selesai.
      </div>
      {msg && (
        <div style={{ marginBottom: 8, fontSize: 12.5, color: msg.ok ? '#065f46' : '#b91c1c' }}>{msg.text}</div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.map((it) => (
          <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '8px 10px', background: '#fff', border: '1px solid #fecaca', borderRadius: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{it.orderNumber || '—'}</span>
            <span style={{ fontSize: 12, color: '#475569' }}>VF #{it.vfServerId}</span>
            {it.ip && <span style={{ fontSize: 12, color: '#475569' }}>{it.ip}</span>}
            <span style={{ fontSize: 12, color: '#475569' }}>{idr(it.monthlyPriceIdr)}/bln</span>
            {it.daysPending != null && (
              <span style={{ fontSize: 12, fontWeight: 700, color: it.daysPending >= 1 ? '#b91c1c' : '#b45309' }}>
                {it.daysPending} hari
              </span>
            )}
            <button type="button" onClick={() => markDone(it)} disabled={busyId === it.id}
              style={{ ...btn, padding: '6px 10px', fontSize: 12, marginLeft: 'auto', background: '#fff', border: '1px solid #cbd5e1', color: '#166534' }}>
              {busyId === it.id ? <Loader2 size={13} className="spin" /> : <XCircle size={13} />} Sudah dibatalkan
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Buyer self-service reinstalls that are running or need a human. NEEDS_ATTENTION = the OS was rebuilt but
 * the new password never reached the buyer; "Reset password" sets a fresh one through the panel API (the
 * worker confirms it applied and the buyer card shows it). FAILED rows stay listed for 7 days.
 */
function BuyerReinstalls() {
  const [items, setItems] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    let live = true;
    api.get('/api/admin/webhorizon/active')
      .then((r) => {
        if (!live) return;
        setItems((r.items || []).filter((i) => {
          const st = i.reinstall?.status;
          if (!st || st === 'DONE') return false;
          if (st !== 'FAILED') return true;
          return Date.now() - new Date(i.reinstall.finishedAt || i.reinstall.startedAt).getTime() < 7 * 86400e3;
        }));
      })
      .catch(() => { if (live) setItems([]); });
    return () => { live = false; };
  }, [reloadKey]);

  async function resetPassword(it) {
    if (!window.confirm(
      `Reset password root VPS ${it.orderNumber || ''} lewat API panel WebHorizon?\n\n`
      + 'Password lama tidak berlaku lagi. Password baru otomatis tampil di kartu VPS buyer.'
    )) return;
    setBusyId(it.id); setMsg(null);
    try {
      const r = await api.post(`/api/admin/webhorizon/${it.id}/reset-password`);
      setMsg({ ok: true, text: r.status === 'RESETTING'
        ? `Reset dikirim untuk ${it.orderNumber || ''}. Password tampil ke buyer setelah panel selesai menerapkannya (±1–3 menit).`
        : `Password baru ${it.orderNumber || ''} sudah tersimpan dan tampil di kartu buyer.` });
      setReloadKey((k) => k + 1);
    } catch (e) { setMsg({ ok: false, text: e.message || 'Gagal reset password' }); }
    finally { setBusyId(null); }
  }

  if (!items || !items.length) return null;
  const LABEL = { BUILDING: 'Sedang build', RESETTING: 'Menerapkan password', NEEDS_ATTENTION: 'Perlu tindakan', FAILED: 'Gagal' };
  const COLOR = { BUILDING: '#1d4ed8', RESETTING: '#1d4ed8', NEEDS_ATTENTION: '#b45309', FAILED: '#b91c1c' };

  return (
    <div style={{ marginBottom: 18, padding: 14, background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
        <Disc size={18} color="#b45309" />
        <span style={{ fontSize: 14, fontWeight: 800, color: '#92400e' }}>Reinstall buyer ({items.length})</span>
      </div>
      <div style={{ fontSize: 12.5, color: '#92400e', lineHeight: 1.55, marginBottom: 10 }}>
        <strong>Perlu tindakan</strong> = OS sudah terpasang ulang tapi password baru belum sampai ke buyer. Cek server di manage.webhorizon.net,
        lalu klik Reset password supaya buyer bisa login lagi.
      </div>
      {msg && <div style={{ marginBottom: 8, fontSize: 12.5, color: msg.ok ? '#065f46' : '#b91c1c' }}>{msg.text}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.map((it) => {
          const st = it.reinstall.status;
          const canReset = st === 'NEEDS_ATTENTION' || st === 'FAILED';
          return (
            <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '8px 10px', background: '#fff', border: '1px solid #fde68a', borderRadius: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{it.orderNumber || '—'}</span>
              <span style={{ fontSize: 12, color: '#475569' }}>{it.buyer?.email || '—'}</span>
              <span style={{ fontSize: 12, color: '#475569' }}>{it.reinstall.os}</span>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: COLOR[st] }}>{LABEL[st] || st}</span>
              {it.reinstall.error && <span style={{ fontSize: 11.5, color: '#64748b', flexBasis: '100%' }}>{it.reinstall.error}</span>}
              {canReset && (
                <button type="button" onClick={() => resetPassword(it)} disabled={busyId === it.id}
                  style={{ ...btn, padding: '6px 10px', fontSize: 12, marginLeft: 'auto', background: '#fff', border: '1px solid #cbd5e1', color: '#92400e' }}>
                  {busyId === it.id ? <Loader2 size={13} className="spin" /> : <KeyRound size={13} />} Reset password
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CancelRefundModal({ item, busy, onConfirm, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const [reason, setReason] = useState('');
  const PRESETS = ['Stok habis', 'Stok habis di WebHorizon', 'Harga upstream naik'];

  const rows = [
    ['Order', item.orderNumber || item.orderId?.slice(0, 8)],
    ['Buyer', item.buyer?.name || item.buyer?.email || '—'],
    ['Plan', item.productId],
    ['Refund', idr(item.monthlyPriceIdr) + '/bln'],
  ];

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: '100%', maxWidth: 430, background: '#fff', borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        <style>{'.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}'}</style>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 16px -4px rgba(220,38,38,0.3)' }}>
            <XCircle size={22} color="#dc2626" strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: '#64748b', textTransform: 'uppercase' }}>Pembatalan + Refund</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', marginTop: 1 }}>Batalkan pesanan ini?</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" disabled={busy}
            style={{ border: 'none', background: '#f1f5f9', color: '#475569', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 8, flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.55, margin: 0 }}>
            Order dibatalkan dan seluruh saldo buyer dikembalikan. Tindakan ini <strong style={{ color: '#0f172a' }}>tidak bisa dibatalkan</strong>.
          </p>
          <div style={{ marginTop: 14, padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
            {rows.map(([label, value], i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: '#94a3b8', flexShrink: 0 }}>{label}</span>
                <span style={{ color: label === 'Refund' ? '#dc2626' : '#0f172a', fontWeight: label === 'Order' || label === 'Refund' ? 700 : 500, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: label === 'Order' ? 'var(--font-mono)' : 'inherit' }}>{value}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: '#475569' }}>
            <Wallet size={15} color="#dc2626" /> Refund masuk ke saldo wallet buyer secara penuh.
          </div>

          {/* Reason — reaches the buyer via the refund transaction. */}
          <div style={{ marginTop: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
              Alasan (dikirim ke buyer)
            </label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              {PRESETS.map((p) => (
                <button key={p} type="button" onClick={() => setReason(p)} disabled={busy}
                  style={{ fontSize: 11.5, fontWeight: 600, padding: '4px 10px', borderRadius: 999, cursor: busy ? 'not-allowed' : 'pointer',
                    border: reason === p ? '1px solid #dc2626' : '1px solid #e2e8f0',
                    background: reason === p ? '#fef2f2' : '#fff', color: reason === p ? '#b91c1c' : '#475569' }}>
                  {p}
                </button>
              ))}
            </div>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} disabled={busy}
              rows={2} maxLength={300} placeholder="mis. Stok habis di WebHorizon"
              style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 56, padding: '9px 11px', fontSize: 13, lineHeight: 1.5, border: '1px solid #cbd5e1', borderRadius: 10, fontFamily: 'inherit', color: '#0f172a', outline: 'none' }}
              onFocus={(e) => { e.target.style.borderColor = '#94a3b8'; }}
              onBlur={(e) => { e.target.style.borderColor = '#cbd5e1'; }} />
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', gap: 10, padding: '16px 18px 18px' }}>
          <button type="button" onClick={onClose} disabled={busy}
            style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 14, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>
            Batal
          </button>
          <button type="button" onClick={() => onConfirm(reason)} disabled={busy}
            style={{ flex: 1.5, padding: '10px 14px', borderRadius: 10, border: 'none', background: '#dc2626', color: '#fff', fontSize: 14, fontWeight: 700, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            {busy ? <Loader2 size={15} className="spin" /> : <XCircle size={15} />} Ya, batalkan + refund
          </button>
        </div>
      </div>
    </div>
  );
}
