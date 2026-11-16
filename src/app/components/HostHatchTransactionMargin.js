'use client';

import { useLocale } from 'next-intl';
import a from './hetznerAccounting.module.css';
import s from './hosthatchTransactionMargin.module.css';

const copy = {
  id: {
    title: 'Total margin bersih HostHatch — perkiraan', unknown: 'Belum diketahui', empty: 'Tidak ada transaksi',
    verified: 'Margin bersih terverifikasi', verification: 'Belum ada pencocokan invoice dan seluruh biaya untuk transaksi ini.',
    scope: 'Seluruh hasil filter, termasuk halaman lain. Biaya satu masa sewa penuh mengikuti tanggal pembayaran awal atau perpanjangan, bukan pemakaian harian. Filter jenis/status dapat mengecualikan pembayaran, refund, atau biaya terkait; hasilnya hanya untuk transaksi terpilih.',
    net: 'Arus bersih transaksi', supplier: 'Perkiraan biaya supplier', fee: 'Perkiraan fee supplier', overhead: 'Overhead model',
    equation: 'Perkiraan = arus bersih − biaya supplier − fee supplier − overhead. Refund dan kompensasi sudah dikurangkan dalam arus bersih.',
    basis: 'Harga masa sewa dan kurs mentah dari snapshot pemesanan; setup hanya pada pembayaran awal. Fee memakai persentase snapshot, overhead memakai pengaturan saat ini terhadap pembayaran buyer. Buffer kurs dan markup harga jual tidak dianggap biaya.',
    limitation: 'Ini estimasi berdasarkan model harga, bukan laba final atau dana yang aman diambil. Invoice/kurs aktual, selisih biaya, dan biaya lain di luar model belum dicocokkan. Biaya provider tanpa pembayaran buyer dalam hasil filter tidak tercakup.',
    covered: 'pembayaran memiliki biaya model', missing: 'pembayaran belum memiliki biaya model lengkap',
    partial: 'Subtotal biaya model yang diketahui', partialFee: 'Subtotal fee model yang diketahui',
    reasons: { UNSUPPORTED_PAYMENT: 'Biaya pembayaran lainnya/Windows belum terpetakan.', SUPPLIER_PLACEMENT_UNKNOWN: 'Penempatan di supplier belum diketahui.', TERM_UNKNOWN: 'Durasi sewa belum jelas.', TERM_MISMATCH: 'Harga dan durasi sewa tidak cocok.', SUPPLIER_PRICE_UNKNOWN: 'Harga supplier/setup belum lengkap.', FX_UNKNOWN: 'Kurs snapshot belum lengkap.', FEE_UNKNOWN: 'Fee snapshot belum lengkap.', OVERHEAD_UNKNOWN: 'Pengaturan overhead tidak valid.' },
  },
  en: {
    title: 'Total HostHatch net margin — estimate', unknown: 'Unknown', empty: 'No transactions',
    verified: 'Verified net margin', verification: 'Invoices and all costs have not been matched to these transactions.',
    scope: 'All filtered results, including other pages. Full-term costs follow the initial or renewal payment date, not daily usage. Type/status filters may exclude related payments, refunds or costs; this result covers selected transactions only.',
    net: 'Net transaction cash flow', supplier: 'Estimated supplier cost', fee: 'Estimated supplier fee', overhead: 'Model overhead',
    equation: 'Estimate = net cash flow − supplier cost − supplier fee − overhead. Refunds and compensation are already deducted from net cash flow.',
    basis: 'Term prices and raw exchange rates come from the order snapshot; setup applies only to initial payments. Fees use snapshot percentages; overhead uses the current setting on buyer payments. Exchange-rate buffers and selling markups are not treated as costs.',
    limitation: 'This pricing-model estimate is not final profit or money available to withdraw. Actual invoices/exchange rates, cost differences and other expenses outside the model have not been matched. Provider costs without a buyer payment in the filtered results are excluded.',
    covered: 'payments have model costs', missing: 'payments lack complete model costs',
    partial: 'Known model cost subtotal', partialFee: 'Known model fee subtotal',
    reasons: { UNSUPPORTED_PAYMENT: 'Other/Windows payment costs are not mapped.', SUPPLIER_PLACEMENT_UNKNOWN: 'Supplier placement is unknown.', TERM_UNKNOWN: 'Rental duration is unclear.', TERM_MISMATCH: 'Term price and duration do not match.', SUPPLIER_PRICE_UNKNOWN: 'Supplier/setup prices are incomplete.', FX_UNKNOWN: 'Snapshot exchange rate is missing.', FEE_UNKNOWN: 'Snapshot fee is missing.', OVERHEAD_UNKNOWN: 'Overhead setting is invalid.' },
  },
};

export default function HostHatchTransactionMargin({ margin, netIdr }) {
  const locale = useLocale(), t = copy[locale === 'en' ? 'en' : 'id'];
  const money = value => value == null ? t.unknown : new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(Number(value));
  return <section className={`${a.panel} ${s.panel}`} aria-label={t.title} data-hosthatch-margin={margin.status}>
    <div className={a.stats}>
      <div className={`${a.stat} ${margin.estimatedNetIdr == null ? '' : Number(margin.estimatedNetIdr) < 0 ? a.negative : a.positive}`}>
        <h3 className={a.label}>{t.title}</h3>
        <div className={a.value} data-estimated-margin>{margin.status === 'EMPTY' ? t.empty : money(margin.estimatedNetIdr)}</div>
        <p className={a.hint}>{margin.coveredEvents} {t.covered} · {margin.missingEvents} {t.missing}</p>
      </div>
      <div className={a.stat}><h3 className={a.label}>{t.verified}</h3><div className={a.value}>{money(margin.verifiedNetIdr)}</div><p className={a.hint}>{t.verification}</p></div>
    </div>
    <p className={a.hint}>{t.scope}</p>
    <dl className={s.costs}>
      {[[t.net, netIdr], [t.supplier, margin.supplierIdr], [t.fee, margin.feeIdr], [`${t.overhead}${margin.overheadPercent == null ? '' : ` (${margin.overheadPercent}%)`}`, margin.overheadIdr]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}
    </dl>
    {margin.status === 'INCOMPLETE' && <div className={a.notice}>
      <p>{t.partial}: {money(margin.knownSupplierIdr)} · {t.partialFee}: {money(margin.knownFeeIdr)}</p>
      <ul>{margin.reasons.map(reason => <li key={reason}>{t.reasons[reason] || t.unknown}</li>)}</ul>
    </div>}
    <p className={a.hint}>{t.equation}</p><p className={a.hint}>{t.basis}</p><p className={a.hint}>{t.limitation}</p>
  </section>;
}
