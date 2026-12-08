'use client';

// Header global search (2026-12-04, spec docs/superpowers/specs/2026-12-04-global-search-design.md):
// sidebar pages matched locally + the user's own data from GET /api/{buyer|seller}/search.
// Native modal <dialog> (focus trap, Esc, top layer) with the ARIA combobox/listbox pattern inside.
import { Fragment, useCallback, useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Search, X, Server, ShoppingBag, FileText, LifeBuoy, HardDrive, Box, CornerDownLeft, ArrowUp, ArrowDown } from 'lucide-react';
import { api } from '../lib/api';
import { matchPages, highlight } from '../lib/globalSearch.mjs';
import useStatusLabel from '../lib/useStatusLabel';
import styles from './GlobalSearch.module.css';

// Known result groups (backend order is kept); an unknown key from a newer backend is skipped, not shown untranslated.
const GROUP_ICONS = { vps: Server, customerVps: Server, orders: ShoppingBag, invoices: FileText, tickets: LifeBuoy, nodes: HardDrive, vms: Box };
const MIN_CHARS = 2, DEBOUNCE_MS = 250;
const IDLE = { status: 'idle', groups: [] };
const isEditable = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

function Hl({ text, q }) {
  return highlight(text, q).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <Fragment key={i}>{p.text}</Fragment>));
}

export default function GlobalSearch({ portal, pages, className = '' }) {
  const t = useTranslations('globalSearch');
  const statusLabel = useStatusLabel();
  const router = useRouter();
  const id = useId();
  const dialogRef = useRef(null), inputRef = useRef(null), returnFocus = useRef(null);
  const seq = useRef(0), timer = useRef(null);
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState(IDLE); // status: idle | loading | done | error
  const [active, setActive] = useState(0);

  const openSearch = useCallback(() => {
    const d = dialogRef.current;
    if (!d || d.open) return;
    returnFocus.current = document.activeElement;
    d.showModal();
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.defaultPrevented) return;
      // e.key is undefined on Chrome's autofill keydown events
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key?.toLowerCase() === 'k';
      const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !isEditable(e.target);
      // Never stack on another open modal (logout confirm, etc.); Ctrl K still must not reach the browser's own search.
      if (ctrlK) e.preventDefault();
      if ((ctrlK || slash) && !document.querySelector('dialog[open]')) { e.preventDefault(); openSearch(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); clearTimeout(timer.current); };
  }, [openSearch]);

  // Light dismiss where <dialog closedby="any"> is unsupported: a press AND release outside the box closes it.
  useEffect(() => {
    const d = dialogRef.current;
    if (!d || 'closedBy' in HTMLDialogElement.prototype) return undefined;
    const outside = (e) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    let pressedOutside = false;
    const down = (e) => { pressedOutside = outside(e); };
    const up = (e) => { if (pressedOutside && outside(e)) d.close(); };
    d.addEventListener('pointerdown', down);
    d.addEventListener('pointerup', up);
    return () => { d.removeEventListener('pointerdown', down); d.removeEventListener('pointerup', up); };
  }, []);

  const term = q.trim();
  let n = 0;
  const sections = [
    ...remote.groups.filter((g) => GROUP_ICONS[g.key] && g.items?.length).map((g) => ({ key: g.key, items: g.items })),
    { key: 'pages', items: matchPages(pages, term).map((p) => ({ id: p.href, title: p.label, href: p.href, Icon: p.Icon })) },
  ].filter((s) => s.items.length).map((s) => ({ ...s, items: s.items.map((it) => ({ ...it, i: n++ })) }));
  const options = sections.flatMap((s) => s.items);
  const current = options.length ? Math.min(active, options.length - 1) : -1;
  const optId = (i) => `${id}-opt-${i}`;

  useEffect(() => {
    if (current >= 0) document.getElementById(optId(current))?.scrollIntoView({ block: 'nearest' });
  });

  const onClose = () => {
    seq.current += 1; // any answer still in flight is now stale
    clearTimeout(timer.current);
    setQ(''); setRemote(IDLE); setActive(0);
    const el = returnFocus.current;
    returnFocus.current = null;
    if (el?.isConnected) el.focus();
  };

  const go = (href) => { dialogRef.current?.close(); router.push(href); };

  const onChange = (e) => {
    const value = e.target.value, next = value.trim(), token = ++seq.current;
    setQ(value); setActive(0);
    clearTimeout(timer.current);
    if (next.length < MIN_CHARS) { setRemote(IDLE); return; }
    // Earlier results stay visible while the new query is pending, so the list does not flash empty on every key.
    setRemote((r) => ({ ...r, status: 'loading' }));
    timer.current = setTimeout(() => {
      // api.get takes no AbortSignal: the sequence number drops answers to older queries and answers after close.
      api.get(`/api/${portal === 'SELLER' ? 'seller' : 'buyer'}/search?q=${encodeURIComponent(next)}`)
        .then((res) => { if (token === seq.current) { setRemote({ status: 'done', groups: Array.isArray(res?.groups) ? res.groups : [] }); setActive(0); } })
        .catch(() => { if (token === seq.current) setRemote({ status: 'error', groups: [] }); });
    }, DEBOUNCE_MS);
  };

  const onKeyDown = (e) => {
    if (!options.length || e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((current + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(options[current].href);
    }
  };

  let status = null;
  if (term.length < MIN_CHARS) status = t('minChars');
  else if (remote.status === 'loading') status = t('loading');
  else if (remote.status === 'error') status = <span data-global-search-error className={styles.error}>{t('error')}</span>;
  else if (remote.status === 'done' && !options.length) status = <span data-global-search-empty>{t('empty', { q: term })}</span>;

  return (
    <>
      <button type="button" className={`${styles.trigger} ${className}`} data-global-search-open aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K /" onClick={openSearch}>
        <Search size={17} aria-hidden="true" />
        <span className={styles.triggerText}>{t('placeholder')}</span>
        <kbd className={styles.triggerKbd} aria-hidden="true">Ctrl K</kbd>
      </button>
      <dialog ref={dialogRef} className={styles.dialog} data-global-search aria-label={t('label')} closedby="any" onClose={onClose}>
        <div className={styles.bar}>
          <Search size={18} aria-hidden="true" className={styles.barIcon} />
          <input
            ref={inputRef}
            data-global-search-input
            className={styles.input}
            type="text"
            role="combobox"
            aria-label={t('label')}
            aria-expanded={options.length > 0}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={current >= 0 ? optId(current) : undefined}
            placeholder={t('placeholder')}
            value={q}
            onChange={onChange}
            onKeyDown={onKeyDown}
            maxLength={64}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          <button type="button" className={styles.close} aria-label={t('close')} onClick={() => dialogRef.current?.close()}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.body}>
          <div role="listbox" id={`${id}-list`} aria-label={t('label')} aria-busy={remote.status === 'loading'}>
            {sections.map((s) => (
              <div key={s.key} role="group" aria-labelledby={`${id}-g-${s.key}`} data-group={s.key} className={styles.group}>
                <div id={`${id}-g-${s.key}`} className={styles.groupLabel}>{t(s.key)}</div>
                {s.items.map((it) => {
                  const Icon = it.Icon || GROUP_ICONS[s.key] || Search;
                  return (
                    <div
                      key={`${s.key}:${it.id}`}
                      id={optId(it.i)}
                      role="option"
                      aria-selected={it.i === current}
                      data-href={it.href}
                      className={styles.option}
                      onMouseMove={() => { if (it.i !== current) setActive(it.i); }}
                      onClick={() => go(it.href)}
                    >
                      <span className={styles.optIcon}><Icon size={16} aria-hidden="true" /></span>
                      <span className={styles.optText}>
                        <span className={styles.optTitle}><Hl text={it.title} q={term} /></span>
                        {it.subtitle && <span className={styles.optSub}><Hl text={it.subtitle} q={term} /></span>}
                      </span>
                      {it.status && <span className={styles.chip}>{statusLabel(it.status)}</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <p role="status" className={styles.status}>{status}</p>
        </div>
        <div className={styles.footer} aria-hidden="true">
          <span><kbd><ArrowUp size={12} /></kbd><kbd><ArrowDown size={12} /></kbd>{t('hintNavigate')}</span>
          <span><kbd><CornerDownLeft size={12} /></kbd>{t('hintOpen')}</span>
          <span><kbd>Esc</kbd>{t('hintClose')}</span>
        </div>
      </dialog>
    </>
  );
}
