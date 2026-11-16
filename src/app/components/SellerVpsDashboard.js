'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import VpsDashboard, { Unavailable } from './VpsDashboard';
import UsagePanel from './UsagePanel';
import { useToast } from './Toast';
import ReinstallModal from './ReinstallModal';
import SellerVmDialog from './SellerVmDialog';
import { PageSkeleton } from './Skeleton';
import s from './vpsDashboard.module.css';

export default function SellerVpsDashboard({ vpsId, nodeId, vmId }) {
  const t = useTranslations('vpsDashboard'), tc = useTranslations('buyerVpsDetail');
  const { addToast } = useToast();
  const [secret, setSecret] = useState(null), [secretOpen, setSecretOpen] = useState(false), [reinstallOpen, setReinstallOpen] = useState(false);
  const secretVersion = useRef(0);
  useEffect(() => () => { secretVersion.current++; }, []);
  async function revealCredentials() {
    const version = ++secretVersion.current; setSecretOpen(true); setSecret(null);
    const endpoint = vps.id ? `/api/seller/customer-vps/${vps.id}/credentials` : `/api/seller/nodes/${nodeId}/seller-vms/${vps.sellerVmId}/credentials`;
    try { const data = await api.get(endpoint); if (version === secretVersion.current) setSecret(data); } catch (e) { if (version === secretVersion.current) { addToast(e.message, 'error'); setSecretOpen(false); } }
  }
  function closeCredentials() { secretVersion.current++; setSecretOpen(false); setSecret(null); }
  const base = nodeId ? `/api/seller/nodes/${nodeId}/vms/${vmId}` : `/api/seller/customer-vps/${vpsId}`;
  const back = nodeId ? `/seller/nodes/${nodeId}/vms` : '/seller/customer-vps';
  const [vps, setVps] = useState(null), [error, setError] = useState(null), [management, setManagement] = useState(null);
  async function load() { try { const data = await api.get(`${base}/dashboard`); setVps(data.instance); setManagement(data); setError(null); } catch (e) { setError(e.message); } }
  useEffect(() => { let current = true; api.get(`${base}/dashboard`).then(data => { if (current) { setVps(data.instance); setManagement(data); setError(null); } }).catch(e => { if (current) setError(e.message); }); return () => { current = false; }; }, [base]);
  if (error) return <section className={s.panel} role="alert"><p>{error}</p><button className={s.button} onClick={load}>{t('retry')}</button><Link className={s.button} href={back}>{t('allServers')}</Link></section>;
  if (!vps) return <PageSkeleton />;
  const existing = <Link className={s.button} href={back}>{t('manageExisting')}</Link>;
  return <><VpsDashboard vps={vps} management={management} actionUrl={`${base}/action`} backHref={back} onRefresh={load}>{tab => <>
    {tab === 'overview' && <section className={s.panel}><h2>{t('details')}</h2><dl className={s.details}>{[[t('hostname'), vps.hostname], ['IPv4 / SSH / RDP', vps.publicAccess?.host ? `${vps.publicAccess.host}${vps.publicAccess.loginPort ? ':' + vps.publicAccess.loginPort : ''}` : null], [t('privateIp'), vps.ipAddress], [t('ipv6'), vps.ipv6Address], [t('provider'), vps.node?.type], [t('plan'), vps.order?.package?.name], [t('os'), vps.osTemplate]].map(([label, value]) => <div key={label} style={{ display: 'contents' }}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl><p className={s.muted}>{t('accessNote')}</p>{(vps.id || vps.sellerVmId) && vps.status === 'RUNNING' && <button className={s.button} onClick={revealCredentials}>{tc('showPw')}</button>}{existing}</section>}
    {tab === 'graphs' && (vps.id ? <UsagePanel fetchUrl={`/api/seller/vps/${vps.id}/usage`} allowRefresh={false} allowTopup={false} /> : <Unavailable />)}
    {tab === 'network' && <section className={s.panel}><h2>{t('network')}</h2><p>{t('privateIp')}: {vps.ipAddress || '—'}</p><p>{t('ipv6')}: {vps.ipv6Address || '—'}</p>{existing}</section>}
    {tab === 'firewall' && <Unavailable>{t('firewallInfo')}</Unavailable>}
    {tab === 'snapshots' && <Unavailable />}
    {tab === 'console' && (vps.id && vps.status === 'RUNNING' && ['PROXMOX', 'VIRTUALIZOR', 'VIRTFUSION'].includes(vps.node?.type) ? <Link className={s.button} href={`/seller/customer-vps/${vps.id}/console`} target="_blank" rel="noreferrer">{t('console')}</Link> : <Unavailable />)}
    {tab === 'reinstall' && (vps.id ? <button className={s.button} onClick={() => setReinstallOpen(true)}>{t('reinstall')}</button> : <Unavailable />)}
    {tab === 'upgrade' && existing}
    {tab === 'billing' && (vps.order ? <section className={s.panel}><h2>{t('billing')}</h2><p>{vps.order.orderNumber} · {vps.order.billingCycle || '—'}</p>{existing}</section> : <Unavailable />)}
  </>}</VpsDashboard>
  {secretOpen && <SellerVmDialog title={tc('lblPassword')} closeLabel={t('cancel')} onClose={closeCredentials}>{secret ? <div className={s.panel}><p>{secret.username || vps.loginUsername || '—'}</p><code style={{ overflowWrap: 'anywhere' }}>{secret.password || '—'}</code>{secret.password && <button className={s.button} onClick={async () => { try { await navigator.clipboard.writeText(secret.password); addToast(t('copied'), 'success'); } catch { addToast(t('copyError'), 'error'); } }}>{t('copy')}</button>}</div> : <p role="status">{t('loading')}</p>}</SellerVmDialog>}
  <ReinstallModal open={reinstallOpen} vpsId={vps.id} currentOs={vps.osTemplate} nodeType={vps.node?.type} baseUrl={`/api/seller/customer-vps/${vps.id}`} logBaseUrl="/api/seller/customer-vps/reinstall-logs" onClose={() => setReinstallOpen(false)} onCompleted={load} />
  </>;
}
