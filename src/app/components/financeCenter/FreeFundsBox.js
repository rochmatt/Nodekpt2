'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, CircleDashed, Clock3, ShieldAlert } from 'lucide-react';
import { api } from '../../lib/api';
import { useNow } from '../promo/PromoBits';
import { API, Chip, ErrorNote, Field, Money, NumberFormatField, Resource, Table, s, useAction, useFormatters, useLabel, useResource } from './shared';

/**
 * The free-funds answer on the Finance Center front page (spec 5.3). One figure, from the same calculation the card and
 * the "Safe to withdraw" tab show. VERIFIED: the amount, how long it is valid, the breakdown and "Record withdrawal".
 * USED: the recorded withdrawal. Otherwise: the "Prepare a withdrawal" checklist, each step opening its tab.
 * Amounts arrive as exact decimal strings and are only formatted here.
 */
const STEP_ICON = { DONE: CheckCircle2, TODO: CircleDashed, WAITING: Clock3, EXPIRED: AlertTriangle, BLOCKED: ShieldAlert };
const STEP_TONE = { DONE: 'VERIFIED', TODO: 'MISSING', WAITING: 'PENDING', EXPIRED: 'STALE', BLOCKED: 'BLOCKED' };

function useLineLabel() {
  const t = useTranslations('financeCenter');
  return key => (key.startsWith('BANK_BALANCE:') ? t('freeFunds.line.bank', { name: key.slice('BANK_BALANCE:'.length) }) : t(`freeFunds.line.${key}`));
}

function Breakdown({ calc }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const label = useLineLabel();
  const sub = calc.breakdown.subtotals;
  // Each group ends with the API's subtotal, so cash − every subtracted subtotal = the result on screen (nothing added here).
  const lines = (title, items, subtotal) => [
    <tr key={title}><th scope="rowgroup" colSpan={3}>{t(`freeFunds.group.${title}`)}</th></tr>,
    ...items.map(line => (
      <tr key={`${title}-${line.key}`} className={line.counted === false ? s.muted : undefined}>
        <td>{label(line.key)}{line.counted === false && <> ({t('freeFunds.forReference')})</>}</td>
        <td className={s.right}><Money value={line.amountIdr} /></td><td>{line.asOf ? f.date(line.asOf) : '—'}</td>
      </tr>
    )),
    <tr key={`${title}-subtotal`}><td><em>{t('freeFunds.subtotal')}</em></td><td className={s.right}><em><Money value={subtotal} /></em></td><td /></tr>,
  ];
  const foot = (
    <tfoot>
      <tr><th scope="row">{t('freeFunds.total.cash')}</th><td className={s.right}><Money value={calc.cashIdr} /></td><td /></tr>
      <tr><th scope="row">{t('freeFunds.total.protected')}</th><td className={s.right}><Money value={calc.protectedFundsIdr} /></td><td /></tr>
      <tr><th scope="row">{t('freeFunds.group.fee')}</th><td className={s.right}><Money value={sub.feeIdr} /></td><td /></tr>
      <tr><th scope="row">{t('freeFunds.total.result')}</th><td className={s.right}><strong><Money value={calc.safeWithdrawalIdr} /></strong></td><td /></tr>
    </tfoot>
  );
  return (
    <Table head={[['l', t('freeFunds.col.item')], ['a', t('freeFunds.col.amount'), true], ['t', t('freeFunds.col.asOf')]]} foot={foot}>
      {[...lines('cash', calc.breakdown.cash, sub.cashIdr), ...lines('protected', calc.breakdown.protected, sub.protectedIdr), ...lines('obligations', calc.breakdown.obligations, sub.obligationsIdr),
        ...lines('reserve', calc.breakdown.reserve, sub.reserveIdr), ...lines('fee', calc.breakdown.fee, sub.feeIdr)]}
    </Table>
  );
}

function RecordForm({ onDone }) {
  const t = useTranslations('financeCenter');
  const [form, setForm] = useState({ amount: '', note: '', locale: 'plain' });
  const action = useAction();
  const submit = async event => {
    event.preventDefault();
    const result = await action.run(() => api.post(`${API}/safe-withdrawal/withdrawals`, { amount: form.amount.trim(), locale: form.locale, note: form.note.trim() || undefined }));
    if (result) { setForm({ ...form, amount: '', note: '' }); onDone(); }
  };
  return (
    <form className={s.stack} onSubmit={submit}>
      <h3 className={s.h3}>{t('freeFunds.record.title')}</h3>
      <p className={s.hint}>{t('freeFunds.record.hint')}</p>
      <div className={s.row}>
        <Field label={t('freeFunds.record.amount')}><input className={s.input} inputMode="decimal" required value={form.amount} onChange={e => { setForm({ ...form, amount: e.target.value }); action.reset(); }} placeholder="5000000" /></Field>
        <NumberFormatField value={form.locale} onChange={locale => { setForm({ ...form, locale }); action.reset(); }} />
        <Field label={t('freeFunds.record.note')} grow><input className={s.input} maxLength={300} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></Field>
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={action.busy}>{action.busy ? t('common.working') : t('freeFunds.record.submit')}</button>
      </div>
      <ErrorNote error={action.error} />
    </form>
  );
}

function Steps({ steps, onOpen }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const reason = useLabel('gaps');
  const inputLabel = useLabel('safe.input');
  const state = useLabel('freeFunds.stepState');
  const detail = step => {
    const d = step.detail || {};
    if (step.key === 'import') return d.importedAt ? t('freeFunds.detail.lastImport', { at: f.date(d.importedAt) }) : t('freeFunds.detail.noImport');
    if (step.key === 'bankBalances') return d.accounts.length ? d.accounts.map(a => `${a.name}: ${state(a.state)}`).join(' · ') : t('freeFunds.detail.noBank');
    if (step.key === 'expiredFigures' || step.key === 'systemFigures') return d.items.map(i => `${inputLabel(i.key)}${i.state ? `: ${state(i.state)}` : ''}`).join(' · ');
    if (step.key === 'secondAdmin') return d.count ? t('freeFunds.detail.waiting', { count: d.count }) : '';
    if (step.key === 'gatewayBalance') return d.asOf ? t('freeFunds.detail.asOf', { at: f.date(d.asOf) }) : '';
    return (d.reasons || []).map(code => reason(code)).join(' ');
  };
  return (
    <div className={s.stack}>
      <h3 className={s.h3}>{t('freeFunds.stepsTitle')}</h3>
      <p className={s.hint}>{t('freeFunds.stepsHint')}</p>
      <ol className={s.list}>
        {steps.map(step => {
          const Icon = STEP_ICON[step.state] || CircleDashed;
          return (
            <li key={step.key}>
              <span className={s.row}>
                <strong>{t(`freeFunds.step.${step.key}`)}</strong>
                <Chip status={STEP_TONE[step.state]} label={<><Icon size={12} aria-hidden="true" />{state(step.state)}</>} />
                {step.state !== 'DONE' && step.tab && <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={() => onOpen(step.tab)}>{t('freeFunds.open')}</button>}
              </span>
              {step.state !== 'DONE' && detail(step) && <span className={s.muted}>{detail(step)}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function FreeFundsBox({ capabilities, onOpen, onChanged }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const resource = useResource(`${API}/safe-withdrawal`);
  // 0 until hydrated (unknown): the figure is then shown; after that it is hidden as soon as it expires
  const now = useNow();
  const expired = calc => calc.status === 'VERIFIED' && now > 0 && new Date(calc.validUntil).getTime() <= now;
  return (
    <section className={s.section} aria-label={t('freeFunds.title')}>
      <Resource resource={resource}>
        {calc => (
          <>
            <div className={s.sectionHead}>
              <h2 className={s.h2}>{t('freeFunds.title')}</h2>
              <Chip status={calc.status === 'USED' ? 'STALE' : calc.status} label={t(`freeFunds.status.${calc.status}`)} />
              <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={resource.reload}>{t('common.refresh')}</button>
            </div>
            {expired(calc) && (
              <p className={s.notice} data-tone="warn">{t('freeFunds.expired', { until: f.date(calc.validUntil) })}</p>
            )}
            {calc.status === 'VERIFIED' && !expired(calc) && (
              <div className={s.stack}>
                <p className={`${s.big} ${s.mono}`}><Money value={calc.safeWithdrawalIdr} /></p>
                <p className={s.hint}>{t('freeFunds.validity', { from: f.date(calc.balancesAsOf.oldest), until: f.date(calc.validUntil) })}</p>
                {calc.shortfallIdr !== '0.00' && <p className={s.notice} data-tone="bad">{t('freeFunds.shortfall', { amount: f.money(calc.shortfallIdr) })}</p>}
                <Breakdown calc={calc} />
                <p className={s.row}>
                  <span>{t('freeFunds.reconciliation')}</span>
                  <Chip status="VERIFIED" label={t('freeFunds.reconciled')} />
                  <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={() => onOpen('reconcile')}>{t('freeFunds.openReconcile')}</button>
                </p>
                {/* while the permissions are still loading, say nothing rather than "no permission" */}
                {capabilities === undefined || capabilities === null ? null
                  : capabilities?.can?.attest ? <RecordForm onDone={() => { resource.reload(); onChanged(); }} /> : <p className={s.hint}>{t('common.noPermissionWrite')}</p>}
              </div>
            )}
            {calc.status === 'USED' && calc.usedBy && (
              <>
                <p className={s.notice} data-tone="warn">{t('freeFunds.usedBody', { amount: f.money(calc.usedBy.amountIdr), at: f.date(calc.usedBy.recordedAt) })}</p>
                {calc.usedBy.exceedsFreeFunds && <p className={s.notice} data-tone="bad">{t('freeFunds.usedExceeds', { amount: f.money(calc.usedBy.safeWithdrawalIdr) })}</p>}
              </>
            )}
            {calc.status !== 'VERIFIED' && (calc.steps ? <Steps steps={calc.steps} onOpen={onOpen} /> : <p className={s.hint}>{t('freeFunds.stepsUnavailable')}</p>)}
          </>
        )}
      </Resource>
    </section>
  );
}
