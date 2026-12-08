'use client';
import {useEffect,useRef,useState} from 'react';
import {useLocale} from 'next-intl';
import {api} from '../lib/api';
const copy={id:{title:'Siapkan VPS tunnel',intro:'Pasang sistem gateway pada VPS Debian 12/13 melalui akses root SSH.',ip:'IP publik VPS',port:'Port SSH',password:'Password root',key:'Private key SSH',method:'Metode akses',check:'Periksa VPS',install:'Pasang sistem tunnel',retry:'Coba ulang pemasangan',cancel:'Batalkan pemeriksaan',abandon:'Gunakan VPS lain',abandonHint:'Target lama tetap dicadangkan karena pemasangan mungkin belum selesai.',refresh:'Perbarui pemasangan',confirm:'Saya memiliki akses ke VPS ini dan menyetujui pemasangan gateway serta tunnel pada router ini.',reenter:'Masukkan kembali akses SSH untuk memulai. Akses ini dihapus setelah pekerjaan selesai atau gagal.',fingerprint:'Identitas SSH VPS',failed:'Pemasangan belum selesai. Konfigurasi yang sudah dibuat dipertahankan untuk coba ulang.',ready:'Gateway siap. Anda dapat mengaktifkan routing atau memulai migrasi melalui kontrol di atas.',error:'Tidak dapat menyelesaikan permintaan. Periksa akses dan status VPS.',states:{CHECKED:'Pemeriksaan berhasil',QUEUED:'Menunggu pemasangan',RUNNING:'Pemasangan berlangsung',FAILED:'Pemasangan tertunda',READY:'Gateway siap',CANCELLED:'Pemeriksaan dibatalkan',ABANDONED:'Pemasangan ditinggalkan'},stages:{CONNECT:'Menghubungkan VPS',PACKAGES:'Memasang komponen',KEYS:'Menyiapkan akses gateway',ROUTER:'Menghubungkan MikroTik',RECEIVER:'Menyiapkan layanan tunnel',VERIFY:'Memverifikasi tunnel',REGISTER:'Mendaftarkan gateway'},errors:{OS_UNSUPPORTED:'Gunakan VPS Debian 12 atau 13.',TARGET_OCCUPIED:'VPS sudah memiliki konfigurasi jaringan atau gateway lain.',TARGET_RESERVED:'IP VPS sudah digunakan atau dicadangkan.',TARGET_INVALID:'Masukkan IP publik VPS yang berbeda dari router dan server panel.',SSH_FAILED:'Koneksi SSH gagal. Periksa port, akses root, dan identitas server.',SUBNET_UNSUPPORTED:'Router harus memiliki satu subnet privat /24.',ROUTER_POLICY_UNSUPPORTED:'Aturan forwarding router belum didukung oleh gateway.',TUNNEL_UNCONFIRMED:'Tunnel belum terhubung. Periksa firewall dan koneksi UDP kedua server.',INSTALL_INTERRUPTED:'Pekerjaan terhenti. Masukkan kembali akses SSH untuk melanjutkan.',CHECK_EXPIRED:'Pemeriksaan kedaluwarsa. Batalkan pemeriksaan lalu periksa ulang.',SETUP_EXISTS:'Selesaikan atau batalkan pemeriksaan VPS sebelumnya.'}},
 en:{title:'Set up tunnel VPS',intro:'Install the gateway on a Debian 12/13 VPS using root SSH access.',ip:'VPS public IP',port:'SSH port',password:'Root password',key:'SSH private key',method:'Access method',check:'Check VPS',install:'Install tunnel system',retry:'Retry installation',cancel:'Cancel check',abandon:'Use another VPS',abandonHint:'The old target stays reserved because setup may be incomplete.',refresh:'Refresh installation',confirm:'I control this VPS and approve installing the gateway and tunnel on this router.',reenter:'Enter SSH credentials again to start. Credentials are deleted when the job finishes or fails.',fingerprint:'VPS SSH identity',failed:'Installation is incomplete. Existing setup is retained for retry.',ready:'The gateway is ready. Enable routing or start migration using the controls above.',error:'Unable to complete this request. Check VPS access and status.',states:{CHECKED:'Check passed',QUEUED:'Installation queued',RUNNING:'Installing',FAILED:'Installation paused',READY:'Gateway ready',CANCELLED:'Check cancelled',ABANDONED:'Installation abandoned'},stages:{CONNECT:'Connecting to VPS',PACKAGES:'Installing components',KEYS:'Preparing gateway access',ROUTER:'Connecting MikroTik',RECEIVER:'Configuring tunnel service',VERIFY:'Verifying tunnel',REGISTER:'Registering gateway'},errors:{}}};
export default function GatewaySetup({routerId,canSetup,onReady}) {
 const t=copy[useLocale()==='id'?'id':'en'];
 const [available,setAvailable]=useState(false),[job,setJob]=useState(null),[ip,setIp]=useState(''),[port,setPort]=useState('22'),[method,setMethod]=useState('password'),[secret,setSecret]=useState(''),[confirmation,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const flight=useRef(false),finished=useRef(null),readyCallback=useRef(onReady);
 const [pollVersion,setPollVersion]=useState(0);
 useEffect(()=>{readyCallback.current=onReady;},[onReady]);
 const endpoint=`/api/seller/nat-routers/${routerId}/gateway-setup`;
 const confirmationKey=job?[job.id,job.state,job.gatewayIp,job.hostFingerprint].join(':'):'';
 const confirmed=!!confirmationKey&&confirmation===confirmationKey;
 const running=job&&['QUEUED','RUNNING'].includes(job.state),checked=job&&['CHECKED','FAILED'].includes(job.state);
 useEffect(()=>{
  let active=true,timer,failures=0;
  async function poll(){
   // Router cards remain mounted in background tabs. Idle cards must not
   // spend the API budget needed for deliberate actions such as password reveal.
   if(document.hidden){timer=setTimeout(poll,60000);return;}
   let delay=60000;
   try{
    const r=await api.get(endpoint);if(!active)return;
    failures=0;setAvailable(r.available===true);setJob(r.job||null);
    setError(previous=>previous==='LOAD_FAILED'?'':previous);
    if(['QUEUED','RUNNING'].includes(r.job?.state))delay=5000;
    if(r.job?.state==='READY'&&finished.current!==r.job.id){finished.current=r.job.id;readyCallback.current?.();}
   }catch{
    if(!active)return;
    setError('LOAD_FAILED');failures++;
    delay=Math.min(300000,60000*2**Math.min(failures-1,3));
   }
   // Schedule after completion so a slow request cannot overlap its successor.
   if(active)timer=setTimeout(poll,delay);
  }
  poll();return()=>{active=false;clearTimeout(timer);};
 },[endpoint,pollVersion]);
 async function action(name){if(flight.current)return;flight.current=true;setBusy(true);setError('');try{
  const body=name==='check'?{gatewayIp:ip.trim(),sshPort:Number(port),[method]:secret}:name==='start'?{confirmed,[method]:secret}:name==='abandon'?{confirmed:true}:{};
  const r=await api.post(name==='check'?endpoint+'/check':endpoint+'/'+job.id+'/'+name,body);setJob(r.job);setSecret('');setConfirmed(false);setPollVersion(value=>value+1);
 }catch(e){setError(e.message);setSecret('');setConfirmed(false);}finally{flight.current=false;setBusy(false);}}
 if(!available||(!canSetup&&!running&&!checked))return null;
 const showForm=!job||['CANCELLED','READY','ABANDONED'].includes(job.state);
 const field={display:'grid',gap:5,fontSize:13,minWidth:0},inputStyle={minWidth:0,width:'100%',boxSizing:'border-box'};
 return <section aria-label={t.title} style={{marginTop:16,padding:14,border:'1px solid var(--border-color, #e2e8f0)',borderRadius:8,overflowWrap:'anywhere'}}>
  <strong>{t.title}</strong><p style={{fontSize:13,color:'var(--text-muted)'}}>{t.intro}</p>
  {job&&<p role="status">{t.states[job.state]}{running&&t.stages[job.stage]?` · ${t.stages[job.stage]}`:''}</p>}
  {showForm&&canSetup&&<div style={{display:'grid',gridTemplateColumns:'minmax(0, 1fr) minmax(80px, 110px)',gap:10}}>
   <label style={field}>{t.ip}<input className="form-input" style={inputStyle} value={ip} onChange={e=>{setIp(e.target.value);setConfirmed(false);}} disabled={busy} placeholder="103.x.x.x" autoComplete="off"/></label>
   <label style={field}>{t.port}<input className="form-input" style={inputStyle} type="number" min="1" max="65535" value={port} onChange={e=>setPort(e.target.value)} disabled={busy}/></label>
  </div>}
  {checked&&<><p><code>{job.gatewayIp}:{job.sshPort}</code> · {job.os}</p><details><summary>{t.fingerprint}</summary><code style={{fontSize:12}}>{job.hostFingerprint}</code></details><p style={{fontSize:13}}>{t.reenter}</p></>}
  {((showForm&&canSetup)||checked)&&<div style={{display:'grid',gap:10,marginTop:10}}>
   <label style={field}>{t.method}<select className="form-input" style={inputStyle} value={method} onChange={e=>{setMethod(e.target.value);setSecret('');setConfirmed(false);}} disabled={busy}><option value="password">{t.password}</option><option value="privateKey">{t.key}</option></select></label>
   <label style={field}>{t[method==='password'?'password':'key']}{method==='password'?<input className="form-input" style={inputStyle} type="password" autoComplete="new-password" value={secret} disabled={busy} onChange={e=>setSecret(e.target.value)}/>:<textarea className="form-input" style={inputStyle} autoComplete="off" rows={4} value={secret} disabled={busy} onChange={e=>setSecret(e.target.value)}/>}</label>
   {checked&&<label style={{display:'flex',alignItems:'flex-start',gap:8,fontSize:13}}><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked?confirmationKey:false)}/>{t.confirm}</label>}
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{checked?<button className="btn btn-sm btn-primary" disabled={busy||!secret||!confirmed} onClick={()=>action('start')}>{job.state==='FAILED'?t.retry:t.install}</button>:<button className="btn btn-sm" disabled={busy||!secret||!ip.trim()||!Number(port)} onClick={()=>action('check')}>{t.check}</button>}
    {job?.state==='CHECKED'&&<button className="btn btn-sm" disabled={busy} onClick={()=>action('cancel')}>{t.cancel}</button>}</div>
  </div>}
  {job?.state==='FAILED'&&<><p role="alert">{t.failed} {t.errors[job.error]||t.error}</p><p style={{fontSize:12}}>{t.abandonHint}</p><button className="btn btn-sm" disabled={busy} onClick={()=>action('abandon')}>{t.abandon}</button></>}
  {job?.state==='READY'&&<p>{t.ready}</p>}
  {error&&<p role="alert">{t.errors[error]||t.error}</p>}
 </section>;
}
