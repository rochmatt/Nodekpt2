'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../../lib/api';
import { API, Chip, ErrorNote, Money, Resource, s, useAction, useFormatters, useResource } from './shared';

export default function IpaymuEvidence({ canRefresh, refreshKey, onDone }) {
  const t = useTranslations('financeCenter.ipaymuEvidence');
  const common = useTranslations('financeCenter.common');
  const f = useFormatters();
  const resource = useResource(`${API}/ipaymu/evidence?r=${refreshKey}`);
  const action = useAction();
  const [now, setNow] = useState(() => Date.now());
  const expiresAt = resource.data?.snapshot?.validUntil;
  useEffect(() => {
    if (!expiresAt) return;
    const deadline = new Date(expiresAt).getTime();
    if (!Number.isFinite(deadline)) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, deadline - Date.now()) + 1);
    return () => clearTimeout(timer);
  }, [expiresAt]);
  const isStale = snapshot => snapshot.stale || now >= new Date(snapshot.validUntil).getTime();
  const refresh = async () => {
    const result = await action.run(() => api.post(`${API}/ipaymu/evidence/refresh`, {}));
    if (result) onDone();
  };
  const status = code => t.has(`status.${code}`) ? t(`status.${code}`) : t('status.UNKNOWN');
  return <section className={s.section} aria-label={t('title')}>
    <h3 className={s.h2}>{t('title')}</h3>
    <p className={s.hint}>{t('hint')}</p>
    {canRefresh && <div><button type="button" className={`${s.btn} ${s.btnPrimary}`} disabled={action.busy} onClick={refresh}>{action.busy ? common('working') : t('refresh')}</button></div>}
    <ErrorNote error={action.error} />
    <Resource resource={resource}>{({ snapshot, lastRefresh }) => <>
      {lastRefresh && <div className={s.notice} data-tone={lastRefresh.balance.status === 'SAVED' && lastRefresh.history.status === 'SAVED' ? 'ok' : 'warn'} role="status">
        <p>{t('lastRefresh', { at: f.date(lastRefresh.startedAt) })}</p>
        <p>{t('outcomes', { balance: status(lastRefresh.balance.status), history: status(lastRefresh.history.status) })}</p>
        {lastRefresh.history.summary && <p>{t('historyRows', { count: lastRefresh.history.summary.rows, conflicts: lastRefresh.history.summary.conflicts })}</p>}
      </div>}
      {snapshot ? <>
        <div className={s.row}><Chip status={isStale(snapshot) ? 'STALE' : 'FOUND'} label={isStale(snapshot) ? t('stale') : t('observed')} /><span>{t('observedAt', { at: f.date(snapshot.observedAt) })}</span></div>
        <dl className={s.kv}>
          <div><dt>{t('merchant')}</dt><dd><Money value={snapshot.merchantBalanceIdr} /></dd></div>
          <div><dt>{t('available')}</dt><dd><Money value={snapshot.availableBalanceIdr} /></dd></div>
          <div><dt>{t('unsettled')}</dt><dd><Money value={snapshot.unsettledBalanceIdr} /></dd></div>
          <div><dt>{t('free')}</dt><dd><Money value={snapshot.freeFundsIdr} /></dd></div>
        </dl>
        {snapshot.availableBalanceSource === 'MerchantBalance' && <p className={s.hint}>{t('availableHint')}</p>}
        <details><summary>{t('source')}</summary><dl className={s.kv}>
          <div><dt>{t('account')}</dt><dd>{snapshot.environment} · {snapshot.merchantRef}</dd></div>
          <div><dt>{t('endpoint')}</dt><dd>{snapshot.endpoint}</dd></div>
          <div><dt>{t('evidence')}</dt><dd className={s.wrap}>{snapshot.evidenceId}</dd></div>
        </dl><a className={s.link} href="https://blog.ipaymu.com/penting-untuk-dipahami-perbedaan-saldo-merchant-dan-saldo-member-di-ipaymu/" target="_blank" rel="noopener noreferrer">{t('definition')}</a></details>
      </> : <p className={s.hint}>{t('empty')}</p>}
      <p className={s.notice} data-tone="warn">{t('limits')}</p>
    </>}</Resource>
  </section>;
}
