'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { osLabel } from '../lib/osIcon';
import VpsDashboard, { Unavailable } from './VpsDashboard';
import WebHorizonReinstallModal from './WebHorizonReinstallModal';
import ResellerPlanUpgrade from './ResellerPlanUpgrade';
import ReverseDnsPanel from './ReverseDnsPanel';
import { PageSkeleton } from './Skeleton';
import { useToast } from './Toast';
import s from './vpsDashboard.module.css';
// Tabs this integration has no content for are hidden instead of showing "Unavailable" (2026-12-04).
const hiddenTabsFor = provider => ['graphs', 'snapshots', 'console', ...(provider === 'hosthatch' ? [] : ['upgrade']), ...(provider === 'webhorizon' ? [] : ['reinstall'])];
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
  return <><VpsDashboard vps={vps} management={management} actionUrl={`/api/buyer/${provider}/${serviceId}/action`} actionMap={{ start: 'boot', stop: 'shutdown' }} onRefresh={load} hiddenTabs={hiddenTabsFor(provider)}>{tab => <>
    {tab === 'overview' && <section className={s.panel}><h2>{t('details')}</h2><dl className={s.details}>{[[t('hostname'), server.hostname], ['IPv4', server.ipAddress], ['IPv6', server.ipv6], [t('plan'), server.order?.package?.name], [t('os'), server.os && osLabel(server.os)], [tc('lblUsername'), server.loginUsername]].map(([label, value]) => <div key={label} style={{ display: 'contents' }}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}<dt>{tc('lblPassword')}</dt><dd>{server.password ? <><code>{reveal ? server.password : '••••••••'}</code><button className={s.button} onClick={() => setReveal(!reveal)}>{tc(reveal ? 'hidePw' : 'showPw')}</button>{reveal && <button className={s.button} onClick={async () => { try { await navigator.clipboard.writeText(server.password); addToast(t('copied'), 'success'); } catch { addToast(t('copyError'), 'error'); } }}>{t('copy')}</button>}</> : '—'}</dd></dl></section>}
    {tab === 'network' && <section className={s.panel}><dl className={s.details}><dt>IPv4</dt><dd>{server.ipAddress || '—'}</dd><dt>IPv6</dt><dd>{server.ipv6 || '—'}</dd></dl></section>}
    {tab === 'network' && provider === 'hosthatch' && <ReverseDnsPanel serviceId={serviceId} />}
    {tab === 'upgrade' && <ResellerPlanUpgrade serviceId={serviceId} onChanged={load} />}
    {tab === 'reinstall' && (server.canReinstall ? <section className={s.panel}><div className={s.actions} style={{ marginTop: 0 }}><button className={`${s.button} ${s.risky}`} onClick={() => setReinstall(true)}>{t('reinstall')}</button></div></section> : <Unavailable />)}
    {tab === 'billing' && <section className={s.panel}><h2 style={{ marginBottom: 4 }}>{tc('billingDetails')}</h2><p className={s.muted} style={{ margin: '0 0 16px' }}>{t('leads.billing')}</p><dl className={s.details}><dt>{t('plan')}</dt><dd>{server.order?.package?.name || '—'}</dd><dt>{tc('lblBilling')}</dt><dd>{server.order?.orderNumber || '—'}</dd></dl><div className={s.actions}><Link className={s.button} href={orderHref}>{tc('viewOrder')}</Link><Link className={s.button} href="/buyer/vps">{t('manageExisting')}</Link></div></section>}
  </>}</VpsDashboard>{reinstall && <WebHorizonReinstallModal serviceId={serviceId} hostname={server.hostname} onClose={() => setReinstall(false)} onStarted={() => { setReinstall(false); load(); }} />}</>;
}
