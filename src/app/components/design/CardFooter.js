import s from './card-footer.module.css';

export function CardPromoSlot({ children, inset = false }) {
  return <div data-card-promo-slot className={`${s.promo} ${inset ? s.inset : ''}`}>{children}</div>;
}

/** Keep the price and promotion together inside the card's own border. */
export default function CardFooter({ children, promo, inset = false }) {
  if (!promo) return children;
  return <div className={s.footer}>{children}<CardPromoSlot inset={inset}>{promo}</CardPromoSlot></div>;
}
