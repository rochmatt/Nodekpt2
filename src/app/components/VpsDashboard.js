'use client';
import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Cpu, MemoryStick, HardDrive, Network, MapPin, Globe } from 'lucide-react';
import { api } from '../lib/api';
import useStatusLabel from '../lib/useStatusLabel';
import ServerQuickActions from './ServerQuickActions';
import s from './vpsDashboard.module.css';
const TABS = ['overview', 'graphs', 'network', 'firewall', 'snapshots', 'console', 'reinstall', 'upgrade', 'billing'];
const known = value => value != null && Number.isFinite(Number(value));
export function Unavailable({ children }) { const t = useTranslations('vpsDashboard'); return <div className={s.panel}><p className={s.muted}>{children || t('unavailable')}</p></div>; }
export default function VpsDashboard({ vps, dashboardUrl, actionUrl, backHref, onRefresh, management, actionMap, children }) {
  const t = useTranslations('vpsDashboard'), locale = useLocale(), sl = useStatusLabel();
  const [tab, setTab] = useState('overview'), [data, setData] = useState(null), [error, setError] = useState(false), [version, setVersion] = useState(0);
  const id = useId();
  useEffect(() => {
    if (!dashboardUrl) return;
    let active = true;
    api.get(dashboardUrl).then(result => { if (active) { setData(result); setError(false); } }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [dashboardUrl, version, vps.status]);
  useEffect(() => { const sync = () => { const hash = location.hash.slice(1); if (TABS.includes(hash)) setTab(hash); }; const frame = requestAnimationFrame(sync); window.addEventListener('hashchange', sync); return () => { cancelAnimationFrame(frame); window.removeEventListener('hashchange', sync); }; }, []);
  const refresh = async () => { setVersion(v => v + 1); await onRefresh?.(); };
  const pkg = vps.order?.package;
  const number = (key, addon) => known(vps.specs?.[key] ?? pkg?.[key]) ? Number(vps.specs?.[key] ?? pkg?.[key]) + Number(vps[addon] || 0) : null;
  const cpu = number('vcpu', 'addonVcpu'), ram = number('ramMb', 'addonRamMb'), disk = number('diskGb', 'addonDiskGb');
  const view = management || data;
  const status = view?.instance?.status || vps.status;
  const bw = view?.bandwidth;
  const used = known(bw?.usedBytes) ? (Number(bw.usedBytes) / 1073741824).toLocaleString(locale, { maximumFractionDigits: 2 }) : null;
  const limit = known(bw?.quotaBytes) ? (Number(bw.quotaBytes) / 1073741824).toLocaleString(locale, { maximumFractionDigits: 2 }) : null;
  const resources = [[Cpu, 'vCPU', cpu ?? '—'], [MemoryStick, 'RAM', ram == null ? '—' : `${(ram / 1024).toLocaleString(locale, { maximumFractionDigits: 2 })} GB`], [HardDrive, t('disk'), disk == null ? '—' : `${disk} GB`], [Network, t('bandwidth'), used == null ? '—' : `${used} GB`]];
  function select(key) { setTab(key); history.replaceState(null, '', `#${key}`); }
  return <div className={s.dashboard}>
    <header className={s.hero}><div><Link href={backHref} className={s.muted}>{t('allServers')}</Link><h1>{vps.hostname || pkg?.name || 'VPS'}</h1><div className={s.meta}><span className={s.status}>{status === 'UNKNOWN' ? t('powerUnknown') : sl(status)}</span><span><MapPin size={14} aria-hidden="true" />{pkg?.location || vps.node?.location || t('unknown')}</span><span><Globe size={14} aria-hidden="true" />{vps.publicAccess?.host ? `${vps.publicAccess.host}${vps.publicAccess.loginPort ? ':' + vps.publicAccess.loginPort : ''}` : (vps.ipAddress || t('unknown'))}</span><span>{pkg?.name || vps.node?.type || t('unknown')}</span></div></div><ServerQuickActions inline endpoint={actionUrl} status={vps.status} capabilities={view?.capabilities || {}} actionMap={actionMap} hostname={vps.hostname} onRefresh={refresh} /><button className={s.button} onClick={refresh}>{t('statusRefresh')}</button></header>
    <dl className={s.resources}>{resources.map(([Icon, label, value], i) => <div className={s.resource} key={label}><dt><Icon size={17} aria-hidden="true" />{label}</dt><dd>{value}{i === 3 && <><small>{bw?.unmetered ? t('unmetered') : limit == null ? t('notAvailable') : t('quota', { value: `${limit} GB` })}</small>{!bw?.unmetered && known(bw?.pct) && <progress max="100" value={Math.max(0, Math.min(100, Number(bw.pct)))} aria-label={t('bandwidth')} />}</>}</dd></div>)}</dl>
    <div role="tablist" aria-label={t('sections')} className={s.tabs}>{TABS.map((key, i) => <button key={key} type="button" role="tab" id={`${id}-${key}`} aria-selected={tab === key} aria-controls={`${id}-panel`} tabIndex={tab === key ? 0 : -1} onClick={() => select(key)} onKeyDown={e => { if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) { e.preventDefault(); const index = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length; select(TABS[index]); document.getElementById(`${id}-${TABS[index]}`)?.focus(); } }}>{t(key)}</button>)}</div>
    <div role="tabpanel" tabIndex={0} id={`${id}-panel`} aria-labelledby={`${id}-${tab}`}>{children(tab)}
      {tab === 'overview' && <section className={s.panel}><h2>{t('activity')}</h2>{error ? <p role="status">{t('activityError')} <button className={s.button} onClick={refresh}>{t('retry')}</button></p> : !view ? <p role="status">{t('loading')}</p> : view.activity == null ? <p className={s.muted}>{t('activityError')}</p> : view.activity?.length ? <ul className={s.activity}>{view.activity.map(event => <li key={event.id}><span>{t.has(`events.${event.action}`) ? t(`events.${event.action}`) : t('configuration')} · {t(`outcomes.${event.outcome}`)}</span><time dateTime={event.at}>{new Date(event.at).toLocaleString(locale)}</time></li>)}</ul> : <p className={s.muted}>{t('noActivity')}</p>}</section>}
    </div>
  </div>;
}
