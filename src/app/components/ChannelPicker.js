'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

// Payment-channel picker. Fetches the channels available for `amount` (QRIS
// always; VA banks once amount ≥ threshold) and renders them with each channel's
// fee + grossed-up total. Renders nothing when only QRIS applies — the buyer
// doesn't need a choice for small amounts. `value`/`onChange` hold the chosen id.
export default function ChannelPicker({ amount, value, onChange, disabled = false }) {
  const t = useTranslations('wallet');
  const [channels, setChannels] = useState([]);

  useEffect(() => {
    const a = Math.round(Number(amount) || 0);
    let stop = false;
    const id = setTimeout(() => {
      if (!a) { setChannels([]); return; }
      api.get(`/api/buyer/payment/channels?amount=${a}`)
        .then((r) => { if (!stop) setChannels(r.channels || []); })
        .catch(() => { if (!stop) setChannels([]); });
    }, 350);
    return () => { stop = true; clearTimeout(id); };
  }, [amount]);

  // If the chosen channel falls away (amount dropped below the VA threshold),
  // snap back to QRIS so we never submit an unavailable channel.
  useEffect(() => {
    if (!disabled && channels.length && value && value !== 'qris' && !channels.find((c) => c.id === value)) {
      onChange('qris');
    }
  }, [channels, value, onChange, disabled]);

  if (channels.length <= 1) return null;

  return (
    <div style={{ margin: '0 0 14px' }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>{t('payChoose')}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {channels.map((c) => {
          const sel = (value || 'qris') === c.id;
          return (
            <button
              type="button"
              key={c.id}
              disabled={disabled}
              aria-pressed={sel}
              onClick={() => onChange(c.id)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px',
                border: `1px solid ${sel ? 'var(--accent-primary)' : 'var(--border-color)'}`, background: sel ? 'var(--tint-accent-bg)' : 'var(--bg-card)',
                borderRadius: 8, cursor: 'pointer', textAlign: 'left', width: '100%',
              }}
            >
              <span style={{ minWidth: 0 }}>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {c.label}
                  {c.recommended && (
                    <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: 'var(--tint-accent-fg)', background: 'var(--tint-accent-bg)', padding: '1px 6px', borderRadius: 999 }}>{t('payRecommended')}</span>
                  )}
                </span>
                <span style={{ display: 'block', fontSize: 11.5, color: '#94a3b8' }}>{c.sub} · {t('payFee', { fee: rupiah(c.fee) })}</span>
              </span>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: sel ? 'var(--tint-accent-fg)' : 'var(--text-secondary)', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{rupiah(c.gross)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
