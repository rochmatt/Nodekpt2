'use client';

/**
 * Admin VPSTTT VPS fulfillment console.
 *
 * VPSTTT issues no VPS API credentials to us, so this line is fully SEMI-MANUAL:
 * a paid order shows up here, the owner creates the VPS by hand at
 * order.vpsttt.com, then enters the IP + root password below to deliver it.
 *
 * Two things drive the layout:
 *  • PLAN ID is shown as the primary identifier, not the plan label. "Plan 13" is
 *    a different machine on the Platinum line than on EPYC, so the owner must
 *    select upstream by the numeric id — hence the copy button.
 *  • This line is PREPAID PER TERM, not monthly. The card shows the term and its
 *    total, and cancelling warns that a term already bought upstream is gone for
 *    good (VPSTTT has no cancel endpoint).
 */
import { useEffect, useState } from 'react';
import { Cloud, RefreshCw, Send, XCircle, AlertTriangle, ExternalLink, RotateCw, X, Loader2, Wallet, Copy, Check } from 'lucide-react';
import { api } from '../../lib/api';
import PackageCoverGrid from '../../components/PackageCoverGrid';
import ActiveResellerVps from '../../components/ActiveResellerVps';
import EscapeToClose from '../../components/EscapeToClose';

const idr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const inputStyle = { width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, fontSize: 13, color: '#0f172a', background: '#fff', boxSizing: 'border-box' };
const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 7, border: '1px solid transparent', fontSize: 13, fontWeight: 700, cursor: 'pointer' };

export default function AdminVpstttPage() {
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [forms, setForms] = useState({});
  const [busy, setBusy] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [copied, setCopied] = useState(null);

  // `fetchPending` deliberately holds NO setState — react-hooks/set-state-in-effect
  // rejects an effect body that calls anything which sets state synchronously, but
  // permits setState inside a callback. So the effect settles the promise itself
  // (with an unmount guard) and the Refresh handler flips `loading` up front.
  const fetchPending = () => api.get('/api/admin/vpsttt/pending');

  const load = () => {
    setLoading(true);
    fetchPending()
      .then((d) => setItems(d.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let alive = true;
    fetchPending()
      .then((d) => { if (alive) setItems(d.items || []); })
      .catch(() => { if (alive) setItems([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const setField = (id, k, v) => setForms((f) => ({ ...f, [id]: { ...(f[id] || {}), [k]: v } }));

  const copyPlanId = async (planId) => {
    try { await navigator.clipboard.writeText(String(planId)); setCopied(planId); setTimeout(() => setCopied(null), 1500); }
    catch { /* clipboard blocked — the id is visible anyway */ }
  };

  const deliver = async (it) => {
    // IP / hostname / VPSTTT-id inputs DISPLAY the server's values (it.*) but only
    // enter form state when edited — fall back to it.* so a clean click (admin only
    // typed the password) still submits them.
    const f = forms[it.id] || {};
    const payload = {
      ip: f.ip || it.ip || undefined,
      password: f.password || undefined,
      hostname: f.hostname || it.hostname || undefined,
      vpstttId: f.vpstttId || it.vpstttId || undefined,
    };
    if (!payload.ip && !payload.password) { setMsg({ type: 'err', text: 'Isi minimal IP atau password.' }); return; }
    setBusy(it.id);
    try {
      await api.post(`/api/admin/vpsttt/${it.id}/deliver`, payload);
      setMsg({ type: 'ok', text: 'VPS terkirim ke buyer — order jadi ACTIVE.' });
      load();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal mengirim.' }); }
    finally { setBusy(null); }
  };

  const confirmCancel = async (reason) => {
    const it = cancelling;
    setBusy(it.id);
    try {
      const r = await api.post(`/api/admin/vpsttt/${it.id}/cancel`, { reason: reason || 'Dibatalkan admin' });
      // The backend tells us whether a prepaid term was burned — surface it, it is
      // a real loss and the admin needs to know without digging.
      setMsg({ type: r.prepaidTermLost ? 'err' : 'ok', text: `Dibatalkan + refund penuh ke buyer. ${r.note || ''}`.trim() });
      setCancelling(null);
      load();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal membatalkan.' }); }
    finally { setBusy(null); }
  };

  const reseed = async () => {
    setBusy('reseed');
    try {
      const r = await api.post('/api/admin/vpsttt/reseed', {});
      setMsg({ type: 'ok', text: `Katalog di-reseed (${r.catalogued} plan, ${r.created} baru, ${r.retired} ditarik).` });
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal reseed.' }); }
    finally { setBusy(null); }
  };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cloud size={22} color="#0f766e" /> VPSTTT VPS — Fulfillment
        </h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={reseed} disabled={busy === 'reseed'} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: busy === 'reseed' ? 0.6 : 1 }}>
            <RotateCw size={15} /> Reseed katalog
          </button>
          <button onClick={load} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>
      <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
        Order yang dibayar buyer muncul di sini. VPSTTT tidak memberi API untuk VPS, jadi buat VPS-nya manual di{' '}
        <a href="https://order.vpsttt.com" target="_blank" rel="noreferrer" style={{ color: '#0f766e', fontWeight: 600 }}>order.vpsttt.com <ExternalLink size={12} style={{ verticalAlign: -1 }} /></a>
        {' '}(Khởi Tạo → VPS Việt Nam), lalu isi IP + password root di bawah untuk mengirimkannya ke buyer.
        <b> Pilih paket berdasarkan Plan ID</b>, bukan namanya — label &quot;Plan 13&quot; berbeda mesin di tiap lini.
      </p>

      {msg && (
        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13.5, fontWeight: 600, background: msg.type === 'ok' ? '#f0fdf4' : '#fef2f2', color: msg.type === 'ok' ? '#166534' : '#991b1b', border: `1px solid ${msg.type === 'ok' ? '#bbf7d0' : '#fecaca'}` }}>{msg.text}</div>
      )}

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
      ) : !items?.length ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', background: '#fff', border: '1px dashed #e2e8f0', borderRadius: 12 }}>
          <Cloud size={30} style={{ opacity: 0.4 }} /><div style={{ marginTop: 8 }}>Tidak ada order VPSTTT yang menunggu.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.map((it) => (
            <div key={it.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                <div>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 15 }}>{it.orderNumber || it.orderId?.slice(0, 8)}</div>
                  <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                    {it.buyer?.name || it.buyer?.email || '—'} · {it.groupLabel || '—'} @ {it.location || '—'}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: '#ccfbf1', color: '#0f766e' }}>{it.status}</span>
                  <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                    {it.termMonths} bln · {idr(it.termTotalIdr ?? it.amount)}
                  </div>
                </div>
              </div>

              {/* What the owner must reproduce upstream. Plan ID first and copyable. */}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', padding: '10px 12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 12, fontSize: 12.5 }}>
                <button type="button" onClick={() => copyPlanId(it.planId)} title="Salin Plan ID"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, border: '1px solid #0f766e', background: '#ccfbf1', color: '#0f766e', fontWeight: 800, fontSize: 12.5, cursor: 'pointer' }}>
                  {copied === it.planId ? <Check size={13} /> : <Copy size={13} />} Plan ID {it.planId}
                </button>
                <span style={{ color: '#475569' }}>{it.planLabel || '—'}</span>
                <span style={{ color: '#94a3b8' }}>·</span>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>{it.spec || '—'}</span>
                <span style={{ color: '#94a3b8' }}>·</span>
                <span style={{ color: '#475569' }}>type {it.serverType ?? '—'}</span>
                <span style={{ color: '#94a3b8' }}>·</span>
                <span style={{ color: '#475569' }}>OS {it.os || '—'}{it.osId ? ` (id ${it.osId})` : ''}</span>
                {it.priceMonthlyNative != null && (
                  <span style={{ marginLeft: 'auto', color: '#64748b' }}>upstream {Number(it.priceMonthlyNative).toLocaleString('id-ID')} VND/bln</span>
                )}
              </div>

              {it.lastError && (
                <div style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 7, padding: '6px 10px', marginBottom: 12, display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                  <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} /> {it.lastError}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 10 }}>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>IP publik
                  <input style={inputStyle} placeholder="103.x.x.x" value={forms[it.id]?.ip ?? it.ip ?? ''} onChange={(e) => setField(it.id, 'ip', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Password root
                  <input style={inputStyle} placeholder="••••••••" value={forms[it.id]?.password || ''} onChange={(e) => setField(it.id, 'password', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>Hostname (opsional)
                  <input style={inputStyle} placeholder="vps.example.com" value={forms[it.id]?.hostname ?? it.hostname ?? ''} onChange={(e) => setField(it.id, 'hostname', e.target.value)} />
                </label>
                <label style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>VPS ID di VPSTTT (opsional)
                  <input style={inputStyle} placeholder="12345" value={forms[it.id]?.vpstttId ?? it.vpstttId ?? ''} onChange={(e) => setField(it.id, 'vpstttId', e.target.value)} />
                </label>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button disabled={busy === it.id} onClick={() => deliver(it)} style={{ ...btn, background: '#0f766e', color: '#fff', opacity: busy === it.id ? 0.6 : 1 }}>
                  <Send size={15} /> Kirim ke buyer
                </button>
                <button disabled={busy === it.id} onClick={() => setCancelling(it)} style={{ ...btn, background: '#fff', border: '1px solid #fecaca', color: '#b91c1c', opacity: busy === it.id ? 0.6 : 1 }}>
                  <XCircle size={15} /> Batalkan + refund
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ActiveResellerVps line="vpsttt" showBandwidth />

      <PackageCoverGrid
        basePath="/api/admin/vpsttt"
        title="Cover Produk VPSTTT"
        hint="Klik gambar untuk mengganti cover produk. Gambar lama otomatis diganti (bukan ditambah), jadi yang baru langsung jadi cover. Produk tanpa gambar tidak muncul di marketplace."
      />

      {cancelling && (
        <CancelRefundModal
          item={cancelling}
          busy={busy === cancelling.id}
          onConfirm={confirmCancel}
          onClose={() => { if (busy !== cancelling.id) setCancelling(null); }}
        />
      )}
    </div>
  );
}

/**
 * Cancel + refund confirmation. VPSTTT-specific warning: the line is prepaid and
 * has NO upstream cancel endpoint, so if the VPS was already created the term is
 * money we cannot get back — that is worth saying before the click, not after.
 */
function CancelRefundModal({ item, busy, onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  const PRESETS = ['Stok habis', 'Stok habis di VPSTTT', 'Harga upstream naik'];

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const termLost = !!item.vpstttId;
  const rows = [
    ['Order', item.orderNumber || item.orderId?.slice(0, 8)],
    ['Buyer', item.buyer?.name || item.buyer?.email || '—'],
    ['Plan ID', item.planId],
    ['Termin', `${item.termMonths} bulan`],
    ['Refund', idr(item.termTotalIdr ?? item.amount)],
  ];

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: '100%', maxWidth: 430, background: '#fff', borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        <style>{'.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}'}</style>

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

        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.55, margin: 0 }}>
            Order dibatalkan dan seluruh saldo buyer dikembalikan. Tindakan ini <strong style={{ color: '#0f172a' }}>tidak bisa dibatalkan</strong>.
          </p>

          <div style={{ marginTop: 14, padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
            {rows.map(([label, value], i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: '#94a3b8', flexShrink: 0 }}>{label}</span>
                <span style={{ color: label === 'Refund' ? '#dc2626' : '#0f172a', fontWeight: label === 'Order' || label === 'Refund' || label === 'Plan ID' ? 700 : 500, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>
              </div>
            ))}
          </div>

          {termLost && (
            <div style={{ marginTop: 12, padding: '10px 12px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, fontSize: 12.5, color: '#92400e', display: 'flex', gap: 8, alignItems: 'flex-start', lineHeight: 1.5 }}>
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                VPS <b>{item.vpstttId}</b> sudah dibuat di VPSTTT. Termin prepaid-nya <b>tidak bisa ditarik kembali</b> — tidak ada endpoint cancel. Buyer tetap direfund penuh, selisihnya jadi kerugian kita. Hentikan VPS-nya manual di order.vpsttt.com.
              </span>
            </div>
          )}

          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: '#475569' }}>
            <Wallet size={15} color="#dc2626" /> Refund masuk ke saldo wallet buyer secara penuh.
          </div>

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
              rows={2} maxLength={300} placeholder="mis. Stok habis di VPSTTT"
              style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 56, padding: '9px 11px', fontSize: 13, lineHeight: 1.5, border: '1px solid #cbd5e1', borderRadius: 10, fontFamily: 'inherit', color: '#0f172a', outline: 'none' }}
              onFocus={(e) => { e.target.style.borderColor = '#94a3b8'; }}
              onBlur={(e) => { e.target.style.borderColor = '#cbd5e1'; }} />
          </div>
        </div>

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
