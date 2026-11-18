'use client';

import { Globe } from 'lucide-react';

const FLAG_RULES = [
  { test: /indonesia|jakarta|surabaya|batam|\bid\b/i, bg: 'linear-gradient(180deg, #DC2626 50%, #F8FAFC 50%)', label: 'Indonesia' },
  { test: /germany|frankfurt|falkenstein|nuremberg|berlin|\bde\b/i, bg: 'linear-gradient(180deg, #111827 33.3%, #DC2626 33.3%, #DC2626 66.6%, #F59E0B 66.6%)', label: 'Germany' },
  { test: /singapore|\bsg\b/i, bg: 'linear-gradient(180deg, #EF4444 50%, #F8FAFC 50%)', label: 'Singapore' },
  { test: /netherlands|amsterdam|\bnl\b/i, bg: 'linear-gradient(180deg, #DC2626 33.3%, #F8FAFC 33.3%, #F8FAFC 66.6%, #2563EB 66.6%)', label: 'Netherlands' },
  { test: /hong\s?kong|\bhk\b/i, bg: '#DE2910', label: 'Hong Kong' },
  { test: /japan|tokyo|osaka|\bjp\b/i, bg: 'radial-gradient(circle, #DC2626 36%, #F8FAFC 38%)', label: 'Japan' },
  { test: /united\s?states|usa|new\s?york|los\s?angeles|chicago|ashburn|dallas|\bus\b/i, bg: 'linear-gradient(180deg, #1D4ED8 45%, #DC2626 45%, #F8FAFC 65%, #DC2626 65%)', label: 'United States' },
  { test: /united\s?kingdom|uk|london|\bgb\b/i, bg: 'linear-gradient(135deg, #1E3A8A 38%, #DC2626 50%, #1E3A8A 62%)', label: 'United Kingdom' },
  { test: /finland|helsinki|\bfi\b/i, bg: 'linear-gradient(90deg, #F8FAFC 28%, #1D4ED8 28%, #1D4ED8 46%, #F8FAFC 46%)', label: 'Finland' },
];

export function LocationBadge({ location, fallback = 'Unknown' }) {
  const text = location || fallback;
  const match = FLAG_RULES.find((r) => r.test.test(text));
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      {match ? (
        <span
          aria-hidden="true"
          style={{
            width: 18,
            height: 12,
            borderRadius: 2,
            background: match.bg,
            border: '1px solid rgba(255, 255, 255, 0.14)',
            flexShrink: 0,
            display: 'inline-block',
          }}
        />
      ) : (
        <Globe size={14} aria-hidden="true" style={{ color: '#6E7681', flexShrink: 0 }} />
      )}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span>
    </span>
  );
}
