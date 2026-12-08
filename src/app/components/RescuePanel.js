'use client';

// Manage VPS → Console → Rescue mode (node VPS on Proxmox; 2026-12-04, spec docs/superpowers/specs/2026-12-04-rescue-mode-design.md).
// The backend reads the state from the VM itself; both actions turn the server off first, so each needs a tick.
import { useEffect, useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { LifeBuoy } from 'lucide-react';
import { api } from '../lib/api';
import { Skeleton } from './Skeleton';
import { useToast } from './Toast';
import s from './vpsDashboard.module.css';
import r from './rescue.module.css';

const CODES = ['SECURE_BOOT', 'NO_ISO', 'NO_SLOT', 'RESCUE_UNAVAILABLE', 'RESCUE_FAILED', 'START_FAILED', 'STOP_FAILED', 'BUSY', 'NOT_SUPPORTED'];
const REASONS = ['secure-boot', 'no-iso', 'no-slot', 'unavailable'];

export default function RescuePanel({ vpsId, onChanged }) {
  const t = useTranslations('vpsDashboard.rescue');
  const { addToast } = useToast();
  const id = useId();
  const [data, setData] = useState(null); // null while loading
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(null); // 'enable' | 'disable' while running
  const [error, setError] = useState(null);
  const url = `/api/buyer/vps/${encodeURIComponent(vpsId)}/rescue`;

  useEffect(() => {
    let live = true;
    api.get(url).then((d) => live && setData(d)).catch(() => live && setData({ available: false, reason: 'unavailable' }));
    return () => { live = false; };
  }, [url]);
  if (data?.reason === 'not-supported') return null;

  const active = !!data?.active;
  const act = async () => {
    const action = active ? 'disable' : 'enable';
    setBusy(action);
    setError(null);
    try {
      setData(await api.post(url, { action }));
      setAck(false);
      addToast(t(action === 'enable' ? 'enabled' : 'disabled'), 'success');
      onChanged?.();
    } catch (err) {
      setError(CODES.includes(err.code) ? t(`errors.${err.code}`) : t('errors.generic'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className={s.panel} data-rescue aria-labelledby={`${id}-title`} aria-busy={busy ? 'true' : 'false'}>
      <h2 id={`${id}-title`} style={{ marginBottom: 4 }}>{t('title')}</h2>
      <p className={s.muted} style={{ margin: '0 0 12px' }}>{t('lead')}</p>
      {data === null ? <Skeleton height={44} /> : !data.available ? (
        <p className={s.muted} role="status" data-rescue-reason={data.reason} style={{ margin: 0 }}>{t(`reasons.${REASONS.includes(data.reason) ? data.reason : 'unavailable'}`)}</p>
      ) : (
        <>
          <p role="status" className={active ? r.on : s.muted} data-rescue-state={active ? 'on' : 'off'} style={active ? undefined : { margin: '0 0 8px' }}>
            {t(active ? 'on' : 'off', { version: data.version || '' })}
          </p>
          {active && <ul className={r.tips}><li>{t('tipConsole')}</li><li>{t('tipDisk')}</li><li>{t('tipWindows')}</li></ul>}
          <label className={r.check}>
            <input type="checkbox" data-rescue-ack checked={ack} onChange={(e) => setAck(e.target.checked)} disabled={!!busy} />
            <span>{t(active ? 'ackDisable' : 'ackEnable')}</span>
          </label>
          {error && <p role="alert" className={r.error}>{error}</p>}
          <div className={r.buttons}>
            <button type="button" data-rescue-action className={`${s.button} ${active ? '' : s.primary} ${r.tall}`} disabled={!ack || !!busy} onClick={act}>
              <LifeBuoy size={16} aria-hidden="true" />
              {t(busy ? (busy === 'enable' ? 'enabling' : 'disabling') : (active ? 'disable' : 'enable'))}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
