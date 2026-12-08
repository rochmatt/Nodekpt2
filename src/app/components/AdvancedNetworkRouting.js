'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {useLocale} from 'next-intl';
import {Network, RefreshCcw} from 'lucide-react';
import {api} from '../lib/api';
import GatewaySetup from './GatewaySetup';

const words={
  id:{intro:'Gunakan gateway untuk akses Remote Desktop (RDP) dan SSH VM Linux milik seller. Alamat gateway menjadi alamat utama setelah mapping terkonfirmasi.',
    states:{MIGRATING:'Migrasi berlangsung',NOT_CONFIGURED:'Belum disiapkan',REQUESTED:'Persiapan diminta',UNSUPPORTED:'Router belum didukung',DISABLED:'Nonaktif',DISABLING:'Menunggu penghapusan jalur',SYNC_PENDING:'Sinkronisasi tertunda',ACTIVE:'Aktif',READY:'Menunggu mapping login'},
    migration:'Ganti gateway',start:'Mulai migrasi',rollback:'Pulihkan gateway lama',cancel:'Batalkan migrasi',confirm:'Saya memahami alamat RDP/SSH akan berubah dan sesi dapat terputus.',
    migrationStates:{REQUESTED:'Menunggu persiapan gateway baru',PREPARED:'Gateway baru siap',QUEUED:'Migrasi dalam antrean',COPYING:'Menyalin mapping ke gateway baru',DRAINING:'Menutup jalur gateway lama',ROLLING_BACK:'Memulihkan gateway lama',COMPLETED:'Migrasi selesai',ROLLED_BACK:'Gateway lama dipulihkan',CANCELLED:'Migrasi dibatalkan'},
    migrationHint:'Operator menyiapkan dan memverifikasi gateway baru. Setelah siap, Anda dapat memulai perpindahan.',
    migrationPending:'Proses akan dilanjutkan otomatis. Perubahan jaringan ditahan sampai kedua gateway terkonfirmasi.',
    migrationError:'Konfirmasi gateway tertunda. Sistem akan mencoba kembali; Anda juga dapat memilih pemulihan.',
    target:'Gateway tujuan',source:'Gateway sebelumnya',request:'Ajukan persiapan',enable:'Aktifkan routing',disable:'Nonaktifkan routing',refresh:'Perbarui status',loading:'Memuat status routing…',
    setup:'Operator perlu menyiapkan gateway dan tunnel khusus router ini. Pengajuan ini tidak membuat tagihan.',
    requested:'Permintaan tersimpan. Aktivasi tersedia setelah operator menyelesaikan persiapan gateway.',
    unsupported:'Saat ini tersedia untuk router MikroTik dengan mapping RDP/SSH TCP.',
    pending:'Penghapusan belum terkonfirmasi. Port tetap ditahan; sistem akan mencoba kembali.',
    sync:'Sebagian mapping belum terkonfirmasi. Alamat gateway hanya ditampilkan untuk mapping yang sudah siap.',
    detail:'Mapping aktif',scope:'RDP TCP · port tujuan 3389',scopeSsh:'RDP 3389 · SSH 22 (VM Linux seller & pembeli) · TCP',upgradeTitle:'Perbarui receiver untuk SSH VM Linux',upgradeHint:'Receiver gateway ini baru meneruskan RDP. Perbarui sekali agar SSH VM Linux (milik seller maupun VPS pembeli) juga lewat alamat gateway. Akses root hanya dipakai untuk pembaruan ini dan tidak disimpan; identitas SSH gateway yang sudah dipatok tetap diperiksa.',method:'Metode akses',password:'Password root',key:'Private key SSH',upgradeConfirm:'Saya memiliki akses root ke gateway ini dan menyetujui pembaruan receiver.',upgrade:'Perbarui receiver',upgraded:'Receiver diperbarui. SSH VM Linux seller dan VPS pembeli kini diteruskan lewat gateway.',upgradeErrors:{SSH_FAILED:'Koneksi SSH gagal. Periksa password/key root gateway.',SSH_PIN_UNAVAILABLE:'Identitas SSH gateway belum tersimpan. Hubungi operator.',RECEIVER_VERSION_UNKNOWN:'Receiver di gateway tidak dikenali. Tidak ada yang diubah; hubungi operator.',RECEIVER_IDENTITY_CHANGED:'Identitas gateway berubah. Tidak ada yang diubah; hubungi operator.',RECEIVER_TIMEOUT:'Gateway tidak menjawab tepat waktu. Coba lagi.',default:'Pembaruan receiver belum terkonfirmasi. Coba lagi.'},deferred:'Permintaan tersimpan. Sinkronisasi akan dicoba kembali.',retry:'Coba lagi'},
  en:{intro:'Use a gateway for Remote Desktop (RDP) and SSH to seller-owned Linux VMs. The gateway becomes the primary address after the mapping is confirmed.',
    states:{MIGRATING:'Migration in progress',NOT_CONFIGURED:'Not configured',REQUESTED:'Setup requested',UNSUPPORTED:'Unsupported router',DISABLED:'Disabled',DISABLING:'Withdrawal pending',SYNC_PENDING:'Sync pending',ACTIVE:'Active',READY:'Waiting for a login mapping'},
    migration:'Change gateway',start:'Start migration',rollback:'Restore previous gateway',cancel:'Cancel migration',confirm:'I understand the RDP/SSH address will change and sessions may disconnect.',
    migrationStates:{REQUESTED:'Waiting for a new gateway',PREPARED:'New gateway ready',QUEUED:'Migration queued',COPYING:'Copying mappings to the new gateway',DRAINING:'Closing the previous gateway path',ROLLING_BACK:'Restoring the previous gateway',COMPLETED:'Migration complete',ROLLED_BACK:'Previous gateway restored',CANCELLED:'Migration cancelled'},
    migrationHint:'An operator prepares and verifies the new gateway. Once ready, you can start the switch.',
    migrationPending:'The process resumes automatically. Network changes are held until both gateways are confirmed.',
    migrationError:'Gateway confirmation is pending. The system will retry; you can also choose recovery.',
    target:'Target gateway',source:'Previous gateway',request:'Request setup',enable:'Enable routing',disable:'Disable routing',refresh:'Refresh status',loading:'Loading routing status…',
    setup:'An operator must prepare a dedicated gateway and tunnel for this router. This request does not create a charge.',
    requested:'Request saved. Activation becomes available when the operator finishes gateway setup.',
    unsupported:'Currently available for MikroTik routers with TCP RDP/SSH mappings.',
    pending:'Withdrawal is not confirmed. Ports remain reserved while the system retries.',
    sync:'Some mappings are not confirmed yet. The gateway address is shown only for ready mappings.',
    detail:'Active mappings',scope:'RDP TCP · target port 3389',scopeSsh:'RDP 3389 · SSH 22 (seller & buyer Linux VMs) · TCP',upgradeTitle:'Update the receiver for Linux VM SSH',upgradeHint:'This gateway receiver only forwards RDP. Update it once so SSH to Linux VMs (seller-owned and buyer VPS) also uses the gateway address. Root access is used for this update only and is not stored; the pinned gateway SSH identity is still verified.',method:'Access method',password:'Root password',key:'SSH private key',upgradeConfirm:'I have root access to this gateway and approve updating the receiver.',upgrade:'Update receiver',upgraded:'Receiver updated. SSH to seller Linux VMs and buyer VPS is now forwarded through the gateway.',upgradeErrors:{SSH_FAILED:'SSH connection failed. Check the gateway root password/key.',SSH_PIN_UNAVAILABLE:'The gateway SSH identity is not stored. Contact the operator.',RECEIVER_VERSION_UNKNOWN:'The gateway receiver is not recognised. Nothing was changed; contact the operator.',RECEIVER_IDENTITY_CHANGED:'The gateway identity changed. Nothing was changed; contact the operator.',RECEIVER_TIMEOUT:'The gateway did not answer in time. Try again.',default:'The receiver update is unconfirmed. Try again.'},deferred:'Request saved. Synchronization will retry.',retry:'Retry'},
};
export default function AdvancedNetworkRouting({routerId}) {
  const locale=useLocale(),t=words[locale==='id'?'id':'en'];
  const [routing,setRouting]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const inFlight=useRef(false);
  const [confirmation,setConfirmation]=useState(null);
  const [method,setMethod]=useState('password'),[secret,setSecret]=useState(''),[approved,setApproved]=useState(false);
  const migration=routing?.migration;
  const confirmationKey=migration?`${migration.id}:${migration.state}:${migration.targetIp}`:null;
  const confirmed=confirmation!==null&&confirmation===confirmationKey;
  const migrationOpen=migration&&!['COMPLETED','ROLLED_BACK','CANCELLED'].includes(migration.state);
  const endpoint=`/api/seller/nat-routers/${routerId}/advanced-routing`;
  const load=useCallback(async()=>{
    setBusy(true);setError('');
    try{const data=await api.get(endpoint);setRouting(data.routing);}catch(e){setError(e.message);}finally{setBusy(false);inFlight.current=false;setConfirmation(null);}
  },[endpoint]);
  useEffect(()=>{
    let current=true;
    api.get(endpoint).then(data=>{if(current)setRouting(data.routing);}).catch(e=>{if(current)setError(e.message);});
    return ()=>{current=false;};
  },[endpoint]);
  async function change(action) {
    if(inFlight.current)return;
    inFlight.current=true;
    setBusy(true);setError('');setNotice('');
    try{const data=await api.post(endpoint,action.startsWith('migration-')&&action!=='migration-request'?{action,migrationId:migration.id}:{action});setRouting(data.routing);if(data.routing.deferred)setNotice(t.deferred);}
    catch(e){setError(e.message);}finally{setBusy(false);inFlight.current=false;setConfirmation(null);}
  }
  async function upgradeReceiver() {
    if(inFlight.current||!secret||!approved)return;
    inFlight.current=true;
    setBusy(true);setError('');setNotice('');
    try{const data=await api.post(`${endpoint}/receiver`,{confirmed:true,[method]:secret});setRouting(data.routing);setNotice(data.routing.deferred?t.deferred:t.upgraded);}
    catch(e){setError(t.upgradeErrors[e.message]||(/^[A-Z_]+$/.test(e.message||'')?t.upgradeErrors.default:e.message));}
    finally{setSecret('');setApproved(false);setBusy(false);inFlight.current=false;}
  }
  return <section aria-label="Advanced Network Routing" style={{marginTop:16,paddingTop:16,borderTop:'1px solid var(--border-color, #e2e8f0)'}}>
    <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
      <Network size={16}/><strong>Advanced Network Routing</strong>
      {routing&&<span role="status" style={{fontSize:12,color:'var(--text-muted)'}}>{t.states[routing.state]}</span>}
    </div>
    <p style={{fontSize:13,color:'var(--text-muted)',margin:'8px 0'}}>{t.intro}</p>
    {!routing&&!error&&<p role="status">{t.loading}</p>}
    {routing&&<>
      <p style={{fontSize:12,margin:'8px 0'}}>{routing.gatewayIp&&<>Gateway: <code>{routing.gatewayIp}</code> · </>}{routing.targetPorts?.includes(22)?t.scopeSsh:t.scope}
        {routing.configured&&<> · {t.detail}: {routing.activeMappings}</>}</p>
      {['NOT_CONFIGURED','REQUESTED','UNSUPPORTED','DISABLING','SYNC_PENDING'].includes(routing.state)&&
        <p style={{fontSize:13}}>{t[{NOT_CONFIGURED:'setup',REQUESTED:'requested',UNSUPPORTED:'unsupported',DISABLING:'pending',SYNC_PENDING:'sync'}[routing.state]]}</p>}
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        {routing.supported&&!routing.configured&&<button className="btn btn-sm" disabled={busy||routing.setupRequested} onClick={()=>change('request')}>{t.request}</button>}
        {routing.supported&&routing.configured&&<button className="btn btn-sm" disabled={busy||routing.state==='DISABLING'||!!migrationOpen} onClick={()=>change(routing.enabled?'disable':'enable')}>{routing.enabled?t.disable:t.enable}</button>}
        {routing.supported&&routing.configured&&routing.enabled&&!migrationOpen&&<button className="btn btn-sm" disabled={busy} onClick={()=>change('migration-request')}>{t.migration}</button>}
        <button className="btn btn-sm" disabled={busy} onClick={load}><RefreshCcw size={13}/>{t.refresh}</button>
      </div>
      {routing.receiverUpgradable&&!migrationOpen&&<div style={{marginTop:12,padding:12,border:'1px solid var(--border-color, #e2e8f0)',borderRadius:7,display:'grid',gap:8,maxWidth:520}}>
        <strong style={{fontSize:13}}>{t.upgradeTitle}</strong>
        <p style={{fontSize:13,margin:0,color:'var(--text-muted)'}}>{t.upgradeHint}</p>
        <label style={{display:'grid',gap:4,fontSize:13}}>{t.method}<select className="form-input" value={method} disabled={busy} onChange={e=>{setMethod(e.target.value);setSecret('');}}><option value="password">{t.password}</option><option value="privateKey">{t.key}</option></select></label>
        <label style={{display:'grid',gap:4,fontSize:13}}>{method==='password'?t.password:t.key}{method==='password'?<input className="form-input" type="password" autoComplete="new-password" value={secret} disabled={busy} onChange={e=>setSecret(e.target.value)}/>:<textarea className="form-input" rows={4} autoComplete="off" value={secret} disabled={busy} onChange={e=>setSecret(e.target.value)}/>}</label>
        <label style={{display:'flex',gap:8,fontSize:13}}><input type="checkbox" checked={approved} disabled={busy} onChange={e=>setApproved(e.target.checked)}/>{t.upgradeConfirm}</label>
        <div><button className="btn btn-sm" disabled={busy||!secret||!approved} onClick={upgradeReceiver}>{t.upgrade}</button></div>
      </div>}
    </>}
    {migration&&<div style={{marginTop:12,padding:12,border:'1px solid var(--border-color, #e2e8f0)',borderRadius:8}}>
      <p role="status" style={{margin:'0 0 8px'}}><strong>{t.migrationStates[migration.state]}</strong></p>
      <p style={{fontSize:13,overflowWrap:'anywhere'}}>{t.source}: <code>{migration.sourceIp}</code>{migration.targetIp&&<> · {t.target}: <code>{migration.targetIp}</code></>}</p>
      {migration.state==='REQUESTED'&&<p style={{fontSize:13}}>{t.migrationHint}</p>}
      {migration.pending&&<p style={{fontSize:13}}>{t.migrationPending}</p>}
      {migration.lastError&&<p role="status" style={{fontSize:13}}>{t.migrationError}</p>}
      {['PREPARED','COPYING','DRAINING'].includes(migration.state)&&<label style={{display:'flex',gap:8,fontSize:13,marginBottom:10}}>
        <input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmation(e.target.checked?confirmationKey:null)}/>{t.confirm}
      </label>}
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        {migration.state==='PREPARED'&&<button className="btn btn-sm" disabled={busy||!confirmed} onClick={()=>change('migration-start')}>{t.start}</button>}
        {['COPYING','DRAINING'].includes(migration.state)&&<button className="btn btn-sm" disabled={busy||!confirmed} onClick={()=>change('migration-rollback')}>{t.rollback}</button>}
        {['REQUESTED','PREPARED','QUEUED'].includes(migration.state)&&<button className="btn btn-sm" disabled={busy} onClick={()=>change('migration-cancel')}>{t.cancel}</button>}
      </div>
    </div>}
    {routing?.supported&&<GatewaySetup routerId={routerId} canSetup={!routing.configured||migration?.state==='REQUESTED'} onReady={load}/>}
    {error&&<div role="alert" style={{marginTop:10,color:'var(--danger, #b91c1c)'}}>{error} <button className="btn btn-sm" disabled={busy} onClick={load}>{t.retry}</button></div>}
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
