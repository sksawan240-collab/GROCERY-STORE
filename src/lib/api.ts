import axios from 'axios';
import type { Order } from '../types';

export const ASSETS = {
  heroHarvest: '/src/assets/images/hero_greencart_harvest_1796236537304.jpg',
  authBackdrop: '/src/assets/images/auth_eco_backdrop_1796236537350.jpg',
  ecoMissionFarm: '/src/assets/images/eco_mission_farm_1796236536524.jpg',
  vegetablesShowcase: '/src/assets/images/produce_vegetables_showcase_1796236536746.jpg',
  fruitsShowcase: '/src/assets/images/produce_fruits_showcase_1796236537778.jpg',
};

// In-memory JWT token storage (never stored in localStorage or sessionStorage)
let inMemoryAccessToken: string | null = null;

export function setApiAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getApiAccessToken(): string | null {
  return inMemoryAccessToken;
}

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = err.response?.data?.error || err.response?.data?.message;
    if (typeof serverMsg === 'string' && serverMsg.trim()) {
      return serverMsg;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function formatCurrency(amount: number): string {
  return `$${(Number(amount) || 0).toFixed(2)}`;
}

export function getEffectivePrice(price: number, discount = 0): number {
  const safePrice = Math.max(0, Number(price) || 0);
  const safeDiscount = Math.min(90, Math.max(0, Number(discount) || 0));
  return Number((safePrice * (1 - safeDiscount / 100)).toFixed(2));
}

export function downloadOrderInvoice(order: Order): void {
  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const rowsHtml = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;">${esc(item.name)} (${esc(item.unit)})</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${item.quantity}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">$${getEffectivePrice(item.price, item.discount).toFixed(2)}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">$${(getEffectivePrice(item.price, item.discount) * item.quantity).toFixed(2)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>GreenCart Invoice ${esc(order.orderNumber)}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:720px;margin:32px auto;color:#0f172a;padding:24px;">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #16a34a;padding-bottom:16px;">
    <div>
      <h1 style="margin:0;color:#15803d;">GreenCart</h1>
      <p style="margin:4px 0 0;color:#475569;font-size:13px;">Eco-Friendly Online Grocery Portal · Plastic-Free Packaging</p>
    </div>
    <div style="text-align:right;">
      <h2 style="margin:0;font-size:18px;">Invoice ${esc(order.orderNumber)}</h2>
      <p style="margin:4px 0 0;color:#475569;font-size:13px;">${new Date(order.createdAt).toLocaleString()}</p>
    </div>
  </div>
  <div style="margin:20px 0;display:flex;justify-content:space-between;font-size:14px;">
    <div>
      <strong>Deliver To:</strong><br/>
      ${esc(order.deliveryAddress.street)}<br/>
      ${esc(order.deliveryAddress.city)}, ${esc(order.deliveryAddress.state)} ${esc(order.deliveryAddress.postalCode)}<br/>
      Phone: ${esc(order.deliveryAddress.phone)}
    </div>
    <div style="text-align:right;">
      <strong>Status:</strong> ${esc(order.status)}<br/>
      <strong>Payment:</strong> ${esc(order.paymentMethod)} (${esc(order.paymentStatus)})<br/>
      <strong>Slot:</strong> ${esc(order.deliverySlot)}<br/>
      <strong>Carbon Saved:</strong> ${order.carbonSavedKg} kg CO2
    </div>
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:14px;">
    <thead>
      <tr style="background:#f0fdf4;text-align:left;">
        <th style="padding:10px;border-bottom:1px solid #bbf7d0;">Item</th>
        <th style="padding:10px;border-bottom:1px solid #bbf7d0;text-align:right;">Qty</th>
        <th style="padding:10px;border-bottom:1px solid #bbf7d0;text-align:right;">Unit Price</th>
        <th style="padding:10px;border-bottom:1px solid #bbf7d0;text-align:right;">Line Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="margin-top:20px;margin-left:auto;max-width:280px;font-size:14px;">
    <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Subtotal</span><span>$${order.subtotal.toFixed(2)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:4px 0;color:#15803d;"><span>Discount</span><span>-$${order.discountAmount.toFixed(2)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Tax</span><span>$${order.taxAmount.toFixed(2)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Delivery</span><span>$${order.shippingFee.toFixed(2)}</span></div>
    <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid #0f172a;font-weight:700;font-size:16px;"><span>Total</span><span>$${order.totalAmount.toFixed(2)}</span></div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `GreenCart-Invoice-${order.orderNumber}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
