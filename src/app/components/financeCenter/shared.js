'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import s from './financeCenterTabs.module.css';

/**
 * Shared pieces for the Finance Center tabs. Nothing here does money arithmetic: amounts arrive from the API as
 * exact decimal strings and are only FORMATTED for display. A missing amount is shown as "unknown", never as 0.
 */
export const API = '/api/admin/finance-center';

const TONES = {
  VERIFIED: 'ok', SUCCESS: 'ok', READY: 'ok', FOUND: 'ok', EXACT: 'ok', MATCHED: 'ok', ALREADY_POSTED: 'ok', COMPLETE: 'ok', SETTLED: 'ok', balanced: 'ok',
  MISMATCH: 'bad', DIFFERENT: 'bad', LATE: 'bad', REJECTED: 'bad', MISSING_GATEWAY: 'bad', DUPLICATE_IDENTITY: 'bad', FAILED: 'bad', BLOCKED: 'bad', unbalanced: 'bad',
  UNMATCHED: 'warn', WAITING: 'warn', USED: 'warn', UNVERIFIED: 'warn', ENTERED: 'warn', PARTIAL: 'warn', PENDING: 'warn', NOT_IN_IMPORTED_DATA: 'warn', NO_REFERENCE: 'warn', AWAITING_VERIFICATION: 'warn', STALE: 'warn', UNKNOWN: 'warn', MISSING: 'warn', NO_DATA: 'warn', SKIPPED: 'warn',
};

/** Tone for a status word; anything unrecognised is shown neutral, never as something healthier. */
export const toneOf = status => TONES[status] || 'neutral';

/** Label for a code (reason, state…) with a safe fallback: an unknown code shows as itself instead of a missing-message error. */
export function useLabel(prefix) {
  const t = useTranslations('financeCenter');
  return useCallback(code => (t.has(`${prefix}.${code}`) ? t(`${prefix}.${code}`) : String(code)), [t, prefix]);
}

export function Chip({ status, label }) {
  return <span className={s.chip} data-tone={toneOf(status)}>{label}</span>;
}

export function useFormatters() {
  const locale = useLocale();
  return useMemo(() => {
    const tag = locale === 'en' ? 'en-US' : 'id-ID';
    const money = new Intl.NumberFormat(tag, { style: 'currency', currency: 'IDR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return {
      // The API sends exact decimal strings; Number() is for display only and is never fed back into a calculation.
      money: amount => money.format(Number(amount)),
      date: iso => (iso ? new Date(iso).toLocaleString(locale === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) : ''),
    };
  }, [locale]);
}

/** Amount cell: unknown (null) is a word, not a zero. */
export function Money({ value }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  if (value === null || value === undefined) return <span className={s.unknown}>{t('common.unknown')}</span>;
  return <span className={s.money}>{f.money(value)}</span>;
}

/** The server's message is the admin's to read for 4xx (validation, permission); a 5xx never leaks internals. */
export function errorText(error, t) {
  // A session opened without 2FA proof gets a translated instruction (sign in again), not the raw server sentence.
  if (error?.code === 'FINANCE_MFA_REQUIRED') return t('common.mfaRequired');
  return error && error.status && error.status < 500 && error.message ? error.message : t('common.genericError');
}

/**
 * GET a path. Re-fetches when the path changes. Failures hide the data and keep the message for the admin.
 * Data and errors are tied to the path they came from: after the path changes (another view, filter or page) the previous
 * response is never handed to the caller, because a different view can have a different row shape.
 */
export function useResource(path) {
  const [state, setState] = useState(() => ({ path, data: path ? previewData(path, { role: 'ADMIN' }) : null, loading: false, error: null }));
  const generation = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const run = ++generation.current;
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const data = await api.get(path);
      if (run === generation.current) setState({ path, data, loading: false, error: null });
    } catch (error) {
      if (run === generation.current) setState({ path, data: null, loading: false, error });
    }
  }, [path]);
  // Ignore any response that arrives after unmount or after a newer request started.
  const invalidate = useCallback(() => { generation.current++; }, []);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => { clearTimeout(timer); invalidate(); };
  }, [load, invalidate]);
  const current = state.path === path;
  return { data: current ? state.data : null, error: current ? state.error : null, loading: current ? state.loading : Boolean(path), reload: load };
}

/** Run a write once at a time and keep the outcome. `run` resolves to the response or null (error is kept). */
export function useAction() {
  const [state, setState] = useState({ busy: false, error: null, result: null });
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const run = useCallback(async fn => {
    setState({ busy: true, error: null, result: null });
    try {
      const result = await fn();
      if (mounted.current) setState({ busy: false, error: null, result });
      return result;
    } catch (error) {
      if (mounted.current) setState({ busy: false, error, result: null });
      return null;
    }
  }, []);
  const reset = useCallback(() => setState({ busy: false, error: null, result: null }), []);
  return { ...state, run, reset };
}

export const query = params => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && String(value) !== '') search.set(key, String(value));
  const text = search.toString();
  return text ? `?${text}` : '';
};

export function ErrorNote({ error }) {
  const t = useTranslations('financeCenter');
  if (!error) return null;
  return <div className={s.notice} data-tone="bad" role="alert"><p>{errorText(error, t)}</p></div>;
}

export function Loading() {
  const t = useTranslations('financeCenter');
  return <p className={s.loading} role="status">{t('common.loading')}</p>;
}

/** Wrap a resource: loading text, retryable error, or the data. */
export function Resource({ resource, children }) {
  const t = useTranslations('financeCenter');
  if (resource.error) {
    return (
      <div className={s.notice} data-tone="bad" role="alert">
        <p>{errorText(resource.error, t)}</p>
        <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={resource.reload}>{t('common.retry')}</button>
      </div>
    );
  }
  if (!resource.data) return <Loading />;
  return children(resource.data);
}

export function Pager({ page, pageSize, total, onPage }) {
  const t = useTranslations('financeCenter');
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className={s.pager}>
      <span>{t('common.pageRange', { from, to, total })}</span>
      <span className={s.pagerBtns}>
        <button type="button" className={`${s.btn} ${s.btnSmall}`} disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('common.prev')}</button>
        <button type="button" className={`${s.btn} ${s.btnSmall}`} disabled={to >= total} onClick={() => onPage(page + 1)}>{t('common.next')}</button>
      </span>
    </div>
  );
}

export function Field({ label, children, grow }) {
  return <label className={`${s.field} ${grow ? s.fieldGrow : ''}`}><span>{label}</span>{children}</label>;
}

/** How an amount is written: plain decimal (1234.56) or Indonesian (1.234,56). The API refuses "12.345" in plain as ambiguous. */
export function NumberFormatField({ value, onChange }) {
  const t = useTranslations('financeCenter');
  return (
    <Field label={t('common.numberFormat.label')}>
      <select className={s.input} value={value} onChange={e => onChange(e.target.value)}>
        <option value="plain">{t('common.numberFormat.plain')}</option>
        <option value="id">{t('common.numberFormat.id')}</option>
      </select>
    </Field>
  );
}

export function Table({ head, children, foot }) {
  return (
    <div className={s.tableWrap}>
      <table className={s.table}>
        <thead><tr>{head.map(([key, label, right]) => <th key={key} className={right ? s.right : undefined} scope="col">{label}</th>)}</tr></thead>
        <tbody>{children}</tbody>
        {foot}
      </table>
    </div>
  );
}

export { s };
