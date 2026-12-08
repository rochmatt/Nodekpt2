'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp, Check, ExternalLink, Eye, History, LayoutGrid, Monitor, Palette, RotateCcw, Save, Smartphone, Upload, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../components/AuthProvider';
import CharacterControls from '../../components/design/CharacterControls';
import MobileDesignControls from '../../components/design/MobileDesignControls';
import { useImageCrop } from '../../components/ImageCropDialog';
import s from './studio.module.css';

const clone = v => structuredClone(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export default function SiteDesignStudio() {
  const t = useTranslations('siteDesign');
  const locale = useLocale();
  const { hasPermission } = useAuth();
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [config, setConfig] = useState(null);
  const [tab, setTab] = useState('design');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [viewport, setViewport] = useState('desktop');
  const [device, setDevice] = useState('desktop');
  const [previewSurface, setPreviewSurface] = useState('home');
  const [previewRefresh, setPreviewRefresh] = useState(0);
  const [appliedPreview, setAppliedPreview] = useState(null);
  const [proof, setProof] = useState(null);
  const [previewFocus, setPreviewFocus] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [availableWidth, setAvailableWidth] = useState(800);
  const [cropDialog, cropFile] = useImageCrop();
  const frame = useRef(null);
  const previewHost = useRef(null);
  const modal = useRef(null);
  const current = useRef(null);
  const dirty = !!data && !!config && !same(config, data.state.draft);
  const canWrite = hasPermission('settings.write');
  // Each iframe navigation has its own channel, so a departing frame cannot
  // acknowledge a newer surface or saved revision.
  const channel = `${previewSurface}:${data?.state.revision}:${previewRefresh}`;
  const requestId = JSON.stringify([channel, config]);
  const previewUrl = `/design-preview?surface=${previewSurface}&bridge=${encodeURIComponent(channel)}`;
  current.current = { revision: data?.state.revision, dirty, channel, requestId, config };

  function adopt(result) { setData(result); setConfig(clone(result.state.draft)); setProof(null); }
  async function reload() {
    setBusy(true); setError('');
    try { adopt(await api.get('/api/admin/site-design')); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    let active = true;
    api.get('/api/admin/site-design').then(r => { if (active) adopt(r); }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!confirm) return;
    const previous = document.activeElement;
    modal.current?.querySelector('button')?.focus();
    return () => previous?.focus?.();
  }, [confirm]);
  useEffect(() => {
    const node = previewHost.current;
    if (!node) return;
    const observer = new ResizeObserver(entries => setAvailableWidth(entries[0].contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, [data]);
  useEffect(() => {
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const snapshot = current.current;
      if (event.data?.channel !== snapshot.channel) return;
      if (event.data.type === 'nodekpt-design-preview-ready') {
        event.source.postMessage({ ...snapshot, type: 'nodekpt-design-preview-update' }, window.location.origin);
      } else if (event.data.type === 'nodekpt-design-preview-applied' && event.data.requestId === snapshot.requestId) {
        setAppliedPreview(snapshot.requestId);
        if (!snapshot.dirty && event.data.revision === snapshot.revision && typeof event.data.receipt === 'string') {
          setProof({ receipt: event.data.receipt, revision: event.data.revision, requestId: snapshot.requestId });
        }
      }
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  useEffect(() => {
    if (!config) return;
    frame.current?.contentWindow?.postMessage({ type: 'nodekpt-design-preview-update', channel, requestId, revision: data.state.revision, config }, window.location.origin);
  }, [config, channel, requestId, data?.state.revision]);

  useEffect(() => {
    const selectors = { serviceHub: '[data-service-hub-model]', products: '#products', footer: 'footer', belowCatalog: '[data-below-catalog]', extended: '[data-section=benefits]', hero: '[data-hero-model]' };
    if (!selectors[previewFocus] || appliedPreview !== requestId) return;
    const win = frame.current?.contentWindow;
    const section = frame.current?.contentDocument?.querySelector(selectors[previewFocus]);
    if (section) {
      const target = section.closest('[data-service-hub-shell]') || section;
      const header = frame.current.contentDocument.querySelector('header');
      const offset = header && ['fixed', 'sticky'].includes(win.getComputedStyle(header).position) ? header.getBoundingClientRect().height : 0;
      win.scrollTo({ top: win.scrollY + target.getBoundingClientRect().top - offset - 12 });
    }
    setPreviewFocus(null);
  }, [previewFocus, appliedPreview, requestId]);


  function update(key, value) { setConfig(c => ({ ...c, [key]: value })); setProof(null); }
  async function save() {
    if (!dirty) return data.state;
    const result = await api.post('/api/admin/site-design/draft', { expectedRevision: data.state.revision, config });
    setData(d => ({ ...d, state: result.state })); setConfig(clone(result.state.draft)); setProof(null);
    return result.state;
  }
  async function run(fn) {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(e.message); addToast(e.message, 'error'); }
    finally { setBusy(false); }
  }
  function preview() {
    setProof(null);
    setPreviewRefresh(n => n + 1);
  }
  async function publish() {
    const r = await api.post('/api/admin/site-design/publish', { expectedRevision: data.state.revision, receipt: proof?.receipt });
    setData(d => ({ ...d, state: r.state })); setProof(null); setConfirm(false); addToast(t('publishedToast'));
  }
  async function restore(historyId) {
    const r = await api.post('/api/admin/site-design/restore', { expectedRevision: data.state.revision, historyId });
    setData(d => ({ ...d, state: r.state })); setConfig(clone(r.state.draft)); setProof(null); setTab('design'); addToast(t('restoredToast'));
  }
  function sectionMove(index, delta) {
    const list = config.sections.slice(); const next = index + delta;
    if (next < 0 || next >= list.length) return;
    [list[index], list[next]] = [list[next], list[index]]; update('sections', list);
  }
  async function imageUpload(kind, picked) {
    // Fallback card thumbnails follow the same 16:10 product-image standard.
    const file = picked && await cropFile(picked);
    if (!file) return;
    const form = new FormData(); form.append('file', file);
    const r = await api.post('/api/admin/site-design/image', form);
    update('images', { ...config.images, [kind]: r.url });
  }
  const fmtDate = at => at ? new Date(at).toLocaleString(locale === 'en' ? 'en-GB' : 'id-ID', { timeZone: 'Asia/Bangkok' }) : t('initialVersion');
  const marketplaceModel = config?.marketplaceCardStyle === 'inherit' ? config?.desktopCardStyle : config?.marketplaceCardStyle;
  const marketplaceHasImages = !['style1', 'style3', 'style4'].includes(marketplaceModel);
  function optionLabel(key, value) {
    if (!key.startsWith('marketplace')) return t(`option_${key}_${value}`);
    if (value === 'inherit') return t('marketplaceInherit');
    if (value === 'classic') return t('marketplaceClassic');
    if (key === 'marketplaceCardStyle' && value === 'ryusan') return t('marketplacePrevious');
    const sharedKey = { marketplaceCardStyle: 'desktopCardStyle', marketplaceColumns: 'desktopColumns', marketplaceMobileCardStyle: 'mobileCardStyle' }[key] || key;
    return t(`option_${sharedKey}_${value}`);
  }
  const select = key => <label className={s.field} key={key}><span>{t(key)}</span>
    <select name={key} value={config[key]} onChange={e => { update(key, ['radius', 'mobileColumns', 'desktopColumns', 'marketplaceColumns'].includes(key) && /^\d+$/.test(e.target.value) ? Number(e.target.value) : e.target.value); if (key.startsWith('marketplace')) { setPreviewSurface('marketplace'); setViewport(key.includes('Mobile') ? 'mobile' : 'desktop'); } if (key === 'mobileCardStyle') setViewport('mobile'); if (['desktopCardStyle', 'desktopColumns'].includes(key)) { setViewport('desktop'); setPreviewFocus('products'); setPreviewSurface('home'); } if (['discountStyle', 'extendedSectionStyle', 'belowCatalogStyle', 'footerStyle', 'divider'].includes(key)) { setPreviewSurface('home'); setViewport('desktop'); setPreviewFocus(({ discountStyle: 'products', extendedSectionStyle: 'extended', belowCatalogStyle: 'belowCatalog', footerStyle: 'footer', divider: 'hero' })[key]); } if (key === 'belowCatalogStyle' && !config.sections.includes('products')) setConfig(c => ({ ...c, sections: [...c.sections, 'products'] })); if (key === 'proxyCardStyle') { setPreviewSurface('proxy'); setViewport('desktop'); } if (key === 'serviceHubModel') { setViewport('desktop'); setPreviewFocus('serviceHub'); setPreviewSurface('home'); if (!config.sections.includes('categories')) setConfig(c => ({ ...c, sections: ['categories', ...c.sections] })); } }} disabled={!canWrite || busy || (key === 'marketplaceImageSource' && !marketplaceHasImages)}>
      {!data.options[key].includes(config[key]) && <option value={config[key]}>{optionLabel(key, config[key])}</option>}
      {data.options[key].map(v => <option value={v} key={v}>{optionLabel(key, v)}</option>)}
    </select>{key === 'heroModel' && <small className={s.hint}>{t(data.options.heroModel.includes(config.heroModel) ? `heroModelHelp_${config.heroModel}` : 'heroModelHelp_legacy')}</small>}</label>;
  const toggle = key => <label className={s.toggle} key={key}><span>{t(key)}</span><input type="checkbox" checked={config[key]} onChange={e => update(key, e.target.checked)} disabled={!canWrite || busy} /></label>;
  if (!data || !config) return <div className={s.loading}>{error || t('loading')}{error && <button onClick={reload}>{t('reload')}</button>}</div>;
  const repositoryCardSelected = (config.desktopCardStyle || 'inherit') !== 'inherit';
  const width = viewport === 'mobile' ? 390 : 1280;
  const scale = Math.min(1, Math.max(0.15, (availableWidth - 32) / width));
  const reviewed = proof?.requestId === requestId && proof?.revision === data.state.revision && !dirty;
  const previewApplied = appliedPreview === requestId;
  const selectionMissing = config.mobileProductSource === 'selected' && !config.mobileProductKeys?.length;
  return <div className={s.studio}>{cropDialog}
    <header className={s.top}>
      <div><span className={s.kicker}>NODEKPT / DESIGN STUDIO</span><h1>{t('title')}</h1><p>{t('intro')}</p></div>
      <div className={s.actions}>
        <button type="button" onClick={() => run(async () => { await save(); addToast(t('savedToast')); })} disabled={busy || !dirty || !canWrite || selectionMissing}><Save size={15} />{t('saveDraft')}</button>
        <button type="button" onClick={preview} disabled={busy} className={s.previewButton}><RotateCcw size={16} />{t('refreshPreview')}</button>
        <button type="button" className={s.publishButton} onClick={() => setConfirm(true)} disabled={busy || !reviewed || !canWrite}><Check size={16} />{t('publish')}</button>
      </div>
    </header>
    <div className={s.status}>
      <span><i className={dirty ? s.unsaved : ''} />{dirty ? t('unsaved') : t('draftSaved', { n: data.state.revision })}</span>
      <span>{t('liveVersion')}: {t(`option_template_${data.state.published.template}`)} · {fmtDate(data.state.publishedAt)}</span>
      <Link href="/" target="_blank">{t('visitSite')}<ExternalLink size={13} /></Link>
    </div>
    {error && <div role="alert" className={s.error}>{error}<button type="button" onClick={reload} disabled={busy}>{t('reload')}</button></div>}
    <div className={s.workspace}>
      <aside className={s.editor}>
        <div className={s.tabs} role="tablist" aria-label={t('settingsTabs')}>
          {[[Palette, 'design'], [LayoutGrid, 'marketplace'], [History, 'history']].map(([Icon, key]) => <button type="button" role="tab" aria-selected={tab === key} key={key} onClick={() => { setTab(key); if (key !== 'history') { setPreviewSurface(key === 'marketplace' ? 'marketplace' : 'home'); setProof(null); } }}><Icon size={16} /><span>{t(`tab_${key}`)}</span></button>)}
        </div>
        <div className={s.controls}>
          {(tab === 'design' || tab === 'marketplace') && <>
            <div className={s.devicePicker} role="group" aria-label={t('appearanceDevice')}>
              {[['desktop', Monitor], ['mobile', Smartphone]].map(([key, Icon]) => <button type="button" key={key} aria-pressed={device === key} onClick={() => { setDevice(key); setViewport(key); frame.current?.contentWindow?.scrollTo(0, 0); }}><Icon size={17} />{t(key === 'mobile' ? 'deviceMobile' : 'desktop')}</button>)}
            </div>
            <p className={s.hint}>{t(tab === 'marketplace' ? 'marketplaceHelp' : device === 'mobile' ? 'mobileLayoutHelp' : 'desktopLayoutHelp')}</p>
            {tab === 'design' && select('template')}
          </>}
          {tab === 'marketplace' && <section aria-label={t('marketplaceTitle')}>
            <h2>{t('marketplaceTitle')}</h2>
            {device === 'desktop' ? <>
              {['marketplaceCardStyle', 'marketplaceColumns', 'marketplaceImageSource'].map(select)}
              <p className={s.hint}>{t('marketplaceColumnsHelp')}</p>
              <p className={s.hint}>{t(marketplaceHasImages ? 'marketplaceImagesHelp' : 'marketplaceNoImagesHelp')}</p>
            </> : <>
              {select('marketplaceMobileCardStyle')}
              <p className={s.hint}>{t('marketplaceMobileColumnsHelp')}</p>
            </>}
            <p className={s.hint}>{t('marketplaceSaveHelp')}</p>
            <Link href="/marketplace" target="_blank">{t('marketplaceOpen')} <ExternalLink size={13} /></Link>
          </section>}
          {tab === 'design' && device === 'desktop' && <>
            <h2>{t('general')}</h2>{['accent', 'theme'].map(select)}
            <h2>{t('serviceHubTitle')}</h2>{select('serviceHubModel')}<p className={s.hint}>{t('serviceHubHelp')}</p>
            <h2>{t('hero')}</h2>{['heroBackdrop', 'heroModel', 'heroVisual'].map(select)}
            {config.heroVisual === 'character' && <CharacterControls config={config} defaults={data.defaults} limit={data.limits.characters} disabled={!canWrite || busy} run={run} onChange={patch => { setConfig(c => ({ ...c, ...patch })); setProof(null); }} />}{select('divider')}
            {!data.options.heroModel.includes(config.heroModel) && <><h2>{t('heroText')}</h2><p className={s.hint}>{t('heroTextHelp')}</p>
            {['id', 'en'].map(lang => <div key={lang} className={s.copyFields}><b>{lang === 'id' ? 'Bahasa Indonesia' : 'English'}</b>
              {['title', 'subtitle'].map(key => <label className={s.field} key={key}><span>{t(`copy_${key}`)}</span><textarea rows={key === 'title' ? 2 : 3} maxLength={key === 'title' ? 120 : 320} value={config.heroCopy[lang][key]} disabled={!canWrite || busy} onChange={e => update('heroCopy', { ...config.heroCopy, [lang]: { ...config.heroCopy[lang], [key]: e.target.value } })} /></label>)}
            </div>)}</>}
            <p className={s.hint}>{t('sharedContentHelp')} <Link href="/admin/site-content">{t('sharedContent')}</Link></p>
          </>}
          {tab === 'design' && device === 'desktop' && <>
            <h2>{t('cardsTitle')}</h2>{select('desktopCardStyle')}
            {select('discountStyle')}{select('proxyCardStyle')}<p className={s.hint}>{t('repositoryUpdateHelp')}</p>
            {select('desktopColumns')}<p className={s.hint}>{t('desktopColumnsHelp')}</p>
            {config.desktopColumns !== 'auto' && config.template !== 'studio' && <p role="status" className={s.hint}>{t('desktopColumnsNeedsStudio')}</p>}
            {!repositoryCardSelected && select('cardStyle')}
            {config.desktopCardStyle === 'style1' && select('cardAccent')}
            {config.desktopCardStyle !== 'ryusan' && select('radius')}
            {!repositoryCardSelected && <>{select('thumbRatio')}{toggle('thumbnails')}</>}
            {toggle('showOrderButton')}
            {!repositoryCardSelected && ['showSpecs', 'showSold'].map(toggle)}
            <p className={s.hint}>{t(repositoryCardSelected ? 'repositoryCardsHelp' : 'cardsHelp')}</p>
            {repositoryCardSelected && config.template !== 'studio' && <p role="status" className={s.hint}>{t('repositoryCardsNeedsStudio')}</p>}

          </>}
          {tab === 'design' && device === 'mobile' && <>
          {config.mobileCardStyle === 'inherit' && select('mobileColumns')}
          <MobileDesignControls config={config} disabled={!canWrite || busy} onChange={patch => {
            setConfig(c => ({ ...c, ...patch })); setProof(null); setViewport('mobile');
            if ('mobileQuickMenu' in patch) { setPreviewSurface('home'); setPreviewFocus(null); frame.current?.contentWindow?.scrollTo(0, 0); }
            if ('mobileHeaderStyle' in patch) frame.current?.contentWindow?.scrollTo(0, 0);
            if ('mobileProductCount' in patch || 'mobileMoreStyle' in patch || 'mobileProductSource' in patch || 'mobileProductCategories' in patch || 'mobileProductKeys' in patch) { setPreviewSurface('home'); setPreviewFocus('products'); }
            if (['mobileDiscountStyle', 'mobileImageSource', 'mobileThumbnailFit', 'mobileThumbnailRatio'].some(key => key in patch)) { setPreviewSurface('home'); setPreviewFocus('products'); }
          }} /></>}
          {tab === 'design' && device === 'desktop' && <>
            <h2>{t('sectionsTitle')}</h2>{['belowCatalogStyle', 'extendedSectionStyle', 'footerStyle'].map(select)}<p className={s.hint}>{t('sectionsHelp')}</p>
            {config.sections.map((key, index) => <div className={s.sectionRow} key={key}><span>{index + 1}. {t(`section_${key}`)}</span><div>
              <button type="button" aria-label={t('moveUp')} disabled={index === 0 || busy || !canWrite} onClick={() => sectionMove(index, -1)}><ArrowUp size={14} /></button>
              <button type="button" aria-label={t('moveDown')} disabled={index === config.sections.length - 1 || busy || !canWrite} onClick={() => sectionMove(index, 1)}><ArrowDown size={14} /></button>
              <button type="button" aria-label={t('hideSection')} disabled={key === 'products' || busy || !canWrite} onClick={() => update('sections', config.sections.filter(k => k !== key))}><X size={14} /></button>
            </div></div>)}
            {data.sections.filter(key => !config.sections.includes(key)).map(key => <button className={s.addSection} type="button" key={key} onClick={() => update('sections', [...config.sections, key])} disabled={busy || !canWrite}>+ {t(`section_${key}`)}</button>)}
          </>}
          {tab === 'design' && <>
            {device === 'desktop' && <><h2>{t('sharedImages')}</h2><p className={s.hint}>{t('sharedImagesHelp')}</p>{toggle('useProductImages')}</>}
            <h2>{t('fallbackImages')}</h2><p className={s.hint}>{t('fallbackHelp')}</p>
            {['vps', 'proxy', 'bare'].map(kind => <div className={s.imageControl} key={kind}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={config.images[kind]} alt={kind} width="90" height="68" />
              <div><strong>{kind === 'bare' ? 'Bare metal' : kind.toUpperCase()}</strong>
                <label className={s.upload}><Upload size={13} />{t('upload')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || !canWrite} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; run(() => imageUpload(kind, file)); }} /></label>
                <button type="button" className={s.textButton} disabled={busy || !canWrite} onClick={() => update('images', { ...config.images, [kind]: data.defaults.images[kind] })}>{t('defaultImage')}</button>
              </div>
            </div>)}
          </>}
          {tab === 'history' && <>
            <h2>{t('historyTitle')}</h2><p className={s.hint}>{t('historyHelp')}</p>
            {!data.state.history.length && <p className={s.hint}>{t('historyEmpty')}</p>}
            {data.state.history.map(h => <div className={s.historyRow} key={h.id}><b>{t(`option_template_${h.config.template}`)}</b><span>{fmtDate(h.publishedAt)}</span>
              <button type="button" disabled={busy || dirty || !canWrite} onClick={() => run(() => restore(h.id))}><RotateCcw size={13} />{t('useAsDraft')}</button></div>)}
            <h2>{t('activity')}</h2>{data.state.events.slice(0, 10).map(e => <div className={s.activity} key={e.revision}><span>{t(`action_${e.action}`)} · #{e.revision}</span><small>{fmtDate(e.at)}</small></div>)}
          </>}
        </div>
      </aside>
      <section className={s.previewPanel} aria-label={t('preview')}>
        <div className={s.previewToolbar}>
          <div>{[['desktop', Monitor], ['mobile', Smartphone]].map(([key, Icon]) => <button type="button" key={key} aria-pressed={viewport === key} onClick={() => setViewport(key)}><Icon size={15} />{t(key)}</button>)}</div>
          <select aria-label={t('previewSurface')} value={previewSurface} onChange={e => {
            const value = e.target.value; setPreviewSurface(value); setProof(null); if (value === 'marketplace') setTab('marketplace'); else if (tab === 'marketplace') setTab('design');
          }}><option value="home">{t('previewHome')}</option><option value="proxy">{t('previewProxy')}</option><option value="marketplace">{t('tab_marketplace')}</option></select>
          <a href={`/design-preview?surface=${previewSurface}`} target="_blank" rel="noreferrer">{t(dirty ? 'openSavedPreview' : 'openPreview')}<ExternalLink size={13} /></a>
        </div>
        <div className={s.previewStatus} role="status">{reviewed ? <><Check size={14} />{t('previewReady')}</> : <><Eye size={14} />{t(!previewApplied ? 'previewUpdating' : dirty ? 'previewUnsaved' : 'previewRequired')}</>}</div>
        <div ref={previewHost} className={s.previewHost}>
          <div className={s.frameWrap} style={{ width: width * scale, height: 950 * scale }}>
            <iframe ref={frame} title={t('previewFrame')} src={previewUrl} style={{ width, height: 950, transform: `scale(${scale})` }} />
          </div>
        </div>
      </section>
    </div>
    {confirm && <div className={s.modalBackdrop}><div ref={modal} className={s.modal} role="dialog" aria-modal="true" aria-labelledby="publish-design-title" onKeyDown={e => {
      if (e.key === 'Escape' && !busy) setConfirm(false);
      if (e.key !== 'Tab') return;
      const buttons = [...modal.current.querySelectorAll('button:not(:disabled)')];
      if (!buttons.length) { e.preventDefault(); return; }
      if (e.shiftKey && document.activeElement === buttons[0]) { e.preventDefault(); buttons.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === buttons.at(-1)) { e.preventDefault(); buttons[0].focus(); }
    }}>
      <h2 id="publish-design-title">{t('confirmTitle')}</h2><p>{t('confirmHelp')}</p>
      <p><strong>{t('belowCatalogStyle')}:</strong> {t(`option_belowCatalogStyle_${config.belowCatalogStyle}`)}</p>
      <dl><div><dt>{t('template')}</dt><dd>{t(`option_template_${config.template}`)}</dd></div><div><dt>{t(repositoryCardSelected ? 'desktopCardStyle' : 'cardStyle')}</dt><dd>{t(repositoryCardSelected ? `option_desktopCardStyle_${config.desktopCardStyle}` : `option_cardStyle_${config.cardStyle}`)}</dd></div><div><dt>{t('revision')}</dt><dd>#{data.state.revision}</dd></div></dl>
      <h3>{t('marketplaceTitle')}</h3>
      <dl>{['marketplaceCardStyle', 'marketplaceColumns', 'marketplaceImageSource', 'marketplaceMobileCardStyle'].map(key => <div key={key}><dt>{t(key)}</dt><dd>{optionLabel(key, config[key])}</dd></div>)}</dl>
      <div className={s.actions}><button type="button" onClick={() => setConfirm(false)} disabled={busy}>{t('cancel')}</button><button type="button" className={s.publishButton} disabled={busy || !reviewed} onClick={() => run(publish)}>{t('confirmPublish')}</button></div>
    </div></div>}
  </div>;
}
