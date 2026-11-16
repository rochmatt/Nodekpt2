'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, RefreshCw, Search, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from './AuthProvider';
import ResponsiveTable from './ResponsiveTable';
import s from './clientBalances.module.css';

const blank = { search: '', role: 'all', balance: 'all', status: 'all', sort: 'total' };
const valueOf = (row, key) => row.exact?.[key] ?? row[key];
const rp = value => {
  if (value == null || !/^-?\d+(\.\d{1,2})?$/.test(String(value))) return 'Belum terverifikasi';
  const [integer, cents = ''] = String(value).split('.');
  const fraction = cents.replace(/0+$/, '');
  return 'Rp ' + integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fraction ? ',' + fraction : '');
};
const date = value => value ? new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB' : 'Belum tercatat';
const csvCell = value => '"' + String(value ?? '').replace(/^[\s\u0000-\u001f]*[=+@-]/, "'$&").replaceAll('"', '""') + '"';

export default function ClientBalancesPanel() {
  const { hasPermission } = useAuth();
  if (!hasPermission('finance.read') || !hasPermission('users.read')) return null;
  return <BalancesReport/>;
}

function BalancesReport() {
  const [draft, setDraft] = useState(blank);
  const [filters, setFilters] = useState({ ...blank, page: 1 });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError('');
    setData(null);
    try {
      const result = await api.get(`/api/admin/client-balances?${new URLSearchParams(filters)}`);
      if (sequence.current === request) setData(result);
    } catch (e) {
      if (sequence.current === request) setError(e.message || 'Gagal memuat saldo client.');
    } finally {
      if (sequence.current === request) setLoading(false);
    }
  }, [filters]);
  const invalidate = useCallback(() => { sequence.current++; }, []);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => { clearTimeout(timer); invalidate(); };
  }, [load, invalidate]);

  function apply(event) {
    event.preventDefault();
    setFilters({ ...draft, search: draft.search.trim(), page: 1 });
  }

  function exportPage() {
    if (!data?.items.length) return;
    const records = [
      ['Waktu snapshot WIB', 'ID client', 'Nama', 'Email', 'Role', 'Toko', 'Status akun', 'Hold seller', 'Wallet IDR', 'Penghasilan seller IDR', 'Menunggu pelepasan IDR', 'Reservasi payout IDR (termasuk saldo seller)', 'Seller bebas reservasi dan hold IDR', 'Payout seller diproses IDR', 'Penarikan wallet bruto IDR', 'Biaya penarikan wallet IDR', 'Penarikan wallet neto IDR', 'Checkout ditahan IDR', 'Blok ditahan IDR', 'Addon ditahan IDR', 'Pending belum terpetakan', 'Debit order belum terpetakan', 'Subtotal kewajiban diketahui IDR', 'Saldo minus IDR', 'Kelengkapan'],
      ...data.items.map(row => [date(data.snapshotAt), row.id, row.name, row.email, row.role, row.storeName, row.isBanned ? 'Diblokir' : 'Aktif', row.heldAt ? 'Ya' : 'Tidak', valueOf(row, 'walletIdr'), valueOf(row, 'sellerBalanceIdr'), valueOf(row, 'sellerPendingIdr'), valueOf(row, 'sellerReservedIdr'), valueOf(row, 'sellerAvailableIdr'), valueOf(row, 'sellerProcessingIdr'), valueOf(row, 'walletWithdrawalGrossIdr'), valueOf(row, 'walletWithdrawalFeeIdr'), valueOf(row, 'walletWithdrawalNetIdr'), valueOf(row, 'checkoutHeldIdr'), valueOf(row, 'blockHeldIdr'), valueOf(row, 'addonHeldIdr'), row.unknownPendingCount, row.unclassifiedOrderDebitCount, valueOf(row, 'totalFundsIdr'), valueOf(row, 'negativeIdr'), 'Belum lengkap — subtotal saat snapshot']),
    ];
    const blob = new Blob(['\uFEFF' + records.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url;
    link.download = `saldo-client-halaman-${data.pagination.page}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const columns = [
    { key: 'client', header: 'Client', primary: true, headerStyle: { minWidth: 160 }, cellStyle: { minWidth: 160 }, render: row => <><Link className={s.link} href={`/admin/users/${row.id}`}>{row.name || row.email}</Link><div className={s.hint}>{row.email}</div>{row.storeName && <div className={s.hint}>Toko: {row.storeName}</div>}<div className={s.badges}><span className={s.badge}>{row.role === 'SELLER' ? 'Seller' : 'Buyer'}</span>{row.isBanned && <span className={`${s.badge} ${s.warning}`}>Akun diblokir</span>}{row.heldAt && <span className={`${s.badge} ${s.warning}`}>Seller di-hold</span>}</div></> },
    { key: 'wallet', header: 'Wallet belanja', align: 'right', render: row => <span className={`${s.amount} ${valueOf(row, 'walletIdr') < 0 ? s.negative : ''}`}>{rp(valueOf(row, 'walletIdr'))}</span> },
    { key: 'seller', header: 'Penghasilan seller', align: 'right', render: row => row.sellerId ? <><span className={`${s.amount} ${valueOf(row, 'sellerBalanceIdr') < 0 ? s.negative : ''}`}>{rp(valueOf(row, 'sellerBalanceIdr'))}</span><div className={s.hint}>Bebas reservasi &amp; hold: {rp(valueOf(row, 'sellerAvailableIdr'))}</div>{row.sellerReservedCount > 0 && <div className={s.hint}>Reservasi: {rp(valueOf(row, 'sellerReservedIdr'))} ({row.sellerReservedCount} permintaan)</div>}</> : '—' },
    { key: 'pending', header: 'Menunggu pelepasan', align: 'right', render: row => row.sellerId ? <span className={`${s.amount} ${valueOf(row, 'sellerPendingIdr') < 0 ? s.negative : ''}`}>{rp(valueOf(row, 'sellerPendingIdr'))}</span> : '—' },
    { key: 'withdrawals', header: 'Pencairan sudah didebit', align: 'right', render: row => <><span className={s.amount}>{rp(valueOf(row, 'withdrawalIdr'))}</span>{row.sellerProcessingCount > 0 && <div className={s.hint}>Seller diproses: {rp(valueOf(row, 'sellerProcessingIdr'))}</div>}{row.walletWithdrawalCount > 0 && <div className={s.hint}>Wallet neto: {rp(valueOf(row, 'walletWithdrawalNetIdr'))}</div>}</> },
    { key: 'total', header: 'Subtotal diketahui', align: 'right', mobileHeader: true, render: row => <><strong className={s.amount}>{rp(valueOf(row, 'totalFundsIdr'))}</strong>{valueOf(row, 'negativeIdr') < 0 && <div className={s.negative}>Saldo minus terpisah: {rp(valueOf(row, 'negativeIdr'))}</div>}</> },
    { key: 'detail', header: 'Detail', mobileFullWidth: true, render: row => <details className={s.detail}><summary>Rincian saldo</summary><p>Subtotal diketahui = saldo wallet positif + penghasilan seller positif + dana menunggu pelepasan positif + payout seller diproses + penarikan wallet bruto + checkout, blok, dan addon yang sudah didebit dan masih ditahan.</p><p>Reservasi payout masih termasuk penghasilan seller. Saldo minus tetap tercatat terpisah. Biaya withdrawal yang masih refundable termasuk bruto.</p><p>Checkout ditahan: {rp(valueOf(row, 'checkoutHeldIdr'))}. Blok ditahan: {rp(valueOf(row, 'blockHeldIdr'))}. Addon ditahan: {rp(valueOf(row, 'addonHeldIdr'))}.</p><p>Pending belum terpetakan: {row.unknownPendingCount ?? 'belum diketahui'}. Debit order belum terpetakan: {row.unclassifiedOrderDebitCount ?? 'belum diketahui'}.</p>{row.walletWithdrawalCount > 0 && <p>Penarikan wallet: bruto {rp(valueOf(row, 'walletWithdrawalGrossIdr'))}, biaya {rp(valueOf(row, 'walletWithdrawalFeeIdr'))}, neto {rp(valueOf(row, 'walletWithdrawalNetIdr'))} ({row.walletWithdrawalCount} permintaan).</p>}{row.heldAt && <p>Hold seller sejak {date(row.heldAt)}. Saldo seller tetap dicatat; pencairan yang tersedia menjadi nol.</p>}<p>Login terakhir: {date(row.lastLoginAt)}</p><Link className={s.link} href={`/admin/users/${row.id}`}>Buka detail client</Link></details> },
  ];
  const summary = data?.summary;

  return <section id="client-balances" className={s.root} aria-label="Saldo client buyer dan seller">
    <div className={s.header}>
      <div><h2><Wallet size={21}/>Saldo Client</h2><p className={s.hint}>Posisi dana buyer dan seller saat ini. Akun admin tidak termasuk.</p></div>
      <div className={s.actions}><button className="btn btn-secondary btn-sm" type="button" disabled={loading || !data?.items.length} onClick={exportPage}><Download size={14}/>CSV halaman ini</button><button className="btn btn-secondary btn-sm" type="button" disabled={loading} onClick={load}><RefreshCw size={14}/>Muat ulang saldo</button></div>
    </div>
    <form className={s.filters} onSubmit={apply}>
      <label className={s.search}>Cari client<input className="form-input" type="search" value={draft.search} maxLength={100} placeholder="Nama, email, toko, atau ID client" onChange={e => setDraft(d => ({ ...d, search: e.target.value }))}/></label>
      <Filter label="Role client" value={draft.role} options={{ all: 'Buyer & seller', BUYER: 'Buyer', SELLER: 'Seller' }} onChange={role => setDraft(d => ({ ...d, role }))}/>
      <Filter label="Kondisi saldo" value={draft.balance} options={{ all: 'Semua saldo', positive: 'Memiliki dana positif', zero: 'Saldo nol', negative: 'Memiliki saldo minus', held: 'Seller di-hold', withdrawal: 'Ada permintaan pencairan' }} onChange={balance => setDraft(d => ({ ...d, balance }))}/>
      <Filter label="Status akun" value={draft.status} options={{ all: 'Semua akun', active: 'Aktif', banned: 'Diblokir' }} onChange={status => setDraft(d => ({ ...d, status }))}/>
      <Filter label="Urutkan saldo" value={draft.sort} options={{ total: 'Total dana terbesar', wallet: 'Wallet terbesar', seller: 'Penghasilan seller terbesar', pending: 'Dana menunggu terbesar', negative: 'Saldo minus terbesar', name: 'Nama A–Z' }} onChange={sort => setDraft(d => ({ ...d, sort }))}/>
      <div className={s.actions}><button type="submit" className="btn btn-primary btn-sm" disabled={loading}><Search size={14}/>Terapkan filter saldo</button><button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={() => { setDraft(blank); setFilters({ ...blank, page: 1 }); }}>Semua client</button></div>
    </form>
    {loading && <p className={s.empty} role="status">Memuat saldo client…</p>}
    {error && <div role="alert" className={s.notice}>{error} <button className="btn btn-secondary btn-sm" type="button" onClick={load}>Coba lagi saldo</button></div>}
    {summary && <>
      <div className={s.cards}>
        <Metric label="Subtotal kewajiban diketahui" value={valueOf(summary, 'totalFundsIdr')} accent hint="Saldo positif, hold yang sudah didebit, dan pencairan bruto belum selesai. Belum mencakup seluruh kewajiban."/>
        <Metric label="Wallet belanja" value={valueOf(summary, 'walletPositiveIdr')} hint={`Buyer ${rp(valueOf(summary, 'buyerWalletPositiveIdr'))} · seller ${rp(valueOf(summary, 'sellerWalletPositiveIdr'))}. Menjumlahkan wallet positif.`}/>
        <Metric label="Penghasilan seller" value={valueOf(summary, 'sellerBalancePositiveIdr')} hint={`Bebas reservasi dan hold: ${rp(valueOf(summary, 'sellerAvailableIdr'))}. Saldo penghasilan positif setelah pelepasan.`}/>
        <Metric label="Dana seller menunggu pelepasan" value={valueOf(summary, 'sellerPendingPositiveIdr')} hint="Penghasilan positif yang masih dalam masa tunggu."/>
        <Metric label="Pencairan sudah didebit" value={valueOf(summary, 'withdrawalIdr')} hint={`Seller diproses ${rp(valueOf(summary, 'sellerProcessingIdr'))} · wallet neto ${rp(valueOf(summary, 'walletWithdrawalNetIdr'))}. Biaya refundable ${rp(valueOf(summary, 'walletWithdrawalFeeIdr'))} juga dilindungi dalam subtotal.`}/>
        <Metric label="Checkout ditahan" value={valueOf(summary, 'checkoutHeldIdr')} hint={`Blok ditahan ${rp(valueOf(summary, 'blockHeldIdr'))} · addon ditahan ${rp(valueOf(summary, 'addonHeldIdr'))}. Ketiganya sudah termasuk subtotal.`}/>
        <Metric label="Saldo minus tercatat" value={valueOf(summary, 'negativeIdr')} negative={valueOf(summary, 'negativeIdr') < 0} hint={`${summary.negativeClients.toLocaleString('id-ID')} client memiliki saldo minus. Tidak mengurangi dana positif client lain.`}/>
      </div>
      <div className={s.context}>
        <span><strong>{summary.totalClients.toLocaleString('id-ID')}</strong> client · {summary.buyers.toLocaleString('id-ID')} buyer · {summary.sellers.toLocaleString('id-ID')} seller</span>
        <span>{summary.fundedClients.toLocaleString('id-ID')} memiliki dana positif · {summary.bannedClients.toLocaleString('id-ID')} akun diblokir</span>
        <span>Reservasi payout: <strong>{rp(valueOf(summary, 'sellerReservedIdr'))}</strong> (sudah termasuk penghasilan seller)</span>
        <span>Seller di-hold: <strong>{summary.heldClients.toLocaleString('id-ID')}</strong> · dana seller dalam hold {rp(valueOf(summary, 'heldSellerFundsIdr'))} (sudah termasuk saldo di atas)</span>
        <span>{summary.openWithdrawalCount.toLocaleString('id-ID')} permintaan pencairan belum selesai · <Link className={s.link} href="/admin/finance">Buka Keuangan</Link></span>
      </div>
      <p className={s.notice}>Belum lengkap. Subtotal ini mengikuti filter buyer/seller dan posisi saat snapshot; bukan dana aman ditarik. Pending belum terpetakan: {summary.unknownPendingCount ?? 'belum diketahui'}; debit order belum terpetakan: {summary.unclassifiedOrderDebitCount ?? 'belum diketahui'}.</p>
      <p className={s.hint}>Snapshot {date(data.snapshotAt)}. Ringkasan mengikuti seluruh hasil filter, termasuk halaman berikutnya. Nominal mengikuti catatan saldo aplikasi saat snapshot diambil.</p>
      <div className={s.table}><ResponsiveTable columns={columns} data={data.items} rowKey={row => row.id} empty="Tidak ada client yang sesuai dengan filter saldo."/>
        <div className={s.pager}><span>{data.pagination.total ? `${(data.pagination.page - 1) * data.pagination.pageSize + 1}–${Math.min(data.pagination.page * data.pagination.pageSize, data.pagination.total)} dari ${data.pagination.total.toLocaleString('id-ID')} client` : '0 client'} · Halaman {data.pagination.page} / {data.pagination.totalPages}</span><div className={s.actions}><button type="button" className="btn btn-secondary btn-sm" disabled={loading || data.pagination.page <= 1} onClick={() => setFilters(f => ({ ...f, page: data.pagination.page - 1 }))}>Client sebelumnya</button><button type="button" className="btn btn-secondary btn-sm" disabled={loading || data.pagination.page >= data.pagination.totalPages} onClick={() => setFilters(f => ({ ...f, page: data.pagination.page + 1 }))}>Client berikutnya</button></div></div>
      </div>
    </>}
  </section>;
}

function Metric({ label, value, hint, accent = false, negative = false }) {
  return <div className={`${s.metric} ${accent ? s.accent : ''} ${negative ? s.warning : ''}`}><div className={s.label}>{label}</div><div className={`${s.value} ${negative ? s.negative : ''}`}>{rp(value)}</div><p className={s.hint}>{hint}</p></div>;
}
function Filter({ label, value, options, onChange }) {
  return <label>{label}<select className="form-select" aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>;
}
