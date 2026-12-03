import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Check,
  Download,
  Kanban,
  LayoutDashboard,
  MessageSquare,
  Package,
  RefreshCw,
  Save,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { api, downloadOrderInvoice, extractErrorMessage, formatCurrency } from '../lib/api';
import type { InventoryLog, Order, OrderStatus, Product, Review, SupportTicket } from '../types';

type ManagerTab = 'overview' | 'products' | 'orders' | 'kanban' | 'inventory' | 'queries';

const KANBAN_COLUMNS: OrderStatus[] = ['Placed', 'Packed', 'Out for Delivery', 'Delivered'];

export function StoreManagerDashboard() {
  const { user, refreshCatalog } = useStore();
  const [tab, setTab] = useState<ManagerTab>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [expiring, setExpiring] = useState<Product[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Product quick-edit drafts (strictly price, discount, stock, isActive)
  const [edits, setEdits] = useState<
    Record<string, { price: string; discount: string; stock: string; isActive: boolean }>
  >({});

  // Inventory form
  const [invProductId, setInvProductId] = useState('');
  const [invType, setInvType] = useState<'stock_in' | 'stock_out' | 'wastage' | 'restock_request'>('stock_in');
  const [invQty, setInvQty] = useState(10);
  const [invReason, setInvReason] = useState('');

  // Order staff drafts
  const [staffDrafts, setStaffDrafts] = useState<Record<string, string>>({});

  // Reply drafts
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [reviewReplies, setReviewReplies] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, ordRes, invRes, tickRes, revRes, anaRes] = await Promise.all([
        api.get('/products?includeInactive=true'),
        api.get('/orders'),
        api.get('/inventory'),
        api.get('/tickets'),
        api.get('/reviews?all=true'),
        api.get('/analytics/dashboard?days=14'),
      ]);
      const prods: Product[] = prodRes.data.products || [];
      setProducts(prods);
      const draftMap: Record<string, any> = {};
      prods.forEach((p) => {
        draftMap[p._id] = {
          price: String(p.price),
          discount: String(p.discount),
          stock: String(p.stock),
          isActive: p.isActive,
        };
      });
      setEdits(draftMap);

      setOrders(ordRes.data.orders || []);
      setLogs(invRes.data.logs || []);
      setLowStock(invRes.data.lowStockProducts || []);
      setExpiring(invRes.data.expiringProducts || []);
      setTickets(tickRes.data.tickets || []);
      setReviews(revRes.data.reviews || []);
      setAnalytics(anaRes.data || null);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load Store Manager data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveProductUpdate = async (productId: string) => {
    const draft = edits[productId];
    if (!draft) return;
    try {
      await api.put(`/products/${productId}`, {
        price: Number(draft.price),
        discount: Number(draft.discount),
        stock: Number(draft.stock),
        isActive: draft.isActive,
      });
      toast.success('Stock & pricing updated live.');
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Update failed.'));
    }
  };

  const handleOrderUpdate = async (orderId: string, patch: Record<string, unknown>) => {
    try {
      await api.put(`/orders/${orderId}/status`, patch);
      toast.success('Order updated.');
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update order.'));
    }
  };

  const handleInventorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invProductId) return;
    try {
      const res = await api.post('/inventory', {
        productId: invProductId,
        type: invType,
        quantity: invQty,
        reason: invReason,
      });
      toast.success(res.data.message || 'Inventory log saved.');
      setInvReason('');
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Inventory update failed.'));
    }
  };

  const handleReplyTicket = async (ticketId: string) => {
    const message = (ticketReplies[ticketId] || '').trim();
    if (!message) return;
    try {
      await api.post(`/tickets/${ticketId}/reply`, { message });
      setTicketReplies((p) => ({ ...p, [ticketId]: '' }));
      toast.success('Reply sent to customer.');
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Reply failed.'));
    }
  };

  const handleReplyReview = async (reviewId: string) => {
    const text = (reviewReplies[reviewId] || '').trim();
    if (!text) return;
    try {
      await api.put(`/reviews/${reviewId}/reply`, { text });
      setReviewReplies((p) => ({ ...p, [reviewId]: '' }));
      toast.success('Review reply published.');
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Reply failed.'));
    }
  };

  const navItems: Array<{ id: ManagerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Stock & Pricing', icon: Package },
    { id: 'orders', label: 'Order Processing', icon: Truck },
    { id: 'kanban', label: 'Delivery Board', icon: Kanban },
    { id: 'inventory', label: 'Inventory & Wastage', icon: Boxes },
    { id: 'queries', label: 'Queries & Reviews', icon: MessageSquare },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <aside className="lg:w-64 shrink-0">
          <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 sticky top-20 space-y-4">
            <div className="pb-3 border-b border-slate-100 dark:border-emerald-200/10">
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">Store Operations</p>
              <h1 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white truncate">
                {user?.name}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                {user?.role.replace('_', ' ')}
              </p>
            </div>

            <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tab === item.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>

            {user?.role === 'admin' && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-400">Switch View</p>
                <Link
                  to="/admin"
                  className="block px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  Back to Admin Dashboard
                </Link>
                <Link
                  to="/customer"
                  className="block px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  Customer Shop View
                </Link>
              </div>
            )}
          </div>
        </aside>

        {/* Main */}
        <section className="flex-1 min-w-0 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Store Manager Console
            </h2>
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Live Data
            </button>
          </div>

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Today's Orders", value: analytics?.kpis?.todaysOrders ?? 0 },
                  { label: 'Pending Packing', value: analytics?.kpis?.pendingOrders ?? 0 },
                  { label: 'Low-Stock Alerts', value: lowStock.length },
                  { label: '14-Day Revenue', value: formatCurrency(analytics?.kpis?.totalRevenue ?? 0) },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                    <p className="mt-1 text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
                      {k.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-600" />
                  Daily Sales Trend
                </h3>
                {(analytics?.salesSeries || []).length === 0 ? (
                  <p className="mt-6 text-sm text-slate-500 dark:text-slate-400 text-center py-8">
                    Revenue chart populates automatically as customers complete orders.
                  </p>
                ) : (
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.salesSeries}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="revenue" fill="#16A34A" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRODUCTS (UPDATE PRICE/STOCK/STATUS ONLY — NO CREATE, NO DELETE) */}
          {tab === 'products' && (
            <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Manage Existing Groceries ({products.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                    Store Managers can update price, discount, stock, and availability. Creating or deleting groceries is Admin-only.
                  </p>
                </div>
              </div>

              {products.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No products in catalog yet. An Administrator must create products first.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                        <th className="py-2.5 pr-3">Product</th>
                        <th className="py-2.5 px-2">Price ($)</th>
                        <th className="py-2.5 px-2">Discount (%)</th>
                        <th className="py-2.5 px-2">Stock</th>
                        <th className="py-2.5 px-2">Status</th>
                        <th className="py-2.5 pl-2 text-right">Save</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {products.map((p) => {
                        const d = edits[p._id] || {
                          price: String(p.price),
                          discount: String(p.discount),
                          stock: String(p.stock),
                          isActive: p.isActive,
                        };
                        return (
                          <tr key={p._id}>
                            <td className="py-3 pr-3">
                              <p className="font-semibold text-slate-900 dark:text-white">{p.name}</p>
                              <p className="text-xs text-slate-500">{p.unit}</p>
                            </td>
                            <td className="py-3 px-2">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                value={d.price}
                                onChange={(e) =>
                                  setEdits((prev) => ({
                                    ...prev,
                                    [p._id]: { ...d, price: e.target.value },
                                  }))
                                }
                                className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
                              />
                            </td>
                            <td className="py-3 px-2">
                              <input
                                type="number"
                                min={0}
                                max={90}
                                value={d.discount}
                                onChange={(e) =>
                                  setEdits((prev) => ({
                                    ...prev,
                                    [p._id]: { ...d, discount: e.target.value },
                                  }))
                                }
                                className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
                              />
                            </td>
                            <td className="py-3 px-2">
                              <input
                                type="number"
                                min={0}
                                value={d.stock}
                                onChange={(e) =>
                                  setEdits((prev) => ({
                                    ...prev,
                                    [p._id]: { ...d, stock: e.target.value },
                                  }))
                                }
                                className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
                              />
                            </td>
                            <td className="py-3 px-2">
                              <label className="inline-flex items-center gap-1.5 text-xs">
                                <input
                                  type="checkbox"
                                  checked={d.isActive}
                                  onChange={(e) =>
                                    setEdits((prev) => ({
                                      ...prev,
                                      [p._id]: { ...d, isActive: e.target.checked },
                                    }))
                                  }
                                />
                                {d.isActive ? 'Active' : 'Hidden'}
                              </label>
                            </td>
                            <td className="py-3 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleSaveProductUpdate(p._id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                <Save className="w-3.5 h-3.5" />
                                Save
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ORDER PROCESSING */}
          {tab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-10 text-center text-sm text-slate-500">
                  No customer orders yet.
                </div>
              ) : (
                orders.map((ord) => (
                  <div
                    key={ord._id}
                    className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                        {ord.orderNumber} · {formatCurrency(ord.totalAmount)} · {ord.status}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {ord.user?.name || 'Customer'} · {ord.deliverySlot} · {ord.deliveryAddress.city}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                        {ord.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={staffDrafts[ord._id] ?? ord.assignedStaff ?? ''}
                        onChange={(e) =>
                          setStaffDrafts((p) => ({ ...p, [ord._id]: e.target.value }))
                        }
                        placeholder="Delivery staff"
                        className="w-36 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      />
                      <select
                        value={ord.status}
                        onChange={(e) =>
                          handleOrderUpdate(ord._id, {
                            status: e.target.value,
                            assignedStaff: staffDrafts[ord._id] ?? ord.assignedStaff,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                      >
                        {['Placed', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled'].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => downloadOrderInvoice(ord)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Slip
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* KANBAN DELIVERY BOARD */}
          {tab === 'kanban' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {KANBAN_COLUMNS.map((col, colIdx) => {
                const colOrders = orders.filter((o) => o.status === col);
                const nextStatus = KANBAN_COLUMNS[colIdx + 1];
                return (
                  <div
                    key={col}
                    className="rounded-2xl bg-slate-100/80 dark:bg-[#101913] border border-emerald-950/10 dark:border-emerald-200/10 p-3 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 px-1">
                      <span>{col}</span>
                      <span className="font-mono-num">{colOrders.length}</span>
                    </div>
                    {colOrders.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">Empty</p>
                    ) : (
                      colOrders.map((o) => (
                        <div
                          key={o._id}
                          className="rounded-xl bg-white dark:bg-[#15221A] border border-slate-200/70 dark:border-slate-800 p-3 space-y-2"
                        >
                          <p className="font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                            {o.orderNumber}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {o.user?.name} · {formatCurrency(o.totalAmount)}
                          </p>
                          <p className="text-[11px] text-slate-500">{o.deliveryZone}</p>
                          {nextStatus && (
                            <button
                              type="button"
                              onClick={() => handleOrderUpdate(o._id, { status: nextStatus })}
                              className="w-full py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Move to {nextStatus}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* INVENTORY & WASTAGE */}
          {tab === 'inventory' && (
            <div className="space-y-6">
              <form
                onSubmit={handleInventorySubmit}
                className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-5 space-y-4"
              >
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Record Stock Movement / Wastage / Restock Request
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <select
                    required
                    value={invProductId}
                    onChange={(e) => setInvProductId(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    <option value="">Select grocery...</option>
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} (Stock: {p.stock} {p.unit})
                      </option>
                    ))}
                  </select>
                  <select
                    value={invType}
                    onChange={(e) => setInvType(e.target.value as any)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    <option value="stock_in">Stock In</option>
                    <option value="stock_out">Stock Out</option>
                    <option value="wastage">Wastage Log</option>
                    <option value="restock_request">Restock Request to Admin</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    required
                    value={invQty}
                    onChange={(e) => setInvQty(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={invReason}
                    onChange={(e) => setInvReason(e.target.value)}
                    placeholder="Reason or supplier batch notes..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                  >
                    Record
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4">
                  <h4 className="text-sm font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Low-Stock Items ({lowStock.length})
                  </h4>
                  <div className="mt-3 space-y-2 text-xs">
                    {lowStock.length === 0 ? (
                      <p className="text-slate-500">All items above threshold.</p>
                    ) : (
                      lowStock.map((p) => (
                        <div key={p._id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                          <span className="font-medium">{p.name}</span>
                          <span className="font-mono-num text-rose-600 font-bold">
                            {p.stock} {p.unit}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Expiring Within 14 Days ({expiring.length})
                  </h4>
                  <div className="mt-3 space-y-2 text-xs">
                    {expiring.length === 0 ? (
                      <p className="text-slate-500">No items nearing expiry.</p>
                    ) : (
                      expiring.map((p) => (
                        <div key={p._id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                          <span>{p.name}</span>
                          <span className="font-mono-num text-amber-600">
                            {p.expiryDate ? new Date(p.expiryDate).toLocaleDateString() : '-'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Recent Inventory History</h4>
                <div className="mt-3 space-y-2 text-xs">
                  {logs.slice(0, 15).map((l) => (
                    <div key={l._id} className="flex flex-wrap justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                      <span>
                        <strong>{l.product?.name || 'Product'}</strong> · {l.type.replace('_', ' ')} ({l.quantity})
                      </span>
                      <span className="text-slate-500">
                        {l.performedByName} · {l.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CUSTOMER QUERIES & REVIEWS */}
          {tab === 'queries' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Support Tickets ({tickets.length})
                </h3>
                {tickets.map((tk) => (
                  <div
                    key={tk._id}
                    className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold">{tk.ticketNumber}</span>
                      <select
                        value={tk.status}
                        onChange={async (e) => {
                          await api.put(`/tickets/${tk._id}/status`, { status: e.target.value });
                          toast.success('Ticket status updated.');
                          loadAll();
                        }}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      >
                        <option>Open</option>
                        <option>In Progress</option>
                        <option>Resolved</option>
                      </select>
                    </div>
                    <p className="font-semibold text-sm">{tk.subject}</p>
                    <p className="text-xs text-slate-500">{tk.userName}: {tk.message}</p>
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={ticketReplies[tk._id] || ''}
                        onChange={(e) =>
                          setTicketReplies((p) => ({ ...p, [tk._id]: e.target.value }))
                        }
                        placeholder="Write reply..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleReplyTicket(tk._id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Product Reviews ({reviews.length})
                </h3>
                {reviews.map((rev) => (
                  <div
                    key={rev._id}
                    className="rounded-2xl bg-white dark:bg-[#121D16] border border-emerald-950/10 dark:border-emerald-200/10 p-4 space-y-2"
                  >
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold">{rev.userName}</span>
                      <span className="font-mono-num text-amber-600">{rev.rating}/5 ★</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{rev.comment}</p>
                    {rev.reply?.text ? (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Replied: {rev.reply.text}
                      </p>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={reviewReplies[rev._id] || ''}
                          onChange={(e) =>
                            setReviewReplies((p) => ({ ...p, [rev._id]: e.target.value }))
                          }
                          placeholder="Reply publicly to review..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplyReview(rev._id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Reply
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
