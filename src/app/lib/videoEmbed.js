/**
 * Normalize a seller-pasted YouTube / Vimeo link into a safe <iframe> embed src.
 *
 * We host no video ourselves — a package's `videoUrl` is just a link the seller
 * pasted. Only these two hosts are allowed; anything else returns null so the UI
 * can reject it (editor) or simply render nothing (detail page). This keeps the
 * iframe src on a known, embeddable origin and avoids pointing it at arbitrary
 * attacker-controlled URLs.
 *
 * Accepts the common share/watch forms:
 *   - youtu.be/<id>
 *   - youtube.com/watch?v=<id>
 *   - youtube.com/embed/<id>
 *   - youtube.com/shorts/<id>
 *   - vimeo.com/<id>
 *   - player.vimeo.com/video/<id>
 */
export function toEmbedUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const url = raw.trim();
  if (!url) return null;

  // YouTube video id: 11 chars of [A-Za-z0-9_-].
  const yt =
    url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;

  // Vimeo numeric id.
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d{6,})/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;

  return null;
}

/** True when the URL is a supported, embeddable YouTube/Vimeo link (or empty). */
export function isEmbeddableOrEmpty(raw) {
  if (!raw || !raw.trim()) return true;
  return toEmbedUrl(raw) !== null;
}
