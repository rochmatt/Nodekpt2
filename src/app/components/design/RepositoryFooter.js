'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Mail, Phone, MapPin } from 'lucide-react';
import { FOOTER_STYLES } from '../../lib/repositoryUpdate';
import { getFooterDesc, getCopyright, telHref } from '../../lib/siteContent';
import BrandLogo from '../BrandLogo';
import PaymentMethodsBar from '../PaymentMethodsBar';
import CharacterArt from './CharacterArt';
import RepositoryAppearance from './RepositoryAppearance';
import s from './repository-update.module.css';

export default function RepositoryFooter({ config, branding, columns, contact, social, cmsPages }) {
  const locale = useLocale();
  const t = useTranslations('footer');
  if (!FOOTER_STYLES.includes(config.footerStyle)) return null;
  return <RepositoryAppearance config={config} className={`${s.footerShell} ${s[config.footerStyle]}`} data-footer-style={config.footerStyle}>
    <footer className={s.footer}>
      {config.footerStyle === 'anime_mascot_footer' && <div className={s.footerMascot} aria-hidden="true"><CharacterArt character={config.character} /></div>}
      <div className={s.footerGrid}>
        <div className={s.footerBrand}><Link href="/" aria-label="NodeKPT"><BrandLogo /></Link><p>{getFooterDesc(branding, locale)}</p><div className="flex flex-wrap gap-3 text-sm">{social.map(x => <a key={x.url} href={x.url} target="_blank" rel="noreferrer">{x.label}</a>)}</div></div>
        {columns.map(c => <nav key={c.title} aria-label={c.title}><h3>{c.title}</h3>{c.links.map(l => <Link key={l.href} href={l.href}>{l.label}</Link>)}</nav>)}
        {cmsPages.length > 0 && <nav aria-label={t('pages')}><h3>{t('pages')}</h3>{cmsPages.map(p => <Link key={p.slug} href={`/p/${p.slug}`}>{p.title}</Link>)}</nav>}
        <div><h3>{t('contact')}</h3>{contact.email && <a href={`mailto:${contact.email}`}><Mail size={14} />{contact.email}</a>}{contact.phone && <a href={telHref(contact.phone)}><Phone size={14} />{contact.phone}</a>}{contact.address && <span className={s.address}><MapPin size={14} />{contact.address}</span>}<Link href="/contact">{t('sendForm')}</Link></div>
      </div><div className={s.footerBottom}><span>{getCopyright(branding)}</span><PaymentMethodsBar /></div>
    </footer>
  </RepositoryAppearance>;
}
