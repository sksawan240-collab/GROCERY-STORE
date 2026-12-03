import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api, extractErrorMessage, setApiAccessToken } from '../lib/api';
import type {
  CartState,
  CartTotals,
  Category,
  Product,
  PublicStats,
  StoreSettings,
  User,
} from '../types';

const DEFAULT_TOTALS: CartTotals = {
  subtotal: 0,
  discountAmount: 0,
  taxAmount: 0,
  shippingFee: 0,
  totalAmount: 0,
  carbonSavedKg: 0,
  greenPointsEarned: 0,
};

const DEFAULT_STATS: PublicStats = {
  totalOrders: 0,
  treesPlanted: 0,
  plasticSavedKg: 0,
  co2ReducedKg: 0,
  activeProducts: 0,
  totalCustomers: 0,
  categoriesCount: 0,
};

interface StoreContextValue {
  user: User | null;
  token: string | null;
  dark: boolean;
  toggleDark: () => void;
  products: Product[];
  categories: Category[];
  publicStats: PublicStats;
  settings: StoreSettings | null;
  loadingCatalog: boolean;
  cart: CartState;
  cartTotals: CartTotals;
  cartCount: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  setSession: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  refreshCart: () => Promise<void>;
  addToCart: (productId: string, quantity?: number) => Promise<boolean>;
  updateCartQty: (productId: string, quantity: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<boolean>;
  clearCart: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [dark, setDark] = useState<boolean>(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [publicStats, setPublicStats] = useState<PublicStats>(DEFAULT_STATS);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);

  const [cart, setCart] = useState<CartState>({ items: [] });
  const [cartTotals, setCartTotals] = useState<CartTotals>(DEFAULT_TOTALS);
  const [cartDrawerOpen, setCartDrawerOpen] = useState<boolean>(false);

  const toggleDark = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [prodRes, catRes, statsRes, settingsRes] = await Promise.all([
        api.get('/products'),
        api.get('/categories'),
        api.get('/analytics/public'),
        api.get('/settings'),
      ]);
      setProducts(prodRes.data.products || []);
      setCategories(catRes.data.categories || []);
      setPublicStats(statsRes.data || DEFAULT_STATS);
      setSettings(settingsRes.data.settings || null);
    } catch (err) {
      console.error('Failed to refresh live catalog:', err);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    if (!token) {
      setCart({ items: [] });
      setCartTotals(DEFAULT_TOTALS);
      return;
    }
    try {
      const res = await api.get('/cart');
      setCart(res.data.cart || { items: [] });
      setCartTotals(res.data.totals || DEFAULT_TOTALS);
    } catch {
      // Ignore transient cart errors
    }
  }, [token]);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
    } catch {
      // Token expired
      setApiAccessToken(null);
      setToken(null);
      setUser(null);
    }
  }, [token]);

  const setSession = useCallback((nextToken: string, nextUser: User) => {
    setApiAccessToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    setApiAccessToken(null);
    setToken(null);
    setUser(null);
    setCart({ items: [] });
    setCartTotals(DEFAULT_TOTALS);
    toast.success('Signed out of GreenCart.');
  }, []);

  // Load initial catalog from MongoDB
  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  // Refresh cart whenever user logs in
  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  // Real-time Server-Sent Events subscription so newly created Admin products appear instantly
  useEffect(() => {
    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/events');
      const handleLiveUpdate = () => {
        refreshCatalog();
      };
      es.addEventListener('product_created', handleLiveUpdate);
      es.addEventListener('product_updated', handleLiveUpdate);
      es.addEventListener('product_deleted', handleLiveUpdate);
      es.addEventListener('category_changed', handleLiveUpdate);
      es.addEventListener('order_changed', handleLiveUpdate);
      es.addEventListener('settings_changed', handleLiveUpdate);
    } catch {
      // EventSource unsupported fallback handled by polling
    }

    const pollTimer = setInterval(() => {
      refreshCatalog();
    }, 15000);

    return () => {
      es?.close();
      clearInterval(pollTimer);
    };
  }, [refreshCatalog]);

  const addToCart = useCallback(
    async (productId: string, quantity = 1): Promise<boolean> => {
      if (!token) {
        toast.error('Please sign in to add groceries to your cart.');
        return false;
      }
      try {
        const res = await api.post('/cart', { productId, quantity });
        setCart(res.data.cart || { items: [] });
        setCartTotals(res.data.totals || DEFAULT_TOTALS);
        toast.success(res.data.message || 'Added to cart.');
        return true;
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Could not add item to cart.'));
        return false;
      }
    },
    [token]
  );

  const updateCartQty = useCallback(
    async (productId: string, quantity: number) => {
      if (!token) return;
      try {
        const res = await api.put(`/cart/${productId}`, { quantity });
        setCart(res.data.cart || { items: [] });
        setCartTotals(res.data.totals || DEFAULT_TOTALS);
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Could not update cart quantity.'));
      }
    },
    [token]
  );

  const applyCoupon = useCallback(
    async (code: string): Promise<boolean> => {
      if (!token) return false;
      try {
        const res = await api.post('/cart/coupon', { code });
        setCart(res.data.cart || { items: [] });
        setCartTotals(res.data.totals || DEFAULT_TOTALS);
        toast.success(res.data.message || 'Coupon updated.');
        return true;
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Invalid coupon code.'));
        return false;
      }
    },
    [token]
  );

  const clearCart = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.delete('/cart');
      setCart(res.data.cart || { items: [] });
      setCartTotals(res.data.totals || DEFAULT_TOTALS);
    } catch {
      // Ignore
    }
  }, [token]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!token || !user) {
        toast.error('Sign in to save items to your wishlist.');
        return;
      }
      try {
        const res = await api.post(`/wishlist/${productId}`);
        setUser((prev) => (prev ? { ...prev, wishlist: res.data.wishlistIds || [] } : prev));
        toast.success(res.data.wishlisted ? 'Saved to wishlist.' : 'Removed from wishlist.');
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Could not update wishlist.'));
      }
    },
    [token, user]
  );

  const isWishlisted = useCallback(
    (productId: string) => Boolean(user?.wishlist?.includes(productId)),
    [user]
  );

  const cartCount = useMemo(
    () => (cart.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0),
    [cart.items]
  );

  const value: StoreContextValue = {
    user,
    token,
    dark,
    toggleDark,
    products,
    categories,
    publicStats,
    settings,
    loadingCatalog,
    cart,
    cartTotals,
    cartCount,
    cartDrawerOpen,
    setCartDrawerOpen,
    setSession,
    logout,
    refreshUser,
    refreshCatalog,
    refreshCart,
    addToCart,
    updateCartQty,
    applyCoupon,
    clearCart,
    toggleWishlist,
    isWishlisted,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
