'use client';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AlertOctagon, AlertTriangle, CheckCircle2, Clock3 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../AuthProvider';
import { API, Chip, ErrorNote, Field, Money, NumberFormatField, Resource, Table, s, useAction, useFormatters, useLabel, useResource } from './shared';

/**
 * Provider payables: what to set aside for each upstream provider, the monthly matching against the provider's bills,
 * and the bills, payments and balances one admin enters and another verifies. Amounts arrive as exact decimal strings in
 * the provider's own currency (or rupiah) and are only formatted here.
 */
const MATCH_ICON = { MATCHED: CheckCircle2, DIFFERENT: AlertTriangle, WAITING: Clock3, LATE: AlertOctagon };
// Hetzner bills come from the invoice import on the Hetzner page, not from this form.
const ENTERABLE = provider => !provider.startsWith('HETZNER');

const tagOf = locale => (locale === 'en' ? 'en-US' : 'id-ID');
const monthText = (month, locale) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(locale === 'en' ? 'en-GB' : 'id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** An amount in the provider's currency; unknown (null) is a word, not a zero. Number() is for display only. */
function Native({ value, currency }) {
  const t = useTranslations('financeCenter');
  const locale = useLocale();
  if (value === null || value === undefined) return <span className={s.unknown}>{t('common.unknown')}</span>;
  return <span className={s.money}>{new Intl.NumberFormat(tagOf(locale), { style: 'currency', currency }).format(Number(value))}</span>;
}

function Summary({ data, onRefresh }) {
  const t = useTranslations('financeCenter');
  const locale = useLocale();
  const f = useFormatters();
  const name = useLabel('providers.name');
  const model = useLabel('providers.model');
  const rowStatus = useLabel('providers.rowStatus');
  const reason = useLabel('gaps');
  const head = [
    ['p', t('providers.col.provider')], ['m', t('providers.col.model')], ['a', t('providers.col.accrued'), true], ['i', t('providers.col.invoicedUnpaid'), true],
    ['c', t('providers.col.committed'), true], ['d', t('providers.col.deposit'), true], ['n', t('providers.col.toSetAsideNative'), true],
    ['r', t('providers.col.toSetAsideIdr'), true], ['s', t('providers.col.status')],
  ];
  const foot = (
    <tfoot>
      <tr><th scope="row" colSpan={7}>{t(data.status === 'VERIFIED' ? 'providers.total' : 'providers.subtotal')}</th><td className={s.right}><strong><Money value={data.status === 'VERIFIED' ? data.totalIdr : (data.knownSubtotalIdr ?? data.totalIdr)} /></strong></td><td /></tr>
    </tfoot>
  );
  return (
    <section className={s.section} aria-label={t('providers.summaryTitle')}>
      <div className={s.sectionHead}>
        <h3 className={s.h2}>{t('providers.summaryTitle')}</h3>
        <Chip status={data.status} label={rowStatus(data.status)} />
        <span className={s.muted}>{t('providers.asOf', { date: f.date(data.asOf) })}</span>
        <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={onRefresh}>{t('common.refresh')}</button>
      </div>
      <p className={s.hint}>{t('providers.summaryHint')}</p>
      <Table head={head} foot={foot}>
        {data.rows.map(r => (
          <tr key={`${r.provider}|${r.accountRef}|${r.currency}`}>
            <td>
              <strong>{name(r.provider)}</strong> <span className={s.muted}>{r.currency}</span>
              {r.accountRef !== 'default' && <><br />{r.accountLabel && <>{r.accountLabel} </>}<span className={`${s.muted} ${s.mono}`}>{r.accountRef}</span></>}
            </td>
            <td>
              {model(r.model)}
              {r.model === 'MANUAL_RECONCILED' && <><br /><span className={s.muted}>{t('providers.proxyAllAccounts')}</span>{r.evidenceAsOf && <><br />{f.date(r.evidenceAsOf)}</>}</>}
              {r.lastInvoicedMonth && <><br /><span className={s.muted}>{t('providers.lastInvoiced', { month: monthText(r.lastInvoicedMonth, locale) })}</span></>}
            </td>
            <td className={s.right}>
              <Native value={r.accruedNative} currency={r.currency} />
              {/* what the provider itself says it charged so far (pulled from its API) next to the system's estimate */}
              {r.providerPendingNative !== null && r.providerPendingNative !== undefined && (
                <><br /><span className={s.muted}>{t('providers.balances.pendingVsEstimate', { provider: name(r.provider) })} <Native value={r.providerPendingNative} currency={r.currency} /> · <Native value={r.estimatedAccruedNative} currency={r.currency} /></span></>
              )}
            </td>
            <td className={s.right}><Native value={r.invoicedUnpaidNative} currency={r.currency} /></td>
            <td className={s.right}><Native value={r.committedNative} currency={r.currency} /></td>
            <td className={s.right}>
              {r.depositNative === null ? '—' : <Native value={r.depositNative} currency={r.currency} />}
              {r.depositAsOf && <><br /><span className={s.muted}>{f.date(r.depositAsOf)}{r.depositSource && <> · {t(`providers.depositSource.${r.depositSource}`)}</>}</span></>}
            </td>
            <td className={s.right}><Native value={r.toSetAsideNative} currency={r.currency} /></td>
            <td className={s.right}>
              <Money value={r.toSetAsideIdr} />
              {r.rateIdr && <><br /><span className={s.muted}>{t('providers.rate', { currency: r.currency, rate: f.money(r.rateIdr) })}</span></>}
            </td>
            <td>
              <Chip status={r.status} label={rowStatus(r.status)} />
              {r.reasons.length > 0 && <ul className={s.list}>{r.reasons.map(code => <li key={code}>{reason(code)}</li>)}</ul>}
            </td>
          </tr>
        ))}
      </Table>
      {data.rows.length === 0 && <p className={s.hint}>{t('providers.empty')}</p>}
      {data.reasons.includes('proxy_cost_not_recorded') && <p className={s.hint}>{reason('proxy_cost_not_recorded')}</p>}
      {data.reasons.includes('proxy_payment_coverage_unknown') && <p className={s.hint}>{reason('proxy_payment_coverage_unknown')}</p>}
    </section>
  );
}

function Matching({ groups }) {
  const t = useTranslations('financeCenter');
  const locale = useLocale();
  const name = useLabel('providers.name');
  const matchStatus = useLabel('providers.matchStatus');
  const head = [
    ['m', t('providers.col.month')], ['e', t('providers.col.expected'), true], ['i', t('providers.col.invoiced'), true],
    ['d', t('providers.col.difference'), true], ['s', t('providers.col.status')], ['c', t('providers.col.causes')],
  ];
  return (
    <section className={s.section} aria-label={t('providers.matchTitle')}>
      <h3 className={s.h2}>{t('providers.matchTitle')}</h3>
      <p className={s.hint}>{t('providers.matchHint')}</p>
      {groups.length === 0 && <p className={s.hint}>{t('providers.matchEmpty')}</p>}
      {groups.map(g => (
        <div key={`${g.provider}|${g.accountRef}|${g.currency}`} className={s.stack}>
          <h4 className={s.h3}>{name(g.provider)}{g.accountRef !== 'default' ? ` · ${g.accountLabel || g.accountRef}` : ''} · {g.currency}</h4>
          <Table head={head}>
            {g.months.map(m => {
              const Icon = MATCH_ICON[m.status];
              return (
                <tr key={m.month}>
                  <td>{monthText(m.month, locale)}</td>
                  <td className={s.right}><Native value={m.expectedNative} currency={g.currency} /></td>
                  <td className={s.right}>{m.invoicedNative === null ? <span className={s.muted}>{t('providers.noBill')}</span> : <Native value={m.invoicedNative} currency={g.currency} />}</td>
                  <td className={s.right}>{m.differenceNative === null ? '—' : <Native value={m.differenceNative} currency={g.currency} />}</td>
                  <td><Chip status={m.status} label={<>{Icon && <Icon size={12} aria-hidden="true" />}{matchStatus(m.status)}</>} /></td>
                  <td>
                    {m.causes.length === 0 ? '—' : (
                      <ul className={s.list}>
                        {m.causes.map(c => (
                          <li key={c.serviceId}>
                            <span className={s.mono}>{c.serverNo ? `#${c.serverNo}` : c.serviceId}</span>
                            {' — '}{t('providers.causeExpected')} <Native value={c.expectedNative} currency={g.currency} />
                            {c.invoicedNative !== null && <>{' · '}{t('providers.causeInvoiced')} <Native value={c.invoicedNative} currency={g.currency} /></>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        </div>
      ))}
    </section>
  );
}

function ChargeRow({ item, me, canAttest, onDecided }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const name = useLabel('providers.name');
  const kind = useLabel('providers.kind');
  const [mode, setMode] = useState(null);
  const [checked, setChecked] = useState(false);
  const [note, setNote] = useState('');
  const action = useAction();
  const own = item.enteredBy === me;
  const decide = async decision => {
    const result = await action.run(() => api.post(`${API}/provider-charges/${encodeURIComponent(item.id)}/decision`, { decision, note: note || undefined }));
    if (result) { setMode(null); onDecided(); }
  };
  return (
    <>
      <tr>
        <td>{name(item.provider)}{item.accountRef !== 'default' && <><br /><span className={`${s.muted} ${s.mono}`}>{item.accountRef}</span></>}</td>
        <td>{kind(item.kind)}{item.invoiceNumber && <><br /><span className={s.mono}>{item.invoiceNumber}</span></>}{item.periodStart && <><br /><span className={s.muted}>{item.periodStart} – {item.periodEnd}</span></>}</td>
        <td className={s.right}><Native value={item.amountNative} currency={item.currency} /></td>
        <td>{f.date(item.asOf)}</td>
        <td><Chip status={item.status} label={t(`safe.attStatus.${item.status}`)} /></td>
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
          <td colSpan={9}>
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

function ChargeForm({ providers, kinds, currencies, accounts, onDone }) {
  const t = useTranslations('financeCenter');
  const name = useLabel('providers.name');
  const kindLabel = useLabel('providers.kind');
  const choices = providers.filter(ENTERABLE);
  const empty = { provider: choices[0] || '', kind: kinds[0] || 'INVOICE', accountRef: 'default', currency: currencies[0] || 'USD', amount: '', locale: 'plain', invoiceNumber: '', periodStart: '', periodEnd: '', asOfDate: '', asOfHour: '', asOfMinute: '', evidenceRef: '', note: '' };
  const [form, setForm] = useState(empty);
  const action = useAction();
  const set = patch => { setForm(prev => ({ ...prev, ...patch })); action.reset(); };
  const isInvoice = form.kind === 'INVOICE';
  const submit = async event => {
    event.preventDefault();
    if (!form.asOfDate || !form.asOfHour || !form.asOfMinute) return;
    const asOf = new Date(`${form.asOfDate}T${form.asOfHour}:${form.asOfMinute}`);
    if (Number.isNaN(asOf.getTime())) return;
    const body = {
      provider: form.provider, kind: form.kind, accountRef: form.accountRef.trim() || undefined, currency: form.currency, amount: form.amount.trim(), locale: form.locale,
      asOf: asOf.toISOString(), evidenceRef: form.evidenceRef.trim(), note: form.note.trim() || undefined,
      invoiceNumber: form.kind !== 'DEPOSIT_BALANCE' && form.invoiceNumber.trim() ? form.invoiceNumber.trim() : undefined,
      periodStart: isInvoice ? form.periodStart : undefined, periodEnd: isInvoice ? form.periodEnd : undefined,
    };
    const result = await action.run(() => api.post(`${API}/provider-charges`, body));
    if (result) { setForm({ ...form, amount: '', invoiceNumber: '', periodStart: '', periodEnd: '', evidenceRef: '', note: '' }); onDone(); }
  };
  // offered by label (the browser shows it next to the id); the id is what is stored
  const known = accounts.filter(a => a.provider === form.provider && a.accountRef !== 'default');
  return (
    <form className={s.stack} onSubmit={submit}>
      <h4 className={s.h3}>{t('providers.form.title')}</h4>
      <p className={s.hint}>{t('providers.form.hint')}</p>
      <div className={s.row}>
        <Field label={t('providers.form.provider')}><select className={s.input} value={form.provider} onChange={e => set({ provider: e.target.value })}>{choices.map(p => <option key={p} value={p}>{name(p)}</option>)}</select></Field>
        <Field label={t('providers.form.kind')}><select className={s.input} value={form.kind} onChange={e => set({ kind: e.target.value })}>{kinds.map(k => <option key={k} value={k}>{kindLabel(k)}</option>)}</select></Field>
        <Field label={t('providers.form.account')}>
          <input className={s.input} list="fc-provider-accounts" maxLength={100} value={form.accountRef} onChange={e => set({ accountRef: e.target.value })} />
          <datalist id="fc-provider-accounts">
            <option value="default" />
            {known.filter((a, i, all) => all.findIndex(b => b.accountRef === a.accountRef) === i).map(a => <option key={a.accountRef} value={a.accountRef} label={a.accountLabel || a.accountRef} />)}
          </datalist>
        </Field>
        <Field label={t('providers.form.currency')}><select className={s.input} value={form.currency} onChange={e => set({ currency: e.target.value })}>{currencies.map(c => <option key={c} value={c}>{c}</option>)}</select></Field>
        <NumberFormatField value={form.locale} onChange={locale => set({ locale })} />
        <Field label={t('providers.form.amount')}><input className={s.input} inputMode="decimal" required value={form.amount} onChange={e => set({ amount: e.target.value })} placeholder="30.00" /></Field>
      </div>
      <div className={s.row}>
        {form.kind !== 'DEPOSIT_BALANCE' && (
          <Field label={t('providers.form.invoiceNumber')}><input className={s.input} required={isInvoice} maxLength={100} value={form.invoiceNumber} onChange={e => set({ invoiceNumber: e.target.value })} /></Field>
        )}
        {isInvoice && <>
          <Field label={t('providers.form.periodStart')}><input className={s.input} type="date" required value={form.periodStart} onChange={e => set({ periodStart: e.target.value })} /></Field>
          <Field label={t('providers.form.periodEnd')}><input className={s.input} type="date" required value={form.periodEnd} onChange={e => set({ periodEnd: e.target.value })} /></Field>
        </>}
        <fieldset className={s.dateTime24}>
          <legend>{t('providers.form.asOf')}</legend>
          <div className={s.dateTime24Inputs}>
            <Field label={t('providers.form.date')}><input className={s.input} type="date" required value={form.asOfDate} onChange={e => set({ asOfDate: e.target.value })} /></Field>
            <Field label={t('providers.form.hour24')}>
              <select className={s.input} required value={form.asOfHour} onChange={e => set({ asOfHour: e.target.value })}>
                <option value="">—</option>
                {Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')).map(hour => <option key={hour} value={hour}>{hour}</option>)}
              </select>
            </Field>
            <Field label={t('providers.form.minute')}>
              <select className={s.input} required value={form.asOfMinute} onChange={e => set({ asOfMinute: e.target.value })}>
                <option value="">—</option>
                {Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0')).map(minute => <option key={minute} value={minute}>{minute}</option>)}
              </select>
            </Field>
          </div>
        </fieldset>
      </div>
      <div className={s.row}>
        <Field label={t('providers.form.evidence')} grow><input className={s.input} required minLength={8} maxLength={300} value={form.evidenceRef} onChange={e => set({ evidenceRef: e.target.value })} placeholder={t('providers.form.evidencePlaceholder')} /></Field>
        <Field label={t('providers.form.note')} grow><input className={s.input} maxLength={500} value={form.note} onChange={e => set({ note: e.target.value })} /></Field>
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={action.busy || !form.provider}>{action.busy ? t('common.working') : t('providers.form.submit')}</button>
      </div>
      <p className={s.hint}>{t('providers.form.hetznerHint')}</p>
      <ErrorNote error={action.error} />
      {action.result && <p className={s.notice} data-tone="ok" role="status">{t('providers.form.entered')}</p>}
    </form>
  );
}

function Charges({ canAttest, accounts, onChanged }) {
  const t = useTranslations('financeCenter');
  const { user } = useAuth();
  const resource = useResource(`${API}/provider-charges`);
  const changed = () => { resource.reload(); onChanged(); };
  const head = [
    ['p', t('providers.col.provider')], ['k', t('providers.col.kind')], ['a', t('providers.col.amount'), true], ['t', t('providers.col.asOf')],
    ['s', t('providers.col.status')], ['e', t('providers.col.evidence')], ['by', t('providers.col.enteredBy')], ['dec', t('providers.col.decidedBy')], ['x', ''],
  ];
  return (
    <section className={s.section}>
      <h3 className={s.h2}>{t('providers.chargesTitle')}</h3>
      <p className={s.hint}>{t('providers.chargesHint')}</p>
      <Resource resource={resource}>
        {({ providers, kinds, currencies, items }) => (
          <>
            {canAttest ? <ChargeForm providers={providers} kinds={kinds} currencies={currencies} accounts={accounts} onDone={changed} /> : <p className={s.notice}>{t('common.noPermissionWrite')}</p>}
            <Table head={head}>
              {items.map(item => <ChargeRow key={item.id} item={item} me={user && String(user.id)} canAttest={canAttest} onDecided={changed} />)}
            </Table>
            {items.length === 0 && <p className={s.hint}>{t('providers.chargesEmpty')}</p>}
          </>
        )}
      </Resource>
    </section>
  );
}

/** Deposit balances read from the provider APIs (Vultr per account, Datalix); verified without a second admin (owner). */
function Balances({ canAttest, accounts, onChanged }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const name = useLabel('providers.name');
  const status = useLabel('providers.balances.status');
  const resource = useResource(`${API}/provider-balances`);
  const action = useAction();
  const pull = async () => {
    const result = await action.run(() => api.post(`${API}/provider-balances/pull`, {}));
    if (result) { resource.reload(); onChanged(); }
  };
  const labelOf = b => accounts.find(a => a.provider === b.provider && a.accountRef === b.accountRef)?.accountLabel || null;
  const head = [
    ['p', t('providers.balances.col.provider')], ['c', t('providers.balances.col.credit'), true], ['o', t('providers.balances.col.owed'), true],
    ['n', t('providers.balances.col.pending'), true], ['t', t('providers.balances.col.fetchedAt')],
  ];
  return (
    <section className={s.section} aria-label={t('providers.balances.title')}>
      <div className={s.sectionHead}>
        <h3 className={s.h2}>{t('providers.balances.title')}</h3>
        {canAttest && <button type="button" className={`${s.btn} ${s.btnSmall} ${s.btnPrimary}`} disabled={action.busy} onClick={pull}>{action.busy ? t('providers.balances.pulling') : t('providers.balances.pull')}</button>}
      </div>
      <p className={s.hint}>{t('providers.balances.hint')}</p>
      <ErrorNote error={action.error} />
      {action.result && (
        <ul className={s.list} role="status">
          {action.result.results.map(r => <li key={`${r.provider}|${r.accountRef}`}>{name(r.provider)}{r.accountRef !== 'default' ? ` · ${labelOf(r) || r.accountRef}` : ''}: {status(r.status)}{r.reason ? ` — ${r.reason}` : ''}</li>)}
        </ul>
      )}
      <Resource resource={resource}>
        {({ snapshots, manualOnly }) => (
          <>
            <Table head={head}>
              {snapshots.map(b => (
                <tr key={`${b.provider}|${b.accountRef}`}>
                  <td><strong>{name(b.provider)}</strong> <span className={s.muted}>{b.currency}</span>{b.accountRef !== 'default' && <><br />{labelOf(b) || <span className={s.mono}>{b.accountRef}</span>}</>}</td>
                  <td className={s.right}><Native value={b.creditNative} currency={b.currency} /></td>
                  <td className={s.right}><Native value={b.owedNative} currency={b.currency} /></td>
                  <td className={s.right}>{b.pendingNative === null ? '—' : <Native value={b.pendingNative} currency={b.currency} />}</td>
                  <td>{f.date(b.fetchedAt)}{b.expired && <> <Chip status="STALE" label={t('providers.balances.expired')} /></>}</td>
                </tr>
              ))}
            </Table>
            {snapshots.length === 0 && <p className={s.hint}>{t('providers.balances.empty')}</p>}
            {manualOnly.length > 0 && <p className={s.hint}>{t('providers.balances.manualOnly', { providers: manualOnly.map(p => name(p)).join(', ') })}</p>}
          </>
        )}
      </Resource>
    </section>
  );
}

export default function ProviderPayablesTab({ capabilities }) {
  const t = useTranslations('financeCenter');
  const payables = useResource(`${API}/provider-payables`);
  return (
    <div className={s.stack}>
      <p className={s.notice}>{t('providers.notice')}</p>
      <Resource resource={payables}>
        {data => (
          <>
            <Summary data={data} onRefresh={payables.reload} />
            <Matching groups={data.matching || []} />
          </>
        )}
      </Resource>
      <Balances canAttest={capabilities.can.attest} accounts={(payables.data && payables.data.rows) || []} onChanged={payables.reload} />
      <Charges canAttest={capabilities.can.attest} accounts={(payables.data && payables.data.rows) || []} onChanged={payables.reload} />
    </div>
  );
}
