'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import VpsDashboard, { Unavailable } from './VpsDashboard';
import WebHorizonReinstallModal from './WebHorizonReinstallModal';
import { PageSkeleton } from './Skeleton';
import { useToast } from './Toast';
import s from './vpsDashboard.module.css';
const sources = { hosthatch: ['hosthatchVps', 'hosthatchServiceId'], webhorizon: ['webhorizonVps', 'webhorizonServiceId'], vultr: ['vultrVps', 'vultrServiceId'], datalix: ['datalixVps', 'datalixServiceId'], cloudeka: ['cloudekaVps', 'cloudekaServerId'] };
export default function ResellerVpsDashboard({ provider, serviceId }) {
  const t = useTranslations('vpsDashboard'), tc = useTranslations('buyerVpsDetail');
  const { addToast } = useToast();
  const [server, setServer] = useState(null), [error, setError] = useState(null), [events, setEvents] = useState(null), [reveal, setReveal] = useState(false), [reinstall, setReinstall] = useState(false);
  const load = useCallback(async () => {
    if (!Object.hasOwn(sources, provider)) { setError(t('unavailable')); return; }
    const [list, key] = sources[provider];
    try { const data = await api.get('/api/buyer/vps'); const v = data[list]?.find(row => row[key] === serviceId); if (!v) throw new Error(tc('notFound')); setServer(v); setError(null); } catch (e) { setError(e.message); }
    api.get(`/api/buyer/reseller/${provider}/${serviceId}/activity`).then(data => setEvents(data.activity)).catch(() => setEvents(null));
  }, [provider, serviceId, t, tc]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  if (error) return <section className={s.panel} role="alert"><p>{error}</p><button className={s.button} onClick={load}>{t('retry')}</button></section>;
  if (!server) return <PageSkeleton />;
  const ready = server.canControl && !server.processing;
  const management = { activity: events, bandwidth: null, capabilities: { start: ready && server.powerState !== 'running', stop: ready && server.powerState !== 'stopped', restart: ready && server.powerState !== 'stopped' } };
  const vps = { ...server, id: serviceId, node: { type: provider, location: server.location }, osTemplate: server.os, specs: server.specs };
  const orderHref = `/buyer/orders/${server.order?.orderNumber || server.orderId}`;
  return <><VpsDashboard vps={vps} management={management} actionUrl={`/api/buyer/${provider}/${serviceId}/action`} actionMap={{ start: 'boot', stop: 'shutdown' }} backHref="/buyer/vps" onRefresh={load}>{tab => <>
    {tab === 'overview' && <section className={s.panel}><h2>{t('details')}</h2><dl className={s.details}>{[[t('hostname'), server.hostname], ['IPv4', server.ipAddress], ['IPv6', server.ipv6], [t('provider'), provider], [t('plan'), server.order?.package?.name], [t('os'), server.os], [tc('lblUsername'), server.loginUsername]].map(([label, value]) => <div key={label} style={{ display: 'contents' }}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}<dt>{tc('lblPassword')}</dt><dd>{server.password ? <><code>{reveal ? server.password : '••••••••'}</code><button className={s.button} onClick={() => setReveal(!reveal)}>{tc(reveal ? 'hidePw' : 'showPw')}</button>{reveal && <button className={s.button} onClick={async () => { try { await navigator.clipboard.writeText(server.password); addToast(t('copied'), 'success'); } catch { addToast(t('copyError'), 'error'); } }}>{t('copy')}</button>}</> : '—'}</dd></dl></section>}
    {tab === 'network' && <section className={s.panel}><h2>{t('network')}</h2><p>IPv4: {server.ipAddress || '—'}</p><p>IPv6: {server.ipv6 || '—'}</p></section>}
    {['graphs', 'firewall', 'snapshots', 'console', 'upgrade'].includes(tab) && <Unavailable />}
    {tab === 'reinstall' && (provider === 'webhorizon' && server.canReinstall ? <button className={s.button} onClick={() => setReinstall(true)}>{t('reinstall')}</button> : <Unavailable />)}
    {tab === 'billing' && <section className={s.panel}><h2>{t('billing')}</h2><p>{server.order?.orderNumber}</p><Link className={s.button} href={orderHref}>{tc('viewOrder')}</Link><Link className={s.button} href="/buyer/vps">{t('manageExisting')}</Link></section>}
  </>}</VpsDashboard>{reinstall && <WebHorizonReinstallModal serviceId={serviceId} hostname={server.hostname} onClose={() => setReinstall(false)} onStarted={() => { setReinstall(false); load(); }} />}</>;
}
