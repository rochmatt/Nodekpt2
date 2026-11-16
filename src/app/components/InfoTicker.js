'use client';

/**
 * InfoTicker — a thin marquee strip that sits just under the header on the
 * landing page. Scrolls a short list of value-props (promo, support, deploy
 * speed, payment methods, uptime) in an infinite loop. Pauses on hover and
 * respects prefers-reduced-motion (falls back to a static, wrapped row).
 *
 * Copy is i18n-driven via the `landing` namespace. The item list is duplicated
 * in the DOM so the CSS translateX(-50%) loop reads as a seamless belt.
 */
import { useTranslations } from 'next-intl';
import { Zap, ShieldCheck, Cloud, CreditCard, Activity } from 'lucide-react';
import styles from './InfoTicker.module.css';

export default function InfoTicker() {
  const t = useTranslations('landing');

  const items = [
    { icon: Zap, label: t('tickerPromo') },
    { icon: ShieldCheck, label: t('tickerSupport') },
    { icon: Cloud, label: t('tickerDeploy') },
    { icon: CreditCard, label: t('tickerPayment') },
    { icon: Activity, label: t('tickerUptime') },
  ];

  // Render the list twice back-to-back so the -50% translate loops seamlessly.
  const belt = [...items, ...items];

  return (
    <div className={styles.wrap} role="marquee" aria-label={t('tickerAria')}>
      <div className="container">
        <div className={styles.viewport}>
          <div className={styles.track}>
            {belt.map((it, i) => (
              <span className={styles.item} key={i} aria-hidden={i >= items.length}>
                <it.icon size={14} strokeWidth={2.2} />
                {it.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
