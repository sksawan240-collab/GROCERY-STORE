import React from 'react';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CartDrawer, Footer, Header } from './components/Layout';
import { StoreProvider, useStore } from './context/StoreContext';
import { AdminDashboard } from './pages/AdminDashboard';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { StoreManagerDashboard } from './pages/StoreManagerDashboard';
import type { UserRole } from './types';

function hasDashboardAccess(userRole: UserRole, requiredRole: UserRole): boolean {
  if (userRole === 'admin') return true;
  if (userRole === 'store_manager') return requiredRole === 'store_manager' || requiredRole === 'customer';
  return requiredRole === 'customer';
}

function ProtectedRoute({
  requiredRole,
  children,
}: {
  requiredRole: UserRole;
  children: React.ReactElement;
}) {
  const { user } = useStore();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!hasDashboardAccess(user.role, requiredRole)) {
    const fallback =
      user.role === 'store_manager' ? '/manager' : '/customer';
    return <Navigate to={fallback} replace />;
  }
  return children;
}

function AppShell() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF7] dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 transition-colors">
      <Header />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager"
            element={
              <ProtectedRoute requiredRole="store_manager">
                <StoreManagerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer"
            element={
              <ProtectedRoute requiredRole="customer">
                <CustomerDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Footer />
      <CartDrawer />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3200,
          style: {
            borderRadius: '14px',
            fontSize: '13px',
          },
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </BrowserRouter>
  );
}
