'use client';

/**
 * Node retirement ("Pensiunkan node") + customer notices — seller UI for the
 * backend services/nodeRetirement.js:
 *   - RetireNodeModal      pick "until each VPS expires" or "on a date", see the
 *                          per-VPS plan (stop times, refund estimate), write the
 *                          notice from a template, start.
 *   - NotifyCustomersModal send a templated notice (in-app + email) to every buyer
 *                          with a VPS on the node — also for maintenance.
 *   - RetirementBanner     retirement state on the node card + details / cancel.
 * Templates use [TOKENS] rather than {…} so next-intl's ICU parser leaves them
 * alone; the backend fills them in per buyer.
 */
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Megaphone, PowerOff, X, AlertTriangle, CheckCircle2, ChevronDown, Eye, ListChecks } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';

const TEMPLATE_KEYS = {
  retireExpiry: ['retireTplExpirySubject', 'retireTplExpiryBody'],
  retireDate: ['retireTplDateSubject', 'retireTplDateBody'],
  maintenance: ['retireTplMaintSubject', 'retireTplMaintBody'],
};

function fmtDate(d, locale) {
  if (!d) return '—';
  const f = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'id-ID', {
    timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  return `${f.format(new Date(d))} WIB`;
}
const rupiah = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;

/** datetime-local value (browser time) for `now + days`, at 10:00 unless `keepTime`. */
function localInput(msFromNow, keepTime = false) {
  const d = new Date(Date.now() + msFromNow);
  if (!keepTime) d.setHours(10, 0, 0, 0);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Modal shell — deliberately no backdrop-click close (project UI rule). */
function Modal({ title, subtitle, icon, onClose, closeDisabled, width = 680, children }) {
  const tc = useTranslations('common');
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', display: 'flex',
      alignItems: 'flex-start', justifyContent: 'center', paddingTop: 40, zIndex: 9000, overflowY: 'auto',
    }}>
      <div role="dialog" aria-modal="true" style={{
        background: '#fff', borderRadius: 12, padding: 22, maxWidth: width, width: '95%',
        boxShadow: '0 24px 48px rgba(15,23,42,0.2)', marginBottom: 40,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>{icon}{title}</h3>
            {subtitle && <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={closeDisabled} className="btn btn-sm btn-secondary"
            style={{ padding: '4px 8px' }} aria-label={tc('close')} title={tc('close')}>
            <X size={14} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Template picker + subject + body editor. Picking a template overwrites the text. */
function NoticeComposer({ template, onTemplate, subject, onSubject, body, onBody }) {
  const t = useTranslations('sellerNodes');
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <label className="form-label" style={{ margin: 0 }}>{t('noticeTemplate')}</label>
      <select className="form-input" value={template} onChange={(e) => onTemplate(e.target.value)}>
        <option value="retireExpiry">{t('noticeTplRetireExpiry')}</option>
        <option value="retireDate">{t('noticeTplRetireDate')}</option>
        <option value="maintenance">{t('noticeTplMaintenance')}</option>
        <option value="custom">{t('noticeTplCustom')}</option>
      </select>
      <label className="form-label" style={{ margin: '4px 0 0' }}>{t('noticeSubject')}</label>
      <input className="form-input" value={subject} maxLength={150} onChange={(e) => onSubject(e.target.value)} />
      <label className="form-label" style={{ margin: '4px 0 0' }}>{t('noticeBody')}</label>
      <textarea className="form-input" value={body} maxLength={5000} rows={12} onChange={(e) => onBody(e.target.value)}
        style={{ fontFamily: 'inherit', lineHeight: 1.5, resize: 'vertical' }} />
      <div style={{ fontSize: 11.5, color: '#64748b', lineHeight: 1.5 }}>{t('noticeTokens')}</div>
    </div>
  );
}

/** "As buyer X will see it" box. */
function NoticePreview({ preview }) {
  const t = useTranslations('sellerNodes');
  if (!preview) return null;
  if (!preview.recipients) return <div style={{ fontSize: 12.5, color: '#b45309' }}>{t('noticeNoRecipients')}</div>;
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 7, background: '#f8fafc', padding: 12 }}>
      <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 6 }}>{t('noticePreviewFor', { name: preview.sample.to, count: preview.recipients })}</div>
      <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>{preview.sample.subject}</div>
      <div style={{ fontSize: 13, whiteSpace: 'pre-wrap', lineHeight: 1.55, color: '#0f172a' }}>{preview.sample.body}</div>
    </div>
  );
}

function useNoticeText(initialTemplate) {
  const t = useTranslations('sellerNodes');
  const fill = (key) => (TEMPLATE_KEYS[key] ? { subject: t(TEMPLATE_KEYS[key][0]), body: t(TEMPLATE_KEYS[key][1]) } : { subject: '', body: '' });
  const [template, setTemplate] = useState(initialTemplate);
  const [text, setText] = useState(() => fill(initialTemplate));
  const [touched, setTouched] = useState(false);
  return {
    template, subject: text.subject, body: text.body, touched,
    applyTemplate: (key) => { setTemplate(key); setText(fill(key)); setTouched(false); },
    setSubject: (s) => { setText((x) => ({ ...x, subject: s })); setTouched(true); },
    setBody: (b) => { setText((x) => ({ ...x, body: b })); setTouched(true); },
  };
}

// ---------------------------------------------------------------------------
// Notify customers (standalone — maintenance etc., or another retirement notice)
// ---------------------------------------------------------------------------

export function NotifyCustomersModal({ node, defaultTemplate = 'maintenance', onClose }) {
  const t = useTranslations('sellerNodes');
  const locale = useLocale();
  const { addToast } = useToast();
  const n = useNoticeText(defaultTemplate);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  async function doPreview() {
    try { setPreview(await api.post(`/api/seller/nodes/${node.id}/notice/preview`, { subject: n.subject, body: n.body, locale })); }
    catch (e) { addToast(e.message || t('noticeFailed'), 'error'); }
  }
  async function send() {
    if (!window.confirm(t('noticeSendConfirm'))) return;
    setBusy(true);
    try {
      const r = await api.post(`/api/seller/nodes/${node.id}/notice`, { subject: n.subject, body: n.body, locale });
      addToast(t('noticeSent', { count: r.sent }), 'success');
      onClose();
    } catch (e) { addToast(e.message || t('noticeFailed'), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <Modal title={t('notifyTitle', { name: node.name })} subtitle={t('notifyIntro')}
      icon={<Megaphone size={18} color="var(--accent-primary)" />} onClose={onClose} closeDisabled={busy}>
      <NoticeComposer template={n.template} onTemplate={(k) => { n.applyTemplate(k); setPreview(null); }}
        subject={n.subject} onSubject={(s) => { n.setSubject(s); setPreview(null); }}
        body={n.body} onBody={(b) => { n.setBody(b); setPreview(null); }} />
      <div style={{ marginTop: 12 }}><NoticePreview preview={preview} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={doPreview} disabled={busy || !n.subject.trim() || !n.body.trim()} style={{ gap: 4 }}>
          <Eye size={13} /> {t('noticePreview')}
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={send} disabled={busy || !n.subject.trim() || !n.body.trim()} style={{ gap: 4 }}>
          <Megaphone size={13} /> {busy ? t('noticeSending') : t('noticeSend')}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Plan table (shared by the retire modal + details)
// ---------------------------------------------------------------------------

function PlanTable({ items, showRefund }) {
  const t = useTranslations('sellerNodes');
  const locale = useLocale();
  return (
    <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 7 }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr style={{ background: '#f8fafc', textAlign: 'left', color: '#475569' }}>
            <th style={{ padding: '7px 9px' }}>{t('retireColVps')}</th>
            <th style={{ padding: '7px 9px' }}>{t('retireColBuyer')}</th>
            <th style={{ padding: '7px 9px' }}>{t('retireColPaidUntil')}</th>
            <th style={{ padding: '7px 9px' }}>{t('retireColStops')}</th>
            {showRefund && <th style={{ padding: '7px 9px', textAlign: 'right' }}>{t('retireColRefund')}</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.vpsId} style={{ borderTop: '1px solid #f1f5f9' }}>
              <td style={{ padding: '6px 9px' }}>
                <div style={{ fontWeight: 600 }}>{i.hostname || i.orderNumber}</div>
                <div style={{ color: '#94a3b8' }}>{i.orderNumber}{i.adopted ? ' · adopted' : ''}{i.vpsStatus !== 'RUNNING' ? ` · ${i.vpsStatus}` : ''}</div>
                {i.lastError && <div style={{ color: '#b91c1c' }}>{t('retireErrorLabel', { error: i.lastError })}</div>}
              </td>
              <td style={{ padding: '6px 9px' }}>
                <div>{i.buyerName || '—'}</div>
                <div style={{ color: '#94a3b8' }}>{i.buyerEmail}</div>
              </td>
              <td style={{ padding: '6px 9px', whiteSpace: 'nowrap' }}>{fmtDate(i.periodEnd, locale)}</td>
              <td style={{ padding: '6px 9px', whiteSpace: 'nowrap', fontWeight: 600 }}>{fmtDate(i.stopAt, locale)}</td>
              {showRefund && <td style={{ padding: '6px 9px', textAlign: 'right', whiteSpace: 'nowrap' }}>{i.refund ? rupiah(i.refundEstimate) : '—'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlanSummary({ plan, mode, loading, error }) {
  const t = useTranslations('sellerNodes');
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  if (loading && !plan) return <div style={{ fontSize: 13, color: '#64748b' }}>{t('retirePlanLoading')}</div>;
  if (error) return <div style={{ fontSize: 13, color: '#b91c1c' }}>{error}</div>;
  if (!plan) return null;
  if (!plan.vpsCount) return <div style={{ fontSize: 13, color: '#475569' }}>{t('retirePlanNone')}</div>;
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 7, padding: 12, background: '#f8fafc' }}>
      <div style={{ fontWeight: 700, fontSize: 13.5 }}>{t('retirePlanVps', { count: plan.vpsCount, buyers: plan.buyerCount })}</div>
      <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>
        {t('retirePlanRange', { first: fmtDate(plan.firstStopAt, locale), last: fmtDate(plan.lastStopAt, locale) })}
      </div>
      {mode === 'ON_DATE' && (
        <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>{t('retirePlanRefund', { amount: rupiah(plan.refundEstimate) })}</div>
      )}
      <button type="button" onClick={() => setOpen((v) => !v)} className="btn btn-secondary btn-sm" style={{ marginTop: 8, gap: 4 }}>
        <ChevronDown size={13} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} /> {t('retirePlanList')}
      </button>
      {open && <div style={{ marginTop: 8 }}><PlanTable items={plan.items} showRefund={mode === 'ON_DATE'} /></div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Retire node
// ---------------------------------------------------------------------------

export function RetireNodeModal({ node, onClose, onDone }) {
  const t = useTranslations('sellerNodes');
  const locale = useLocale();
  const { addToast } = useToast();
  const [mode, setMode] = useState('UNTIL_EXPIRY');
  const [dateLocal, setDateLocal] = useState(() => localInput(14 * 86400000));
  const [plan, setPlan] = useState(null);
  const [planErr, setPlanErr] = useState(null);
  const [planLoading, setPlanLoading] = useState(true);
  const [sendNotice, setSendNotice] = useState(true);
  const [reminders, setReminders] = useState(true);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const n = useNoticeText('retireExpiry');

  const shutdownAt = mode === 'ON_DATE' && dateLocal ? new Date(dateLocal).toISOString() : undefined;

  useEffect(() => {
    let alive = true;
    const h = setTimeout(async () => {
      setPlanLoading(true);
      setPlanErr(null);
      try {
        const r = await api.post(`/api/seller/nodes/${node.id}/retirement/preview`, { mode, shutdownAt });
        if (alive) setPlan(r.summary);
      } catch (e) {
        if (alive) { setPlan(null); setPlanErr(e.message); }
      } finally { if (alive) setPlanLoading(false); }
    }, 300);
    return () => { alive = false; clearTimeout(h); };
  }, [node.id, mode, shutdownAt]);

  function pickMode(m) {
    setMode(m);
    setPreview(null);
    if (!n.touched) n.applyTemplate(m === 'ON_DATE' ? 'retireDate' : 'retireExpiry');
  }

  async function doPreview() {
    try {
      setPreview(await api.post(`/api/seller/nodes/${node.id}/notice/preview`, {
        subject: n.subject, body: n.body, locale, proposal: { mode, shutdownAt },
      }));
    } catch (e) { addToast(e.message || t('noticeFailed'), 'error'); }
  }

  async function start() {
    setBusy(true);
    try {
      const r = await api.post(`/api/seller/nodes/${node.id}/retirement`, {
        mode, shutdownAt, reminders, locale, confirm: true,
        notice: sendNotice ? { subject: n.subject, body: n.body } : null,
      });
      addToast(r.notice ? `${t('retireStarted')} ${t('noticeSent', { count: r.notice.sent })}` : t('retireStarted'), 'success');
      onDone();
    } catch (e) { addToast(e.message || t('retireFailed'), 'error'); }
    finally { setBusy(false); }
  }

  const canStart = ack && !busy && !planErr && (!sendNotice || (n.subject.trim() && n.body.trim()));
  const radio = (value, title, desc) => (
    <label style={{
      display: 'flex', gap: 10, padding: 12, borderRadius: 7, cursor: 'pointer',
      border: `1px solid ${mode === value ? 'var(--accent-primary)' : '#e2e8f0'}`,
      background: mode === value ? 'rgba(13,148,136,0.06)' : '#fff',
    }}>
      <input type="radio" name="retire-mode" checked={mode === value} onChange={() => pickMode(value)} />
      <div>
        <div style={{ fontWeight: 700, fontSize: 13.5 }}>{title}</div>
        <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2, lineHeight: 1.45 }}>{desc}</div>
      </div>
    </label>
  );

  return (
    <Modal title={t('retireTitle', { name: node.name })} subtitle={t('retireIntro')}
      icon={<PowerOff size={18} color="#b45309" />} onClose={onClose} closeDisabled={busy} width={760}>
      <div style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
          {radio('UNTIL_EXPIRY', t('retireModeExpiry'), t('retireModeExpiryDesc'))}
          {radio('ON_DATE', t('retireModeDate'), t('retireModeDateDesc'))}
        </div>

        {mode === 'ON_DATE' && (
          <div>
            <label className="form-label">{t('retireDateLabel')}</label>
            <input type="datetime-local" className="form-input" value={dateLocal} min={localInput(25 * 3600000, true)}
              onChange={(e) => { setDateLocal(e.target.value); setPreview(null); }} style={{ maxWidth: 260 }} />
          </div>
        )}
        <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>{t('retireNoticeFloor', { days: 7 })}</div>

        <PlanSummary plan={plan} mode={mode} loading={planLoading} error={planErr} />

        <div style={{ display: 'flex', gap: 8, padding: 10, borderRadius: 7, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 12.5, color: '#92400e', lineHeight: 1.5 }}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{t('retireAdoptedNote')}</span>
        </div>

        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 600 }}>
          <input type="checkbox" checked={sendNotice} onChange={(e) => setSendNotice(e.target.checked)} /> {t('retireSendNotice')}
        </label>
        {sendNotice && (
          <div style={{ display: 'grid', gap: 10, paddingLeft: 4 }}>
            <NoticeComposer template={n.template} onTemplate={(k) => { n.applyTemplate(k); setPreview(null); }}
              subject={n.subject} onSubject={(s) => { n.setSubject(s); setPreview(null); }}
              body={n.body} onBody={(b) => { n.setBody(b); setPreview(null); }} />
            <div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={doPreview}
                disabled={busy || !n.subject.trim() || !n.body.trim()} style={{ gap: 4 }}>
                <Eye size={13} /> {t('noticePreview')}
              </button>
            </div>
            <NoticePreview preview={preview} />
          </div>
        )}

        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
          <input type="checkbox" checked={reminders} onChange={(e) => setReminders(e.target.checked)} /> {t('retireReminders')}
        </label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: '#b91c1c', fontWeight: 600 }}>
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} style={{ marginTop: 3 }} /> {t('retireAck')}
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={busy}>{t('retireBack')}</button>
          <button type="button" className="btn btn-sm" onClick={start} disabled={!canStart}
            style={{ background: canStart ? '#b45309' : '#e2e8f0', color: canStart ? '#fff' : '#94a3b8', gap: 4 }}>
            <PowerOff size={13} /> {busy ? t('retireStarting') : t('retireStart')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Card banner + details
// ---------------------------------------------------------------------------

function RetirementDetailsModal({ node, onClose }) {
  const t = useTranslations('sellerNodes');
  const locale = useLocale();
  const { addToast } = useToast();
  const [state, setState] = useState(null);
  useEffect(() => {
    let alive = true;
    api.get(`/api/seller/nodes/${node.id}/retirement`)
      .then((r) => { if (alive) setState(r); })
      .catch((e) => addToast(e.message || t('retireFailed'), 'error'));
    return () => { alive = false; };
  }, [node.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const r = state?.retirement;
  const s = state?.summary;
  return (
    <Modal title={t('retireDetailsTitle', { name: node.name })} icon={<ListChecks size={18} color="var(--accent-primary)" />}
      onClose={onClose} width={860}>
      {!state ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>{t('retirePlanLoading')}</div>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {r && (
            <div style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.6 }}>
              <div>{r.mode === 'ON_DATE' ? t('retireBannerModeDate', { date: fmtDate(r.shutdownAt, locale) }) : t('retireBannerModeExpiry')} · {t('retireStartedAt', { date: fmtDate(r.startedAt, locale) })}</div>
              <div>{r.noticeSentAt ? t('retireBannerNotice', { count: r.noticeRecipients, date: fmtDate(r.noticeSentAt, locale) }) : t('retireBannerNoNotice')}</div>
              {s && <div>{t('retireStatusProgress', { stopped: s.stoppedCount, left: s.vpsCount })}</div>}
            </div>
          )}
          {s && s.items.length > 0 ? <PlanTable items={s.items} showRefund={r?.mode === 'ON_DATE'} /> : <div style={{ fontSize: 13, color: '#15803d' }}>{t('retireBannerDone')}</div>}
        </div>
      )}
    </Modal>
  );
}

export function RetirementBanner({ node, onChanged, onNotify }) {
  const t = useTranslations('sellerNodes');
  const locale = useLocale();
  const { addToast } = useToast();
  const [details, setDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const r = node.retirement;
  if (!r) return null;

  if (r.status === 'COMPLETED') {
    return (
      <div style={{ display: 'flex', gap: 8, padding: '10px 12px', borderRadius: 7, background: '#f0fdf4', border: '1px solid #bbf7d0', fontSize: 12.5, color: '#166534', lineHeight: 1.5 }}>
        <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} /><span>{t('retireBannerDone')}</span>
      </div>
    );
  }

  async function cancel() {
    if (!window.confirm(t('retireCancelConfirm'))) return;
    setBusy(true);
    try {
      await api.post(`/api/seller/nodes/${node.id}/retirement/cancel`, {});
      addToast(t('retireCancelled'), 'success');
      onChanged?.();
    } catch (e) { addToast(e.message || t('retireFailed'), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ padding: '10px 12px', borderRadius: 7, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 12.5, color: '#92400e', lineHeight: 1.5 }}>
      <div style={{ display: 'flex', gap: 8, fontWeight: 700 }}>
        <PowerOff size={15} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>{t('retireBannerActive', { mode: r.mode === 'ON_DATE' ? t('retireBannerModeDate', { date: fmtDate(r.shutdownAt, locale) }) : t('retireBannerModeExpiry') })}</span>
      </div>
      <div style={{ marginLeft: 23, marginTop: 2 }}>
        {r.noticeSentAt ? t('retireBannerNotice', { count: r.noticeRecipients, date: fmtDate(r.noticeSentAt, locale) }) : t('retireBannerNoNotice')}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8, marginLeft: 23 }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetails(true)} style={{ gap: 4 }}>
          <ListChecks size={12} /> {t('retireDetails')}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNotify?.(r.mode === 'ON_DATE' ? 'retireDate' : 'retireExpiry')} style={{ gap: 4 }}>
          <Megaphone size={12} /> {t('notifyButton')}
        </button>
        <button type="button" className="btn btn-sm" onClick={cancel} disabled={busy} style={{ color: '#b91c1c', gap: 4 }}>
          <X size={12} /> {t('retireCancel')}
        </button>
      </div>
      {details && <RetirementDetailsModal node={node} onClose={() => setDetails(false)} />}
    </div>
  );
}
