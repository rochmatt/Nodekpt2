/**
 * Light sanitizer for admin-authored rich HTML (blog/pages from the Classic
 * Editor). Content authors are authenticated admins (high trust), so this is
 * defense-in-depth rather than a hostile-input boundary:
 *
 *   - strips <script>…</script> blocks
 *   - strips inline on*="…" / on*='…' event handlers
 *   - neutralizes javascript: in href/src
 *
 * If blog authoring ever opens to less-trusted roles, swap this for DOMPurify.
 */
export function renderRichHtml(html) {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1=$2#$2');
}
