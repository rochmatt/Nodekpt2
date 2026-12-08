// Header global search (2026-12-04): pure helpers, unit-tested in tests/global-search.test.mjs.
const MAX_PAGES = 6;

/** Sidebar pages whose label contains the query (case-insensitive), at most 6. */
export function matchPages(pages, q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return [];
  return pages.filter((p) => String(p.label).toLowerCase().includes(needle)).slice(0, MAX_PAGES);
}

/** Splits text into plain and matching parts, so the UI can wrap hits in <mark> without HTML injection. */
export function highlight(text, q) {
  const value = String(text ?? '');
  const needle = String(q || '').trim().toLowerCase();
  if (!needle || !value) return [{ text: value, hit: false }];
  const lower = value.toLowerCase(), parts = [];
  let from = 0;
  for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, from)) {
    if (at > from) parts.push({ text: value.slice(from, at), hit: false });
    parts.push({ text: value.slice(at, at + needle.length), hit: true });
    from = at + needle.length;
  }
  if (from < value.length) parts.push({ text: value.slice(from), hit: false });
  return parts.length ? parts : [{ text: value, hit: false }];
}
