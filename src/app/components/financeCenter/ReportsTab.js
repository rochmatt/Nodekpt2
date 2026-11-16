'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { API, Field, Resource, query, s, useFormatters, useResource } from './shared';

const TYPES = ['PAYMENT', 'REFUND', 'PAYOUT', 'COMMISSION', 'BONUS', 'TOPUP', 'AFFILIATE_COMMISSION', 'AFFILIATE_FEE'];

function ReportCard({ report, runs }) {
  const t = useTranslations('financeCenter');
  const f = useFormatters();
  const [params, setParams] = useState({});
  const set = (key, value) => setParams(prev => ({ ...prev, [key]: value }));
  const needsRun = report.params.includes('runId');
  const blocked = !report.available || (needsRun && !params.runId);
  const link = format => `${API}/reports/${report.kind}${query({ ...params, format })}`;
  const title = t(`reports.kind.${report.kind}.title`);
  return (
    <li className={s.section}>
      <h3 className={s.h2}>{title}</h3>
      <p className={s.hint}>{t(`reports.kind.${report.kind}.description`)}</p>
      {report.params.length > 0 && (
        <div className={s.row}>
          {report.params.includes('runId') && (
            <Field label={t('reports.param.runId')} grow>
              <select className={s.input} value={params.runId || ''} onChange={e => set('runId', e.target.value)}>
                <option value="">—</option>
                {runs.map(r => <option key={r.id} value={r.id}>{f.date(r.windowFrom)} → {f.date(r.windowTo)}</option>)}
              </select>
            </Field>
          )}
          {report.params.includes('type') && <Field label={t('explorer.field.type')}><select className={s.input} value={params.type || ''} onChange={e => set('type', e.target.value)}><option value="">{t('common.all')}</option>{TYPES.map(x => <option key={x} value={x}>{t(`explorer.type.${x}`)}</option>)}</select></Field>}
          {report.params.includes('status') && <Field label={t('explorer.field.status')}><select className={s.input} value={params.status || ''} onChange={e => set('status', e.target.value)}><option value="">{t('common.all')}</option>{['PENDING', 'SUCCESS', 'FAILED'].map(x => <option key={x} value={x}>{t(`explorer.txStatus.${x}`)}</option>)}</select></Field>}
          {report.params.includes('gateway') && <Field label={t('explorer.field.gateway')}><input className={s.input} value={params.gateway || ''} onChange={e => set('gateway', e.target.value)} placeholder="ipaymu" /></Field>}
          {report.params.includes('from') && <Field label={t('common.from')}><input className={s.input} type="date" value={params.from || ''} onChange={e => set('from', e.target.value)} /></Field>}
          {report.params.includes('to') && <Field label={t('common.to')}><input className={s.input} type="date" value={params.to || ''} onChange={e => set('to', e.target.value)} /></Field>}
          {report.params.includes('q') && <Field label={t('explorer.search')} grow><input className={s.input} value={params.q || ''} onChange={e => set('q', e.target.value)} maxLength={100} /></Field>}
        </div>
      )}
      {!report.available && <p className={s.notice} data-tone="warn">{t('reports.notAllowed')}</p>}
      <div className={s.row}>
        {blocked
          ? <><span className={`${s.btn} ${s.btnPrimary}`} aria-disabled="true" style={{ opacity: .55 }}>{t('reports.csv')}</span><span className={s.btn} aria-disabled="true" style={{ opacity: .55 }}>{t('reports.xlsx')}</span></>
          : <><a className={`${s.btn} ${s.btnPrimary}`} href={link('csv')} download>{t('reports.csv')}</a><a className={s.btn} href={link('xlsx')} download>{t('reports.xlsx')}</a></>}
      </div>
    </li>
  );
}

export default function ReportsTab({ capabilities }) {
  const t = useTranslations('financeCenter');
  const runs = useResource(`${API}/reconciliation/runs?pageSize=50`);
  return (
    <div className={s.stack}>
      <p className={s.notice}>{t('reports.notice')}</p>
      <Resource resource={runs}>
        {({ runs: list }) => (
          <ul className={s.stack} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {capabilities.reports.map(report => <ReportCard key={report.kind} report={report} runs={list} />)}
          </ul>
        )}
      </Resource>
    </div>
  );
}
