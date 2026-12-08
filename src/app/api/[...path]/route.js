import { previewData } from '@/preview/api.mjs';
// Local synthetic fallback for EventSource, images and direct /api links.
export async function GET(request) {
  if (new URL(request.url).pathname === '/api/realtime/stream') return new Response(null, { status: 204 });
  return Response.json(previewData(request.url), { headers: { 'Cache-Control': 'no-store' } });
}
function blocked() { return Response.json({ error: 'UI preview only', code: 'UI_PREVIEW_ONLY' }, { status: 405 }); }
export { blocked as POST, blocked as PUT, blocked as PATCH, blocked as DELETE };
