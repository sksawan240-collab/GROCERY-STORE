import {
  Apple,
  Carrot,
  Eye,
  EyeOff,
  KeyRound,
  Leaf,
  ShieldCheck,
  ShoppingCart,
  Unlock,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { api, ASSETS, extractErrorMessage } from '../lib/api';
import type { User } from '../types';

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // First-run Admin Setup state (only shown when DB has no Admin and ADMIN_PASSWORD env is unset)
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [showAdminSetup, setShowAdminSetup] = useState(false);
  const [adminName, setAdminName] = useState('GreenCart Admin');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Forgot Password OTP Flow
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [previewOtp, setPreviewOtp] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Access Granted full-screen overlay state
  const [grantedUser, setGrantedUser] = useState<User | null>(null);

  useEffect(() => {
    api
      .get('/auth/setup-status')
      .then((res) => {
        if (res.data?.needsAdminSetup) {
          setNeedsAdminSetup(true);
        }
      })
      .catch(() => {});
  }, []);

  const triggerAccessGranted = (token: string, loggedInUser: User) => {
    setSession(token, loggedInUser);
    setGrantedUser(loggedInUser);
    const target =
      loggedInUser.role === 'admin'
        ? '/admin'
        : loggedInUser.role === 'store_manager'
          ? '/manager'
          : '/customer';
    setTimeout(() => {
      navigate(target, { replace: true });
    }, 2100);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', {
        email: email.trim(),
        password,
        rememberMe,
      });
      triggerAccessGranted(res.data.token, res.data.user);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Invalid email or password.');
      setErrorMsg(msg);
      toast.error(msg);
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await api.post('/auth/bootstrap-admin', {
        name: adminName.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
      });
      toast.success('Admin account initialized.');
      setNeedsAdminSetup(false);
      triggerAccessGranted(res.data.token, res.data.user);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to initialize admin account.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/forgot-password', { email: forgotEmail.trim() });
      setOtpSent(true);
      if (res.data?.previewOtp) {
        setPreviewOtp(res.data.previewOtp);
      }
      toast.success(res.data.message || 'Reset OTP sent.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to request reset OTP.'));
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/reset-password', {
        email: forgotEmail.trim(),
        otp: otpCode.trim(),
        newPassword,
      });
      toast.success(res.data.message || 'Password reset complete.');
      setForgotOpen(false);
      setOtpSent(false);
      setPreviewOtp('');
      setOtpCode('');
      setNewPassword('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Password reset failed.'));
    }
  };

  return (
    <main className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 overflow-hidden">
      <img
        src={ASSETS.authBackdrop}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover scale-105 blur-[3px]"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/60 via-teal-950/45 to-emerald-900/50" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className={`relative z-10 w-full max-w-md rounded-2xl bg-white/90 dark:bg-[#0D1A12]/90 backdrop-blur-xl border border-white/50 dark:border-emerald-300/20 shadow-2xl p-6 sm:p-8 ${
          shake ? 'animate-shake' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              All Roles · Customer, Store Manager & Admin
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {showAdminSetup ? 'First-Run Admin Setup' : 'Sign In to GreenCart'}
            </h1>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-lime-500 text-white flex items-center justify-center shadow-md shrink-0">
            <Leaf className="w-5 h-5" />
          </span>
        </div>

        {needsAdminSetup && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
            <span>No administrator has been configured yet. Claim the one-time Admin account now.</span>
            <button
              type="button"
              onClick={() => {
                setShowAdminSetup((v) => !v);
                setErrorMsg('');
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold whitespace-nowrap shrink-0"
            >
              {showAdminSetup ? 'Back to Sign In' : 'Setup Admin'}
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/50 text-xs font-medium text-rose-700 dark:text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        {showAdminSetup && needsAdminSetup ? (
          <form onSubmit={handleBootstrapAdmin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Admin Full Name
              </label>
              <input
                id="admin-name"
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@greencart.eco"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="admin-pwd" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Admin Password (min 8 chars)
              </label>
              <input
                id="admin-pwd"
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Choose a strong password"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors"
            >
              {loading ? 'Initializing Admin...' : 'Initialize Admin Account'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPwd((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Remember session
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-md transition-colors"
            >
              {loading ? 'Verifying credentials...' : 'Sign In'}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-300">
          New customer?{' '}
          <Link to="/register" className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
            Register here
          </Link>
        </p>
      </motion.div>

      {/* FORGOT PASSWORD MODAL */}
      {forgotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reset password"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111B15] border border-slate-200 dark:border-emerald-200/15 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-emerald-600" />
                Reset Password
              </h2>
              <button
                type="button"
                onClick={() => {
                  setForgotOpen(false);
                  setOtpSent(false);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            {!otpSent ? (
              <form onSubmit={handleForgotRequest} className="mt-4 space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Enter your registered email to receive a 6-digit password reset OTP.
                </p>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Send Reset OTP
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
                {previewOtp && (
                  <p className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-xs text-emerald-800 dark:text-emerald-200 font-mono-num">
                    Dev preview OTP (no SMTP configured): <strong>{previewOtp}</strong>
                  </p>
                )}
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit OTP"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white font-mono-num"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                >
                  Confirm New Password
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* FULL-SCREEN ACCESS GRANTED ANIMATION */}
      <AnimatePresence>
        {grantedUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-gradient-to-br from-[#0A2918] via-[#0F3D24] to-[#14532D] flex items-center justify-center p-6 text-white overflow-hidden"
          >
            <motion.div
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="max-w-md w-full text-center bg-white/10 backdrop-blur-xl border border-emerald-300/25 rounded-3xl p-8 shadow-2xl"
            >
              <div className="relative flex items-center justify-center">
                <motion.div
                  initial={{ scale: 0.5, rotate: -15 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 220 }}
                  className="w-20 h-20 rounded-2xl bg-gradient-to-br from-lime-400 to-emerald-400 text-emerald-950 flex items-center justify-center shadow-lg"
                >
                  <ShieldCheck className="w-10 h-10" />
                </motion.div>
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.25 }}
                  className="absolute -top-2 right-[30%] w-8 h-8 rounded-full bg-amber-400 text-emerald-950 flex items-center justify-center"
                >
                  <Unlock className="w-4 h-4" />
                </motion.div>
              </div>

              {/* Rolling delivery cart track */}
              <div className="mt-6 relative h-10 overflow-hidden border-b border-emerald-300/30">
                <motion.div
                  initial={{ x: -160 }}
                  animate={{ x: 180 }}
                  transition={{ duration: 1.8, ease: 'easeInOut' }}
                  className="inline-flex items-center gap-1.5 text-lime-300"
                >
                  <Apple className="w-4 h-4 text-rose-300" />
                  <Carrot className="w-4 h-4 text-amber-300" />
                  <ShoppingCart className="w-6 h-6" />
                </motion.div>
              </div>

              <h2 className="mt-5 text-2xl font-extrabold">
                Access Granted. Welcome back, {grantedUser.name}!
              </h2>
              <p className="mt-2 text-sm text-emerald-200 capitalize">
                Role verified: {grantedUser.role.replace('_', ' ')}
              </p>
              <p className="mt-5 text-xs font-medium text-lime-300">
                Redirecting to your dashboard...
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 2, ease: 'linear' }}
                  className="h-full bg-lime-400"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
