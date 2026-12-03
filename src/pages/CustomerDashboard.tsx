import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Download,
  Gift,
  Grid2x2,
  Heart,
  HelpCircle,
  LayoutDashboard,
  Leaf,
  List,
  MapPin,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  Truck,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { ProductQuickView } from '../components/ProductQuickView';
import { useStore } from '../context/StoreContext';
import {
  api,
  downloadOrderInvoice,
  extractErrorMessage,
  formatCurrency,
  getEffectivePrice,
} from '../lib/api';
import type { Order, Product, SupportTicket } from '../types';

type CustomerTab =
  | 'overview'
  | 'shop'
  | 'cart'
  | 'orders'
  | 'wishlist'
  | 'subscriptions'
  | 'rewards'
  | 'profile'
  | 'support';

const ORDER_STEPS = ['Placed', 'Packed', 'Out for Delivery', 'Delivered'] as const;

export function CustomerDashboard() {
  const {
    user,
    products,
    categories,
    settings,
    cart,
    cartTotals,
    updateCartQty,
    applyCoupon,
    refreshCart,
    refreshUser,
    refreshCatalog,
    toggleWishlist,
    addToCart,
  } = useStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as CustomerTab) || 'overview';
  const [tab, setTab] = useState<CustomerTab>(initialTab);

  // Shop filters
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [organicOnly, setOrganicOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'rating'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [quickView, setQuickView] = useState<Product | null>(null);

  // Cart & Checkout
  const [couponInput, setCouponInput] = useState('');
  const [street, setStreet] = useState(user?.addresses?.[0]?.street || '');
  const [city, setCity] = useState(user?.addresses?.[0]?.city || '');
  const [stateRegion, setStateRegion] = useState(user?.addresses?.[0]?.state || '');
  const [postalCode, setPostalCode] = useState(user?.addresses?.[0]?.postalCode || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [deliverySlot, setDeliverySlot] = useState(
    settings?.deliverySlots?.[0] || 'Tomorrow 8:00 AM - 11:00 AM'
  );
  const [deliveryZone, setDeliveryZone] = useState(
    settings?.deliveryZones?.[0] || 'Central Eco Zone'
  );
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'STRIPE_TEST' | 'RAZORPAY_TEST' | 'WALLET'>('COD');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Orders, Wishlist, Tickets
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Review modal inside Orders
  const [reviewTarget, setReviewTarget] = useState<{ productId: string; name: string } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Subscriptions
  const [subProductId, setSubProductId] = useState('');
  const [subQty, setSubQty] = useState(1);
  const [subFreq, setSubFreq] = useState<'daily' | 'weekly' | 'biweekly'>('weekly');

  // Profile & Password
  const [profName, setProfName] = useState(user?.name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrStreet, setNewAddrStreet] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('');
  const [newAddrPostal, setNewAddrPostal] = useState('');
  const [currPwd, setCurrPwd] = useState('');
  const [nextPwd, setNextPwd] = useState('');

  // Support ticket form
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Order Issue');
  const [ticketMessage, setTicketMessage] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const paramTab = searchParams.get('tab') as CustomerTab | null;
    if (paramTab) setTab(paramTab);
  }, [searchParams]);

  const loadCustomerData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ordRes, wishRes, tickRes] = await Promise.all([
        api.get('/orders/my'),
        api.get('/wishlist'),
        api.get('/tickets/my'),
      ]);
      setOrders(ordRes.data.orders || []);
      setWishlistProducts(wishRes.data.wishlist || []);
      setTickets(tickRes.data.tickets || []);
    } catch {
      // ignore
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadCustomerData();
  }, [loadCustomerData]);

  useEffect(() => {
    if (user) {
      setProfName(user.name);
      setProfPhone(user.phone || '');
      if (!phone && user.phone) setPhone(user.phone);
      if (!street && user.addresses?.[0]) {
        setStreet(user.addresses[0].street);
        setCity(user.addresses[0].city);
        setStateRegion(user.addresses[0].state || '');
        setPostalCode(user.addresses[0].postalCode);
      }
    }
  }, [user]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (catFilter !== 'all') {
      list = list.filter((p) => (typeof p.category === 'object' ? p.category._id : p.category) === catFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    if (organicOnly) {
      list = list.filter((p) => (p.ecoBadges || []).includes('Organic'));
    }
    if (inStockOnly) {
      list = list.filter((p) => p.stock > 0);
    }
    const maxP = Number(maxPrice);
    if (maxPrice && Number.isFinite(maxP) && maxP > 0) {
      list = list.filter((p) => getEffectivePrice(p.price, p.discount) <= maxP);
    }
    if (sortBy === 'price_asc') {
      list.sort((a, b) => getEffectivePrice(a.price, a.discount) - getEffectivePrice(b.price, b.discount));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => getEffectivePrice(b.price, b.discount) - getEffectivePrice(a.price, a.discount));
    } else if (sortBy === 'rating') {
      list.sort((a, b) => b.ratingAvg - a.ratingAvg);
    }
    return list;
  }, [products, catFilter, search, organicOnly, inStockOnly, maxPrice, sortBy]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled'),
    [orders]
  );

  const switchTab = (next: CustomerTab) => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.items.length === 0) {
      toast.error('Your cart is empty.');
      return;
    }
    setPlacingOrder(true);
    try {
      const res = await api.post('/orders', {
        deliveryAddress: {
          label: 'Delivery',
          street: street.trim(),
          city: city.trim(),
          state: stateRegion.trim(),
          postalCode: postalCode.trim(),
          phone: phone.trim(),
        },
        deliverySlot,
        deliveryZone,
        paymentMethod,
        couponCode: cart.couponCode,
      });
      setConfirmedOrder(res.data.order);
      toast.success(res.data.message || 'Order placed!');
      await Promise.all([refreshCart(), refreshUser(), refreshCatalog(), loadCustomerData()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Checkout failed.'));
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      const res = await api.post(`/orders/${orderId}/cancel`);
      toast.success(res.data.message || 'Order cancelled.');
      await Promise.all([loadCustomerData(), refreshCatalog(), refreshUser()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not cancel order.'));
    }
  };

  const handleReorder = async (orderId: string) => {
    try {
      const res = await api.post(`/orders/${orderId}/reorder`);
      toast.success(res.data.message || 'Items added to cart.');
      await refreshCart();
      switchTab('cart');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not reorder items.'));
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    try {
      await api.post('/reviews', {
        productId: reviewTarget.productId,
        rating: reviewRating,
        comment: reviewComment,
      });
      toast.success('Review submitted.');
      setReviewTarget(null);
      setReviewComment('');
      await refreshCatalog();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not submit review.'));
    }
  };

  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subProductId) return;
    try {
      await api.post('/auth/subscriptions', {
        productId: subProductId,
        quantity: subQty,
        frequency: subFreq,
      });
      toast.success('Recurring eco delivery scheduled.');
      setSubProductId('');
      await refreshUser();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to create subscription.'));
    }
  };

  const handleRemoveSubscription = async (subId: string) => {
    try {
      await api.delete(`/auth/subscriptions/${subId}`);
      toast.success('Subscription removed.');
      await refreshUser();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to remove subscription.'));
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', { name: profName.trim(), phone: profPhone.trim() });
      toast.success('Profile updated.');
      await refreshUser();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Update failed.'));
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddrStreet.trim() || !newAddrCity.trim() || !newAddrPostal.trim()) return;
    try {
      const nextAddresses = [
        ...(user?.addresses || []),
        {
          label: newAddrLabel.trim() || 'Home',
          street: newAddrStreet.trim(),
          city: newAddrCity.trim(),
          state: '',
          postalCode: newAddrPostal.trim(),
          phone: user?.phone || '',
          isDefault: (user?.addresses || []).length === 0,
        },
      ];
      await api.put('/auth/profile', { addresses: nextAddresses });
      toast.success('Address saved.');
      setNewAddrStreet('');
      setNewAddrCity('');
      setNewAddrPostal('');
      await refreshUser();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save address.'));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/change-password', { currentPassword: currPwd, newPassword: nextPwd });
      toast.success('Password updated.');
      setCurrPwd('');
      setNextPwd('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not change password.'));
    }
  };

  const handleWalletTopUp = async (amount: number) => {
    try {
      await api.put('/auth/profile', { walletTopUp: amount });
      toast.success(`Added ${formatCurrency(amount)} test credit to wallet.`);
      await refreshUser();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Top-up failed.'));
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/tickets', {
        subject: ticketSubject,
        category: ticketCategory,
        message: ticketMessage,
      });
      toast.success('Support ticket submitted.');
      setTicketSubject('');
      setTicketMessage('');
      await loadCustomerData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to create ticket.'));
    }
  };

  const handleTicketReply = async (ticketId: string) => {
    const msg = (replyDrafts[ticketId] || '').trim();
    if (!msg) return;
    try {
      await api.post(`/tickets/${ticketId}/reply`, { message: msg });
      setReplyDrafts((prev) => ({ ...prev, [ticketId]: '' }));
      toast.success('Reply sent.');
      await loadCustomerData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to send reply.'));
    }
  };

  const navItems: Array<{ id: CustomerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'shop', label: 'Shop Groceries', icon: ShoppingBag },
    { id: 'cart', label: `Cart (${cart.items.length})`, icon: ShoppingCart },
    { id: 'orders', label: 'My Orders', icon: Package },
    { id: 'wishlist', label: 'Wishlist', icon: Heart },
    { id: 'subscriptions', label: 'Subscriptions', icon: CalendarClock },
    { id: 'rewards', label: 'Rewards & Wallet', icon: Gift },
    { id: 'profile', label: 'Profile & Addresses', icon: UserIcon },
    { id: 'support', label: 'Support & FAQ', icon: HelpCircle },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <aside className="lg:w-64 shrink-0">
          <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 sticky top-20">
            <div className="pb-4 border-b border-slate-100 dark:border-emerald-200/10">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Customer Workspace</p>
              <h1 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white truncate">
                {user?.name}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
            </div>

            <nav aria-label="Customer dashboard sections" className="mt-3 flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tab === item.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        {/* Main Content Area */}
        <section className="flex-1 min-w-0 space-y-6">
          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-gradient-to-r from-emerald-700 via-green-700 to-teal-700 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-lime-200">Welcome back to GreenCart</p>
                  <h2 className="mt-1 text-2xl font-extrabold">Hello, {user?.name}</h2>
                  <p className="mt-1 text-sm text-emerald-100">
                    Your kitchen has saved{' '}
                    <strong className="font-mono-num">{(user?.carbonSavedKg || 0).toFixed(2)} kg CO2</strong>{' '}
                    by shopping plastic-free.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab('shop')}
                  className="px-5 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-emerald-950 text-sm font-bold whitespace-nowrap self-start sm:self-center"
                >
                  Shop Live Aisles
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Active Orders', value: activeOrders.length },
                  { label: 'Green Points', value: user?.greenPoints || 0 },
                  { label: 'Carbon Saved', value: `${(user?.carbonSavedKg || 0).toFixed(2)} kg` },
                  { label: 'Wallet Balance', value: formatCurrency(user?.walletBalance || 0) },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                    <p className="mt-1 text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Latest live groceries preview */}
              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Fresh Arrivals in Store ({products.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => switchTab('shop')}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    Browse all
                  </button>
                </div>

                {products.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    No groceries have been added by Admin yet. As soon as a product is created, it will appear here automatically.
                  </p>
                ) : (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {products.slice(0, 3).map((p) => (
                      <ProductCard key={p._id} product={p} onQuickView={setQuickView} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SHOP / BROWSE TAB */}
          {tab === 'shop' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Shop Live Groceries ({filteredProducts.length})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Synced live with MongoDB—new products published by Admin appear without refresh.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Grid view"
                      onClick={() => setViewMode('grid')}
                      className={`p-2 rounded-lg border ${
                        viewMode === 'grid'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Grid2x2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="List view"
                      onClick={() => setViewMode('list')}
                      className={`p-2 rounded-lg border ${
                        viewMode === 'list'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search groceries..."
                    aria-label="Search shop groceries"
                    className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                  />
                  <select
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    aria-label="Filter by category"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="all">All categories</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="Max price ($)"
                    aria-label="Maximum price"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                  />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    aria-label="Sort groceries"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="newest">Newest</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="rating">Top Rated</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={organicOnly}
                      onChange={(e) => setOrganicOnly(e.target.checked)}
                      className="rounded text-emerald-600"
                    />
                    Organic certified only
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => setInStockOnly(e.target.checked)}
                      className="rounded text-emerald-600"
                    />
                    In stock only
                  </label>
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-10 text-center">
                  <Leaf className="w-10 h-10 mx-auto text-emerald-600/50" />
                  <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                    {products.length === 0 ? 'Catalog is awaiting fresh stock' : 'No matching items'}
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {products.length === 0
                      ? 'Once an Admin adds a grocery item, it will appear live right here.'
                      : 'Adjust your search or filter criteria.'}
                  </p>
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {filteredProducts.map((p) => (
                    <ProductCard key={p._id} product={p} onQuickView={setQuickView} layout="grid" />
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredProducts.map((p) => (
                    <ProductCard key={p._id} product={p} onQuickView={setQuickView} layout="list" />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* CART & CHECKOUT TAB */}
          {tab === 'cart' && (
            <div className="space-y-6">
              {confirmedOrder && (
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-lg font-bold text-emerald-950 dark:text-emerald-100">
                          Order {confirmedOrder.orderNumber} Confirmed!
                        </h3>
                        <p className="text-sm text-emerald-800 dark:text-emerald-200 mt-0.5">
                          Total {formatCurrency(confirmedOrder.totalAmount)} · You saved{' '}
                          <span className="font-mono-num font-semibold">{confirmedOrder.carbonSavedKg} kg CO2</span>{' '}
                          and earned{' '}
                          <span className="font-mono-num font-semibold">{confirmedOrder.greenPointsEarned} Green Points</span>.
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => downloadOrderInvoice(confirmedOrder)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Invoice
                      </button>
                      <button
                        type="button"
                        onClick={() => switchTab('orders')}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Track Order
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {cart.items.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-10 text-center">
                  <ShoppingCart className="w-10 h-10 mx-auto text-emerald-600/50" />
                  <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Your cart is empty</h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Add fresh groceries from the catalog to start checkout.
                  </p>
                  <button
                    type="button"
                    onClick={() => switchTab('shop')}
                    className="mt-4 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                  >
                    Browse Groceries
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                  {/* Cart items */}
                  <div className="xl:col-span-7 space-y-4">
                    <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        Basket Items ({cart.items.length})
                      </h2>
                      <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                        {cart.items.map((item) => {
                          const unitPrice = getEffectivePrice(item.product.price, item.product.discount);
                          return (
                            <div key={item.product._id} className="py-3.5 flex items-center justify-between gap-4">
                              <div className="min-w-0">
                                <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                                  {item.product.name}
                                </p>
                                <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                                  {formatCurrency(unitPrice)} / {item.product.unit}
                                </p>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
                                  <button
                                    type="button"
                                    aria-label={`Decrease ${item.product.name}`}
                                    onClick={() => updateCartQty(item.product._id, item.quantity - 1)}
                                    className="p-1.5 text-slate-600 dark:text-slate-300"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="px-2.5 text-xs font-semibold font-mono-num">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Increase ${item.product.name}`}
                                    onClick={() => updateCartQty(item.product._id, item.quantity + 1)}
                                    className="p-1.5 text-slate-600 dark:text-slate-300"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <span className="w-16 text-right font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                                  {formatCurrency(unitPrice * item.quantity)}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Remove ${item.product.name}`}
                                  onClick={() => updateCartQty(item.product._id, 0)}
                                  className="text-rose-500 hover:text-rose-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Coupon box */}
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="Enter coupon code"
                          aria-label="Coupon code"
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num uppercase text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => applyCoupon(couponInput)}
                          className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Checkout Form */}
                  <form
                    onSubmit={handleCheckout}
                    className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4"
                  >
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Delivery & Payment</h2>

                    <div className="space-y-2.5">
                      <input
                        type="text"
                        required
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Street address"
                        aria-label="Delivery street address"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="City"
                          aria-label="Delivery city"
                          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          required
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          placeholder="Postal code"
                          aria-label="Delivery postal code"
                          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Contact phone"
                        aria-label="Delivery phone"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                      />
                      <select
                        value={deliverySlot}
                        onChange={(e) => setDeliverySlot(e.target.value)}
                        aria-label="Delivery time slot"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                      >
                        {(settings?.deliverySlots || ['Tomorrow 8:00 AM - 11:00 AM']).map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                      <select
                        value={deliveryZone}
                        onChange={(e) => setDeliveryZone(e.target.value)}
                        aria-label="Delivery zone"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                      >
                        {(settings?.deliveryZones || ['Central Eco Zone']).map((z) => (
                          <option key={z} value={z}>
                            {z}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                        Payment Option
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {[
                          { id: 'COD', label: 'Cash on Delivery' },
                          { id: 'STRIPE_TEST', label: 'Stripe (Test)' },
                          { id: 'RAZORPAY_TEST', label: 'Razorpay (Test)' },
                          { id: 'WALLET', label: `Wallet (${formatCurrency(user?.walletBalance || 0)})` },
                        ].map((pm) => (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setPaymentMethod(pm.id as any)}
                            className={`px-3 py-2 rounded-xl border font-semibold text-left ${
                              paymentMethod === pm.id
                                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {pm.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-sm">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Subtotal</span>
                        <span className="font-mono-num">{formatCurrency(cartTotals.subtotal)}</span>
                      </div>
                      {cartTotals.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                          <span>Coupon ({cart.couponCode})</span>
                          <span className="font-mono-num">-{formatCurrency(cartTotals.discountAmount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Tax</span>
                        <span className="font-mono-num">{formatCurrency(cartTotals.taxAmount)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Delivery</span>
                        <span className="font-mono-num">
                          {cartTotals.shippingFee === 0 ? 'Free' : formatCurrency(cartTotals.shippingFee)}
                        </span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span>Total</span>
                        <span className="font-mono-num">{formatCurrency(cartTotals.totalAmount)}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={placingOrder}
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
                    >
                      {placingOrder ? 'Placing Eco Order...' : 'Place Order'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* MY ORDERS TAB */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">My Orders ({orders.length})</h2>
                <button
                  type="button"
                  onClick={loadCustomerData}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>

              {loadingData ? (
                <div className="h-32 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
              ) : orders.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-10 text-center">
                  <Truck className="w-10 h-10 mx-auto text-emerald-600/50" />
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                    You have not placed any orders yet.
                  </p>
                </div>
              ) : (
                orders.map((order) => {
                  const stepIdx = ORDER_STEPS.indexOf(order.status as any);
                  return (
                    <div
                      key={order._id}
                      className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                        <div>
                          <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                            {order.orderNumber} · {order.status}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {new Date(order.createdAt).toLocaleString()} · {order.paymentMethod} ({order.paymentStatus}) ·{' '}
                            {order.carbonSavedKg} kg CO2 saved
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-base font-bold text-emerald-700 dark:text-emerald-400 mr-2">
                            {formatCurrency(order.totalAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => downloadOrderInvoice(order)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorder(order._id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                          >
                            Reorder
                          </button>
                          {order.status === 'Placed' && (
                            <button
                              type="button"
                              onClick={() => handleCancelOrder(order._id)}
                              className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Order timeline */}
                      {order.status !== 'Cancelled' && (
                        <div className="grid grid-cols-4 gap-2 text-xs">
                          {ORDER_STEPS.map((st, idx) => {
                            const done = stepIdx >= idx;
                            return (
                              <div key={st} className="space-y-1">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    done ? 'bg-emerald-600' : 'bg-slate-200 dark:bg-slate-700'
                                  }`}
                                />
                                <p
                                  className={`font-medium ${
                                    done
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }`}
                                >
                                  {st}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="space-y-2">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between text-sm">
                            <span className="text-slate-700 dark:text-slate-200">
                              {item.name} × {item.quantity} ({item.unit})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setReviewTarget({ productId: String(item.product), name: item.name })
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                            >
                              <Star className="w-3.5 h-3.5" />
                              Rate & Review
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}

              {reviewTarget && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
                  <form
                    onSubmit={handleSubmitReview}
                    className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111B15] border border-slate-200 dark:border-slate-700 p-6 space-y-4"
                  >
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Review {reviewTarget.name}
                    </h3>
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>
                          {r} Stars
                        </option>
                      ))}
                    </select>
                    <textarea
                      required
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="How was the freshness and eco packaging?"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReviewTarget(null)}
                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Submit Review
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* WISHLIST TAB */}
          {tab === 'wishlist' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Saved Wishlist ({wishlistProducts.length})
              </h2>
              {wishlistProducts.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-10 text-center text-sm text-slate-500">
                  No wishlisted items yet. Tap the heart icon on any grocery item to save it here.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {wishlistProducts.map((p) => (
                    <div key={p._id} className="space-y-2">
                      <ProductCard product={p} onQuickView={setQuickView} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUBSCRIPTIONS TAB */}
          {tab === 'subscriptions' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateSubscription}
                className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4"
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Recurring Eco Deliveries
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Schedule automatic weekly milk, greens, or fruit crates from live catalog items.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <select
                    required
                    value={subProductId}
                    onChange={(e) => setSubProductId(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    <option value="">Select grocery item...</option>
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({formatCurrency(getEffectivePrice(p.price, p.discount))}/{p.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={subQty}
                    onChange={(e) => setSubQty(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <select
                    value={subFreq}
                    onChange={(e) => setSubFreq(e.target.value as any)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="biweekly">Every 2 weeks</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Schedule Recurring Order
                </button>
              </form>

              <div className="space-y-3">
                {(user?.subscriptions || []).length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No active recurring deliveries yet.
                  </p>
                ) : (
                  user!.subscriptions.map((sub) => (
                    <div
                      key={sub._id}
                      className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold text-sm text-slate-900 dark:text-white">
                          {sub.product?.name || 'Grocery Item'} × {sub.quantity}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                          {sub.frequency} · Next delivery {new Date(sub.nextDeliveryDate).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSubscription(sub._id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-xs font-semibold"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* REWARDS & WALLET TAB */}
          {tab === 'rewards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-6 space-y-4">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <Gift className="w-5 h-5" />
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">Green Points & Referrals</h2>
                </div>
                <p className="text-3xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400">
                  {user?.greenPoints || 0} pts
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Share your eco referral code with friends to spread plastic-free shopping:
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 font-mono-num text-sm font-bold text-emerald-800 dark:text-emerald-200">
                    {user?.referralCode || 'GC-MEMBER'}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(user?.referralCode || '');
                      toast.success('Referral code copied.');
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Copy
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-6 space-y-4">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <Wallet className="w-5 h-5" />
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">GreenCart Wallet</h2>
                </div>
                <p className="text-3xl font-extrabold font-mono-num text-slate-900 dark:text-white">
                  {formatCurrency(user?.walletBalance || 0)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Use wallet credit for one-click checkout or receive instant refunds for cancelled prepaid orders.
                </p>
                <div className="flex flex-wrap gap-2">
                  {[15, 25, 50].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleWalletTopUp(amt)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      Add ${amt} (Test)
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PROFILE & ADDRESSES TAB */}
          {tab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleSaveProfile}
                className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Account Profile</h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Phone</label>
                  <input
                    type="tel"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Save Profile
                </button>
              </form>

              <form
                onSubmit={handleChangePassword}
                className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Change Password</h2>
                <input
                  type="password"
                  required
                  value={currPwd}
                  onChange={(e) => setCurrPwd(e.target.value)}
                  placeholder="Current password"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={nextPwd}
                  onChange={(e) => setNextPwd(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-sm font-semibold"
                >
                  Update Password
                </button>
              </form>

              <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  Saved Delivery Addresses
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(user?.addresses || []).map((a, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-xs"
                    >
                      <p className="font-bold text-slate-900 dark:text-white">{a.label}</p>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                        {a.street}, {a.city} {a.postalCode}
                      </p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddAddress} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2">
                  <input
                    type="text"
                    value={newAddrLabel}
                    onChange={(e) => setNewAddrLabel(e.target.value)}
                    placeholder="Label (Home/Work)"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={newAddrStreet}
                    onChange={(e) => setNewAddrStreet(e.target.value)}
                    placeholder="Street address"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={newAddrCity}
                    onChange={(e) => setNewAddrCity(e.target.value)}
                    placeholder="City"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={newAddrPostal}
                      onChange={(e) => setNewAddrPostal(e.target.value)}
                      placeholder="Postal"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Add
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* SUPPORT & FAQ TAB */}
          {tab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSubmitTicket}
                className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-3"
              >
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Raise a Support Ticket</h2>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  <option>Order Issue</option>
                  <option>Freshness Guarantee</option>
                  <option>Packaging Return</option>
                  <option>Billing & Refunds</option>
                </select>
                <textarea
                  required
                  rows={4}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Describe how our team can help..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Submit Ticket
                </button>
              </form>

              <div className="lg:col-span-7 space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  My Tickets ({tickets.length})
                </h2>
                {tickets.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">No support tickets yet.</p>
                ) : (
                  tickets.map((tk) => (
                    <div
                      key={tk._id}
                      className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                          {tk.ticketNumber} · {tk.status}
                        </span>
                        <span className="text-slate-500">{tk.category}</span>
                      </div>
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">{tk.subject}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tk.message}</p>
                      {tk.replies.map((r, i) => (
                        <div key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 text-xs">
                          <span className="font-semibold">{r.senderName} ({r.senderRole}):</span> {r.message}
                        </div>
                      ))}
                      {tk.status !== 'Resolved' && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={replyDrafts[tk._id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [tk._id]: e.target.value }))
                            }
                            placeholder="Add follow-up message..."
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleTicketReply(tk._id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                          >
                            Reply
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <ProductQuickView product={quickView} onClose={() => setQuickView(null)} />
    </div>
  );
}
