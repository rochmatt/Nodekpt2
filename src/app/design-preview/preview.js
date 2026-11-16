'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AuthProvider, AuthGuard } from '../components/AuthProvider';
import { SiteDesignProvider, DesignScope } from '../components/design/SiteDesignContext';
import { DesignEditorProvider } from '../components/design/DesignEditorContext';
import { api } from '../lib/api';

function Draft({ children }) {
  const t = useTranslations('siteDesign');
  const [data, setData] = useState(null);
  const [live, setLive] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const channel = new URLSearchParams(window.location.search).get('bridge');
    if (!channel || window.parent === window) return;
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const message = event.data;
      if (message?.type !== 'nodekpt-design-preview-update' || message.channel !== channel || typeof message.requestId !== 'string' || !Number.isInteger(message.revision) || !message.config || typeof message.config !== 'object') return;
      setLive({ channel, requestId: message.requestId, revision: message.revision, config: message.config });
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  useEffect(() => {
    let alive = true;
    api.get('/api/admin/site-design/preview').then(d => { if (alive) setData(d); }).catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    const channel = new URLSearchParams(window.location.search).get('bridge');
    if (!data || !channel || window.parent === window) return;
    const id = requestAnimationFrame(() => {
      if (!live) {
        window.parent.postMessage({ type: 'nodekpt-design-preview-ready', channel }, window.location.origin);
        return;
      }
      // Only a rendered copy of the server's saved snapshot gets its signed
      // publish receipt. Local edits are previewed without saving anything.
      const saved = live.revision === data.revision && JSON.stringify(live.config) === JSON.stringify(data.config);
      window.parent.postMessage({ type: 'nodekpt-design-preview-applied', channel, requestId: live.requestId, revision: live.revision, ...(saved ? { receipt: data.receipt } : {}) }, window.location.origin);
    });
    return () => cancelAnimationFrame(id);
  }, [data, live]);
  if (error) return <div role="alert" style={{ padding: 30 }}>{error}</div>;
  if (!data) return <div style={{ padding: 30 }}>{t('loading')}</div>;
  const unsaved = live && (live.revision !== data.revision || JSON.stringify(live.config) !== JSON.stringify(data.config));
  return <SiteDesignProvider config={live?.config || data.config}>
    <DesignEditorProvider><DesignScope>{children}</DesignScope></DesignEditorProvider>
    <div role="status" style={{ position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 2500, background: '#10233bf5', color: '#fff', padding: '10px 15px', borderRadius: 8, fontSize: 11, width: 'max-content', maxWidth: '90vw', boxShadow: '0 4px 20px #0004' }}>
      {unsaved ? t('livePreviewUnsaved') : t('draftPreview', { n: data.revision })} · <Link href="/admin/site-design" target="_top" style={{ color: '#9aeaff' }}>{t('backToEditor')}</Link>
    </div>
  </SiteDesignProvider>;
}
export default function DesignPreview({ children }) {
  return <AuthProvider><AuthGuard roles={['ADMIN']} permission="settings.read"><Draft>{children}</Draft></AuthGuard></AuthProvider>;
}
