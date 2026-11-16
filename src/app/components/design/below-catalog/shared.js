'use client';
import { previewFetch } from '@/preview/api.mjs';


import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import s from '../below-catalog.module.css';

export const API_BASE = '';
export function usePublicData(path, interval = 0) {
  const [version, setVersion] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    let active = true, pending = false;
    const controller = new AbortController();
    const load = async () => {
      if (pending) return;
      pending = true;
      try {
        const r = await previewFetch(API_BASE + path, { credentials: 'include', cache: 'no-store', signal: controller.signal });
        if (!r.ok) throw Error('Unavailable');
        const data = await r.json();
        if (active) setSnapshot({ path, data, error: false });
      } catch (error) {
        if (active && error.name !== 'AbortError') setSnapshot({ path, data: null, error: true });
      } finally { pending = false; }
    };
    load();
    const timer = interval ? setInterval(() => { if (!document.hidden) load(); }, interval) : null;
    return () => { active = false; controller.abort(); if (timer) clearInterval(timer); };
  }, [path, version, interval]);
  return { data: snapshot?.path === path ? snapshot.data : null, error: snapshot?.path === path && snapshot.error, retry: () => setVersion(v => v + 1) };
}

export function ResourceNotice({ resource }) {
  const t = useTranslations('belowCatalog');
  if (resource.data) return null;
  return <div className={s.notice} role={resource.error ? 'alert' : 'status'}>{t(resource.error ? 'loadError' : 'loading')}{resource.error && <button type="button" className={s.textButton} onClick={resource.retry}>{t('retry')}</button>}</div>;
}

export function Panel({ id, Icon, children }) {
  const t = useTranslations('belowCatalog');
  return <section className={s.panel} data-below-panel={id}>
    <div className={s.panelHeading}><span className={s.icon}><Icon size={24} /></span><div><span className={s.eyebrow}>{t(`badge_${id}`)}</span><h2>{t(`title_${id}`)}</h2><p>{t(`description_${id}`)}</p></div></div>
    {children}
  </section>;
}

export function OfferPrice({ offer }) {
  const t = useTranslations('belowCatalog');
  const locale = useLocale();
  if (!offer) return '—';
  return <span>Rp {offer.amount.toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB')} <small>{t(`billing_${offer.billing}`)}</small></span>;
}

export function Tabs({ options, value, onChange, label }) {
  return <div className={s.tabs} role="group" aria-label={label}>{options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}</div>;
}
