import { priceBreakdownNote } from '../lib/hetznerPriceBreakdown';
import s from './hetznerTransactions.module.css';

const money = value => value == null ? 'Belum tersedia' : `Rp ${Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 })}`;
const percent = value => value == null ? '' : ` (${Number(value).toLocaleString('id-ID', { maximumFractionDigits: 4 })}%)`;

export default function HetznerPriceBreakdown({ breakdown: b }) {
  if (b?.status === 'not_applicable') return <span className={s.breakdownNote}>Tidak ada rincian potongan buyer untuk catatan ini.</span>;
  if (!b || !['complete', 'partial'].includes(b.status)) return <div className={s.breakdown}><strong>Rincian belum tersedia</strong><p className={s.breakdownNote}>{priceBreakdownNote(b)}</p></div>;
  const rows = [
    [b.baseIdr == null ? 'Harga Hetzner + buffer' : 'Harga Hetzner (kurs beli)', b.baseIdr ?? b.bufferedBaseIdr],
    [`Buffer kurs${percent(b.bufferPercent)}${b.bufferIdr == null ? ' terpisah' : ''}`, b.bufferIdr],
    [`Fee${percent(b.feePercent)}`, b.feeIdr],
    [b.marginMode === 'tier' ? 'Margin tier' : `Markup${percent(b.marginPercent)}`, b.marginIdr],
    ['Pembulatan tarif & tampilan', b.roundingIdr],
  ];
  return <div className={s.breakdown}>
    <dl aria-label="Rincian potongan buyer" className={s.breakdownList}>
      {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}
      <div className={s.breakdownTotal}><dt>Total dipotong</dt><dd>{money(b.totalIdr)}</dd></div>
    </dl>
    {b.reasons?.length > 0 && <p className={s.breakdownNote}>{priceBreakdownNote(b)}</p>}
    <details className={s.detail}><summary>Sumber perhitungan</summary>
      <p>Nominal dari catatan pemakaian. Komponen dari snapshot harga pesanan yang cocok dengan tarif dan potongan catatan ini.</p>
      <p>Harga native pada snapshot untuk {b.hours} jam: {b.currency} {b.nativeAmount}. Kurs jual tersimpan: {money(b.fxRateIdr)} / {b.currency} (termasuk buffer).</p>
      <p>Rincian ini menjelaskan pembentuk harga jual. Biaya invoice aktual tersedia pada tab Tagihan &amp; Untung/Rugi.</p>
    </details>
  </div>;
}
