'use client';

import { useMemo } from 'react';
import { HeroBottomDivider } from './repository/update/HeroBottomDivider';
import RepositoryAppearance, { useRepositoryDark } from './RepositoryAppearance';
import RepositorySection from './RepositorySections';
import RepositoryBelowCatalog from './RepositoryBelowCatalog';
import { REPOSITORY_DIVIDERS } from '../../lib/repositoryUpdate';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Cloud, Server, Network, Search, Terminal, Globe, Check } from 'lucide-react';
import { buildHexNetwork, hexPoints } from '../../lib/hexNetwork';
import HeroCharacter from './HeroCharacter';
import HeroContent, { isHeroContentModel } from './HeroContent';
import s from './design.module.css';
import ServiceNavigation from './ServiceNavigation';
import { SERVICE_HUB_MODELS } from '../../lib/serviceHub';
import StorefrontHome from '../home/StorefrontHome';

function Divider({ pattern }) {
  if (pattern === 'none') return null;
  const paths = {
    prism_facets: 'M0 112 L310 72 L680 108 L1090 64 L1440 98 V125 H0Z',
    cyber_steps: 'M0 98 H290 L325 68 H730 L765 92 H1130 L1165 60 H1440 V125 H0Z',
    chevron_split: 'M0 82 L550 116 L1035 62 L1440 104 V125 H0Z',
    hex_matrix: 'M0 95 L120 70 L240 95 L360 70 L480 95 L600 70 L720 95 L840 70 L960 95 L1080 70 L1200 95 L1320 70 L1440 95 V125 H0Z',
  };
  return <svg className={s.divider} viewBox="0 0 1440 125" preserveAspectRatio="none" aria-hidden="true">
    <polygon points="0,95 260,38 640,88 1020,28 1440,76 1440,125 0,125" fill="currentColor" opacity=".18" />
    <polygon points="0,62 390,102 790,46 1190,94 1440,52 1440,125 0,125" fill="currentColor" opacity=".35" />
    <path d={paths[pattern] || paths.prism_facets} fill="currentColor" />
  </svg>;
}

function NetworkVisual({ locations }) {
  const t = useTranslations('homeV2');
  const net = useMemo(() => buildHexNetwork(locations, undefined, 3.6, 2), [locations]);
  return <figure className={s.network}>
    <svg viewBox={net.viewBox} role="img" aria-label={t('netAria', { countries: net.countries })}>
      <path d={net.land} fill="#77bdff" opacity=".27" />
      {net.links.map(l => <path key={l.cc} d={l.d} stroke="#7dd3fc" strokeWidth=".4" fill="none" opacity=".7" />)}
      {net.nodes.map(n => <g key={n.cc}><title>{`${n.label || n.name}: ${n.count}`}</title>
        <polygon points={hexPoints(n.x, n.y, net.s * .9)} fill="#7dd3fc" />
      </g>)}
      {net.labels.map(l => <g key={l.cc}><rect x={l.x} y={l.y} width={l.w} height={l.h} rx="1.5" fill="#09274c" stroke="#7dd3fc" strokeWidth=".15" />
        <text x={l.x + l.w / 2} y={l.y + l.h * .68} fontSize={net.fontSize} textAnchor="middle" fill="white">{l.text}</text>
      </g>)}
    </svg>
    <figcaption>{t('netCaptionShort', { countries: net.countries })}</figcaption>
  </figure>;
}

function Hero({ config, stats, locations, onFilterChange }) {
  const t = useTranslations('homeV2');
  const d = useTranslations('siteDesign');
  const locale = useLocale();
  const copy = config.heroCopy?.[locale] || {};
  const dark = useRepositoryDark(config);
  const fmt = n => new Intl.NumberFormat(locale).format(n);
  const facts = [['products', 'statProducts'], ['sellers', 'statSellers'], ['locations', 'statLocations']];
  return <section data-hero-model={config.heroModel} className={`${s.hero} ${isHeroContentModel(config.heroModel) ? s.heroRepository : ''} ${s[config.heroBackdrop]} ${s[`hero_${config.heroModel}`] || ''}`}>
    <div className={s.heroGrid}>
      <div className={s.heroCopy}>
        {isHeroContentModel(config.heroModel) ? <HeroContent key={config.heroModel} config={config} onFilterChange={onFilterChange} /> : <>
        <span className={s.eyebrow}><span />{d('heroEyebrow')}</span>
        <h1>{copy.title || <>{t('heroTitle1')} <em>{t('heroTitle2')}</em></>}</h1>
        <p>{copy.subtitle || t('heroSubPlain')}</p>
        {config.heroModel === 'editorial' && <div className={s.heroChecks}>
          {[['Cloud', 'kindVps'], ['Server', 'kindBare'], ['Network', 'kindProxy']].map(([, key]) => <span key={key}><Check size={16} />{t(key)}</span>)}
        </div>}
        {['command', 'search'].includes(config.heroModel) ? <form action="/marketplace" className={s.heroSearch}>
          <label htmlFor="design-hero-search"><Search size={17} /><span className="sr-only">{d('searchLabel')}</span></label>
          <input id="design-hero-search" name="search" placeholder={d('searchPlaceholder')} maxLength={100} />
          <button type="submit">{d('search')}<ArrowRight size={16} /></button>
        </form> : <Link href="/marketplace" className={s.heroCta}>{t('productsAll')}<ArrowRight size={17} /></Link>}
        {config.heroModel === 'command' && <div className={s.commandLine}><Terminal size={14} /><span>cloud / bare metal / proxy</span><i /></div>}
        <div className={s.heroFacts}>{facts.filter(([key]) => stats[key] != null).map(([key, label]) => <div key={key}><b>{fmt(stats[key])}</b><span>{t(label)}</span></div>)}</div>
        </>}
      </div>
      <div className={s.heroArt}>
        <div className={s.orbit} aria-hidden="true" />
        {config.heroVisual === 'network' ? <NetworkVisual locations={locations} /> : config.heroVisual === 'datacenter' ? <div className={s.heroPhoto}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/design/aisle.webp" width="1000" height="667" alt={d('datacenterIllustration')} fetchPriority="high" />
          <span>{d('illustration')}</span>
        </div> : <div className={s.character} aria-hidden="true"><HeroCharacter config={config} /></div>}
        {stats.products != null && <div className={`${s.floatingNote} ${s.noteTop}`}><Cloud size={20} /><div><b>{fmt(stats.products)}</b><span>{t('statProducts')}</span></div></div>}
        {stats.locations != null && <div className={`${s.floatingNote} ${s.noteBottom}`}><Globe size={20} /><div><b>{fmt(stats.locations)} {t('statLocations')}</b><span>{d('fromCatalog')}</span></div></div>}
      </div>
    </div>
    {REPOSITORY_DIVIDERS.includes(config.divider) ? <RepositoryAppearance config={config} aria-hidden="true" data-hero-divider={config.divider}><HeroBottomDivider pattern={config.divider} isLightTheme={!dark} /></RepositoryAppearance> : <Divider pattern={config.divider} />}
  </section>;
}

function ServiceHub({ kinds }) {
  const t = useTranslations('homeV2');
  return <nav className={s.hub} data-service-hub-model="inherit" aria-label={t('railLabel')}>
    {[
      { key: 'vps', href: '/marketplace?cat=vps', Icon: Cloud, title: 'qVps', desc: 'railVpsDesc', art: 'datacenter' },
      { key: 'dedicated', href: '/marketplace/dedicated', Icon: Server, title: 'qDedicated', desc: 'railDedicatedDesc', art: 'baremetal' },
      { key: 'proxy', href: '/marketplace/proxy', Icon: Network, title: 'qProxy', desc: 'railProxyDesc', art: 'proxy' },
    ].map(({ key, href, Icon, title, desc, art }) => <Link href={href} key={key} className={s.hubItem}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/design/${art}.webp`} alt="" loading="lazy" width="144" height="120" />
      <div><span><Icon size={15} />{t(title)}</span><p>{t(desc)}</p>
        {Number(kinds?.[key]?.minPrice) > 0 && <small>{t('priceFrom')} <b>Rp {new Intl.NumberFormat('id-ID').format(kinds[key].minPrice)}</b></small>}
      </div><ArrowRight size={17} />
    </Link>)}
  </nav>;
}

export default function DesignedHome({ config, stats, locations, kinds, products, onFilterChange, sections }) {
  if (config.heroModel === 'classic_ryusan') return <StorefrontHome config={config} stats={stats} locations={locations} kinds={kinds} products={products} sections={sections} />;
  return <main className={s.home}>
    <Hero config={config} stats={stats} locations={locations} onFilterChange={onFilterChange} />
    {config.sections.map(key => key === 'categories'
      ? (SERVICE_HUB_MODELS.includes(config.serviceHubModel) ? <ServiceNavigation key={key} config={config} products={products} kinds={kinds} /> : <ServiceHub key={key} kinds={kinds} />)
      : <div key={key} className={s.section} data-section={key}>{['benefits', 'steps', 'uses', 'payments', 'sellers'].includes(key) ? <RepositorySection config={config} section={key}>{sections[key]}</RepositorySection> : sections[key]}{key === 'products' && <RepositoryBelowCatalog config={config} products={products} locations={locations} stats={stats} />}</div>)}
  </main>;
}
