'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, Box, Monitor, Play, Power, RotateCcw, Server } from 'lucide-react';
import { Panel, ResourceNotice, Tabs, usePublicData } from './shared';
import s from '../below-catalog.module.css';

export default function OsPanel() {
  const t = useTranslations('belowCatalog');
  const remote = usePublicData('/api/public/os-images.json');
  const [tab, setTab] = useState('windows'), [selected, setSelected] = useState('');
  const [running, setRunning] = useState(true), [logs, setLogs] = useState([]);
  const images = tab === 'apps' ? [{ slug: 'docker-demo', name: 'Docker', preview: true }, { slug: 'wordpress-demo', name: 'WordPress', preview: true }]
    : (remote.data?.images || []).filter(image => /windows/i.test(image.family || image.name) === (tab === 'windows'));
  const os = images.find(image => image.slug === selected) || images[0];
  function act(action) {
    setRunning(action !== 'stop');
    setLogs(list => [t('demoLog', { action: t(`action_${action}`), os: os?.name || '—' }), ...list].slice(0, 5));
  }
  return <Panel id="os_control_panel" Icon={Monitor}>
    <div className={s.twoColumns}><div className={s.stack}>
      <Tabs options={['windows', 'linux', 'apps'].map(key => [key, t(`osTab_${key}`)])} value={tab} onChange={setTab} label={t('osCategories')} />
      {tab !== 'apps' && <ResourceNotice resource={remote} />}
      <div className={s.osGrid}>{images.map(image => <button key={image.slug} type="button" aria-pressed={os?.slug === image.slug} onClick={() => setSelected(image.slug)}>{tab === 'apps' ? <Box size={24} /> : tab === 'windows' ? <Monitor size={24} /> : <Server size={24} />}<strong>{image.name}</strong><span>{image.preview ? t('appPreview') : [image.version, image.arch].filter(Boolean).join(' · ')}</span></button>)}</div>
      {remote.data && !images.length && <p className={s.note}>{t('noOs')}</p>}<p className={s.note}>{t(tab === 'apps' ? 'appNote' : 'osNote')}</p>
    </div><div className={s.console} data-demo-panel>
      <div className={s.consoleHeading}><span className={s.simulation}>{t('demoPanel')}</span><span data-demo-status>{running ? 'RUNNING' : 'STOPPED'}</span></div>
      <h3>demo.nodekpt.local</h3><p>{t('selectedOs')}: <strong>{os?.name || '—'}</strong></p><p className={s.consoleNote}>{t('demoNote')}</p>
      <div className={s.buttonRow}>{[['start', Play], ['stop', Power], ['restart', RotateCcw], ['reinstall', Monitor]].map(([action, Icon]) => <button type="button" key={action} onClick={() => act(action)} disabled={!os}><Icon size={15} />{t(`action_${action}`)}</button>)}</div>
      <ol className={s.logs} aria-live="polite">{logs.length ? logs.map((line, index) => <li key={index}>$ {line}</li>) : <li>$ {t('demoReady')}</li>}</ol>
      <Link className={s.consoleLink} href="/docs/buyer">{t('buyerGuide')}<ArrowRight size={15} /></Link>
    </div></div>
  </Panel>;
}
