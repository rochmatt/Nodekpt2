'use client';
import { previewFetch } from '@/preview/api.mjs';

import {useCallback,useEffect,useRef,useState} from 'react';
import {api} from '../lib/api';
import {profitStatuses,rupiah,when} from '../lib/hetznerProfitLabels';
import HetznerServerProfitDetail from './HetznerServerProfitDetail';
import s from './hetznerAccounting.module.css';
const initial=()=>{const now=new Date();return {from:new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1)).toISOString().slice(0,10),to:now.toISOString().slice(0,10),accountId:'',server:'',customerId:'',profitStatus:''};};
export default function HetznerServerProfitPanel({accounts=[]}) {
  const [draft,setDraft]=useState(initial),[filters,setFilters]=useState(initial),[data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[exporting,setExporting]=useState(false);
  const [selectedKey,setSelectedKey]=useState(null);
  const sequence=useRef(0);
  const params=useCallback(()=>new URLSearchParams(Object.entries(filters).filter(([,v])=>v)),[filters]);
  const load=useCallback(async()=>{const n=++sequence.current;setLoading(true);setError('');setData(null);try{const result=await api.get(`/api/admin/hetzner/invoices/server-profit?${params()}`);if(n===sequence.current)setData(result);}catch(e){if(n===sequence.current)setError(e.message||'Gagal memuat hasil server.');}finally{if(n===sequence.current)setLoading(false);}},[params]);
  const invalidate=useCallback(()=>{sequence.current++;},[]);
  useEffect(()=>{const timer=setTimeout(load,0);return ()=>{clearTimeout(timer);invalidate();};},[load,invalidate]);
  const set=(key,value)=>setDraft(d=>({...d,[key]:value}));
  function apply(event){event.preventDefault();if(draft.from>draft.to){setError('Tanggal mulai harus sebelum tanggal akhir.');return;}setFilters({...draft});}
  async function download(format){setExporting(true);setError('');try{const q=params();q.set('format',format);const response=await previewFetch(`${''}/api/admin/hetzner/invoices/server-profit?${q}`,{credentials:'include'});if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(body.error||'Ekspor gagal; periksa sesi dan izin.');}const url=URL.createObjectURL(await response.blob());const link=document.createElement('a');link.href=url;link.download=`hetzner-server-profit.${format}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setError(e.message);}finally{setExporting(false);}}
  return <section className={s.panel} aria-label="Profit dan loss per server"><div className={s.content}>
    <div className={s.header}><div><h2>Untung/rugi per server</h2><p className={s.hint}>Satu resource supplier dihitung sekali, termasuk seluruh riwayat pemilik. Urutan dari hasil terendah. Cakupan ini khusus Hetzner Robot/dedicated; Cloud ada di rekonsiliasi bulanan.</p></div><button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={load}>Muat ulang hasil server</button></div>
    <form className={s.filters} onSubmit={apply}>
      <label className={s.field}>Dari (WIB)<input className="form-input" type="date" required min="2000-01-01" max="2100-12-31" value={draft.from} onChange={e=>set('from',e.target.value)}/></label>
      <label className={s.field}>Sampai, termasuk (WIB)<input className="form-input" type="date" required min="2000-01-01" max="2100-12-31" value={draft.to} onChange={e=>set('to',e.target.value)}/></label>
      <label className={s.field}>Akun Hetzner<select className="form-input" value={draft.accountId} onChange={e=>set('accountId',e.target.value)}><option value="">Semua akun</option>{accounts.map(a=><option value={a.id} key={a.id}>{a.label} ({a.currency})</option>)}<option value="legacy">Akun lama</option></select></label>
      <label className={s.field}>Server ID / nomor / IP<input className="form-input" maxLength={100} value={draft.server} onChange={e=>set('server',e.target.value)}/></label>
      <label className={s.field}>Customer ID<input className="form-input" maxLength={100} value={draft.customerId} onChange={e=>set('customerId',e.target.value)}/></label>
      <label className={s.field}>Status hasil<select className="form-input" value={draft.profitStatus} onChange={e=>set('profitStatus',e.target.value)}><option value="">Semua status</option>{Object.entries(profitStatuses).filter(([k])=>!k.endsWith('BREAK_EVEN')).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>Terapkan filter server</button>
    </form>
    <p className={s.notice}>Hasil sementara hanya mengurangi biaya yang diketahui. Biaya yang belum tersedia tetap belum diketahui; hasil final hanya muncul jika seluruh bukti material lengkap. Filter customer memilih resource yang pernah dimilikinya; seluruh pemilik resource tetap dihitung.</p>
    {loading&&<p role="status">Memuat hasil unik per server…</p>}{error&&<p role="alert" className={s.notice}>{error}</p>}
    {data&&<>
      <div className={s.stats}>
        <Stat label="Server untung / rugi terverifikasi" value={`${data.summary.counts.VERIFIED_PROFIT} / ${data.summary.counts.VERIFIED_LOSS}`}/>
        <Stat label="Hasil terverifikasi seluruh filter" value={rupiah(data.summary.verifiedNetIdr)}/>
        <Stat label="Hasil sementara" value={rupiah(data.summary.provisionalNetIdr)}/>
        <Stat label="Pendapatan sewa belum tercakup" value={rupiah(data.summary.uncoveredRevenueIdr)}/>
        <Stat label="Biaya invoice yang masih hilang" value={rupiah(data.summary.missingInvoiceCostIdr)}/>
        <Stat label="Fee supplier diketahui" value={rupiah(data.summary.knownFeeIdr)}/>
        <Stat label="Biaya diketahui setelah permintaan cancel" value={rupiah(data.summary.postCancellationCostIdr)}/>
        <Stat label="Biaya diketahui tanpa customer dalam histori" value={rupiah(data.summary.idleCostIdr)}/>
        <Stat label="Baris invoice belum cocok" value={data.summary.unmatchedInvoiceLines}/>
      </div>
      <p className={s.hint}>{data.summary.servers} server unik. Snapshot {when(data.snapshotAt)}. Tanggal akhir filter termasuk satu hari penuh WIB. Baris akun bersama terpisah dari jumlah server.</p>
      <div className={s.actions}><button type="button" className="btn btn-secondary btn-sm" disabled={exporting||loading} onClick={()=>download('csv')}>Ekspor CSV seluruh hasil filter</button><button type="button" className="btn btn-secondary btn-sm" disabled={exporting||loading} onClick={()=>download('xlsx')}>Ekspor XLSX seluruh hasil filter</button></div>
      <div className={s.scroll}><table className={s.table}><thead><tr><th>Server / akun</th><th>Pendapatan neto</th><th>Biaya supplier diketahui</th><th>Hasil sementara</th><th>Hasil final</th><th>Margin sementara</th><th>Status dan bukti</th></tr></thead><tbody>{data.rows.map(r=><tr key={r.key}><td><strong>{r.serverNo?`#${r.serverNo}`:'Biaya akun / penyesuaian'}</strong><p>{r.accountLabel||r.accountId||'Akun lama'} · {r.currency}</p>{r.owners.map(o=><div key={o.serverId}>{o.ip || '—'} · {o.orderNumber || o.serverId}</div>)}</td><td>{rupiah(r.netRevenueIdr)}</td><td>{rupiah(r.knownSupplierCostIdr)}</td><td>{rupiah(r.provisionalNetIdr)}</td><td>{rupiah(r.verifiedNetIdr)}</td><td>{r.marginPct==null?'N/A':`${r.marginPct}%`}</td><td>{r.classifications.map(k=><p key={k} className={`${s.badge} ${r.complete?s.success:s.warning}`}>{profitStatuses[k]||k}</p>)}<button type="button" className="btn btn-secondary btn-sm" onClick={()=>setSelectedKey(r.key)}>Rincian bukti dan timeline #{r.serverNo || 'akun'}</button></td></tr>)}</tbody></table></div>
      {data.rows.some(r=>r.key===selectedKey)&&<section className={s.panel} aria-label="Detail server terpilih"><div className={s.content}><button type="button" className="btn btn-secondary btn-sm" onClick={()=>setSelectedKey(null)}>Tutup detail server</button><HetznerServerProfitDetail row={data.rows.find(r=>r.key===selectedKey)} expanded/></div></section>}
      {!data.rows.length&&<p className={s.empty}>Tidak ada server yang sesuai filter.</p>}
      <details><summary>Rekonsiliasi seluruh invoice pada akun dan periode terpilih</summary><p>Kontrol menggunakan seluruh nilai invoice original, termasuk periode di luar filter. Filter server/customer/status tidak mengecilkan kontrol invoice. Rincian di bawah hanya interval terpilih.</p>{data.allocation.map(i=><article id={`pnl-invoice-${encodeURIComponent(i.invoiceId)}`} key={i.invoiceId} className={s.content}><h3>{i.invoiceNumber||i.invoiceId} · {i.currency}</h3><p>Terbit: {when(i.invoiceDate)}. Layanan: {when(i.serviceFrom)} → {when(i.serviceUntil)}.</p><p>Total {i.totalNative} = teralokasi {i.allocatedNative} + belum teralokasi {i.unallocatedNative}. Selisih {i.differenceNative}; penyesuaian pembulatan {i.roundingNative}.</p><p>Konversi {rupiah(i.totalIdr)}; kurs {i.fxRate||'belum diketahui'} ({i.fxBasis}). Pembayaran {i.paymentVerified?'terverifikasi':'belum terverifikasi'}. Presisi {i.precisionValid?'sesuai sumber':'perlu ditinjau'}.</p><ul>{i.lines.map((l,n)=><li key={n}>{l.description} · {l.currency} {l.native ?? 'periode belum diketahui'} · {rupiah(l.idr)} · {when(l.start)} → {when(l.end)} · {l.ownerId||'belum dialokasikan'}</li>)}</ul></article>)}</details>
    </>}
  </div></section>;
}
function Stat({label,value}){return <div className={s.stat}><div className={s.label}>{label}</div><div className={s.value}>{value}</div></div>;}
