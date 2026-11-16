'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check, X, CreditCard, ShieldCheck, Server, Wifi, CheckCircle2, Loader2, AlertTriangle,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import s from './provisioningTimeline.module.css';

/**
 * The buyer-visible steps. The backend's granular stages (QUEUED, ACQUIRING_LOCK, CLONING,
 * AWAITING_CLONE, CONFIGURING, STARTING) all live inside one "Setting up the server" step:
 * build internals don't help a buyer, and the line under the stepper says what is happening
 * right now (queued / building / waiting for the network). Labels: i18n ns `provisioning`, st_<key>.
 */
const STEPS = [
  { key: 'PAYMENT', Icon: CreditCard },
  { key: 'SELLER_REVIEW', Icon: ShieldCheck },
  { key: 'BUILD', Icon: Server },
  { key: 'AWAITING_NETWORK', Icon: Wifi },
  { key: 'COMPLETED', Icon: CheckCircle2 },
];

// RFC1918 + CGNAT — a NAT'd private IP the buyer can never reach directly.
export function isPrivateIp(ip) {
  if (!ip) return false;
  return /^10\./.test(ip) || /^192\.168\./.test(ip)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
    || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip);
}

/**
 * Where an order stands: `step` = the STEPS key it is on, `now` = what is happening (i18n now_<key>),
 * `failed` = provisioning gave up. Only a FAILED stage counts as a failure — an order suspended
 * AFTER it went live (overdue, abuse…) finished provisioning just fine.
 * Returns null for states the stepper does not describe (cancelled, expired…).
 */
export function resolveProgress(orderStatus, vps) {
  const stage = vps?.provisioningStage || null;
  if (stage === 'FAILED') {
    // failedStage = the stage the provisioner stopped at (recorded when it gave up). Panels hand out
    // the IP at creation, so a VM id + address says nothing about how far it got. Rows from before
    // failedStage existed have none → the build step.
    return { step: vps.failedStage === 'AWAITING_NETWORK' ? 'AWAITING_NETWORK' : 'BUILD', now: 'FAILED', failed: true };
  }
  if (stage === 'COMPLETED' || orderStatus === 'ACTIVE' || orderStatus === 'COMPLETED') return { step: 'COMPLETED', now: 'COMPLETED' };
  if (orderStatus === 'PENDING_PAYMENT') return { step: 'PAYMENT', now: 'PAYMENT' };
  if (orderStatus === 'PAID' || orderStatus === 'SELLER_REVIEW') return { step: 'SELLER_REVIEW', now: 'SELLER_REVIEW' };
  if (orderStatus === 'PROVISIONING') {
    if (!stage) return { step: 'BUILD', now: 'PREPARING' }; // manual / resold products have no VPS instance
    // Windows: the server waits here until Windows accepts the RDP login (backend windowsLoginGate).
    if (stage === 'AWAITING_NETWORK') return { step: 'AWAITING_NETWORK', now: vps?.loginCheck?.state === 'checking' ? 'WINDOWS_SETUP' : 'AWAITING_NETWORK' };
    if (stage === 'QUEUED' || stage === 'ACQUIRING_LOCK') return { step: 'BUILD', now: 'QUEUED' };
    return { step: 'BUILD', now: 'BUILDING' };
  }
  return null;
}

function stepStates(progress) {
  const at = STEPS.findIndex((st) => st.key === progress?.step);
  return STEPS.map((st, i) => {
    if (!progress || at < 0) return 'pending';
    if (progress.step === 'COMPLETED') return 'done';
    if (i < at) return 'done';
    if (i > at) return 'pending';
    return progress.failed ? 'error' : 'active';
  });
}

/**
 * Order progress for the buyer order page: a five-step stepper plus one line about the current
 * step. Polls the lightweight provisioning endpoint until the order is terminal, then calls
 * onComplete once so the page can re-read the full order.
 *
 * Props:
 *  - orderId    : required (UUID)
 *  - initial    : first snapshot { status, vpsInstance, terminal } from the page's own fetch
 *  - onComplete : called once when the snapshot turns terminal
 */
export default function ProvisioningTimeline({ orderId, initial, onComplete, audience = 'buyer' }) {
  const t = useTranslations('provisioning');
  const [snap, setSnap] = useState(initial || null);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState('');
  const completionFiredRef = useRef(false);

  // Polling loop: every 3s, backing off to 15s while the endpoint keeps failing.
  useEffect(() => {
    let cancelled = false;
    let timeout;
    let interval = 3000;
    const maxInterval = 15_000;

    async function tick() {
      try {
        const data = await api.get(`/api/${audience === 'seller' ? 'seller' : 'buyer'}/orders/${orderId}/provisioning`);
        if (cancelled) return;
        setSnap(data);
        setLoading(false);
        setError('');

        if (data.terminal) {
          if (!completionFiredRef.current) {
            completionFiredRef.current = true;
            onComplete?.(data);
          }
          return; // stop polling
        }
      } catch (e) {
        if (cancelled) return;
        setError(e?.message || t('loadFailed'));
        interval = Math.min(maxInterval, interval * 1.5);
      }

      if (cancelled) return;
      timeout = setTimeout(tick, interval);
    }

    tick();
    return () => { cancelled = true; if (timeout) clearTimeout(timeout); };
  }, [orderId, onComplete, t, audience]);

  if (loading) {
    return (
      <div className={s.loading}>
        <Loader2 size={16} className={s.spin} /> {t('loading')}
      </div>
    );
  }

  const vps = snap?.vpsInstance || null;
  const progress = resolveProgress(snap?.status, vps);
  const states = stepStates(progress);
  const pa = vps?.publicAccess;
  // Show the PUBLIC NAT endpoint (host:port). Never the raw private IP.
  const publicEndpoint = (pa?.host && pa?.loginPort) ? `${pa.host}:${pa.loginPort}` : null;
  const displayIp = publicEndpoint || (vps?.ipAddress && !isPrivateIp(vps.ipAddress) ? vps.ipAddress : null);
  const inFlight = progress && !progress.failed && progress.step !== 'COMPLETED';
  const attempts = Number(vps?.provisioningAttempts) || 0;
  // A Windows VPS that went (or is going) through the login check: its network step is the
  // Windows first-boot setup. 'skipped' = nothing was checked, so the plain label stays.
  const loginState = vps?.loginCheck?.state || null;
  const windowsStep = loginState === 'checking' || loginState === 'verified' || loginState === 'unconfirmed';
  const unconfirmed = loginState === 'unconfirmed';
  // Only in-flight states have a now_* line (no now_COMPLETED / now_FAILED key).
  const nowText = !inFlight ? ''
    : progress.now === 'WINDOWS_SETUP'
      ? t('now_WINDOWS_SETUP', { min: Number(vps?.loginCheck?.waitMin) || 15 })
      : t(`now_${progress.now}`);

  return (
    <div className={s.wrap}>
      <ol className={s.steps}>
        {STEPS.map((st, i) => {
          const state = states[i];
          return (
            <li key={st.key} className={`${s.step} ${s[state] || ''}`} aria-current={state === 'active' ? 'step' : undefined}>
              <span className={s.dot} aria-hidden="true">
                {state === 'done' ? <Check size={14} strokeWidth={3} />
                  : state === 'error' ? <X size={14} strokeWidth={3} />
                    : state === 'active' ? <Loader2 size={14} strokeWidth={2.4} className={s.spin} />
                      : <st.Icon size={14} strokeWidth={2} />}
              </span>
              <span className={s.label}>{t(st.key === 'AWAITING_NETWORK' && windowsStep ? 'st_WINDOWS_SETUP' : `st_${st.key}`)}</span>
              <span className="sr-only">{t(`state_${state}`)}</span>
            </li>
          );
        })}
      </ol>

      {inFlight && (
        <div className={s.now}>
          <span className={s.nowText}>
            <Loader2 size={15} strokeWidth={2.2} className={s.spin} aria-hidden="true" />
            <span>
              {nowText}
              {progress.step === 'BUILD' && attempts > 1 && <> {t('attemptN', { n: attempts })}</>}
            </span>
          </span>
          <span className={s.live}><span className={s.liveDot} aria-hidden="true" />{t('liveNote')}</span>
        </div>
      )}

      {progress?.failed && vps?.provisioningError && (
        <details className={s.tech}>
          <summary>{t('techDetails')}</summary>
          <div className={s.techBody}>
            <code>{vps.provisioningError}</code>
            {attempts > 0 && <p>{t('attemptsTried', { count: attempts })}</p>}
          </div>
        </details>
      )}

      {progress?.step === 'COMPLETED' && vps && (
        <div className={`${s.ready} ${unconfirmed ? s.readyWarn : ''}`}>
          <strong>{t(unconfirmed ? 'deliveredTitle' : 'readyTitle')}</strong>
          {displayIp ? (
            <span>
              {pa ? t('publicAccessLabel', { protocol: pa.loginProtocol || 'IP' }) : 'IP'}:{' '}
              <code>{displayIp}</code>
              {pa?.pending && <> · {t('preparing')}</>}
            </span>
          ) : vps.ipAddress ? <span>{t('networkSetup')}</span> : null}
          {unconfirmed && <span>{t('loginUnconfirmed')}</span>}
        </div>
      )}

      {error && (
        <div className={s.retry}>
          <AlertTriangle size={13} aria-hidden="true" /> {t('autoRetry', { error })}
        </div>
      )}
    </div>
  );
}
