# GreenCart — Eco-Friendly Online Grocery Portal

Full-stack online grocery portal built with React, Vite, TypeScript, Tailwind CSS, Express, Mongoose, and MongoDB.

## Architecture
- `/server` — Express REST API, Mongoose models (`User`, `Product`, `Category`, `Cart`, `Order`, `Review`, `Coupon`, `InventoryLog`, `Ticket`, `Newsletter`, `AuditLog`, `StoreSettings`), JWT + bcrypt authentication, role-hierarchy RBAC middleware, Multer image uploads, and SSE live catalog sync (`/api/events`).
- `/src` — React + TypeScript storefront, customer registration & login flows with animations, and role-based dashboards for Admin, Store Manager, and Customer.
- `/server.ts` — Unified full-stack server running Express API and Vite on port `3000`.

## Quick Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   - `MONGODB_URI`: MongoDB Atlas connection string (when omitted in local development, GreenCart starts an automatic local MongoDB engine stored in `.mongo-data`).
   - `JWT_SECRET`: Random 32+ character string for signing access tokens.
   - `ADMIN_EMAIL` & `ADMIN_PASSWORD`: Optional default admin credentials seeded on first server start. If omitted, visit `/login` to claim the one-time First-Run Admin Setup account.
3. Run development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```
5. Run business-logic unit tests:
   ```bash
   npx --yes tsx --test server/utils/businessLogic.test.ts
   ```
