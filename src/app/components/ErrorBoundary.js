'use client';

import { Component } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { reportClientError } from './ClientErrorReporter';

/**
 * A ChunkLoadError means the browser asked for a JS chunk that no longer exists:
 * the tab was opened against an OLDER build and a new deploy renamed every chunk.
 * The page is not broken — it just needs the fresh HTML. So we reload ONCE
 * automatically instead of showing a dead-end error screen the user has to click.
 *
 * Guarded against a reload loop: if a chunk STILL fails right after a reload
 * (genuinely missing asset, CDN mid-deploy, offline), we stop and show the manual
 * screen rather than refreshing forever. The guard lives in sessionStorage and
 * clears itself after RELOAD_WINDOW_MS so a later, unrelated chunk error can
 * self-heal again.
 */
const RELOAD_FLAG = 'nodekpt:chunk-reload-at';
const RELOAD_WINDOW_MS = 20000;

function isChunkError(error) {
  if (!error) return false;
  const name = error.name || '';
  const msg = error.message || '';
  return name === 'ChunkLoadError'
    || /Loading chunk [\w-]+ failed/i.test(msg)
    || /Failed to load chunk/i.test(msg)
    || /Loading CSS chunk/i.test(msg)
    || /error loading dynamically imported module/i.test(msg);
}

/** Pick a copy string by the NEXT_LOCALE cookie WITHOUT next-intl — this fallback
 *  has to render even when the app (and its i18n context) is broken. */
function pick(en, id) {
  if (typeof document === 'undefined') return en;
  const m = document.cookie.match(/(?:^|;\s*)NEXT_LOCALE=(en|id)/);
  return m && m[1] === 'id' ? id : en;
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, recovering: false };
  }

  static getDerivedStateFromError(error) {
    // Assume a chunk error will auto-recover so the very first render is the
    // spinner, not a flash of the alarming error card. componentDidCatch downgrades
    // this back to the card if the loop guard says we already tried a reload.
    return { hasError: true, error, recovering: isChunkError(error) };
  }

  componentDidCatch(error) {
    // A real crash (not a stale-build chunk) goes to Admin → AI Assistant → Rekomendasi.
    if (!isChunkError(error)) reportClientError('boundary', error);
    if (!isChunkError(error) || typeof window === 'undefined') return;
    let last = 0;
    try { last = Number(sessionStorage.getItem(RELOAD_FLAG)) || 0; } catch { /* private mode */ }
    // Reloaded moments ago and it STILL failed → the asset is really gone (offline,
    // CDN mid-deploy). Stop looping and show the manual card instead of the spinner.
    if (Date.now() - last < RELOAD_WINDOW_MS) {
      this.setState({ recovering: false });
      return;
    }
    try { sessionStorage.setItem(RELOAD_FLAG, String(Date.now())); } catch { /* ignore */ }
    // location.reload re-fetches the document, which points at the NEW chunk names.
    window.location.reload();
  }

  render() {
    if (this.state.hasError) {
      // notFound() / redirect() are Next.js control flow, not crashes: hand them
      // back to Next's own boundaries so a deleted package link shows the 404
      // page instead of "Something went wrong" (recognised by the error digest).
      unstable_rethrow(this.state.error);
      // Auto-recovering from a stale-build chunk error: show a neutral spinner,
      // not the alarming error card, since the reload is already in flight.
      if (this.state.recovering) {
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem', textAlign: 'center' }}>
            <div className="spinner" style={{ marginBottom: '1rem' }} />
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              {pick('Updating to the latest version…', 'Memperbarui ke versi terbaru…')}
            </p>
          </div>
        );
      }

      const chunk = isChunkError(this.state.error);
      return (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', padding: '3rem', textAlign: 'center',
        }}>
          <AlertTriangle size={44} strokeWidth={1.6} color="var(--text-tertiary)" style={{ marginBottom: '1rem' }} aria-hidden="true" />
          <h2 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
            {pick('Something went wrong', 'Terjadi Kesalahan')}
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '1.5rem', maxWidth: 420, overflowWrap: 'anywhere' }}>
            {chunk
              ? pick(
                'A new version of NodeKPT was just deployed. Reload to get it.',
                'Versi baru NodeKPT baru saja dirilis. Muat ulang untuk mendapatkannya.',
              )
              : (this.state.error?.message || pick('This page hit an error. Please reload.', 'Halaman ini mengalami error. Silakan coba muat ulang.'))}
          </p>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              // A manual reload is a deliberate reset — clear the loop guard so the
              // auto-recovery is available again next time.
              try { sessionStorage.removeItem(RELOAD_FLAG); } catch { /* ignore */ }
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
          >
            <RotateCw size={14} /> {pick('Reload', 'Muat Ulang')}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
