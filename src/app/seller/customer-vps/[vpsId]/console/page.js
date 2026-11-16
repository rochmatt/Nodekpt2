'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  ArrowLeft, Maximize2, Keyboard,
  AlertTriangle, Loader2, RefreshCw,
} from 'lucide-react';
import { api } from '../../../../lib/api';
import { useToast } from '../../../../components/Toast';

/**
 * Seller-side NoVNC console viewer.
 *
 * Mirror of the buyer console viewer, but POSTs to the seller endpoint which
 * is scoped by order.sellerId (the owning seller) instead of order.buyerId.
 * The seller has a "wider view" than the buyer — no per-package feature gate.
 *
 * Flow:
 *  1. POST /api/seller/customer-vps/:vpsId/console → { wsUrl, password }
 *  2. Lazy-import @novnc/novnc (only on client)
 *  3. Instantiate RFB attached to canvas div
 */
export default function SellerCustomerVpsConsolePage({ params }) {
  const { vpsId } = use(params);
  const t = useTranslations('buyerVpsConsole');
  const tc = useTranslations('common');
  const canvasRef = useRef(null);
  const rfbRef = useRef(null);
  const [status, setStatus] = useState('connecting'); // connecting | connected | disconnected | error
  const [errorMsg, setErrorMsg] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [info, setInfo] = useState(null); // { name }
  const { addToast } = useToast();

  const connect = useCallback(async () => {
    setStatus('connecting');
    setErrorMsg('');

    // 1. Get short-lived ws token from backend
    let session;
    try {
      session = await api.post(`/api/seller/customer-vps/${vpsId}/console`);
    } catch (e) {
      setStatus('error');
      setErrorMsg(e.message || t('sessionError'));
      return;
    }

    if (!session?.wsUrl) {
      setStatus('error');
      setErrorMsg(t('noWsUrl'));
      return;
    }

    // 2. Lazy-import noVNC. v1.7+ exposes RFB at the package root via the
    // package.json "exports" field (./core/rfb.js).
    let RFB;
    try {
      const mod = await import('@novnc/novnc');
      RFB = mod.default;
    } catch (e) {
      setStatus('error');
      setErrorMsg(t('novncLoadError', { msg: e.message }));
      return;
    }

    // 3. Cleanup any old instance
    if (rfbRef.current) {
      try { rfbRef.current.disconnect(); } catch { /* ignore */ }
      rfbRef.current = null;
    }
    if (canvasRef.current) {
      while (canvasRef.current.firstChild) canvasRef.current.removeChild(canvasRef.current.firstChild);
    }

    // 4. Instantiate RFB
    try {
      const rfb = new RFB(canvasRef.current, session.wsUrl, {
        // Proxmox VNC Auth (security type 2): the vncticket doubles as the VNC
        // password for the RFB challenge. Without it, upstream drops the
        // connection right after the greeting.
        credentials: { password: session.password || '' },
        wsProtocols: ['binary'],
      });

      rfb.viewOnly = false;
      rfb.scaleViewport = true;
      rfb.resizeSession = true;
      rfb.background = '#000';
      rfb.clipViewport = false;
      rfb.qualityLevel = 9;
      rfb.compressionLevel = 2;
      rfb.showDotCursor = true;

      rfb.addEventListener('connect', () => {
        setStatus('connected');
        setTimeout(() => {
          try { rfb.focus(); } catch { /* ignore */ }
        }, 100);
      });
      rfb.addEventListener('disconnect', (e) => {
        setStatus('disconnected');
        if (e?.detail?.clean === false) {
          setErrorMsg(e?.detail?.reason || t('connLost'));
        }
      });
      rfb.addEventListener('credentialsrequired', () => {
        rfb.sendCredentials({ password: '' });
      });
      rfb.addEventListener('desktopname', (e) => {
        setInfo((cur) => ({ ...(cur || {}), name: e?.detail?.name }));
      });

      rfbRef.current = rfb;
    } catch (e) {
      setStatus('error');
      setErrorMsg(e.message || t('novncInitError'));
    }
  }, [vpsId]);

  useEffect(() => {
    // Defer to a timer so the first setState from connect() doesn't fire
    // synchronously inside the effect body (avoids cascading-render lint).
    const timer = setTimeout(connect, 0);
    return () => {
      clearTimeout(timer);
      if (rfbRef.current) {
        try { rfbRef.current.disconnect(); } catch { /* ignore */ }
        rfbRef.current = null;
      }
    };
  }, [connect]);

  function toggleFullscreen() {
    const el = canvasRef.current?.parentElement;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setFullscreen(false)).catch(() => {});
    }
  }

  useEffect(() => {
    const onFsChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  function sendCtrlAltDel() {
    if (rfbRef.current && status === 'connected') {
      rfbRef.current.sendCtrlAltDel();
      addToast(t('cadSent'), 'info');
    }
  }

  return (
    <div style={{
      height: '100vh', background: '#0f172a', color: '#fff',
      display: 'flex', flexDirection: 'column',
    }}>
      {!fullscreen && (
        <header style={{
          display: 'flex', alignItems: 'center', flexWrap: 'wrap', padding: '12px 16px',
          background: '#1e293b', borderBottom: '1px solid #334155', gap: 12, rowGap: 8,
        }}>
          <Link href="/seller/customer-vps" style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            color: '#94a3b8', fontSize: 13, textDecoration: 'none',
          }}>
            <ArrowLeft size={14} /> {tc('back')}
          </Link>

          {/* flex-basis 140px: on a phone the title takes its own line instead of being
              squeezed to one letter by the badge + buttons. */}
          <div style={{ flex: '1 1 140px', minWidth: 0, fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Customer VPS Console {info?.name && <span style={{ color: '#94a3b8', fontWeight: 400 }}>· {info.name}</span>}
          </div>

          <StatusBadge status={status} errorMsg={errorMsg} />

          <button onClick={sendCtrlAltDel} disabled={status !== 'connected'}
            style={btnStyle(status === 'connected', false)}>
            <Keyboard size={14} /> Ctrl+Alt+Del
          </button>
          <button onClick={connect} disabled={status === 'connecting'}
            style={btnStyle(true, false)}>
            <RefreshCw size={14} /> Reconnect
          </button>
          <button onClick={toggleFullscreen} style={btnStyle(true, false)}>
            <Maximize2 size={14} /> Fullscreen
          </button>
        </header>
      )}

      <div style={{
        flex: 1, position: 'relative',
        background: '#000',
        overflow: 'hidden', minHeight: 0,
      }}>
        <div ref={canvasRef} style={{
          position: 'absolute', inset: 0,
          background: '#000',
        }} />

        {(status === 'connecting' || status === 'error') && (
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(15,23,42,0.85)', flexDirection: 'column', gap: 12,
            pointerEvents: status === 'error' ? 'auto' : 'none',
          }}>
            {status === 'connecting' ? (
              <>
                <Loader2 size={32} className="spin" color="#0d9488" />
                <div style={{ fontSize: 14, color: '#cbd5e1' }}>{t('connecting')}</div>
              </>
            ) : (
              <>
                <AlertTriangle size={32} color="#ef4444" />
                <div style={{ fontSize: 15, fontWeight: 600, color: '#fff' }}>{t('connectFailed')}</div>
                <div style={{ fontSize: 12, color: '#fca5a5', maxWidth: 480, textAlign: 'center' }}>
                  {errorMsg}
                </div>
                <button onClick={connect} style={{
                  padding: '8px 16px', borderRadius: 8,
                  background: '#0d9488', color: '#fff', border: 'none',
                  cursor: 'pointer', fontWeight: 600, fontSize: 13,
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                }}>
                  <RefreshCw size={14} /> {tc('tryAgain')}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
        body { overflow: hidden; }
      `}</style>
    </div>
  );
}

function StatusBadge({ status, errorMsg }) {
  const cfg = {
    connecting:   { bg: '#fef3c7', fg: '#92400e', label: 'Connecting…' },
    connected:    { bg: '#d1fae5', fg: '#065f46', label: '● Connected' },
    disconnected: { bg: '#fee2e2', fg: '#991b1b', label: '● Disconnected' },
    error:        { bg: '#fee2e2', fg: '#991b1b', label: '● Error' },
  }[status] || { bg: '#e2e8f0', fg: '#475569', label: status };

  return (
    <span title={errorMsg} style={{
      padding: '3px 10px', fontSize: 11, fontWeight: 600,
      borderRadius: 999, background: cfg.bg, color: cfg.fg,
    }}>{cfg.label}</span>
  );
}

function btnStyle(enabled, primary) {
  return {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    padding: '6px 12px', borderRadius: 6,
    background: enabled ? (primary ? '#0d9488' : '#334155') : '#1e293b',
    color: enabled ? '#fff' : '#475569',
    border: 'none', cursor: enabled ? 'pointer' : 'not-allowed',
    fontSize: 12, fontWeight: 500,
    transition: 'all 0.15s ease',
  };
}
