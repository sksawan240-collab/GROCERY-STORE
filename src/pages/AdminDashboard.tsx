import {
  Activity,
  BarChart3,
  Boxes,
  Check,
  Download,
  Edit3,
  FolderTree,
  LayoutDashboard,
  Mail,
  PackagePlus,
  Plus,
  RefreshCw,
  Settings,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { api, ASSETS, downloadOrderInvoice, extractErrorMessage, formatCurrency } from '../lib/api';
import type {
  AuditLog,
  Category,
  Coupon,
  InventoryLog,
  Order,
  Product,
  Review,
  StoreSettings,
  SupportTicket,
} from '../types';

type AdminTab =
  | 'overview'
  | 'groceries'
  | 'categories'
  | 'users'
  | 'orders'
  | 'inventory'
  | 'coupons'
  | 'engagement'
  | 'settings'
  | 'audit';

const ECO_BADGE_OPTIONS = [
  'Organic',
  'Plastic-free packaging',
  'Locally sourced',
  'Carbon saved',
];

const PIE_COLORS = ['#16A34A', '#65A30D', '#0EA5E9', '#D97706', '#EA580C', '#EF4444', '#0891B2'];

export function AdminDashboard() {
  const { user, refreshCatalog } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [rangeDays, setRangeDays] = useState(30);
  const [loading, setLoading] = useState(true);

  const [analytics, setAnalytics] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [managers, setManagers] = useState<any[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [invLogs, setInvLogs] = useState<InventoryLog[]>([]);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [settingsForm, setSettingsForm] = useState<StoreSettings | null>(null);

  // Create / Edit Grocery Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCategory, setPCategory] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pDiscount, setPDiscount] = useState('0');
  const [pUnit, setPUnit] = useState('kg');
  const [pStock, setPStock] = useState('25');
  const [pLowStock, setPLowStock] = useState('10');
  const [pCarbon, setPCarbon] = useState('0.45');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pExpiry, setPExpiry] = useState('');
  const [pTags, setPTags] = useState('');
  const [pBadges, setPBadges] = useState<string[]>(['Organic', 'Plastic-free packaging']);
  const [pFeatured, setPFeatured] = useState(true);
  const [pDeal, setPDeal] = useState(false);
  const [pActive, setPActive] = useState(true);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  // CSV Bulk Import modal
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'name,description,category,price,discount,unit,stock,ecoBadges,tags\n'
  );

  // Category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catColor, setCatColor] = useState('#16A34A');
  const [catIcon, setCatIcon] = useState('Leaf');

  // Create Store Manager form
  const [mgrName, setMgrName] = useState('');
  const [mgrEmail, setMgrEmail] = useState('');
  const [mgrPhone, setMgrPhone] = useState('');
  const [mgrPassword, setMgrPassword] = useState('');

  // Coupon form
  const [cpCode, setCpCode] = useState('');
  const [cpDesc, setCpDesc] = useState('');
  const [cpType, setCpType] = useState<'percentage' | 'fixed'>('percentage');
  const [cpVal, setCpVal] = useState('10');
  const [cpMin, setCpMin] = useState('20');
  const [cpFlash, setCpFlash] = useState(false);

  // Order filter
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        anaRes,
        prodRes,
        catRes,
        usersRes,
        mgrRes,
        ordRes,
        invRes,
        cpRes,
        revRes,
        newsRes,
        tickRes,
        auditRes,
        setRes,
      ] = await Promise.all([
        api.get(`/analytics/dashboard?days=${rangeDays}`),
        api.get('/products?includeInactive=true'),
        api.get('/categories'),
        api.get('/users'),
        api.get('/managers'),
        api.get('/orders'),
        api.get('/inventory'),
        api.get('/coupons'),
        api.get('/reviews?all=true'),
        api.get('/newsletter'),
        api.get('/tickets'),
        api.get('/audit-logs'),
        api.get('/settings'),
      ]);

      setAnalytics(anaRes.data);
      setProducts(prodRes.data.products || []);
      const cats: Category[] = catRes.data.categories || [];
      setCategories(cats);
      if (!pCategory && cats[0]) setPCategory(cats[0]._id);
      setUsersList(usersRes.data.users || []);
      setManagers(mgrRes.data.managers || []);
      setOrders(ordRes.data.orders || []);
      setInvLogs(invRes.data.logs || []);
      setLowStock(invRes.data.lowStockProducts || []);
      setCoupons(cpRes.data.coupons || []);
      setReviews(revRes.data.reviews || []);
      setSubscribers(newsRes.data.subscribers || []);
      setTickets(tickRes.data.tickets || []);
      setAuditLogs(auditRes.data.logs || []);
      setSettingsForm(setRes.data.settings || null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load Admin dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [rangeDays]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateProduct = () => {
    setEditingProduct(null);
    setPName('');
    setPDesc('');
    setPCategory(categories[0]?._id || '');
    setPPrice('');
    setPDiscount('0');
    setPUnit('kg');
    setPStock('30');
    setPLowStock('10');
    setPCarbon('0.45');
    setPImageUrl('');
    setPExpiry('');
    setPTags('');
    setPBadges(['Organic', 'Plastic-free packaging']);
    setPFeatured(true);
    setPDeal(false);
    setPActive(true);
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setPName(p.name);
    setPDesc(p.description);
    setPCategory(typeof p.category === 'object' ? p.category._id : p.category);
    setPPrice(String(p.price));
    setPDiscount(String(p.discount));
    setPUnit(p.unit);
    setPStock(String(p.stock));
    setPLowStock(String(p.lowStockThreshold || 10));
    setPCarbon(String(p.carbonSavedKg || 0.45));
    setPImageUrl(p.images?.[0] || '');
    setPExpiry(p.expiryDate ? new Date(p.expiryDate).toISOString().slice(0, 10) : '');
    setPTags((p.tags || []).join(', '));
    setPBadges(p.ecoBadges || []);
    setPFeatured(p.isFeatured);
    setPDeal(p.isDealOfTheDay);
    setPActive(p.isActive);
    setProductModalOpen(true);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post('/products/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPImageUrl(res.data.url);
      toast.success('Image uploaded.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Image upload failed.'));
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        name: pName.trim(),
        description: pDesc.trim(),
        category: pCategory,
        price: Number(pPrice),
        discount: Number(pDiscount) || 0,
        unit: pUnit,
        stock: Number(pStock) || 0,
        lowStockThreshold: Number(pLowStock) || 10,
        carbonSavedKg: Number(pCarbon) || 0.45,
        images: pImageUrl.trim() ? [pImageUrl.trim()] : [],
        ecoBadges: pBadges,
        expiryDate: pExpiry || null,
        tags: pTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        isFeatured: pFeatured,
        isDealOfTheDay: pDeal,
        isActive: pActive,
      };

      if (editingProduct) {
        await api.put(`/products/${editingProduct._id}`, payload);
        toast.success('Grocery product updated live.');
      } else {
        await api.post('/products', payload);
        toast.success('New grocery created and synced live to storefront & customers!');
      }

      setProductModalOpen(false);
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not save grocery product.'));
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    try {
      await api.delete(`/products/${id}`);
      toast.success(`Deleted ${name}`);
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed.'));
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/products/export/csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'greencart-products.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Export failed.'));
    }
  };

  const handleBulkImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/products/bulk-import', { csv: csvText });
      toast.success(res.data.message || 'CSV imported.');
      setCsvModalOpen(false);
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'CSV import failed.'));
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/categories', {
        name: catName,
        description: catDesc,
        color: catColor,
        icon: catIcon,
      });
      toast.success('Category added.');
      setCatName('');
      setCatDesc('');
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to create category.'));
    }
  };

  const handleCreateManager = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/managers', {
        name: mgrName,
        email: mgrEmail,
        phone: mgrPhone,
        password: mgrPassword,
      });
      toast.success('Store Manager account created.');
      setMgrName('');
      setMgrEmail('');
      setMgrPhone('');
      setMgrPassword('');
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to create store manager.'));
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/coupons', {
        code: cpCode,
        description: cpDesc,
        discountType: cpType,
        discountValue: Number(cpVal),
        minOrderAmount: Number(cpMin) || 0,
        isFlashSale: cpFlash,
      });
      toast.success('Coupon created.');
      setCpCode('');
      setCpDesc('');
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to create coupon.'));
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    try {
      await api.put('/settings', settingsForm);
      toast.success('Store settings saved.');
      await refreshCatalog();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save settings.'));
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: LayoutDashboard },
    { id: 'groceries', label: 'Grocery Products', icon: PackagePlus },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'users', label: 'Users & Managers', icon: Users },
    { id: 'orders', label: 'Orders & Delivery', icon: ShoppingCart },
    { id: 'inventory', label: 'Inventory & Restock', icon: Boxes },
    { id: 'coupons', label: 'Coupons & Offers', icon: Tag },
    { id: 'engagement', label: 'Reviews & Newsletter', icon: Mail },
    { id: 'settings', label: 'Store Settings', icon: Settings },
    { id: 'audit', label: 'Audit Logs', icon: Activity },
  ];

  const filteredOrders =
    orderStatusFilter === 'all' ? orders : orders.filter((o) => o.status === orderStatusFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <aside className="lg:w-64 shrink-0">
          <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 sticky top-20 space-y-4">
            <div className="pb-3 border-b border-slate-100 dark:border-emerald-200/10">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Administrator Control
              </p>
              <h1 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white truncate">
                {user?.name}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
            </div>

            <nav aria-label="Admin dashboard navigation" className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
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

            {/* Admin inherits ALL views */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-400">Switch Workspace View</p>
              <Link
                to="/manager"
                className="block px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100"
              >
                Open Store Manager View
              </Link>
              <Link
                to="/customer"
                className="block px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-200"
              >
                Open Customer Shop View
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <section className="flex-1 min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {navItems.find((i) => i.id === tab)?.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time MongoDB management · Changes broadcast immediately to storefront & dashboards
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Grocery
              </button>
              <button
                type="button"
                onClick={loadAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Sync
              </button>
            </div>
          </div>

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="flex items-center justify-end gap-2 text-xs">
                <span>Report window:</span>
                {[7, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setRangeDays(d)}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${
                      rangeDays === d
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-[#121D16] border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {[
                  { label: 'Revenue', value: formatCurrency(analytics?.kpis?.totalRevenue ?? 0) },
                  { label: 'Orders', value: analytics?.kpis?.totalOrders ?? 0 },
                  { label: 'Customers', value: analytics?.kpis?.totalCustomers ?? 0 },
                  { label: 'Products', value: analytics?.kpis?.totalProducts ?? 0 },
                  { label: 'Low Stock', value: analytics?.kpis?.lowStockCount ?? 0 },
                  { label: 'CO2 Saved', value: `${analytics?.kpis?.totalCarbonSavedKg ?? 0} kg` },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                    <p className="mt-1 text-xl font-bold font-mono-num text-slate-900 dark:text-white">
                      {k.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-600" />
                    Revenue Over Time
                  </h3>
                  {(analytics?.salesSeries || []).length === 0 ? (
                    <p className="py-12 text-center text-sm text-slate-500">
                      Orders placed by customers will plot live here.
                    </p>
                  ) : (
                    <div className="mt-4 h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={analytics.salesSeries}>
                          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="#16A34A"
                            fill="#16A34A"
                            fillOpacity={0.18}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Catalog by Category
                  </h3>
                  {(analytics?.categoryBreakdown || []).length === 0 ? (
                    <p className="py-12 text-center text-sm text-slate-500">
                      Add groceries to view category distribution.
                    </p>
                  ) : (
                    <div className="mt-4 h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analytics.categoryBreakdown}
                            dataKey="products"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={80}
                            label
                          >
                            {analytics.categoryBreakdown.map((entry: any, idx: number) => (
                              <Cell key={entry.name} fill={entry.color || PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Orders</h3>
                  <div className="mt-3 space-y-2 text-xs">
                    {(analytics?.recentOrders || []).length === 0 ? (
                      <p className="text-slate-500">No orders placed yet.</p>
                    ) : (
                      analytics.recentOrders.map((o: any) => (
                        <div key={o._id} className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                          <span>
                            <strong className="font-mono-num">{o.orderNumber}</strong> · {o.user?.name}
                          </span>
                          <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(o.totalAmount)} ({o.status})
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Live Activity Feed</h3>
                  <div className="mt-3 space-y-2 text-xs">
                    {(analytics?.recentAudit || []).length === 0 ? (
                      <p className="text-slate-500">Admin actions will appear here.</p>
                    ) : (
                      analytics.recentAudit.slice(0, 8).map((log: AuditLog) => (
                        <div key={log._id} className="py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <p className="font-medium text-slate-800 dark:text-slate-200">{log.details}</p>
                          <p className="text-[11px] text-slate-500">
                            {log.actorName} ({log.actorRole}) · {new Date(log.createdAt).toLocaleTimeString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* GROCERY MANAGEMENT (ADMIN ONLY CREATE/EDIT/DELETE) */}
          {tab === 'groceries' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {products.length} grocery item{products.length === 1 ? '' : 's'} in MongoDB. Creating an item immediately updates Home & Customer Shop.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCsvModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={openCreateProduct}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" />
                    Create Grocery
                  </button>
                </div>
              </div>

              {products.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-10 text-center">
                  <PackagePlus className="w-10 h-10 mx-auto text-emerald-600/60" />
                  <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                    No groceries created yet
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Click &ldquo;Create Grocery&rdquo; to publish your first real product to MongoDB.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                        <th className="p-3.5">Product</th>
                        <th className="p-3.5">Category</th>
                        <th className="p-3.5 text-right">Price</th>
                        <th className="p-3.5 text-right">Stock</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {products.map((p) => (
                        <tr key={p._id}>
                          <td className="p-3.5">
                            <p className="font-semibold text-slate-900 dark:text-white">{p.name}</p>
                            <p className="text-xs text-slate-500">
                              {p.unit} · {p.ecoBadges.slice(0, 2).join(', ')}
                            </p>
                          </td>
                          <td className="p-3.5 text-xs text-slate-600 dark:text-slate-300">
                            {typeof p.category === 'object' ? p.category?.name : 'Category'}
                          </td>
                          <td className="p-3.5 text-right font-mono-num">
                            {formatCurrency(p.price)}
                            {p.discount > 0 && (
                              <span className="ml-1 text-xs text-amber-600">(-{p.discount}%)</span>
                            )}
                          </td>
                          <td className="p-3.5 text-right font-mono-num font-semibold">
                            {p.stock}
                          </td>
                          <td className="p-3.5 text-xs">
                            {p.isActive ? 'Active' : 'Inactive'}
                            {p.isDealOfTheDay ? ' · Deal' : ''}
                          </td>
                          <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Edit ${p.name}`}
                              onClick={() => openEditProduct(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${p.name}`}
                              onClick={() => handleDeleteProduct(p._id, p.name)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-xs font-semibold"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* CATEGORIES CRUD */}
          {tab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateCategory}
                className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-3 h-fit"
              >
                <h3 className="text-base font-bold">Add Category</h3>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category name (e.g. Herbs)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={catIcon}
                    onChange={(e) => setCatIcon(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    {['Leaf', 'Apple', 'Carrot', 'Milk', 'Croissant', 'Wheat', 'Coffee', 'Cookie', 'Sprout', 'Sparkles'].map((ic) => (
                      <option key={ic} value={ic}>{ic}</option>
                    ))}
                  </select>
                  <input
                    type="color"
                    value={catColor}
                    onChange={(e) => setCatColor(e.target.value)}
                    aria-label="Category color"
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-1"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Create Category
                </button>
              </form>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.map((c) => (
                  <div
                    key={c._id}
                    className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                        <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: c.color }} />
                        {c.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{c.description}</p>
                      <p className="mt-1.5 text-xs font-mono-num text-emerald-700 dark:text-emerald-400">
                        {c.productCount ?? 0} product(s)
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete category ${c.name}`}
                      onClick={async () => {
                        try {
                          await api.delete(`/categories/${c._id}`);
                          toast.success('Category deleted.');
                          await Promise.all([loadAll(), refreshCatalog()]);
                        } catch (err) {
                          toast.error(extractErrorMessage(err, 'Cannot delete category.'));
                        }
                      }}
                      className="text-rose-500 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* USERS & STORE MANAGERS */}
          {tab === 'users' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateManager}
                className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold">Create Store Manager Account</h3>
                  <p className="text-xs text-slate-500">
                    Store Managers cannot self-register. Create their credentials here.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={mgrName}
                    onChange={(e) => setMgrName(e.target.value)}
                    placeholder="Manager full name"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={mgrEmail}
                    onChange={(e) => setMgrEmail(e.target.value)}
                    placeholder="manager@greencart.eco"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <input
                    type="tel"
                    value={mgrPhone}
                    onChange={(e) => setMgrPhone(e.target.value)}
                    placeholder="Phone"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={mgrPassword}
                    onChange={(e) => setMgrPassword(e.target.value)}
                    placeholder="Initial password"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Create Store Manager
                </button>
              </form>

              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-3">
                <h3 className="text-base font-bold">Store Managers ({managers.length})</h3>
                {managers.length === 0 ? (
                  <p className="text-xs text-slate-500">No store managers created yet.</p>
                ) : (
                  managers.map((m) => (
                    <div key={m._id} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
                      <div>
                        <p className="font-semibold">{m.name}</p>
                        <p className="text-xs text-slate-500">{m.email} · {m.isActive ? 'Active' : 'Deactivated'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.put(`/managers/${m._id}`, { isActive: !m.isActive });
                          toast.success('Manager status updated.');
                          loadAll();
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        {m.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-3">
                <h3 className="text-base font-bold">All Accounts ({usersList.length})</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2">Name</th>
                        <th className="py-2">Email</th>
                        <th className="py-2">Role</th>
                        <th className="py-2">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {usersList.map((u) => (
                        <tr key={u._id}>
                          <td className="py-2.5 font-semibold">{u.name}</td>
                          <td className="py-2.5">{u.email}</td>
                          <td className="py-2.5 capitalize">{u.role.replace('_', ' ')}</td>
                          <td className="py-2.5">{u.isBlocked ? 'Blocked' : 'Active'}</td>
                          <td className="py-2.5 text-right space-x-2">
                            {u.role !== 'admin' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.put(`/users/${u._id}/block`, { isBlocked: !u.isBlocked });
                                    toast.success(u.isBlocked ? 'User unblocked.' : 'User blocked.');
                                    loadAll();
                                  }}
                                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-semibold"
                                >
                                  {u.isBlocked ? 'Unblock' : 'Block'}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.delete(`/users/${u._id}`);
                                    toast.success('User deleted.');
                                    loadAll();
                                  }}
                                  className="px-2.5 py-1 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-600 font-semibold"
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ORDERS MANAGEMENT */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {['all', 'Placed', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      orderStatusFilter === st
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-[#121D16] border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {st === 'all' ? 'All Orders' : st}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No matching orders.</p>
              ) : (
                filteredOrders.map((ord) => (
                  <div
                    key={ord._id}
                    className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono-num text-sm font-bold">
                        {ord.orderNumber} · {formatCurrency(ord.totalAmount)} · {ord.paymentStatus}
                      </p>
                      <p className="text-xs text-slate-500">
                        {ord.user?.name} ({ord.user?.email}) · {ord.deliverySlot} · {ord.deliveryZone}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ord.status}
                        onChange={async (e) => {
                          await api.put(`/orders/${ord._id}/status`, { status: e.target.value });
                          toast.success('Order status updated.');
                          loadAll();
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                      >
                        {['Placed', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      {ord.paymentStatus !== 'Refunded' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.put(`/orders/${ord._id}/status`, {
                              paymentStatus: 'Refunded',
                              refundReason: 'Admin refunded',
                            });
                            toast.success('Order marked Refunded.');
                            loadAll();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-semibold"
                        >
                          Refund
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => downloadOrderInvoice(ord)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        Invoice
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* INVENTORY & RESTOCK APPROVALS */}
          {tab === 'inventory' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                <h3 className="text-base font-bold">Low-Stock Alerts ({lowStock.length})</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {lowStock.length === 0 ? (
                    <p className="text-slate-500">All products are sufficiently stocked.</p>
                  ) : (
                    lowStock.map((p) => (
                      <div key={p._id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                        <span className="font-semibold">{p.name}</span>
                        <span className="font-mono-num text-rose-600 font-bold">
                          {p.stock} {p.unit} (threshold: {p.lowStockThreshold})
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                <h3 className="text-base font-bold">Inventory Ledger & Restock Requests</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {invLogs.map((l) => (
                    <div key={l._id} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-800">
                      <span>
                        <strong>{l.product?.name || 'Product'}</strong> · {l.type} ({l.quantity}) · {l.reason}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500">{l.performedByName} · {l.status}</span>
                        {l.type === 'restock_request' && l.status === 'pending' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.put(`/inventory/${l._id}/approve`);
                              toast.success('Restock approved and added to stock.');
                              await Promise.all([loadAll(), refreshCatalog()]);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                          >
                            <Check className="w-3 h-3" />
                            Approve
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* COUPONS & OFFERS */}
          {tab === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateCoupon}
                className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-3 h-fit"
              >
                <h3 className="text-base font-bold">Create Discount Coupon</h3>
                <input
                  type="text"
                  required
                  value={cpCode}
                  onChange={(e) => setCpCode(e.target.value.toUpperCase())}
                  placeholder="Code (e.g. GREEN15)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num uppercase"
                />
                <input
                  type="text"
                  value={cpDesc}
                  onChange={(e) => setCpDesc(e.target.value)}
                  placeholder="Description"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={cpType}
                    onChange={(e) => setCpType(e.target.value as any)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    <option value="percentage">% Off</option>
                    <option value="fixed">$ Fixed</option>
                  </select>
                  <input
                    type="number"
                    required
                    min={1}
                    value={cpVal}
                    onChange={(e) => setCpVal(e.target.value)}
                    placeholder="Value"
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                  />
                  <input
                    type="number"
                    min={0}
                    value={cpMin}
                    onChange={(e) => setCpMin(e.target.value)}
                    placeholder="Min $"
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={cpFlash}
                    onChange={(e) => setCpFlash(e.target.checked)}
                  />
                  Highlight as Flash Sale
                </label>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Create Coupon
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {coupons.length === 0 ? (
                  <p className="text-sm text-slate-500">No coupons created yet.</p>
                ) : (
                  coupons.map((c) => (
                    <div
                      key={c._id}
                      className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-mono-num font-bold text-sm text-emerald-700 dark:text-emerald-400">
                          {c.code} · {c.discountType === 'percentage' ? `${c.discountValue}%` : formatCurrency(c.discountValue)} off
                        </p>
                        <p className="text-xs text-slate-500">
                          Min {formatCurrency(c.minOrderAmount)} · Used {c.usedCount}/{c.usageLimit}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.delete(`/coupons/${c._id}`);
                          toast.success('Coupon removed.');
                          loadAll();
                        }}
                        className="text-rose-500 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* REVIEWS, NEWSLETTER & SUPPORT */}
          {tab === 'engagement' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-3">
                <h3 className="text-sm font-bold">Newsletter Subscribers ({subscribers.length})</h3>
                {subscribers.length === 0 ? (
                  <p className="text-xs text-slate-500">No subscribers yet.</p>
                ) : (
                  subscribers.map((s) => (
                    <p key={s._id} className="text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                      {s.email}
                    </p>
                  ))
                )}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-3">
                <h3 className="text-sm font-bold">Reviews Moderation ({reviews.length})</h3>
                {reviews.map((r) => (
                  <div key={r._id} className="py-2 border-b border-slate-100 dark:border-slate-800 text-xs flex justify-between gap-2">
                    <div>
                      <p className="font-semibold">{r.userName} ({r.rating}★)</p>
                      <p className="text-slate-600 dark:text-slate-300">{r.comment}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.delete(`/reviews/${r._id}`);
                        toast.success('Review deleted.');
                        loadAll();
                      }}
                      className="text-rose-500 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-3">
                <h3 className="text-sm font-bold">Support Tickets ({tickets.length})</h3>
                {tickets.map((tk) => (
                  <div key={tk._id} className="py-2 border-b border-slate-100 dark:border-slate-800 text-xs">
                    <p className="font-semibold">{tk.ticketNumber} · {tk.subject}</p>
                    <p className="text-slate-500">{tk.userName} · {tk.status}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STORE SETTINGS & BANNERS */}
          {tab === 'settings' && settingsForm && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Store Name</label>
                  <input
                    type="text"
                    value={settingsForm.storeName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, storeName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={settingsForm.contactEmail}
                    onChange={(e) => setSettingsForm({ ...settingsForm, contactEmail: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Hero Banner Headline</label>
                  <input
                    type="text"
                    value={settingsForm.heroBannerHeadline}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroBannerHeadline: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Hero Subtext</label>
                  <input
                    type="text"
                    value={settingsForm.heroBannerSubtext}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroBannerSubtext: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tax Rate (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={settingsForm.taxRate}
                    onChange={(e) => setSettingsForm({ ...settingsForm, taxRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Shipping Fee ($) / Free Threshold ($)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="0.01"
                      value={settingsForm.shippingFee}
                      onChange={(e) => setSettingsForm({ ...settingsForm, shippingFee: Number(e.target.value) })}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                    />
                    <input
                      type="number"
                      step="1"
                      value={settingsForm.freeShippingThreshold}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, freeShippingThreshold: Number(e.target.value) })
                      }
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                    />
                  </div>
                </div>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
              >
                Save Store Settings
              </button>
            </form>
          )}

          {/* AUDIT LOGS */}
          {tab === 'audit' && (
            <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
              <div className="space-y-2 text-xs">
                {auditLogs.length === 0 ? (
                  <p className="text-slate-500">No audit entries yet.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log._id} className="flex flex-wrap justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-800">
                      <span>
                        <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
                          {log.action}
                        </strong>{' '}
                        · {log.details}
                      </span>
                      <span className="text-slate-500">
                        {log.actorName} ({log.actorRole}) · {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* CREATE / EDIT GROCERY MODAL (ADMIN ONLY) */}
      {productModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Edit grocery product' : 'Create grocery product'}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111B15] border border-slate-200 dark:border-emerald-200/15 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingProduct ? 'Edit Grocery Product' : 'Create New Grocery Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-name" className="block text-xs font-semibold mb-1">Product Name</label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Organic Heirloom Tomatoes"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-semibold mb-1">Category</label>
                <select
                  id="prod-cat"
                  required
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="prod-desc" className="block text-xs font-semibold mb-1">Description</label>
              <textarea
                id="prod-desc"
                required
                rows={2}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Vine-ripened heirloom tomatoes harvested locally without synthetic pesticides."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="prod-price" className="block text-xs font-semibold mb-1">Price ($)</label>
                <input
                  id="prod-price"
                  type="number"
                  step="0.01"
                  min={0.01}
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                />
              </div>
              <div>
                <label htmlFor="prod-discount" className="block text-xs font-semibold mb-1">Discount (%)</label>
                <input
                  id="prod-discount"
                  type="number"
                  min={0}
                  max={90}
                  value={pDiscount}
                  onChange={(e) => setPDiscount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                />
              </div>
              <div>
                <label htmlFor="prod-unit" className="block text-xs font-semibold mb-1">Unit</label>
                <select
                  id="prod-unit"
                  value={pUnit}
                  onChange={(e) => setPUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {['kg', '500g', 'litre', '500ml', 'pack', 'dozen', 'piece'].map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prod-stock" className="block text-xs font-semibold mb-1">Stock</label>
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  required
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                />
              </div>
            </div>

            {/* Image Upload (Multer) + URL fallback + Studio Preset */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold">Product Image (Upload file or enter URL)</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageFileUpload}
                  className="text-xs"
                />
                {uploadingImg && <span className="text-xs text-emerald-600">Uploading...</span>}
              </div>
              <input
                type="text"
                value={pImageUrl}
                onChange={(e) => setPImageUrl(e.target.value)}
                placeholder="/uploads/... or https://..."
                aria-label="Product image URL"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPImageUrl(ASSETS.vegetablesShowcase)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium"
                >
                  Use Fresh Vegetables Photo
                </button>
                <button
                  type="button"
                  onClick={() => setPImageUrl(ASSETS.fruitsShowcase)}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-medium"
                >
                  Use Orchard Fruits Photo
                </button>
              </div>
              {pImageUrl && (
                <img
                  src={pImageUrl}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  className="h-28 w-40 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                />
              )}
            </div>

            {/* Eco Badges & Extra Meta */}
            <div className="space-y-2">
              <p className="text-xs font-semibold">Eco Badges</p>
              <div className="flex flex-wrap gap-3 text-xs">
                {ECO_BADGE_OPTIONS.map((b) => (
                  <label key={b} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pBadges.includes(b)}
                      onChange={(e) =>
                        setPBadges((prev) =>
                          e.target.checked ? [...prev, b] : prev.filter((item) => item !== b)
                        )
                      }
                    />
                    {b}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">CO2 Saved (kg/unit)</label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  value={pCarbon}
                  onChange={(e) => setPCarbon(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={pExpiry}
                  onChange={(e) => setPExpiry(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={pTags}
                  onChange={(e) => setPTags(e.target.value)}
                  placeholder="fresh, seasonal, farm"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-medium">
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={pFeatured} onChange={(e) => setPFeatured(e.target.checked)} />
                Featured on Home
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={pDeal} onChange={(e) => setPDeal(e.target.checked)} />
                Deal of the Day
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={pActive} onChange={(e) => setPActive(e.target.checked)} />
                Active & Visible
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                {savingProduct ? 'Publishing...' : editingProduct ? 'Save Changes' : 'Publish Grocery Live'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV BULK IMPORT MODAL */}
      {csvModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bulk import groceries CSV"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleBulkImportCsv}
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#111B15] border border-slate-200 dark:border-slate-700 p-6 space-y-4"
          >
            <h3 className="text-base font-bold">Bulk Import Groceries (CSV)</h3>
            <p className="text-xs text-slate-500">
              Header: name,description,category,price,discount,unit,stock,ecoBadges,tags (separate multiple ecoBadges with |)
            </p>
            <textarea
              rows={7}
              required
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCsvModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                Import Rows
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
