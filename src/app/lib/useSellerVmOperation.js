'use client';
import { useEffect, useState } from 'react';

// Keep the accepted job in the URL so refresh resumes monitoring, never submission.
export default function useSellerVmOperation() {
  const [job, setJob] = useState(null);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      const id = new URLSearchParams(window.location.search).get('vmJob');
      if (id) setJob({ id });
      setRestored(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  function track(next) {
    const url = new URL(window.location.href);
    url.searchParams.set('vmJob', next.id);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    setJob(next);
  }
  return { job, track, restored };
}
