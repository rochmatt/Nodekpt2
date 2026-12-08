'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, RefreshCw, Search } from 'lucide-react';
import { api } from '../lib/api';
import { priceBreakdownNote, priceBreakdownStatus } from '../lib/hetznerPriceBreakdown';
import HetznerPriceBreakdown from './HetznerPriceBreakdown';
import ResponsiveTable from './ResponsiveTable';
import { useToast } from './Toast';
import a from './hetznerAccounting.module.css';
import s from './hetznerTransactions.module.css';

const kinds = { RENTAL: 'Sewa per jam', PREPAYMENT: 'Uang muka order gagal', SETUP: 'Setup server', WINDOWS: 'Instalasi Windows', REFUND: 'Refund', RECHARGE: 'Tagih ulang setelah refund', ADDON: 'Setup IP / subnet', CREDIT: 'Kompensasi / bonus', PAYMENT_REFERENCE: 'Referensi pembayaran' };
const origins = { auction: 'Server lelang', standard: 'Server baru', adopted: 'Ditambahkan admin' };
const statuses = { SUCCESS: 'Berhasil', FAILED: 'Gagal / tidak dipotong', PENDING: 'Menunggu' };
const sources = { USAGE: 'Pemakaian per jam', ORDER: 'Biaya awal pesanan', TRANSACTION: 'Transaksi wallet', ADDON: 'Tambahan IP / subnet' };
const blank = { from: '', to: '', q: '', accountId: '', origin: '', kind: '', status: '' };
const rp = value => 'Rp ' + Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const date = value => new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB';
const zeroUsage = row => row.kind === 'RENTAL' && row.source === 'USAGE' && row.status === 'SUCCESS' && row.amountIdr === 0;
const capReached = row => zeroUsage(row) && row.billingContext?.capReached === true;
const statusLabel = row => row.kind === 'PREPAYMENT' ? 'Dikembalikan melalui refund' : capReached(row) ? 'Batas bulanan tercapai' : zeroUsage(row) ? 'Tanpa pemotongan' : statuses[row.status];
const directionLabel = row => row.status !== 'SUCCESS' ? 'Belum ada perpindahan dana' : row.kind === 'PREPAYMENT' ? 'Dipotong di awal; refund dicatat terpisah' : capReached(row) ? 'Sewa bulan ini sudah mencapai harga bulanan; jam ini tidak ditagih' : zeroUsage(row) ? 'Tidak ada pemotongan pada jam ini' : row.direction === 'IN' ? 'Dipotong dari buyer' : row.direction === 'OUT' ? 'Dikembalikan ke buyer' : 'Referensi; tidak dijumlah ulang';
const cell = value => '"' + String(value ?? '').replace(/^[\s\u0000-\u001f]*[=+@-]/, "'$&").replaceAll('"', '""') + '"';

export default function HetznerTransactionsPanel({ accounts = [] }) {
  const { addToast } = useToast();
  const [draft, setDraft] = useState(blank);
  const [filters, setFilters] = useState({ ...blank, page: 1 });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);

  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setData(null);
    setError('');
    try {
      const q = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''));
      const result = await api.get(`/api/admin/hetzner/transactions?${q}`);
      if (request === sequence.current) setData(result);
    } catch (e) {
      if (request === sequence.current) setError(e.message || 'Gagal memuat riwayat transaksi.');
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [filters]);

  const invalidate = useCallback(() => { sequence.current++; }, []);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => { clearTimeout(timer); invalidate(); };
  }, [load, invalidate]);

  function apply(event) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      addToast('Tanggal mulai harus sebelum atau sama dengan tanggal akhir.', 'error');
      return;
    }
    setFilters({ ...draft, q: draft.q.trim(), page: 1 });
  }

  function exportPage() {
    if (!data?.rows.length) return;
    const records = [['Waktu WIB', 'Pesanan', 'Nomor server', 'IP', 'Buyer', 'Email', 'Asal pesanan', 'Akun Hetzner', 'Jenis', 'Status', 'Arah dana', 'Nominal catatan IDR', 'Sumber', 'ID catatan', 'Bulan pemakaian UTC', 'Total sewa bulan pemakaian IDR', 'Keterangan', 'Status rincian harga', 'Sumber rincian', 'Harga native', 'Mata uang', 'Kurs jual tersimpan IDR', 'Harga dasar IDR', 'Harga dasar + buffer IDR', 'Buffer (%)', 'Buffer IDR', 'Fee (%)', 'Fee IDR', 'Mode margin', 'Markup (%)', 'Markup IDR', 'Pembulatan IDR', 'Total potongan IDR', 'Alasan rincian (kode)', 'Penjelasan rincian'],
      ...data.rows.map(row => {
        const b = row.priceBreakdown;
        return [date(row.at), row.orderNumber, row.serverNo, row.ip, row.buyerName, row.buyerEmail, origins[row.origin], row.accountLabel, kinds[row.kind], statusLabel(row), directionLabel(row), row.amountIdr, sources[row.source], row.recordId, row.billingContext?.month, row.billingContext?.chargedIdr, row.detail,
          priceBreakdownStatus[b?.status] || priceBreakdownStatus.unavailable, b?.source, b?.nativeAmount, b?.currency, b?.fxRateIdr, b?.baseIdr, b?.bufferedBaseIdr, b?.bufferPercent, b?.bufferIdr, b?.feePercent, b?.feeIdr, b?.marginMode, b?.marginPercent, b?.marginIdr, b?.roundingIdr, b?.totalIdr, b?.reasons?.join('; '), priceBreakdownNote(b)];
      })];
    const blob = new Blob(['\uFEFF' + records.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url;
    link.download = `hetzner-server-transaksi-halaman-${data.pagination.page}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const columns = [
    { key: 'kind', header: 'Transaksi', primary: true, render: row => <><strong>{kinds[row.kind]}</strong><div className={a.hint}>{date(row.at)}</div><div className={a.hint}>{row.hours != null && `${row.hours} jam · `}{sources[row.source]}</div></> },
    { key: 'buyer', header: 'Buyer & pesanan', render: row => <><Link className={s.link} href={`/admin/users/${row.buyerId}`}>{row.buyerName || row.buyerEmail}</Link><div className={a.hint}>{row.buyerEmail}</div><Link className={s.link} href={`/admin/orders/${row.orderId}`}>{row.orderNumber || row.orderId}</Link></> },
    { key: 'server', header: 'Server & asal', render: row => <><strong>{row.serverNo ? `#${row.serverNo}` : 'Nomor belum tersedia'}</strong><div className={a.hint}>{row.ip || row.hostname || '—'}</div><div className={a.hint}>{origins[row.origin]} · {row.serverStatus}</div><div className={a.hint}>{row.accountLabel} · {row.currency}</div></> },
    { key: 'status', header: 'Status transaksi', mobileHeader: true, render: row => <span className={`${a.badge} ${zeroUsage(row) ? '' : row.kind === 'PREPAYMENT' ? a.warning : row.status === 'SUCCESS' ? a.success : a.warning}`}>{statusLabel(row)}</span> },
    { key: 'amount', header: 'Nominal pada catatan ini', mobileLabel: 'Nominal catatan', align: 'right', render: row => <div className={s.money}><strong className={zeroUsage(row) || row.status !== 'SUCCESS' || row.direction === 'NONE' ? s.neutral : row.direction === 'OUT' ? s.outgoing : s.incoming}>{rp(row.amountIdr)}</strong><div className={a.hint}>{directionLabel(row)}</div>{row.billingContext && <div className={s.monthContext}><span>Total sewa bulan {row.billingContext.month} (UTC)</span><strong>{rp(row.billingContext.chargedIdr)}</strong></div>}</div> },
    { key: 'priceBreakdown', header: 'Rincian potongan buyer', mobileFullWidth: true, render: row => <HetznerPriceBreakdown breakdown={row.priceBreakdown}/> },
    { key: 'detail', header: 'Rincian', mobileFullWidth: true, render: row => <details className={s.detail}><summary>Rincian</summary><p>{row.detail}</p>{row.billingContext && <p>Total sewa bulan {row.billingContext.month} (UTC): <strong>{rp(row.billingContext.chargedIdr)}</strong> untuk {row.billingContext.hours} jam pemakaian. Total ini mencakup seluruh bulan, meskipun filter memilih sebagian hari. Tagihan Hetzner dicatat terpisah pada tab Tagihan &amp; Untung/Rugi.</p>}{row.billingContext?.capReached && <p>Tagihan per jam berhenti setelah total sewa satu bulan (UTC) mencapai harga bulanan. Potongan berjalan lagi mulai tanggal 1 pukul 07.00 WIB (00.00 UTC).</p>}{row.inferred && <p className={s.outgoing}>Catatan hasil rekonstruksi.</p>}<div className={a.code}>ID: {row.recordId}</div></details> },
  ];

  return <div className={a.root}>
    <div className={a.header}><div><h2>Riwayat transaksi Hetzner Server</h2><p className={a.hint}>Seluruh pemotongan dan pengembalian wallet untuk server lelang, server baru, serta server yang ditambahkan admin. Tanggal memakai WIB.</p></div><div className={a.actions}><button type="button" className="btn btn-secondary btn-sm" disabled={loading || !data?.rows.length} onClick={exportPage}><Download size={14}/>CSV halaman ini</button><button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={load}><RefreshCw size={14}/>Muat ulang riwayat</button></div></div>
    <form className={`${a.filters} ${s.filters}`} onSubmit={apply}>
      <label className={`${a.field} ${s.search}`}>Cari buyer / pesanan / server<input className="form-input" type="search" value={draft.q} maxLength={100} placeholder="Nama, email, KPT, IP, nomor server" onChange={e => setDraft(d => ({ ...d, q: e.target.value }))}/></label>
      <label className={a.field}>Dari (WIB)<input className="form-input" type="date" min="2000-01-01" max="2100-12-31" value={draft.from} onChange={e => setDraft(d => ({ ...d, from: e.target.value }))}/></label>
      <label className={a.field}>Sampai (WIB)<input className="form-input" type="date" min="2000-01-01" max="2100-12-31" value={draft.to} onChange={e => setDraft(d => ({ ...d, to: e.target.value }))}/></label>
      <Select label="Asal pesanan" value={draft.origin} options={origins} all="Semua asal" onChange={origin => setDraft(d => ({ ...d, origin }))}/>
      <Select label="Jenis transaksi" value={draft.kind} options={kinds} all="Semua jenis" onChange={kind => setDraft(d => ({ ...d, kind }))}/>
      <Select label="Status transaksi" value={draft.status} options={statuses} all="Semua status" onChange={status => setDraft(d => ({ ...d, status }))}/>
      <Select label="Akun Hetzner" value={draft.accountId} options={Object.fromEntries([...accounts.map(account => [account.id, `${account.label} (${account.currency})`]), ['legacy', 'Akun lama / belum terhubung']])} all="Semua akun" onChange={accountId => setDraft(d => ({ ...d, accountId }))}/>
      <div className={a.actions}><button className="btn btn-primary btn-sm" type="submit" disabled={loading}><Search size={14}/>Terapkan</button><button className="btn btn-secondary btn-sm" type="button" disabled={loading} onClick={() => { setDraft(blank); setFilters({ ...blank, page: 1 }); }}>Semua riwayat</button></div>
    </form>
    <p className={a.hint}>Ringkasan transaksi mengikuti seluruh hasil filter, termasuk halaman berikutnya. Arus wallet adalah pemotongan − refund − kompensasi, sebelum biaya supplier. Top-up wallet umum dan Hetzner Cloud tidak termasuk.</p>
    {loading && <p role="status" className={a.empty}>Memuat riwayat transaksi…</p>}
    {error && <div role="alert" className={a.notice}>{error}<button type="button" className="btn btn-secondary btn-sm" onClick={load}>Coba lagi</button></div>}
    {data && <>
      <div className={a.stats}>
        <Stat label="Dipotong dari buyer" value={rp(data.summary.receivedIdr)} tone="income" hint={data.summary.prepaymentIdr ? `Termasuk ${rp(data.summary.prepaymentIdr)} uang muka order gagal. Pengembaliannya dicatat pada baris refund.` : undefined}/>
        <Stat label="Refund ke buyer" value={rp(data.summary.refundedIdr)} tone="expense"/>
        <Stat label="Kompensasi / bonus ke buyer" value={rp(data.summary.creditedIdr)} tone="expense"/>
        <Stat label="Arus bersih wallet Hetzner Server" value={rp(data.summary.netIdr)} tone={data.summary.netIdr >= 0 ? 'positive' : 'negative'} hint="Pemotongan − refund − kompensasi; sebelum biaya supplier."/>
        <Stat label="Catatan transaksi" value={data.summary.total.toLocaleString('id-ID')} hint={`${data.summary.orders.toLocaleString('id-ID')} pesanan memiliki catatan.`}/>
        <Stat label="Tagihan gagal / tidak dipotong" value={data.summary.failed.toLocaleString('id-ID')} tone="pending" hint="Tidak dihitung sebagai dana masuk."/>
      </div>
      {!!data.summary.inferred && <div className={a.notice}>{data.summary.inferred} refund IP direkonstruksi dari status add-on. Tanggal refund memakai pembaruan terakhir catatan tersebut.</div>}
      <section className={a.panel} aria-busy={loading}><ResponsiveTable columns={columns} data={data.rows} rowKey={row => row.id} empty="Tidak ada transaksi Hetzner Server yang sesuai dengan filter."/><div className={s.pager}><span>{data.pagination.total ? `${(data.pagination.page - 1) * data.pagination.pageSize + 1}–${Math.min(data.pagination.page * data.pagination.pageSize, data.pagination.total)} dari ${data.pagination.total.toLocaleString('id-ID')} catatan` : '0 catatan'} · Halaman {data.pagination.page} / {data.pagination.totalPages}</span><div className={a.actions}><button type="button" className="btn btn-secondary btn-sm" disabled={loading || data.pagination.page <= 1} onClick={() => setFilters(f => ({ ...f, page: data.pagination.page - 1 }))}>Sebelumnya</button><button type="button" className="btn btn-secondary btn-sm" disabled={loading || data.pagination.page >= data.pagination.totalPages} onClick={() => setFilters(f => ({ ...f, page: data.pagination.page + 1 }))}>Berikutnya</button></div></div></section>
    </>}
  </div>;
}

function Select({ label, value, options, all, onChange }) {
  return <label className={a.field}>{label}<select aria-label={label} className="form-input" value={value} onChange={e => onChange(e.target.value)}><option value="">{all}</option>{Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>;
}

function Stat({ label, value, tone, status, hint }) {
  return <div className={`${a.stat} ${tone ? a[tone] : ''}`}><div className={a.label}>{label}</div><div className={a.value}>{value}</div>{status && <span className={`${a.badge} ${tone === 'pending' ? a.warning : a.success}`}>{status}</span>}{hint && <p className={a.hint}>{hint}</p>}</div>;
}
