/**
 * Server layout for the public Winstaller tool. Holds SEO metadata; the page
 * itself is client-side; SessionChrome picks the chrome (guest vs logged-in) and
 * server-renders it for guests. Mirrors install-hypervisor/layout.js.
 */
import SessionChrome from '../components/SessionChrome';
import { hasSessionCookie } from '../lib/sessionCookie';

export const metadata = {
  title: 'Winstaller — Convert VPS Linux ke Windows via SSH | NodeKPT',
  description: 'Ubah VPS Ubuntu/Debian (KVM) jadi Windows Server 2022/2019 lewat SSH. Tanpa ISO, tanpa panel — langsung dd image bervirtio, reboot, RDP siap.',
  alternates: { canonical: '/winstaller' },
  openGraph: {
    title: 'Winstaller — VPS Linux jadi Windows Server',
    description: 'Convert VPS Linux KVM apa pun ke Windows Server lewat SSH dalam hitungan menit. Tool universal dari NodeKPT.',
    url: '/winstaller',
    type: 'website',
  },
};

export default async function WinstallerLayout({ children }) {
  return <SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome>;
}
