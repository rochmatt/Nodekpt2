'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { Search } from 'lucide-react';
import { ProxyVoucherTicketCard, ProxyCyberHudCard, Proxy3DGlassCard, ProxyAnimeAgentCard, ProxyCompactEcomCard, ProxyEnterpriseLedgerCard, ProxySplitDualToneCard } from './repository/update/ProxyCards';
import { repositoryProxyPackages, PROXY_CARD_STYLES } from '../../lib/repositoryUpdate';
import { useNow } from '../promo/PromoBits';
import { useSiteDesign } from './SiteDesignContext';
import RepositoryAppearance, { useRepositoryDark } from './RepositoryAppearance';
import RepositoryPromo from './RepositoryPromo';
import ProxyCurve from '../../marketplace/proxy/ProxyCurve';
import s from './repository-update.module.css';

const CARDS = { voucher_ticket: ProxyVoucherTicketCard, cyber_hud: ProxyCyberHudCard, glass_3d: Proxy3DGlassCard, anime_agent: ProxyAnimeAgentCard, compact_ecom: ProxyCompactEcomCard, enterprise_ledger: ProxyEnterpriseLedgerCard, split_dualtone: ProxySplitDualToneCard };

export default function RepositoryProxy({ nine, seven, children }) {
  const config = useSiteDesign();
  const dark = useRepositoryDark(config);
  const now = useNow();
  const router = useRouter();
  const en = useLocale() === 'en';
  const [provider, setProvider] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('price');
  if (config.proxyCardStyle === 'curve_polished') return <ProxyCurve nine={nine} seven={seven} variant="polished" />;
  if (config.template !== 'studio' || !PROXY_CARD_STYLES.includes(config.proxyCardStyle)) return children;
  const Card = CARDS[config.proxyCardStyle];
  const packages = repositoryProxyPackages(nine, seven, now).filter(p => (provider === 'all' || provider === p.provider) && `${p.name} ${p.providerName}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === 'price_desc' ? b.priceIdr - a.priceIdr : a.priceIdr - b.priceIdr);
  return <RepositoryAppearance config={config} className={s.proxyPage} data-proxy-style={config.proxyCardStyle}>
    <header className="mb-6"><span className="text-xs font-bold text-ryusan-orange">NODEKPT / PROXY</span><h1 className="text-3xl font-extrabold mt-2 mb-3">Residential Proxy Marketplace</h1><p className="text-sm opacity-75">{en ? '9proxy share codes and 711Proxy CDKeys. Review the package details before ordering.' : 'Share code 9proxy dan CDKey 711Proxy. Tinjau detail paket sebelum memesan.'}</p></header>
    {(nine === null || seven === null) && <p role="status" className={s.notice}>{en ? 'Some packages could not be loaded. Please reload to try again.' : 'Sebagian paket belum dapat dimuat. Muat ulang untuk mencoba lagi.'}</p>}
    <div className={s.proxyFilters}><label className={s.search}><Search size={16} /><input aria-label={en ? 'Search proxy packages' : 'Cari paket proxy'} placeholder={en ? 'Search packages' : 'Cari paket'} value={search} onChange={e => setSearch(e.target.value)} /></label><select aria-label={en ? 'Provider' : 'Penyedia'} value={provider} onChange={e => setProvider(e.target.value)}><option value="all">{en ? 'All providers' : 'Semua penyedia'}</option><option value="9proxy">9proxy</option><option value="711proxy">711Proxy</option></select><select aria-label={en ? 'Sort prices' : 'Urutkan harga'} value={sort} onChange={e => setSort(e.target.value)}><option value="price">{en ? 'Lowest price' : 'Harga terendah'}</option><option value="price_desc">{en ? 'Highest price' : 'Harga tertinggi'}</option></select></div>
    {!packages.length && <p role="status" className={s.notice}>{en ? 'No matching packages.' : 'Tidak ada paket yang sesuai.'}</p>}
    <div className={`${s.proxyGrid} ${config.proxyCardStyle === 'split_dualtone' ? s.proxySplit : ''}`}>
      {packages.map(p => <article key={p.id} data-proxy-package={p.id} data-proxy-price={p.priceIdr} data-proxy-stock={p.inStock} className={s.proxyCard} role="link" tabIndex={0} aria-label={p.name} onKeyDown={e => { if (e.target === e.currentTarget && e.key === 'Enter') router.push(p.href); }} onClick={e => { if (!e.target.closest('button,a')) router.push(p.href); }}>
        <Card pkg={p} currency="IDR" isLightTheme={!dark} onOrder={() => router.push(p.href)} showOrderButton={config.showOrderButton && p.inStock} />
        {!p.inStock && <p className={s.stock}>{en ? 'Out of stock' : 'Stok habis'}</p>}
        <RepositoryPromo product={p} style={config.discountStyle} dark={dark} />
      </article>)}
    </div>
  </RepositoryAppearance>;
}
