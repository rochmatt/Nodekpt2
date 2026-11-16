'use client';

/**
 * Dedicated (seller-owned) servers as a price ladder: every listing ordered from the
 * cheapest up along one rail of hexagon nodes (the logo's motif, the same language as
 * the homepage "how to order" line), each step showing what it costs over the one
 * before and a RAM bar relative to the biggest box, so the reader sees what more money
 * buys. Billing (monthly / hourly), location and the automated-panel filter re-rank the
 * ladder, and rungs glide to their new place instead of jumping. Phones: two compact
 * cards per row, numbered in ladder order.
 *
 * Truth: CPU, storage and network are the seller's own text, shown as written; RAM is
 * the only number compared. Root access is always delivered by the seller after
 * payment — "automated panel" only means panel requests run through the server's
 * management device (bareMetal getDriver, baremetal.fullAutoEnabled).
 */
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, ChevronDown, Cpu, Globe, Store } from 'lucide-react';
import CategoryTabs from '../../components/CategoryTabs';
import { DealBadge, useDealNow } from '../../components/promo/PromoBits';
import { dealPriceAfter } from '../../lib/promo';
import { countryCodeFromLocation } from '../../lib/countryFlag';
import s from './dedicated.module.css';

const rpFull = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
// Compact scale: 900000 → "900rb", 1300000 → "1,3jt", 1980000 → "1,98jt" (two decimals so a
// discounted price is never rounded up to look like more than it is).
function rpShort(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `${String(Math.round(v / 10_000) / 100).replace('.', ',')}jt`;
  if (v >= 1000) return `${Math.round(v / 1000)}rb`;
  return String(Math.round(v));
}
// The price a buyer pays now: a live seller promotion lowers the MONTHLY price (the same
// cardPromos summary the feed cards use); hourly rentals never carry a promotion.
const dealAfter = (sv, billing, now) => (billing === 'hourly' ? null : dealPriceAfter(sv.deal, now));
const priceOf = (sv, billing, now) => dealAfter(sv, billing, now) ?? (Number(billing === 'hourly' ? sv.priceHourly : sv.priceMonthly) || 0);
const isAuto = (sv) => sv.spec?.mgmtMode === 'FULL_AUTO';
const norm = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function Flag({ location }) {
  const cc = countryCodeFromLocation(location);
  if (!cc) return <Globe size={14} strokeWidth={1.8} aria-hidden="true" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={s.flag} src={`https://flagcdn.com/w40/${cc}.png`} srcSet={`https://flagcdn.com/w80/${cc}.png 2x`}
      alt="" width={18} height={13} loading="lazy" />
  );
}

/**
 * FLIP: after each render, rungs that changed place animate from their old position;
 * new ones fade in. Keyed by `order` (the visible ids in order) so it only runs when
 * the ladder actually changes. Reduced motion = no animation.
 */
function useFlip(order) {
  const nodes = useRef(new Map());
  const prev = useRef(new Map());
  useLayoutEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = new Map();
    // document coordinates, so scrolling between two filter clicks is not read as movement
    for (const [k, el] of nodes.current) {
      const r = el.getBoundingClientRect();
      next.set(k, { left: r.left + window.scrollX, top: r.top + window.scrollY });
    }
    if (!reduce && prev.current.size) {
      for (const [k, r] of next) {
        const el = nodes.current.get(k);
        const p = prev.current.get(k);
        if (p) {
          const dx = p.left - r.left;
          const dy = p.top - r.top;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
            el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
              { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
          }
        } else {
          el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
            { duration: 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        }
      }
    }
    prev.current = next;
  }, [order]);
  return (key) => (el) => {
    if (el) nodes.current.set(key, el);
    else nodes.current.delete(key);
  };
}

export default function DedicatedLadder({ servers = null }) {
  const t = useTranslations('marketplaceDedicated');
  const [billing, setBilling] = useState('monthly');
  const [loc, setLoc] = useState('all');
  const [autoOnly, setAutoOnly] = useState(false);

  const all = useMemo(() => servers || [], [servers]);
  // Clock only while a card has a deal, so an ended promotion drops back to the normal price.
  const now = useDealNow(all.some((x) => x.deal));
  const hasHourly = all.some((x) => x.priceHourly != null);
  const autoCount = all.filter(isAuto).length;
  const showAutoFilter = autoCount > 0 && autoCount < all.length;

  const locations = useMemo(() => {
    const m = new Map();
    for (const x of all) if (x.location) m.set(x.location, (m.get(x.location) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [all]);
  const facts = useMemo(() => ({
    servers: all.length,
    sellers: new Set(all.map((x) => x.seller?.storeName).filter(Boolean)).size,
    locations: locations.length,
  }), [all, locations]);

  const scoped = all.filter((x) => (loc === 'all' || x.location === loc) && (!autoOnly || isAuto(x)));
  const list = scoped
    .filter((x) => billing !== 'hourly' || x.priceHourly != null)
    .sort((a, b) => priceOf(a, billing, now) - priceOf(b, billing, now) || (b.spec?.ramGb || 0) - (a.spec?.ramGb || 0));
  const monthlyOnly = billing === 'hourly' ? scoped.length - list.length : 0;
  const maxRam = Math.max(1, ...list.map((x) => Number(x.spec?.ramGb) || 0));
  const flipRef = useFlip(list.map((x) => x.packageId).join('|'));
  const unit = t(billing === 'hourly' ? 'perHour' : 'perMonth');
  const fmtStep = (n) => (billing === 'hourly' ? rpFull(n) : `Rp ${rpShort(n)}`);

  const reset = () => { setLoc('all'); setAutoOnly(false); setBilling('monthly'); };

  return (
    <div className={s.page}>
      <CategoryTabs active="dedicated" style={{ marginBottom: 22 }} />

      <header className={s.intro}>
        <div className={s.introCopy}>
          <h1 className={s.title}>{t('title')}</h1>
          <p className={s.sub}>{t('subtitle')}</p>
          {all.length > 0 && <p className={s.facts}>{t('facts', facts)}</p>}
        </div>
        <span className={s.introArt} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/icons/cat-ded-v2.webp" width={112} height={112} alt="" />
        </span>
      </header>

      {servers === null ? (
        <p className={s.notice} role="alert">{t('loadError')}</p>
      ) : all.length === 0 ? (
        <section className={s.empty}>
          <ol className={s.emptyRail} aria-hidden="true"><li /><li /><li /></ol>
          <div>
            <h2 className={s.h2}>{t('empty')}</h2>
            <p className={s.emptyText}>{t('emptyDesc')}</p>
            <p className={s.emptyLinks}>
              <Link href="/marketplace/bare-metal" className={s.cta}>{t('browseBare')} <ArrowRight size={15} aria-hidden="true" /></Link>
              <Link href="/marketplace?cat=vps" className={s.ghost}>{t('browseVps')}</Link>
            </p>
          </div>
        </section>
      ) : (
        <section className={s.board} aria-labelledby="ded-ladder-title">
          <div className={s.controls}>
            {hasHourly && (
              <div className={s.seg} role="group" aria-label={t('billingLabel')}>
                {['monthly', 'hourly'].map((k) => (
                  <button key={k} type="button" aria-pressed={billing === k} onClick={() => setBilling(k)}>
                    {t(k === 'monthly' ? 'billingMonthly' : 'billingHourly')}
                  </button>
                ))}
              </div>
            )}
            <div className={s.chips} role="group" aria-label={t('locationLabel')}>
              <button type="button" className={s.chip} aria-pressed={loc === 'all'} onClick={() => setLoc('all')}>
                {t('allLocations')} <b>{all.length}</b>
              </button>
              {locations.length > 1 && locations.map(([name, n]) => (
                <button key={name} type="button" className={s.chip} aria-pressed={loc === name} onClick={() => setLoc(name)}>
                  <Flag location={name} /> {name} <b>{n}</b>
                </button>
              ))}
              {showAutoFilter && (
                <button type="button" className={`${s.chip} ${s.chipAuto}`} aria-pressed={autoOnly} onClick={() => setAutoOnly((v) => !v)}>
                  <i className={s.autoDot} aria-hidden="true" /> {t('fullAuto')} <b>{autoCount}</b>
                </button>
              )}
            </div>
          </div>

          <div className={s.ladderHead}>
            <h2 id="ded-ladder-title" className={s.h2}>{t('ladderTitle')}</h2>
            {list.length > 0 && (
              <p className={s.range}>
                {fmtStep(priceOf(list[0], billing, now))}
                {list.length > 1 && <> → {fmtStep(priceOf(list[list.length - 1], billing, now))}</>}
                <span> / {unit}</span>
              </p>
            )}
          </div>
          {monthlyOnly > 0 && <p className={s.note}>{t('hourlyNote', { n: monthlyOnly })}</p>}

          {list.length === 0 ? (
            <p className={s.noMatch}>{t('noMatch')} <button type="button" onClick={reset}>{t('showAll')}</button></p>
          ) : (
            <ol className={s.ladder} aria-label={t('ladderAria', { n: list.length })}>
              {list.map((sv, i) => {
                const price = priceOf(sv, billing, now);
                const deal = dealAfter(sv, billing, now) != null;
                const step = i > 0 ? price - priceOf(list[i - 1], billing, now) : 0;
                const ram = Number(sv.spec?.ramGb) || 0;
                const cpu = sv.spec?.cpu;
                const showCpu = cpu && !norm(sv.name).includes(norm(cpu)) && !norm(cpu).includes(norm(sv.name));
                const href = `/marketplace/${sv.slug}`;
                return (
                  <li key={sv.packageId} ref={flipRef(sv.packageId)} className={s.rung}
                    style={{ '--f': list.length > 1 ? i / (list.length - 1) : 0 }}>
                    <div className={s.rail}>
                      <span className={s.node} aria-hidden="true">{i + 1}</span>
                      {/* phones show the price here (the card hides its own); wider screens show the step */}
                      <span className={`${s.railPrice} ${deal ? s.dealVal : ''}`}>{fmtStep(price)}<small> / {unit}</small></span>
                      {i === 0 ? <span className={s.step}>{t('stepFirst')}</span>
                        : step > 0 ? <span className={s.step} aria-label={t('deltaAria', { amount: fmtStep(step) })}>+{fmtStep(step)}</span>
                          : <span className={s.step}>{t('stepSame')}</span>}
                    </div>
                    <article className={s.card} aria-labelledby={`ded-${sv.packageId}`}>
                      <div className={s.main}>
                        <div className={s.meta}>
                          {sv.location && <span className={s.loc}><Flag location={sv.location} />{sv.location}</span>}
                          <span className={`${s.mode} ${isAuto(sv) ? s.modeAuto : ''}`}>{t(isAuto(sv) ? 'fullAuto' : 'semiManual')}</span>
                          {sv.isPool && <span className={s.pool}>{t('poolAvailable', { free: sv.poolFree ?? 0, total: sv.poolSize ?? 0 })}</span>}
                          {/* price deal + bonus time apply to monthly rentals only */}
                          {billing === 'monthly' && sv.deal && <DealBadge deal={sv.deal} />}
                        </div>
                        <h3 className={s.name} id={`ded-${sv.packageId}`}><Link href={href}>{sv.name}</Link></h3>
                        {showCpu && <p className={s.cpu}><Cpu size={14} aria-hidden="true" />{cpu}</p>}
                        {sv.seller?.storeName && (sv.seller.slug ? (
                          <Link href={`/marketplace/store/${sv.seller.slug}`} className={s.store}><Store size={13} aria-hidden="true" />{sv.seller.storeName}</Link>
                        ) : <span className={s.store}><Store size={13} aria-hidden="true" />{sv.seller.storeName}</span>)}
                      </div>
                      <dl className={s.specs}>
                        {ram > 0 && (
                          <div className={s.spec}>
                            <dt>{t('ram')}</dt>
                            <dd>{ram} GB<i className={s.bar} style={{ '--w': `${Math.max(6, Math.round((ram / maxRam) * 100))}%` }} aria-hidden="true" /></dd>
                          </div>
                        )}
                        {sv.spec?.disks && <div className={s.spec}><dt>{t('storage')}</dt><dd>{sv.spec.disks}</dd></div>}
                        {sv.spec?.bandwidth && <div className={s.spec}><dt>{t('network')}</dt><dd>{sv.spec.bandwidth}</dd></div>}
                      </dl>
                      <div className={s.buy}>
                        {deal && (
                          <p className={s.was}>
                            <span className="sr-only">{t('wasPrice')} </span><s>{rpFull(sv.priceMonthly)}</s>
                          </p>
                        )}
                        <p className={s.price}><span className={`${s.priceVal} ${deal ? s.dealVal : ''}`}>{rpFull(price)}</span><span className={s.unit}> / {unit}</span></p>
                        {billing === 'monthly' && sv.priceHourly != null && (
                          <p className={s.alt}>{t('orHourly', { price: rpFull(sv.priceHourly) })}</p>
                        )}
                        <Link href={href} className={s.cta} aria-label={`${t('viewOrder')}: ${sv.name}`}>
                          {t('viewOrder')} <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}

      <section className={s.how} aria-labelledby="ded-how-title">
        <h2 id="ded-how-title" className={s.h2}>{t('howTitle')}</h2>
        <ol className={s.howList}>
          {['how1', 'how2', 'how3'].map((k, i) => (
            <li key={k} style={{ '--f': i / 2 }}><span className={s.howNode} aria-hidden="true">{i + 1}</span>{t(k)}</li>
          ))}
        </ol>
        <div className={s.modes}>
          <h3 className={s.h3}>{t('modesTitle')}</h3>
          <dl className={s.modeList}>
            <div><dt><span className={`${s.mode} ${s.modeAuto}`}>{t('fullAuto')}</span></dt><dd>{t('fullAutoDesc')}</dd></div>
            <div><dt><span className={s.mode}>{t('semiManual')}</span></dt><dd>{t('semiManualDesc')}</dd></div>
          </dl>
        </div>
      </section>

      <section className={s.faq} aria-labelledby="ded-faq-title">
        <h2 id="ded-faq-title" className={s.h2}>{t('faqTitle')}</h2>
        {[1, 2, 3, 4].map((n) => (
          <details key={n} className={s.faqItem}>
            <summary>{t(`faq${n}q`)}<ChevronDown size={18} aria-hidden="true" /></summary>
            <p>{t(`faq${n}a`)}</p>
          </details>
        ))}
      </section>

      <section className={s.seller}>
        <div>
          <h2 className={s.sellerTitle}>{t('sellerTitle')}</h2>
          <p className={s.sellerBody}>{t('sellerBody')}</p>
        </div>
        <p className={s.sellerCtas}>
          <Link href="/auth/register?role=seller" className={s.ctaLight}>{t('sellerCta')} <ArrowRight size={15} aria-hidden="true" /></Link>
          <Link href="/docs/seller" className={s.ghostLight}>{t('sellerGuide')}</Link>
        </p>
      </section>
    </div>
  );
}
