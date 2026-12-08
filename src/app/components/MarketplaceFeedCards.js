'use client';

/**
 * Cards for the non-VPS lines in the "All products" grid (/marketplace ← GET /api/marketplace/feed):
 * 9proxy, 711Proxy, seller dedicated servers and reseller bare metal. Same frame as the VPS and cloud
 * cards (marketplaceGrid.module.css), so the mixed grid reads as one list; each card opens its line's
 * own detail or order page. Reseller bare metal is white-labelled: it never names the upstream provider.
 */
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Globe, Cpu, MemoryStick, HardDrive, MapPin, Clock, Server, Network, BadgeCheck, ChevronRight, Sparkles, Zap, Layers, Infinity as InfinityIcon } from 'lucide-react';
import { countryCodeFromLocation, countryOnly } from '../lib/countryFlag';
import g from '../marketplace/marketplaceGrid.module.css';
import { DealSwitch, DealBadge } from './promo/PromoBits';
import { useSiteDesign } from './design/SiteDesignContext';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);
const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n) || 0);
const GRADIENT = {
  proxy: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)',
  dedicated: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
  baremetal: 'linear-gradient(135deg, #64748b 0%, #334155 100%)',
};
const PROXY_TINT = { background: 'var(--tint-proxy-bg)', color: 'var(--tint-proxy-fg)' };

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase();
}

function regionName(cc, locale) {
  try { return new Intl.DisplayNames([locale], { type: 'region' }).of(cc.toUpperCase()); } catch { return null; }
}

/** Flag + country pill; the label follows the viewer's language when the country is known. */
function Place({ country }) {
  const locale = useLocale();
  const cc = countryCodeFromLocation(country);
  const label = (cc && regionName(cc, locale)) || country || '—';
  return (
    <span className={g.bPill}>
      {cc ? <img className={g.flag} src={`https://flagcdn.com/w40/${cc}.png`} alt={label} loading="lazy" /> : <MapPin size={12} />}
      {label}
    </span>
  );
}

function Banner({ kind, image, alt, top, badge, bottom }) {
  const design = useSiteDesign();
  if (design.template === 'studio' && design.thumbnails && (!design.useProductImages || !image)) image = design.images[kind === 'proxy' ? 'proxy' : 'bare'];
  return (
    <div className={g.banner} style={image ? undefined : { background: GRADIENT[kind] }}>
      {image
        ? <><img className={g.bannerCover} src={image.startsWith('/design/') ? image : absUrl(image)} alt={alt || ''} loading="lazy" decoding="async" /><div className={g.bannerScrim} /></>
        : <><div className={g.deco1} /><div className={g.deco2} /></>}
      <div className={g.bannerTop}>{top}{badge || <span />}</div>
      <div className={g.bannerBottom}>{bottom || <span />}<span /></div>
    </div>
  );
}

function Seller({ avatar, tint, name }) {
  return (
    <div className={g.sellerRow}>
      <span className={g.sellerAvatar} style={tint}>{avatar}</span>
      <div className={g.sellerInfo}>
        <div className={g.sellerNameRow}>
          <span className={g.sellerName}>{name}</span>
          <span className={g.verified}><BadgeCheck size={14} strokeWidth={2.2} /></span>
        </div>
      </div>
    </div>
  );
}

function PriceRow({ from, price, per, sub, href, cta, disabled, deal }) {
  return (
    <div className={g.priceRow}>
      <div className={g.priceBlock}>
        {from && <span className={g.priceFrom}>{from}</span>}
        {/* A live seller price promotion replaces the shown price (strike-through list price). */}
        <DealSwitch deal={deal} render={(d) => (
          <>
            <span className={g.priceMain}>
              <span className={g.priceNow} style={{ color: 'var(--accent-deal)' }}>{rupiah(d.fromPriceAfter)}</span>
              <span className={g.pricePer}>{per}</span>
            </span>
            <span className={g.priceOld} style={{ display: 'block', marginTop: 2 }}>{rupiah(d.fromPrice)}</span>
          </>
        )}>
          <span className={g.priceMain}>
            <span className={g.priceNow}>{price}</span>
            <span className={g.pricePer}>{per}</span>
          </span>
        </DealSwitch>
        {sub && <span style={{ display: 'block', fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)', marginTop: 1 }}>{sub}</span>}
      </div>
      <Link href={href} className={`${g.deployBtn}${disabled ? ` ${g.disabled}` : ''}`}>
        {cta} <ChevronRight size={15} />
      </Link>
    </div>
  );
}

// Banner corner: a running promo wins, otherwise the product type.
const typeOrPromo = (promo, type) => (promo
  ? <span className={`${g.bBadge} ${g.bBadgePink}`}>{promo.label}</span>
  : <span className={g.bBadge}>{type}</span>);

/** 9proxy share-code plan (one-time). */
export function ProxyFeedCard({ product: p }) {
  const t = useTranslations('marketplace');
  const href = `/marketplace/proxy/${p.slug || p.id}`;
  return (
    <div className={g.card}>
      <Banner kind="proxy" image={p.image} alt={p.name}
        top={<span className={g.bPill}><Globe size={12} /> {t('proxyResidential')}</span>}
        badge={typeOrPromo(p.promo, <><Globe size={11} strokeWidth={2.5} /> {t('typeProxy')}</>)}
        bottom={<span className={g.bPill}><Zap size={12} /> {t('proxyAuto')}</span>} />
      <div className={g.body}>
        <Seller avatar={<Globe size={15} strokeWidth={2} />} tint={PROXY_TINT} name={t('cloudProviderResidential')} />
        <h3 className={g.title}><Link href={href}>{p.name}</Link></h3>
        <div className={g.specsBox}>
          <span className={g.specItem}><Globe size={14} /> <span className={g.wrapPhone}>{t('proxyIp', { count: p.proxyConfig?.numberOfIps ?? '—' })}</span></span>
          <span className={g.specItem}><Sparkles size={14} /> <span className={g.wrapPhone}>{t('proxyUnlimited')}</span></span>
          <span className={g.specItem}><Clock size={14} /> <span className={g.wrapPhone}>{t('proxyAuto')}</span></span>
          <span className={g.specItem}><BadgeCheck size={14} /> <span className={g.wrapPhone}>{t('proxyRedeem')}</span></span>
        </div>
        <div className={g.infoLine}><span className={g.stockOk}>{t('ready')}</span></div>
        {p.deal && <DealBadge deal={p.deal} style={{ marginBottom: 8 }} />}
        <PriceRow price={rupiah(p.priceMonthly)} per={` ${t('oneTime')}`} href={href} cta={t('viewDetailsShort')} deal={p.deal} />
      </div>
    </div>
  );
}

/** 711Proxy GB / IP plan (one-time, stock from the live CDKey inventory). */
export function Proxy711FeedCard({ product: p }) {
  const t = useTranslations('marketplace');
  const tc = useTranslations('proxy711Card');
  const href = `/marketplace/proxy711/${p.slug || p.id}`;
  const soldOut = !p.inStock;
  return (
    <div className={g.card}>
      <Banner kind="proxy" image={p.image} alt={p.name}
        top={<span className={g.bPill}><Globe size={12} /> {t('proxyResidential')}</span>}
        badge={typeOrPromo(p.promo, <><Globe size={11} strokeWidth={2.5} /> {t('typeProxy')}</>)}
        bottom={<span className={g.bPill}><Zap size={12} /> {t('proxyAuto')}</span>} />
      <div className={g.body}>
        <Seller avatar={<Globe size={15} strokeWidth={2} />} tint={PROXY_TINT} name={t('proxy711Provider')} />
        <h3 className={g.title}><Link href={href}>{p.name}</Link></h3>
        <div className={g.specsBox}>
          <span className={g.specItem}><Globe size={14} /> <span className={g.wrapPhone}>{p.qty} {p.unit}</span></span>
          <span className={g.specItem}><InfinityIcon size={14} /> <span className={g.wrapPhone}>{tc('feat0')}</span></span>
          <span className={g.specItem}><Layers size={14} /> <span className={g.wrapPhone}>{tc('feat4')}</span></span>
          <span className={g.specItem}><Zap size={14} /> <span className={g.wrapPhone}>{tc('feat5')}</span></span>
        </div>
        <div className={g.infoLine}>
          {soldOut
            ? <span className={g.stockOut}>{tc('outOfStock')}</span>
            : <span className={g.stockOk}>{p.savingsIdr > 0 ? tc('save', { amount: rupiah(p.savingsIdr) }) : t('ready')}</span>}
        </div>
        {p.deal && <DealBadge deal={p.deal} style={{ marginBottom: 8 }} />}
        <PriceRow price={rupiah(p.priceMonthly)} per={` ${t('oneTime')}`} href={href} cta={soldOut ? t('outOfStockShort') : t('viewDetailsShort')} disabled={soldOut} deal={p.deal} />
      </div>
    </div>
  );
}

/** A seller's own physical server (or pool of identical boxes); orders on the package detail page. */
export function DedicatedFeedCard({ server: s }) {
  const t = useTranslations('marketplace');
  const td = useTranslations('marketplaceDedicated');
  const href = `/marketplace/${s.slug || s.packageId}`;
  const country = countryOnly(s.location);
  const store = s.seller?.storeName || '-';
  return (
    <div className={g.card}>
      <Banner kind="dedicated"
        top={<Place country={country} />}
        badge={<span className={g.bBadge}><Server size={11} strokeWidth={2.5} /> {t('typeDedicated')}</span>}
        bottom={<span className={g.bPill}><Zap size={12} /> {td(s.spec?.mgmtMode === 'FULL_AUTO' ? 'fullAuto' : 'semiManual')}</span>} />
      <div className={g.body}>
        <Seller avatar={initials(store)} name={store} />
        <h3 className={g.title}><Link href={href}>{s.name}</Link></h3>
        <div className={g.specsBox}>
          <span className={g.specItem}><Cpu size={14} /> <span className={g.wrapPhone}>{s.spec?.cpu || '—'}</span></span>
          <span className={g.specItem}><MemoryStick size={14} /> <span>{s.spec?.ramGb ? `${s.spec.ramGb} GB` : '—'}</span></span>
          <span className={g.specItem}><HardDrive size={14} /> <span className={g.wrapPhone}>{s.spec?.disks || '—'}</span></span>
          <span className={g.specItem}>{s.spec?.bandwidth ? <><Network size={14} /> <span>{s.spec.bandwidth}</span></> : <><MapPin size={14} /> <span>{country || '—'}</span></>}</span>
        </div>
        <div className={g.infoLine}>
          {!s.inStock
            ? <span className={g.stockOut}>{td('soldOut')}</span>
            : <span className={g.stockOk}>{s.isPool ? td('poolAvailable', { free: s.poolFree ?? 0, total: s.poolSize ?? 0 }) : t('ready')}</span>}
        </div>
        {s.deal && <DealBadge deal={s.deal} style={{ marginBottom: 8 }} />}
        <PriceRow price={rupiah(s.priceMonthly)} per={t('perMonth')}
          sub={s.priceHourly != null ? `${td('billingHourly')}: ${rupiah(s.priceHourly)}${t('perHour')}` : null}
          href={href} cta={s.inStock ? td('orderBtn') : td('soldOut')} disabled={!s.inStock} deal={s.deal} />
      </div>
    </div>
  );
}

/**
 * Reseller bare-metal box. There is no per-box page: the card opens the Bare Metal catalogue filtered
 * down to this exact configuration (CPU, country, RAM, disk), where the buyer orders it.
 */
export function BareMetalFeedCard({ item: it }) {
  const t = useTranslations('marketplace');
  const tb = useTranslations('bareMetal');
  const hourly = it.billing === 'hourly';
  const params = new URLSearchParams();
  if (it.cpu) params.set('q', it.cpu);
  if (it.country) params.set('country', it.country);
  if (it.ramGb) { params.set('minRam', String(it.ramGb)); params.set('maxRam', String(it.ramGb)); }
  if (it.diskGb) { params.set('minDisk', String(it.diskGb)); params.set('maxDisk', String(it.diskGb)); }
  const href = `/marketplace/bare-metal?${params.toString()}`;
  const threads = it.cpuThreads && it.cpuThreads !== it.cpuCores ? `/${it.cpuThreads}T` : '';
  return (
    <div className={g.card}>
      <Banner kind="baremetal"
        top={<Place country={it.country} />}
        badge={<span className={g.bBadge}><Server size={11} strokeWidth={2.5} /> {tb('typeBadge')}</span>}
        bottom={<span className={g.bPill}><Clock size={12} /> {hourly ? t('cloudHourly') : t('cloudekaMonthly')}</span>} />
      <div className={g.body}>
        <Seller avatar={<Server size={15} strokeWidth={2} />} tint={{ background: 'var(--bg-tertiary)', color: 'var(--tw-slate-700)' }} name={t('bareMetalProvider')} />
        <h3 className={g.title}><Link href={href}>{it.cpu || it.name}</Link></h3>
        <div className={g.specsBox}>
          <span className={g.specItem}><Cpu size={14} /> <span>{it.cpuCores ? `${it.cpuCores}C${threads}` : '—'}</span></span>
          <span className={g.specItem}><MemoryStick size={14} /> <span>{it.ramGb ? `${it.ramGb} GB` : '—'}</span></span>
          <span className={g.specItem}><HardDrive size={14} /> <span className={g.wrapPhone}>{it.diskText || (it.diskGb ? `${it.diskGb} GB` : '—')}</span></span>
          <span className={g.specItem}>{it.networkSpeed ? <><Network size={14} /> <span>{it.networkSpeed}</span></> : <><MapPin size={14} /> <span>{it.city || it.country || '—'}</span></>}</span>
        </div>
        <PriceRow
          price={rupiah(hourly ? it.hourlyIdr : it.monthlyIdr)}
          per={hourly ? t('perHour') : t('perMonth')}
          sub={hourly
            ? (it.monthlyIdrCap != null ? tb('maxPerMonth', { price: rupiah(it.monthlyIdrCap) }) : null)
            : (it.setupIdr > 0 ? tb('setupFee', { price: rupiah(it.setupIdr) }) : null)}
          href={href} cta={t('viewServer')} />
      </div>
    </div>
  );
}
