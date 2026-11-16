'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { buildServiceHubData, estimateServiceHubPrice } from '../../lib/serviceHub';
import { useNow } from '../promo/PromoBits';
import { ServiceHubShowcase } from './repository/service-hub/ServiceHubShowcase';
import './repository/service-hub/repository-service-hub.css';
import s from './service-navigation.module.css';

const destinations = { vps: '/marketplace?cat=vps', baremetal: '/marketplace/bare-metal', dedicated: '/marketplace/dedicated', proxy: '/marketplace/proxy' };

export default function ServiceNavigation({ config, products, kinds }) {
  const router = useRouter();
  const now = useNow();
  const [visitorDark, setVisitorDark] = useState(false);
  useEffect(() => {
    const sync = () => setVisitorDark(document.documentElement.dataset.theme === 'dark');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  const data = useMemo(() => buildServiceHubData({ products, kinds, config, now }), [products, kinds, config, now]);
  const dark = config.theme === 'dark' || (config.theme === 'visitor' && visitorDark);
  function findConfiguration(category, cpu, ram) {
    const href = destinations[category] || '/marketplace';
    const [path, query] = href.split('?');
    const params = new URLSearchParams(query);
    if (category === 'vps') { params.set('minCpu', cpu); params.set('minRam', ram * 1024); }
    if (category === 'baremetal') params.set('minRam', ram);
    router.push(`${path}${params.size ? `?${params}` : ''}`);
  }
  return <div className={s.hub} data-service-hub-shell>
    {config.serviceHubModel === 'hourly_cloud_console' && <p className={s.notice}>Simulasi panel: console, restart, dan pilihan OS.</p>}
    <div className="nodekpt-repository-service-hub" data-service-hub-model={config.serviceHubModel} data-service-hub-theme={dark ? 'dark' : 'light'}>
      <ServiceHubShowcase key={config.serviceHubModel} activeModel={config.serviceHubModel} isLightTheme={!dark}
        pillarsData={data.pillars} dealsData={data.deals} feedData={data.feed}
        estimatePrice={(category, cpu, ram, billing) => estimateServiceHubPrice(products, category, cpu, ram, billing, config, now)}
        onSelectCategory={category => router.push(destinations[category] || '/marketplace')}
        onSelectProduct={href => { if (href?.startsWith('/marketplace')) router.push(href); }}
        onFindConfiguration={findConfiguration} onNavigate={href => router.push(href)} />
    </div>
  </div>;
}
