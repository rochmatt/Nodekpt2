'use client';

import { Clock, Flame, Ticket, TrendingDown, Gift } from 'lucide-react';
import { useLocale } from 'next-intl';
import Link from 'next/link';
import { catalogDiscount, DISCOUNT_STYLES } from '../../lib/repositoryUpdate';
import { countdownText } from '../../lib/promo';
import { useDealEndNow, useNow } from '../promo/PromoBits';
import './repository/update/repository-update.css';
import s from './repository-update.module.css';

/** Only this text ticks every second; the notice around it re-renders when the deal ends. */
function FlashCountdown({ endsAt, en, until }) {
  const now = useNow();
  return now ? countdownText(Date.parse(endsAt) - now, en ? 'd' : 'h') : until;
}

/** A visual notice. Checkout and coupon eligibility remain authoritative on the detail page. */
export default function RepositoryPromo({ product, style, dark = false, compact = false }) {
  const now = useDealEndNow(product?.deal);
  const locale = useLocale();
  const promo = catalogDiscount(product, now);
  if (!promo || !DISCOUNT_STYLES.includes(style)) return null;
  const en = locale === 'en';
  const save = `${en ? 'Save' : 'Hemat'} Rp ${Math.round(promo.saving).toLocaleString('id-ID')}`;
  const until = promo.endsAt ? new Intl.DateTimeFormat(en ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }).format(new Date(promo.endsAt)) : null;
  const detail = en ? 'View offer' : 'Lihat promo';
  const ticket = style === 'coupon_box_inline' || style === 'voucher_claim';
  return <div className={`nodekpt-repository-update ${s.promo} ${compact ? s.compact : ''}`} data-update-theme={dark ? 'dark' : 'light'} data-discount-style={style} data-discount-saving={promo.saving}>
    <div className={`${s.promoBody} ${s[style] || ''}`}>
      {style === 'dual_pill_expiry' ? <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold"><span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">{save} ({promo.percent}%)</span>{until && <span className="px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300">{en ? 'Until' : 'Berakhir'} {until}</span>}</div>
        : ticket ? <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-xs font-bold"><Ticket size={15} />{save} ({promo.percent}%)</span><Link href={product.href} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold" onClick={e => e.stopPropagation()}>{detail}</Link></div>
        : style === 'flash_countdown' ? <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold"><span className="flex items-center gap-1 text-rose-600 dark:text-rose-300"><Flame size={15} />{save}</span>{promo.endsAt && <span className="flex items-center gap-1 font-mono"><Clock size={13} /><FlashCountdown endsAt={promo.endsAt} en={en} until={until} /></span>}</div>
        : style === 'neon_purple_glow' ? <div className="flex flex-wrap items-baseline gap-2"><strong className="text-lg font-black text-purple-300">Rp {promo.current.toLocaleString('id-ID')}</strong><s className="text-xs text-slate-400">Rp {promo.strike.toLocaleString('id-ID')}</s><span className="text-xs text-purple-300">{promo.percent}% OFF</span></div>
        : <div className={`flex flex-wrap items-center gap-2 text-xs font-bold ${style === 'marquee_ticker' ? s.ticker : ''}`}>{style === 'marquee_ticker' ? <Gift size={14} /> : <TrendingDown size={14} />}<span>{save} ({promo.percent}% OFF)</span>{style === 'floating_toast' && until && <span>{en ? 'Until' : 'Berakhir'} {until}</span>}</div>}
    </div>
  </div>;
}
