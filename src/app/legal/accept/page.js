'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Scale, Check } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import LegalRenderer from '../../components/LegalRenderer';
import { useTranslations } from 'next-intl';

function GateBody() {
  const t = useTranslations('legalAccept');
  const router = useRouter();
  const search = useSearchParams();
  const { addToast } = useToast();
  const next = search.get('next') || '/';

  const [pending, setPending] = useState(null);
  const [checked, setChecked] = useState({});  // { docId: true }
  const [expanded, setExpanded] = useState({}); // { docId: true }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.get('/api/legal/pending');
      setPending(r.pending || []);
      // If nothing pending, bounce immediately to where they wanted to go.
      if ((r.pending || []).length === 0) router.replace(next);
    } catch (e) {
      // If we 401 here it's because they're not logged in. Send to login.
      if (e.status === 401) router.replace(`/auth/login?next=${encodeURIComponent('/legal/accept')}`);
      else addToast(e.message || t('loadFailed'), 'error');
    }
  }, [addToast, next, router, t]);

  useEffect(() => { load(); }, [load]);

  const allChecked = pending && pending.length > 0 && pending.every((d) => checked[d.id]);

  async function submit() {
    if (!allChecked) {
      addToast(t('tickAll'), 'error'); return;
    }
    setBusy(true);
    try {
      await api.post('/api/legal/accept', { documentIds: pending.map((d) => d.id), source: 'gate' });
      addToast(t('saved'), 'success');
      // Hard navigation so the next request hits the gate fresh.
      window.location.href = next;
    } catch (e) {
      addToast(e.message || t('failed'), 'error');
      setBusy(false);
    }
  }

  if (pending === null) {
    return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>{t('loadingDocs')}</div>;
  }
  if (pending.length === 0) {
    return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>{t('nonePending')}</div>;
  }

  return (
    <div style={{ maxWidth: 820, margin: '40px auto', padding: '0 20px' }}>
      <div style={{ background: 'var(--bg-card)', borderRadius: 14, padding: 28, boxShadow: '0 4px 20px rgba(0,0,0,.05)' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--tw-violet-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Scale size={22} color="#6366f1" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{t('title')}</h1>
            <p style={{ margin: '6px 0 0', color: 'var(--text-tertiary)', fontSize: 14 }}>
              {t('intro', { n: pending.length })}
            </p>
          </div>
        </div>

        <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {pending.map((d) => (
            <div key={d.id} style={{ border: '1px solid var(--border-color)', borderRadius: 10, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 16, overflowWrap: 'anywhere' }}>{d.title}</div>
                  <div style={{ color: 'var(--text-tertiary)', fontSize: 12, marginTop: 2 }}>
                    {d.kind} · {t('version', { v: d.version })} {d.publishedAt ? t('effective', { date: new Date(d.publishedAt).toLocaleDateString('id-ID') }) : ''}
                  </div>
                  {d.changeSummary && (
                    <div style={{ marginTop: 6, fontSize: 13, color: 'var(--text-muted-strong)' }}>
                      <strong>{t('whatChanged')}</strong> {d.changeSummary}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded((e) => ({ ...e, [d.id]: !e[d.id] }))}
                  style={{ flexShrink: 0, fontSize: 12, color: '#6366f1', border: 'none', background: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  {expanded[d.id] ? t('hide') : t('readFull')}
                </button>
              </div>

              {expanded[d.id] && (
                <div style={{ marginTop: 12, padding: 14, background: 'var(--bg-primary)', borderRadius: 8, maxHeight: 360, overflowY: 'auto' }}>
                  <LegalRenderer body={d.body} />
                </div>
              )}

              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12, cursor: 'pointer', fontSize: 14 }}>
                <input
                  type="checkbox"
                  checked={!!checked[d.id]}
                  onChange={(e) => setChecked((c) => ({ ...c, [d.id]: e.target.checked }))}
                />
                <span>
                  {t.rich('agree', { title: d.title, v: d.version, b: (c) => <strong>{c}</strong> })}{' '}
                  <Link href={`/legal/${d.slug}`} target="_blank" style={{ color: '#6366f1', fontSize: 12 }}>
                    {t('openNewTab')}
                  </Link>
                </span>
              </label>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 24, display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            onClick={submit}
            disabled={!allChecked || busy}
            style={{
              background: allChecked ? '#16a34a' : 'var(--border-color-hover)',
              color: 'var(--text-inverse)', border: 'none', borderRadius: 8, padding: '10px 20px',
              fontWeight: 600, cursor: allChecked ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            <Check size={16} /> {busy ? t('saving') : t('agreeContinue')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AcceptPage() {
  const t = useTranslations('legalAccept');
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>{t('loading')}</div>}>
      <GateBody />
    </Suspense>
  );
}
