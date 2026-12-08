'use client';

// Manage VPS → Network → Reverse DNS per IPv4 (HostHatch VPS; 2026-12-04, spec docs/superpowers/specs/2026-12-04-rdns-design.md).
// Rows come live from the provider; Save is refused by the backend unless the name's A record points to the IP.
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Pencil } from 'lucide-react';
import { api } from '../lib/api';
import { Skeleton } from './Skeleton';
import { useToast } from './Toast';
import s from './vpsDashboard.module.css';
import r from './reverseDns.module.css';

const CODES = ['INVALID_NAME', 'NO_A_RECORD', 'A_MISMATCH', 'DNS_TIMEOUT', 'RDNS_UNAVAILABLE', 'RATE_LIMITED', 'INVALID_ADDRESS'];

export default function ReverseDnsPanel({ serviceId }) {
  const t = useTranslations('vpsDashboard.rdns');
  const { addToast } = useToast();
  const id = useId();
  const input = useRef(null);
  const [data, setData] = useState(null); // null while loading
  const [editing, setEditing] = useState(null); // the address being edited
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const url = `/api/buyer/hosthatch/${encodeURIComponent(serviceId)}/rdns`;

  useEffect(() => {
    let live = true;
    api.get(url).then((d) => live && setData(d)).catch(() => live && setData({ available: false }));
    return () => { live = false; };
  }, [url]);
  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);

  const start = (row) => { setEditing(row.address); setValue(row.ptr || ''); setError(null); };
  const cancel = () => { setEditing(null); setError(null); };
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const out = await api.put(url, { address: editing, ptr: value });
      setData({ available: true, rows: out.rows });
      addToast(t(value.trim() ? 'saved' : 'cleared'), 'success');
      setEditing(null);
    } catch (err) {
      const d = err.data || {};
      setError(CODES.includes(err.code)
        ? t(`errors.${err.code}`, { name: d.name || value.trim(), ip: d.ip || editing, found: (d.found || []).join(', ') })
        : t('errors.generic'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={s.panel} data-rdns aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} style={{ marginBottom: 4 }}>{t('title')}</h2>
      <p className={s.muted} style={{ margin: '0 0 12px' }}>{t('lead')}</p>
      {data === null ? <Skeleton height={44} /> : !data.available ? <p className={s.muted} role="status" style={{ margin: 0 }}>{t('unavailable')}</p> : (
        <ul className={r.list}>
          {data.rows.map((row) => (
            <li key={row.address} className={r.row}>
              {editing === row.address ? (
                <form className={r.form} onSubmit={save} noValidate>
                  <label htmlFor={`${id}-input`} className={r.label}>{t('fieldLabel', { ip: row.address })}</label>
                  <input
                    ref={input} id={`${id}-input`} data-rdns-input className={r.input} value={value} maxLength={253}
                    onChange={(e) => setValue(e.target.value)} placeholder="mail.example.com" autoComplete="off" autoCapitalize="none" spellCheck={false}
                    aria-invalid={error ? 'true' : 'false'} aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
                  />
                  <p id={`${id}-hint`} className={`${s.muted} ${r.hint}`}>{t('hint', { ip: row.address })}</p>
                  {error && <p id={`${id}-error`} role="alert" className={r.error}>{error}</p>}
                  <div className={r.buttons}>
                    <button type="submit" className={`${s.button} ${s.primary} ${r.tall}`} data-rdns-save disabled={saving}>{t(saving ? 'saving' : 'save')}</button>
                    <button type="button" className={`${s.button} ${r.tall}`} onClick={cancel} disabled={saving}>{t('cancel')}</button>
                  </div>
                </form>
              ) : (
                <>
                  <span className={`${s.mono} ${r.ip}`}>{row.address}</span>
                  <span className={row.ptr ? r.ptr : `${r.ptr} ${r.unset}`}>{row.ptr || t('notSet')}</span>
                  <button type="button" className={`${s.button} ${r.tall}`} data-rdns-edit aria-label={`${t('edit')} ${row.address}`} onClick={() => start(row)} disabled={!!editing}>
                    <Pencil size={15} aria-hidden="true" />{t('edit')}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
