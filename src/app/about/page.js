
import { previewFetch } from '@/preview/api.mjs';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  Building2, BadgeCheck, UserRound, MapPin, Globe, Mail, Phone, Clock,
  ShoppingCart, Server, FileText, ArrowRight, ExternalLink,
} from 'lucide-react';
import JsonLd from '../components/JsonLd';
import { SITE_NAME, SITE_URL } from '../lib/seo';
import { getCompany, getContact, telHref } from '../lib/siteContent';
import s from './about.module.css';

/**
 * Public /about ("Tentang Kami"). Server-rendered so the company details are in the HTML a
 * reviewer or crawler fetches. Every fact comes from site settings (Admin → Settings → Konten):
 * company name, NIB and founder (site.companyName / companyNib / founderName) plus the same
 * address, email and phone as the footer and /contact — one source, so they always match.
 */

const API_BASE = '';

async function fetchBranding() {
  try {
    const res = await previewFetch(`${API_BASE}/api/public/branding`, { next: { revalidate: 30 } });
    if (!res.ok) return {};
    return (await res.json()).branding || {};
  } catch {
    return {};
  }
}

function Fact({ Icon, label, children }) {
  return (
    <div className={s.fact}>
      <dt className={s.factLabel}><Icon size={15} aria-hidden="true" /> {label}</dt>
      <dd className={s.factValue}>{children}</dd>
    </div>
  );
}

export default async function AboutPage() {
  const [branding, t, tc] = await Promise.all([fetchBranding(), getTranslations('aboutPage'), getTranslations('contactPage')]);
  const siteName = branding['branding.siteName'] || SITE_NAME;
  const company = getCompany(branding);
  const contact = getContact(branding);
  const host = SITE_URL.replace(/^https?:\/\//, '');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    url: `${SITE_URL}/about`,
    name: t('metaTitle'),
    mainEntity: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: siteName,
      legalName: company.name,
      url: SITE_URL,
      founder: { '@type': 'Person', name: company.founder, ...(company.founderLinkedin ? { sameAs: [company.founderLinkedin] } : {}) },
      identifier: { '@type': 'PropertyValue', propertyID: 'NIB', value: company.nib },
      address: { '@type': 'PostalAddress', streetAddress: contact.address, addressCountry: 'ID' },
      email: contact.email,
      telephone: contact.phone,
    },
  };

  return (
    <div className={s.page}>
      <JsonLd data={jsonLd} />

      <header className={s.hero}>
        <div className={s.heroInner}>
          <p className={s.eyebrow}>{t('eyebrow')}</p>
          <h1 className={s.title}>{t('title', { site: siteName })}</h1>
          <p className={s.lead}>{t('lead', { site: siteName })}</p>
          <p className={s.operated}>{t.rich('operatedBy', { site: siteName, company: company.name, founder: company.founder, b: (c) => <strong>{c}</strong> })}</p>
        </div>
      </header>

      <div className={s.body}>
        <div className={s.grid}>
          <section className={s.card} aria-labelledby="about-company">
            <h2 id="about-company" className={s.cardTitle}><Building2 size={18} aria-hidden="true" /> {t('companyTitle')}</h2>
            <dl className={s.facts}>
              <Fact Icon={Globe} label={t('lblPlatform')}>{siteName} <span className={s.muted}>({host})</span></Fact>
              <Fact Icon={Building2} label={t('lblCompany')}>{company.name}</Fact>
              <Fact Icon={BadgeCheck} label={t('lblNib')}><span className={s.mono}>{company.nib}</span></Fact>
              <Fact Icon={UserRound} label={t('lblFounder')}>
                {company.founder}
                {company.founderLinkedin && (
                  <a className={`${s.link} ${s.profile}`} href={company.founderLinkedin} target="_blank" rel="me noopener noreferrer">
                    {t('founderLinkedin')} <ExternalLink size={13} aria-hidden="true" />
                    <span className={s.srOnly}>{t('opensNewTab')}</span>
                  </a>
                )}
              </Fact>
              <Fact Icon={MapPin} label={t('lblAddress')}>{contact.address}</Fact>
            </dl>
          </section>

          <section className={s.card} aria-labelledby="about-contact">
            <h2 id="about-contact" className={s.cardTitle}><Mail size={18} aria-hidden="true" /> {t('contactTitle')}</h2>
            <dl className={`${s.facts} ${s.factsStacked}`}>
              <Fact Icon={Mail} label={tc('email')}><a className={s.link} href={`mailto:${contact.email}`}>{contact.email}</a></Fact>
              <Fact Icon={Phone} label={tc('phone')}><a className={s.link} href={telHref(contact.phone)}>{contact.phone}</a></Fact>
              <Fact Icon={Clock} label={tc('hours')}>
                {tc('hoursValue')}
                <span className={s.sub}>{tc('weekend')}</span>
              </Fact>
            </dl>
            <Link href="/contact" className={s.cta}>{t('contactCta')} <ArrowRight size={15} aria-hidden="true" /></Link>
          </section>
        </div>

        <section className={s.section} aria-labelledby="about-what">
          <h2 id="about-what" className={s.sectionTitle}>{t('whatTitle')}</h2>
          <div className={s.cols}>
            <div className={s.feature}>
              <span className={s.featureIcon}><ShoppingCart size={18} aria-hidden="true" /></span>
              <h3 className={s.featureTitle}>{t('buyersTitle')}</h3>
              <p className={s.featureBody}>{t('buyersBody')}</p>
              <Link href="/marketplace" className={s.featureLink}>{t('buyersLink')} <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
            <div className={s.feature}>
              <span className={s.featureIcon}><Server size={18} aria-hidden="true" /></span>
              <h3 className={s.featureTitle}>{t('sellersTitle')}</h3>
              <p className={s.featureBody}>{t('sellersBody', { site: siteName })}</p>
              <Link href="/install-hypervisor" className={s.featureLink}>{t('sellersLink')} <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
            <div className={s.feature}>
              <span className={s.featureIcon}><FileText size={18} aria-hidden="true" /></span>
              <h3 className={s.featureTitle}>{t('policiesTitle')}</h3>
              <p className={s.featureBody}>{t('policiesBody')}</p>
              <ul className={s.policyList}>
                <li><Link href="/legal/tos" className={s.link}>{t('linkTos')}</Link></li>
                <li><Link href="/legal/privacy" className={s.link}>{t('linkPrivacy')}</Link></li>
                <li><Link href="/legal/refund-policy" className={s.link}>{t('linkRefund')}</Link></li>
                <li><Link href="/report" className={s.link}>{t('linkAbuse')}</Link></li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
