'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../../lib/api';
import { useAuth } from '../AuthProvider';
import { API, Chip, ErrorNote, Field, Money, NumberFormatField, Resource, Table, s, useAction, useFormatters, useLabel, useResource } from './shared';

function Calculation() {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const baseInputLabel = useLabel('safe.input');
  // A PT bank account input is keyed BANK_BALANCE:<bank ****1234>.
  const inputLabel = key => (key.startsWith('BANK_BALANCE:') ? t('freeFunds.line.bank', { name: key.slice('BANK_BALANCE:'.length) }) : baseInputLabel(key));
  const stateLabel = useLabel('safe.state');
  const reasonLabel = useLabel('gaps');
  const resource = useResource(`${API}/safe-withdrawal`);
  return (
    <Resource resource={resource}>
      {calc => (
        <section className={s.section} aria-label={t('safe.resultTitle')}>
          <div className={s.sectionHead}>
            <h3 className={s.h2}>{t('safe.resultTitle')}</h3>
            <Chip status={calc.status} label={t(`safe.status.${calc.status}`)} />
            <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={resource.reload}>{t('common.refresh')}</button>
          </div>
          {calc.status === 'VERIFIED' ? (
            <div className={s.stack}>
              <p className={`${s.big} ${s.mono}`}><Money value={calc.safeWithdrawalIdr} /></p>
              <dl className={s.kv}>
                <div><dt>{t('freeFunds.total.cash')}</dt><dd><Money value={calc.cashIdr} /></dd></div>
                <div><dt>{t('safe.protectedFunds')}</dt><dd><Money value={calc.protectedFundsIdr} /></dd></div>
                <div><dt>{t('safe.signedLiquidity')}</dt><dd><Money value={calc.signedLiquidityIdr} /></dd></div>
                <div><dt>{t('safe.asOf')}</dt><dd>{f.date(calc.asOf)}</dd></div>
              </dl>
              <p className={s.hint}>{t('safe.verifiedHint')}</p>
            </div>
          ) : (
            <div className={s.stack}>
              <p className={`${s.big} ${s.bigBad}`}>{t('safe.unknown')}</p>
              <p className={s.notice} data-tone="bad">{t('safe.blockedExplain')}</p>
            </div>
          )}
          <div className={s.stack}>
            <h4 className={s.h3}>{t('safe.formula')}</h4>
            <ul className={s.list}>
              <li><span className={s.mono}>{calc.formula.gate}</span></li>
              <li><span className={s.mono}>{calc.formula.cash}</span></li>
              <li><span className={s.mono}>{calc.formula.protected}</span></li>
              <li><span className={s.mono}>{calc.formula.signedLiquidity}</span></li>
              <li><span className={s.mono}>{calc.formula.safeWithdrawal}</span></li>
            </ul>
          </div>
          <div className={s.stack}>
            <h4 className={s.h3}>{t('safe.inputs')}</h4>
            <Table head={[['in', t('safe.inputCol')], ['kind', t('safe.sourceCol')], ['st', t('safe.statusCol')], ['amt', t('safe.amountCol'), true], ['at', t('safe.asOf')], ['ev', t('safe.evidenceCol')]]}>
              {calc.inputs.map(i => (
                <tr key={i.key}>
                  <td>{inputLabel(i.key)}</td><td>{t(`safe.kind.${i.kind}`)}</td>
                  <td><Chip status={i.status} label={stateLabel(i.status)} /></td>
                  <td className={s.right}><Money value={i.amountIdr} /></td>
                  <td>{i.asOf ? f.date(i.asOf) : '—'}</td><td className={`${s.wrap} ${s.mono}`}>{i.evidenceRef || '—'}</td>
                </tr>
              ))}
            </Table>
          </div>
          {calc.blockers.length > 0 && (
            <div className={s.stack}>
              <h4 className={s.h3}>{t('safe.blockers', { count: calc.blockers.length })}</h4>
              <ul className={s.list}>
                {calc.blockers.map(b => <li key={b.key}><strong>{inputLabel(b.key)}</strong> — {stateLabel(b.state)}: {b.reasons.map(code => reasonLabel(code)).map(sentence).join(' ')}</li>)}
              </ul>
            </div>
          )}
        </section>
      )}
    </Resource>
  );
}

export function AttestationRow({ item, me, canAttest, onDecided }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const kindLabel = useLabel('safe.kind');
  const [mode, setMode] = useState(null);
  const [checked, setChecked] = useState(false);
  const [note, setNote] = useState('');
  const action = useAction();
  const own = item.enteredBy === me;
  const decide = async decision => {
    const result = await action.run(() => api.post(`${API}/attestations/${encodeURIComponent(item.id)}/decision`, { decision, note: note || undefined }));
    if (result) { setMode(null); onDecided(); }
  };
  return (
    <>
      <tr>
        <td>{kindLabel(item.kind)}{String(item.scopeRef || '').startsWith('bank:') && <><br /><span className={s.mono}>{item.scopeRef.slice('bank:'.length)}</span></>}</td>
        <td className={s.right}><Money value={item.amountIdr} /></td>
        <td>{f.date(item.asOf)}</td>
        <td><Chip status={item.status} label={t(`safe.attStatus.${item.status}`)} />{item.stale && <> <Chip status="STALE" label={t('safe.stale')} /></>}</td>
        <td className={`${s.wrap} ${s.mono}`}>{item.evidenceRef}{item.note ? <><br /><span className={s.muted}>{item.note}</span></> : null}</td>
        <td className={s.mono}>{item.enteredBy}</td>
        <td className={s.mono}>{item.decidedBy || '—'}{item.decisionNote ? <><br /><span className={s.muted}>{item.decisionNote}</span></> : null}</td>
        <td>
          {item.status === 'ENTERED' && canAttest && (own
            ? <span className={s.hint}>{t('safe.needsAnotherAdmin')}</span>
            : <span className={s.row}>
                <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={() => { setMode('verify'); setChecked(false); }}>{t('safe.verify')}</button>
                <button type="button" className={`${s.btn} ${s.btnSmall} ${s.btnDanger}`} onClick={() => setMode('reject')}>{t('safe.reject')}</button>
              </span>)}
        </td>
      </tr>
      {mode && (
        <tr>
          <td colSpan={8}>
            <div className={s.confirm}>
              {mode === 'verify' ? (
                <>
                  <p>{t('safe.verifyConfirm', { evidence: item.evidenceRef })}</p>
                  <label className={s.check}><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /><span>{t('safe.verifyChecked')}</span></label>
                  <div className={s.row}>
                    <button type="button" className={`${s.btn} ${s.btnPrimary}`} disabled={!checked || action.busy} onClick={() => decide('VERIFIED')}>{t('safe.verify')}</button>
                    <button type="button" className={s.btn} onClick={() => setMode(null)}>{t('common.cancel')}</button>
                  </div>
                </>
              ) : (
                <>
                  <Field label={t('safe.rejectReason')}><input className={s.input} value={note} onChange={e => setNote(e.target.value)} maxLength={500} /></Field>
                  <div className={s.row}>
                    <button type="button" className={`${s.btn} ${s.btnDanger}`} disabled={note.trim().length < 5 || action.busy} onClick={() => decide('REJECTED')}>{t('safe.reject')}</button>
                    <button type="button" className={s.btn} onClick={() => setMode(null)}>{t('common.cancel')}</button>
                  </div>
                </>
              )}
              <ErrorNote error={action.error} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function EnterForm({ kinds, onDone }) {
  const t = useTranslations('financeCenter');
  const kindLabel = useLabel('safe.kind');
  // A retired kind (the old supplier payable) is listed for old rows but never offered for a new entry.
  const offered = kinds.filter(k => !k.retired);
  const [form, setForm] = useState({ kind: offered[0] ? offered[0].kind : '', amount: '', asOf: '', evidenceRef: '', note: '', scopeRef: '', locale: 'plain' });
  // a PT account balance or its closure is entered per account; a closure always carries amount 0
  const isBank = form.kind === 'BANK_BALANCE' || form.kind === 'BANK_ACCOUNT_CLOSED';
  const action = useAction();
  const submit = async event => {
    event.preventDefault();
    const asOf = new Date(form.asOf);
    if (Number.isNaN(asOf.getTime())) return;
    const result = await action.run(() => api.post(`${API}/attestations`, { kind: form.kind, amount: form.amount.trim(), locale: form.locale, asOf: asOf.toISOString(), evidenceRef: form.evidenceRef.trim(), note: form.note.trim() || undefined, scopeRef: isBank ? form.scopeRef.trim() : undefined }));
    if (result) { setForm({ ...form, amount: '', evidenceRef: '', note: '' }); onDone(); }
  };
  const set = patch => { setForm(prev => ({ ...prev, ...patch })); action.reset(); };
  return (
    <form className={s.stack} onSubmit={submit}>
      <h4 className={s.h3}>{t('safe.enterTitle')}</h4>
      <p className={s.hint}>{t('safe.enterHint')}</p>
      {['PROXY9_PAYABLE', 'PROXY711_PAYABLE'].includes(form.kind) && <p className={s.notice}>{t('safe.proxyPayableHint')}</p>}
      <div className={s.row}>
        <Field label={t('safe.kindField')}><select className={s.input} value={form.kind} onChange={e => set({ kind: e.target.value, ...(e.target.value === 'BANK_ACCOUNT_CLOSED' ? { amount: '0' } : {}) })}>{offered.map(k => <option key={k.kind} value={k.kind}>{kindLabel(k.kind)}</option>)}</select></Field>
        {isBank && <Field label={t('safe.bankField')}><input className={s.input} required maxLength={60} value={form.scopeRef} onChange={e => set({ scopeRef: e.target.value })} placeholder="BCA ****1234" /></Field>}
        <Field label={t('safe.amountField')}><input className={s.input} inputMode="decimal" required value={form.amount} onChange={e => set({ amount: e.target.value })} placeholder="1250000.50" /></Field>
        <NumberFormatField value={form.locale} onChange={locale => set({ locale })} />
        <Field label={t('safe.asOfField')}><input className={s.input} type="datetime-local" required value={form.asOf} onChange={e => set({ asOf: e.target.value })} /></Field>
      </div>
      <div className={s.row}>
        <Field label={t('safe.evidenceField')} grow><input className={s.input} required minLength={8} maxLength={300} value={form.evidenceRef} onChange={e => set({ evidenceRef: e.target.value })} placeholder={t('safe.evidencePlaceholder')} /></Field>
        <Field label={t('safe.noteField')} grow><input className={s.input} maxLength={500} value={form.note} onChange={e => set({ note: e.target.value })} /></Field>
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={action.busy}>{action.busy ? t('common.working') : t('safe.enterSubmit')}</button>
      </div>
      <ErrorNote error={action.error} />
      {action.result && <p className={s.notice} data-tone="ok" role="status">{t('safe.entered')}</p>}
    </form>
  );
}

function Attestations({ canAttest, onChanged }) {
  const t = useTranslations('financeCenter');
  const { user } = useAuth();
  const resource = useResource(`${API}/attestations`);
  const changed = () => { resource.reload(); onChanged(); };
  return (
    <section className={s.section}>
      <h3 className={s.h2}>{t('safe.attTitle')}</h3>
      <p className={s.hint}>{t('safe.attHint')}</p>
      <Resource resource={resource}>
        {({ kinds, items }) => (
          <>
            {canAttest ? <EnterForm kinds={kinds} onDone={changed} /> : <p className={s.notice}>{t('common.noPermissionWrite')}</p>}
            <Table head={[['k', t('safe.kindField')], ['a', t('safe.amountCol'), true], ['t', t('safe.asOf')], ['s', t('safe.statusCol')], ['e', t('safe.evidenceCol')], ['by', t('safe.enteredBy')], ['dec', t('safe.decidedBy')], ['x', '']]}>
              {items.map(item => <AttestationRow key={item.id} item={item} me={user && String(user.id)} canAttest={canAttest} onDecided={changed} />)}
            </Table>
            {items.length === 0 && <p className={s.hint}>{t('safe.attEmpty')}</p>}
          </>
        )}
      </Resource>
    </section>
  );
}

// Each reason is already a sentence; join them as sentences, not with a separator that doubles the full stop.
const sentence = text => (/[.!?]$/.test(text) ? text : `${text}.`);

export default function SafeWithdrawalTab({ capabilities }) {
  const t = useTranslations('financeCenter');
  const [version, setVersion] = useState(0);
  return (
    <div className={s.stack}>
      <p className={s.notice}>{t('safe.notice')}</p>
      <Calculation key={version} />
      <Attestations canAttest={capabilities.can.attest} onChanged={() => setVersion(n => n + 1)} />
    </div>
  );
}
