'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import styles from './dashboard.module.css';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const pct = (n) => `${Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
const TEAL = '#0d9488';

/** A currency row's cheapest location (lowest buyer monthly cap), or null when it has no price. */
function cheapestLoc(c) {
  let best = null;
  for (const l of c?.locations || []) if (!best || l.monthlyIdrCap < best.monthlyIdrCap) best = l;
  return best;
}

/** The currency row + location the storefront sells (decided by the backend: sellCurrency / sellLocation). */
function sellRow(p) {
  const cur = (p.currencies || []).find((c) => c.currency === p.sellCurrency);
  const loc = cur && ((cur.locations || []).find((l) => l.code === p.sellLocation) || cheapestLoc(cur));
  return cur && loc ? { cur, loc } : null;
}

/** "Kurs beli EUR Rp21.022 (pasar Rp20.021 +5%)" for one currency of the status payload. */
function RateLine({ r }) {
  if (!r) return null;
  if (!r.market) return <span><b>{r.currency}</b> kurs belum tersedia</span>;
  return (
    <span>
      <b>{r.currency}</b> {rupiah(r.buy)}{' '}
      <span style={{ color: '#94a3b8' }}>(pasar {rupiah(r.market)}{r.premiumPercent > 0 ? ` +${pct(r.premiumPercent)}` : ', selisih 0%'})</span>
    </span>
  );
}

/**
 * One currency's datacenter price + its real IDR cost at the owner's buying rate. `used` = the
 * currency the storefront sells; otherwise `sellCap` (the used currency's buyer monthly cap) gives
 * how much dearer this one is.
 */
function CurrencyCost({ c, used, sellCap }) {
  const l = c.available ? cheapestLoc(c) : null;
  const diff = !used && l && sellCap > 0 ? (l.monthlyIdrCap / sellCap - 1) * 100 : null;
  return (
    <div style={{ padding: '3px 0', color: used ? '#0f172a' : '#64748b' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <b>{c.currency}</b>
        {l
          ? <span>{Number(l.monthlyNative).toFixed(2)}/bln · setup {Number(l.setupNative).toFixed(2)}</span>
          : <span style={{ color: '#b45309' }}>{c.available ? 'tanpa harga' : 'tidak ada di katalog'}</span>}
        {used && <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0f766e', background: '#ccfbf1', borderRadius: 7, padding: '1px 7px' }}>dipakai</span>}
        {diff != null && <span style={{ color: '#94a3b8' }}>{diff > 0.05 ? `+${pct(diff)} lebih mahal` : 'harga sama'}</span>}
      </div>
      {l && l.costMonthlyIdr != null && (
        <div style={{ color: '#94a3b8' }}>modal ≈ {rupiah(l.costMonthlyIdr)}/bln · setup {rupiah(l.costSetupIdr)}</div>
      )}
    </div>
  );
}

/**
 * Admin → Hetzner → "Server Baru": the standard catalog (new servers, GET /order/server/product).
 * Each product can be switched on/off for the Bare Metal page. Every product exists in EUR and USD;
 * the backend sells the currency whose price is lowest at the owner's BUYING rate (market +
 * Settings → Hetzner "Selisih kurs beli"). Both currencies are shown with their real IDR cost so the
 * admin sees why one is used.
 */
export default function HetznerStandardCatalogPanel() {
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(null); // productId being toggled
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api.get('/api/admin/hetzner/standard-products')); }
    catch (e) { addToast(e.message || 'Gagal memuat katalog server baru', 'error'); setData({ products: [], settings: {} }); }
  }, [addToast]);
  useEffect(() => { load(); }, [load]);

  async function toggle(p) {
    const next = !p.enabled;
    setBusy(p.productId);
    try {
      await api.patch(`/api/admin/hetzner/standard-products/${encodeURIComponent(p.productId)}`, { enabled: next });
      setData((d) => ({ ...d, products: d.products.map((x) => (x.productId === p.productId ? { ...x, enabled: next, currencies: x.currencies.map((c) => ({ ...c, enabled: next })) } : x)) }));
      addToast(next ? `${p.productId} dijual di halaman Bare Metal.` : `${p.productId} tidak dijual lagi.`, 'success');
    } catch (e) { addToast(e.message || 'Gagal menyimpan', 'error'); }
    finally { setBusy(null); }
  }

  async function syncNow() {
    setSyncing(true);
    try {
      const r = await api.post('/api/admin/hetzner/standard-products/sync');
      const res = r?.result || {};
      if (res.skipped === 'disabled') addToast('Jual server baru sedang OFF di Settings → Hetzner.', 'error');
      else addToast(`Katalog disinkron: ${Object.entries(res).map(([k, v]) => `${k} ${v}`).join(', ')}`, 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal sinkron', 'error'); }
    finally { setSyncing(false); }
  }

  if (!data) return <div style={{ textAlign: 'center', padding: 40 }}><div className="spinner" /></div>;
  const products = data.products || [];
  // "Dijual" = really on the storefront: switched on, in the catalog AND priced (sellCurrency set).
  const on = products.filter((p) => p.enabled && p.available && p.sellCurrency).length;
  const onNoPrice = products.filter((p) => p.enabled && p.available && !p.sellCurrency).length;
  const st = data.settings || {};
  const fxRates = data.fx || {};
  const rateCurrencies = ['EUR', 'USD'].filter((c) => fxRates[c]);
  const noPremium = rateCurrencies.length > 0 && rateCurrencies.every((c) => !(fxRates[c].premiumPercent > 0));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ fontSize: 13, color: '#64748b', maxWidth: 760, lineHeight: 1.6 }}>
          Katalog <b>dedicated server baru</b> dari Hetzner (seri AX / EX / SX / GEX). Produk yang <b>dijual</b> tampil di halaman Bare Metal dengan label
          &quot;Server baru&quot;: tagihan per jam dengan batas bulanan, plus <b>biaya setup sekali bayar</b> di muka (pakai margin yang sama).
          Batas {st.dailyOrderCap ?? 6} order / 24 jam, batas tunggu kiriman {st.deliveryTimeoutHours ?? 48} jam (atur di Settings → Hetzner).
          {st.standardEnabled === false && <span style={{ color: '#b91c1c', fontWeight: 700 }}> Saat ini OFF di Settings — tidak tampil ke buyer.</span>}
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={syncNow} disabled={syncing} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} style={{ animation: syncing ? 'spin 1s linear infinite' : 'none' }} /> {syncing ? 'Menyinkron…' : 'Sinkron sekarang'}
        </button>
      </div>
      {rateCurrencies.length > 0 && (
        <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.6, padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 7, background: '#f8fafc', marginBottom: 12 }}>
          <div>
            Setiap produk tersedia dalam EUR dan USD. Sistem menjual dengan mata uang yang harganya <b>paling murah dihitung dari kurs beli</b>
            {' '}(kurs pasar + selisih kurs beli di Settings → Hetzner).
          </div>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 4 }}>
            <span style={{ color: '#64748b' }}>Kurs beli:</span>
            {rateCurrencies.map((c) => <RateLine key={c} r={fxRates[c]} />)}
          </div>
          {noPremium && (
            <div style={{ color: '#b45309', marginTop: 4 }}>
              Selisih kurs beli EUR/USD belum diisi, jadi perbandingan masih memakai kurs pasar.
            </div>
          )}
        </div>
      )}
      <div style={{ fontSize: 13, color: '#334155', marginBottom: 10 }}>
        <b>{on}</b> dari {products.length} produk dijual.
        {onNoPrice > 0 && (
          <span style={{ color: '#b45309' }}> {onNoPrice} produk lain ON tapi belum punya harga dari Hetzner, jadi tidak tampil ke buyer.</span>
        )}
      </div>

      {products.length === 0 ? (
        <div style={{ padding: 30, textAlign: 'center', color: '#64748b', border: '1px dashed #cbd5e1', borderRadius: 10 }}>
          Katalog belum tersinkron. Klik &quot;Sinkron sekarang&quot;.
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table} style={{ minWidth: 980 }}>
            <thead>
              <tr>
                <th>Produk</th>
                <th>Spesifikasi</th>
                <th>Lokasi</th>
                <th>Harga buyer</th>
                <th>Modal Hetzner (EUR / USD)</th>
                <th>Jual</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const best = sellRow(p);
                return (
                  <tr key={p.productId} style={{ opacity: p.available ? 1 : 0.55 }}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{p.productId}</div>
                      {!p.available && <div style={{ fontSize: 11, color: '#b45309' }}>tidak ada di katalog</div>}
                    </td>
                    <td style={{ fontSize: 12.5, color: '#334155', minWidth: 260 }}>
                      <div>{p.spec?.cpu || '—'}</div>
                      <div style={{ color: '#64748b' }}>{p.spec?.ramGb ? `${p.spec.ramGb} GB RAM` : ''}{p.spec?.diskText ? ` · ${p.spec.diskText}` : ''}</div>
                      {p.spec?.gpu && <div style={{ color: '#64748b' }}>{p.spec.gpu}</div>}
                    </td>
                    <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                      {best ? [...new Set((best.cur.locations || []).map((l) => l.code))].join(', ') : <span style={{ color: '#b45309' }}>tanpa harga</span>}
                    </td>
                    <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                      {best ? (
                        <>
                          <div><b>{rupiah(best.loc.hourlyIdr)}</b>/jam</div>
                          <div style={{ color: '#64748b' }}>maks {rupiah(best.loc.monthlyIdrCap)}/bln</div>
                          <div style={{ color: '#64748b' }}>setup {rupiah(best.loc.setupIdr)}</div>
                        </>
                      ) : '—'}
                    </td>
                    <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                      {(p.currencies || []).length
                        ? p.currencies.map((c) => (
                          <CurrencyCost key={c.currency} c={c} used={!!best && c.currency === best.cur.currency} sellCap={best?.loc.monthlyIdrCap} />
                        ))
                        : '—'}
                    </td>
                    <td>
                      <button type="button" role="switch" aria-checked={p.enabled} aria-label={`Jual ${p.productId}`}
                        disabled={busy === p.productId || !p.available || !best}
                        onClick={() => toggle(p)}
                        style={{
                          position: 'relative', width: 42, height: 24, borderRadius: 999, border: 'none', cursor: busy === p.productId ? 'wait' : 'pointer',
                          background: p.enabled ? TEAL : '#cbd5e1', opacity: (!p.available || !best) ? 0.5 : 1, transition: 'background .15s',
                        }}>
                        <span style={{ position: 'absolute', top: 3, left: p.enabled ? 21 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.2)', transition: 'left .15s' }} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
    </div>
  );
}
