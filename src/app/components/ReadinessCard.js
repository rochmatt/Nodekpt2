'use client';

/**
 * Manage VPS Overview → "Server readiness" (2026-12-03, spec docs/superpowers/specs/2026-12-03-vps-readiness-design.md).
 * Power + uptime, OS from the guest agent, agent status and how to fix it. Loads on its own so the
 * Overview never waits on Proxmox's ~3 s "agent not running" answer. Helpers: lib/readiness.mjs.
 */
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, CircleHelp, Loader2, PowerOff, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { fmtUptime, overallState, POLL_MS, shouldPoll } from '../lib/readiness.mjs';
import s from './vpsDashboard.module.css';

const ICON = { ready: CheckCircle2, starting: Loader2, checking: Loader2, noAgent: AlertTriangle, stopped: PowerOff, unknown: CircleHelp };
const TONE = { ready: 'ok', starting: 'warn', noAgent: 'warn', stopped: 'bad', unknown: 'warn' };

export default function ReadinessCard({ url, refreshKey }) {
  const t = useTranslations('vpsDashboard.readiness');
  const locale = useLocale();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [firstAt, setFirstAt] = useState(null);

  useEffect(() => {
    let active = true, timer;
    api.get(url).then((r) => {
      if (!active) return;
      const now = Date.now(), first = firstAt ?? now;
      setData(r); setFailed(false); setFirstAt(first);
      if (shouldPoll(r, first, now)) timer = setTimeout(() => setNonce((n) => n + 1), POLL_MS);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; clearTimeout(timer); };
    // firstAt is read once per request; adding it would refetch right after the first answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, refreshKey, nonce]);

  const recheck = () => { setData(null); setFailed(false); setFirstAt(null); setNonce((n) => n + 1); };
  const state = data ? overallState(data) : failed ? 'unknown' : 'checking';
  if (state == null) return null;
  const Icon = ICON[state];
  const uptime = data?.power === 'RUNNING' ? fmtUptime(data.uptimeSec, locale) : null;
  const power = !data ? '…' : data.power === 'RUNNING' ? t('powerRunning') : data.power === 'STOPPED' ? t('powerStopped') : t('powerUnknown');
  const booting = state === 'starting';
  const agent = !data ? '…' : booting ? t('agent.waiting') : t(`agent.${data.agent}`);
  const advise = data && ['notRunning', 'notConfigured'].includes(data.agent) && state !== 'starting';

  return (
    <section data-readiness className={s.panel}>
      <div className={s.readyHead}>
        <h2>{t('title')}</h2>
        <button type="button" data-readiness-recheck className={s.iconButton} onClick={recheck} aria-label={t('recheck')} title={t('recheck')}><RefreshCw size={16} aria-hidden="true" /></button>
      </div>
      <p data-readiness-state={state} aria-live="polite" className={`${s.readyState} ${s[TONE[state]] || ''}`}>
        <Icon size={16} aria-hidden="true" className={state === 'starting' || state === 'checking' ? s.spin : undefined} />
        {t(`state.${state}`)}
      </p>
      <p className={`${s.muted} ${s.readyNote}`}>{t(`note.${state}`, { uptime: uptime || '' })}</p>
      <dl className={s.readyRows}>
        <div data-readiness-row="power"><dt>{t('power')}</dt><dd>{power}{uptime && <small>{t('upFor', { uptime })}</small>}</dd></div>
        <div data-readiness-row="os"><dt>{t('os')}</dt><dd>{data?.os?.name || (booting || !data ? t('osWaiting') : t('osUnknown'))}{data?.os?.kernel && <small>{t('kernel', { kernel: data.os.kernel })}</small>}</dd></div>
        <div data-readiness-row="agent"><dt>{t('agentLabel')}</dt><dd>{agent}</dd></div>
      </dl>
      {advise && (
        <div data-readiness-advice className={s.readyAdvice}>
          <p>{t('advice.impact')}</p>
          {data.agent === 'notConfigured'
            ? <p>{data.viewer === 'seller' ? t('advice.offSeller') : t('advice.offBuyer')}</p>
            : data.family === 'windows'
              ? <p>{t('advice.windows')}</p>
              : <><p>{t('advice.linux')}</p><code>apt install -y qemu-guest-agent &amp;&amp; systemctl start qemu-guest-agent</code><p>{t('advice.linuxRhel')}</p></>}
        </div>
      )}
    </section>
  );
}
