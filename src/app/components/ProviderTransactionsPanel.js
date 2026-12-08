'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, RefreshCw, Search } from 'lucide-react';
import { api } from '../lib/api';
import ResponsiveTable from './ResponsiveTable';
import HostHatchTransactionMargin from './HostHatchTransactionMargin';
import { useToast } from './Toast';
import a from './hetznerAccounting.module.css';
import s from './hetznerTransactions.module.css';

const labels = {
  RENTAL: 'Sewa per jam', PREPAYMENT: 'Uang muka order gagal', PURCHASE: 'Pembayaran awal',
  RENEWAL: 'Perpanjangan sewa', WINDOWS: 'Instalasi Windows', PAYMENT: 'Pembayaran lainnya',
  REFUND: 'Refund', RECHARGE: 'Tagih ulang setelah refund', CREDIT: 'Kompensasi / bonus', PAYMENT_REFERENCE: 'Referensi pembayaran',
};
const providers = {
  'hetzner-cloud': { name: 'Hetzner Cloud', kinds: ['RENTAL', 'PREPAYMENT', 'WINDOWS', 'REFUND', 'RECHARGE', 'CREDIT', 'PAYMENT_REFERENCE'], hint: 'Pemakaian per jam, biaya Windows, refund, dan transaksi wallet terkait Cloud VPS.' },
  hosthatch: { name: 'HostHatch', kinds: ['PURCHASE', 'RENEWAL', 'WINDOWS', 'PAYMENT', 'REFUND', 'CREDIT'], hint: 'Pembayaran awal melalui gateway atau wallet, perpanjangan masa sewa, dan pengembalian dana VPS.' },
};
const statuses = { SUCCESS: 'Berhasil', FAILED: 'Gagal', PENDING: 'Menunggu' };
const sources = { USAGE: 'Pemakaian per jam', TRANSACTION: 'Transaksi pembayaran', ORDER: 'Catatan pesanan' };
const blank = { from: '', to: '', q: '', kind: '', status: '' };
const rp = value => 'Rp ' + Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const date = value => new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB';
const zeroUsage = row => row.kind === 'RENTAL' && row.status === 'SUCCESS' && row.amountIdr === 0;
const capReached = row => zeroUsage(row) && row.billingContext?.capReached === true;
const statusLabel = row => row.kind === 'PREPAYMENT' ? 'Refund dicatat terpisah' : capReached(row) ? 'Batas bulanan tercapai' : zeroUsage(row) ? 'Tanpa pemotongan' : statuses[row.status];
const directionLabel = row => row.status !== 'SUCCESS' ? 'Belum ada perpindahan dana' : capReached(row) ? 'Sewa bulan ini sudah mencapai harga bulanan; jam ini tidak ditagih' : zeroUsage(row) ? 'Tidak ada pemotongan pada catatan ini' : row.direction === 'IN' ? 'Dibayar buyer' : row.direction === 'OUT' ? 'Dikembalikan ke wallet buyer' : 'Referensi; tidak dijumlah ulang';
const cell = value => '"' + String(value ?? '').replace(/^[\s\u0000-\u001f]*[=+@-]/, "'$&").replaceAll('"', '""') + '"';

export default function ProviderTransactionsPanel({ provider }) {
  const info = providers[provider];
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
      const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''));
      const result = await api.get(`/api/admin/${provider}/transactions?${query}`);
      if (request === sequence.current) setData(result);
    } catch (e) {
      if (request === sequence.current) setError(e.message || 'Gagal memuat riwayat transaksi.');
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [filters, provider]);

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
    const records = [['Waktu WIB', 'Pesanan', 'Nomor server', 'IP', 'Plan', 'Lokasi', 'Buyer', 'Email', 'Jenis', 'Status', 'Arah dana', 'Nominal IDR', 'Metode pembayaran', 'Durasi bulan', 'Jam', 'Sumber', 'ID catatan', 'Rekonstruksi', 'Bulan pemakaian UTC', 'Total sewa bulan pemakaian IDR', 'Keterangan'],
      ...data.rows.map(row => [date(row.at), row.orderNumber, row.serverNo, row.ip, row.plan, row.location, row.buyerName, row.buyerEmail, labels[row.kind], statusLabel(row), directionLabel(row), row.amountIdr, row.method, row.months, row.hours, sources[row.source], row.recordId, row.inferred ? 'Ya' : 'Tidak', row.billingContext?.month, row.billingContext?.chargedIdr, row.detail])];
    const blob = new Blob(['\uFEFF' + records.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url;
    link.download = `${provider}-transaksi-halaman-${data.pagination.page}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const columns = [
    { key: 'kind', header: 'Transaksi', primary: true, render: row => <><strong>{labels[row.kind]}</strong><div className={a.hint}>{date(row.at)}</div><div className={a.hint}>{row.months != null ? `${row.months} bulan · ` : row.hours != null ? `${row.hours} jam · ` : ''}{row.method}</div></> },
    { key: 'buyer', header: 'Buyer & pesanan', render: row => <><Link className={s.link} href={`/admin/users/${row.buyerId}`}>{row.buyerName || row.buyerEmail}</Link><div className={a.hint}>{row.buyerEmail}</div><Link className={s.link} href={`/admin/orders/${row.orderId}`}>{row.orderNumber || row.orderId}</Link></> },
    { key: 'server', header: 'Server', render: row => <><strong>{row.serverNo ? `#${row.serverNo}` : 'Nomor belum tersedia'}</strong><div className={a.hint}>{row.ip || row.hostname || '—'}</div><div className={a.hint}>{row.plan} · {row.location}</div><div className={a.hint}>{row.serverStatus}</div></> },
    { key: 'status', header: 'Status transaksi', mobileHeader: true, render: row => <span className={`${a.badge} ${zeroUsage(row) ? '' : row.status === 'SUCCESS' && row.kind !== 'PREPAYMENT' ? a.success : a.warning}`}>{statusLabel(row)}</span> },
    { key: 'amount', header: 'Nominal catatan', align: 'right', render: row => <div className={s.money}><strong className={zeroUsage(row) || row.status !== 'SUCCESS' || row.direction === 'NONE' ? s.neutral : row.direction === 'OUT' ? s.outgoing : s.incoming}>{rp(row.amountIdr)}</strong><div className={a.hint}>{directionLabel(row)}</div>{row.billingContext && <div className={s.monthContext}><span>Total sewa bulan {row.billingContext.month} (UTC)</span><strong>{rp(row.billingContext.chargedIdr)}</strong></div>}</div> },
    { key: 'detail', header: 'Rincian', mobileFullWidth: true, render: row => <details className={s.detail}><summary>Rincian</summary><p>{row.detail}</p>{row.billingContext && <p>Total bulan UTC mencakup seluruh bulan pemakaian, meskipun filter memilih sebagian hari. Total ini adalah sewa yang ditagih ke buyer.</p>}{row.billingContext?.capReached && <p>Tagihan per jam berhenti setelah total sewa satu bulan (UTC) mencapai harga bulanan. Potongan berjalan lagi mulai tanggal 1 pukul 07.00 WIB (00.00 UTC).</p>}{row.inferred && <p className={s.outgoing}>Direkonstruksi dari bukti pembayaran pesanan.</p>}<div className={a.hint}>{sources[row.source]}</div><div className={a.code}>ID: {row.recordId}</div></details> },
  ];

  return <section className={a.root} aria-label={`Riwayat transaksi ${info.name}`}>
    <div className={a.header}>
      <div><h2>Riwayat transaksi {info.name}</h2><p className={a.hint}>{info.hint} Tanggal memakai WIB.</p></div>
      <div className={a.actions}>
        <button type="button" className="btn btn-secondary btn-sm" disabled={loading || !data?.rows.length} onClick={exportPage}><Download size={14}/>CSV halaman ini</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={load}><RefreshCw size={14}/>Muat ulang riwayat</button>
      </div>
    </div>
    <form className={`${a.filters} ${s.filters}`} onSubmit={apply}>
      <label className={`${a.field} ${s.search}`}>Cari buyer / pesanan / server<input className="form-input" type="search" value={draft.q} maxLength={100} placeholder="Nama, email, KPT, IP, plan, nomor server" onChange={e => setDraft(d => ({ ...d, q: e.target.value }))}/></label>
      <label className={a.field}>Dari (WIB)<input className="form-input" type="date" min="2000-01-01" max="2100-12-31" value={draft.from} onChange={e => setDraft(d => ({ ...d, from: e.target.value }))}/></label>
      <label className={a.field}>Sampai (WIB)<input className="form-input" type="date" min="2000-01-01" max="2100-12-31" value={draft.to} onChange={e => setDraft(d => ({ ...d, to: e.target.value }))}/></label>
      <label className={a.field}>Jenis transaksi<select aria-label="Jenis transaksi" className="form-select" value={draft.kind} onChange={e => setDraft(d => ({ ...d, kind: e.target.value }))}><option value="">Semua jenis</option>{info.kinds.map(kind => <option key={kind} value={kind}>{labels[kind]}</option>)}</select></label>
      <label className={a.field}>Status transaksi<select aria-label="Status transaksi" className="form-select" value={draft.status} onChange={e => setDraft(d => ({ ...d, status: e.target.value }))}><option value="">Semua status</option>{Object.entries(statuses).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
      <div className={a.actions}><button className="btn btn-primary btn-sm" type="submit" disabled={loading}><Search size={14}/>Terapkan</button><button className="btn btn-secondary btn-sm" type="button" disabled={loading} onClick={() => { setDraft(blank); setFilters({ ...blank, page: 1 }); }}>Semua riwayat</button></div>
    </form>
    <p className={a.hint}>Ringkasan mencakup seluruh hasil filter. Arus bersih adalah pembayaran dikurangi refund dan kompensasi, sebelum biaya supplier dan biaya lainnya. Top-up wallet umum tidak termasuk.</p>
    {loading && <p role="status" className={a.empty}>Memuat riwayat transaksi…</p>}
    {error && <div role="alert" className={a.notice}>{error} <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Coba lagi</button></div>}
    {data && <>
      <div className={a.stats}>
        <Stat label="Dibayar buyer" value={rp(data.summary.receivedIdr)} tone="income" hint={data.summary.prepaymentIdr ? `Termasuk ${rp(data.summary.prepaymentIdr)} uang muka order gagal; refund dicatat terpisah.` : undefined}/>
        <Stat label="Refund ke buyer" value={rp(data.summary.refundedIdr)} tone="expense"/>
        <Stat label="Kompensasi / bonus ke buyer" value={rp(data.summary.creditedIdr)} tone="expense"/>
        <Stat label={`Arus bersih transaksi ${info.name}`} value={rp(data.summary.netIdr)} tone={data.summary.netIdr >= 0 ? 'positive' : 'negative'} hint="Sebelum biaya supplier dan biaya lainnya."/>
        <Stat label="Catatan transaksi" value={data.summary.total.toLocaleString('id-ID')} hint={`${data.summary.orders.toLocaleString('id-ID')} pesanan memiliki catatan.`}/>
        <Stat label="Transaksi gagal" value={data.summary.failed.toLocaleString('id-ID')} tone="pending" hint="Tidak dihitung sebagai pembayaran."/>
      </div>
      {provider === 'hosthatch' && data.margin && <HostHatchTransactionMargin margin={data.margin} netIdr={data.summary.netIdr}/>}
      {!!data.summary.inferred && <div className={a.notice}>{data.summary.inferred} pembayaran awal direkonstruksi dari pesanan yang sudah dibayar. Lihat sumber dan ID pada rincian.</div>}
      <div className={a.panel} aria-busy={loading}>
        <ResponsiveTable columns={columns} data={data.rows} rowKey={row => row.id} empty={`Tidak ada transaksi ${info.name} yang sesuai dengan filter.`}/>
        <div className={s.pager}><span>{data.pagination.total ? `${(data.pagination.page - 1) * data.pagination.pageSize + 1}–${Math.min(data.pagination.page * data.pagination.pageSize, data.pagination.total)} dari ${data.pagination.total.toLocaleString('id-ID')} catatan` : '0 catatan'} · Halaman {data.pagination.page} / {data.pagination.totalPages}</span><div className={a.actions}><button type="button" className="btn btn-secondary btn-sm" disabled={loading || data.pagination.page <= 1} onClick={() => setFilters(f => ({ ...f, page: data.pagination.page - 1 }))}>Sebelumnya</button><button type="button" className="btn btn-secondary btn-sm" disabled={loading || data.pagination.page >= data.pagination.totalPages} onClick={() => setFilters(f => ({ ...f, page: data.pagination.page + 1 }))}>Berikutnya</button></div></div>
      </div>
    </>}
  </section>;
}

function Stat({ label, value, hint, tone = '' }) {
  return <div className={`${a.stat} ${a[tone] || ''}`}><div className={a.label}>{label}</div><div className={a.value}>{value}</div>{hint && <p className={a.hint}>{hint}</p>}</div>;
}
