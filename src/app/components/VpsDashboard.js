'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Activity, Check, Copy, Cpu, HardDrive, Info, MapPin, MemoryStick, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { publicVmAddress } from '../lib/vmAddress.mjs';
import useStatusLabel from '../lib/useStatusLabel';
import { countryCodeFromLocation } from '../lib/countryFlag';
import ServerQuickActions from './ServerQuickActions';
import ReadinessCard from './ReadinessCard';
import { useBreadcrumbTitle } from './Breadcrumbs';
import s from './vpsDashboard.module.css';
const TABS = ['overview', 'graphs', 'network', 'firewall', 'snapshots', 'console', 'reinstall', 'upgrade', 'billing'];
const NONE = [];
const TONE = { RUNNING: 'ok', ACTIVE: 'ok', CREATING: 'warn', PROCESSING: 'warn', PENDING: 'warn', STOPPED: 'bad', ERROR: 'bad', SUSPENDED: 'bad', DELETED: 'bad' };
const known = value => value != null && Number.isFinite(Number(value));
export function Unavailable({ children, icon: Icon = Info }) {
  const t = useTranslations('vpsDashboard');
  return <div className={`${s.panel} ${s.empty}`}><span className={s.emptyIcon}><Icon size={20} aria-hidden="true" /></span><p className={s.muted}>{children || t('unavailable')}</p></div>;
}
export default function VpsDashboard({ vps, dashboardUrl, readinessUrl, actionUrl, onRefresh, management, actionMap, headerActions, powerNotice, showFirewall = false, hiddenTabs = NONE, children }) {
  const t = useTranslations('vpsDashboard'), locale = useLocale(), sl = useStatusLabel();
  // Firewall shows only where the caller has real rules to manage (seller inventory VMs); callers hide tabs they have no content for.
  const hidden = hiddenTabs.join();
  const tabs = useMemo(() => TABS.filter(key => (showFirewall || key !== 'firewall') && !hidden.split(',').includes(key)), [showFirewall, hidden]);
  const [tab, setTab] = useState('overview'), [data, setData] = useState(null), [error, setError] = useState(false), [version, setVersion] = useState(0);
  const [copied, setCopied] = useState(false), copyTimer = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!dashboardUrl) return;
    let active = true;
    api.get(dashboardUrl).then(result => { if (active) { setData(result); setError(false); } }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [dashboardUrl, version, vps.status]);
  useEffect(() => { const sync = () => { const hash = location.hash.slice(1); if (tabs.includes(hash)) setTab(hash); }; const frame = requestAnimationFrame(sync); window.addEventListener('hashchange', sync); return () => { cancelAnimationFrame(frame); window.removeEventListener('hashchange', sync); }; }, [tabs]);
  useEffect(() => () => clearTimeout(copyTimer.current), []);
  const refresh = async () => { setVersion(v => v + 1); await onRefresh?.(); };
  const pkg = vps.order?.package;
  const title = vps.hostname || pkg?.name || 'VPS';
  useBreadcrumbTitle(title);
  const number = (key, addon) => known(vps.specs?.[key] ?? pkg?.[key]) ? Number(vps.specs?.[key] ?? pkg?.[key]) + Number(vps[addon] || 0) : null;
  const cpu = number('vcpu', 'addonVcpu'), ram = number('ramMb', 'addonRamMb'), disk = number('diskGb', 'addonDiskGb');
  const view = management || data;
  const status = view?.instance?.status || vps.status;
  const bw = view?.bandwidth;
  const used = known(bw?.usedBytes) ? (Number(bw.usedBytes) / 1073741824).toLocaleString(locale, { maximumFractionDigits: 2 }) : null;
  const limit = known(bw?.quotaBytes) ? (Number(bw.quotaBytes) / 1073741824).toLocaleString(locale, { maximumFractionDigits: 2 }) : null;
  // The server sends `usage` only while the metrics sample is fresh; a stopped server shows capacity only.
  const usage = view?.usage;
  const live = status === 'RUNNING' && !!usage;
  const clamp = value => Math.max(0, Math.min(100, Number(value)));
  const fmt = value => Number(value).toLocaleString(locale, { maximumFractionDigits: 1 });
  const cpuPct = live && known(usage.cpuPct) ? clamp(usage.cpuPct) : null;
  const ramUsed = live && known(usage.ramUsedMb) && ram ? Number(usage.ramUsedMb) : null;
  const ramPct = ramUsed == null ? null : clamp(ramUsed / ram * 100);
  const diskUsed = live && known(usage.diskUsedGb) ? Number(usage.diskUsedGb) : null;
  const diskTotal = live && known(usage.diskTotalGb) && Number(usage.diskTotalGb) > 0 ? Number(usage.diskTotalGb) : null;
  const diskPct = diskUsed != null && diskTotal ? clamp(diskUsed / diskTotal * 100) : null;
  const sinceBoot = bw?.scope === 'sinceBoot';
  const fallbackPct = (limit || pkg?.bandwidthGb) && known(bw?.usedBytes) ? clamp((Number(bw.usedBytes) / (Number(limit || pkg.bandwidthGb) * 1073741824)) * 100) : null;
  const bwPct = !bw?.unmetered && known(bw?.pct) ? clamp(bw.pct) : fallbackPct != null ? fallbackPct : (bw?.unmetered ? 100 : null);
  const offline = status === 'RUNNING' ? t('usageNone') : t('usageOffline');
  const resources = [
    { key: 'cpu', Icon: Cpu, label: t('cpuUsage'), value: cpuPct != null ? `${fmt(cpuPct)}%` : cpu ? `${cpu} vCPU` : '—', note: cpuPct != null ? (cpu ? t('cores', { count: cpu }) : null) : offline, bar: cpuPct },
    { key: 'ram', Icon: MemoryStick, label: t('memory'), value: ram == null ? '—' : ramUsed != null ? `${fmt(ramUsed / 1024)} GB / ${fmt(ram / 1024)} GB` : `${fmt(ram / 1024)} GB`, note: ramPct != null ? t('utilization', { value: fmt(ramPct) }) : offline, bar: ramPct },
    { key: 'disk', Icon: HardDrive, label: t('diskStorage'), value: diskPct != null ? `${fmt(diskUsed)} GB / ${fmt(diskTotal)} GB` : disk == null ? '—' : `${disk} GB`, note: diskPct != null ? t('utilization', { value: fmt(diskPct) }) : live && !vps.id ? t('diskUsageNone') : t('diskAllocated'), bar: diskPct },
    { key: 'net', Icon: Activity, label: t('bandwidth'), value: used == null ? '—' : `${used} GB`, note: sinceBoot ? t('trafficSinceBoot', { rx: fmt(Number(bw.rxBytes) / 1073741824), tx: fmt(Number(bw.txBytes) / 1073741824) }) : bw?.unmetered ? t('unmetered') : bwPct != null && limit != null ? t('ofQuota', { pct: fmt(bwPct), limit: `${limit} GB` }) : t('notAvailable'), bar: sinceBoot ? null : bwPct },
  ];
  const place = pkg?.location || vps.node?.location;
  const cc = countryCodeFromLocation(place);
  const address = publicVmAddress(view?.instance || vps);
  async function copyAddress() {
    try { await navigator.clipboard.writeText(address); setCopied(true); clearTimeout(copyTimer.current); copyTimer.current = setTimeout(() => setCopied(false), 1500); } catch { /* Clipboard blocked: the address stays selectable. */ }
  }
  function select(key) { setTab(key); history.replaceState(null, '', `#${key}`); }
  return <div className={s.dashboard}>
    <header className={s.hero}>
      <div className={s.top}>
        <div className={s.crumbs}><h1>{title}</h1></div>
        <button type="button" className={s.iconButton} onClick={refresh} aria-label={t('statusRefresh')} title={t('statusRefresh')}><RefreshCw size={16} aria-hidden="true" /></button>
      </div>
      <div className={s.bar}>
        <div className={s.chips}>
          <span className={`${s.chip} ${s.state} ${s[TONE[status]] || ''}`}><span className={s.dot} aria-hidden="true" />{status === 'UNKNOWN' ? t('powerUnknown') : sl(status)}</span>
          {place && <span className={s.chip}>{cc ? <img src={`https://flagcdn.com/w40/${cc}.png`} srcSet={`https://flagcdn.com/w80/${cc}.png 2x`} alt="" /> : <MapPin size={14} aria-hidden="true" />}{place}</span>}
          {address && <span className={`${s.chip} ${s.mono}`}>{address}<button type="button" className={s.copy} onClick={copyAddress} aria-label={t('copy')} title={copied ? t('copied') : t('copy')}>{copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}</button></span>}
          {!address && vps.ipAddress && <span className={`${s.chip} ${s.muted}`}>{t('publicAccessNone')}</span>}
          {(vps.subscription?.package?.name || pkg?.name) && <span className={s.chip}>{vps.subscription?.package?.name || pkg.name}</span>}
        </div>
        <div className={s.actions}><ServerQuickActions inline endpoint={actionUrl} status={vps.status} capabilities={view?.capabilities || {}} actionMap={actionMap} hostname={vps.hostname} onRefresh={refresh} powerNotice={powerNotice} />{headerActions}</div>
      </div>
      <div role="tablist" aria-label={t('sections')} className={s.tabs}>{tabs.map((key, i) => <button key={key} type="button" role="tab" id={`${id}-${key}`} aria-selected={tab === key} aria-controls={`${id}-panel`} tabIndex={tab === key ? 0 : -1} onClick={() => select(key)} onKeyDown={e => { if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) { e.preventDefault(); const index = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; select(tabs[index]); document.getElementById(`${id}-${tabs[index]}`)?.focus(); } }}>{t(key)}</button>)}</div>
    </header>
    <div role="tabpanel" tabIndex={0} id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} className={s.body}>
      {/* Billing renders its own card header (owner's reference); every other tab gets title + lead. */}
      {tab !== 'billing' && <div className={s.tabHead}>{tab !== 'overview' && <h2>{t(tab)}</h2>}<p>{t(`leads.${tab}`)}</p></div>}
      {tab === 'overview' && <div className={s.resources}>{resources.map(({ key, Icon, label, value, note, bar }) => <section key={key} className={`${s.resource} ${s[key]}`}>
        <header><h3>{label}</h3><Icon size={20} aria-hidden="true" /></header>
        <strong>{value}</strong>
        {note && <p>{note}</p>}
        {bar != null && <div className={s.meter} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bar)}><span style={{ width: `${bar}%` }} /></div>}
      </section>)}</div>}
      {tab === 'overview' && readinessUrl && <ReadinessCard url={readinessUrl} refreshKey={`${version}:${vps.status}`} />}
      {children(tab)}
      {tab === 'overview' && <section className={s.panel}><h2>{t('activity')}</h2>{error ? <p role="status">{t('activityError')} <button className={s.button} onClick={refresh}>{t('retry')}</button></p> : !view ? <p role="status">{t('loading')}</p> : view.activity == null ? <p className={s.muted}>{t('activityError')}</p> : view.activity?.length ? <ul className={s.activity}>{view.activity.map(event => <li key={event.id}><span>{t.has(`events.${event.action}`) ? t(`events.${event.action}`) : t('configuration')} · {t(`outcomes.${event.outcome}`)}</span><time dateTime={event.at}>{new Date(event.at).toLocaleString(locale)}</time></li>)}</ul> : <p className={s.muted}>{t('noActivity')}</p>}</section>}
    </div>
  </div>;
}
