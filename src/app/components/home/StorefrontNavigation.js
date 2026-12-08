'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowUpRight, ChevronDown, Cloud, Cpu, Layers3, Network, Server, Terminal, Wrench } from 'lucide-react';
import s from './storefront.module.css';

function destination(href) {
  if (href.includes('install-hypervisor')) return ['hypervisor', Terminal];
  if (href.includes('winstaller')) return ['winstaller', Wrench];
  if (href.includes('dedicated')) return ['dedicated', Server];
  if (href.includes('bare-metal')) return ['baremetal', Cpu];
  if (href.includes('proxy')) return ['proxy', Network];
  if (href.includes('cat=vps')) return ['vps', Cloud];
  return ['generic', Layers3];
}

function NavGroup({ item }) {
  const t = useTranslations('homeStorefront');
  const id = useId();
  const root = useRef(null);
  const panel = useRef(null);
  const trigger = useRef(null);
  const [open, setOpen] = useState(false);
  const [fallbackOpen, setFallbackOpen] = useState(false);

  // Native popovers handle light dismissal and Escape. Older browsers keep a
  // normal button disclosure with the same links and keyboard order.
  useEffect(() => {
    if (!fallbackOpen) return;
    const dismiss = event => { if (!root.current?.contains(event.target)) { setFallbackOpen(false); setOpen(false); } };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [fallbackOpen]);

  const close = () => {
    if ('popover' in HTMLElement.prototype && panel.current?.matches(':popover-open')) panel.current.hidePopover();
    setFallbackOpen(false);
    setOpen(false);
  };

  return <div className={s.navGroup} ref={root} onKeyDown={event => {
    if (event.key === 'Escape' && fallbackOpen) { close(); trigger.current?.focus(); }
  }} onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
  }}>
    <button type="button" ref={trigger} className={s.navTrigger} popoverTarget={id} aria-controls={id} aria-expanded={open}
      onClick={() => { if (!('popover' in HTMLElement.prototype)) { setFallbackOpen(!fallbackOpen); setOpen(!fallbackOpen); } }}>
      {item.label}<ChevronDown size={14} aria-hidden="true" />
    </button>
    <div id={id} ref={panel} className={s.navPanel} popover="auto" data-fallback-open={fallbackOpen || undefined}
      onToggle={event => setOpen(event.newState === 'open')}>
      <div className={s.navIntro}><span>NODEKPT</span><strong>{item.label}</strong><p>{t('navDescription')}</p><Link href={item.href === '#' ? '/docs' : item.href} onClick={close}>{t('viewAll')}<ArrowUpRight size={16} aria-hidden="true" /></Link></div>
      <div className={s.navLinks}>{item.children.map(child => {
        const [key, Icon] = destination(child.href);
        return <Link href={child.href} key={child.href + child.label} onClick={close} className={s.navCard}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /><span><strong>{child.label}</strong><span>{t(`${key}Nav`)}</span></span><ArrowUpRight size={16} aria-hidden="true" /></Link>;
      })}</div>
    </div>
  </div>;
}

export default function StorefrontNavigation({ items }) {
  return items.map(item => item.children?.length ? <NavGroup key={item.href + item.label} item={item} /> : <Link key={item.href + item.label} href={item.href} className={s.navTrigger}>{item.label}</Link>);
}
