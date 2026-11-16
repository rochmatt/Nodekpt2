'use client';

/**
 * Admin HostHatch VPS fulfillment console. Lists HostHatch orders awaiting
 * deploy/delivery. HostHatch auto-deploys via API when hosthatch.liveOrders is
 * on; otherwise the owner deploys at cloud.hosthatch.com. Either way the ROOT
 * PASSWORD is read from the HostHatch panel (not exposed via API) and entered
 * here to deliver. Also: cancel + refund, power (start/stop/restart), reseed,
 * and a read-only API preflight before enabling live orders.
 */
import { useCallback, useEffect, useState } from 'react';
import { Cloud, RefreshCw, Send, XCircle, AlertTriangle, ExternalLink, RotateCw, Power, PowerOff, RotateCcw, Activity, MonitorDown, Loader2, Copy, KeyRound } from 'lucide-react';
import { api } from '../../lib/api';
import PackageCoverGrid from '../../components/PackageCoverGrid';
import ActiveResellerVps from '../../components/ActiveResellerVps';
import ProviderTransactionsPanel from '../../components/ProviderTransactionsPanel';
import historyStyles from '../../components/providerTransactions.module.css';

const idr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const inputStyle = { width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, fontSize: 13, color: '#0f172a', background: '#fff', boxSizing: 'border-box' };
const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 7, border: '1px solid transparent', fontSize: 13, fontWeight: 700, cursor: 'pointer' };
const smallBtn = { ...btn, padding: '6px 10px', fontSize: 12 };

// Render a lastError string with any embedded http(s) URL turned into a clickable
// link — used so a "pay this HostHatch invoice" message links straight to the
// invoice at cloud.hosthatch.com instead of leaving the admin to copy a raw URL.
function renderWithLinks(text) {
  return String(text || '').split(/(https?:\/\/[^\s]+)/g).map((part, i) => (
    /^https?:\/\//.test(part)
      ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ color: '#0f766e', fontWeight: 700, textDecoration: 'underline', wordBreak: 'break-all' }}>{part}</a>
      : part
  ));
}

export default function AdminHostHatchPage() {
  const [tab, setTab] = useState('services');
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [forms, setForms] = useState({});
  const [busy, setBusy] = useState(null);
  const [preflight, setPreflight] = useState(null);
  // Bandwidth alert relay — HostHatch exposes no usage API, so the admin reads the
  // % from the cloud.hosthatch.com panel and we forward it to the buyer.
  const [bw, setBw] = useState({ orderNumber: '', usedPercent: '', limitText: '1024 GB', resetText: '' });
  const [bwBusy, setBwBusy] = useState(false);

  const sendBandwidthAlert = async () => {
    const orderNumber = bw.orderNumber.trim();
    const usedPercent = Number(bw.usedPercent);
    if (!orderNumber) { setMsg({ type: 'err', text: 'Nomor order wajib diisi.' }); return; }
    if (!Number.isFinite(usedPercent) || usedPercent < 1 || usedPercent > 100) {
      setMsg({ type: 'err', text: 'Persentase pemakaian harus 1–100.' }); return;
    }
    setBwBusy(true);
    try {
      const r = await api.post('/api/admin/hosthatch/bandwidth-alert', {
        orderNumber, usedPercent, limitText: bw.limitText.trim(), resetText: bw.resetText.trim(),
      });
      setMsg({ type: 'ok', text: `Peringatan ${r.usedPercent}% terkirim ke ${r.buyer?.name || r.buyer?.email || 'buyer'}.` });
      setBw((b) => ({ ...b, orderNumber: '', usedPercent: '', resetText: '' }));
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal mengirim peringatan.' }); }
    finally { setBwBusy(false); }
  };

  const load = useCallback(() => {
    setLoading(true);
    api.get('/api/admin/hosthatch/pending')
      .then((d) => setItems(d.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const setField = (id, k, v) => setForms((f) => ({ ...f, [id]: { ...(f[id] || {}), [k]: v } }));

  const deliver = async (it) => {
    // The IP / hostname / server-id inputs DISPLAY the active server's values (it.*)
    // but only enter form state when edited — fall back to it.* so a clean click
    // (admin only typed the password) still submits them.
    const f = forms[it.id] || {};
    const payload = {
      ip: f.ip || it.ip || undefined,
      password: f.password || undefined,
      hostname: f.hostname || it.hostname || undefined,
      hhServerId: f.hhServerId || it.hhServerId || undefined,
    };
    if (!payload.ip && !payload.password) { setMsg({ type: 'err', text: 'Isi minimal IP atau password.' }); return; }
    setBusy(it.id);
    try { await api.post(`/api/admin/hosthatch/${it.id}/deliver`, payload); setMsg({ type: 'ok', text: 'VPS terkirim ke buyer — order jadi ACTIVE.' }); load(); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal mengirim.' }); }
    finally { setBusy(null); }
  };

  const cancel = async (id) => {
    if (!window.confirm('Batalkan pesanan ini, cancel server di HostHatch, dan refund saldo buyer?')) return;
    setBusy(id);
    try {
      const r = await api.post(`/api/admin/hosthatch/${id}/cancel`, { reason: 'Dibatalkan admin' });
      // The refund + local cancel happened either way; only claim the HostHatch side when it was confirmed.
      setMsg(r.upstreamCancelled === false
        ? { type: 'err', text: `Dibatalkan + refund ${idr(r.refunded)}, tapi pembatalan server di HostHatch tidak terkonfirmasi (${r.upstreamError || 'error'}). Cek di cloud.hosthatch.com dan batalkan manual kalau server masih ada.` }
        : { type: 'ok', text: `Dibatalkan + refund ${idr(r.refunded)}.` });
      load();
    }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal membatalkan.' }); }
    finally { setBusy(null); }
  };

  const power = async (id, action) => {
    setBusy(id + action);
    try { await api.post(`/api/admin/hosthatch/${id}/power`, { action }); setMsg({ type: 'ok', text: `Perintah ${action} terkirim.` }); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal power.' }); }
    finally { setBusy(null); }
  };

  const retry = async (id) => {
    setBusy(id + 'retry');
    try { await api.post(`/api/admin/hosthatch/${id}/retry`, {}); setMsg({ type: 'ok', text: 'Fulfilment di-retry — cek statusnya sebentar lagi (top up saldo dulu jika deploy gagal karena saldo).' }); load(); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal retry.' }); }
    finally { setBusy(null); }
  };

  // Semi-manual Windows: reuse the IP + root-password fields (the Ubuntu VM's), dd
  // it to Windows, then deliver the generated Administrator password to the buyer.
  const convertWindows = async (it) => {
    // IP falls back to the active server's it.ip (the field shows it even when not
    // edited); the Ubuntu root password is panel-only, so it MUST be typed.
    const f = forms[it.id] || {};
    const ip = f.ip || it.ip;
    const password = f.password;
    const hostname = f.hostname || it.hostname || undefined;
    if (!ip || !password) { setMsg({ type: 'err', text: 'Isi IP publik + Password root VM Ubuntu dulu.' }); return; }
    if (!window.confirm('Konversi VPS Ubuntu ini menjadi Windows (dd — destruktif, ~10 menit)? Pastikan IP + root password Ubuntu benar.')) return;
    setBusy(it.id + 'win');
    try {
      const r = await api.post(`/api/admin/hosthatch/${it.id}/convert-windows`, { ip, rootPassword: password, hostname });
      setMsg({ type: 'ok', text: `Konversi Windows dimulai. Password Administrator: ${r.adminPassword} — ~10 menit sampai RDP siap (juga dikirim ke buyer). Simpan password ini.` });
      load();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal memulai konversi Windows.' }); }
    finally { setBusy(null); }
  };

  const reseed = async () => {
    setBusy('reseed');
    try { const r = await api.post('/api/admin/hosthatch/reseed', {}); setMsg({ type: 'ok', text: `Katalog di-reseed dari API (${r.seeded} plan, ${r.variants ?? 0} varian).` }); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal reseed.' }); }
    finally { setBusy(null); }
  };

  const runPreflight = async () => {
    setBusy('preflight'); setPreflight(null);
    try { const r = await api.get('/api/admin/hosthatch/preflight'); setPreflight(r); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Preflight gagal.' }); }
    finally { setBusy(null); }
  };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cloud size={22} color="#0f766e" /> HostHatch VPS — Fulfillment
        </h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={runPreflight} disabled={busy === 'preflight'} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: busy === 'preflight' ? 0.6 : 1 }}>
            <Activity size={15} /> Preflight API
          </button>
          <button onClick={reseed} disabled={busy === 'reseed'} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: busy === 'reseed' ? 0.6 : 1 }}>
            <RotateCw size={15} /> Reseed katalog
          </button>
          <button onClick={load} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>
      <nav className={historyStyles.tabs} aria-label="Tampilan HostHatch">
        <button type="button" className={`${historyStyles.tab} ${tab === 'services' ? historyStyles.activeTab : ''}`} aria-pressed={tab === 'services'} onClick={() => setTab('services')}>Layanan &amp; fulfillment</button>
        <button type="button" className={`${historyStyles.tab} ${tab === 'transactions' ? historyStyles.activeTab : ''}`} aria-pressed={tab === 'transactions'} onClick={() => setTab('transactions')}>Riwayat Transaksi</button>
      </nav>
      {tab === 'transactions' && <ProviderTransactionsPanel provider="hosthatch"/>}
      <div hidden={tab !== 'services'}>
      <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
        Order yang dibayar buyer muncul di sini. Deploy otomatis via API jika <b>liveOrders</b> aktif; jika tidak, deploy manual di{' '}
        <a href="https://cloud.hosthatch.com" target="_blank" rel="noreferrer" style={{ color: '#0f766e', fontWeight: 600 }}>cloud.hosthatch.com <ExternalLink size={12} style={{ verticalAlign: -1 }} /></a>.
        Ambil <b>root password dari panel HostHatch</b> (tidak tersedia via API), lalu isi di bawah untuk mengirim ke buyer.
      </p>

      {preflight && (
        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13, background: preflight.ok ? '#f0fdf4' : '#fef2f2', color: preflight.ok ? '#166534' : '#991b1b', border: `1px solid ${preflight.ok ? '#bbf7d0' : '#fecaca'}` }}>
          Preflight: {preflight.ok ? '✅ API OK' : '❌ ' + (preflight.error || 'gagal')} · products {preflight.products?.count ?? preflight.products?.error} · servers {preflight.servers?.count ?? preflight.servers?.error} · liveOrders {String(preflight.liveOrders)}
        </div>
      )}
      {msg && (
        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13.5, fontWeight: 600, background: msg.type === 'ok' ? '#f0fdf4' : '#fef2f2', color: msg.type === 'ok' ? '#166534' : '#991b1b', border: `1px solid ${msg.type === 'ok' ? '#bbf7d0' : '#fecaca'}` }}>{msg.text}</div>
      )}

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
      ) : !items?.length ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', background: '#fff', border: '1px dashed #e2e8f0', borderRadius: 12 }}>
          <Cloud size={30} style={{ opacity: 0.4 }} /><div style={{ marginTop: 8 }}>Tidak ada order HostHatch yang menunggu.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.map((it) => (
            <div key={it.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                <div>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 15 }}>{it.orderNumber || it.orderId?.slice(0, 8)}</div>
                  <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                    {it.buyer?.name || it.buyer?.email || '—'} · {it.planCode} @ {it.location} · {idr(it.monthlyPriceIdr)}/bln
                    {Number(it.termMonths) > 1 && (
                      <b style={{ color: '#0f766e' }} title="Deploy manual: pilih billing cycle ini di cloud.hosthatch.com supaya sama dengan yang dibayar client">
                        {' '}· term {it.termMonths} bln (HostHatch: {it.hhBilling})
                      </b>
                    )}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: '#ccfbf1', color: '#0f766e' }}>{it.status}</span>
                  {it.hhServerId && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>server #{it.hhServerId}</div>}
                </div>
              </div>
              {it.lastError && (
                <div style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 7, padding: '6px 10px', marginBottom: 12, display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                  <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} /> <span>{renderWithLinks(it.lastError)}</span>
                </div>
              )}

              {/* Generated Windows Administrator password — persisted (encrypted) the
                  moment conversion starts, so it survives a reload and the admin can
                  convert other boxes without losing it. */}
              {it.winPassword && (
                <div style={{ fontSize: 12.5, color: '#065f46', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 7, padding: '8px 10px', marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <KeyRound size={14} style={{ flexShrink: 0 }} />
                  <span style={{ fontWeight: 700 }}>Password Administrator (Windows):</span>
                  <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, background: '#fff', border: '1px solid #a7f3d0', borderRadius: 5, padding: '2px 8px', userSelect: 'all' }}>{it.winPassword}</code>
                  <button type="button" onClick={() => { navigator.clipboard?.writeText(it.winPassword); setMsg({ type: 'ok', text: 'Password disalin.' }); }} style={{ ...smallBtn, background: '#fff', border: '1px solid #a7f3d0', color: '#065f46' }}>
                    <Copy size={12} /> Salin
                  </button>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 10 }}>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>IP publik
                  <input style={inputStyle} placeholder="170.x.x.x" value={forms[it.id]?.ip || it.ip || ''} onChange={(e) => setField(it.id, 'ip', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Password root
                  <input style={inputStyle} placeholder="••••••••" value={forms[it.id]?.password || ''} onChange={(e) => setField(it.id, 'password', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Hostname (opsional)
                  <input style={inputStyle} placeholder="vps.example.com" value={forms[it.id]?.hostname || it.hostname || ''} onChange={(e) => setField(it.id, 'hostname', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>HostHatch server ID (opsional)
                  <input style={inputStyle} placeholder="176770" value={forms[it.id]?.hhServerId || it.hhServerId || ''} onChange={(e) => setField(it.id, 'hhServerId', e.target.value)} />
                </label>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button disabled={busy === it.id} onClick={() => deliver(it)} style={{ ...btn, background: '#0f766e', color: '#fff', opacity: busy === it.id ? 0.6 : 1 }}>
                  <Send size={15} /> Kirim ke buyer
                </button>
                {it.isWindows && (
                  <button disabled={busy === it.id + 'win'} onClick={() => convertWindows(it)} style={{ ...btn, background: '#1e40af', color: '#fff', opacity: busy === it.id + 'win' ? 0.6 : 1 }} title="dd Ubuntu → Windows lalu deliver (pakai IP + Password root di atas)">
                    <MonitorDown size={15} /> Convert ke Windows
                  </button>
                )}
                <button disabled={busy === it.id} onClick={() => cancel(it.id)} style={{ ...btn, background: '#fff', border: '1px solid #fecaca', color: '#b91c1c', opacity: busy === it.id ? 0.6 : 1 }}>
                  <XCircle size={15} /> Batalkan + refund
                </button>
                <button disabled={busy === it.id + 'retry'} onClick={() => retry(it.id)} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#0f766e', opacity: busy === it.id + 'retry' ? 0.6 : 1 }} title="Re-deploy setelah top up saldo HostHatch">
                  <RefreshCw size={15} /> Retry
                </button>
                {it.hhServerId && (
                  <span style={{ display: 'inline-flex', gap: 6, marginLeft: 'auto' }}>
                    <button title="Start" disabled={busy === it.id + 'boot'} onClick={() => power(it.id, 'boot')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#166534' }}><Power size={14} /></button>
                    <button title="Stop" disabled={busy === it.id + 'shutdown'} onClick={() => power(it.id, 'shutdown')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#b45309' }}><PowerOff size={14} /></button>
                    <button title="Restart" disabled={busy === it.id + 'reboot'} onClick={() => power(it.id, 'reboot')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}><RotateCcw size={14} /></button>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bandwidth alert relay — HostHatch has no usage API, so the admin reads
          the % from cloud.hosthatch.com and we forward it. The buyer notification
          is white-labelled (never says "HostHatch"). */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18, marginTop: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={17} color="#ea580c" /> Peringatan bandwidth ke buyer
        </div>
        <p style={{ margin: '6px 0 14px', fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>
          HostHatch tidak menyediakan API pemakaian bandwidth — baca persentasenya dari panel
          cloud.hosthatch.com, isi nomor order + persen, sistem meneruskannya ke email &amp; dashboard buyer.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 12 }}>
          <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Nomor order
            <input style={inputStyle} placeholder="KPT-0376" value={bw.orderNumber}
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

      <ActiveResellerVps line="hosthatch" />

      <PackageCoverGrid
        basePath="/api/admin/hosthatch"
        title="Cover Produk HostHatch"
        hint="Klik gambar untuk mengganti cover tiap produk region. Gambar lama otomatis diganti (bukan ditambah), jadi yang baru langsung jadi cover."
      />
      </div>
    </div>
  );
}
