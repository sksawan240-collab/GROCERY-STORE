import { Check, Heart, Leaf, Minus, Plus, ShoppingBag, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage, formatCurrency, getEffectivePrice } from '../lib/api';
import type { Product, Review } from '../types';

interface ProductQuickViewProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductQuickView({ product, onClose }: ProductQuickViewProps) {
  const { addToCart, toggleWishlist, isWishlisted, user } = useStore();
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    setQty(1);
    api
      .get(`/products/${product._id}`)
      .then((res) => setReviews(res.data.reviews || []))
      .catch(() => setReviews([]));
  }, [product]);

  if (!product) return null;

  const categoryName = typeof product.category === 'object' ? product.category?.name : 'Grocery';
  const effectivePrice = getEffectivePrice(product.price, product.discount);
  const wishlisted = isWishlisted(product._id);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('Sign in to post a product review.');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await api.post('/reviews', { productId: product._id, rating, comment });
      setReviews((prev) => [res.data.review, ...prev]);
      setComment('');
      toast.success('Review posted.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to submit review.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${product.name}`}
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111B15] border border-emerald-950/10 dark:border-emerald-200/15 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-emerald-50 dark:bg-[#18261D]">
            {product.images?.[0] ? (
              <img
                src={product.images[0]}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-emerald-700 dark:text-emerald-300">
                <Leaf className="w-12 h-12 opacity-70" />
                <span className="text-sm font-medium">{categoryName}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {categoryName} · {product.unit} · {product.carbonSavedKg} kg CO2 saved
              </p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {product.name}
              </h2>
              <div className="mt-2 flex items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1 font-mono-num text-amber-600 dark:text-amber-400 font-semibold">
                  <Star className="w-4 h-4 fill-current" />
                  {product.ratingAvg > 0 ? product.ratingAvg.toFixed(1) : 'New'}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {product.ratingCount} review{product.ratingCount === 1 ? '' : 's'}
                </span>
                <span className="text-slate-500 dark:text-slate-400">·</span>
                <span className={product.stock > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}>
                  {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {product.description}
              </p>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {(product.ecoBadges || []).map((badge) => (
                  <div key={badge} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{badge}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-emerald-200/10 space-y-4">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
                  {formatCurrency(effectivePrice)}
                </span>
                {product.discount > 0 && (
                  <span className="text-sm font-mono-num text-slate-400 line-through">
                    {formatCurrency(product.price)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-3 text-sm font-semibold font-mono-num text-slate-900 dark:text-white">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    className="p-2.5 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={async () => {
                    const ok = await addToCart(product._id, qty);
                    if (ok) onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product._id)}
                  aria-label="Toggle wishlist"
                  className={`p-2.5 rounded-xl border transition-colors ${
                    wishlisted
                      ? 'border-rose-300 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:border-rose-500/40 dark:text-rose-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Customer Reviews section */}
        <div className="px-6 pb-6 pt-4 border-t border-slate-100 dark:border-emerald-200/10">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Verified Customer Reviews ({reviews.length})
          </h3>

          {user && (
            <form onSubmit={handleReviewSubmit} className="mt-3 flex flex-col sm:flex-row gap-2">
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                aria-label="Rating"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} Stars
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your freshness and packaging feedback..."
                required
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium whitespace-nowrap"
              >
                {submittingReview ? 'Posting...' : 'Post Review'}
              </button>
            </form>
          )}

          <div className="mt-4 space-y-3">
            {reviews.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No reviews yet for this grocery item.
              </p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev._id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">{rev.userName}</span>
                    <span className="font-mono-num text-amber-600 dark:text-amber-400">
                      {rev.rating}/5 ★
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>
                  {rev.reply?.text && (
                    <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
                      Store reply ({rev.reply.repliedBy}): {rev.reply.text}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
