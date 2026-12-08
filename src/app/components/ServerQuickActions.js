'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { MoreVertical, Power, RotateCcw, Play, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import SellerVmDialog from './SellerVmDialog';
import s from './vpsDashboard.module.css';

export default function ServerQuickActions({ endpoint, status, capabilities, features, providerType, hostname = 'VPS', onRefresh, inline = false, actionMap = {}, items = [], powerNotice }) {
  const t = useTranslations('vpsDashboard');
  const { addToast } = useToast();
  const trigger = useRef(null), menu = useRef(null), guard = useRef(false), timer = useRef(null);
  const [open, setOpen] = useState(false), [confirming, setConfirming] = useState(null), [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(false), [position, setPosition] = useState({ top: 0, left: 0 });
  const id = useId();
  const mounted = useRef(false);
  const supported = ['PROXMOX', 'VMWARE', 'VIRTUALIZOR', 'VIRTFUSION'].includes(providerType);
  const allowed = capabilities || { start: supported && status === 'STOPPED', stop: supported && status === 'RUNNING' && features?.stop !== false, restart: supported && status === 'RUNNING' && features?.restart !== false };
  const actions = ['restart', 'stop', 'start'].filter(action => allowed[action]);
  const icons = { restart: RotateCcw, stop: Power, start: Play };
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const box = trigger.current?.getBoundingClientRect();
      if (!box) return;
      const height = menu.current?.offsetHeight || 160;
      setPosition({ left: Math.max(8, Math.min(box.right - 240, window.innerWidth - 248)), top: Math.max(8, box.bottom + height + 8 < window.innerHeight ? box.bottom + 6 : box.top - height - 6) });
    };
    place(); menu.current?.querySelector('[role=menuitem]:not(:disabled)')?.focus();
    const outside = e => { if (!menu.current?.contains(e.target) && !trigger.current?.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', key);
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);
  async function submit(action) {
    if (guard.current || cooldown) return;
    guard.current = true; setBusy(true); setOpen(false);
    try {
      const result = await api.post(endpoint, { action: actionMap[action] || action });
      if (!mounted.current) return;
      addToast(t(result.outcome === 'confirmed' ? 'confirmed' : 'accepted'), 'success');
      setConfirming(null); setCooldown(true);
      let polls = 0;
      const poll = async () => {
        try { await onRefresh?.(); } catch { /* The page owns refresh errors. */ }
        if (!mounted.current) return;
        polls++;
        if (polls >= 6) { timer.current = setTimeout(() => setCooldown(false), Math.max(0, (result.retryAfterSeconds || 120) * 1000 - 30000)); return; }
        timer.current = setTimeout(poll, 5000);
      };
      timer.current = setTimeout(poll, 5000);
      try { await onRefresh?.(); } catch { /* A refresh failure does not undo an accepted action. */ }
    } catch (e) { if (!mounted.current) return; addToast(e.message || t('actionError'), 'error'); setConfirming(null); setCooldown(true); timer.current = setTimeout(() => setCooldown(false), 120000); }
    finally { guard.current = false; if (mounted.current) setBusy(false); }
  }
  function choose(action) { setOpen(false); trigger.current?.focus(); if (action === 'start') submit(action); else setConfirming(action); }
  function navigate(e) {
    const items = [...menu.current.querySelectorAll('[role=menuitem]:not(:disabled)')];
    const index = items.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); items[e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus(); }
    if (e.key === 'Tab') setOpen(false);
  }
  return <>
    {inline ? <div className={s.actions}>{actions.map(action => { const Icon = icons[action]; const isStop = action === 'stop'; const isStart = action === 'start'; return <button key={action} type="button" className={`${s.button} ${s.power} ${isStop ? s.powerOff : isStart ? s.powerOn : ''}`} disabled={busy || cooldown} onClick={() => choose(action)}>{busy ? <Loader2 size={14} className="spin" /> : <Icon size={14} aria-hidden="true" />}{t(action)}</button>; })}{!actions.length && <span className={s.muted}>{t('noActions')}</span>}{cooldown && <span role="status" className={s.muted}>{t('cooldown')}</span>}</div> :
      <button ref={trigger} type="button" className={s.kebab} aria-label={t('actionsFor', { name: hostname })} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} disabled={busy || (cooldown && !items.length)} onClick={() => setOpen(!open)} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); } }}>{busy ? <Loader2 size={20} className="spin" /> : <MoreVertical size={20} aria-hidden="true" />}</button>}
    {open && createPortal(<div ref={menu} id={id} role="menu" aria-label={t('actionsFor', { name: hostname })} className={s.menu} style={position} onKeyDown={navigate}>{actions.map(action => { const Icon = icons[action]; return <button role="menuitem" type="button" key={action} disabled={cooldown} onClick={() => choose(action)}><Icon size={16} aria-hidden="true" />{t(action)}</button>; })}{!actions.length && !items.length && <p className={s.muted}>{t('noActions')}</p>}{cooldown && items.length > 0 && actions.length > 0 && <p role="status" className={s.muted}>{t('cooldown')}</p>}
      {/* Extra row actions (links / handlers) share this menu after the power actions. */}
      {items.length > 0 && actions.length > 0 && <div role="separator" className={s.sep} />}
      {items.map(({ key, label, Icon, href, target, onClick, danger, disabled }) => href
        ? <Link role="menuitem" key={key} href={href} target={target} rel={target ? 'noopener noreferrer' : undefined} className={danger ? s.danger : undefined} onClick={() => setOpen(false)}>{Icon && <Icon size={16} aria-hidden="true" />}{label}</Link>
        : <button role="menuitem" type="button" key={key} disabled={disabled} className={danger ? s.danger : undefined} onClick={() => { trigger.current?.focus(); setOpen(false); onClick(); }}>{Icon && <Icon size={16} aria-hidden="true" />}{label}</button>)}
    </div>, document.body)}
    {confirming && <SellerVmDialog title={t(confirming)} closeLabel={t('cancel')} busy={busy} onClose={() => setConfirming(null)}><p className={s.confirm}>{t('confirmAction', { action: t(confirming), name: hostname })}</p>{confirming === 'stop' && powerNotice && <p>{powerNotice}</p>}<div className={s.actions}><button className={s.button} disabled={busy} onClick={() => setConfirming(null)}>{t('cancel')}</button><button className={s.button} disabled={busy} onClick={() => submit(confirming)}>{busy ? t('processing') : t('confirm')}</button></div></SellerVmDialog>}
  </>;
}
