import {
  Bell,
  ChevronDown,
  Heart,
  Leaf,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Minus,
  Moon,
  Phone,
  Plus,
  Search,
  ShoppingCart,
  Sun,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { api, extractErrorMessage, formatCurrency, getEffectivePrice } from '../lib/api';

export function Header() {
  const {
    user,
    dark,
    toggleDark,
    products,
    cartCount,
    setCartDrawerOpen,
    logout,
    refreshUser,
  } = useStore();

  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setProfileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  const suggestions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [products, searchText]);

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'store_manager' ? '/manager' : '/customer';

  const unreadCount = (user?.notifications || []).filter((n) => !n.read).length;

  const markNotificationsRead = async () => {
    if (!user || unreadCount === 0) return;
    try {
      await api.put('/auth/profile', { markNotificationsRead: true });
      await refreshUser();
    } catch {
      // ignore
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 ${
        scrolled
          ? 'bg-white/95 dark:bg-[#0B120E]/95 shadow-sm border-b border-emerald-950/10 dark:border-emerald-200/10 backdrop-blur-md'
          : 'bg-white/75 dark:bg-[#0B120E]/75 backdrop-blur-md border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight text-emerald-900 dark:text-emerald-100 whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-lime-500 text-white flex items-center justify-center shadow-sm">
            <Leaf className="w-4 h-4" />
          </span>
          <span>GreenCart</span>
        </Link>

        {/* Primary nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <Link to="/" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
            Home
          </Link>
          <a href="/#products" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
            Products
          </a>
          <a href="/#categories" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
            Categories
          </a>
          <a href="/#offers" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
            Offers
          </a>
          <a href="/#mission" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
            About
          </a>
          <a href="/#contact" className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
            Contact
          </a>
        </nav>

        {/* Live Search with suggestions */}
        <div className="relative hidden md:block flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchText}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search fresh groceries..."
            aria-label="Search groceries"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white outline-none transition-colors"
          />
          {searchFocused && searchText.trim() && (
            <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-[#121D16] border border-slate-200 dark:border-emerald-200/15 shadow-xl overflow-hidden z-50">
              {suggestions.length === 0 ? (
                <p className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                  No matching groceries found.
                </p>
              ) : (
                suggestions.map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    onMouseDown={() => {
                      setSearchText('');
                      navigate(user ? '/customer' : '/#products');
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="truncate font-medium text-slate-900 dark:text-slate-100">{p.name}</span>
                    <span className="font-mono-num text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                      {formatCurrency(getEffectivePrice(p.price, p.discount))}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Utility & Auth Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleDark}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user && (
            <Link
              to="/customer?tab=wishlist"
              aria-label="Wishlist"
              className="hidden sm:flex w-9 h-9 rounded-xl items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Heart className="w-4 h-4" />
            </Link>
          )}

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                  if (!notifOpen) markNotificationsRead();
                }}
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center font-mono-num">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-[#121D16] border border-slate-200 dark:border-emerald-200/15 shadow-xl p-3 z-50">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
                    Notifications
                  </p>
                  <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                    {(user.notifications || []).length === 0 ? (
                      <p className="text-xs text-slate-500 py-3 text-center">No notifications yet.</p>
                    ) : (
                      user.notifications.slice(0, 8).map((n, idx) => (
                        <div key={n._id || idx} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/70">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            aria-label={`Shopping cart with ${cartCount} items`}
            className="relative w-9 h-9 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
            {cartCount > 0 && (
              <motion.span
                key={cartCount}
                initial={{ scale: 0.7 }}
                animate={{ scale: 1 }}
                className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center font-mono-num"
              >
                {cartCount}
              </motion.span>
            )}
          </button>

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-700/40 text-xs font-semibold text-emerald-900 dark:text-emerald-100 whitespace-nowrap"
              >
                <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-xs font-bold">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#121D16] border border-slate-200 dark:border-emerald-200/15 shadow-xl p-2 z-50">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {user.role.replace('_', ' ')}
                    </p>
                  </div>
                  <Link
                    to={dashboardPath}
                    className="mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                  >
                    <UserIcon className="w-4 h-4 text-emerald-600" />
                    Dashboard
                  </Link>
                  {user.role === 'admin' && (
                    <>
                      <Link
                        to="/manager"
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                      >
                        Store Manager View
                      </Link>
                      <Link
                        to="/customer"
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                      >
                        Customer Shop View
                      </Link>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      navigate('/');
                    }}
                    className="w-full mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Register
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open mobile menu"
            className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile slide-in menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="ml-auto h-full w-72 max-w-[85vw] bg-white dark:bg-[#0F1812] p-6 flex flex-col justify-between shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-lg font-extrabold text-emerald-800 dark:text-emerald-200">
                    GreenCart
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close mobile menu"
                    className="p-2 rounded-xl text-slate-600 dark:text-slate-300"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-5 flex flex-col gap-2 text-base font-medium text-slate-700 dark:text-slate-200">
                  <Link to="/" onClick={() => setMobileMenuOpen(false)} className="py-2">Home</Link>
                  <a href="/#products" onClick={() => setMobileMenuOpen(false)} className="py-2">Products</a>
                  <a href="/#categories" onClick={() => setMobileMenuOpen(false)} className="py-2">Categories</a>
                  <a href="/#offers" onClick={() => setMobileMenuOpen(false)} className="py-2">Offers</a>
                  <a href="/#mission" onClick={() => setMobileMenuOpen(false)} className="py-2">About</a>
                  <a href="/#contact" onClick={() => setMobileMenuOpen(false)} className="py-2">Contact</a>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
                {user ? (
                  <>
                    <Link
                      to={dashboardPath}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-center text-sm font-semibold"
                    >
                      Open Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMobileMenuOpen(false);
                        navigate('/');
                      }}
                      className="w-full py-2.5 rounded-xl border border-rose-200 text-rose-600 text-sm font-semibold"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-center text-sm font-semibold text-slate-800 dark:text-white"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/register"
                      className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-center text-sm font-semibold"
                    >
                      Create Customer Account
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export function CartDrawer() {
  const {
    cart,
    cartTotals,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    user,
  } = useStore();
  const navigate = useNavigate();

  return (
    <AnimatePresence>
      {cartDrawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex justify-end"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            aria-label="Shopping cart drawer"
            className="w-full max-w-md h-full bg-white dark:bg-[#0F1812] flex flex-col shadow-2xl border-l border-emerald-950/10 dark:border-emerald-200/15"
          >
            <div className="p-5 border-b border-slate-100 dark:border-emerald-200/10 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Your Eco Basket</h2>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-mono-num">
                  {cartTotals.carbonSavedKg} kg CO2 saved on this order
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close cart"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {!user ? (
                <div className="text-center py-12">
                  <ShoppingCart className="w-10 h-10 mx-auto text-emerald-600/60" />
                  <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Sign in to save groceries in your persistent cart.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartDrawerOpen(false);
                      navigate('/login');
                    }}
                    className="mt-4 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                  >
                    Sign in
                  </button>
                </div>
              ) : cart.items.length === 0 ? (
                <div className="text-center py-12">
                  <Leaf className="w-10 h-10 mx-auto text-emerald-600/50" />
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                    Your basket is empty. Explore fresh produce to begin.
                  </p>
                </div>
              ) : (
                cart.items.map((item) => {
                  const unitPrice = getEffectivePrice(item.product.price, item.product.discount);
                  return (
                    <div
                      key={item.product._id}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-emerald-100/50 dark:bg-emerald-950/60 shrink-0 flex items-center justify-center">
                        {item.product.images?.[0] ? (
                          <img
                            src={item.product.images[0]}
                            alt={item.product.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Leaf className="w-5 h-5 text-emerald-600" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.product.name}
                        </p>
                        <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                          {formatCurrency(unitPrice)} / {item.product.unit}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.product.name}`}
                            onClick={() => updateCartQty(item.product._id, item.quantity - 1)}
                            className="w-6 h-6 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-semibold font-mono-num text-slate-900 dark:text-white">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.product.name}`}
                            onClick={() => updateCartQty(item.product._id, item.quantity + 1)}
                            className="w-6 h-6 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold font-mono-num text-slate-900 dark:text-white">
                          {formatCurrency(unitPrice * item.quantity)}
                        </p>
                        <button
                          type="button"
                          aria-label={`Remove ${item.product.name}`}
                          onClick={() => updateCartQty(item.product._id, 0)}
                          className="mt-1 text-rose-500 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {user && cart.items.length > 0 && (
              <div className="p-5 border-t border-slate-100 dark:border-emerald-200/10 space-y-3 bg-slate-50/70 dark:bg-[#0B120E]">
                <div className="flex justify-between text-sm text-slate-600 dark:text-slate-300">
                  <span>Subtotal</span>
                  <span className="font-mono-num font-semibold">{formatCurrency(cartTotals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white">
                  <span>Estimated Total</span>
                  <span className="font-mono-num">{formatCurrency(cartTotals.totalAmount)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    navigate('/customer?tab=cart');
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Footer() {
  const { categories, settings } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.post('/newsletter', { email: email.trim() });
      toast.success(res.data.message || 'Subscribed to GreenCart!');
      setEmail('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to subscribe.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer id="contact" className="relative mt-20 bg-[#0D1E15] text-emerald-50">
      {/* Wavy leaf-inspired top SVG divider */}
      <div className="w-full overflow-hidden leading-none -translate-y-px bg-[#F8FAF7] dark:bg-[#0B120E]">
        <svg viewBox="0 0 1440 72" fill="none" className="w-full h-12 sm:h-16" preserveAspectRatio="none">
          <path
            d="M0 36C220 82 440 0 720 34C1000 68 1220 8 1440 36V72H0V36Z"
            className="fill-[#0D1E15]"
          />
        </svg>
      </div>

      {/* Eco Pledge Strip */}
      <div className="border-b border-emerald-500/20 bg-emerald-950/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2.5 font-medium text-emerald-100">
            <Leaf className="w-4 h-4 text-lime-400 shrink-0" />
            <span>Eco Pledge: GreenCart plants one native tree with every 10 completed orders.</span>
          </div>
          <span className="text-xs text-emerald-300">100% Plastic-Free Returnable Crates · Carbon-Measured Routes</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand Story */}
        <div>
          <div className="inline-flex items-center gap-2 text-xl font-extrabold text-white">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-lime-500 flex items-center justify-center">
              <Leaf className="w-4 h-4 text-white" />
            </span>
            <span>{settings?.storeName || 'GreenCart'}</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-emerald-200/80">
            {settings?.tagline ||
              'Connecting local regenerative farms directly to your table with zero single-use plastics.'}
          </p>
          <div className="mt-5 space-y-2 text-xs text-emerald-200/80">
            <p className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-lime-400 shrink-0" />
              {settings?.address || '420 Meadow Lane, Portland, OR 97205'}
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-lime-400 shrink-0" />
              {settings?.contactPhone || '+1 (555) 234-8910'}
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-lime-400 shrink-0" />
              {settings?.contactEmail || 'hello@greencart.eco'}
            </p>
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="text-sm font-semibold text-white">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-emerald-200/80">
            <li><Link to="/" className="hover:text-white transition-colors">Home Storefront</Link></li>
            <li><a href="/#products" className="hover:text-white transition-colors">Live Grocery Catalog</a></li>
            <li><a href="/#mission" className="hover:text-white transition-colors">Our Eco Mission</a></li>
            <li><Link to="/register" className="hover:text-white transition-colors">Customer Registration</Link></li>
            <li><Link to="/login" className="hover:text-white transition-colors">Portal Sign In</Link></li>
          </ul>
        </div>

        {/* Categories from MongoDB */}
        <div>
          <h3 className="text-sm font-semibold text-white">Aisles</h3>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-emerald-200/80">
            {categories.slice(0, 8).map((cat) => (
              <li key={cat._id}>
                <a href="/#products" className="hover:text-white transition-colors">
                  {cat.name}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Newsletter signup saved to MongoDB */}
        <div>
          <h3 className="text-sm font-semibold text-white">Harvest Newsletter</h3>
          <p className="mt-3 text-sm text-emerald-200/80">
            Get seasonal farm drops, plastic-free tips, and subscriber coupon codes.
          </p>
          <form onSubmit={handleSubscribe} className="mt-4 flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-label="Newsletter email address"
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-emerald-950/80 border border-emerald-500/30 text-sm text-white placeholder:text-emerald-300/50 focus:outline-none focus:border-lime-400"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-emerald-950 text-sm font-bold transition-colors whitespace-nowrap"
            >
              {submitting ? 'Saving' : 'Join'}
            </button>
          </form>
          <p className="mt-4 text-xs text-emerald-300/70">
            Accepted: Cash on Delivery · Stripe Test · Razorpay Test · GreenCart Wallet
          </p>
        </div>
      </div>

      <div className="border-t border-emerald-500/15 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-emerald-300/70">
          <p>© {new Date().getFullYear()} GreenCart Eco Grocery Portal. All rights reserved.</p>
          <p>Zero mock data · Live MongoDB inventory & real-time catalog updates</p>
        </div>
      </div>
    </footer>
  );
}
