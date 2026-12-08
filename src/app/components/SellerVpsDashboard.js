'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import SellerVmTerminateModal from './SellerVmTerminateModal';
import SellerVmOperation from './SellerVmOperation';
import useSellerVmOperation from '../lib/useSellerVmOperation';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarDays, Copy, ExternalLink, Receipt, Server, SlidersHorizontal, Terminal, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { OsIcon, osLabel } from '../lib/osIcon';
import VpsDashboard, { Unavailable } from './VpsDashboard';
import UsagePanel from './UsagePanel';
import { NetworkPanel, FirewallPanel, InventoryReinstallPanel } from './SellerVmControls';
import { useToast } from './Toast';
import ReinstallModal from './ReinstallModal';
import SellerPublicSwitch from './SellerPublicSwitch';
import SellerVmResizeModal from './SellerVmResizeModal';
import { publicVmAddress } from '../lib/vmAddress.mjs';
import { PageSkeleton } from './Skeleton';
import { useBreadcrumbNames } from './Breadcrumbs';
import s from './vpsDashboard.module.css';

const known = value => value != null && Number.isFinite(Number(value));

// Seller view of one VM (node inventory or customer VPS). Tab contents follow the buyer detail page
// (owner 2026-11-19); buyer-only money flows (pay, upgrade purchase, terminate) are left out.
export default function SellerVpsDashboard({ vpsId, nodeId, vmId }) {
  const t = useTranslations('vpsDashboard'), tc = useTranslations('buyerVpsDetail'), tn = useTranslations('sellerNodeVms'), locale = useLocale();
  const { addToast } = useToast();
  const tt=useTranslations('sellerVmTerminate'), tp=useTranslations('sellerVmCreate');
  const { job: operation, track, restored } = useSellerVmOperation();
  const [retrying,setRetrying]=useState(false);
  const retryLock=useRef(false);
  const [terminateOpen,setTerminateOpen]=useState(false);
  const [secret, setSecret] = useState(null), [showPw, setShowPw] = useState(false), [resizeOpen, setResizeOpen] = useState(false);
  const secretVersion = useRef(0);
  useEffect(() => () => { secretVersion.current++; }, []);
  const base = nodeId ? `/api/seller/nodes/${nodeId}/vms/${vmId}` : `/api/seller/customer-vps/${vpsId}`;
  // Node VMs go back to the Manage Nodes workspace tab they were opened from (buyer VMs vs seller VMs).
  const backFor = (row) => nodeId ? `/seller/nodes?node=${nodeId}&tab=${row?.id ? 'vms' : 'seller-vms'}` : '/seller/customer-vps';
  const [vps, setVps] = useState(null), [error, setError] = useState(null), [management, setManagement] = useState(null);
  async function load() { try { const data = await api.get(`${base}/dashboard`); setVps(data.instance); setManagement(data); setError(null); } catch (e) { setError(e.message); } }
  useEffect(() => {
    if (!restored || operation) return;
    let current = true, loaded = false, timer;
    async function poll() {
      if (loaded && document.hidden) { timer = setTimeout(poll, 30000); return; }
      try {
        const data = await api.get(`${base}/dashboard`);
        if (current) { loaded = true; setVps(data.instance); setManagement(data); setError(null); }
      } catch (e) {
        if (current && !loaded) setError(e.message);
        // A failed refresh must not keep an old sample looking live.
        if (current && loaded) setManagement(previous => previous ? { ...previous, usage: null, bandwidth: previous.bandwidth?.scope === 'sinceBoot' ? null : previous.bandwidth } : previous);
      } finally { if (current) timer = setTimeout(poll, 30000); }
    }
    poll();
    return () => { current = false; clearTimeout(timer); };
  }, [base, restored, operation]);
  async function retryProvisioning() {
    if (retryLock.current || !management?.provisioning?.canRetry) return;
    retryLock.current=true;setRetrying(true);
    try {
      await api.post(`/api/seller/nodes/${nodeId || vps.nodeId}/seller-vms/${management.provisioning.id}/retry`);
      await load();
    } catch (e) { addToast(e.message, 'error'); await load(); }
    finally {retryLock.current=false;setRetrying(false);}
  }
  async function togglePassword() {
    if (showPw) { secretVersion.current++; setShowPw(false); setSecret(null); return; }
    const version = ++secretVersion.current; setShowPw(true); setSecret(null);
    const endpoint = vps.id ? `/api/seller/customer-vps/${vps.id}/credentials` : `/api/seller/nodes/${nodeId}/seller-vms/${vps.sellerVmId}/credentials`;
    try { const data = await api.get(endpoint); if (version === secretVersion.current) setSecret(data); } catch (e) { if (version === secretVersion.current) { addToast(e.message, 'error'); setShowPw(false); } }
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); addToast(t('copied'), 'success'); } catch { addToast(t('copyError'), 'error'); } }
  // The node crumb opens the workspace tab this VM lives in (buyer VMs vs seller VMs).
  useBreadcrumbNames(nodeId ? { [`/seller/nodes/${nodeId}`]: { label: vps?.node?.name, href: backFor(vps) } } : {});
  if (!restored) return <PageSkeleton />;
  if (operation) return <SellerVmOperation key={operation.id} nodeId={nodeId || vps?.nodeId} initialJob={operation} backHref={backFor(vps)} terminating />;
  if (error) return <section className={s.panel} role="alert"><p>{error}</p><button className={s.button} onClick={load}>{t('retry')}</button><Link className={s.button} href={backFor(vps)}>{t('allServers')}</Link></section>;
  if (!vps) return <PageSkeleton />;

  const inventory = !!(vps.sellerVmId && !vps.id);
  const provisioning = inventory ? management?.provisioning : null;
  const blocked = inventory && (provisioning ? provisioning.status !== 'READY' : !['RUNNING','STOPPED'].includes(vps.status));
  const stageLabel = provisioning?.stage && tp.has(`states.${provisioning.stage}`) ? tp(`states.${provisioning.stage}`) : tp('unknownStatus');
  const controlBase = `/api/seller/nodes/${nodeId || vps.nodeId}/vms/${vps.vmId}`;
  const pkg = vps.order?.package;
  const number = (key, addon) => known(vps.specs?.[key] ?? pkg?.[key]) ? Number(vps.specs?.[key] ?? pkg?.[key]) + Number(vps[addon] || 0) : null;
  const cores = number('vcpu', 'addonVcpu'), ramMb = number('ramMb', 'addonRamMb'), diskGb = number('diskGb', 'addonDiskGb');
  const running = vps.status === 'RUNNING';
  const hasCredentials = !!(vps.id || vps.sellerVmId);
  const date = d => new Date(d).toLocaleString(locale, { dateStyle: 'medium' });
  const cycle = vps.order?.billingCycle ? (tc.has(`cycle_${vps.order.billingCycle}`) ? tc(`cycle_${vps.order.billingCycle}`) : vps.order.billingCycle) : null;
  // Same public-address rule as the buyer page: a NAT endpoint, else a non-private address.
  const pa = vps.publicAccess;
  const publicAddress = publicVmAddress(vps);
  const publicIp = <span className={s.value}>
    <span className={s.mono}>{publicAddress || (vps.ipAddress ? tc('waitingNat') : tc('pending'))}</span>
    {pa?.loginProtocol && <span className={s.muted}>({pa.loginProtocol})</span>}
    {pa?.pending && <span className={`${s.tag} ${s.tagWarn}`}>{tc('natSetup')}</span>}
  </span>;
  const row = (label, value, key = label) => <div key={key} style={{ display: 'contents' }}><dt>{label}</dt><dd>{value}</dd></div>;
  const item = (Icon, tone, title, text, actions) => <div className={s.billItem}>
    <div className={s.billMain}><span className={`${s.billIcon} ${tone}`}><Icon size={20} aria-hidden="true" /></span><div><h3>{title}</h3>{text && <p>{text}</p>}</div></div>
    {actions && <div className={s.billActions}>{actions}</div>}
  </div>;
  const password = !hasCredentials ? '—' : !running ? <span className={s.muted}>{tc('consoleNotRunning')}</span> : <span className={s.value}>
    <span className={s.mono}>{!showPw ? '••••••••' : secret ? secret.password || '—' : t('loading')}</span>
    <button type="button" className={s.button} onClick={togglePassword}>{showPw ? tc('hidePw') : tc('showPw')}</button>
    {showPw && secret?.password && <button type="button" className={s.button} onClick={() => copy(secret.password)}><Copy size={13} aria-hidden="true" />{t('copy')}</button>}
  </span>;
  const resizeNode = nodeId || vps.nodeId;
  const ramGb = ramMb ? Math.round((ramMb / 1024) * 10) / 10 : null;

  return <>
  {blocked && <section className={s.panel} role={provisioning?.status === 'FAILED' ? 'alert' : 'status'} aria-live="polite">
    <h2>{provisioning?.stage?.startsWith('TERMINATE_') ? tt('needsAttention') : tp('recoveryTitle')}</h2>
    <p>{tp('lastStage', {stage: stageLabel})}. {provisioning?.error || tp('recoveryPending')}</p>
    <div className={s.actions}>
      {provisioning?.canRetry && !provisioning.stage?.startsWith('TERMINATE_') && <button type="button" className={s.button} disabled={retrying} onClick={retryProvisioning}>{retrying ? tp('submitting') : tp('retry')}</button>}
      <Link className={s.button} href={backFor(vps)}>{tp('backToVms')}</Link>
    </div>
  </section>}
  <VpsDashboard headerActions={inventory && !blocked && ['RUNNING','STOPPED'].includes(vps.status) ? <button type="button" className={`${s.button} ${s.powerOff}`} onClick={()=>setTerminateOpen(true)}><Trash2 size={14} aria-hidden="true" />{tt('title')}</button> : null} vps={vps} management={management} readinessUrl={`${base}/readiness`} actionUrl={`${base}/action`} onRefresh={load} showFirewall={inventory}>{tab => blocked && ['network','firewall','console','reinstall','upgrade'].includes(tab) ? <Unavailable>{tp('recoveryPending')}</Unavailable> : <>
    {tab === 'overview' && <section className={s.panel}><h2>{tc('serverDetail')}</h2><dl className={s.details}>
      {row(tc('lblHostname'), <span className={s.mono}>{vps.hostname || '—'}</span>)}
      {row(tc('publicIp'), publicIp)}
      {row(t('privateIp'), vps.ipAddress || '—')}
      {row(t('ipv6'), vps.ipv6Address || '—')}
      {row(tc('lblVmId'), vps.vmId || '—')}
      {row(tc('lblOsTemplate'), vps.osTemplate ? <span className={s.value}><OsIcon os={vps.osTemplate} size={16} />{osLabel(vps.osTemplate)}</span> : '—')}
      {row(tc('lblUsername'), <span className={s.mono}>{vps.loginUsername || secret?.username || '—'}</span>)}
      {row(tc('lblPassword'), password)}
      {vps.order && row(t('plan'), pkg?.name || '—')}
      {vps.order && row(tc('lblBilling'), cycle || '—')}
      {vps.order?.expiresAt && row(tc('lblExpires'), date(vps.order.expiresAt))}
      {vps.createdAt && row(tc('createdLabel'), date(vps.createdAt))}
    </dl></section>}
    {tab === 'graphs' && (vps.id ? <section className={s.panel}><UsagePanel fetchUrl={`/api/seller/vps/${vps.id}/usage`} allowRefresh={false} allowTopup={false} /></section> : <Unavailable />)}
    {tab === 'network' && <section className={s.panel}><h2>{tc('ipAddresses')}</h2><dl className={s.details}>
      {row(<>{tc('publicIp')} <span className={`${s.tag} ${s.tagAccent}`}>{tc('primary')}</span></>, <span className={s.value}>{publicIp}{publicAddress && <button type="button" className={s.button} onClick={() => copy(publicAddress)} aria-label={t('copy')} title={t('copy')}><Copy size={13} aria-hidden="true" /></button>}</span>, 'public')}
      {row(t('privateIp'), <span className={s.mono}>{vps.ipAddress || '—'}</span>)}
      {row(t('ipv6'), <span className={s.mono}>{vps.ipv6Address || '—'}</span>)}
    </dl></section>}
    {tab === 'network' && vps.id && <SellerPublicSwitch vpsId={vps.id} />}
    {tab === 'network' && inventory && <NetworkPanel base={controlBase} onChanged={load} />}
    {tab === 'firewall' && <FirewallPanel base={controlBase} />}
    {tab === 'snapshots' && <Unavailable />}
    {tab === 'console' && ((vps.id || inventory) && ['PROXMOX', 'VIRTUALIZOR', 'VIRTFUSION'].includes(vps.node?.type) ? <section className={`${s.panel} ${s.empty}`}>
      <span className={s.emptyIcon}><Terminal size={22} aria-hidden="true" /></span>
      <h3>{tc('consoleCardTitle')}</h3>
      <p className={s.muted}>{tc('consoleCardText')}</p>
      <div className={s.actions}>{running
        ? <Link className={`${s.button} ${s.primary}`} href={inventory ? `/seller/nodes/${nodeId || vps.nodeId}/vms/${vps.vmId}/console` : `/seller/customer-vps/${vps.id}/console`} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />{tc('consoleOpen')}</Link>
        : <span className={`${s.button} ${s.primary}`} aria-disabled="true"><ExternalLink size={14} aria-hidden="true" />{tc('consoleOpen')}</span>}</div>
      {!running && <p className={s.muted} style={{ marginTop: 10 }}>{tc('consoleNotRunning')}</p>}
    </section> : <Unavailable />)}
    {tab === 'reinstall' && (inventory ? <InventoryReinstallPanel base={controlBase} hostname={vps.hostname} currentOs={vps.osTemplate} onCompleted={load} /> : vps.id ? <section className={s.panel}><ReinstallModal inline vpsId={vps.id} currentOs={vps.osTemplate} nodeType={vps.node?.type} baseUrl={`/api/seller/customer-vps/${vps.id}`} logBaseUrl="/api/seller/customer-vps/reinstall-logs" onCompleted={load} /></section> : <Unavailable />)}
    {/* The seller's upgrade tool is the node resize (hypervisor only; buyer billing is unchanged). */}
    {tab === 'upgrade' && (vps.vmId && resizeNode ? <section className={s.panel}>
      <h2>{tn('resizeTitle')}</h2>
      <p className={s.muted} style={{ margin: '0 0 16px' }}>{tn('resizeDesc', { spec: `${cores ?? '?'}c · ${ramGb ?? '?'}G · ${diskGb ?? '?'}G` })}</p>
      <div className={s.actions} style={{ marginTop: 0 }}><button type="button" className={`${s.button} ${s.primary}`} onClick={() => setResizeOpen(true)}><SlidersHorizontal size={14} aria-hidden="true" />{tn('resize')}</button></div>
    </section> : <Unavailable />)}
    {tab === 'billing' && (vps.order ? <section className={s.panel}><h2 style={{ marginBottom: 4 }}>{tc('billingDetails')}</h2><p className={s.muted} style={{ margin: '0 0 16px' }}>{t('leads.billing')}</p><div className={s.billList}>
      {item(Server, s.billIconBlue, tc('productTitle'), pkg?.name || '—')}
      {item(CalendarDays, '', tc('lblBilling'), [cycle, vps.order.expiresAt && `${tc('lblExpires')}: ${date(vps.order.expiresAt)}`].filter(Boolean).join(' · ') || '—')}
      {vps.order.orderNumber && item(Receipt, s.billIconSlate, tc('orderTitle', { number: vps.order.orderNumber }), vps.createdAt ? tc('orderDesc', { date: date(vps.createdAt) }) : null,
        <Link href={`/seller/orders/${vps.order.orderNumber}`} className={`${s.button} ${s.outline}`}>{tc('viewOrder')}</Link>)}
    </div></section> : <section className={s.panel}><h2>{tc('billingDetails')}</h2><p>{locale === 'id' ? 'VM ini milik seller dan belum terhubung ke pesanan buyer. Belum ada tagihan layanan buyer untuk VM ini.' : 'This seller VM is not linked to a buyer order. There are no buyer service invoices for this VM.'}</p><Link className={s.button} href={backFor(vps)}>{locale === 'id' ? 'Kelola penugasan ke buyer' : 'Manage buyer assignment'}</Link></section>)}
  </>}</VpsDashboard>
  {terminateOpen && <SellerVmTerminateModal nodeId={resizeNode} vmId={vps.vmId} hostname={vps.hostname} onClose={()=>setTerminateOpen(false)} onDone={job=>{setTerminateOpen(false);track(job);}} />}
  {resizeOpen && <SellerVmResizeModal vm={{ vmId: vps.vmId, cores, ramMb, diskGb, status: vps.status, managed: !!vps.id }} nodeId={resizeNode} onClose={() => setResizeOpen(false)} onDone={() => { setResizeOpen(false); load(); }} addToast={addToast} />}
  </>;
}
