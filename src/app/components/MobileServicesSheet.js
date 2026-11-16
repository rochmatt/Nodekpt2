'use client';
import { useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { X, Server, ChevronRight } from 'lucide-react';
import { serviceDestinations } from '../lib/mobileNavigation';
import { useMobileLayer } from '../lib/mobileLayers';
import styles from './MobileBottomBar.module.css';
export default function MobileServicesSheet({open,onClose,triggerRef}){
  const t=useTranslations('mobileNavigation');const panelRef=useRef(null);
  useMobileLayer({open,panelRef,triggerRef,onClose});
  if(!open)return null;
  return createPortal(<div className={styles.backdrop} data-shell-overlay onClick={onClose}>
    <section id="mobile-services" ref={panelRef} className={styles.sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="mobile-services-title" onClick={e=>e.stopPropagation()}>
      <div className={styles.sheetHeader}><h2 id="mobile-services-title">{t('services')}</h2><button className={styles.close} onClick={onClose} aria-label={t('close')}><X size={20} aria-hidden="true"/></button></div>
      {serviceDestinations.map(item=><Link key={item.id} href={item.href} className={styles.service} onClick={onClose}><Server size={20} aria-hidden="true"/>{t(item.id)}<ChevronRight size={18} aria-hidden="true"/></Link>)}
    </section>
  </div>,document.body);
}
