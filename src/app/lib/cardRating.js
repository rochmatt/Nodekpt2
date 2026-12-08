const positive = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0;

/** Card display only: product reviews take precedence over store reputation. */
export function cardRating(product) {
  const productRating = positive(product.averageRating ?? product.rating);
  const productReviews = positive(product.reviewCount);
  if (productRating && productReviews) {
    return { rating: Math.min(5, productRating), reviewCount: productReviews, ratingSource: 'product' };
  }
  const sellerRating = positive(product.seller?.rating);
  if (sellerRating) {
    // List APIs may provide the store average without its review count.
    return { rating: Math.min(5, sellerRating), reviewCount: positive(product.seller.reviewCount), ratingSource: 'seller' };
  }
  return { rating: 0, reviewCount: 0, ratingSource: null };
}
