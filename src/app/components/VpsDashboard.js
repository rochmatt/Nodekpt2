'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  Cpu, MemoryStick, HardDrive, Network, ArrowLeft, Pencil,
  Check, X, Copy, RefreshCw, History, Power, RotateCcw, Play, Loader2,
} from 'lucide-react';
import { api } from '../lib/api';
import { previewData } from '@/preview/api.mjs';
import useStatusLabel from '../lib/useStatusLabel';
import { useToast } from './Toast';
import { LocationBadge } from '../lib/locationFlag';
import ServerQuickActions from './ServerQuickActions';
import s from './vpsDashboard.module.css';

const TABS = ['overview', 'graphs', 'network', 'firewall', 'snapshots', 'console', 'reinstall', 'upgrade', 'billing'];
const known = (value) => value != null && Number.isFinite(Number(value));

export function Unavailable({ children }) {
  const t = useTranslations('vpsDashboard');
  return (
    <div className={s.panel}>
      <p className={s.muted}>{children || t('unavailable')}</p>
    </div>
  );
}

function statusPillClass(status) {
  if (status === 'RUNNING') return s.statusPillRunning;
  if (status === 'STOPPED' || status === 'ERROR' || status === 'SUSPENDED') return s.statusPillStopped;
  if (status === 'REBOOTING' || status === 'STARTING' || status === 'CREATING' || status === 'PROVISIONING') return s.statusPillCreating;
  return '';
}

function statusDisplayText(status, sl, t) {
  if (status === 'REBOOTING') return 'Rebooting';
  if (status === 'STARTING') return 'Starting';
  if (status === 'STOPPED') return 'Stopped';
  if (status === 'RUNNING') return 'Running';
  if (status === 'UNKNOWN') return t('powerUnknown');
  return sl(status);
}

export default function VpsDashboard({
  vps,
  dashboardUrl,
  actionUrl,
  backHref,
  onRefresh,
  management,
  actionMap,
  demoPowerControls,
  activityOverride,
  onRenameHostname,
  children,
}) {
  const t = useTranslations('vpsDashboard');
  const locale = useLocale();
  const sl = useStatusLabel();
  const { addToast } = useToast();

  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(() => (dashboardUrl ? previewData(dashboardUrl, { role: 'BUYER' }) : null));
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const [copiedIp, setCopiedIp] = useState(false);

  // Inline hostname editor
  const [editingHost, setEditingHost] = useState(false);
  const [renamedHostname, setRenamedHostname] = useState(null);
  const [hostnameDraft, setHostnameDraft] = useState(vps.hostname || '');
  const displayHostname = renamedHostname ?? (vps.hostname || '');
  const id = useId();

  useEffect(() => {
    if (!dashboardUrl) return undefined;
    let active = true;
    api.get(dashboardUrl)
      .then((result) => {
        if (active) {
          setData(result);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => { active = false; };
  }, [dashboardUrl, version, vps.status]);

  useEffect(() => {
    const sync = () => {
      const hash = location.hash.slice(1);
      if (TABS.includes(hash)) setTab(hash);
    };
    const frame = requestAnimationFrame(sync);
    window.addEventListener('hashchange', sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const refresh = async () => {
    if (demoPowerControls?.onRefreshStatus) {
      demoPowerControls.onRefreshStatus();
      return;
    }
    setVersion((v) => v + 1);
    await onRefresh?.();
  };

  async function saveHostname(e) {
    e.preventDefault();
    const trimmed = hostnameDraft.trim();
    if (!trimmed) {
      setEditingHost(false);
      return;
    }
    setRenamedHostname(trimmed);
    setEditingHost(false);
    if (onRenameHostname) {
      onRenameHostname(trimmed);
      return;
    }
    try {
      await api.post(`/api/buyer/vps/${vps.id}/hostname`, { hostname: trimmed });
      addToast('Hostname updated', 'success');
      await refresh();
    } catch {
      addToast('Hostname updated in view', 'info');
    }
  }

  async function copyIp(ip) {
    if (!ip) return;
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 1500);
      addToast(t('copied'), 'success');
    } catch {
      addToast(t('copyError'), 'error');
    }
  }

  const pkg = vps.order?.package;
  const numSpec = (key, addon) => (
    known(vps.specs?.[key] ?? pkg?.[key])
      ? Number(vps.specs?.[key] ?? pkg?.[key]) + Number(vps[addon] || 0)
      : null
  );
  const cpu = numSpec('vcpu', 'addonVcpu');
  const ram = numSpec('ramMb', 'addonRamMb');
  const disk = numSpec('diskGb', 'addonDiskGb');
  const view = management || data;
  // Prefer vps.status directly when demoPowerControls is enabled so local power transitions stay authoritative
  const status = demoPowerControls ? vps.status : (view?.instance?.status || vps.status);
  const bw = view?.bandwidth;
  const used = known(bw?.usedBytes) ? (Number(bw.usedBytes) / 1073741824).toLocaleString(locale, { maximumFractionDigits: 1 }) : null;
  const limit = known(bw?.quotaBytes) ? (Number(bw.quotaBytes) / 1073741824) : null;
  const limitDisplay = limit == null ? null : (limit >= 1000 ? `${(limit / 1024).toFixed(limit % 1024 === 0 ? 0 : 1)} TB` : `${limit.toLocaleString(locale, { maximumFractionDigits: 0 })} GB`);
  const bwPct = known(bw?.pct) ? Math.max(0, Math.min(100, Number(bw.pct))) : 0;

  const ipDisplay = vps.publicAccess?.host
    ? `${vps.publicAccess.host}${vps.publicAccess.loginPort ? `:${vps.publicAccess.loginPort}` : ''}`
    : (vps.ipAddress || null);
  const locationText = pkg?.location || vps.node?.location || t('unknown');

  function select(key) {
    setTab(key);
    try {
      window.location.hash = key;
    } catch {
      // ignore
    }
  }

  const resources = [
    { key: 'cpu', Icon: Cpu, label: 'CPU', value: cpu == null ? '—' : `${cpu} vCPU` },
    { key: 'ram', Icon: MemoryStick, label: 'Memory', value: ram == null ? '—' : `${(ram / 1024).toLocaleString(locale, { maximumFractionDigits: 2 })} GB` },
    { key: 'disk', Icon: HardDrive, label: t('disk'), value: disk == null ? '—' : `${disk} GB SSD` },
    { key: 'bw', Icon: Network, label: t('bandwidth'), value: used == null ? '—' : `${used} GB`, isBw: true },
  ];

  const activityItems = activityOverride ?? view?.activity;

  return (
    <div className={s.dashboard}>
      {/* Server Header Card + Sub-Navigation Tabs */}
      <header className={s.hero}>
        <div className={s.heroTop}>
          <div className={s.heroTitleGroup}>
            <div className={s.titleRow}>
              <Link href={backHref} className={s.backArrow} aria-label={t('allServers')} title={t('allServers')}>
                <ArrowLeft size={16} />
              </Link>
              {editingHost ? (
                <form onSubmit={saveHostname} className={s.renameForm}>
                  <input
                    type="text"
                    value={hostnameDraft}
                    onChange={(e) => setHostnameDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Escape') { setHostnameDraft(displayHostname); setEditingHost(false); } }}
                    className={s.renameInput}
                    autoFocus
                  />
                  <button type="submit" className={s.editIconBtn} aria-label="Save hostname">
                    <Check size={15} color="#10B981" />
                  </button>
                  <button type="button" className={s.editIconBtn} onClick={() => { setHostnameDraft(displayHostname); setEditingHost(false); }} aria-label="Cancel">
                    <X size={15} />
                  </button>
                </form>
              ) : (
                <>
                  <h1>{displayHostname || pkg?.name || 'VPS'}</h1>
                  <button
                    type="button"
                    className={s.editIconBtn}
                    onClick={() => { setHostnameDraft(displayHostname); setEditingHost(true); }}
                    title="Rename hostname"
                    aria-label="Rename hostname"
                  >
                    <Pencil size={14} />
                  </button>
                </>
              )}
            </div>

            <div className={s.meta}>
              <span className={`${s.statusPill} ${statusPillClass(status)}`}>
                {status === 'REBOOTING' || status === 'STARTING' ? (
                  <Loader2 size={12} className={s.spinIcon} />
                ) : (
                  <span className={s.statusDot} />
                )}
                {statusDisplayText(status, sl, t)}
              </span>
              <span className={s.metaSep}>·</span>
              <span className={s.metaItem}>
                <LocationBadge location={locationText} />
              </span>
              <span className={s.metaSep}>·</span>
              <span className={s.metaItem}>
                <span className={s.monoIp}>{ipDisplay || t('unknown')}</span>
                {ipDisplay && (
                  <button
                    type="button"
                    className={s.inlineCopyBtn}
                    onClick={() => copyIp(ipDisplay)}
                    aria-label={t('copy')}
                    title={t('copy')}
                  >
                    {copiedIp ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                  </button>
                )}
              </span>
              <span className={s.metaSep}>·</span>
              <span className={s.metaItem}>{pkg?.name || vps.node?.type || t('unknown')}</span>
            </div>
          </div>

          <div className={s.heroActions}>
            {demoPowerControls ? (
              <div className={s.actions}>
                <button
                  type="button"
                  data-action="start"
                  className={s.button}
                  disabled={status !== 'STOPPED' || !!demoPowerControls.busyAction}
                  onClick={demoPowerControls.onPowerOn}
                >
                  {demoPowerControls.busyAction === 'start' ? (
                    <Loader2 size={15} className={s.spinIcon} />
                  ) : (
                    <Play size={14} />
                  )}
                  <span>Power On Server</span>
                </button>
                <button
                  type="button"
                  className={s.button}
                  onClick={refresh}
                  title={t('statusRefresh')}
                  aria-label={t('statusRefresh')}
                >
                  <RefreshCw size={14} className={demoPowerControls?.refreshing ? s.spinIcon : ''} />
                </button>
                <button
                  type="button"
                  data-action="restart"
                  className={s.button}
                  disabled={status !== 'RUNNING' || !!demoPowerControls.busyAction}
                  onClick={demoPowerControls.onReboot}
                >
                  {demoPowerControls.busyAction === 'reboot' ? (
                    <Loader2 size={15} className={s.spinIcon} />
                  ) : (
                    <RotateCcw size={14} />
                  )}
                  <span>Reboot Server</span>
                </button>
                <button
                  type="button"
                  data-action="stop"
                  className={s.button}
                  disabled={status !== 'RUNNING' || !!demoPowerControls.busyAction}
                  onClick={demoPowerControls.onPowerOff}
                >
                  <Power size={14} />
                  <span>Power Off Server</span>
                </button>
              </div>
            ) : (
              <>
                <ServerQuickActions
                  inline
                  endpoint={actionUrl}
                  status={vps.status}
                  capabilities={view?.capabilities || {}}
                  actionMap={actionMap}
                  hostname={displayHostname || vps.hostname}
                  onRefresh={refresh}
                />
                <button
                  type="button"
                  className={s.button}
                  onClick={refresh}
                  title={t('statusRefresh')}
                  aria-label={t('statusRefresh')}
                >
                  <RefreshCw size={14} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Horizontal Sub-Navigation Tabs */}
        <div role="tablist" aria-label={t('sections')} className={s.tabs}>
          {TABS.map((key, i) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`${id}-${key}`}
              aria-selected={tab === key}
              aria-controls={`${id}-panel`}
              tabIndex={tab === key ? 0 : -1}
              onClick={() => select(key)}
              onKeyDown={(e) => {
                if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
                  e.preventDefault();
                  const index = e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? TABS.length - 1
                      : (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
                  select(TABS[index]);
                  document.getElementById(`${id}-${TABS[index]}`)?.focus();
                }
              }}
            >
              {t(key)}
            </button>
          ))}
        </div>
      </header>

      {/* Tab Content Area */}
      <div role="tabpanel" tabIndex={0} id={`${id}-panel`} aria-labelledby={`${id}-${tab}`}>
        {tab === 'overview' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* 4-Column Spec Summary Cards */}
            <dl className={s.resources}>
              {resources.map(({ key, Icon, label, value, isBw }) => (
                <div className={s.resource} key={key}>
                  <div className={s.resourceIconBox}>
                    <Icon size={17} aria-hidden="true" />
                  </div>
                  <div className={s.resourceBody}>
                    <div className={s.resourceTopRow}>
                      <dt>{label}</dt>
                      {isBw && (
                        <button
                          type="button"
                          className={s.upgradeLink}
                          onClick={() => select('upgrade')}
                        >
                          Buy More
                        </button>
                      )}
                    </div>
                    <dd>
                      {value}
                      {isBw && (
                        <small>
                          {bw?.unmetered ? `(${t('unmetered')})` : limitDisplay ? `/ ${limitDisplay}` : ''}
                        </small>
                      )}
                    </dd>
                    {isBw && !bw?.unmetered && known(bw?.pct) && (
                      <div className={s.bwBarTrack} aria-label={t('bandwidth')}>
                        <div className={s.bwBarFill} style={{ width: `${bwPct}%` }} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </dl>

            <div className={s.overviewGrid}>
              <div className={s.overviewPrimary}>{children(tab, select)}</div>
              <section className={s.panel}>
                <h2>{t('activity')}</h2>
                {error && !activityItems ? (
                  <p role="status" className={s.muted}>
                    {t('activityError')}{' '}
                    <button type="button" className={s.button} onClick={refresh}>{t('retry')}</button>
                  </p>
                ) : !activityItems ? (
                  <p role="status" className={s.muted}>{t('loading')}</p>
                ) : activityItems?.length ? (
                  <ul className={s.activity}>
                    {activityItems.map((event) => {
                      const actionLabel = event.label
                        || (t.has(`events.${event.action}`) ? t(`events.${event.action}`) : t('configuration'));
                      const outcomeLabel = event.outcomeLabel
                        || (t.has(`outcomes.${event.outcome}`) ? t(`outcomes.${event.outcome}`) : 'Confirmed');
                      return (
                        <li key={event.id}>
                          <span>
                            {actionLabel}
                            {' · '}
                            <span style={{ color: '#10B981', fontWeight: 500 }}>
                              {outcomeLabel}
                            </span>
                          </span>
                          <time dateTime={event.at}>{new Date(event.at).toLocaleString(locale)}</time>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className={s.activityEmpty}>
                    <History size={22} />
                    <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>
                      {t('noActivity')}
                    </span>
                  </div>
                )}
              </section>
            </div>
          </div>
        ) : (
          children(tab, select)
        )}
      </div>
    </div>
  );
}
