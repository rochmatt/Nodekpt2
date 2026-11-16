'use client';
import { previewFetch } from '@/preview/api.mjs';


import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Activity, ArrowRight, Globe, RefreshCw } from 'lucide-react';
import { API_BASE, Panel, ResourceNotice, usePublicData } from './shared';
import s from '../below-catalog.module.css';

export default function Network({ locations }) {
  const t = useTranslations('belowCatalog');
  const locale = useLocale();
  const remote = usePublicData('/api/public/nodes/uptime?window=30d', 60000);
  const [selected, setSelected] = useState('');
  const [test, setTest] = useState(null);
  const [read, setRead] = useState(0), [write, setWrite] = useState(0);
  const nodes = remote.data?.nodes || [];
  const node = nodes.find(n => n.id === selected) || nodes[0];
  async function measure() {
    setTest({ loading: true });
    try {
      const samples = [];
      for (let i = 0; i < 3; i++) {
        const start = performance.now();
        const r = await previewFetch(API_BASE + '/api/health', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
        if (!r.ok) throw Error('Unavailable');
        await r.text(); samples.push(performance.now() - start);
      }
      setTest({ ms: Math.round(samples.reduce((a, b) => a + b, 0) / samples.length), samples: samples.map(Math.round) });
    } catch { setTest({ error: true }); }
  }
  const series = (node?.sparkline || []).filter(p => Number.isFinite(p.pct));
  const line = series.map((p, i) => `${i ? 'L' : 'M'}${i * 280 / Math.max(1, series.length - 1)},${75 - p.pct * .7}`).join(' ');
  return <Panel id="network_benchmark" Icon={Globe}>
    <div className={s.twoColumns}>
      <div className={s.stack}><ResourceNotice resource={remote} />
        {nodes.length > 0 && <label>{t('publishedNode')}<select value={node?.id || ''} onChange={e => setSelected(e.target.value)}>{nodes.map(n => <option key={n.id} value={n.id}>{n.location || 'Global'} · {n.seller?.name} · {n.label}</option>)}</select></label>}
        <div className={s.metrics}>{[['status', node ? t(`status_${node.currentStatus}`) : '—'], ['uptime', node?.uptimePct == null ? '—' : `${node.uptimePct.toFixed(2)}%`], ['monitorLatency', node?.avgLatencyMs == null ? '—' : `${Math.round(node.avgLatencyMs)} ms`]].map(([key, value]) => <div key={key}><span>{t(key)}</span><strong>{value}</strong></div>)}</div>
        {series.length > 0 ? <svg className={s.sparkline} viewBox="0 0 280 85" role="img" aria-label={t('uptimeChart')}><path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" /></svg> : <p className={s.note}>{t('noPublishedMonitor')}</p>}
        <div className={s.tags}>{locations.slice(0, 12).map((loc, i) => <span key={loc.code || i}>{loc.label || loc.name || String(loc)}</span>)}</div>
        <p className={s.note}>{t('monitorNote')}</p><div className={s.buttonRow}><button type="button" className={s.secondary} onClick={remote.retry}><RefreshCw size={15} />{t('refreshMonitor')}</button><Link className={s.textLink} href="/status/network">{t('networkStatus')}<ArrowRight size={15} /></Link></div>
      </div>
      <div className={s.stack}>
        <div className={s.card}><h3><Activity size={18} /> {t('connectionTest')}</h3><p className={s.note}>{t('connectionNote')}</p><button type="button" className={s.action} disabled={test?.loading} onClick={measure}>{t(test?.loading ? 'measuring' : 'runTest')}</button>
          <p role="status" data-connection-result>{test?.error ? t('connectionError') : test?.ms != null ? t('connectionResult', { ms: test.ms }) : t('connectionReady')}</p>{test?.samples && <p className={s.note}>{test.samples.join(' / ')} ms</p>}
        </div>
        <div className={s.card} data-nvme-simulation><span className={s.simulation}>{t('simulation')}</span><h3>{t('nvmeTitle')}</h3><p className={s.note}>{t('nvmeNote')}</p>
          {[[read, setRead, 'read'], [write, setWrite, 'write']].map(([value, setter, key]) => <label key={key} className={s.benchmarkRow}>{t(key)} · {value.toLocaleString(locale)} MB/s<input type="range" min="0" max="10000" step="100" value={value} onChange={e => setter(Number(e.target.value))} /><span className={s.meter}><span style={{ width: `${value / 100}%` }} /></span></label>)}
          <button type="button" className={s.textButton} onClick={() => { setRead(7000); setWrite(5000); }}>{t('sampleBenchmark')}</button>
        </div>
      </div>
    </div>
  </Panel>;
}
