'use client';

/**
 * MobileHeroSlider — the hero visual shown on phones/tablets in place of the
 * desktop headline + terminal mock. Three category slides (Cloud / Bare Metal /
 * Proxy) that auto-rotate, support swipe, and expose dot controls. Each slide
 * links to its marketplace category. Copy is i18n-driven.
 *
 * Ported from the Lovable prototype but wired to real category routes and the
 * next-intl `landing` namespace.
 */
import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import styles from './MobileHeroSlider.module.css';

const AUTO_MS = 4500;
const SWIPE_THRESHOLD = 40;

export default function MobileHeroSlider() {
  const t = useTranslations('landing');

  const slides = [
    { key: 'cloud', src: '/hero/cloud.jpg', title: t('slideCloudTitle'), subtitle: t('slideCloudSub'), href: '/marketplace' },
    { key: 'bare', src: '/hero/baremetal.jpg', title: t('slideBareTitle'), subtitle: t('slideBareSub'), href: '/marketplace/bare-metal' },
    { key: 'proxy', src: '/hero/proxy.jpg', title: t('slideProxyTitle'), subtitle: t('slideProxySub'), href: '/marketplace/proxy' },
  ];

  const count = slides.length;
  const [index, setIndex] = useState(0);
  const touchStartX = useRef(null);
  const paused = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!paused.current) setIndex((i) => (i + 1) % count);
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [count]);

  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    paused.current = true;
  };
  const onTouchEnd = (e) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    paused.current = false;
    if (start == null) return;
    const dx = e.changedTouches[0].clientX - start;
    if (Math.abs(dx) < SWIPE_THRESHOLD) return;
    if (dx < 0) setIndex((i) => (i + 1) % count);
    else setIndex((i) => (i - 1 + count) % count);
  };

  return (
    <div className={styles.wrap}>
      <div
        className={styles.viewport}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className={styles.track} style={{ transform: `translateX(-${index * 100}%)` }}>
          {slides.map((s, i) => (
            <Link
              key={s.key}
              href={s.href}
              className={styles.slide}
              aria-label={`${s.title} — ${s.subtitle}`}
            >
              <img
                src={s.src}
                alt={s.title}
                width={1200}
                height={900}
                loading={i === 0 ? 'eager' : 'lazy'}
                draggable={false}
                className={styles.img}
              />
              <div className={styles.scrim} />
              <div className={styles.caption}>
                <div className={styles.capSub}>{s.subtitle}</div>
                <div className={styles.capTitle}>{s.title}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.dots}>
        {slides.map((s, i) => (
          <button
            key={s.key}
            type="button"
            aria-label={`${t('slideGoto')} ${i + 1}`}
            aria-current={i === index}
            onClick={() => setIndex(i)}
            className={`${styles.dot} ${i === index ? styles.dotActive : ''}`}
          />
        ))}
      </div>
    </div>
  );
}
