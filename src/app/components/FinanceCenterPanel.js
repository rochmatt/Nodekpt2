'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowUpRight, CheckCircle2, CircleDashed, Clock3, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import { previewData } from '@/preview/api.mjs';
import s from './financeCenter.module.css';

/**
 * Finance Center — READ-ONLY overview.
 *
 * It renders exactly what /api/admin/finance-center/overview returns. It computes no money, invents no
 * numbers, and has no write action. A card without a figure shows its status and why — never "0".
 * Status is carried by icon + text; colour only reinforces it.
 */
const STATUSES = ['VERIFIED', 'PARTIAL', 'BLOCKED', 'NO_DATA'];
const STATUS_ICON = { VERIFIED: CheckCircle2, PARTIAL: Clock3, BLOCKED: ShieldAlert, NO_DATA: CircleDashed };
const ENDPOINT = '/api/admin/finance-center/overview';
const SKELETONS = Array.from({ length: 12 }, (_, i) => i);
// Each count a card can carry, with its own message. Unknown keys (e.g. a reconciliation run's per-status counts) are
// skipped, so a card never renders "NaN …". Open disputes always show (0 is information); the others only when > 0.
const COUNT_MESSAGES = { openDisputes: 'openDisputes', withUnknownAmount: 'disputesWithoutAmount', pendingCancelRequests: 'pendingCancelRequests', unknownPending: 'unknownPendingRows', unclassifiedOrderDebits: 'unclassifiedOrderDebits' };

function countLines(counts, t) {
  return Object.entries(counts || {})
    .filter(([key, value]) => COUNT_MESSAGES[key] && Number.isInteger(value) && (value > 0 || key === 'openDisputes'))
    .map(([key, value]) => ({ key, text: t(COUNT_MESSAGES[key], { count: value }) }));
}

function StatusChip({ status, t }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={s.chip} data-status={status}>
      <Icon size={14} strokeWidth={2} aria-hidden="true" />
      {t(`status.${status}`)}
    </span>
  );
}

function FinanceCard({ card, t, formatMoney, formatDate }) {
  // An unrecognised status from the API is shown as "no data", never as something healthier.
  const status = STATUSES.includes(card.status) ? card.status : 'NO_DATA';
  const titleId = `finance-center-${card.key}`;
  const counts = card.counts;
  const lines = countLines(counts, t);

  let value;
  if (status === 'BLOCKED' && card.amountIdr == null) {
    value = (
      <>
        <strong className={s.valueWord} data-status={status}>{t('amountUnverified')}</strong>
        <span className={s.valueNote}>{t('withdrawalBlocked')}</span>
      </>
    );
  } else if (card.amountIdr != null) {
    value = <strong className={s.value}>{formatMoney(card.amountIdr)}</strong>;
  } else if (counts && counts.openDisputes > 0) {
    value = <strong className={s.valueWord}>{t('amountUnknown')}</strong>;
  } else {
    value = <strong className={s.valueMuted}>{t('noValue')}</strong>;
  }

  return (
    <li className={s.card} data-status={status} data-linked={card.drilldown ? 'true' : 'false'} aria-labelledby={titleId}>
      <div className={s.cardHead}>
        <h3 className={s.cardTitle} id={titleId}>{t(`cards.${card.key}.title`)}</h3>
        <StatusChip status={status} t={t} />
      </div>

      <div className={s.valueBlock}>
        {value}
        {lines.length > 0 && (
          <p className={s.counts}>
            {lines.map(line => <span key={line.key}>{line.text}</span>)}
          </p>
        )}
      </div>

      <p className={s.definition}>{t(`cards.${card.key}.definition`)}</p>

      {card.blockers.length > 0 && (
        <div>
          <p className={s.partsHeading}>{t('blockedBy')}</p>
          <ul className={s.blockers}>
            {/* a blocker is a card, or an input with no card of its own (PT bank balance, tax reserve, fee, time guards) */}
            {card.blockers.map(key => <li key={key}>{t.has(`cards.${key}.title`) ? t(`cards.${key}.title`) : t(`safe.input.${key}`)}</li>)}
          </ul>
        </div>
      )}

      {card.components.length > 0 && (
        <div>
          <p className={s.partsHeading}>{t('componentsHeading')}</p>
          <ul className={s.parts}>
            {card.components.map(part => (
              <li key={part.key}><span>{t(`components.${part.key}`)}</span><span>{formatMoney(part.amountIdr)}</span></li>
            ))}
          </ul>
        </div>
      )}

      {card.memo.length > 0 && (
        <div>
          <p className={s.partsHeading}>{t('memoHeading')}</p>
          <ul className={s.parts}>
            {card.memo.map(part => (
              <li key={part.key}><span>{t(`components.${part.key}`)}</span><span>{formatMoney(part.amountIdr)}</span></li>
            ))}
          </ul>
        </div>
      )}

      {card.gaps.length > 0 && (
        <details className={s.gaps}>
          <summary>{t('gapsSummary', { count: card.gaps.length })}</summary>
          <ul>{card.gaps.map(code => <li key={code}>{t(`gaps.${code}`)}</li>)}</ul>
        </details>
      )}

      <dl className={s.facts}>
        <div><dt>{t('source')}</dt><dd>{t(`cards.${card.key}.source`)}</dd></div>
        <div><dt>{t('updated')}</dt><dd>{card.asOf ? formatDate(card.asOf) : t('updatedNever')}</dd></div>
      </dl>

      {card.drilldown && (
        <Link className={s.drill} href={card.drilldown.href}>
          {t(`cards.${card.key}.drilldown`)}
          <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}

export default function FinanceCenterPanel() {
  const t = useTranslations('financeCenter');
  const locale = useLocale();
  const [data, setData] = useState(() => previewData(ENDPOINT, { role: 'ADMIN' }));
  const [loading, setLoading] = useState(false);
  // null | 'load' (anything else — retry may help) | 'mfa' (session without 2FA proof — retry never helps)
  const [failed, setFailed] = useState(null);
  const generation = useRef(0);

  const formatMoney = useMemo(() => {
    const format = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    // The API sends exact decimal strings; Number() is for display only and never fed back into any calculation.
    return amount => format.format(Number(amount));
  }, [locale]);
  const formatDate = useCallback(iso => new Date(iso).toLocaleString(locale === 'en' ? 'en-GB' : 'id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  }), [locale]);

  const load = useCallback(async () => {
    const run = ++generation.current;
    setLoading(true);
    setFailed(null);
    try {
      const result = await api.get(ENDPOINT);
      if (run === generation.current) setData(result);
    } catch (error) {
      // Figures stay hidden on failure; the raw error message is never shown. A session without 2FA proof gets its own
      // instruction (sign in again with 2FA), because "could not be loaded" + Retry can never succeed for it.
      if (run === generation.current) { setData(null); setFailed(error?.code === 'FINANCE_MFA_REQUIRED' ? 'mfa' : 'load'); }
    } finally {
      if (run === generation.current) setLoading(false);
    }
  }, []);

  // Ignore any response that arrives after the panel unmounted or a newer request started.
  const invalidate = useCallback(() => { generation.current++; }, []);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => { clearTimeout(timer); invalidate(); };
  }, [load, invalidate]);

  return (
    <div className={s.root}>
      <div className={s.actions}>
        <span className={s.badge}><Lock size={13} strokeWidth={2} aria-hidden="true" />{t('readOnlyBadge')}</span>
        <button type="button" className={s.refresh} onClick={load} disabled={loading}>
          <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />{t('refresh')}
        </button>
      </div>

      <p className={s.notice}>{t('notice')}</p>

      {data && (
        <div className={s.meta}>
          <span className={s.metaStrong}>{t('summaryLine', data.summary)}</span>
          <span>{t('snapshotAt', { time: formatDate(data.snapshotAt) })}</span>
        </div>
      )}

      <section aria-label={t('legendTitle')}>
        <ul className={s.legend}>
          {STATUSES.map(status => (
            <li key={status}>
              <StatusChip status={status} t={t} />
              <p>{t(`statusHelp.${status}`)}</p>
            </li>
          ))}
        </ul>
      </section>

      {failed === 'mfa' && (
        <div className={s.error} role="alert">
          <span>{t('common.mfaRequired')}</span>
        </div>
      )}

      {failed === 'load' && (
        <div className={s.error} role="alert">
          <span>{t('loadError')}</span>
          <button type="button" className={s.retry} onClick={load}>{t('retry')}</button>
        </div>
      )}

      {loading && !data && (
        <div aria-busy="true">
          <p className={s.loading} role="status">{t('loading')}</p>
          <ul className={s.grid} aria-hidden="true">{SKELETONS.map(i => <li key={i} className={s.skeleton} />)}</ul>
        </div>
      )}

      {data && (
        <ul className={s.grid} aria-label={t('cardsLabel')}>
          {data.cards.map(card => <FinanceCard key={card.key} card={card} t={t} formatMoney={formatMoney} formatDate={formatDate} />)}
        </ul>
      )}
    </div>
  );
}
