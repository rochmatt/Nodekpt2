'use client';

import { createContext, useContext, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useDesignEditor } from './DesignEditorContext';
import s from './home-page-scale.module.css';

const ScaleContext = createContext(null);
const storageKey = 'nodekpt_page_scale';
const changeEvent = 'nodekpt:page-scale';
const defaultScale = 90;
let fallbackScale = defaultScale;

function readScale() {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored === null) return fallbackScale;
    const value = Number(stored);
    return value >= 75 && value <= 115 && value % 5 === 0 ? value : defaultScale;
  } catch {
    return fallbackScale;
  }
}

function subscribe(notify) {
  const onStorage = event => {
    if (event.key === storageKey || event.key === null) {
      fallbackScale = defaultScale;
      notify();
    }
  };
  window.addEventListener(changeEvent, notify);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener('storage', onStorage);
  };
}

function changeScale(value) {
  if (value < 75 || value > 115 || value % 5 !== 0) return;
  fallbackScale = value;
  try { window.localStorage.setItem(storageKey, String(value)); } catch { /* Keep the current tab usable without storage. */ }
  window.dispatchEvent(new Event(changeEvent));
}

// The homepage keeps its display scale; controls require the editor context.
export default function HomePageScale({ children }) {
  const scale = useSyncExternalStore(subscribe, readScale, () => defaultScale);
  return <ScaleContext.Provider value={{ scale, changeScale }}>
    <div className={s.page} data-page-scale={scale} style={{ zoom: `${scale}%`, '--ui-page-scale': scale / 100 }}>{children}</div>
    <PageScaleControls floating />
  </ScaleContext.Provider>;
}

export function PageScaleControls({ floating = false }) {
  const editing = useDesignEditor();
  const value = useContext(ScaleContext);
  const t = useTranslations('pageScale');
  if (!editing || !value) return null;
  const { scale, changeScale } = value;
  if (!floating) return <div className={s.presets} role="group" aria-label={t('label')} data-page-scale-presets>
    <ZoomIn size={15} aria-hidden="true" />
    {[80, 85, 90, 100].map(preset => <button key={preset} type="button" aria-pressed={scale === preset}
      title={preset === 90 ? t('recommended') : `${preset}%`} onClick={() => changeScale(preset)}>{preset}%</button>)}
  </div>;
  return <aside className={s.dock} aria-label={t('label')} data-page-scale-dock>
    <div className={s.current}><Maximize2 size={16} aria-hidden="true" /><span>{t('shortLabel')}</span><output aria-live="polite">{scale}%</output></div>
    <button type="button" onClick={() => changeScale(Math.max(75, scale - 5))} disabled={scale <= 75} aria-label={t('decrease')} title={t('decrease')}><ZoomOut size={17} /></button>
    <button className={s.toggle} type="button" onClick={() => changeScale(scale === 90 ? 100 : 90)} aria-label={t('set', { value: scale === 90 ? 100 : 90 })}>{scale === 90 ? '100%' : '90%'}</button>
    <button type="button" onClick={() => changeScale(Math.min(115, scale + 5))} disabled={scale >= 115} aria-label={t('increase')} title={t('increase')}><ZoomIn size={17} /></button>
    {scale !== 90 && <button type="button" onClick={() => changeScale(90)} aria-label={t('reset')} title={t('reset')}><RotateCcw size={16} /></button>}
  </aside>;
}
