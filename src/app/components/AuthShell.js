'use client';

/**
 * Split-screen auth shell (Lovable style) — form on the left, teal→sky brand
 * panel on the right. The brand panel is desktop-only (≥1024px); on mobile the
 * form fills the screen. Used by the login + register pages.
 */
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Sparkles, Zap, ShieldCheck } from 'lucide-react';
import BrandLogo from './BrandLogo';
import styles from '../auth/auth.module.css';

// Copy: messages authShell.* (feature n → featNTitle / featNDesc).
const FEATURES = [
  { Icon: Zap, n: 1 },
  { Icon: ShieldCheck, n: 2 },
  { Icon: Sparkles, n: 3 },
];

export default function AuthShell({ title, subtitle, children, wide = false }) {
  const t = useTranslations('authShell');
  return (
    <div className={styles.authSplit}>
      <div className={styles.authSplitInner}>
      {/* Form side */}
      <main className={styles.authFormSide}>
        <div className={`${styles.authFormInner} ${wide ? styles.authFormInnerWide : ''}`}>
          <Link href="/" className={styles.authLogo2} aria-label="NodeKPT home">
            <BrandLogo size={40} />
          </Link>

          <h1 className={styles.authTitle2}>{title}</h1>
          {subtitle && <p className={styles.authSubtitle2}>{subtitle}</p>}

          <div className={`${styles.authFormWrap} notranslate`} translate="no">{children}</div>

          <p className={styles.authTerms}>
            {t.rich('terms', {
              tos: (c) => <Link href="/legal/tos">{c}</Link>,
              privacy: (c) => <Link href="/legal/privacy">{c}</Link>,
            })}
          </p>
        </div>
      </main>

      {/* Brand side — desktop only */}
      <aside className={styles.authBrandSide}>
        <span className={styles.brandGlow} aria-hidden="true" />
        <div>
          <span className={styles.brandPill}>
            <Sparkles size={12} /> NodeKPT Cloud
          </span>
          <h2 className={styles.brandHeading}>
            {t.rich('heading', { br: () => <br /> })}
          </h2>
          <p className={styles.brandSub}>
            {t('sub')}
          </p>
        </div>
        <ul className={styles.brandFeatures}>
          {FEATURES.map(({ Icon, n }) => (
            <li key={n} className={styles.brandFeature}>
              <span className={styles.brandFeatureIcon}><Icon size={16} /></span>
              <div>
                <div className={styles.brandFeatureTitle}>{t(`feat${n}Title`)}</div>
                <div className={styles.brandFeatureDesc}>{t(`feat${n}Desc`)}</div>
              </div>
            </li>
          ))}
        </ul>
      </aside>
      </div>
    </div>
  );
}
