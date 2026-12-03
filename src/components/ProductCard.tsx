import { Eye, Heart, Leaf, ShoppingBag, Star } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, getEffectivePrice } from '../lib/api';
import type { Product } from '../types';

interface ProductCardProps {
  product: Product;
  onQuickView: (product: Product) => void;
  layout?: 'grid' | 'list';
}

export function ProductCard({ product, onQuickView, layout = 'grid' }: ProductCardProps) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const [imgError, setImgError] = useState(false);
  const [adding, setAdding] = useState(false);

  const categoryName = typeof product.category === 'object' ? product.category?.name : 'Grocery';
  const effectivePrice = getEffectivePrice(product.price, product.discount);
  const wishlisted = isWishlisted(product._id);
  const primaryImage = product.images?.[0];
  const outOfStock = product.stock <= 0;

  const handleAdd = async () => {
    setAdding(true);
    await addToCart(product._id, 1);
    setAdding(false);
  };

  if (layout === 'list') {
    return (
      <article className="group flex flex-col sm:flex-row gap-5 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="relative w-full sm:w-48 aspect-[4/3] rounded-xl overflow-hidden bg-emerald-50/70 dark:bg-emerald-950/40 shrink-0">
          {primaryImage && !imgError ? (
            <img
              src={primaryImage}
              alt={product.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-emerald-50 via-lime-50 to-amber-50 dark:from-emerald-950/70 dark:to-slate-900 text-emerald-700 dark:text-emerald-300 p-4 text-center">
              <Leaf className="w-8 h-8 opacity-75" />
              <span className="text-xs font-medium line-clamp-1">{product.name}</span>
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-emerald-700 dark:text-emerald-400">{categoryName}</span>
                <span aria-hidden="true">·</span>
                <span>Per {product.unit}</span>
                {product.ecoBadges?.[0] && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.ecoBadges[0]}</span>
                  </>
                )}
              </div>
              <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                {product.carbonSavedKg} kg CO2 saved
              </span>
            </div>

            <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {product.name}
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
              {product.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-emerald-200/10">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold font-mono-num text-slate-900 dark:text-white">
                {formatCurrency(effectivePrice)}
              </span>
              {product.discount > 0 && (
                <span className="text-sm font-mono-num text-slate-400 line-through">
                  {formatCurrency(product.price)}
                </span>
              )}
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWishlist(product._id)}
                aria-label={`${wishlisted ? 'Remove' : 'Save'} ${product.name} wishlist`}
                className={`p-2.5 rounded-xl border transition-colors ${
                  wishlisted
                    ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-400'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onQuickView(product)}
                aria-label={`Quick view ${product.name}`}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Quick view
              </button>
              <button
                type="button"
                disabled={outOfStock || adding}
                onClick={handleAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                {outOfStock ? 'Sold out' : adding ? 'Adding...' : 'Add to cart'}
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      {/* Product image area — 4:3 uniform ratio */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F5EE] dark:bg-[#18261D]">
        {primaryImage && !imgError ? (
          <img
            src={primaryImage}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-emerald-50 via-lime-50 to-amber-50 dark:from-emerald-950/60 dark:to-[#132018] text-emerald-700 dark:text-emerald-300 p-6 text-center">
            <Leaf className="w-10 h-10 opacity-75" />
            <span className="text-xs font-medium tracking-wide">{categoryName}</span>
          </div>
        )}

        {/* Top-left subtle discount or status indicator */}
        {product.discount > 0 && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-amber-500 text-white text-xs font-semibold font-mono-num shadow-sm">
            -{product.discount}%
          </span>
        )}

        {/* Top-right action icons */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product._id)}
            aria-label={`${wishlisted ? 'Remove' : 'Add'} ${product.name} to wishlist`}
            className={`w-9 h-9 rounded-xl flex items-center justify-center backdrop-blur-md transition-colors ${
              wishlisted
                ? 'bg-rose-500 text-white'
                : 'bg-white/90 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 hover:text-rose-600'
            }`}
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onQuickView(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/90 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 hover:text-emerald-600 backdrop-blur-md transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Product body — clean unboxed metadata & aligned price baseline */}
      <div className="flex-1 flex flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate font-medium text-emerald-700 dark:text-emerald-400">
            {categoryName} · {product.unit}
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 font-mono-num">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            {product.ratingAvg > 0 ? product.ratingAvg.toFixed(1) : 'New'}
          </span>
        </div>

        <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
          <button
            type="button"
            onClick={() => onQuickView(product)}
            className="text-left hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
          >
            {product.name}
          </button>
        </h3>

        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
          {(product.ecoBadges || ['Plastic-free packaging']).slice(0, 2).join(' · ')}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-emerald-200/10">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-bold font-mono-num text-slate-900 dark:text-white">
                {formatCurrency(effectivePrice)}
              </span>
              {product.discount > 0 && (
                <span className="text-xs font-mono-num text-slate-400 line-through">
                  {formatCurrency(product.price)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
              {outOfStock ? 'Out of stock' : `${product.stock} left · ${product.carbonSavedKg}kg CO2`}
            </p>
          </div>

          <button
            type="button"
            disabled={outOfStock || adding}
            onClick={handleAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {outOfStock ? 'Sold out' : adding ? 'Adding' : 'Add'}
          </button>
        </div>
      </div>
    </article>
  );
}
