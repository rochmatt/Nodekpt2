'use client';

/**
 * Admin Datalix VPS console. Datalix (datalix.eu, Frankfurt) KVM lines — Ryzen
 * Gen 4, Ryzen Gen 2, EPYC and Xeon — are sold as ONE marketplace product. The
 * catalogue (packets, specs, EUR prices) and stock come straight from the Datalix
 * API, so there is no packet mapping: every plan IS a Datalix packet. Until the API
 * key is set and datalix.liveOrders is on, every order is fulfilled MANUALLY: order
 * on datalix.eu, then enter IP + password here. Once live, the worker orders +
 * delivers on its own and this page is for exceptions (retry, cancel + refund, power).
 */
import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Cloud, RefreshCw, Send, XCircle, AlertTriangle, ExternalLink, RotateCw, Power, PowerOff, RotateCcw, Activity, Download, CheckCircle2, Settings, ShoppingCart, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import PackageCoverGrid from '../../components/PackageCoverGrid';
import ActiveResellerVps from '../../components/ActiveResellerVps';

const idr = (n) => (n == null ? '—' : 'Rp ' + Number(n).toLocaleString('id-ID'));
const eur = (n) => (n == null ? '—' : '€' + Number(n).toFixed(2));
const when = (d) => (d ? new Date(d).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' WIB' : '—');
const inputStyle = { width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, fontSize: 13, color: '#0f172a', background: '#fff', boxSizing: 'border-box' };
const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 7, border: '1px solid transparent', fontSize: 13, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' };
const smallBtn = { ...btn, padding: '6px 10px', fontSize: 12 };
const card = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,0.04)' };
const ACCENT = '#c2410c';
const ACCENT_SOFT = '#fff7ed';
const ACCENT_LINE = '#fed7aa';
const th = { padding: '6px 8px', fontWeight: 700 };
const td = { padding: '6px 8px' };

/** [[lineLabel, plans[]], …] in catalogue order (the API already sorts by line, then price). */
function groupByLine(plans) {
  const m = new Map();
  for (const p of plans) {
    if (!m.has(p.lineLabel)) m.set(p.lineLabel, []);
    m.get(p.lineLabel).push(p);
  }
  return [...m.entries()];
}

function renderWithLinks(text) {
  return String(text || '').split(/(https?:\/\/[^\s)]+)/g).map((part, i) => (
    /^https?:\/\//.test(part)
      ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ color: ACCENT, fontWeight: 700, textDecoration: 'underline', wordBreak: 'break-all' }}>{part}</a>
      : part
  ));
}

function Flag({ on, label }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: on ? '#dcfce7' : '#f1f5f9', color: on ? '#166534' : '#64748b' }}>
      {on ? <CheckCircle2 size={13} /> : <XCircle size={13} />} {label}
    </span>
  );
}

/**
 * What the fulfil worker is doing with an order right now, from /pending's `job`
 * (active / retrying / queued) or — for the first seconds after a Retry click, before
 * the next poll — the click itself. null = nothing running, Retry is available.
 */
function workerNote(it, clickedAt) {
  if (it.job === 'active') {
    return it.dlxServiceId
      ? 'Server sedang dipasang di Datalix — halaman ini memperbarui sendiri; order pindah ke daftar aktif begitu VPS terkirim ke buyer.'
      : 'Sedang mengirim order ke Datalix…';
  }
  if (it.job === 'retrying') return 'Percobaan sebelumnya gagal — worker akan mencoba lagi otomatis.';
  if (it.job === 'queued') return 'Antre di worker — diproses sebentar lagi.';
  if (clickedAt && Date.now() - clickedAt < 30_000) return 'Retry dikirim — menunggu worker…';
  return null;
}

function StockCell({ p }) {
  if (!p.available) return <span style={{ color: '#b91c1c', fontWeight: 700 }}>Habis</span>;
  return <span style={{ color: '#166534', fontWeight: 700 }}>Ada{p.stockCount != null ? ` (${p.stockCount})` : ''}</span>;
}

export default function AdminDatalixPage() {
  const [cfg, setCfg] = useState(null);
  const [items, setItems] = useState(null);
  const [plans, setPlans] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [forms, setForms] = useState({});
  const [busy, setBusy] = useState(null);
  const [preflight, setPreflight] = useState(null);
  const [clicked, setClicked] = useState({}); // serviceId → time of the Retry click
  const watching = useRef(new Map()); // serviceId → order number, for in-progress orders

  // Initial `loading` is true; manual refreshes flip it via refresh() so the mount
  // effect never sets state synchronously.
  const load = useCallback(() => {
    return Promise.all([
      api.get('/api/admin/datalix/config').then(setCfg).catch(() => setCfg(null)),
      api.get('/api/admin/datalix/pending').then((d) => setItems(d.items || [])).catch(() => setItems([])),
      api.get('/api/admin/datalix/plans').then((d) => setPlans(d.items || [])).catch(() => setPlans([])),
    ]).finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);
  const refresh = () => { setLoading(true); load(); };

  // While the worker has an order in hand, re-read the queue every 8 s so the card
  // follows it to the end; an order that leaves the list was delivered (or cancelled).
  const loadPending = useCallback(() => api.get('/api/admin/datalix/pending')
    .then((d) => {
      const next = d.items || [];
      const done = [...watching.current].filter(([id]) => !next.some((x) => x.id === id)).map(([, no]) => no);
      if (done.length) setMsg({ type: 'ok', text: `Order ${done.join(', ')} selesai diproses — cek daftar VPS aktif di bawah.` });
      setItems(next);
    })
    .catch(() => {}), []);
  const busyIds = (items || []).filter((it) => workerNote(it, clicked[it.id])).map((it) => it.id).join(',');
  useEffect(() => {
    watching.current = new Map((items || []).filter((it) => busyIds.split(',').includes(it.id)).map((it) => [it.id, it.orderNumber || it.id.slice(0, 8)]));
    if (!busyIds) return undefined;
    const timer = setInterval(loadPending, 8000);
    return () => clearInterval(timer);
  }, [busyIds, items, loadPending]);

  const setField = (id, k, v) => setForms((f) => ({ ...f, [id]: { ...(f[id] || {}), [k]: v } }));
  const ok = (text) => setMsg({ type: 'ok', text });
  const fail = (e, fallback) => setMsg({ type: 'err', text: e?.message || fallback });

  const deliver = async (it) => {
    const f = forms[it.id] || {};
    const payload = {
      ip: (f.ip ?? it.ip ?? '').trim() || undefined,
      ipv6: (f.ipv6 || '').trim() || undefined,
      password: f.password || undefined,
      username: (f.username || '').trim() || (it.isWindows ? 'Administrator' : 'root'),
      osType: it.isWindows ? 'windows' : 'linux',
      hostname: (f.hostname ?? it.hostname ?? '').trim() || undefined,
      dlxServiceId: (f.dlxServiceId ?? it.dlxServiceId ?? '').trim() || undefined,
    };
    if (!payload.ip && !payload.password) { setMsg({ type: 'err', text: 'Isi minimal IP atau password.' }); return; }
    setBusy(it.id);
    try { await api.post(`/api/admin/datalix/${it.id}/deliver`, payload); ok('VPS terkirim ke buyer — order jadi ACTIVE.'); load(); }
    catch (e) { fail(e, 'Gagal mengirim.'); }
    finally { setBusy(null); }
  };

  const fetchFromApi = async (it) => {
    const id = (forms[it.id]?.dlxServiceId ?? it.dlxServiceId ?? '').trim();
    if (!id) { setMsg({ type: 'err', text: 'Isi Datalix service ID dulu.' }); return; }
    setBusy(it.id + 'api');
    try {
      const r = await api.get(`/api/admin/datalix/${it.id}/api-access?dlxServiceId=${encodeURIComponent(id)}`);
      setForms((f) => ({ ...f, [it.id]: { ...(f[it.id] || {}), ip: r.ip || '', ipv6: r.ipv6 || '', password: r.password || '', username: r.username || (it.isWindows ? 'Administrator' : 'root'), dlxServiceId: id } }));
      ok(`Data dari API terisi (status ${r.status || '?'}). Periksa lalu klik "Kirim ke buyer".`);
    } catch (e) { fail(e, 'Gagal membaca dari API Datalix.'); }
    finally { setBusy(null); }
  };

  const cancel = async (id) => {
    if (!window.confirm('Batalkan pesanan ini dan refund saldo buyer? (Layanan di Datalix tidak bisa di-cancel via API — kalau sudah dipesan, akan dimatikan dan dibiarkan habis masa aktifnya.)')) return;
    setBusy(id);
    try { const r = await api.post(`/api/admin/datalix/${id}/cancel`, { reason: 'Dibatalkan admin' }); ok(`Dibatalkan + refund ${idr(r.refunded)}.${r.upstreamManual ? ' Kalau sudah dipesan manual di Datalix, jangan diperpanjang di sana.' : ''}`); load(); }
    catch (e) { fail(e, 'Gagal membatalkan.'); }
    finally { setBusy(null); }
  };

  const power = async (id, action) => {
    setBusy(id + action);
    try { await api.post(`/api/admin/datalix/${id}/power`, { action }); ok(`Perintah ${action} terkirim.`); }
    catch (e) { fail(e, 'Gagal power.'); }
    finally { setBusy(null); }
  };

  // reorder = the admin checked the Datalix panel and no server exists for this order:
  // the only path that lets the worker place a NEW order after an uncertain attempt.
  const retry = async (id, reorder = false) => {
    if (reorder && !window.confirm('Sudah cek panel Datalix dan server untuk order ini BELUM ada?\n\nOrder ulang akan membeli server BARU di Datalix. Kalau servernya ternyata sudah ada, Anda membayar dua kali.')) return;
    setBusy(id + 'retry');
    try {
      await api.post(`/api/admin/datalix/${id}/retry`, reorder ? { reorder: true } : {});
      setClicked((m) => ({ ...m, [id]: Date.now() }));
      ok(reorder ? 'Order ulang dikirim ke Datalix — cek statusnya sebentar lagi.' : 'Fulfilment di-retry — cek statusnya sebentar lagi.');
      load();
    } catch (e) { fail(e, 'Gagal retry.'); }
    finally { setBusy(null); }
  };

  const sync = async () => {
    setBusy('sync');
    try {
      const r = await api.post('/api/admin/datalix/sync', {});
      const lines = (r.catalogue || []).map((l) => `${l.line} ${l.packets}${l.error ? ' ⚠' : ''}`).join(' · ');
      const src = r.stock?.source === 'api' ? 'API reseller' : 'API publik + halaman toko';
      ok(`Katalog disinkron: ${lines} · stok (${src}): ${r.stock?.available ?? 0} plan tersedia${r.synced?.skipped ? ' · produk tersembunyi (reselling OFF)' : ` · ${r.synced?.variants ?? 0} varian di marketplace`}.`);
      load();
    } catch (e) { fail(e, 'Gagal sinkron katalog.'); }
    finally { setBusy(null); }
  };

  const runPreflight = async () => {
    setBusy('preflight'); setPreflight(null);
    try { setPreflight(await api.get('/api/admin/datalix/preflight')); }
    catch (e) { fail(e, 'Preflight gagal.'); }
    finally { setBusy(null); }
  };

  const mode = !cfg ? '' : (cfg.apiConfigured && cfg.liveOrders ? 'Otomatis via API' : 'Manual — order di datalix.eu lalu kirim login di sini');
  const acct = preflight?.account;

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cloud size={22} color={ACCENT} /> Datalix VPS — Fulfillment
        </h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={runPreflight} disabled={busy === 'preflight'} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: busy === 'preflight' ? 0.6 : 1 }}>
            <Activity size={15} /> Preflight API
          </button>
          <button onClick={sync} disabled={busy === 'sync'} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: busy === 'sync' ? 0.6 : 1 }}>
            <RotateCw size={15} /> Sinkron katalog + stok
          </button>
          <button onClick={refresh} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>
      <p style={{ margin: '0 0 14px', fontSize: 13.5, color: '#64748b', lineHeight: 1.55 }}>
        VPS KVM Frankfurt dari <a href="https://datalix.eu/reseller" target="_blank" rel="noreferrer" style={{ color: ACCENT, fontWeight: 600 }}>datalix.eu <ExternalLink size={12} style={{ verticalAlign: -1 }} /></a> — lini Ryzen Gen 4, Ryzen Gen 2, EPYC dan Xeon dijual sebagai <b>satu produk</b> &quot;{cfg?.packageName || 'KPT Cloud Ryzen Germany'}&quot; dengan pilihan lini di dalamnya.
        Paket, harga dan stok diambil langsung dari API Datalix (otomatis tiap 15 menit).
      </p>

      {cfg && (
        <div style={{ ...card, marginBottom: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <Flag on={cfg.enabled} label={cfg.enabled ? 'Reselling aktif' : 'Reselling OFF'} />
          <Flag on={cfg.apiConfigured} label={cfg.apiConfigured ? 'API key terisi' : 'API key belum ada'} />
          <Flag on={cfg.liveOrders} label={cfg.liveOrders ? 'Auto-order ON' : 'Auto-order OFF'} />
          <span style={{ fontSize: 12.5, color: '#475569' }}>Mode: <b>{mode}</b></span>
          <span style={{ fontSize: 12.5, color: '#475569' }}>Basis {cfg.priceDays ?? 31} hari · margin {cfg.marginPercent}% · fee {cfg.feePercent}% · buffer kurs {cfg.fxBufferPercent}%</span>
          <span style={{ fontSize: 12.5, color: '#475569' }}>Stok: <b>{cfg.available}</b> dari {cfg.plans} plan tersedia · sinkron terakhir {when(cfg.lastSyncAt)}</span>
          <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
            {cfg.package?.slug && cfg.package.isActive && (
              <a href={`/marketplace/${cfg.package.slug}`} target="_blank" rel="noreferrer" style={{ ...smallBtn, background: ACCENT_SOFT, border: `1px solid ${ACCENT_LINE}`, color: ACCENT, textDecoration: 'none' }}>
                <ExternalLink size={13} /> Lihat produk
              </a>
            )}
            <Link href="/admin/settings?category=datalix" style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', textDecoration: 'none' }}>
              <Settings size={13} /> Settings Datalix
            </Link>
          </span>
          {!cfg.enabled && (
            <div style={{ flexBasis: '100%', fontSize: 12.5, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 7, padding: '7px 10px' }}>
              Produk belum tampil di marketplace. Nyalakan <b>Datalix reselling aktif</b> di Settings → Datalix, lalu klik <b>Sinkron katalog + stok</b>.
            </div>
          )}
        </div>
      )}

      {preflight && (
        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13, lineHeight: 1.6, background: preflight.ok ? '#f0fdf4' : '#fef2f2', color: preflight.ok ? '#166534' : '#991b1b', border: `1px solid ${preflight.ok ? '#bbf7d0' : '#fecaca'}` }}>
          Preflight: {preflight.ok ? '✅ API OK' : `❌ ${preflight.error || preflight.services?.error || 'gagal'}`}
          {preflight.ok && (
            <>
              {' '}· layanan {preflight.services?.count ?? '?'}
              {' '}· packet reseller {preflight.packets?.error ? 'tidak tersedia' : `${preflight.packets?.count ?? '?'} (${preflight.packets?.kvmInStock ?? 0} KVM ada stok)`}
              {' '}· {acct ? (acct.error ? `cek akun gagal: ${acct.error}` : [
                `saldo ${eur(acct.credit)}`,
                `data invoice ${acct.invoiceData ? 'lengkap' : 'BELUM diisi — order akan ditolak (notaxcountry)'}`,
                acct.readonly ? '⚠ key read-only: tidak bisa order' : null,
                acct.hostrivo ? '⚠ key Hostrivo: tidak jalan dari server ini' : null,
                acct.scoped ? 'key ber-scope (pastikan endpoint order/extend/service diizinkan)' : null,
                acct.userIdMismatch ? `User ID di Settings tidak cocok — otomatis dipakai ${acct.userId}` : null,
              ].filter(Boolean).join(' · ')) : '—'}
              {' '}· auto-order {preflight.liveOrders ? 'ON' : 'OFF'}
            </>
          )}
        </div>
      )}
      {msg && (
        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13.5, fontWeight: 600, background: msg.type === 'ok' ? '#f0fdf4' : '#fef2f2', color: msg.type === 'ok' ? '#166534' : '#991b1b', border: `1px solid ${msg.type === 'ok' ? '#bbf7d0' : '#fecaca'}` }}>{msg.text}</div>
      )}

      <h2 style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', margin: '18px 0 10px' }}>Order menunggu</h2>
      {loading && !items ? (
        <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
      ) : !items?.length ? (
        <div style={{ padding: 32, textAlign: 'center', color: '#94a3b8', background: '#fff', border: '1px dashed #e2e8f0', borderRadius: 12 }}>
          <Cloud size={28} style={{ opacity: 0.4 }} /><div style={{ marginTop: 8 }}>Tidak ada order Datalix yang menunggu.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.map((it) => {
            const f = forms[it.id] || {};
            const note = workerNote(it, clicked[it.id]);
            return (
              <div key={it.id} style={card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 15 }}>{it.orderNumber || it.orderId?.slice(0, 8)}</div>
                    <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                      {it.buyer?.name || it.buyer?.email || '—'} · <b style={{ color: '#334155' }}>{it.planName}</b>{it.lineLabel ? ` (${it.lineLabel})` : ''} · {idr(it.monthlyPriceIdr)}/bln
                    </div>
                    {it.spec && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{it.spec}</div>}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                      {it.os && <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: it.isWindows ? '#dbeafe' : '#f1f5f9', color: it.isWindows ? '#1e40af' : '#334155' }}>OS: {it.os}{it.isWindows ? ' · user Administrator' : ''}</span>}
                      {it.hostname && <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: '#f1f5f9', color: '#334155' }}>Hostname: {it.hostname}</span>}
                      {it.available === false && <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: '#fef2f2', color: '#b91c1c' }}>Paket sedang habis di Datalix</span>}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: ACCENT_SOFT, color: ACCENT }}>{it.status}</span>
                    {it.dlxServiceId && <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, fontFamily: 'var(--font-mono)' }}>{it.dlxServiceId.slice(0, 13)}…</div>}
                    {it.orderUncertain && (
                      <div style={{ marginTop: 4 }}>
                        <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}>Cek panel Datalix dulu</span>
                      </div>
                    )}
                    {it.orderUrl && (
                      <div style={{ marginTop: 6 }}>
                        <a href={it.orderUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: ACCENT }}>Pesan di Datalix <ExternalLink size={11} style={{ verticalAlign: -1 }} /></a>
                      </div>
                    )}
                  </div>
                </div>
                {note && (
                  <div role="status" style={{ fontSize: 12.5, color: '#1e40af', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 7, padding: '7px 10px', marginBottom: 12, display: 'flex', gap: 7, alignItems: 'center' }}>
                    <Loader2 size={14} style={{ flexShrink: 0, animation: 'spin 1s linear infinite' }} /> <span>{note}</span>
                  </div>
                )}
                {!note && it.lastError && (
                  <div style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 7, padding: '6px 10px', marginBottom: 12, display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                    <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} /> <span>{renderWithLinks(it.lastError)}</span>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8, marginBottom: 10 }}>
                  <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>IP publik
                    <input style={inputStyle} placeholder="45.142.x.x" value={f.ip ?? it.ip ?? ''} onChange={(e) => setField(it.id, 'ip', e.target.value)} />
                  </label>
                  <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>IPv6 (opsional)
                    <input style={inputStyle} placeholder="2a0c:…::2" value={f.ipv6 || ''} onChange={(e) => setField(it.id, 'ipv6', e.target.value)} />
                  </label>
                  <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Password
                    <input style={inputStyle} placeholder="••••••••" value={f.password || ''} onChange={(e) => setField(it.id, 'password', e.target.value)} />
                  </label>
                  <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>User login
                    <input style={inputStyle} placeholder={it.isWindows ? 'Administrator' : 'root'} value={f.username || ''} onChange={(e) => setField(it.id, 'username', e.target.value)} />
                  </label>
                  <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Datalix service ID (opsional)
                    <input style={{ ...inputStyle, fontFamily: 'var(--font-mono)', fontSize: 12 }} placeholder="uuid layanan di Datalix" value={f.dlxServiceId ?? it.dlxServiceId ?? ''} onChange={(e) => setField(it.id, 'dlxServiceId', e.target.value)} />
                  </label>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button disabled={busy === it.id} onClick={() => deliver(it)} style={{ ...btn, background: ACCENT, color: '#fff', opacity: busy === it.id ? 0.6 : 1 }}>
                    <Send size={15} /> Kirim ke buyer
                  </button>
                  {cfg?.apiConfigured && (
                    <button disabled={busy === it.id + 'api'} onClick={() => fetchFromApi(it)} style={{ ...btn, background: '#fff', border: `1px solid ${ACCENT_LINE}`, color: ACCENT, opacity: busy === it.id + 'api' ? 0.6 : 1 }} title="Isi IP/password otomatis dari API Datalix (butuh service ID)">
                      <Download size={15} /> Ambil dari API
                    </button>
                  )}
                  <button disabled={busy === it.id} onClick={() => cancel(it.id)} style={{ ...btn, background: '#fff', border: '1px solid #fecaca', color: '#b91c1c', opacity: busy === it.id ? 0.6 : 1 }}>
                    <XCircle size={15} /> Batalkan + refund
                  </button>
                  <button disabled={!!note || busy === it.id + 'retry'} onClick={() => retry(it.id)} style={{ ...btn, background: note ? '#f8fafc' : '#fff', border: '1px solid #cbd5e1', color: note ? '#64748b' : ACCENT, cursor: note ? 'not-allowed' : 'pointer', opacity: busy === it.id + 'retry' ? 0.6 : 1 }} title={note ? 'Order ini sedang diproses worker — Retry aktif lagi kalau prosesnya berhenti tanpa hasil.' : it.orderUncertain ? 'Cari lagi order ini di Datalix (tidak memesan ulang)' : 'Proses ulang (setelah top up saldo / restock / data invoice dilengkapi)'}>
                    {note ? <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Sedang diproses</> : <><RefreshCw size={15} /> Retry</>}
                  </button>
                  {it.orderUncertain && (
                    <button disabled={!!note || busy === it.id + 'retry'} onClick={() => retry(it.id, true)} style={{ ...btn, background: '#fff', border: '1px solid #fde68a', color: '#b45309', opacity: note || busy === it.id + 'retry' ? 0.6 : 1 }} title="Hanya kalau server untuk order ini BELUM ada di panel Datalix">
                      <ShoppingCart size={15} /> Order ulang
                    </button>
                  )}
                  {it.dlxServiceId && cfg?.apiConfigured && (
                    <span style={{ display: 'inline-flex', gap: 6, marginLeft: 'auto' }}>
                      <button title="Start" disabled={busy === it.id + 'boot'} onClick={() => power(it.id, 'boot')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#166534' }}><Power size={14} /></button>
                      <button title="Shutdown" disabled={busy === it.id + 'shutdown'} onClick={() => power(it.id, 'shutdown')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#b45309' }}><PowerOff size={14} /></button>
                      <button title="Restart" disabled={busy === it.id + 'reboot'} onClick={() => power(it.id, 'reboot')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}><RotateCcw size={14} /></button>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ActiveResellerVps line="datalix" />

      <div style={{ ...card, marginTop: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Katalog plan ({plans?.length ?? 0})</div>
        <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>
          Harga beli = harga list Datalix (EUR; harga list sudah termasuk PPN Uni Eropa, jadi biaya riil untuk akun di luar UE tidak lebih tinggi), harga jual = harga list × {cfg?.priceDays ?? 31}/30 (Datalix menagih per hari, harga list = 30 hari, bulan kalender buyer sampai 31 hari) lalu + fee + margin + buffer kurs. Plan yang habis tetap tampil sebagai &quot;Habis&quot; di
          marketplace supaya semua tab lini tetap ada, dan otomatis bisa dibeli lagi begitu Datalix restock.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 820 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                <th style={th}>Plan</th><th style={th}>Spek</th><th style={{ ...th, textAlign: 'right' }}>Beli</th><th style={{ ...th, textAlign: 'right' }}>Jual / bln</th><th style={th}>Stok</th><th style={th}>Packet ID</th>
              </tr>
            </thead>
            <tbody>
              {groupByLine(plans || []).map(([lineLabel, rows]) => [
                <tr key={`h-${lineLabel}`}>
                  <td colSpan={6} style={{ padding: '12px 8px 4px', fontSize: 11.5, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: ACCENT }}>
                    {lineLabel} <span style={{ color: '#94a3b8', fontWeight: 600, textTransform: 'none', letterSpacing: 0 }}>· {rows[0]?.cpuLabel || ''} · {rows.length} plan · {rows.filter((r) => r.available).length} tersedia</span>
                  </td>
                </tr>,
                ...rows.map((p) => (
                  <tr key={p.productId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ ...td, fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                      <a href={p.available ? p.orderUrl : (p.storeUrl || p.orderUrl)} target="_blank" rel="noreferrer" style={{ color: '#0f172a' }}>{p.name}</a>
                    </td>
                    <td style={{ ...td, whiteSpace: 'nowrap', color: '#475569' }}>{p.vcpu} vCore · {p.ramGb} GB · {p.diskGb} GB · {p.trafficTb ?? '?'} TB{p.portMbps ? ` · ${p.portMbps >= 1000 ? `${p.portMbps / 1000} Gbps` : `${p.portMbps} Mbps`}` : ''}</td>
                    <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>{eur(p.priceEur)}</td>
                    <td style={{ ...td, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{idr(p.sellIdr)}</td>
                    <td style={td}><StockCell p={p} /></td>
                    <td style={td}><code style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#64748b', userSelect: 'all' }} title={p.productId}>{p.productId.slice(0, 8)}…</code></td>
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      </div>

      <PackageCoverGrid
        basePath="/api/admin/datalix"
        title="Cover Produk Datalix"
        hint="Klik gambar untuk mengganti cover produk. Gambar lama otomatis diganti (bukan ditambah)."
      />
    </div>
  );
}
