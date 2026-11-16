'use client';

/**
 * Star-rating widget. Read-only or interactive depending on `onChange`.
 *
 * Props:
 *   value     — current rating (0-5, fractional OK for read-only display)
 *   onChange  — if set, makes the stars interactive (1-5 click)
 *   size      — pixel size of each star
 *   showValue — append the numeric value as text
 *
 * We avoid an external lib for this; SVG path inline keeps the bundle
 * lean and gives full control over the half-star fill.
 */
import { useState } from 'react';

function Star({ filled, half, size = 18, onClick, hoverable }) {
  const id = `star-${Math.random().toString(36).slice(2, 8)}`;
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24"
      onClick={onClick}
      style={{
        cursor: hoverable ? 'pointer' : 'default',
        transition: 'transform 0.1s',
      }}
      onMouseEnter={(e) => hoverable && (e.currentTarget.style.transform = 'scale(1.15)')}
      onMouseLeave={(e) => hoverable && (e.currentTarget.style.transform = '')}
    >
      {half && (
        <defs>
          <linearGradient id={id}>
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="50%" stopColor="#e2e8f0" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
        fill={half ? `url(#${id})` : (filled ? '#f59e0b' : '#e2e8f0')}
        stroke={filled || half ? '#d97706' : '#cbd5e1'}
        strokeWidth="0.5"
      />
    </svg>
  );
}

export default function StarRating({
  value = 0, onChange, size = 18, showValue = false, count,
}) {
  const interactive = typeof onChange === 'function';
  const [hover, setHover] = useState(null);
  const display = hover ?? value;

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
      <span style={{ display: 'inline-flex', gap: 1 }} onMouseLeave={() => setHover(null)}>
        {[1, 2, 3, 4, 5].map((i) => {
          const filled = display >= i;
          const half = !filled && display >= i - 0.5;
          return (
            <span key={i}
              onMouseEnter={() => interactive && setHover(i)}
            >
              <Star
                filled={filled}
                half={half && !interactive}
                size={size}
                hoverable={interactive}
                onClick={interactive ? () => onChange(i) : undefined}
              />
            </span>
          );
        })}
      </span>
      {showValue && (
        <span style={{ marginLeft: 6, fontSize: Math.round(size * 0.7), color: 'var(--text-secondary)', fontWeight: 600 }}>
          {Number(value).toFixed(1)}
          {count != null && <span style={{ marginLeft: 4, color: 'var(--text-muted)', fontWeight: 400 }}>({count})</span>}
        </span>
      )}
    </span>
  );
}
