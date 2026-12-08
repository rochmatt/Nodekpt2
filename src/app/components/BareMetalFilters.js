'use client';

/**
 * Filter sidebar for /marketplace/bare-metal. CPU search, country, price/hour,
 * RAM slider, disk slider, drive type.
 *
 * Real-time: every control commits automatically via a short debounce — typing
 * in search or dragging a slider settles ~280ms after the user stops, then
 * pushes to the parent which re-queries. No Apply button. A small "Reset" link
 * in the header clears everything when filters are active.
 *
 * Filter shape: { q, country, driveType, minRam, maxRam, minDisk, maxDisk, minIdr, maxIdr }
 */
import { useState, useEffect, useRef, useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { SlidersHorizontal, Search, RotateCcw, Check } from 'lucide-react';
import { RovingGroup } from '../lib/a11yFilters';
import { regionName } from '../lib/countryFlag';

const TEAL = '#0f766e';
const DEBOUNCE_MS = 280;

// Country name → ISO alpha-2 for the flag list (mirrors the bare-metal page).
const BM_COUNTRY_CODE = {
  Australia: 'au', Canada: 'ca', Finland: 'fi', France: 'fr', Germany: 'de',
  Poland: 'pl', Singapore: 'sg', 'United Kingdom': 'gb', 'United States': 'us',
  India: 'in', Netherlands: 'nl', Spain: 'es', Italy: 'it', Portugal: 'pt',
};

/**
 * `embedded` — when true (used inside MobileFilterSheet) we drop the fixed
 * sidebar width + the redundant internal header (the sheet has its own) and
 * let the filters span the full width of the parent sheet.
 */
export default function BareMetalFilters({ filters, facets, onChange, embedded = false }) {
  const t = useTranslations('bareMetalFilter');
  const locale = useLocale();
  const [draft, setDraft] = useState(filters);
  const applied = useRef(filters);
  const debounceRef = useRef(null);

  // External changes to the applied filters (e.g. a parent-driven reset) sync
  // back into the draft so the controls reflect reality.
  useEffect(() => {
    if (!shallowEqual(filters, applied.current)) { setDraft(filters); applied.current = filters; }
  }, [filters]);

  // Debounced auto-commit: whenever the draft diverges from what's applied,
  // push it up after a short pause. Keystrokes / slider drags coalesce into a
  // single request instead of firing on every change.
  useEffect(() => {
    if (shallowEqual(draft, applied.current)) return undefined;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      applied.current = draft;
      onChange(draft);
    }, DEBOUNCE_MS);
    return () => clearTimeout(debounceRef.current);
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const reset = () => {
    clearTimeout(debounceRef.current);
    applied.current = {};
    setDraft({});
    onChange({});
  };
  const active = countActive(draft);

  // RAM slider always starts at 16 GB — even if the data has smaller servers,
  // entry-level inventory for our bare-metal range starts there. Keeps the
  // useful slider area compact instead of stretching the low-end into 1–15 GB.
  const ramMin = Math.min(16, facets?.ram?.min || 16);
  const ramMax = facets?.ram?.max || 256;
  const diskMin = 0; // selalu mulai dari 0 GB
  // Cap the disk slider at 22 TB — the largest single drive Hetzner offers.
  // Without the cap a few outlier servers push the max to ~65 TB and squash
  // the useful part of the range. (1 TB = 1000 GB to match formatValue.)
  const DISK_CAP_GB = 22000;
  const diskMax = Math.min(facets?.disk?.max || 1000, DISK_CAP_GB);

  // Embedded (sheet) variant: full-width, no sidebar chrome, no internal header
  // (the sheet provides its own). Desktop sidebar variant keeps the fixed 280px
  // sticky panel + the title header.
  const asideStyle = embedded
    ? { width: '100%', background: 'transparent', border: 'none', boxShadow: 'none' }
    : { width: 280, flexShrink: 0, position: 'sticky', top: 16, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, boxShadow: '0 1px 2px rgba(15,23,42,0.04)' };
  const bodyPad = embedded ? '4px 0 8px' : '14px 16px 16px';

  return (
    <aside style={asideStyle}>
      {!embedded && (
        <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--border-color)', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <SlidersHorizontal size={15} color={TEAL} strokeWidth={2.2} /> {t('title')}
          {active > 0 && (
            <>
              <button type="button" onClick={reset}
                style={{ marginLeft: 'auto', background: 'transparent', border: 'none', color: 'var(--text-muted-strong)', fontSize: 11.5, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0 }}>
                <RotateCcw size={12} /> {t('reset')}
              </button>
              <span style={{ background: TEAL, color: '#fff', borderRadius: 999, fontSize: 10, padding: '2px 7px', fontWeight: 700, minWidth: 20, textAlign: 'center' }}>{active}</span>
            </>
          )}
        </div>
      )}

      <div style={{ padding: bodyPad }}>
        <Section title={t('searchCpu')}>
          <div style={{ position: 'relative' }}>
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: 10, top: 10 }} />
            <input value={draft.q || ''} onChange={(e) => set({ q: e.target.value || undefined })} placeholder={t('searchPlaceholder')} style={{ ...inputStyle, paddingLeft: 30 }} />
          </div>
        </Section>

        <Section title={t('location')}>
          {/* Checkbox list with flags (Lovable-style). MULTI-select — `country`
              is a comma-separated list; clicking a row toggles that country. */}
          <RovingGroup as="ul" signature={(facets?.countries || []).length} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {(facets?.countries || []).length === 0 && (
              <li style={{ fontSize: 13, color: 'var(--text-muted-strong)', padding: '4px 2px' }}>{t('allCountries')}</li>
            )}
            {(facets?.countries || []).map((c) => {
              const code = BM_COUNTRY_CODE[c];
              const selectedC = String(draft.country || '').split(',').map((s) => s.trim()).filter(Boolean);
              const activeC = selectedC.includes(c);
              return (
                <li key={c}>
                  <button
                    type="button"
                    data-roving
                    onClick={() => set({ country: (activeC ? selectedC.filter((x) => x !== c) : [...selectedC, c]).join(',') || undefined })}
                    aria-pressed={activeC}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                      padding: '6px 4px', border: 0, borderRadius: 8,
                      background: activeC ? 'rgba(13,148,136,0.06)' : 'transparent',
                      cursor: 'pointer', textAlign: 'left', transition: 'background 0.12s ease',
                    }}
                    onMouseEnter={(e) => { if (!activeC) e.currentTarget.style.background = 'var(--bg-primary)'; }}
                    onMouseLeave={(e) => { if (!activeC) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <span style={{
                      display: 'grid', placeItems: 'center', width: 18, height: 18, flexShrink: 0,
                      border: '1.5px solid ' + (activeC ? TEAL : 'var(--border-color-hover)'),
                      background: activeC ? TEAL : 'var(--bg-card)', borderRadius: 4, color: '#fff',
                    }}>{activeC && <Check size={12} strokeWidth={3} />}</span>
                    {code
                      ? <img src={`https://flagcdn.com/w40/${code}.png`} alt={c} style={{ width: 18, height: 13, borderRadius: 2, objectFit: 'cover', flexShrink: 0 }} />
                      : <span style={{ fontSize: 16, lineHeight: 1, flexShrink: 0 }}>📍</span>}
                    <span style={{
                      flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, color: 'var(--text-primary)',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', letterSpacing: '-0.005em',
                    }}>{regionName(code, locale) || c}</span>
                  </button>
                </li>
              );
            })}
          </RovingGroup>
        </Section>

        <Section title={t('pricePerHour')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MoneyInput placeholder={t('min')} value={draft.minIdr} onChange={(v) => set({ minIdr: v })} />
            <span style={{ color: 'var(--border-color-hover)', fontSize: 12 }}>—</span>
            <MoneyInput placeholder={t('max')} value={draft.maxIdr} onChange={(v) => set({ maxIdr: v })} />
          </div>
        </Section>

        <Section title={t('ram')}>
          <RangeSlider labelMin={`${t('ram')} ${t('min')}`} labelMax={`${t('ram')} ${t('max')}`} min={ramMin} max={ramMax} step={1}
            valueMin={Number(draft.minRam) || ramMin} valueMax={Number(draft.maxRam) || ramMax}
            formatValue={(v) => `${v} GB`}
            onChange={(lo, hi) => set({ minRam: lo === ramMin ? undefined : lo, maxRam: hi === ramMax ? undefined : hi })} />
        </Section>

        <Section title={t('disk')}>
          <RangeSlider labelMin={`${t('disk')} ${t('min')}`} labelMax={`${t('disk')} ${t('max')}`} min={diskMin} max={diskMax} step={Math.max(1, Math.round((diskMax - diskMin) / 100))}
            valueMin={Number(draft.minDisk) || diskMin} valueMax={Number(draft.maxDisk) || diskMax}
            formatValue={(v) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 ? 1 : 0)} TB` : `${v} GB`)}
            onChange={(lo, hi) => set({ minDisk: lo === diskMin ? undefined : lo, maxDisk: hi === diskMax ? undefined : hi })} />
        </Section>

        <Section title={t('driveType')} last>
          <RovingGroup signature={(facets?.driveTypes || []).length} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <Chip active={!draft.driveType} onClick={() => set({ driveType: undefined })}>{t('allDriveTypes')}</Chip>
            {(facets?.driveTypes || []).map((d) => (
              <Chip key={d} active={draft.driveType === d} onClick={() => set({ driveType: d })}>{d}</Chip>
            ))}
          </RovingGroup>
        </Section>
      </div>

      <style jsx global>{`
        .bm-range-input { position:absolute; inset:0; width:100%; height:28px; background:transparent; appearance:none; -webkit-appearance:none; pointer-events:none; margin:0; }
        .bm-range-input::-webkit-slider-thumb { -webkit-appearance:none; appearance:none; width:24px; height:24px; background:var(--bg-card); border:2px solid ${TEAL}; border-radius:50%; cursor:grab; pointer-events:auto; box-shadow:0 1px 3px rgba(15,23,42,0.18); }
        .bm-range-input::-moz-range-thumb { width:24px; height:24px; background:var(--bg-card); border:2px solid ${TEAL}; border-radius:50%; cursor:grab; pointer-events:auto; box-shadow:0 1px 3px rgba(15,23,42,0.18); }
        .bm-range-input::-moz-range-track, .bm-range-input::-webkit-slider-runnable-track { background:transparent; border:none; }
        .bm-num::-webkit-outer-spin-button, .bm-num::-webkit-inner-spin-button { -webkit-appearance:none; margin:0; }
      `}</style>
    </aside>
  );
}

export function countActive(f = {}) {
  let n = 0;
  if (f.q) n++;
  if (f.country) n++;
  if (f.driveType) n++;
  if (f.minRam || f.maxRam) n++;
  if (f.minDisk || f.maxDisk) n++;
  if (f.minIdr || f.maxIdr) n++;
  return n;
}

function shallowEqual(a = {}, b = {}) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const va = a[k], vb = b[k];
    const ea = va === undefined || va === null || va === '';
    const eb = vb === undefined || vb === null || vb === '';
    if (ea && eb) continue;
    if (String(va) !== String(vb)) return false;
  }
  return true;
}

const inputStyle = { width: '100%', padding: '9px 11px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 13.5, color: 'var(--text-primary)', outline: 'none', transition: 'all 150ms ease' };

function Section({ title, children, last = false }) {
  // role=group + aria-labelledby names each filter category for screen readers.
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId} style={{ paddingBottom: 14, marginBottom: 14, borderBottom: last ? 'none' : '1px solid var(--border-color)' }}>
      <div id={titleId} style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button type="button" data-roving aria-pressed={active} onClick={onClick}
      style={{ background: active ? TEAL : 'var(--bg-primary)', color: active ? '#fff' : 'var(--text-secondary)', border: `1px solid ${active ? TEAL : 'var(--border-color)'}`, borderRadius: 999, padding: '5px 12px', fontSize: 12, fontWeight: active ? 600 : 500, cursor: 'pointer', boxShadow: active ? '0 1px 3px rgba(13,148,136,0.25)' : 'none' }}>{children}</button>
  );
}

function MoneyInput({ value, onChange, placeholder }) {
  return (
    <div style={{ position: 'relative', flex: 1 }}>
      <span style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: 'var(--text-muted-strong)', fontWeight: 600, pointerEvents: 'none' }}>Rp</span>
      <input type="number" placeholder={placeholder} value={value || ''} onChange={(e) => onChange(e.target.value || undefined)} className="bm-num"
        style={{ ...inputStyle, padding: '8px 8px 8px 28px', MozAppearance: 'textfield' }} />
    </div>
  );
}

function RangeSlider({ min, max, step = 1, valueMin, valueMax, formatValue, labelMin, labelMax, onChange }) {
  const lo = Math.min(valueMin, valueMax);
  const hi = Math.max(valueMin, valueMax);
  const span = max - min || 1;
  const pctLo = ((lo - min) / span) * 100;
  const pctHi = ((hi - min) / span) * 100;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 10 }}>
        <span>{formatValue(lo)}</span>
        <span style={{ color: 'var(--border-color-hover)' }}>—</span>
        <span>{formatValue(hi)}</span>
      </div>
      <div style={{ position: 'relative', height: 28 }}>
        <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 4, marginTop: -2, background: 'var(--bg-tertiary)', borderRadius: 999 }} />
        <div style={{ position: 'absolute', top: '50%', left: `${pctLo}%`, right: `${100 - pctHi}%`, height: 4, marginTop: -2, background: TEAL, borderRadius: 999 }} />
        <input type="range" min={min} max={max} step={step} value={lo} aria-label={labelMin} aria-valuetext={formatValue(lo)} onChange={(e) => onChange(Math.min(Number(e.target.value), hi), hi)} className="bm-range-input" style={{ zIndex: lo > max - hi ? 3 : 2 }} />
        <input type="range" min={min} max={max} step={step} value={hi} aria-label={labelMax} aria-valuetext={formatValue(hi)} onChange={(e) => onChange(lo, Math.max(Number(e.target.value), lo))} className="bm-range-input" style={{ zIndex: 3 }} />
      </div>
    </div>
  );
}
