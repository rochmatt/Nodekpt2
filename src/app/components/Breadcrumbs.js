'use client';

// Client-area breadcrumb (2026-12-04, spec docs/superpowers/specs/2026-12-04-breadcrumb-design.md).
// DashboardLayout renders <Breadcrumbs> above the page; pages that know a real name (hostname, order number…)
// hand it over with useBreadcrumbNames({ [path]: label | { label, href } }).
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronLeft } from 'lucide-react';
import { buildTrail, SEGMENT_KEYS } from '../lib/breadcrumb.mjs';
import styles from './Breadcrumbs.module.css';

const NamesContext = createContext(null);
const NO_NAMES = {};

export function BreadcrumbProvider({ children }) {
  const [names, setNames] = useState(NO_NAMES);
  const value = useMemo(() => ({ names, setNames }), [names]);
  return <NamesContext.Provider value={value}>{children}</NamesContext.Provider>;
}

/** Names this page knows, keyed by full path; removed again when the page unmounts. Empty values are ignored. */
export function useBreadcrumbNames(map) {
  const setNames = useContext(NamesContext)?.setNames;
  // An inline object literal changes identity every render; its JSON does not.
  const key = JSON.stringify(Object.fromEntries(Object.entries(map || {}).filter(([, v]) => v && (typeof v === 'string' || v.label || v.href))));
  useEffect(() => {
    const entries = JSON.parse(key);
    if (!setNames || !Object.keys(entries).length) return undefined;
    setNames((prev) => ({ ...prev, ...entries }));
    return () => setNames((prev) => {
      const next = { ...prev };
      for (const path of Object.keys(entries)) delete next[path];
      return next;
    });
  }, [key, setNames]);
}

/** Shorthand: names the current page itself. */
export function useBreadcrumbTitle(label) {
  useBreadcrumbNames({ [usePathname()]: label });
}

export default function Breadcrumbs({ nav }) {
  const t = useTranslations('breadcrumb');
  const pathname = usePathname();
  const names = useContext(NamesContext)?.names || NO_NAMES;
  const segmentLabel = (segment) => (SEGMENT_KEYS[segment] ? t(`segments.${SEGMENT_KEYS[segment]}`) : null);
  const trail = buildTrail({ pathname, nav, names, segmentLabel, detailLabel: t('detail') });
  if (!trail.length) return null;
  const parent = trail[trail.length - 2];
  return (
    <nav aria-label={t('label')} className={styles.nav} data-breadcrumb>
      <ol className={styles.list}>
        {trail.map((c, i) => (
          <li key={`${i}:${c.href}`} className={c.current ? styles.current : undefined}>
            <Link href={c.href} className={styles.link} aria-current={c.current ? 'page' : undefined}>{c.label}</Link>
          </li>
        ))}
      </ol>
      {/* Phones: only the way up, as one full-height tap target. */}
      <Link href={parent.href} className={styles.back} data-breadcrumb-back aria-label={t('back', { label: parent.label })}>
        <ChevronLeft size={18} aria-hidden="true" />
        <span className={styles.backText}>{parent.label}</span>
      </Link>
    </nav>
  );
}
