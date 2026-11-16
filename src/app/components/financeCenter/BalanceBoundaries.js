'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../../lib/api';
import { useAuth } from '../AuthProvider';
import { AttestationRow } from './SafeWithdrawalTab';
import { API, Chip, ErrorNote, Field, NumberFormatField, Resource, Table, query, s, useAction, useFormatters, useResource } from './shared';

function Boundary({ boundary, name, canAttest, onDone }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const { user } = useAuth();
  const [form, setForm] = useState({ amount: '', locale: 'plain', evidenceRef: '', note: '' });
  const action = useAction();
  const set = patch => { setForm(value => ({ ...value, ...patch })); action.reset(); };
  const submit = async event => {
    event.preventDefault();
    const result = await action.run(() => api.post(`${API}/attestations`, {
      ...form, amount: form.amount.trim(), evidenceRef: form.evidenceRef.trim(),
      kind: 'GATEWAY_AVAILABLE_BALANCE', asOf: boundary.asOf,
    }));
    if (result) { setForm({ ...form, amount: '', evidenceRef: '', note: '' }); onDone(); }
  };
  return <section className={s.section}>
    <h4 className={s.h3}>{t(`recon.balances.${name}`)} — {f.date(boundary.asOf)} WIB</h4>
    <p><Chip status={boundary.status} label={boundary.status === 'MISSING' ? t('recon.balances.missing') : t(`safe.attStatus.${boundary.status}`)} /></p>
    {canAttest && <form className={s.stack} onSubmit={submit}>
      <div className={s.row}>
        <Field label={t('safe.amountField')}><input className={s.input} required inputMode="decimal" value={form.amount} onChange={e => set({ amount: e.target.value })} /></Field>
        <NumberFormatField value={form.locale} onChange={locale => set({ locale })} />
        <Field label={t('safe.evidenceField')} grow><input className={s.input} required minLength={8} maxLength={300} value={form.evidenceRef} onChange={e => set({ evidenceRef: e.target.value })} placeholder={t('safe.evidencePlaceholder')} /></Field>
      </div>
      <Field label={t('safe.noteField')}><input className={s.input} maxLength={500} value={form.note} onChange={e => set({ note: e.target.value })} /></Field>
      <div><button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={action.busy}>{action.busy ? t('common.working') : t('safe.enterSubmit')}</button></div>
      <ErrorNote error={action.error} />
      {action.result && <p className={s.notice} role="status">{t('safe.entered')}</p>}
    </form>}
    {boundary.items.length > 0 && <Table head={[['kind', t('safe.kindField')], ['amount', t('safe.amountCol'), true], ['asOf', t('safe.asOf')], ['status', t('safe.statusCol')], ['evidence', t('safe.evidenceCol')], ['maker', t('recon.balances.maker')], ['checker', t('recon.balances.checker')], ['actions', '']]}>
      {boundary.items.map(item => <AttestationRow key={item.id} item={item} me={user?.id} canAttest={canAttest} onDecided={onDone} />)}
    </Table>}
  </section>;
}

export default function BalanceBoundaries({ range, canAttest }) {
  const t = useTranslations('financeCenter');
  const resource = useResource(`${API}/reconciliation/balances${query(range)}`);
  return <section className={s.stack}>
    <h3 className={s.h2}>{t('recon.balances.title')}</h3>
    <p className={s.hint}>{t('recon.balances.hint')}</p>
    <Resource resource={resource}>{data => <>
      <Boundary boundary={data.opening} name="opening" canAttest={canAttest} onDone={resource.reload} />
      <Boundary boundary={data.closing} name="closing" canAttest={canAttest} onDone={resource.reload} />
    </>}</Resource>
  </section>;
}
