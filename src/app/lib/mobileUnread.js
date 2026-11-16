'use client';
import { previewFetch } from '@/preview/api.mjs';

import { useEffect, useState } from 'react';
export function countUnread(data, portal) {
  const list = Array.isArray(data) ? data : data?.conversations;
  if (!Array.isArray(list)) throw new Error('INVALID_CONVERSATIONS');
  const field = portal === 'seller' ? 'sellerUnread' : 'buyerUnread';
  return list.filter(c => Number(c?.[field] || 0) > 0).length;
}
export function createUnreadPoller({ request, portal, onChange }) {
  let stopped = false;
  let busy = false;
  return {
    async poll() {
      if (stopped || busy) return;
      busy = true;
      try {
        const res = await request();
        if (!res.ok) throw new Error('UNREAD_UNAVAILABLE');
        const count = countUnread(await res.json(), portal);
        if (!stopped) onChange({status:'ready',count});
      } catch { if (!stopped) onChange({status:'error',count:null}); }
      finally { busy = false; }
    },
    stop() { stopped = true; },
  };
}
const unknown = {status:'loading',count:null};
export function useMobileUnread({ userId, portal, enabled = true }) {
  const key = enabled && userId ? `${portal}:${userId}` : null;
  const [state,setState] = useState({key:null,...unknown});
  useEffect(() => {
    if (!key) return;
    const poller = createUnreadPoller({portal,request:()=>previewFetch(`${''}/api/${portal}/conversations`,{credentials:'include'}),onChange:value=>setState({key,...value})});
    poller.poll();
    const timer = setInterval(()=>poller.poll(),60_000);
    return () => { clearInterval(timer); poller.stop(); };
  }, [key,portal]);
  return key && state.key === key ? state : unknown;
}
