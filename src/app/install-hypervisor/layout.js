/**
 * Server layout for the public /install-hypervisor page. Surfaces SEO
 * metadata aimed at calon seller (people with a dedicated server who might
 * want to become a seller). Chrome via SessionChrome (guest vs logged-in).
 */
import SessionChrome from '../components/SessionChrome';
import { hasSessionCookie } from '../lib/sessionCookie';

export const metadata = {
  title: 'Install Proxmox VE, Virtualizor & VirtFusion — Jualan VPS di NodeKPT',
  description: 'Punya dedicated server? Install Proxmox VE, Virtualizor, atau VirtFusion otomatis via SSH, lalu jualan VPS di marketplace NodeKPT.',
  alternates: { canonical: '/install-hypervisor' },
  openGraph: {
    title: 'Install Proxmox VE, Virtualizor & VirtFusion — Jadi Seller VPS di NodeKPT',
    description: 'Auto-install Proxmox VE, Virtualizor, atau VirtFusion di server kamu lewat SSH. Atur paket, harga, dan mulai jualan VPS.',
    url: '/install-hypervisor',
    type: 'website',
  },
};

export default async function InstallHypervisorLayout({ children }) {
  return <SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome>;
}
