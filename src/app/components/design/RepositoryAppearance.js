'use client';

import { useEffect, useState } from 'react';
import './repository/update/repository-update.css';

export function useRepositoryDark(config) {
  const [visitorDark, setVisitorDark] = useState(false);
  useEffect(() => {
    const sync = () => setVisitorDark(document.documentElement.dataset.theme === 'dark');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return config.theme === 'dark' || (config.theme === 'visitor' && visitorDark);
}

export default function RepositoryAppearance({ config, children, className = '', ...props }) {
  const dark = useRepositoryDark(config);
  return <div className={`nodekpt-repository-update ${className}`} data-update-theme={dark ? 'dark' : 'light'} {...props}>{children}</div>;
}
