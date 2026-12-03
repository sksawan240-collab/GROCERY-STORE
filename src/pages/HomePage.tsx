import {
  Apple,
  ArrowRight,
  Carrot,
  Clock,
  Coffee,
  Cookie,
  Croissant,
  Leaf,
  Milk,
  PackageCheck,
  Recycle,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Sprout,
  Star,
  Tag,
  TreePine,
  Truck,
  Wheat,
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { ProductQuickView } from '../components/ProductQuickView';
import { useStore } from '../context/StoreContext';
import { api, ASSETS, extractErrorMessage, formatCurrency, getEffectivePrice } from '../lib/api';
import type { Coupon, Product, Review } from '../types';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Apple,
  Carrot,
  Milk,
  Croissant,
  Wheat,
  Coffee,
  Cookie,
  Sprout,
  Sparkles,
  Leaf,
};

function CountdownClock({ endsAt }: { endsAt?: string }) {
  const [remaining, setRemaining] = useState({ h: 0, m: 0, s: 0 });

  useEffect(() => {
    const target = endsAt ? new Date(endsAt).getTime() : Date.now() + 12 * 60 * 60 * 1000;
    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      const h = Math.floor(diff / (1000 * 60 * 60));
      const m = Math.floor((diff / (1000 * 60)) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setRemaining({ h, m, s });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <div className="inline-flex items-center gap-2 font-mono-num text-sm font-bold text-amber-800 dark:text-amber-200">
      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
      <span>
        {pad(remaining.h)}h : {pad(remaining.m)}m : {pad(remaining.s)}s
      </span>
    </div>
  );
}

export function HomePage() {
  const { products, categories, publicStats, settings, loadingCatalog, addToCart, user } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'rating'>('newest');
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeReviewIdx, setActiveReviewIdx] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    api
      .get('/coupons/active')
      .then((res) => setCoupons(res.data.coupons || []))
      .catch(() => setCoupons([]));
    api
      .get('/reviews')
      .then((res) => setReviews(res.data.reviews || []))
      .catch(() => setReviews([]));
  }, [products.length]);

  const dealProduct = useMemo(() => products.find((p) => p.isDealOfTheDay) || null, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== 'all') {
      list = list.filter((p) => {
        const catId = typeof p.category === 'object' ? p.category._id : p.category;
        return catId === selectedCategory;
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.ecoBadges || []).some((b) => b.toLowerCase().includes(q))
      );
    }
    if (sortBy === 'price_asc') {
      list.sort((a, b) => getEffectivePrice(a.price, a.discount) - getEffectivePrice(b.price, b.discount));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => getEffectivePrice(b.price, b.discount) - getEffectivePrice(a.price, a.discount));
    } else if (sortBy === 'rating') {
      list.sort((a, b) => b.ratingAvg - a.ratingAvg);
    }
    return list;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      const res = await api.post('/newsletter', { email: newsletterEmail.trim() });
      toast.success(res.data.message || 'Subscribed to GreenCart!');
      setNewsletterEmail('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Subscription failed.'));
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <main>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#EDF7EC] via-[#F7FBF3] to-[#FEF9EC] dark:from-[#0C1B12] dark:via-[#0E1913] dark:to-[#131C11] border-b border-emerald-950/10 dark:border-emerald-200/10">
        {/* Subtle floating botanical leaf SVGs */}
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none hidden lg:block absolute top-10 left-8 w-14 h-14 text-emerald-500/20 animate-float-slow"
        >
          <path fill="currentColor" d="M68 12C34 12 14 32 14 66c34 0 54-20 54-54Z" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none hidden lg:block absolute bottom-16 right-12 w-12 h-12 text-amber-500/25 animate-float-gentle"
        >
          <circle cx="40" cy="44" r="24" fill="currentColor" />
          <path d="M40 12c6 0 11 4 12 10-6 2-11-1-12-10Z" fill="#16A34A" />
        </svg>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                Regenerative Farm-to-Kitchen Market · Plastic-Free Delivery
              </p>

              <h1
                style={{ textWrap: 'balance' }}
                className="mt-3 text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]"
              >
                {settings?.heroBannerHeadline || 'Farm-fresh groceries with zero plastic waste.'}
              </h1>

              <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                {settings?.heroBannerSubtext ||
                  'Directly harvested from regenerative local farms and delivered to your kitchen in reusable, compostable crates.'}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="#products"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
                >
                  Shop Fresh
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#mission"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-emerald-950/15 dark:border-emerald-200/15 text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Our Green Mission
                </a>
              </div>

              {/* Clean trust highlights */}
              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Free delivery over {formatCurrency(settings?.freeShippingThreshold ?? 35)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Recycle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Returnable bamboo crates
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <TreePine className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  1 tree planted per 10 orders
                </span>
              </div>
            </motion.div>

            {/* Hero Photography */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-6"
            >
              <div className="relative h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden shadow-xl border border-emerald-950/10 dark:border-emerald-200/15">
                <img
                  src={ASSETS.heroHarvest}
                  alt="Woven market basket overflowing with fresh organic tomatoes, kale, carrots, avocados, and citrus"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-5 text-white flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-lime-300">Harvested within 24 hours</p>
                    <p className="text-sm sm:text-base font-semibold">
                      Direct from local orchards and organic soil growers
                    </p>
                  </div>
                  <ShoppingBasket className="w-7 h-7 text-lime-300 shrink-0" />
                </div>
              </div>
            </motion.div>
          </div>

          {/* Full-width 4-metric strip below hero split */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Live Groceries Listed', value: publicStats.activeProducts, suffix: '' },
              { label: 'Eco Orders Completed', value: publicStats.totalOrders, suffix: '' },
              { label: 'CO2 Emissions Reduced', value: publicStats.co2ReducedKg, suffix: ' kg' },
              { label: 'Trees Planted', value: publicStats.treesPlanted, suffix: '' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-white/80 dark:bg-[#121D16]/85 backdrop-blur-sm border border-emerald-950/10 dark:border-emerald-200/10 px-5 py-4"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
                <p className="mt-1 text-2xl font-bold font-mono-num text-emerald-800 dark:text-emerald-300">
                  {stat.value}
                  {stat.suffix}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORY CAROUSEL */}
      <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Browse by Aisle
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Live aisles synced directly from GreenCart inventory.
            </p>
          </div>
          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Show all aisles
            </button>
          )}
        </div>

        <div className="mt-6 flex gap-3 overflow-x-auto pb-2 snap-x">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`snap-start shrink-0 px-4 py-3.5 rounded-2xl border text-left transition-all min-w-[140px] ${
              selectedCategory === 'all'
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-[#121D16] border-emerald-950/10 dark:border-emerald-200/10 text-slate-800 dark:text-slate-100 hover:border-emerald-400'
            }`}
          >
            <Leaf className="w-5 h-5 mb-2" />
            <p className="text-sm font-semibold whitespace-nowrap">All Groceries</p>
            <p
              className={`text-xs font-mono-num ${
                selectedCategory === 'all' ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {products.length} items
            </p>
          </button>

          {categories.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.icon] || Leaf;
            const active = selectedCategory === cat._id;
            return (
              <button
                key={cat._id}
                type="button"
                onClick={() => setSelectedCategory(cat._id)}
                className={`snap-start shrink-0 px-4 py-3.5 rounded-2xl border text-left transition-all min-w-[145px] ${
                  active
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                    : 'bg-white dark:bg-[#121D16] border-emerald-950/10 dark:border-emerald-200/10 text-slate-800 dark:text-slate-100 hover:border-emerald-400'
                }`}
              >
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center mb-2"
                  style={{
                    backgroundColor: active ? 'rgba(255,255,255,0.2)' : `${cat.color}18`,
                    color: active ? '#ffffff' : cat.color,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <p className="text-sm font-semibold whitespace-nowrap">{cat.name}</p>
                <p
                  className={`text-xs font-mono-num ${
                    active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {cat.productCount ?? 0} item{(cat.productCount ?? 0) === 1 ? '' : 's'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* LIVE FEATURED & CATALOG PRODUCTS */}
      <section id="products" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Fresh From Our Aisles
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Every item below is published live from our MongoDB catalog—new groceries appear automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter products..."
              aria-label="Filter catalog products"
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#121D16] border border-slate-200 dark:border-emerald-200/15 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="Sort products"
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#121D16] border border-slate-200 dark:border-emerald-200/15 text-sm text-slate-900 dark:text-white"
            >
              <option value="newest">Newest arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest rated</option>
            </select>
          </div>
        </div>

        {loadingCatalog ? (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-8 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-10 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <ShoppingBasket className="w-7 h-7" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              {products.length === 0 ? 'No groceries published yet' : 'No groceries match your filter'}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              {products.length === 0
                ? 'GreenCart shows 100% live MongoDB inventory with zero mock listings. Sign in as an Admin to add your first fresh grocery items—they will appear here immediately.'
                : 'Try clearing your search or selecting another aisle.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {products.length === 0 ? (
                <Link
                  to={user?.role === 'admin' ? '/admin' : '/login'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                >
                  {user?.role === 'admin' ? 'Add First Grocery in Admin' : 'Admin Sign In to Stock Shelves'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        )}
      </section>

      {/* DEAL OF THE DAY & LIVE OFFERS */}
      <section id="offers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="rounded-2xl overflow-hidden bg-gradient-to-r from-[#FFF7E6] via-[#F2FBF0] to-[#EAF7FA] dark:from-[#1B1910] dark:via-[#101D15] dark:to-[#0F1B20] border border-emerald-950/10 dark:border-emerald-200/10 p-6 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                {settings?.dealHeadline || 'Fresh Harvest Spotlight'}
              </p>
              {dealProduct ? (
                <>
                  <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                    {dealProduct.name} — {dealProduct.discount}% Off Today
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {dealProduct.description}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-5">
                    <span className="text-2xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(getEffectivePrice(dealProduct.price, dealProduct.discount))}
                    </span>
                    <CountdownClock endsAt={dealProduct.dealEndsAt} />
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => addToCart(dealProduct._id, 1)}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                    >
                      Add Deal to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickViewProduct(dealProduct)}
                      className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-white"
                    >
                      View Details
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                    Seasonal Harvest Deals & Eco Coupons
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-xl">
                    Admins can spotlight any fresh grocery as today&apos;s Deal of the Day or publish discount codes below.
                  </p>
                  <div className="mt-4">
                    <CountdownClock />
                  </div>
                </>
              )}
            </div>

            <div className="lg:col-span-5">
              {coupons.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Active Coupon Codes
                  </p>
                  {coupons.slice(0, 3).map((c) => (
                    <div
                      key={c._id}
                      className="p-4 rounded-xl bg-white/90 dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-mono-num text-sm font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5" />
                          {c.code}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {c.discountType === 'percentage'
                            ? `${c.discountValue}% off`
                            : `${formatCurrency(c.discountValue)} off`}{' '}
                          · Min {formatCurrency(c.minOrderAmount)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(c.code);
                          toast.success(`Copied ${c.code}`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                      >
                        Copy
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <img
                    src={ASSETS.vegetablesShowcase}
                    alt="Fresh organic heirloom vegetables"
                    referrerPolicy="no-referrer"
                    className="rounded-xl aspect-[4/3] object-cover shadow-sm"
                  />
                  <img
                    src={ASSETS.fruitsShowcase}
                    alt="Fresh organic orchard fruits"
                    referrerPolicy="no-referrer"
                    className="rounded-xl aspect-[4/3] object-cover shadow-sm"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* WHY CHOOSE US & ECO MISSION */}
      <section id="mission" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full rounded-2xl overflow-hidden border border-emerald-950/10 dark:border-emerald-200/10 shadow-md">
              <img
                src={ASSETS.ecoMissionFarm}
                alt="Regenerative organic farm powered by solar greenhouses surrounded by forest"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover min-h-[280px]"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div>
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                Measured Environmental Impact
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Why households switch to GreenCart
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Every grocery basket replaces single-use plastic wraps with returnable bamboo crates and tracks real CO2 savings across local electric delivery routes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: Sprout,
                  title: 'Peak-Harvest Freshness',
                  desc: 'Sourced directly from regional farms within 24 hours of harvest.',
                },
                {
                  icon: Truck,
                  title: 'Zero-Emission Slots',
                  desc: 'Batched neighborhood delivery windows cut last-mile emissions.',
                },
                {
                  icon: Recycle,
                  title: 'Plastic-Free Packaging',
                  desc: 'Compostable paper wraps and sanitized reusable cotton bags.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Transparent Fair Pricing',
                  desc: 'Honest farm-gate prices with rewards that grow with every order.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="p-4 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10"
                >
                  <item.icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="mt-2.5 text-base font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Live MongoDB Eco Impact Bar */}
            <div className="grid grid-cols-3 gap-4 rounded-2xl bg-emerald-900 dark:bg-emerald-950 text-white p-5">
              <div>
                <p className="text-xs text-emerald-200 flex items-center gap-1.5">
                  <TreePine className="w-3.5 h-3.5 text-lime-300" />
                  Trees Planted
                </p>
                <p className="mt-1 text-2xl font-extrabold font-mono-num">{publicStats.treesPlanted}</p>
              </div>
              <div>
                <p className="text-xs text-emerald-200">Plastic Avoided</p>
                <p className="mt-1 text-2xl font-extrabold font-mono-num">{publicStats.plasticSavedKg} kg</p>
              </div>
              <div>
                <p className="text-xs text-emerald-200">CO2 Reduced</p>
                <p className="mt-1 text-2xl font-extrabold font-mono-num">{publicStats.co2ReducedKg} kg</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          How GreenCart Works
        </h2>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              step: '01',
              title: 'Choose Fresh Harvests',
              desc: 'Browse real-time stock with organic, locally sourced, and carbon-saved badges.',
            },
            {
              step: '02',
              title: 'Pick an Eco Delivery Slot',
              desc: 'Select a convenient batched window and pay via COD, card test mode, or wallet.',
            },
            {
              step: '03',
              title: 'Packed Without Plastic',
              desc: 'Store managers pack your order fresh in compostable wraps and reusable crates.',
            },
            {
              step: '04',
              title: 'Earn Green Points',
              desc: 'Track carbon saved on your dashboard and help plant a native tree every 10 orders.',
            },
          ].map((s) => (
            <div
              key={s.step}
              className="p-5 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10"
            >
              <span className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {s.step}.
              </span>
              <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">{s.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* LIVE CUSTOMER REVIEWS SLIDER & NEWSLETTER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Community Reviews
              </h2>
              {reviews.length > 1 && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous review"
                    onClick={() => setActiveReviewIdx((i) => (i - 1 + reviews.length) % reviews.length)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    aria-label="Next review"
                    onClick={() => setActiveReviewIdx((i) => (i + 1) % reviews.length)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            {reviews.length === 0 ? (
              <div className="mt-6 py-6 text-sm text-slate-500 dark:text-slate-400">
                <PackageCheck className="w-8 h-8 text-emerald-600/60 mb-2" />
                Verified reviews from real GreenCart orders appear here as soon as customers rate their deliveries.
              </div>
            ) : (
              (() => {
                const current = reviews[activeReviewIdx % reviews.length];
                return (
                  <div className="mt-5">
                    <div className="flex items-center gap-1 text-amber-500">
                      {Array.from({ length: current.rating }).map((_, idx) => (
                        <Star key={idx} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                    <p className="mt-3 text-base leading-relaxed text-slate-700 dark:text-slate-200">
                      &ldquo;{current.comment}&rdquo;
                    </p>
                    <p className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {current.userName} · Verified GreenCart Customer
                    </p>
                  </div>
                );
              })()
            )}
          </div>
        </div>

        {/* Newsletter Signup Banner */}
        <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-emerald-700 to-teal-800 text-white p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-lime-300">Weekly Harvest Dispatch</p>
            <h2 className="mt-2 text-2xl font-bold">Get fresh farm arrivals first</h2>
            <p className="mt-2 text-sm text-emerald-100/90">
              Subscribe to receive real seasonal stock alerts and zero-waste kitchen tips.
            </p>
          </div>
          <form onSubmit={handleNewsletter} className="mt-6 flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email"
              aria-label="Email for harvest newsletter"
              className="flex-1 px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-sm text-white placeholder:text-emerald-100/70 focus:outline-none focus:bg-white/20"
            />
            <button
              type="submit"
              disabled={subscribing}
              className="px-5 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-emerald-950 text-sm font-bold transition-colors whitespace-nowrap"
            >
              {subscribing ? 'Joining...' : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>

      <ProductQuickView product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </main>
  );
}
