'use client';
import Link from 'next/link';
import CatalogImage from '../../CatalogImage';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowUpRight, ChevronRight, MapPin, Star, Store } from 'lucide-react';
import s from './MobileBentoCard.module.css';

const rupiah = value => `Rp ${Math.round(value).toLocaleString('id-ID')}`;
const fiveStars = className => <span className={className}>{[0, 1, 2, 3, 4].map(i => <Star key={i} aria-hidden="true" />)}</span>;

/** One-column storefront card: 16:10 cover, store + country, real reviews, price and promo. */
export const MobileBentoCard = ({ product, onOrder, showOrderButton = true, variant = 'light', imagePriority = false, imageEager = false }) => {
  const t = useTranslations('mobileCard');
  const locale = useLocale();
  const { saving, stock, reviewCount, rating } = product;
  const until = saving?.endsAt && new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(saving.endsAt));
  const status = stock === 0 ? <span className={s.soldOut}>{t('soldOut')}</span>
    : typeof stock === 'number' && stock <= 5 ? <span className={s.low}>{t('stockLeft', { count: stock })}</span>
    : product.soldCount > 0 ? <span className={s.sold}>{t('sold', { count: product.soldCount })}</span> : null;
  return (<div className={s.card} data-variant={variant === 'dark' ? 'dark' : 'light'} onClick={() => onOrder(product)}>
    <div data-mobile-thumbnail="header" className={s.thumb}>
      <CatalogImage data-product-thumbnail src={product.image} alt={product.name} referrerPolicy="no-referrer" priority={imagePriority} eager={imageEager} />
      <span className={s.category}>{product.categoryLabel}</span>
    </div>
    <div className={s.body}>
      <div className={s.seller}>
        <Store aria-hidden="true" />
        {product.sellerHref
          ? <Link href={product.sellerHref} className={s.store} onClick={e => e.stopPropagation()}>{product.sellerLabel}<ChevronRight aria-hidden="true" /></Link>
          : <span className={s.storeName}>{product.sellerLabel}</span>}
        <span className={s.dot} aria-hidden="true">·</span>
        <MapPin aria-hidden="true" />
        <span className={s.country}>{product.location.flag} {product.countryLabel}</span>
      </div>
      <h3 className={s.title}>{product.name}</h3>
      {rating > 0
        ? <div className={s.rating} role="img" aria-label={product.ratingSource === 'seller' ? t('storeRatingAria', { rating: rating.toFixed(1) }) : t('ratingAria', { rating: rating.toFixed(1), count: reviewCount })}>
            <span className={s.stars}>{fiveStars(s.empty)}<span className={s.filled} style={{ width: `${rating / 5 * 100}%` }}>{fiveStars(s.full)}</span></span>
            <b aria-hidden="true">{rating.toFixed(1)}</b>{reviewCount > 0 && <span className={s.count} aria-hidden="true">({t('reviews', { count: reviewCount })})</span>}
          </div>
        : <div className={s.rating}><span className={s.stars}>{fiveStars(s.empty)}</span><span className={s.count}>{t('noReviews')}</span></div>}
      <div className={s.priceRow}>
        <span className={s.price}>{rupiah(product.pricing.monthlyIdr)}<small>{product.periodLabel}</small></span>
        {status}
      </div>
      {saving && <div className={s.promo}><s>{rupiah(saving.strike)}</s>{t('save', { amount: rupiah(saving.saving), percent: saving.percent })}{until && ` · ${t('until', { date: until })}`}</div>}
      {showOrderButton && <button type="button" className={s.order} onClick={e => { e.stopPropagation(); onOrder(product); }}>{t('order')}<ArrowUpRight aria-hidden="true" /></button>}
    </div>
  </div>);
};
