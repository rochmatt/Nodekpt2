/**
 * Server layout for the public /about page ("Tentang Kami"): who runs NodeKPT — the legal entity,
 * its NIB, the founder, address and contact. Metadata follows the visitor's locale; chrome via
 * SessionChrome (guest vs logged-in), like /contact.
 */
import { getTranslations } from 'next-intl/server';
import SessionChrome from '../components/SessionChrome';
import { hasSessionCookie } from '../lib/sessionCookie';
import { SITE_NAME, SITE_URL } from '../lib/seo';

export async function generateMetadata() {
  const t = await getTranslations('aboutPage');
  const title = t('metaTitle');
  const description = t('metaDesc', { site: SITE_NAME });
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/about` },
    openGraph: { title: `${title} · ${SITE_NAME}`, description, url: `${SITE_URL}/about`, type: 'website' },
  };
}

export default async function AboutLayout({ children }) {
  return <SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome>;
}
