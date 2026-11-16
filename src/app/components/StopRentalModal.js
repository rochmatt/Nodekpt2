'use client';

/**
 * Buyer "Stop renting" for an hourly seller bare-metal rental (backend: services/baremetal/stopService.js,
 * concept: docs/concepts/baremetal-hourly-stop.md).
 *
 * The dialog shows exactly what the backend quote says will happen — access, data, money — and sends
 * the quoted final charge back with the confirm, so the buyer is never charged more than they saw
 * (a new hour starting in between gets QUOTE_CHANGED and a fresh quote).
 *
 * Per-hour rental: one choice, stop now. Prepaid-block rental: "when the paid time ends" (default,
 * nothing lost) or "right now" (the rest of the paid block is not refunded).
 */
import { useState, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { CircleStop, X, Loader2, KeyRound, HardDrive, Wallet, CalendarClock, AlertTriangle, Undo2 } from 'lucide-react';
import { api } from '../lib/api';
import EscapeToClose from './EscapeToClose';

const rp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;

export function useWibDate() {
  const locale = useLocale();
  return useCallback((d) => (d ? `${new Date(d).toLocaleString(locale === 'en' ? 'en-GB' : 'id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta',
  })} WIB` : '—'), [locale]);
}

/** Text of a quote's "cannot stop" code, falling back to the server's own sentence. */
function reasonText(t, q) {
  const key = `stopErr_${q?.code}`;
  return t.has(key) ? t(key) : (q?.reason || t('genericError'));
}

/**
 * @param {object} p
 * @param {string} p.orderId
 * @param {() => void} p.onClose
 * @param {(message: string) => void} p.onDone   called after a successful stop / schedule / undo
 */
export default function StopRentalModal({ orderId, onClose, onDone }) {
  const t = useTranslations('buyerBaremetal');
  const tc = useTranslations('common');
  const fmt = useWibDate();
  const [q, setQ] = useState(null);
  const [loadErr, setLoadErr] = useState(null);
  const [whenPick, setWhen] = useState(null); // null = the default for this quote
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    try {
      const d = await api.get(`/api/buyer/baremetal/${orderId}/stop`);
      setQ(d);
      setLoadErr(null);
      return d;
    } catch (e) { setLoadErr(e.message || t('genericError')); return null; }
  }, [orderId, t]);

  useEffect(() => {
    let alive = true;
    api.get(`/api/buyer/baremetal/${orderId}/stop`)
      .then((d) => { if (alive) setQ(d); })
      .catch((e) => { if (alive) setLoadErr(e.message || t('genericError')); });
    return () => { alive = false; };
  }, [orderId, t]);

  // Default choice: a prepaid block that still has paid time ends when that time runs out (nothing lost).
  const when = whenPick || (q?.canSchedule && !q?.scheduledEndAt ? 'paid-end' : 'now');

  const close = () => { if (!busy) onClose(); };

  async function confirm() {
    setBusy(true); setErr(null); setNotice(null);
    try {
      const body = when === 'paid-end' ? { when } : { when: 'now', quotedChargeIdr: q.final?.amountIdr ?? 0 };
      const r = await api.post(`/api/buyer/baremetal/${orderId}/stop`, body);
      if (r.alreadyEnded) onDone(t('stopAlreadyEnded'));
      else if (r.scheduled) onDone(t('stopScheduledOk', { date: fmt(r.scheduledEndAt) }));
      else onDone(r.final?.chargedIdr > 0 ? t('stopDoneCharged', { amount: rp(r.final.chargedIdr) }) : t('stopDoneNoCharge'));
    } catch (e) {
      if (e.code === 'QUOTE_CHANGED') {
        const d = await load();
        setNotice(t('stopQuoteChanged', { amount: rp(d?.final?.amountIdr ?? e.data?.finalChargeIdr) }));
      } else {
        setErr(e.code && t.has(`stopErr_${e.code}`) ? t(`stopErr_${e.code}`) : (e.message || t('genericError')));
      }
      setBusy(false);
    }
  }

  async function keepRenting() {
    setBusy(true); setErr(null);
    try {
      await api.post(`/api/buyer/baremetal/${orderId}/stop/undo`, {});
      onDone(t('stopKept'));
    } catch (e) { setErr(e.message || t('genericError')); setBusy(false); }
  }

  const scheduled = !!q?.scheduledEndAt;
  const paidEnd = when === 'paid-end' && q?.canSchedule && !scheduled;
  const f = q?.final || {};

  // The billing line must hold for this exact rental (see stopService.computeSettlement).
  let billLine = null;
  if (q?.eligible) {
    if (paidEnd) billLine = t('stopBillPaidEnd');
    else if (q.scheme === 'BLOCK') {
      if (q.heldBlock) billLine = t('stopBillHeld', { hours: q.heldBlock.minHours, amount: rp(q.heldBlock.amountIdr) });
      else if (q.prepaidHoursLeft > 0) billLine = t('stopBillPrepaid', { date: fmt(q.paidThrough), hours: q.prepaidHoursLeft });
      else billLine = t('stopBillNone');
    } else if (q.arrears) billLine = t('stopBillArrears');
    else if (f.amountIdr > 0) billLine = t('stopBillFinal', { amount: rp(f.amountIdr), hours: f.hours }) + (f.shortfallIdr > 0 ? ` ${t('stopBillShortfall', { amount: rp(f.amountIdr), full: rp(f.fullAmountIdr) })}` : '');
    else if (f.fullAmountIdr > 0) billLine = t('stopBillEmptyWallet');
    else if (f.capped) billLine = t('stopBillCapped');
    else billLine = t('stopBillNone');
  }
  const accessLine = paidEnd ? t('stopAccessPaidEnd', { date: fmt(q.paidThrough) }) : t('stopAccessNow');
  const dataLine = q?.boxPolicy === 'WIPE' ? t('stopDataWipe') : t('stopDataReturn');

  const fact = (Icon, text, strong) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13, color: 'var(--text-muted-strong)', lineHeight: 1.5 }}>
      <Icon size={15} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
      <span style={strong ? { fontWeight: 600, color: 'var(--text-primary)' } : undefined}>{text}</span>
    </div>
  );
  const option = (value, title, desc) => (
    <label key={value} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px', borderRadius: 10, cursor: busy ? 'default' : 'pointer', border: `1.5px solid ${when === value ? 'var(--accent-primary)' : 'var(--border-color)'}`, background: when === value ? 'var(--tint-accent-bg)' : 'var(--bg-card)' }}>
      <input type="radio" name="stop-when" value={value} checked={when === value} disabled={busy} onChange={() => setWhen(value)} style={{ marginTop: 3 }} />
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</span>
        <span style={{ display: 'block', fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2, lineHeight: 1.45 }}>{desc}</span>
      </span>
    </label>
  );
  const btn = { flex: '1 1 auto', padding: '10px 14px', borderRadius: 7, fontSize: 14, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, whiteSpace: 'nowrap' };

  return (
    // Backdrop is inert on purpose (same rule as the other buyer modals); Escape or X closes.
    <div style={{ position: 'fixed', inset: 0, zIndex: 600, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={close} />
      <div role="dialog" aria-modal="true" aria-labelledby="stop-rental-title"
        style={{ width: '100%', maxWidth: 460, maxHeight: '92vh', overflowY: 'auto', background: 'var(--bg-card)', borderRadius: 16, boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, flexShrink: 0, background: 'var(--tw-red-50)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CircleStop size={21} color="#dc2626" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>{t('stopEyebrow')}</div>
            <div id="stop-rental-title" style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1, overflowWrap: 'anywhere' }}>
              {scheduled ? t('stopScheduledTitle', { date: fmt(q.scheduledEndAt) }) : t('stopTitle', { label: q?.label || q?.orderNumber || '' })}
            </div>
          </div>
          <button type="button" onClick={close} aria-label={tc('close')} disabled={busy}
            style={{ border: 'none', background: 'var(--bg-secondary)', color: 'var(--text-muted-strong)', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 7, flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '14px 18px 0' }}>
          {!q && !loadErr && <div style={{ padding: '22px 0', textAlign: 'center' }}><Loader2 size={20} className="spin" /></div>}
          {loadErr && <p style={{ fontSize: 13.5, color: 'var(--tw-red-600)', margin: 0 }}>{loadErr}</p>}

          {q && !q.eligible && (
            <p style={{ fontSize: 13.5, color: 'var(--text-muted-strong)', lineHeight: 1.55, margin: 0 }}>{reasonText(t, q)}</p>
          )}

          {q?.eligible && scheduled && (
            <>
              <p style={{ fontSize: 13.5, color: 'var(--text-muted-strong)', lineHeight: 1.55, margin: 0 }}>{t('stopScheduledDesc', { date: fmt(q.scheduledEndAt) })}</p>
              <div style={{ marginTop: 12, padding: '12px 14px', background: 'rgba(220,38,38,0.05)', border: '1px solid rgba(220,38,38,0.15)', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 9 }}>
                {fact(HardDrive, dataLine)}
              </div>
            </>
          )}

          {q?.eligible && !scheduled && (
            <>
              {q.canSchedule && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                  {option('paid-end', t('stopOptPaidEnd', { date: fmt(q.paidThrough) }), t('stopOptPaidEndDesc'))}
                  {option('now', t('stopOptNow'), t('stopOptNowDesc', { hours: q.prepaidHoursLeft }))}
                </div>
              )}
              <div style={{ padding: '12px 14px', background: 'rgba(220,38,38,0.05)', border: '1px solid rgba(220,38,38,0.15)', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 9 }}>
                {fact(paidEnd ? CalendarClock : KeyRound, accessLine)}
                {fact(HardDrive, dataLine)}
                {fact(Wallet, billLine, true)}
              </div>
              {paidEnd && <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '10px 0 0', lineHeight: 1.45 }}>{t('stopUndoHint')}</p>}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 12, fontSize: 12.5, color: '#94a3b8' }}>
                <span>{t('stopOrderLabel')}</span>
                <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-primary)' }}>{q.orderNumber}</code>
              </div>
            </>
          )}

          {notice && (
            <div style={{ marginTop: 12, display: 'flex', gap: 8, padding: '9px 12px', borderRadius: 10, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', color: 'var(--tw-amber-800)', fontSize: 12.5, lineHeight: 1.45 }}>
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} /> {notice}
            </div>
          )}
          {err && <p style={{ fontSize: 12.5, color: 'var(--tw-red-600)', margin: '12px 0 0', lineHeight: 1.45 }}>{err}</p>}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '16px 18px 18px' }}>
          <button type="button" onClick={close} disabled={busy}
            style={{ ...btn, fontWeight: 600, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--tw-slate-600)', cursor: busy ? 'not-allowed' : 'pointer' }}>
            {/* "Keep renting" is the undo when an end is scheduled — the dismiss button just closes. */}
            {q?.eligible && !scheduled ? t('stopBack') : tc('close')}
          </button>
          {q?.eligible && scheduled && (
            <>
              <button type="button" onClick={keepRenting} disabled={busy}
                style={{ ...btn, border: '1px solid var(--accent-primary)', background: 'var(--accent-primary)', color: 'var(--text-inverse)', cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1 }}>
                {busy ? <Loader2 size={15} className="spin" /> : <Undo2 size={15} />} {t('stopKeepRenting')}
              </button>
              <button type="button" onClick={() => { setWhen('now'); setQ({ ...q, scheduledEndAt: null, canSchedule: false }); }} disabled={busy}
                style={{ ...btn, border: '1px solid var(--tw-red-200)', background: 'var(--tw-red-50)', color: 'var(--tw-red-600)', cursor: busy ? 'default' : 'pointer' }}>
                <CircleStop size={15} /> {t('stopNowInstead')}
              </button>
            </>
          )}
          {q?.eligible && !scheduled && (
            <button type="button" onClick={confirm} disabled={busy}
              style={{ ...btn, flex: '1.4 1 auto', border: 'none', background: paidEnd ? 'var(--accent-primary)' : '#dc2626', color: 'var(--text-inverse)', cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1 }}>
              {busy ? <Loader2 size={15} className="spin" /> : (paidEnd ? <CalendarClock size={15} /> : <CircleStop size={15} />)} {paidEnd ? t('stopConfirmPaidEnd') : t('stopConfirmNow')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Order-page card for an hourly bare-metal rental: opens the dialog. Shows the scheduled end when the
 * buyer already asked to stop at the end of the paid time.
 */
export function StopRentalCard({ order, className, headClassName, titleClassName, bodyClassName, onChanged, addToast }) {
  const t = useTranslations('buyerBaremetal');
  const [open, setOpen] = useState(false);
  const scheduled = !!order.rentalEndRequestedAt;
  return (
    <section className={className}>
      <div className={headClassName}>
        <h3 className={titleClassName}><CircleStop size={17} /> {t('stopBtn')}</h3>
      </div>
      <div className={bodyClassName}>
        <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', margin: 0, lineHeight: 1.55 }}>
          {scheduled ? t('stopCardScheduled') : t('stopCardDesc')}
        </p>
        <button type="button" onClick={() => setOpen(true)} className="btn btn-sm"
          style={{ width: '100%', borderRadius: 7, border: '1px solid var(--tw-red-200)', background: 'var(--tw-red-50)', color: 'var(--tw-red-600)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          {scheduled ? <CalendarClock size={15} /> : <CircleStop size={15} />} {scheduled ? t('stopManage') : t('stopBtn')}
        </button>
      </div>
      {open && (
        <StopRentalModal orderId={order.id} onClose={() => setOpen(false)}
          onDone={(msg) => { setOpen(false); addToast?.(msg, 'success'); onChanged?.(); }} />
      )}
    </section>
  );
}
