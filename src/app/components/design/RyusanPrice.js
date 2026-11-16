'use client';

import { useLocale } from 'next-intl';
import s from './ryusan-price.module.css';

export default function RyusanPrice({ product, promo, discountStyle, isLight, showOrderButton, onOrder }) {
  const en = useLocale() === 'en';
  const displayPrice = product.displayPrice || '';
  const from = displayPrice.startsWith('Mulai ');
  const amount = from ? displayPrice.slice(6) : displayPrice;
  const period = product.periodLabel;
  const label = period === '/jam' ? (en ? 'Price per hour' : 'Harga per jam')
    : period === '/bln' ? (en ? 'Price per month' : 'Harga per bulan')
      : period === 'sekali' ? (en ? 'One-time price' : 'Harga sekali bayar') : (en ? 'Price' : 'Harga');
  const neon = discountStyle === 'neon_purple_glow' && !!promo;
  const green = discountStyle === 'dual_pill_expiry' && !!promo;
  return <div className={`${s.footer} ${isLight ? s.light : s.dark} ${neon ? s.neon : ''} ${green ? s.green : ''}`} data-ryusan-price>
    <div className={s.priceBlock}>
      <span className={s.label} data-ryusan-price-label>{label}</span>
      <div className={s.amountLine}>
        {from && <span className={s.from}>{en ? 'From' : 'Mulai'}</span>}
        <strong className={s.amount} data-ryusan-price-amount>{amount}</strong>
      </div>
      {promo && <div className={s.discountLine}>
        <s className={s.original} data-ryusan-original-price>Rp {Math.round(promo.strike).toLocaleString('id-ID')}</s>
        {neon && <span className={s.percent}>{promo.percent}% OFF</span>}
      </div>}
    </div>
    {showOrderButton ? <button type="button" className={s.buy} onClick={event => { event.stopPropagation(); onOrder(product); }}>
      {discountStyle === 'coupon_box_inline' ? (en ? 'Choose plan' : 'Pilih paket') : (en ? 'Buy' : 'Beli')}
    </button> : <div className={s.stock}>
      <span className={s.stockLabel} data-ryusan-stock>{product.stockLabel || (en ? 'View details' : 'Lihat detail')}</span>
    </div>}
  </div>;
}
