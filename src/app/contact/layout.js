import { SITE_NAME, SITE_URL } from '../lib/seo';
import SessionChrome from '../components/SessionChrome';
import { hasSessionCookie } from '../lib/sessionCookie';

export const metadata = {
  title: 'Contact',
  description: `Hubungi tim ${SITE_NAME} — kirim pertanyaan, masukan, atau permintaan kemitraan. Kami balas dalam 1×24 jam kerja.`,
  alternates: { canonical: `${SITE_URL}/contact` },
  openGraph: {
    title: `Contact · ${SITE_NAME}`,
    description: `Hubungi tim ${SITE_NAME} via email, telepon, atau formulir kontak.`,
    url: `${SITE_URL}/contact`,
    type: 'website',
  },
};

export default async function ContactLayout({ children }) {
  return <SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome>;
}
