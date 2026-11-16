'use client';

/**
 * Tiny safe markdown renderer for legal documents.
 *
 * We deliberately do NOT pull in a markdown library — bundle bloat + we'd
 * need a sanitizer alongside it anyway. Instead this converts a known-small
 * subset to React elements, escaping everything else.
 *
 * Supported syntax:
 *   # H1, ## H2, ### H3
 *   - bullet list (consecutive lines)
 *   1. ordered list (consecutive lines)
 *   **bold**, *italic* / _italic_, `inline code`
 *   [text](https://url)  — only https URLs are linked, others render as text
 *   blank line = paragraph break
 *
 * No raw HTML survives. No image. No tables. No script.
 */

const URL_RE = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const BOLD_RE = /\*\*([^*]+)\*\*/g;
const ITALIC_RE = /\*([^*]+)\*/g;
// _italic_ only at word edges, so snake_case and `node_os_images` stay untouched.
const ITALIC_US_RE = /(^|[\s(>])_([^_\n]+?)_(?=$|[\s).,;:!?<])/g;
const CODE_RE = /`([^`]+)`/g;

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Render inline markdown to safe HTML. Order matters: escape first, then
// replace markdown tokens. URLs are restricted to https:// to defeat
// javascript: vectors.
function renderInline(line) {
  let out = escapeHtml(line);
  out = out.replace(URL_RE, (_m, text, url) => {
    if (!/^https:\/\//i.test(url)) return escapeHtml(text);
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:#6366f1;text-decoration:underline">${escapeHtml(text)}</a>`;
  });
  out = out.replace(BOLD_RE, '<strong>$1</strong>');
  out = out.replace(ITALIC_RE, '<em>$1</em>');
  out = out.replace(ITALIC_US_RE, '$1<em>$2</em>');
  out = out.replace(CODE_RE, '<code style="background:var(--bg-secondary);padding:2px 5px;border-radius:4px;font-size:0.9em">$1</code>');
  return out;
}

export default function LegalRenderer({ body }) {
  if (!body) return null;
  const lines = String(body).replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  let list = null; // { ordered: bool, items: [] }

  function flushPara() {
    if (para.length) { blocks.push({ kind: 'p', text: para.join(' ') }); para = []; }
  }
  function flushList() {
    if (list) { blocks.push({ kind: 'list', ordered: list.ordered, items: list.items }); list = null; }
  }

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (line === '') { flushPara(); flushList(); continue; }

    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) { flushPara(); flushList(); blocks.push({ kind: 'h', level: h[1].length, text: h[2] }); continue; }

    const ul = line.match(/^[-*]\s+(.+)$/);
    if (ul) {
      flushPara();
      if (!list || list.ordered) { flushList(); list = { ordered: false, items: [] }; }
      list.items.push(ul[1]);
      continue;
    }
    const ol = line.match(/^\d+\.\s+(.+)$/);
    if (ol) {
      flushPara();
      if (!list || !list.ordered) { flushList(); list = { ordered: true, items: [] }; }
      list.items.push(ol[1]);
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara(); flushList();

  return (
    <div style={{ lineHeight: 1.7, color: 'var(--tw-slate-800)', fontSize: 15 }}>
      {blocks.map((b, i) => {
        if (b.kind === 'h') {
          const sizes = { 1: 26, 2: 21, 3: 17 };
          const margins = { 1: '24px 0 12px', 2: '20px 0 10px', 3: '16px 0 8px' };
          const Tag = `h${b.level}`;
          return (
            <Tag key={i} style={{ fontSize: sizes[b.level], margin: margins[b.level], fontWeight: 700 }}
              dangerouslySetInnerHTML={{ __html: renderInline(b.text) }} />
          );
        }
        if (b.kind === 'p') {
          return <p key={i} style={{ margin: '8px 0' }} dangerouslySetInnerHTML={{ __html: renderInline(b.text) }} />;
        }
        if (b.kind === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i} style={{ paddingLeft: 24, margin: '8px 0' }}>
              {b.items.map((it, j) => (
                <li key={j} style={{ margin: '4px 0' }} dangerouslySetInnerHTML={{ __html: renderInline(it) }} />
              ))}
            </Tag>
          );
        }
        return null;
      })}
    </div>
  );
}
