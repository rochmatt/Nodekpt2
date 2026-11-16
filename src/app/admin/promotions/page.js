'use client';

/**
 * Admin → Promosi Seller & Afiliasi. Oversight of everything sellers run in the Promotion
 * Center: discounts / flash sales / bonus time, store vouchers, affiliate commissions and
 * affiliates. Every action needs a reason, which is sent to the seller or affiliate.
 * Platform switches + limits live in Admin → Settings → Growth.
 */
import { useEffect, useState } from 'react';
import { RefreshCw, Square, Ban, CheckCircle2, AlertTriangle, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

const rupiah = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const dt = (d) => (d ? new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const KIND_LABEL = { DISCOUNT: 'Diskon', FLASH_SALE: 'Flash Sale', BONUS_PERIOD: 'Bonus masa aktif' };
const STATUS_LABEL = { ACTIVE: 'Berjalan', SCHEDULED: 'Terjadwal', ENDED: 'Selesai' };
const STAGE_LABEL = { AWAITING_PAYMENT: 'Menunggu bayar', HELD: 'Ditahan', PAID: 'Cair', VOID: 'Batal' };
// Why a commission was voided (codes from services/promotions/affiliate.js).
const VOID_LABEL = {
  ORDER_UNPAID: 'Order tidak pernah dibayar', ORDER_CANCELLED: 'Order dibatalkan', ORDER_REFUNDED: 'Order direfund penuh',
  NOTHING_RELEASED: 'Tidak ada dana yang cair', AFFILIATE_SUSPENDED: 'Afiliator dinonaktifkan',
};
const voidLabel = (r) => (String(r).startsWith('ADMIN:') ? `Dibatalkan admin: ${String(r).slice(6).trim()}` : VOID_LABEL[r] || r);
const VSTATUS_LABEL = { ACTIVE: 'Aktif', SCHEDULED: 'Terjadwal', ENDED: 'Berakhir', OFF: 'Nonaktif (seller)', USED_UP: 'Kuota habis', DISABLED_BY_ADMIN: 'Dinonaktifkan admin' };
const TABS = [
  ['summary', 'Ringkasan'], ['promotions', 'Promosi'], ['vouchers', 'Voucher seller'], ['commissions', 'Komisi afiliasi'], ['affiliates', 'Afiliator'],
];

const card = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 };
const th = { textAlign: 'left', fontSize: 12, color: '#64748b', fontWeight: 700, padding: '8px 10px', borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' };
const td = { fontSize: 13, color: '#0f172a', padding: '8px 10px', borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' };

function fetchTab(tab, q, filter) {
  if (tab === 'summary') return api.get('/api/admin/promotions/summary');
  if (tab === 'promotions') return api.get(`/api/admin/promotions/promotions?${new URLSearchParams({ ...(filter ? { status: filter } : {}), ...(q ? { q } : {}) })}`);
  if (tab === 'vouchers') return api.get(`/api/admin/promotions/vouchers${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  if (tab === 'commissions') return api.get(`/api/admin/promotions/commissions?${new URLSearchParams(filter === 'FLAGGED' ? { status: 'PENDING', flagged: '1' } : filter ? { status: filter } : {})}`);
  return api.get(`/api/admin/promotions/affiliates${q ? `?q=${encodeURIComponent(q)}` : ''}`);
}

export default function AdminPromotionsPage() {
  const { addToast } = useToast();
  const [tab, setTab] = useState('summary');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState(null); // { title, desc, url, body, needReason }
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      fetchTab(tab, q, filter)
        .then((d) => { if (alive) setData(d); })
        .catch((e) => { if (alive) { setData(null); addToast(e.message || 'Gagal memuat data', 'error'); } })
        .finally(() => { if (alive) setLoading(false); });
    }, q ? 300 : 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [tab, q, filter, nonce, addToast]);

  function switchTab(next) {
    setTab(next); setQ(''); setFilter(''); setData(null); setLoading(true);
  }
  function refresh() { setLoading(true); setNonce((n) => n + 1); }

  async function runAction() {
    if (action.needReason && reason.trim().length < 5) { addToast('Tulis alasan minimal 5 karakter.', 'error'); return; }
    setBusy(true);
    try {
      await api.post(action.url, { ...(action.body || {}), ...(action.needReason ? { reason: reason.trim() } : {}) });
      addToast('Berhasil', 'success');
      setAction(null); setReason('');
      refresh();
    } catch (e) {
      addToast(e.message || 'Gagal', 'error');
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Promosi Seller &amp; Afiliasi</h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b', maxWidth: 820 }}>
            Pantau diskon, flash sale, bonus masa aktif, voucher toko, dan komisi afiliasi buatan seller. Semua dibiayai seller
            (kecuali kupon admin yang ditanggung platform). Saklar dan batas ada di Settings → Growth.
          </p>
        </div>
        <button type="button" onClick={refresh} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><RefreshCw size={14} /> Muat ulang</button>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {TABS.map(([key, label]) => (
          <button key={key} type="button" onClick={() => switchTab(key)} className="btn btn-sm"
            style={{ background: tab === key ? '#0f172a' : '#fff', color: tab === key ? '#fff' : '#334155', border: '1px solid #cbd5e1' }}>{label}</button>
        ))}
      </div>

      {tab !== 'summary' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {['promotions', 'vouchers', 'affiliates'].includes(tab) && (
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 9, top: 10, color: '#94a3b8' }} />
              <input className="form-input" value={q} onChange={(e) => { setQ(e.target.value); setLoading(true); }} placeholder={tab === 'affiliates' ? 'Cari kode / email' : tab === 'vouchers' ? 'Cari kode / toko' : 'Cari nama promosi / toko'} style={{ paddingLeft: 28, width: 260 }} />
            </div>
          )}
          {tab === 'promotions' && (
            <select className="form-select" value={filter} onChange={(e) => { setFilter(e.target.value); setLoading(true); }} style={{ width: 180 }}>
              <option value="">Semua status</option><option value="ACTIVE">Berjalan</option><option value="SCHEDULED">Terjadwal</option><option value="ENDED">Selesai</option>
            </select>
          )}
          {tab === 'commissions' && (
            <select className="form-select" value={filter} onChange={(e) => { setFilter(e.target.value); setLoading(true); }} style={{ width: 220 }}>
              <option value="">Semua</option><option value="PENDING">Belum cair</option><option value="FLAGGED">Belum cair + perlu dicek</option><option value="APPROVED">Cair</option><option value="VOID">Batal</option>
            </select>
          )}
        </div>
      )}

      {loading && !data ? <div style={{ padding: 30, textAlign: 'center', color: '#64748b' }}>Memuat…</div> : !data ? null : (
        <>
          {tab === 'summary' && <Summary d={data} />}
          {tab === 'promotions' && (
            <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={th}>Promosi</th><th style={th}>Toko</th><th style={th}>Periode</th><th style={th}>Produk</th><th style={th}>Hasil</th><th style={th} /></tr></thead>
                <tbody>
                  {(data.promotions || []).length === 0 && <tr><td style={td} colSpan={6}>Belum ada promosi.</td></tr>}
                  {(data.promotions || []).map((p) => (
                    <tr key={p.id}>
                      <td style={td}><b>{p.name}</b><div style={{ fontSize: 12, color: '#64748b' }}>{KIND_LABEL[p.kind]} · {STATUS_LABEL[p.status]}{p.quotaTotal != null ? ` · kuota ${p.usage.orders}/${p.quotaTotal}` : ''}</div>
                        {p.stopReason && <div style={{ fontSize: 12, color: '#b91c1c' }}>Dihentikan {p.stoppedBy}: {p.stopReason}</div>}</td>
                      <td style={td}>{p.storeName}</td>
                      <td style={{ ...td, whiteSpace: 'nowrap', fontSize: 12 }}>{dt(p.startsAt)}<br />{dt(p.stoppedAt || p.endsAt)}</td>
                      <td style={{ ...td, fontSize: 12 }}>{p.items.slice(0, 4).map((i, idx) => <div key={idx}>{i.packageName}{i.variantName ? ` · ${i.variantName}` : ''} {i.label && <b style={{ color: '#dc2626' }}>{i.label}</b>}</div>)}{p.items.length > 4 && <div style={{ color: '#64748b' }}>+{p.items.length - 4} lainnya</div>}
                        {p.bonusRules && <div style={{ color: '#0f766e' }}>{Object.entries(p.bonusRules).map(([c, r]) => `${c}: +${r.value} ${r.unit === 'MONTH' ? 'bln' : 'hari'}`).join(' · ')}</div>}</td>
                      <td style={{ ...td, fontSize: 12, whiteSpace: 'nowrap' }}>{p.usage.paidOrders}/{p.usage.orders} order lunas<br />Diskon lunas {rupiah(p.usage.discount)}<br />Omzet lunas {rupiah(p.usage.revenue)}</td>
                      <td style={td}>{p.status !== 'ENDED' && (
                        <button type="button" className="btn btn-sm btn-secondary" style={{ color: '#b45309', display: 'inline-flex', gap: 4, alignItems: 'center' }}
                          onClick={() => setAction({ title: `Hentikan "${p.name}"?`, desc: `Promosi langsung berhenti untuk order baru. Order yang sudah dibuat tetap memakai harganya. Seller (${p.storeName}) menerima alasan ini.`, url: `/api/admin/promotions/promotions/${p.id}/stop`, needReason: true })}>
                          <Square size={12} /> Hentikan</button>
                      )}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {tab === 'vouchers' && (
            <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={th}>Voucher</th><th style={th}>Toko</th><th style={th}>Syarat</th><th style={th}>Pemakaian</th><th style={th}>Status</th><th style={th} /></tr></thead>
                <tbody>
                  {(data.vouchers || []).length === 0 && <tr><td style={td} colSpan={6}>Belum ada voucher seller.</td></tr>}
                  {(data.vouchers || []).map((v) => (
                    <tr key={v.id}>
                      <td style={td}><code style={{ fontWeight: 800 }}>{v.code}</code><div style={{ fontSize: 12, color: '#64748b' }}>{v.description}</div></td>
                      <td style={td}>{v.storeName}</td>
                      <td style={{ ...td, fontSize: 12 }}>{v.type === 'PERCENT' ? `${v.value}%` : rupiah(v.value)}{v.maxDiscount ? ` · maks ${rupiah(v.maxDiscount)}` : ''}{v.minOrderAmount ? ` · min ${rupiah(v.minOrderAmount)}` : ''}<br />{v.audience === 'NEW_BUYER' ? 'Pembeli baru' : 'Semua pembeli'} · {v.isPublic ? 'Publik' : 'Privat'}<br />s/d {dt(v.validUntil)}</td>
                      <td style={{ ...td, fontSize: 12, whiteSpace: 'nowrap' }}>{v.currentUses}{v.maxUses != null ? `/${v.maxUses}` : ''} dipakai<br />{v.stats.paidOrders} lunas · diskon {rupiah(v.stats.discount)}</td>
                      <td style={{ ...td, fontSize: 12 }}>{VSTATUS_LABEL[v.status] || v.status}{v.disabledReason && <div style={{ color: '#b91c1c' }}>{v.disabledReason}</div>}</td>
                      <td style={td}>
                        {v.disabledReason ? (
                          <button type="button" className="btn btn-sm btn-secondary" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}
                            onClick={() => setAction({ title: `Izinkan lagi voucher ${v.code}?`, desc: 'Blokir admin dilepas. Voucher tetap nonaktif sampai seller mengaktifkannya sendiri.', url: `/api/admin/promotions/vouchers/${v.id}/allow`, needReason: false })}>
                            <CheckCircle2 size={12} /> Izinkan</button>
                        ) : (
                          <button type="button" className="btn btn-sm btn-secondary" style={{ color: '#b91c1c', display: 'inline-flex', gap: 4, alignItems: 'center' }}
                            onClick={() => setAction({ title: `Nonaktifkan voucher ${v.code}?`, desc: `Voucher tidak bisa dipakai lagi dan seller tidak bisa mengaktifkannya sampai admin mengizinkan. Seller (${v.storeName}) menerima alasan ini.`, url: `/api/admin/promotions/vouchers/${v.id}/disable`, needReason: true })}>
                            <Ban size={12} /> Nonaktifkan</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {tab === 'commissions' && (
            <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={th}>Tanggal</th><th style={th}>Order</th><th style={th}>Afiliator</th><th style={th}>Toko / produk</th><th style={th}>Komisi</th><th style={th}>Status</th><th style={th} /></tr></thead>
                <tbody>
                  {(data.commissions || []).length === 0 && <tr><td style={td} colSpan={7}>Belum ada komisi.</td></tr>}
                  {(data.commissions || []).map((c) => (
                    <tr key={c.id}>
                      <td style={{ ...td, fontSize: 12, whiteSpace: 'nowrap' }}>{dt(c.createdAt)}</td>
                      <td style={td}><code>{c.orderNumber}</code><div style={{ fontSize: 12, color: '#64748b' }}>{c.orderStatus} · {rupiah(c.orderAmount)}</div></td>
                      <td style={td}><code>{c.affiliateCode}</code><div style={{ fontSize: 12, color: '#64748b' }}>{c.affiliateEmail}</div>
                        {c.flagged && <div style={{ fontSize: 12, color: '#b45309', display: 'inline-flex', gap: 4, alignItems: 'center' }}><AlertTriangle size={12} /> IP pembeli = IP login afiliator</div>}</td>
                      <td style={{ ...td, fontSize: 12 }}>{c.storeName}<br />{c.productName}</td>
                      <td style={{ ...td, whiteSpace: 'nowrap' }}>{c.commissionPercent}% · <b>{rupiah(c.paidAmount ?? c.commissionAmount)}</b></td>
                      <td style={{ ...td, fontSize: 12 }}>{STAGE_LABEL[c.stage] || c.stage}{c.voidReason && <div style={{ color: '#94a3b8' }}>{voidLabel(c.voidReason)}</div>}</td>
                      <td style={td}>{c.status === 'PENDING' && (
                        <button type="button" className="btn btn-sm btn-secondary" style={{ color: '#b91c1c', display: 'inline-flex', gap: 4, alignItems: 'center' }}
                          onClick={() => setAction({ title: `Batalkan komisi order ${c.orderNumber}?`, desc: 'Komisi tidak akan dibayar; seller menerima penghasilan penuh saat dana cair. Afiliator diberi tahu.', url: `/api/admin/promotions/commissions/${c.id}/void`, needReason: true })}>
                          <Ban size={12} /> Batalkan</button>
                      )}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {tab === 'affiliates' && (
            <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={th}>Afiliator</th><th style={th}>Klik</th><th style={th}>Komisi belum cair</th><th style={th}>Komisi cair</th><th style={th}>Status</th><th style={th} /></tr></thead>
                <tbody>
                  {(data.affiliates || []).length === 0 && <tr><td style={td} colSpan={6}>Belum ada afiliator.</td></tr>}
                  {(data.affiliates || []).map((a) => (
                    <tr key={a.id}>
                      <td style={td}><code style={{ fontWeight: 800 }}>{a.code}</code><div style={{ fontSize: 12, color: '#64748b' }}>{a.name} · {a.email}</div><div style={{ fontSize: 11, color: '#94a3b8' }}>Bergabung {dt(a.createdAt)}</div></td>
                      <td style={td}>{a.clicks}</td>
                      <td style={td}>{a.stats.pending} · {rupiah(a.stats.pendingAmount)}</td>
                      <td style={td}>{a.stats.paid} · {rupiah(a.stats.paidAmount)}</td>
                      <td style={{ ...td, fontSize: 12 }}>{a.status === 'ACTIVE' ? 'Aktif' : 'Dinonaktifkan'}{a.suspendedReason && <div style={{ color: '#b91c1c' }}>{a.suspendedReason}</div>}</td>
                      <td style={td}>{a.status === 'ACTIVE' ? (
                        <button type="button" className="btn btn-sm btn-secondary" style={{ color: '#b91c1c' }}
                          onClick={() => setAction({ title: `Nonaktifkan afiliator ${a.code}?`, desc: 'Link-nya berhenti mencatat order baru dan komisi yang belum cair dibatalkan saat dana order cair. Alasan disimpan di akun afiliator.', url: `/api/admin/promotions/affiliates/${a.id}/status`, body: { status: 'SUSPENDED' }, needReason: true })}>Nonaktifkan</button>
                      ) : (
                        <button type="button" className="btn btn-sm btn-secondary"
                          onClick={() => setAction({ title: `Aktifkan lagi afiliator ${a.code}?`, desc: 'Link kembali mencatat order baru.', url: `/api/admin/promotions/affiliates/${a.id}/status`, body: { status: 'ACTIVE' }, needReason: false })}>Aktifkan</button>
                      )}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {action && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 12 }}>
          <div style={{ ...card, width: '100%', maxWidth: 460 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>{action.title}</h3>
            <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.55, margin: 0 }}>{action.desc}</p>
            {action.needReason && (
              <textarea className="form-textarea" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Alasan (dikirim ke pihak terkait)" style={{ width: '100%', marginTop: 10 }} />
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <button type="button" className="btn btn-sm btn-secondary" disabled={busy} onClick={() => { setAction(null); setReason(''); }}>Batal</button>
              <button type="button" className="btn btn-sm" disabled={busy} onClick={runAction} style={{ background: '#0f172a', color: '#fff' }}>{busy ? 'Memproses…' : 'Lanjutkan'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Summary({ d }) {
  const tiles = [
    ['Diskon berjalan', d.livePromotions?.DISCOUNT || 0],
    ['Flash sale berjalan', d.livePromotions?.FLASH_SALE || 0],
    ['Bonus masa aktif berjalan', d.livePromotions?.BONUS_PERIOD || 0],
    ['Voucher seller aktif', d.vouchersActive || 0],
    ['Afiliator', d.affiliates || 0],
    ['Komisi belum cair', `${d.commissionsPending?.count || 0} · ${rupiah(d.commissionsPending?.amount)}`],
    ['Komisi cair 30 hari', `${d.commissionsPaid30?.count || 0} · ${rupiah(d.commissionsPaid30?.amount)}`],
    ['Komisi perlu dicek', d.flaggedPending || 0],
  ];
  return (
    <>
      {(!d.switches?.promotions || !d.switches?.affiliate) && (
        <div style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', color: '#92400e', marginBottom: 12, fontSize: 13 }}>
          {!d.switches?.promotions && <div>Promosi seller sedang OFF (Settings → Growth → promo.enabled).</div>}
          {!d.switches?.affiliate && <div>Affiliate marketing sedang OFF (Settings → Growth → affiliate.enabled).</div>}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
        {tiles.map(([label, value]) => (
          <div key={label} style={card}>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>{label}</div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>{value}</div>
          </div>
        ))}
      </div>
      <div style={{ ...card, marginTop: 12, fontSize: 13, color: '#334155', lineHeight: 1.7 }}>
        <b>Aturan uang:</b> diskon, flash sale, bonus, dan voucher toko dibiayai seller. Fee platform dihitung dari harga setelah diskon.
        Komisi afiliasi dipotong dari saldo seller saat dana order cair, lalu masuk wallet afiliator. Kupon admin yang ditanggung
        platform tidak mengurangi penghasilan seller (dicatat sebagai subsidi di order). Diskon dan voucher hanya untuk periode pertama.
      </div>
    </>
  );
}
