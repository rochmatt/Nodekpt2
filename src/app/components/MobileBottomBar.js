'use client';
import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Home, Store, MessageSquare, ShoppingCart, User, LayoutDashboard, Package, Server, FileText } from 'lucide-react';
import { useCart } from '../lib/cart';
import { subscribeSession, getSessionSnapshot, serverSessionSnapshot, ensureSession, refreshSession } from '../lib/sessionSnapshot';
import { resolveMobileNavigation, hidesMobileNavigation } from '../lib/mobileNavigation';
import { useMobileUnread } from '../lib/mobileUnread';
import { useMobileBottomSlot } from '../lib/mobileBottomSlot';
import MobileServicesSheet from './MobileServicesSheet';
import styles from './MobileBottomBar.module.css';
const icons={home:Home,catalog:Store,cart:ShoppingCart,login:User,area:User,overview:LayoutDashboard,services:Server,invoices:FileText,messages:MessageSquare,account:User,orders:Package,nodes:Server,users:User};
export default function MobileBottomBar(){
  const path=usePathname();const t=useTranslations('mobileNavigation');
  const session=useSyncExternalStore(subscribeSession,getSessionSnapshot,()=>serverSessionSnapshot);
  const nav=resolveMobileNavigation(path,session);const {count}=useCart();
  const [servicesOpen,setServicesOpen]=useState(false);const navRef=useRef(null),triggerRef=useRef(null);
  const portal=nav.context==='seller'||nav.context==='admin'?'seller':'buyer';
  const unread=useMobileUnread({userId:session.user?.id,portal,enabled:!nav.hidden&&nav.items.some(i=>i.id==='messages')});
  const previousPath=useRef(path);
  useEffect(()=>{
    const returningToPublic=hidesMobileNavigation(previousPath.current || '/') && !nav.hidden && nav.context==='public';
    previousPath.current=path;
    if(returningToPublic)refreshSession();else ensureSession();
  },[path,nav.hidden,nav.context]);
  useEffect(()=>{const media=matchMedia('(max-width:768px)');const close=()=>{if(!media.matches)setServicesOpen(false);};media.addEventListener('change',close);return()=>media.removeEventListener('change',close);},[]);
  useMobileBottomSlot(navRef,!nav.hidden,'navigation');
  if(nav.hidden)return null;
  return <>
    <nav ref={navRef} className={styles.bar} aria-label={t('navigation')} data-mobile-navigation data-context={nav.context} data-session-status={session.status}>
      {nav.items.map(item=>{const Icon=icons[item.id];const active=item.id===nav.activeId;const badge=item.id==='cart'?count:item.id==='messages'?unread.count:null;
        const content=<><span className={styles.icon}><Icon size={20} aria-hidden="true"/>{badge>0&&<span className={styles.badge}>{badge>9?'9+':badge}</span>}</span><span className={styles.label}>{t(item.labelKey)}</span></>;
        const className=`${styles.tile} ${active?styles.tileActive:''}`;
        if(item.action)return <button key={item.id} ref={triggerRef} type="button" className={className} onClick={()=>setServicesOpen(true)} aria-current={active?'true':undefined} aria-expanded={servicesOpen} aria-controls="mobile-services" aria-haspopup="dialog">{content}</button>;
        return <Link key={item.id} href={item.href} className={className} aria-current={active?'page':undefined} aria-label={item.id==='messages'&&unread.status!=='ready'?`${t(item.labelKey)}: ${t('unreadUnknown')}`:undefined}>{content}</Link>;
      })}
      {session.status==='error'&&<button className={styles.sessionRetry} onClick={refreshSession} aria-label={t('sessionError')}>{t('retry')}</button>}
    </nav>
    <MobileServicesSheet open={servicesOpen} onClose={()=>setServicesOpen(false)} triggerRef={triggerRef}/>
  </>;
}
