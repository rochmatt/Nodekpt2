'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Copy, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import styles from './dashboard.module.css';

/**
 * Reusable Order ID cell.
 *
 * Props:
 *  - id: full UUID (database PK)
 *  - orderNumber: human-friendly nomor (ORD-YYMMDD-NNNN). Kalau ada, ini yang ditampilkan.
 *  - href: optional Link destination
 *
 * Display priority: orderNumber > short UUID
 */
export default function OrderIdCell({ id, orderNumber, href }) {
  const t = useTranslations('orderIdCell');
  const [copied, setCopied] = useState(false);
  if (!id && !orderNumber) return <span style={{ color: '#94a3b8' }}>-</span>;

  const display = orderNumber || (id ? `${id.slice(0, 8)}…` : '-');
  const fullValue = orderNumber || id;

  function copy(e) {
    e?.preventDefault();
    e?.stopPropagation();
    navigator.clipboard?.writeText(fullValue);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const code = (
    <code
      title={href ? t('open', { value: fullValue }) : t('copyValue', { value: fullValue })}
      style={{
        fontFamily: 'var(--font-mono)', fontSize: 12,
        background: 'var(--bg-secondary)', padding: '3px 8px', borderRadius: 4,
        color: 'var(--text-primary)', fontWeight: 600, cursor: 'pointer',
      }}
      // With an href the number is a link: copying here (preventDefault + stopPropagation)
      // swallowed the click, so the order could never be opened. Copy stays on the icon.
      onClick={href ? undefined : copy}
    >
      {display}
    </code>
  );

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {href ? <Link href={href} style={{ textDecoration: 'none' }}>{code}</Link> : code}
      <button
        type="button"
        onClick={copy}
        title={t('copyButton')}
        aria-label={t('copyButton')}
        // ~27x25 tap target (was 19px wide on a phone); the negative margins keep the old
        // footprint so table rows don't grow.
        style={{
          background: copied ? 'var(--accent-primary)' : 'transparent',
          color: copied ? 'var(--text-inverse)' : '#94a3b8',
          border: 'none', padding: '7px 8px', margin: '-7px -6px -7px -4px', borderRadius: 5,
          cursor: 'pointer', fontSize: 11,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        {copied ? '✓' : <Copy size={11} />}
      </button>
    </span>
  );
}

/**
 * Reusable search bar (sama seperti sebelumnya).
 */
export function SearchBar({ value, onChange, placeholder = 'Cari…' }) {
  return (
    <div className={styles.searchWrapper}>
      <span className={styles.searchIconLeft}><Search size={20} /></span>
      <input
        type="text"
        className={styles.searchInputIcon}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={value ? { paddingRight: '2rem' } : {}}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          style={{
            position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
            background: 'transparent', border: 'none', color: '#9ca3af',
            cursor: 'pointer', display: 'flex', padding: 2,
          }}
        ><X size={14} /></button>
      )}
    </div>
  );
}
