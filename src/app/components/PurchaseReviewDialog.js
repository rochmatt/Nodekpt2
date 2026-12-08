'use client';
import { useEffect, useState, useRef, useId, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { createPortal } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import { Star, X, ImagePlus, Package, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useMobileLayer } from '../lib/mobileLayers';
import { subscribeSession, getSessionSnapshot, serverSessionSnapshot, ensureSession } from '../lib/sessionSnapshot';
import { reviewDrafts } from '../lib/reviewDrafts';
import StarRating from './StarRating';
import styles from './purchaseReview.module.css';

const assetUrl = url => /^https?:\/\//.test(url || '') ? url : /^\/api\/uploads\//.test(url || '') ? `${process.env.NEXT_PUBLIC_API_URL || ''}${url}` : undefined;
function visibilityKey(review) {
  if (review.moderationStatus === 'HOLD') return 'held';
  if (review.hiddenByAdmin) return 'hidden';
  return 'saved'; // A saved review is never a promise of public visibility.
}
export default function PurchaseReviewDialog(props) {
  const session = useSyncExternalStore(subscribeSession, getSessionSnapshot, () => serverSessionSnapshot);
  useEffect(() => { ensureSession(); }, []);
  // A change of identity destroys the previous account's form and pending UI.
  return <ReviewDialogContent key={`${session.user?.id || session.status}:${props.orderId}`} {...props} accountId={session.user?.id} />;
}
function ReviewDialogContent({ orderId, order, triggerRef, onClose, onChange, accountId }) {
  const t = useTranslations('purchaseReview');
  const old = useTranslations('reviewForm');
  const locale = useLocale();
  const id = useId();
  const panelRef = useRef(null);
  const changeRef = useRef(onChange);
  useEffect(() => { changeRef.current = onChange; }, [onChange]);
  const firstRadio = useRef(null);
  const confirmFocus = useRef(null);
  const actionLock = useRef(false);
  const alive = useRef(true);
  const unmountDraft = useRef(null);
  const settledClose = useRef(false);
  const [load, setLoad] = useState({ loading: true, data: null, error: false });
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ rating: 0, comment: '', media: [] });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [conflictDraft, setConflictDraft] = useState(null);
  const [closeChoice, setCloseChoice] = useState(false);
  const [deleteChoice, setDeleteChoice] = useState(false);
  const fileRef = useRef(null);
  const data = load.data;
  const review = data?.existingReview;
  const baseline = review ? { rating: review.rating, comment: review.comment || '', media: [] } : { rating: 0, comment: '', media: [] };
  const dirty = (!review || editing) && (draft.rating !== baseline.rating || draft.comment !== baseline.comment || draft.media.length > 0);
  const writeDraft = next => { setDraft(next); setError(''); };
  const resumeWriting = () => { setCloseChoice(false); requestAnimationFrame(() => firstRadio.current?.focus()); };
  const requestClose = () => {
    if (actionLock.current) return;
    if (closeChoice) { resumeWriting(); return; }
    if (deleteChoice) { setDeleteChoice(false); return; }
    if (dirty) setCloseChoice(true); else onClose();
  };
  useMobileLayer({ open: true, panelRef, triggerRef, onClose: requestClose });
  useEffect(() => {
    unmountDraft.current = { accountId, orderId, draft, dirty, reviewId: review?.id || null };
  }, [accountId, orderId, draft, dirty, review?.id]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const pending = unmountDraft.current;
      const session = getSessionSnapshot();
      // Browser navigation may unmount the route before a close prompt can render.
      // Keep that draft in memory; explicit discard/logout must never recreate it.
      if (!settledClose.current && pending?.dirty && session.user?.id === pending.accountId) {
        reviewDrafts.save(pending.accountId, pending.orderId, { ...pending.draft, reviewId: pending.reviewId });
      }
    };
  }, []);
  useEffect(() => {
    let active = true;
    api.get(`/api/buyer/orders/${orderId}/review`).then(result => {
      if (!active) return;
      setLoad({ loading: false, data: result, error: false });
      changeRef.current?.(result);
      const stored = reviewDrafts.get(accountId, orderId);
      setConflictDraft(reviewDrafts.get(accountId, orderId, 'conflict'));
      const existing = result.existingReview;
      const usableDraft = stored && (existing ? result.canEdit && stored.reviewId === existing.id : !stored.reviewId && result.eligible);
      setDraft(usableDraft ? { rating: stored.rating, comment: stored.comment, media: stored.media || [] } : { rating: existing?.rating || 0, comment: existing?.comment || '', media: [] });
      setEditing(Boolean(usableDraft && existing));
    }).catch(() => { if (active) setLoad({ loading: false, data: null, error: true }); });
    return () => { active = false; };
  }, [orderId, accountId, version]);
  useEffect(() => { if (closeChoice || deleteChoice) confirmFocus.current?.focus(); }, [closeChoice, deleteChoice]);
  const retry = () => { setLoad(previous => ({ ...previous, loading: true, error: false })); setVersion(n => n + 1); };
  async function refreshAfterMutation(fallback) {
    if (!alive.current) return;
    // Mutation success remains success even if the follow-up read fails.
    setLoad({ loading: false, data: fallback, error: false });
    changeRef.current?.(fallback);
    try {
      const fresh = await api.get(`/api/buyer/orders/${orderId}/review`);
      if (alive.current) { setLoad({ loading: false, data: fresh, error: false }); changeRef.current?.(fresh); }
    } catch { if (alive.current) setError(t('refreshFailed')); }
  }
  async function submit(event) {
    event.preventDefault();
    if (actionLock.current) return;
    if (!draft.rating) { setError(t('chooseRating')); firstRadio.current?.focus(); return; }
    actionLock.current = true; setBusy(true); setError('');
    try {
      const result = editing
        ? await api.put(`/api/buyer/reviews/${review.id}`, { rating: draft.rating, comment: draft.comment })
        : await api.post(`/api/buyer/orders/${orderId}/review`, draft);
      if (!alive.current) return;
      reviewDrafts.remove(accountId, orderId);
      settledClose.current = true;
      setSuccess(true); setEditing(false);
      const saved = result.review;
      setDraft({ rating: saved.rating, comment: saved.comment || '', media: [] });
      actionLock.current = false; setBusy(false);
      await refreshAfterMutation({ ...data, eligible: false, reason: 'already_reviewed', existingReview: saved, canEdit: false });
    } catch (failure) {
      if (alive.current) {
        setError(failure.message || old('submitFailed'));
        if (failure.data?.existingReview) {
          // Another tab submitted first. Keep this draft in-session, show the authoritative review.
          reviewDrafts.save(accountId, orderId, draft, 'conflict');
          reviewDrafts.remove(accountId, orderId);
          settledClose.current = true;
          setConflictDraft(draft);
          setLoad({ loading: false, data: failure.data, error: false }); setEditing(false);
          changeRef.current?.(failure.data);
        }
      }
    } finally { actionLock.current = false; if (alive.current) setBusy(false); }
  }
  async function upload(event) {
    const files = Array.from(event.target.files || []); event.target.value = '';
    if (!files.length || actionLock.current || !data?.mediaPolicy) return;
    const policy = data.mediaPolicy;
    if (draft.media.length + files.length > policy.maxFiles) { setError(t('maxFiles', { count: policy.maxFiles })); return; }
    if (files.some(file => file.size > policy.maxFileBytes || !policy.mimeTypes.includes(file.type))) { setError(t('invalidMedia', { size: policy.maxFileBytes / 1048576 })); return; }
    actionLock.current = true; setUploading(true); setError('');
    try {
      const body = new FormData(); files.forEach(file => body.append('files', file, file.name));
      const result = await api.post('/api/buyer/reviews/media', body);
      if (alive.current) setDraft(previous => ({ ...previous, media: [...previous.media, ...(result.media || [])] }));
    } catch (failure) { if (alive.current) setError(failure.message || old('uploadFailed')); }
    finally { actionLock.current = false; if (alive.current) setUploading(false); }
  }
  async function removeReview() {
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true); setError('');
    try {
      await api.delete(`/api/buyer/reviews/${review.id}`);
      if (!alive.current) return;
      settledClose.current = false;
      reviewDrafts.remove(accountId, orderId); setDraft({ rating: 0, comment: '', media: [] }); setSuccess(false); setDeleteChoice(false);
      // The deletion is confirmed; readiness remains unknown until the server read.
      changeRef.current?.({ eligible: null, reason: 'refresh_required' });
      setLoad({ loading: true, data: null, error: false });
      try { const fresh = await api.get(`/api/buyer/orders/${orderId}/review`); if (alive.current) { setLoad({ loading: false, data: fresh, error: false }); changeRef.current?.(fresh); } }
      catch { if (alive.current) setLoad({ loading: false, data: null, error: true }); }
    } catch (failure) { if (alive.current) setError(failure.message || old('deleteFailed')); }
    finally { actionLock.current = false; if (alive.current) setBusy(false); }
  }
  const purchase = data?.purchase || order;
  const image = purchase?.package?.images?.[0]?.filename;
  const isForm = data && (data.eligible || (review && editing));
  return createPortal(<div className={styles.overlay} data-shell-overlay onClick={event => { if (event.target === event.currentTarget) requestClose(); }}>
    <section className={styles.dialog} ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} tabIndex={-1} data-purchase-review>
      <header className={styles.header}>
        <h2 id={`${id}-title`}>{t(editing ? 'editTitle' : review ? 'yourReview' : 'title')}</h2>
        <button className={styles.iconButton} type="button" aria-label={t('close')} onClick={requestClose} disabled={busy || uploading}><X size={20} /></button>
      </header>
      {closeChoice ? <div className={styles.body}>
        <h3>{t('draftTitle')}</h3><p>{t('draftHint')}</p>
        <div className={styles.choices}>
          <button ref={confirmFocus} type="button" className={styles.primary} onClick={() => { settledClose.current = true; reviewDrafts.save(accountId, orderId, { ...draft, reviewId: review?.id || null }); onClose(); }} disabled={!accountId}>{t('keepDraft')}</button>
          <button type="button" className={styles.button} onClick={resumeWriting}>{t('continue')}</button>
          <button type="button" className={styles.button} onClick={() => { settledClose.current = true; reviewDrafts.remove(accountId, orderId); onClose(); }}>{t('discard')}</button>
        </div>
      </div> : <>
        <div className={styles.body}>
          {purchase && <div className={styles.product}>
            <div className={styles.thumbnail}>{image ? <Image unoptimized src={assetUrl(`/api/uploads/packages/${image}`)} alt="" width={64} height={64} /> : <Package size={28} aria-hidden="true" />}</div>
            <div><strong>{purchase.package?.name || t('purchase')}</strong><span>{purchase.seller?.storeName}</span><small>{purchase.orderNumber || orderId}</small></div>
          </div>}
          {conflictDraft && <ConflictDraft draft={conflictDraft} onDiscard={() => { reviewDrafts.remove(accountId, orderId, 'conflict'); setConflictDraft(null); }} />}
          {load.loading ? <p className={styles.skeleton} role="status">{t('loading')}</p> : load.error ? <div role="alert"><p>{t('unavailable')}</p><button type="button" className={styles.button} onClick={retry}>{t('retry')}</button></div> : <>
            {error && <div role="alert" className={styles.error}>{error}</div>}
            {review && !editing && <>
              <p className={styles.result} role="status"><CheckCircle2 size={20} aria-hidden="true" />{t(visibilityKey(review))}</p>
              {success && <p>{t('thanks')}</p>}
              <span role="img" aria-label={t('stars', { count: review.rating })}><StarRating value={review.rating} size={24} /></span>
              <p className={styles.comment}>{review.comment || t('noComment')}</p>
              {review.media?.length > 0 && <div className={styles.media}>{review.media.map((item, index) => <MediaItem key={item.url} item={item} label={t('attachment', { count: index + 1 })} />)}</div>}
              <p className={styles.muted}>{new Date(review.createdAt).toLocaleString(locale === 'id' ? 'id-ID' : 'en-US')}</p>
              {data.canEdit ? <div className={styles.actions}>
                <button type="button" className={styles.button} disabled={busy || deleteChoice} onClick={() => { settledClose.current = false; requestAnimationFrame(() => firstRadio.current?.focus()); setDraft({ rating: review.rating, comment: review.comment || '', media: [] }); setEditing(true); setSuccess(false); setError(''); }}><Pencil size={16} aria-hidden="true" />{t('edit')}</button>
                <button type="button" className={styles.button} disabled={busy || deleteChoice} onClick={() => setDeleteChoice(true)}><Trash2 size={16} aria-hidden="true" />{t('delete')}</button>
              </div> : <p className={styles.muted}>{t('editUnavailable')}</p>}
              {deleteChoice && <div className={styles.confirm}><p>{old('deleteConfirm')}</p><div className={styles.actions}><button ref={confirmFocus} type="button" className={styles.button} onClick={() => setDeleteChoice(false)} disabled={busy}>{t('cancel')}</button><button type="button" className={styles.primary} onClick={removeReview} disabled={busy}>{busy ? t('working') : t('delete')}</button></div></div>}
            </>}
            {!review && !data.eligible && <p role="status">{data.reason === 'too_early' ? t('waitDays', { count: data.daysLeft }) : t('notEligible')}</p>}
            {isForm && <form id={`${id}-form`} onSubmit={submit}>
              <fieldset className={styles.fieldset} disabled={busy || uploading} aria-describedby={error && !draft.rating ? `${id}-rating-help` : undefined}>
                <legend>{t('question')}</legend>
                <div className={styles.stars}>
                  {[1,2,3,4,5].map(value => <label key={value} className={styles.starChoice}>
                    <input ref={value === 1 ? firstRadio : undefined} type="radio" name={`${id}-rating`} value={value} checked={draft.rating === value} onChange={() => writeDraft({ ...draft, rating: value })} aria-label={t('stars', { count: value })} />
                    <Star size={32} aria-hidden="true" fill={draft.rating >= value ? 'currentColor' : 'none'} />
                  </label>)}
                </div>
                <p className={styles.muted} id={`${id}-rating-help`}>{draft.rating ? old(`rating${draft.rating}`) : t('chooseRating')}</p>
              </fieldset>
              <div className={styles.field}>
                <label htmlFor={`${id}-comment`}>{t('commentLabel')}</label>
                <textarea id={`${id}-comment`} value={draft.comment} onChange={event => writeDraft({ ...draft, comment: event.target.value })} rows={4} maxLength={2000} disabled={busy || uploading} aria-describedby={`${id}-chars`} placeholder={old('commentPlaceholder')} />
                <p id={`${id}-chars`} className={styles.muted}>{t('charCount', { count: draft.comment.length })}</p>
              </div>
              {!editing && data.mediaPolicy && <details className={styles.attachments}>
                <summary><ImagePlus size={18} aria-hidden="true" />{t('mediaLabel')}{draft.media.length ? ` (${draft.media.length})` : ''}</summary>
                <p className={styles.muted}>{t('mediaHint', { count: data.mediaPolicy.maxFiles, size: data.mediaPolicy.maxFileBytes / 1048576 })}</p>
                <input ref={fileRef} type="file" multiple accept={data.mediaPolicy.mimeTypes.join(',')} onChange={upload} hidden disabled={busy || uploading} />
                <div className={styles.media}>{draft.media.map((item, index) => <div className={styles.mediaTile} key={`${item.url}-${index}`}>
                  <MediaItem item={item} label={t('attachment', { count: index + 1 })} />
                  <button type="button" className={styles.removeMedia} aria-label={t('removeMedia', { count: index + 1 })} disabled={busy || uploading} onClick={() => writeDraft({ ...draft, media: draft.media.filter((_, i) => i !== index) })}><X size={18} /></button>
                </div>)}</div>
                {draft.media.length < data.mediaPolicy.maxFiles && <button type="button" className={styles.button} onClick={() => fileRef.current?.click()} disabled={busy || uploading}>{uploading ? t('uploading') : t('addMedia')}</button>}
              </details>}
              {editing && <p className={styles.muted}>{t('editMediaHint')}</p>}
            </form>}
          </>}
        </div>
        <footer className={styles.footer}>
          {isForm && !load.loading ? <><p className={styles.muted}>{t('honestHint')}</p><button type="submit" form={`${id}-form`} className={styles.primary} disabled={busy || uploading}>{busy ? t('sending') : t(editing ? 'save' : 'send')}</button></> : <button type="button" className={styles.button} onClick={requestClose} disabled={busy || uploading}>{t('close')}</button>}
        </footer>
      </>}
    </section>
  </div>, document.body);
}
function MediaItem({ item, label }) {
  if (!assetUrl(item.url)) return null;
  return item.type === 'video' ? <video className={styles.attachment} src={assetUrl(item.url)} controls preload="metadata" aria-label={label} /> : <a href={assetUrl(item.url)} target="_blank" rel="noopener noreferrer" className={styles.attachmentLink}><Image unoptimized className={styles.attachment} src={assetUrl(item.url)} alt={label} width={100} height={100} /></a>;
}

function ConflictDraft({ draft, onDiscard }) {
  const t = useTranslations('purchaseReview');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  async function copyComment() {
    try { await navigator.clipboard.writeText(draft.comment); setCopied(true); setCopyError(false); }
    catch { setCopyError(true); }
  }
  return <details className={styles.confirm} open>
    <summary>{t('conflictTitle')}</summary>
    <p>{t('conflictHint')}</p>
    <p>{t('stars', { count: draft.rating })}</p>
    <textarea className={styles.conflictText} aria-label={t('conflictComment')} readOnly value={draft.comment} rows={3} />
    {draft.media?.length > 0 && <div className={styles.media}>{draft.media.map((item, index) => <MediaItem key={item.url} item={item} label={t('attachment', { count: index + 1 })} />)}</div>}
    <div className={styles.actions}>
      {draft.comment && <button type="button" className={styles.button} onClick={copyComment}>{t('copyDraft')}</button>}
      <button type="button" className={styles.button} onClick={onDiscard}>{t('discardConflict')}</button>
    </div>
    {copied && <p role="status">{t('copied')}</p>}
    {copyError && <p role="alert">{t('copyFailed')}</p>}
  </details>;
}
