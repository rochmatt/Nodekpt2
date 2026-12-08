'use client';

/**
 * One slot for the dashboard shell nudges (verify email, 2FA, phone, notifications).
 * Each banner keeps its own rules and reports whether it WANTS to show; only the
 * first in BANNER_ORDER renders. Outside a provider a banner shows as before.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { firstBanner } from '../lib/bannerQueue.mjs';

const QueueContext = createContext(null);

export function BannerQueueProvider({ children }) {
  const [wants, setWants] = useState({});
  const report = useCallback((id, on) => setWants((w) => (w[id] === on ? w : { ...w, [id]: on })), []);
  const value = useMemo(() => ({ active: firstBanner(wants), report }), [wants, report]);
  return <QueueContext.Provider value={value}>{children}</QueueContext.Provider>;
}

/** True when banner `id` wants to show AND it is its turn. */
export function useBannerTurn(id, wants) {
  const queue = useContext(QueueContext);
  const report = queue?.report;
  useEffect(() => {
    if (!report) return undefined;
    report(id, wants);
    return () => report(id, false); // unmounted banners give up the slot
  }, [report, id, wants]);
  if (!queue) return wants;
  return wants && queue.active === id;
}
