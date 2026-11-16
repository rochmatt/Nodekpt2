'use client';

/**
 * Client-side wrapper around LegalRenderer that injects ids on h2/h3 headings
 * and renders a sticky table of contents with scroll-spy highlight.
 *
 * Why client: scroll-spy + smooth-scroll + active TOC item all need DOM access.
 * The renderer itself stays a pure function — we just wrap it.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Hash, Printer, Share2, Check, ListTree } from 'lucide-react';
import LegalRenderer from '../../components/LegalRenderer';

/**
 * Pull h2/h3 lines out of the markdown body to build a TOC outline. We do
 * this on the client (cheap; the body is small) so we never have to ship a
 * markdown parser to the server route.
 */
function extractToc(body) {
  if (!body) return [];
  const out = [];
  const lines = String(body).replace(/\r\n/g, '\n').split('\n');
  for (const raw of lines) {
    const m = raw.match(/^(##+)\s+(.+)$/);
    if (!m) continue;
    const level = m[1].length;
    if (level > 3) continue;
    const text = m[2].trim();
    out.push({ level, text, slug: slugify(text) });
  }
  return out;
}

function slugify(s) {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 80);
}

export default function LegalContent({ body }) {
  const tl = useTranslations('legalPage');
  const containerRef = useRef(null);
  const [activeId, setActiveId] = useState(null);
  const [copied, setCopied] = useState(false);

  const toc = useMemo(() => extractToc(body), [body]);

  // After render, walk the produced h2/h3 elements and give them stable ids
  // matching the TOC slugs. We can't pass ids through the markdown renderer
  // directly, so we patch them here once the DOM is in place.
  useEffect(() => {
    if (!containerRef.current) return;
    const headings = containerRef.current.querySelectorAll('h2, h3');
    let i = 0;
    headings.forEach((el) => {
      const txt = el.textContent.trim();
      const slug = slugify(txt);
      el.id = slug;
      el.style.scrollMarginTop = '90px';
      i++;
    });
  }, [body]);

  // Scroll-spy — track which heading is currently in view so the TOC can
  // mark it active. IntersectionObserver runs cheap (no scroll-handler math).
  useEffect(() => {
    if (!containerRef.current) return;
    const headings = containerRef.current.querySelectorAll('h2, h3');
    if (!headings.length) return;

    const seen = new Map();
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target.id, e.intersectionRatio));
      // Pick the heading with the highest ratio that's currently intersecting.
      const visible = [...seen.entries()]
        .filter(([, r]) => r > 0)
        .sort((a, b) => b[1] - a[1]);
      if (visible[0]) setActiveId(visible[0][0]);
    }, { rootMargin: '-80px 0px -60% 0px', threshold: [0, 0.5, 1] });

    headings.forEach((h) => obs.observe(h));
    return () => obs.disconnect();
  }, [body]);

  function jumpTo(slug) {
    const el = document.getElementById(slug);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Update the URL hash without triggering a re-scroll (no router push).
    if (typeof window !== 'undefined' && history.replaceState) {
      history.replaceState(null, '', `#${slug}`);
    }
  }

  function copyLink() {
    if (typeof window === 'undefined') return;
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  function print() {
    if (typeof window !== 'undefined') window.print();
  }

  return (
    <div className="legal-grid">
      <style jsx>{`
        .legal-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 240px;
          gap: 32px;
          align-items: start;
        }
        @media (max-width: 980px) {
          .legal-grid { grid-template-columns: 1fr; }
          .legal-toc-aside { position: relative !important; top: 0 !important; }
          .legal-toc-aside { order: -1; }
        }
        @media print {
          .legal-toc-aside, .legal-actions { display: none !important; }
          .legal-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* Main column */}
      <main>
        {/* Action bar — copy link + print. Sticky-ish at the top so it stays
            reachable as the user reads down a long doc. */}
        <div className="legal-actions" style={{
          display: 'flex', justifyContent: 'flex-end',
          gap: 8, marginBottom: 16,
        }}>
          <button
            onClick={copyLink}
            title={tl('copyTitle')}
            style={actionBtnStyle}
          >
            {copied ? <Check size={13} color="#0d9488" /> : <Share2 size={13} />}
            {copied ? tl('copied') : tl('copyLink')}
          </button>
          <button
            onClick={print}
            title={tl('printTitle')}
            style={actionBtnStyle}
          >
            <Printer size={13} /> {tl('print')}
          </button>
        </div>

        <div ref={containerRef} className="legal-body">
          <LegalRenderer body={body} />
        </div>
      </main>

      {/* TOC sidebar */}
      {toc.length > 0 && (
        <aside className="legal-toc-aside" style={{
          position: 'sticky', top: 80,
        }}>
          <div style={{
            background: 'var(--bg-card)', border: '1px solid var(--border-color)',
            borderRadius: 12, padding: 16,
            maxHeight: 'calc(100vh - 100px)',
            overflowY: 'auto',
            boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
          }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              fontSize: 12, fontWeight: 700, color: '#64748b',
              textTransform: 'uppercase', letterSpacing: 0.5,
              marginBottom: 10,
            }}>
              <ListTree size={13} color="#0d9488" /> {tl('toc')}
            </div>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {toc.map((t, i) => {
                const active = activeId === t.slug;
                return (
                  <button
                    key={i}
                    onClick={() => jumpTo(t.slug)}
                    style={{
                      textAlign: 'left',
                      background: active ? 'var(--tint-accent-bg)' : 'transparent',
                      border: 'none',
                      borderLeft: `2px solid ${active ? '#0d9488' : 'transparent'}`,
                      borderRadius: 6,
                      padding: t.level === 3 ? '5px 8px 5px 22px' : '6px 10px',
                      fontSize: t.level === 3 ? 12 : 13,
                      fontWeight: active ? 600 : 400,
                      color: active ? '#0d9488' : 'var(--tw-slate-600)',
                      cursor: 'pointer',
                      transition: 'all 120ms ease',
                      lineHeight: 1.4,
                    }}
                  >
                    {t.text}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>
      )}
    </div>
  );
}

const actionBtnStyle = {
  display: 'inline-flex', alignItems: 'center', gap: 5,
  background: 'var(--bg-card)', color: 'var(--tw-slate-600)',
  border: '1px solid var(--border-color)', borderRadius: 7,
  padding: '6px 10px', fontSize: 12, fontWeight: 500,
  cursor: 'pointer',
};
