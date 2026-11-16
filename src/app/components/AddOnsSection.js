'use client';

/**
 * AddOnsSection — "Add-ons & Services" grid for the landing page.
 *
 * Unlike the Lovable prototype (which advertised services NodeKPT does not
 * offer — S3, CDN, Load Balancer, Managed DB), every card here maps to a REAL
 * capability that already ships:
 *   - Managed Backup        → BackupPanel / BackupSchedule / BackupPolicy
 *   - Resource Upgrade      → AddonPurchase / buyer/vps/[id]/upgrade
 *   - Dedicated Public IP   → IpBlock / package ipMode=public
 *   - Anti-DDoS Protection  → already advertised on VPS cards
 *   - Windows Installer     → /winstaller
 *   - Driver & App Downloads→ GPU drivers + proxy apps (/admin/drivers surface)
 *
 * No fabricated prices: cards are informational and link to the relevant real
 * destination. Copy is i18n-driven via the `landing` namespace; each card's
 * chips are a single pipe-delimited string split at render time.
 */
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  ArrowRight, HardDriveDownload, Cpu, Network, ShieldCheck, Monitor, Download,
} from 'lucide-react';
import styles from './AddOnsSection.module.css';

const ACCENTS = {
  teal: { bg: 'rgba(13, 148, 136, 0.10)', fg: 'var(--tint-accent-fg)' },
  sky: { bg: 'rgba(14, 165, 233, 0.10)', fg: 'var(--tw-sky-700)' },
  violet: { bg: 'rgba(139, 92, 246, 0.12)', fg: 'var(--tw-violet-700)' },
  amber: { bg: 'rgba(245, 158, 11, 0.14)', fg: 'var(--tw-amber-700)' },
};

export default function AddOnsSection() {
  const t = useTranslations('landing');

  const cards = [
    // Cloud VPS (and their add-ons) are sold on the main marketplace — there is no /marketplace/cloud page.
    { key: 'Backup', icon: HardDriveDownload, accent: 'teal', href: '/marketplace' },
    { key: 'Upgrade', icon: Cpu, accent: 'sky', href: '/marketplace' },
    { key: 'Ip', icon: Network, accent: 'violet', href: '/marketplace' },
    { key: 'Ddos', icon: ShieldCheck, accent: 'amber', href: '/marketplace' },
    { key: 'Win', icon: Monitor, accent: 'teal', href: '/winstaller' },
    { key: 'Drivers', icon: Download, accent: 'sky', href: '/marketplace/bare-metal' },
  ];

  return (
    <section id="add-ons" className={styles.section} aria-labelledby="add-ons-heading">
      <div className="container">
        <div className={styles.head}>
          <div>
            <span className={styles.eyebrow}>{t('addonsEyebrow')}</span>
            <h2 id="add-ons-heading" className={styles.title}>
              {t('addonsTitlePrefix')}{' '}
              <span className="gradient-text">{t('addonsTitleAccent')}</span>
            </h2>
            <p className={styles.subtitle}>{t('addonsSubtitle')}</p>
          </div>
          <Link href="/marketplace" className={styles.headLink}>
            {t('addonsBrowse')} <ArrowRight size={16} />
          </Link>
        </div>

        <div className={styles.grid}>
          {cards.map(({ key, icon: Icon, accent, href }) => {
            const a = ACCENTS[accent];
            const chips = t(`addon${key}Chips`).split('|').filter(Boolean);
            return (
              <Link key={key} href={href} className={styles.card}>
                <div className={styles.cardHead}>
                  <span className={styles.iconTile} style={{ background: a.bg, color: a.fg }}>
                    <Icon size={22} strokeWidth={1.9} />
                  </span>
                  <span className={styles.tag}>{t(`addon${key}Tag`)}</span>
                </div>
                <h3 className={styles.cardTitle}>{t(`addon${key}Title`)}</h3>
                <p className={styles.cardDesc}>{t(`addon${key}Desc`)}</p>
                <div className={styles.chips}>
                  {chips.map((c) => (
                    <span key={c} className={styles.chip}>{c}</span>
                  ))}
                </div>
                <div className={styles.cardFoot}>
                  <span className={styles.footLink}>
                    {t('addonLearnMore')} <ArrowRight size={14} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
