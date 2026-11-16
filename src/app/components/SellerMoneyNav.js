'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import s from './sellerMoney.module.css';
export default function SellerMoneyNav() {
  const path = usePathname(), t = useTranslations('sellerMoney');
  return <nav className={s.nav} aria-label={t('nav')}>
    {['analytics','earnings','finance','wallet','invoices'].map(key => <Link key={key} href={`/seller/${key}`} aria-current={path === `/seller/${key}` ? 'page' : undefined}>{t(key)}</Link>)}
  </nav>;
}
