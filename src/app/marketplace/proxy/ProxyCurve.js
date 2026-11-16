'use client';

/**
 * /marketplace/proxy — residential IP packs from both proxy lines on one price-per-IP
 * curve: x = IPs per pack (log scale), y = Rupiah per IP, one line per provider. Every
 * point and every row in the lists below selects a pack; the panel beside the chart shows
 * it with its real delivery mechanic and the buy action. The curve makes the bulk pricing
 * visible (9proxy gets cheaper per IP as packs grow; 711Proxy is flat), straight from the
 * catalogue prices — nothing estimated.
 *
 * Lines: 9proxy = share code redeemed in the 9proxy app (bought right here, one-time);
 * 711Proxy = CDKey redeemed at 711proxy.com (bought on its detail page; real key stock).
 * Both IP lines have no expiry; 711 IPs follow the 6-hour-per-IP rule. GB packs (none
 * listed today) have no IP count, so they stay off the curve and only appear in the list.
 */
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, Check, ChevronDown, Info, Loader2, ShoppingBag } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../components/AuthProvider';
import { useToast } from '../../components/Toast';
import CategoryTabs from '../../components/CategoryTabs';
import s from './proxy.module.css';
import { trackInitiateCheckout } from '../../lib/adEvents';
import { usePromoErrorText, Countdown } from '../../components/promo/PromoBits';
import { useDesignEditor } from '../../components/design/DesignEditorContext';
import { useSiteDesign } from '../../components/design/SiteDesignContext';

const rp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const fmtN = (n) => Number(n || 0).toLocaleString('id-ID');

/** A card deal (seller price promotion) that is still running, or null. */
function liveDeal(p) {
  const d = p?.deal;
  if (!d || d.fromPriceAfter == null || !(Number(d.fromPrice) > Number(d.fromPriceAfter))) return null;
  if (d.endsAt && Date.parse(d.endsAt) <= Date.now()) return null;
  if (d.quotaLeft != null && d.quotaLeft <= 0) return null;
  return d;
}

/** Both feeds → one pack shape. `n` = IPs per pack (null for GB packs). A live seller promotion
 *  sets the shown price (listPrice keeps the normal one for the strike-through). */
function normalize(nine, seven) {
  const packs = [];
  for (const p of nine || []) {
    const n = Number(p.proxyConfig?.numberOfIps) || null;
    const deal = liveDeal(p);
    packs.push({
      key: `nine:${p.id}`, line: 'nine', id: p.id, name: p.name, n, unit: 'IP',
      price: deal ? Number(deal.fromPriceAfter) : (Number(p.priceMonthly) || 0), listPrice: Number(p.priceMonthly) || 0, deal,
      promo: p.promo || null, inStock: true, stock: null,
      href: `/marketplace/proxy/${p.slug || p.id}`,
    });
  }
  for (const p of seven || []) {
    const isIp = p.unit === 'IP';
    const deal = liveDeal(p);
    packs.push({
      key: `seven:${p.id}`, line: 'seven', id: p.id, name: p.name, n: isIp ? Number(p.qty) || null : null, unit: p.unit,
      qty: Number(p.qty) || 0, price: deal ? Number(deal.fromPriceAfter) : (Number(p.priceMonthly) || 0), listPrice: Number(p.priceMonthly) || 0, deal,
      promo: p.promo || null,
      inStock: !!p.inStock, stock: Number.isFinite(p.maxOrderable) ? p.maxOrderable : null,
      href: `/marketplace/proxy711/${p.slug || p.id}`,
    });
  }
  for (const p of packs) p.per = p.n ? p.price / p.n : null;
  return packs.filter((p) => p.price > 0);
}

// Nice round ticks inside [lo, hi] for the Rp/IP axis.
function yTicks(lo, hi) {
  const span = hi - lo;
  const step = span > 600 ? 200 : span > 250 ? 100 : 50;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
  return out;
}
const X_TICKS = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];

export default function ProxyCurve({ nine = null, seven = null, variant = 'curve' }) {
  const t = useTranslations('marketplaceProxy');
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();
  const [buying, setBuying] = useState(null);
  const pickRef = useRef(null);
  const promoErr = usePromoErrorText();
  const tp = useTranslations('promo');
  const design = useSiteDesign();
  const editor = useDesignEditor();
  const polished = variant === 'polished';
  const previewOnly = polished && !!editor;

  function previewAction(event) {
    if (!previewOnly) return;
    event?.preventDefault();
    addToast(t('polishPreviewOnly'), 'info');
  }

  const packs = useMemo(() => normalize(nine, seven), [nine, seven]);
  const lines = useMemo(() => [
    { key: 'nine', name: '9proxy', kind: t('kindShare'), packs: packs.filter((p) => p.line === 'nine').sort((a, b) => (a.n || 0) - (b.n || 0)) },
    { key: 'seven', name: '711Proxy', kind: t('kindCdkey'), packs: packs.filter((p) => p.line === 'seven').sort((a, b) => (a.unit === b.unit ? (a.qty || a.n || 0) - (b.qty || b.n || 0) : a.unit === 'IP' ? -1 : 1)) },
  ].filter((l) => l.packs.length), [packs, t]);
  const lineName = (key) => (key === 'nine' ? '9proxy' : '711Proxy');

  // Smallest pack per line = the reference for "cheaper per IP".
  const smallestPer = useMemo(() => {
    const m = {};
    for (const l of lines) {
      const ip = l.packs.filter((p) => p.per);
      if (ip.length) m[l.key] = ip[0].per;
    }
    return m;
  }, [lines]);

  const [selKey, setSelKey] = useState(() => {
    const first = packs.filter((p) => p.n).sort((a, b) => a.price - b.price)[0] || packs[0];
    return first ? first.key : null;
  });
  const sel = packs.find((p) => p.key === selKey) || null;

  // ── chart geometry (shared by the SVG and the HTML overlay, in %) ──
  const chart = useMemo(() => {
    const pts = packs.filter((p) => p.n && p.per);
    if (pts.length < 2) return null;
    const ns = pts.map((p) => Math.log10(p.n));
    const lo = Math.min(...ns);
    const hi = Math.max(...ns);
    const xr = Math.max(hi - lo, 0.5);
    const x0 = lo - xr * 0.06;
    const x1 = hi + xr * 0.04;
    const pers = pts.map((p) => p.per);
    const yr = Math.max(Math.max(...pers) - Math.min(...pers), 100);
    const y0 = Math.min(...pers) - yr * 0.18;
    const y1 = Math.max(...pers) + yr * 0.18;
    const fx = (n) => (Math.log10(n) - x0) / (x1 - x0);
    const fy = (v) => (v - y0) / (y1 - y0);
    const series = lines.map((l) => ({
      key: l.key,
      points: l.packs.filter((p) => p.n && p.per).map((p) => ({ p, x: fx(p.n), y: fy(p.per) })),
    })).filter((sr) => sr.points.length);
    return {
      series,
      xTicks: X_TICKS.filter((n) => fx(n) >= 0 && fx(n) <= 1).map((n) => ({ n, x: fx(n) })),
      yTicks: yTicks(y0, y1).map((v) => ({ v, y: fy(v) })),
    };
  }, [packs, lines]);

  function select(key, fromList = false) {
    setSelKey(key);
    if (fromList && pickRef.current) {
      const r = pickRef.current.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        pickRef.current.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      }
    }
  }

  // 9proxy is a direct one-time buy; 711Proxy is bought on its detail page.
  async function buyNine(p) {
    if (previewOnly) { previewAction(); return; }
    if (!user) { router.push(`/auth/login?next=${encodeURIComponent('/marketplace/proxy')}`); return; }
    trackInitiateCheckout({ ids: [p.id], value: p.price });
    setBuying(p.id);
    try {
      // expectedAmount: the price shown; the server refuses a different one (409 PRICE_CHANGED).
      const r = await api.post('/api/buyer/orders', { packageId: p.id, billingCycle: 'MONTHLY', expectedAmount: p.price });
      addToast(r.message || t('orderCreated'), 'success');
      router.push(`/buyer/orders/${r.order.orderNumber || r.order.id}`);
    } catch (e) {
      const priceErr = ['PRICE_CHANGED', 'PROMO_SOLD_OUT', 'PROMO_ENDED_DURING_CHECKOUT', 'PROMO_BUYER_LIMIT'].includes(e.code);
      addToast(priceErr ? promoErr(e.code, e.message, { amount: rp(e.data?.amount || 0) }) : (e.message || t('orderFailed')), 'error');
      if (priceErr) router.refresh();
    } finally {
      setBuying(null);
    }
  }

  const failed = nine === null || seven === null;
  const from = packs.length ? Math.min(...packs.map((p) => p.price)) : 0;
  const cheaper = sel?.per && smallestPer[sel.line] ? Math.round((1 - sel.per / smallestPer[sel.line]) * 100) : 0;

  return (
    <div className={`${s.page} ${polished ? s.polished : ''}`} data-proxy-layout={polished ? 'curve_polished' : undefined} data-proxy-theme={polished ? design.theme : undefined}>
      <CategoryTabs active="proxy" style={{ marginBottom: 22 }} />

      <header className={s.intro}>
        <div className={s.introCopy}>
          <h1 className={s.title}>{t('title')}</h1>
          <p className={s.sub}>{t('subtitle')}</p>
          {packs.length > 0 && <p className={s.facts}>{t('facts', { packs: packs.length, lines: lines.length, from: rp(from) })}</p>}
        </div>
        <span className={s.introArt} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/icons/cat-proxy-v2.webp" width={112} height={112} alt="" />
        </span>
      </header>

      {failed && <p className={s.notice} role="alert">{t('loadError')}</p>}

      {packs.length === 0 ? (
        !failed && (
          <section className={s.empty}>
            <h2 className={s.h2}>{t('empty')}</h2>
            <p className={s.emptyText}>{t('emptyDesc')}</p>
          </section>
        )
      ) : (
        <>
          <section className={s.curveSec} aria-labelledby="px-curve-title">
            <div className={s.curveHead}>
              <div>
                <h2 id="px-curve-title" className={s.h2}>{t('curveTitle')}</h2>
                <p className={s.hint}>{t('curveHint')}</p>
              </div>
              <ul className={s.legend}>
                {lines.map((l) => (
                  <li key={l.key} className={s[`line_${l.key}`]}><i aria-hidden="true" />{l.name} <span>{l.kind}</span></li>
                ))}
              </ul>
            </div>

            <div className={s.curveGrid}>
              {chart && (
                <figure className={s.chart} aria-label={t('chartAria')}>
                  <div className={s.yAxis} aria-hidden="true">
                    {chart.yTicks.map(({ v, y }) => (
                      <span key={v} style={{ top: `${(1 - y) * 100}%` }}>{fmtN(v)}</span>
                    ))}
                  </div>
                  <div className={s.plot}>
                    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" className={s.svg}>
                      {chart.yTicks.map(({ v, y }) => (
                        <line key={v} x1="0" x2="1000" y1={(1 - y) * 1000} y2={(1 - y) * 1000} className={s.gridLine} vectorEffect="non-scaling-stroke" />
                      ))}
                      {chart.series.map((sr) => (
                        <polyline key={sr.key} className={`${s.path} ${s[`line_${sr.key}`]}`} vectorEffect="non-scaling-stroke"
                          points={sr.points.map(({ x, y }) => `${x * 1000},${(1 - y) * 1000}`).join(' ')} />
                      ))}
                    </svg>
                    {chart.series.flatMap((sr) => sr.points.map(({ p, x, y }) => (
                      <button key={p.key} type="button" className={`${s.point} ${s[`line_${p.line}`]}`}
                        style={{ left: `${x * 100}%`, top: `${(1 - y) * 100}%` }}
                        aria-pressed={selKey === p.key} onClick={() => select(p.key)}
                        aria-label={t('pointAria', { line: lineName(p.line), n: fmtN(p.n), price: rp(p.price), per: rp(p.per) })} />
                    )))}
                  </div>
                  <div className={s.xAxis} aria-hidden="true">
                    {chart.xTicks.map(({ n, x }) => (
                      <span key={n} className={[5, 50, 500, 10000].includes(n) ? s.tickMajor : s.tickMinor} style={{ left: `${x * 100}%` }}>{fmtN(n)}</span>
                    ))}
                  </div>
                  <figcaption className={s.axisCaption} aria-hidden="true"><span>{t('axisPerIp')}</span><span>{t('axisIps')} →</span></figcaption>
                </figure>
              )}

              {sel && (
                <aside ref={pickRef} className={`${s.pick} ${s[`line_${sel.line}`]}`} aria-live="polite" data-selected-package={polished ? sel.key : undefined}>
                  <p className={s.pickTop}>
                    <span className={s.lineChip}><i aria-hidden="true" />{lineName(sel.line)} · {sel.line === 'nine' ? t('kindShare') : t('kindCdkey')}</span>
                    {sel.promo?.percent > 0 && <span className={s.promo}>-{sel.promo.percent}%</span>}
                    {sel.deal && <span className={s.promo}>{sel.deal.kind === 'FLASH_SALE' ? `${tp('flashSale')} ` : ''}{sel.deal.label}</span>}
                  </p>
                  <p className={s.pickSize}><b>{fmtN(sel.n || sel.qty)}</b> {sel.unit === 'IP' ? t('ipResidential') : sel.unit}</p>
                  <p className={s.pickPrice}>
                    {sel.deal && <s style={{ fontSize: '0.6em', fontWeight: 500, marginRight: 6, opacity: 0.7 }}>{rp(sel.listPrice)}</s>}
                    {rp(sel.price)} <span>{t('oneTime')}</span>
                  </p>
                  {sel.deal?.endsAt && <p style={{ fontSize: 12, margin: '2px 0 0' }}><Countdown endsAt={sel.deal.endsAt} /></p>}
                  <dl className={s.pickFacts}>
                    {sel.per && <div><dt>{t('perIp')}</dt><dd>{rp(sel.per)}</dd></div>}
                    <div><dt>{t('delivery')}</dt><dd>{sel.line === 'nine' ? t('deliveryShare') : t('deliveryCdkey')}</dd></div>
                    {sel.unit === 'IP' && <div><dt>{t('validity')}</dt><dd>{t('validityUnlimited')}</dd></div>}
                    {sel.stock != null && <div><dt>{t('stock')}</dt><dd>{t('stockPacks', { n: sel.stock })}</dd></div>}
                  </dl>
                  {cheaper >= 5 && <p className={s.save}>{t('cheaperThanSmallest', { pct: cheaper })}</p>}
                  {sel.line === 'seven' && sel.unit === 'IP' && <p className={s.rule}><Info size={15} aria-hidden="true" />{t('rule6h')}</p>}
                  <div className={s.pickCtas}>
                    {/* 711Proxy opens package details; keep that route visible when direct ordering is hidden. */}
                    {(!polished || design.showOrderButton !== false || sel.line === 'seven') && (sel.line === 'nine' ? (
                      <button type="button" className={s.cta} onClick={() => buyNine(sel)} disabled={buying === sel.id}>
                        {buying === sel.id ? <><Loader2 size={16} className={s.spin} aria-hidden="true" /> {t('buying')}</> : <>{t('buyNow')} <ArrowRight size={16} aria-hidden="true" /></>}
                      </button>
                    ) : sel.inStock ? (
                      previewOnly ? <button type="button" onClick={previewAction} className={s.cta}>{t('buyNow')} <ArrowRight size={16} aria-hidden="true" /></button>
                        : <Link href={sel.href} className={s.cta}>{t('buyNow')} <ArrowRight size={16} aria-hidden="true" /></Link>
                    ) : (
                      <span className={`${s.cta} ${s.ctaOff}`} aria-disabled="true">{t('soldOut')}</span>
                    ))}
                    {sel.line === 'nine' && (previewOnly ? <button type="button" onClick={previewAction} className={s.ghost}>{polished && <ShoppingBag size={20} aria-hidden="true" />}{t('details')}</button>
                      : <Link href={sel.href} className={s.ghost}>{polished && <ShoppingBag size={20} aria-hidden="true" />}{t('details')}</Link>)}
                  </div>
                </aside>
              )}
            </div>
          </section>

          <section className={s.lists}>
            {lines.map((l) => (
              <div key={l.key} className={`${s.list} ${s[`line_${l.key}`]}`}>
                <h3 className={s.listTitle}><i aria-hidden="true" />{l.name} <span>{l.kind}</span></h3>
                <ul aria-label={t('listAria', { line: l.name })}>
                  {l.packs.map((p) => (
                    <li key={p.key} className={s.row} data-proxy-package={polished ? p.key : undefined} data-proxy-price={polished ? p.price : undefined} data-on={selKey === p.key || undefined}>
                      <button type="button" className={s.rowPick} aria-pressed={selKey === p.key} onClick={() => select(p.key, true)}>
                        <span className={s.rowSize}>{polished && <Check size={13} className={s.rowCheck} aria-hidden="true" />}{fmtN(p.n || p.qty)} {p.unit}</span>
                        <span className={s.rowPrice}>{rp(p.price)}</span>
                        <span className={s.rowPer}>{p.per ? `${rp(p.per)}/IP` : ''}</span>
                        {p.line === 'seven' && !p.inStock && <span className={s.rowOut}>{t('soldOut')}</span>}
                      </button>
                      {previewOnly ? <button type="button" onClick={previewAction} className={s.rowLink} aria-label={`${t('details')}: ${p.name}`}><ArrowRight size={16} aria-hidden="true" /></button>
                        : <Link href={p.href} className={s.rowLink} aria-label={`${t('details')}: ${p.name}`}><ArrowRight size={16} aria-hidden="true" /></Link>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}

      <section className={s.how} aria-labelledby="px-how-title">
        <h2 id="px-how-title" className={s.h2}>{t('howTitle')}</h2>
        <div className={s.howGrid}>
          {[['nine', 'how9Title', ['how9a', 'how9b', 'how9c']], ['seven', 'how7Title', ['how7a', 'how7b', 'how7c']]].map(([key, title, steps]) => (
            <div key={key} className={`${s.howCard} ${s[`line_${key}`]}`}>
              <h3 className={s.h3}><i aria-hidden="true" />{t(title)}</h3>
              <ol>
                {steps.map((k, i) => <li key={k}><span aria-hidden="true">{i + 1}</span>{t(k)}</li>)}
              </ol>
              {key === 'seven' && <p className={s.rule}><Info size={15} aria-hidden="true" />{t('rule6h')}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className={s.faq} aria-labelledby="px-faq-title">
        <h2 id="px-faq-title" className={s.h2}>{t('faqTitle')}</h2>
        {[1, 2, 3, 4].map((n) => (
          <details key={n} className={s.faqItem}>
            <summary>{t(`faq${n}q`)}<ChevronDown size={18} aria-hidden="true" /></summary>
            <p>{t(`faq${n}a`)}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
