'use client';

/**
 * Sidebar filter for /marketplace. Stateless — parent owns the filter object
 * and re-runs the listing query each time we call `onChange`. Mobile-first:
 * the panel collapses into a single "Filter" pill that expands into a
 * full-width drawer when tapped, so a small viewport stays clean.
 *
 * Filter shape (parent reads/writes the same keys):
 *   { search, location, sortBy, page, minPrice, maxPrice,
 *     minCpu, minRam, minDisk, inStock, featured }
 */

import { useState, useEffect, useRef, useMemo, useId } from 'react';
import { useTranslations } from 'next-intl';
import { SlidersHorizontal, X, Check } from 'lucide-react';
import { RovingGroup, useFilterSheetA11y } from '../lib/a11yFilters';
// Location → ISO-3166 alpha-2 comes from the shared resolver. This component is
// fed RAW location strings ("Surabaya, Indonesia"), which the old local copy
// couldn't parse — the shared one splits comma segments itself.
import { countryCodeFromLocation as ccFromLocation } from '../lib/countryFlag';

// Slider bounds — VPS specs realistically span these ranges in the catalog.
// Edge values (VCPU_MIN, VCPU_MAX) double as the "no filter" defaults:
// when both handles sit at the edges, the filter is treated as cleared.
const VCPU_MIN = 1;
const VCPU_MAX = 32;
const RAM_MIN_GB = 1;
const RAM_MAX_GB = 256;

export default function MarketplaceFilters({ filters, locations, onChange, onReset }) {
  const t = useTranslations('marketplace');
  const [open, setOpen] = useState(false);
  // Mobile drawer keyboard a11y: focus in on open, trap Tab, Esc + return focus.
  const drawerRef = useRef(null);
  const triggerRef = useRef(null);
  useFilterSheetA11y(open, drawerRef, { onClose: () => setOpen(false), triggerRef });

  // Filter changes stay LOCAL until the user clicks Apply. This lets buyers
  // tweak multiple sliders/inputs without firing a new API request on every
  // mouse-move — only the final, intentional state hits the listing query.
  // We seed from `filters` and re-sync whenever the parent clears a chip or
  // navigates with new URL params so the panel never drifts out of step.
  const [draft, setDraft] = useState(filters);
  const lastAppliedRef = useRef(filters);

  useEffect(() => {
    // Parent owns canonical state. When its filters change (chip cleared,
    // URL back-button, reset), pull the new values into the draft. We track
    // the last applied snapshot so we don't fight the user's local edits.
    if (!shallowEqual(filters, lastAppliedRef.current)) {
      setDraft(filters);
      lastAppliedRef.current = filters;
    }
  }, [filters]);

  function set(patch) {
    setDraft((d) => ({ ...d, ...patch, page: 1 }));
  }

  function apply() {
    onChange(draft);
    lastAppliedRef.current = draft;
    setOpen(false);
  }

  function resetDraft() {
    // "Reset" wipes the staged filter set without touching applied state.
    // Click Apply afterwards to commit, mirroring the rest of the panel.
    const cleared = { search: filters.search, sortBy: filters.sortBy, page: 1 };
    setDraft(cleared);
  }

  const dirty = useMemo(() => !shallowEqual(draft, lastAppliedRef.current), [draft]);

  const body = (
    <div style={{ padding: '14px 16px 16px' }}>
      <Section title={t('filterLocationLabel')}>
        {/* Lovable-style checkbox list: flag + name + optional count. MULTI
            select — `location` is a comma-separated list; clicking a row toggles
            that country in/out, so several can be active at once. `locations`
            can be a plain string list OR objects {name, count} to show counts
            once the backend supplies them. */}
        <RovingGroup as="ul" signature={locations.length} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {locations.map((loc) => {
            const name = typeof loc === 'string' ? loc : loc?.name;
            if (!name) return null;
            const count = typeof loc === 'object' && loc !== null ? loc.count : null;
            const cc = ccFromLocation(name);
            const selected = String(draft.location || '').split(',').map((s) => s.trim()).filter(Boolean);
            const active = selected.includes(name);
            return (
              <li key={name}>
                <button
                  type="button"
                  data-roving
                  onClick={() => set({ location: (active ? selected.filter((x) => x !== name) : [...selected, name]).join(',') })}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    width: '100%', padding: '6px 4px',
                    border: 0, borderRadius: 8,
                    background: 'transparent', cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'background 0.12s ease',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-primary)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  aria-pressed={active}
                >
                  <span aria-hidden="true" style={{
                    display: 'grid', placeItems: 'center',
                    width: 18, height: 18, flexShrink: 0,
                    border: '1.5px solid ' + (active ? 'var(--accent-primary)' : 'var(--border-color-hover)'),
                    background: active ? 'var(--accent-primary)' : 'var(--bg-card)',
                    borderRadius: 4, color: 'var(--text-inverse)',
                  }}>
                    {active && <Check size={12} strokeWidth={3} />}
                  </span>
                  {cc
                    ? <img src={`https://flagcdn.com/w40/${cc}.png`} alt="" aria-hidden="true" style={{ width: 20, height: 15, borderRadius: 2, objectFit: 'cover', flexShrink: 0 }} />
                    : <span aria-hidden="true" style={{ fontSize: 16, lineHeight: 1, flexShrink: 0 }}>📍</span>}
                  <span style={{
                    flex: 1, minWidth: 0,
                    fontSize: 14, color: 'var(--text-primary)', fontWeight: 600,
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    letterSpacing: '-0.005em',
                  }}>{name}</span>
                  {count != null && (
                    <span style={{ fontSize: 12, color: 'var(--tint-accent-fg)', fontWeight: 700, flexShrink: 0 }}>{count}</span>
                  )}
                </button>
              </li>
            );
          })}
        </RovingGroup>
      </Section>

      <Section title={t('filterPriceLabel')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <PriceInput
            placeholder={t('filterPriceMin')}
            value={draft.minPrice}
            onChange={(v) => set({ minPrice: v })}
          />
          <span style={{ color: 'var(--border-color-hover)', fontSize: 12 }}>—</span>
          <PriceInput
            placeholder={t('filterPriceMax')}
            value={draft.maxPrice}
            onChange={(v) => set({ maxPrice: v })}
          />
        </div>
      </Section>

      <Section title={t('filterVcpu')}>
        <RangeSlider
          label={t('filterVcpu')}
          min={VCPU_MIN}
          max={VCPU_MAX}
          step={1}
          valueMin={Number(draft.minCpu) || VCPU_MIN}
          valueMax={Number(draft.maxCpu) || VCPU_MAX}
          formatValue={(v) => `${v} vCPU`}
          onChange={(lo, hi) => set({
            minCpu: lo === VCPU_MIN ? undefined : lo,
            maxCpu: hi === VCPU_MAX ? undefined : hi,
          })}
        />
      </Section>

      <Section title={t('filterRam')}>
        <RangeSlider
          label={t('filterRam')}
          min={RAM_MIN_GB}
          max={RAM_MAX_GB}
          step={1}
          valueMin={draft.minRam ? Math.round(Number(draft.minRam) / 1024) : RAM_MIN_GB}
          valueMax={draft.maxRam ? Math.round(Number(draft.maxRam) / 1024) : RAM_MAX_GB}
          formatValue={(v) => `${v} GB`}
          onChange={(lo, hi) => set({
            // Backend stores RAM in MB — the slider works in GB units.
            minRam: lo === RAM_MIN_GB ? undefined : lo * 1024,
            maxRam: hi === RAM_MAX_GB ? undefined : hi * 1024,
          })}
        />
      </Section>

      <Section title={t('filterDisk')} last={false}>
        {/* Disk uses Min/Max inputs (not a slider) because the range is wide
            and buyers often have an exact target (e.g. "exactly 200 GB"). */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SizeInput
            placeholder={t('filterPriceMin')}
            value={draft.minDisk}
            onChange={(v) => set({ minDisk: v })}
          />
          <span style={{ color: 'var(--border-color-hover)', fontSize: 12 }}>—</span>
          <SizeInput
            placeholder={t('filterPriceMax')}
            value={draft.maxDisk}
            onChange={(v) => set({ maxDisk: v })}
          />
        </div>
      </Section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 4 }}>
        <SwitchRow
          label={t('filterInStockSwitch')}
          checked={Boolean(draft.inStock)}
          onChange={(v) => set({ inStock: v })}
        />
        <SwitchRow
          label={t('filterFeaturedSwitch')}
          checked={Boolean(draft.featured)}
          onChange={(v) => set({ featured: v })}
        />
      </div>

      {/* Action row — Apply commits the staged draft to the parent so the
          listing actually re-queries. Reset wipes the draft (still staged
          until Apply, mirroring the rest of the panel). Apply is the
          primary CTA whenever the draft differs from the applied set. */}
      <div style={{
        marginTop: 18,
        display: 'flex',
        gap: 8,
      }}>
        <button
          onClick={resetDraft}
          disabled={!hasActiveFilters(draft)}
          style={{
            flex: '0 0 auto',
            background: 'transparent',
            color: hasActiveFilters(draft) ? 'var(--text-secondary)' : 'var(--text-placeholder)',
            border: '1px solid var(--border-color)', borderRadius: 8,
            padding: '9px 12px', fontSize: 12, fontWeight: 500,
            cursor: hasActiveFilters(draft) ? 'pointer' : 'not-allowed',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            transition: 'all 150ms ease',
          }}
        >
          <X size={13} /> {t('filterReset')}
        </button>
        <button
          onClick={apply}
          disabled={!dirty}
          style={{
            flex: 1,
            background: dirty ? 'var(--accent-primary)' : 'var(--border-color)',
            color: dirty ? 'var(--text-inverse)' : 'var(--text-tertiary)',
            border: `1px solid ${dirty ? 'var(--accent-primary)' : 'var(--border-color)'}`,
            borderRadius: 8,
            padding: '9px 12px', fontSize: 13, fontWeight: 600,
            cursor: dirty ? 'pointer' : 'not-allowed',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            transition: 'all 150ms ease',
            boxShadow: dirty ? '0 1px 3px rgba(13,148,136,0.25)' : 'none',
          }}
        >
          <Check size={14} /> {t('filterApply')}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile trigger pill — shows below the search bar on narrow viewports.
          The desktop sidebar version uses the same body directly. */}
      <button
        ref={triggerRef}
        onClick={() => setOpen(true)}
        className="mp-filter-mobile-trigger"
        aria-expanded={open}
        aria-controls="mp-filter-drawer"
        aria-haspopup="dialog"
        style={{
          display: 'none',
          background: 'var(--bg-card)', border: '1px solid var(--border-color-hover)', borderRadius: 7,
          padding: '8px 12px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)',
          cursor: 'pointer', alignItems: 'center', gap: 6,
          position: 'relative',
        }}
      >
        <SlidersHorizontal size={14} /> {t('filterTitle')}
        {countActive(filters) > 0 && (
          <span style={{
            background: 'var(--accent-primary)', color: 'var(--text-inverse)',
            borderRadius: 999, fontSize: 10, padding: '1px 6px',
            fontWeight: 700,
          }}>{countActive(draft)}</span>
        )}
      </button>

      {/* Desktop inline sidebar — no maxHeight/scroll: content flows
          naturally and the column doesn't sprout a second scrollbar. */}
      <aside
        className="mp-filter-desktop"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          position: 'sticky', top: 80,
          boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
        }}
      >
        <div style={{
          padding: '14px 16px 10px',
          borderBottom: '1px solid var(--bg-secondary)',
          fontSize: 14, fontWeight: 600,
          color: 'var(--text-primary)',
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <SlidersHorizontal size={15} color="#0d9488" strokeWidth={2.2} /> {t('filterTitle')}
          {countActive(filters) > 0 && (
            <span style={{
              marginLeft: 'auto',
              background: 'var(--accent-primary)', color: 'var(--text-inverse)',
              borderRadius: 999, fontSize: 10, padding: '2px 7px',
              fontWeight: 700,
              minWidth: 20, textAlign: 'center',
            }}>{countActive(draft)}</span>
          )}
        </div>
        {body}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(15,23,42,0.55)',
            zIndex: 1500,
            display: 'flex', alignItems: 'flex-end',
          }}
        >
          <div
            ref={drawerRef}
            id="mp-filter-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('filterTitle')}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)', width: '100%',
              maxHeight: '80vh', overflowY: 'auto',
              borderTopLeftRadius: 14, borderTopRightRadius: 14,
            }}
          >
            <div style={{
              padding: '14px 16px',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <SlidersHorizontal size={14} color="#0d9488" /> {t('filterTitle')}
              </div>
              <button onClick={() => setOpen(false)} aria-label={t('filterClose')} style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 4,
              }}>
                <X size={18} />
              </button>
            </div>
            {body}
            {/* Drawer footer only needs a Close — the in-body Apply button
                already handles commits and closes the drawer. */}
            <div style={{ padding: 12, borderTop: '1px solid var(--border-color)', position: 'sticky', bottom: 0, background: 'var(--bg-card)' }}>
              <button
                onClick={() => setOpen(false)}
                style={{
                  width: '100%',
                  background: 'var(--bg-card)', color: 'var(--text-secondary)',
                  border: '1px solid var(--border-color)', borderRadius: 7,
                  padding: '10px 14px', fontSize: 14, fontWeight: 500,
                  cursor: 'pointer',
                }}
              >{t('filterClose')}</button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @media (max-width: 900px) {
          :global(.mp-filter-mobile-trigger) { display: inline-flex !important; }
          :global(.mp-filter-desktop) { display: none !important; }
        }
        /* Strip the WebKit number-input arrows so the price field reads
           as a clean money field — the "Rp" prefix already disambiguates. */
        :global(.mp-price-input::-webkit-outer-spin-button),
        :global(.mp-price-input::-webkit-inner-spin-button) {
          -webkit-appearance: none;
          margin: 0;
        }
        /* Dual-range slider styling. Both <input type="range"> elements
           overlap on top of the visible track + colored fill div. The
           inputs themselves are transparent; only their thumbs are visible. */
        :global(.mp-range-input) {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 22px;
          background: transparent;
          appearance: none;
          -webkit-appearance: none;
          pointer-events: none;
          margin: 0;
        }
        :global(.mp-range-input::-webkit-slider-thumb) {
          -webkit-appearance: none;
          appearance: none;
          width: 18px;
          height: 18px;
          background: var(--bg-card);
          border: 2px solid var(--accent-primary);
          border-radius: 50%;
          cursor: grab;
          pointer-events: auto;
          box-shadow: 0 1px 3px rgba(15,23,42,0.18);
          transition: transform 120ms ease, box-shadow 120ms ease;
        }
        :global(.mp-range-input::-webkit-slider-thumb:hover) {
          transform: scale(1.1);
          box-shadow: 0 2px 6px rgba(13,148,136,0.35);
        }
        :global(.mp-range-input::-webkit-slider-thumb:active) {
          cursor: grabbing;
          transform: scale(1.15);
        }
        :global(.mp-range-input::-moz-range-thumb) {
          width: 18px;
          height: 18px;
          background: var(--bg-card);
          border: 2px solid var(--accent-primary);
          border-radius: 50%;
          cursor: grab;
          pointer-events: auto;
          box-shadow: 0 1px 3px rgba(15,23,42,0.18);
        }
        :global(.mp-range-input::-moz-range-track),
        :global(.mp-range-input::-webkit-slider-runnable-track) {
          background: transparent;
          border: none;
        }
      `}</style>
    </>
  );
}

/** Shallow compare for filter objects — sufficient since values are scalars. */
function shallowEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    // Treat undefined/null/'' as equivalent so a freshly-cleared field
    // doesn't flag the draft as dirty against an absent canonical key.
    const va = a[k];
    const vb = b[k];
    const emptyA = va === undefined || va === null || va === '';
    const emptyB = vb === undefined || vb === null || vb === '';
    if (emptyA && emptyB) continue;
    if (va !== vb) return false;
  }
  return true;
}

export function hasActiveFilters(f) {
  return Boolean(
    f.location || f.minPrice || f.maxPrice ||
    f.minCpu || f.maxCpu ||
    f.minRam || f.maxRam ||
    f.minDisk || f.maxDisk ||
    f.inStock || f.featured
  );
}

export function countActive(f) {
  let n = 0;
  if (f.location) n++;
  if (f.minPrice || f.maxPrice) n++;
  if (f.minCpu || f.maxCpu) n++;
  if (f.minRam || f.maxRam) n++;
  if (f.minDisk || f.maxDisk) n++;
  if (f.inStock) n++;
  if (f.featured) n++;
  return n;
}

/* ---------- Composable building blocks ---------- */

/**
 * One filter section — title + content + bottom divider. Sentence case
 * heading reads softer than ALL-CAPS uppercase, and the divider keeps
 * sections visually grouped without overloading the panel.
 */
function Section({ title, children, last = false }) {
  // role=group + aria-labelledby ties each filter category to its heading so a
  // screen reader announces "<heading>, group" when entering it.
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId} style={{
      paddingBottom: 14,
      marginBottom: 14,
      borderBottom: last ? 'none' : '1px solid var(--bg-secondary)',
    }}>
      <div id={titleId} style={{
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--text-tertiary)',
        marginBottom: 8,
        letterSpacing: 0.1,
      }}>{title}</div>
      {children}
    </div>
  );
}

function ChipRow({ children }) {
  return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{children}</div>;
}

/**
 * Pill button that highlights when active. Subtle hover + active states
 * give the panel a more polished, app-like feel vs raw button styling.
 */
function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        background: active ? 'var(--accent-primary)' : 'var(--bg-primary)',
        color: active ? 'var(--text-inverse)' : 'var(--text-secondary)',
        border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-color)'}`,
        borderRadius: 999,
        padding: '5px 12px',
        fontSize: 12,
        fontWeight: active ? 600 : 500,
        cursor: 'pointer',
        transition: 'all 150ms ease',
        boxShadow: active ? '0 1px 3px rgba(13,148,136,0.25)' : 'none',
      }}
      onMouseEnter={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'var(--bg-card)';
          e.currentTarget.style.borderColor = 'var(--border-color-hover)';
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'var(--bg-primary)';
          e.currentTarget.style.borderColor = 'var(--border-color)';
        }
      }}
    >{children}</button>
  );
}

/**
 * Soft-rounded number input with a leading "Rp" hint. Hides the native
 * spinner so the field reads as a clean money field.
 */
function PriceInput({ value, onChange, placeholder }) {
  return (
    <div style={{ position: 'relative', flex: 1 }}>
      <span style={{
        position: 'absolute',
        left: 10, top: '50%', transform: 'translateY(-50%)',
        fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600,
        pointerEvents: 'none',
      }}>Rp</span>
      <input
        type="number"
        placeholder={placeholder}
        value={value || ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="mp-price-input"
        style={{
          width: '100%',
          padding: '8px 10px 8px 30px',
          background: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
          borderRadius: 8,
          fontSize: 13,
          color: 'var(--text-primary)',
          outline: 'none',
          transition: 'all 150ms ease',
          MozAppearance: 'textfield',
        }}
        onFocus={(e) => {
          e.currentTarget.style.background = 'var(--bg-card)';
          e.currentTarget.style.borderColor = 'var(--accent-primary)';
          e.currentTarget.style.boxShadow = '0 0 0 3px rgba(13,148,136,0.1)';
        }}
        onBlur={(e) => {
          e.currentTarget.style.background = 'var(--bg-primary)';
          e.currentTarget.style.borderColor = 'var(--border-color)';
          e.currentTarget.style.boxShadow = 'none';
        }}
      />
    </div>
  );
}

const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  background: 'var(--bg-primary)',
  border: '1px solid var(--border-color)',
  borderRadius: 8,
  fontSize: 13,
  color: 'var(--text-primary)',
  outline: 'none',
  cursor: 'pointer',
  transition: 'all 150ms ease',
  // Native chevron is preserved; just match the input feel
  appearance: 'auto',
};

// Smooth, modern select: native arrow stripped, custom chevron, larger text.
const selectStyle = {
  width: '100%', padding: '10px 34px 10px 12px', backgroundColor: 'var(--bg-primary)',
  border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 14, fontWeight: 500, color: 'var(--text-primary)',
  outline: 'none', cursor: 'pointer', appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat', backgroundPosition: 'right 11px center', backgroundSize: '15px',
  transition: 'all 150ms ease',
};

/**
 * Generic size input — twin of PriceInput but for GB values (no Rp prefix,
 * "GB" suffix instead). Used for the Disk Min/Max field.
 */
function SizeInput({ value, onChange, placeholder }) {
  return (
    <div style={{ position: 'relative', flex: 1 }}>
      <input
        type="number"
        placeholder={placeholder}
        value={value || ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="mp-price-input"
        style={{
          width: '100%',
          padding: '8px 30px 8px 10px',
          background: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
          borderRadius: 8,
          fontSize: 13,
          color: 'var(--text-primary)',
          outline: 'none',
          transition: 'all 150ms ease',
          MozAppearance: 'textfield',
        }}
        onFocus={(e) => {
          e.currentTarget.style.background = 'var(--bg-card)';
          e.currentTarget.style.borderColor = 'var(--accent-primary)';
          e.currentTarget.style.boxShadow = '0 0 0 3px rgba(13,148,136,0.1)';
        }}
        onBlur={(e) => {
          e.currentTarget.style.background = 'var(--bg-primary)';
          e.currentTarget.style.borderColor = 'var(--border-color)';
          e.currentTarget.style.boxShadow = 'none';
        }}
      />
      <span style={{
        position: 'absolute',
        right: 10, top: '50%', transform: 'translateY(-50%)',
        fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600,
        pointerEvents: 'none',
      }}>GB</span>
    </div>
  );
}

/**
 * Dual-handle range slider. Two stacked native <input type="range"> elements
 * overlap; the visible track + colored fill between handles are pseudo-styled
 * via CSS classes. The hidden handle of the back input is always behind the
 * front one — the front handle z-indexes high when its value is closer to
 * the cursor side, so the user can grab whichever side they want.
 *
 * Native ranges keep us free of touch-handling code (mouse + touch + keyboard
 * all work for free) — much smaller than rolling our own drag math.
 */
function RangeSlider({ label, min, max, step = 1, valueMin, valueMax, formatValue, onChange }) {
  const t = useTranslations('marketplace');
  // Guard against transient invalid states while the user drags one handle
  // past the other; we always emit `lo <= hi`.
  const lo = Math.min(valueMin, valueMax);
  const hi = Math.max(valueMin, valueMax);
  const pctLo = ((lo - min) / (max - min)) * 100;
  const pctHi = ((hi - min) / (max - min)) * 100;

  function handleLo(e) {
    const v = Math.min(Number(e.target.value), hi);
    onChange(v, hi);
  }
  function handleHi(e) {
    const v = Math.max(Number(e.target.value), lo);
    onChange(lo, v);
  }

  return (
    <div className="mp-range-wrap">
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        fontSize: 12, fontWeight: 600, color: 'var(--text-primary)',
        marginBottom: 10,
      }}>
        <span>{formatValue(lo)}</span>
        <span style={{ color: 'var(--border-color-hover)', margin: '0 6px' }}>—</span>
        <span>{formatValue(hi)}</span>
      </div>

      <div style={{ position: 'relative', height: 22 }}>
        {/* Track background */}
        <div style={{
          position: 'absolute', top: '50%', left: 0, right: 0,
          height: 4, marginTop: -2,
          background: 'var(--border-color)', borderRadius: 999,
        }} />
        {/* Active fill between handles */}
        <div style={{
          position: 'absolute', top: '50%',
          left: `${pctLo}%`, right: `${100 - pctHi}%`,
          height: 4, marginTop: -2,
          background: 'var(--accent-primary)', borderRadius: 999,
        }} />
        {/* Lower handle (z-index higher when user is dragging from the
            min side — heuristic: lower handle is the one closer to its
            edge). Both inputs share the full track; pointer-events disabled
            on the track itself so the handles get clicks. */}
        <input
          type="range" min={min} max={max} step={step}
          aria-label={`${label} ${t('filterPriceMin')}`} aria-valuetext={formatValue(lo)}
          value={lo} onChange={handleLo}
          className="mp-range-input"
          style={{ zIndex: lo > max - hi ? 3 : 2 }}
        />
        <input
          type="range" min={min} max={max} step={step}
          aria-label={`${label} ${t('filterPriceMax')}`} aria-valuetext={formatValue(hi)}
          value={hi} onChange={handleHi}
          className="mp-range-input"
          style={{ zIndex: 3 }}
        />
      </div>
    </div>
  );
}

/**
 * Toggle row with a custom switch UI — feels more "app" than a checkbox.
 * Click the label or the switch to flip state.
 */
function SwitchRow({ label, checked, onChange }) {
  return (
    <label style={{
      display: 'flex', alignItems: 'center', gap: 10,
      fontSize: 13, color: 'var(--text-secondary)',
      cursor: 'pointer',
      padding: '4px 0',
      userSelect: 'none',
    }}>
      <span style={{
        position: 'relative',
        width: 34, height: 20, flexShrink: 0,
        background: checked ? 'var(--accent-primary)' : 'var(--border-color-hover)',
        borderRadius: 999,
        transition: 'background 180ms ease',
      }}>
        <span style={{
          position: 'absolute',
          top: 2, left: checked ? 16 : 2,
          width: 16, height: 16,
          background: 'var(--bg-card)',
          borderRadius: '50%',
          transition: 'left 180ms ease',
          boxShadow: '0 1px 2px rgba(15,23,42,0.2)',
        }} />
      </span>
      <span style={{ flex: 1 }}>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }}
      />
    </label>
  );
}
