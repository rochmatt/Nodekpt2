'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

const TEAL = 'var(--accent-primary)';
const TEAL_LIGHT = 'var(--accent-primary-light)';
const MUTED = 'var(--text-tertiary)';
const BORDER = 'var(--border-color)';
const TEXT = 'var(--text-primary)';
const SECONDARY = 'var(--accent-secondary)';

const DONUT_PALETTE = [
  '#0d9488', '#0ea5e9', '#f97316', '#a855f7',
  '#f59e0b', '#10b981', '#ef4444', '#64748b',
];

function formatCompact(n) {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'B';
  if (abs >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (abs >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(n));
}

/**
 * Line chart with area fill. Data: [{ date, value }].
 */
export function LineChart({ data, height = 220, label = '', formatY = formatCompact, secondary = null, primaryLabel = '', secondaryLabel = '' }) {
  const [hover, setHover] = useState(null);
  if (!data || data.length === 0) {
    return <EmptyChart height={height} />;
  }
  const hasSecondary = Array.isArray(secondary) && secondary.length === data.length;

  const width = 800;
  const padL = 48;
  const padR = 12;
  const padT = 12;
  const padB = 28;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const maxV = Math.max(1, ...data.map((d) => d.value), ...(hasSecondary ? secondary.map((d) => d.value) : []));
  const minV = Math.min(0, ...data.map(d => d.value), ...(hasSecondary ? secondary.map(d => d.value) : []));
  const spanV = maxV - minV;
  const stepX = data.length > 1 ? chartW / (data.length - 1) : 0;
  const pointX = (i) => padL + i * stepX;
  const pointY = (v) => padT + chartH - ((v - minV) / spanV) * chartH;

  const linePath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${pointX(i)} ${pointY(d.value)}`).join(' ');
  const areaPath = `${linePath} L ${pointX(data.length - 1)} ${pointY(0)} L ${pointX(0)} ${pointY(0)} Z`;
  const secondaryPath = hasSecondary
    ? secondary.map((d, i) => `${i === 0 ? 'M' : 'L'} ${pointX(i)} ${pointY(d.value)}`).join(' ')
    : null;

  // Y-axis ticks (4 lines)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    y: padT + chartH - t * chartH,
    label: formatY(minV + t * spanV),
  }));

  // X-axis: show first, mid, last
  const xLabels = data.length <= 8
    ? data.map((d, i) => ({ x: pointX(i), label: d.date.slice(5) }))
    : [0, Math.floor(data.length / 2), data.length - 1].map((i) => ({ x: pointX(i), label: data[i].date.slice(5) }));

  return (
    <div style={{ position: 'relative' }}>
      {hasSecondary && (
        <div style={{ display: 'flex', gap: 14, justifyContent: 'flex-end', fontSize: 11.5, color: MUTED, marginBottom: 4 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 14, height: 2, background: TEAL, display: 'inline-block' }} />{primaryLabel}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 14, height: 0, borderTop: `2px dashed ${SECONDARY}`, display: 'inline-block' }} />{secondaryLabel}</span>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', overflow: 'visible' }}
        role="img"
        aria-label={label || 'Line chart'}
      >
        <defs>
          <linearGradient id="lineFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={TEAL} stopOpacity="0.18" />
            <stop offset="100%" stopColor={TEAL} stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={width - padR} y1={t.y} y2={t.y} stroke={BORDER} strokeDasharray="2 3" />
            <text x={padL - 8} y={t.y + 4} fontSize="11" fill={MUTED} textAnchor="end">{t.label}</text>
          </g>
        ))}

        <path d={areaPath} fill="url(#lineFill)" />
        <path d={linePath} fill="none" stroke={TEAL} strokeWidth="2" />
        {secondaryPath && <path d={secondaryPath} fill="none" stroke={SECONDARY} strokeWidth="2" strokeDasharray="5 3" />}

        {data.map((d, i) => (
          <g key={i}>
            <circle
              cx={pointX(i)} cy={pointY(d.value)} r="3"
              fill="#fff" stroke={TEAL} strokeWidth="2"
              opacity={hover === i ? 1 : 0.85}
            />
            <rect
              x={pointX(i) - stepX / 2} y={padT}
              width={Math.max(stepX, 12)} height={chartH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              style={{ cursor: 'pointer' }}
            />
          </g>
        ))}

        {xLabels.map((l, i) => (
          <text key={i} x={l.x} y={height - 8} fontSize="11" fill={MUTED} textAnchor="middle">{l.label}</text>
        ))}

        {hover !== null && (
          <g pointerEvents="none">
            <line
              x1={pointX(hover)} x2={pointX(hover)}
              y1={padT} y2={padT + chartH}
              stroke={TEAL} strokeWidth="1" strokeDasharray="2 3" opacity="0.6"
            />
          </g>
        )}
      </svg>

      {hover !== null && (
        <div
          style={{
            position: 'absolute',
            left: `${(pointX(hover) / width) * 100}%`,
            top: 0,
            transform: 'translate(-50%, -100%)',
            background: TEXT, color: '#fff',
            padding: '6px 10px', borderRadius: 6, fontSize: 12,
            pointerEvents: 'none', whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          }}
        >
          <div style={{ fontWeight: 600 }}>{primaryLabel ? `${primaryLabel}: ` : ''}{formatY(data[hover].value)}</div>
          {hasSecondary && <div style={{ fontSize: 11, opacity: 0.85 }}>{secondaryLabel}: {formatY(secondary[hover].value)}</div>}
          <div style={{ opacity: 0.7, fontSize: 11 }}>{data[hover].date}</div>
        </div>
      )}
    </div>
  );
}

/**
 * Horizontal bar list. Data: [{ label, value, sub? }].
 */
export function BarList({ data, formatValue = formatCompact, accent = TEAL_LIGHT }) {
  if (!data || data.length === 0) {
    return <EmptyChart height={120} />;
  }
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {data.map((d, i) => (
        <div key={i}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            fontSize: 13, marginBottom: 4, gap: 12,
          }}>
            <span style={{ color: TEXT, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {d.label}
            </span>
            <span style={{ color: TEXT, fontWeight: 600, flexShrink: 0 }}>
              {formatValue(d.value)}
              {d.sub != null && <span style={{ color: MUTED, fontWeight: 400, marginLeft: 6 }}>· {d.sub}</span>}
            </span>
          </div>
          <div style={{
            height: 6, background: 'var(--bg-secondary)',
            borderRadius: 999, overflow: 'hidden',
          }}>
            <div
              style={{
                height: '100%', width: `${(d.value / max) * 100}%`,
                background: accent, borderRadius: 999,
                transition: 'width 0.4s ease',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Donut chart with side legend. Data: [{ label, value }].
 */
export function DonutChart({ data, size = 180, formatValue = (v) => v }) {
  const filtered = (data || []).filter((d) => d.value > 0);
  if (filtered.length === 0) {
    return <EmptyChart height={size} />;
  }
  const total = filtered.reduce((s, d) => s + d.value, 0);
  const r = size / 2 - 8;
  const cx = size / 2;
  const cy = size / 2;
  const stroke = 22;

  const circumference = 2 * Math.PI * r;
  const lengths = filtered.map((d) => (d.value / total) * circumference);
  const prefixSums = lengths.reduce((acc, len, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + lengths[i - 1]);
    return acc;
  }, []);
  const segments = filtered.map((d, i) => ({
    ...d,
    color: DONUT_PALETTE[i % DONUT_PALETTE.length],
    dashArray: `${lengths[i]} ${circumference - lengths[i]}`,
    dashOffset: -prefixSums[i],
    pct: (d.value / total) * 100,
  }));

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap',
    }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--bg-secondary)" strokeWidth={stroke} />
        {segments.map((s, i) => (
          <circle
            key={i} cx={cx} cy={cy} r={r}
            fill="none" stroke={s.color} strokeWidth={stroke}
            strokeDasharray={s.dashArray}
            strokeDashoffset={s.dashOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{ transition: 'stroke-dasharray 0.4s ease' }}
          />
        ))}
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize="22" fontWeight="600" fill={TEXT}>
          {formatCompact(total)}
        </text>
        <text x={cx} y={cy + 14} textAnchor="middle" fontSize="11" fill={MUTED}>total</text>
      </svg>

      <div style={{ flex: 1, minWidth: 160, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {segments.map((s, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
              <span style={{
                width: 10, height: 10, borderRadius: 2,
                background: s.color, flexShrink: 0,
              }} />
              <span style={{ color: TEXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {s.label}
              </span>
            </div>
            <span style={{ color: MUTED, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
              {formatValue(s.value)} · {s.pct.toFixed(0)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyChart({ height, text }) {
  const t = useTranslations('charts');
  text = text || t('noData');
  return (
    <div style={{
      height, display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: MUTED, fontSize: 13, background: 'var(--bg-secondary)',
      borderRadius: 8,
    }}>
      {text}
    </div>
  );
}
