import { Apple, Carrot, Check, Eye, EyeOff, Leaf, ShoppingBasket } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { api, ASSETS, extractErrorMessage } from '../lib/api';

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 1) return { score: 25, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 50, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 75, label: 'Good', color: 'bg-lime-500' };
  return { score: 100, label: 'Strong', color: 'bg-emerald-500' };
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successName, setSuccessName] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      };
      if (street.trim() && city.trim() && postalCode.trim()) {
        payload.address = {
          street: street.trim(),
          city: city.trim(),
          postalCode: postalCode.trim(),
        };
      }

      await api.post('/auth/register', payload);
      setSuccessName(name.trim());
      setTimeout(() => {
        navigate('/login', { replace: true });
      }, 3000);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Registration failed.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 overflow-hidden">
      {/* Blurred greenhouse photo backdrop */}
      <img
        src={ASSETS.authBackdrop}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover scale-105 blur-[3px]"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/60 via-emerald-900/45 to-amber-950/45" />

      {/* Floating decorative leaves */}
      <Leaf
        aria-hidden="true"
        className="hidden md:block absolute top-14 left-16 w-10 h-10 text-lime-300/40 animate-float-slow"
      />
      <Apple
        aria-hidden="true"
        className="hidden md:block absolute bottom-16 right-20 w-10 h-10 text-amber-300/40 animate-float-gentle"
      />

      {/* Glassmorphism Registration Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-xl rounded-2xl bg-white/88 dark:bg-[#0D1A12]/88 backdrop-blur-xl border border-white/50 dark:border-emerald-300/20 shadow-2xl p-6 sm:p-8"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Customer Registration · GreenCart Portal
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Join the Eco Harvest
            </h1>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-lime-500 text-white flex items-center justify-center shadow-md shrink-0">
            <ShoppingBasket className="w-5 h-5" />
          </span>
        </div>

        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Create your customer account to shop live groceries, track carbon savings, and earn Green Points.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/50 text-xs font-medium text-rose-700 dark:text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Maya Lin"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Phone Number
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 201 9944"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maya@example.com"
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="reg-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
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
              {password && (
                <div className="mt-1.5">
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${strength.color}`}
                      style={{ width: `${strength.score}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Strength: <span className="font-semibold">{strength.label}</span>
                  </p>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Confirm Password
              </label>
              <input
                id="reg-confirm"
                type={showPwd ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Optional Address */}
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Delivery Address (Optional)
            </p>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Street address"
                aria-label="Street address"
                className="sm:col-span-3 px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                aria-label="City"
                className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="Postal code"
                aria-label="Postal code"
                className="px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-md transition-colors"
          >
            {loading ? 'Creating your GreenCart account...' : 'Create Customer Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-300">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>

      {/* FULL-SCREEN REGISTRATION SUCCESS GROCERY ANIMATION */}
      <AnimatePresence>
        {successName && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-gradient-to-br from-emerald-700 via-green-700 to-teal-800 flex items-center justify-center p-6 text-white"
          >
            {/* Falling leaves & produce confetti */}
            {[
              { x: -160, delay: 0.05, Icon: Leaf, color: 'text-lime-300' },
              { x: -80, delay: 0.18, Icon: Apple, color: 'text-rose-300' },
              { x: 90, delay: 0.12, Icon: Carrot, color: 'text-amber-300' },
              { x: 170, delay: 0.25, Icon: Leaf, color: 'text-emerald-200' },
            ].map((item, idx) => (
              <motion.div
                key={idx}
                initial={{ y: -220, x: item.x, opacity: 0, rotate: -30 }}
                animate={{ y: 20, x: item.x * 0.4, opacity: [0, 1, 1, 0], rotate: 45 }}
                transition={{ duration: 1.8, delay: item.delay }}
                className={`absolute ${item.color}`}
              >
                <item.Icon className="w-9 h-9" />
              </motion.div>
            ))}

            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 20 }}
              className="max-w-md w-full text-center bg-white/15 backdrop-blur-xl border border-white/25 rounded-3xl p-8 shadow-2xl"
            >
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.15, type: 'spring' }}
                  className="w-20 h-20 rounded-full bg-lime-400 text-emerald-950 flex items-center justify-center shadow-lg"
                >
                  <Check className="w-10 h-10 stroke-[3]" />
                </motion.div>
                <motion.div
                  initial={{ y: -28, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.35 }}
                  className="absolute -bottom-1 -right-1 w-9 h-9 rounded-xl bg-white text-emerald-700 flex items-center justify-center shadow"
                >
                  <ShoppingBasket className="w-5 h-5" />
                </motion.div>
              </div>

              <h2 className="mt-6 text-2xl font-extrabold">
                Welcome to GreenCart, {successName}!
              </h2>
              <p className="mt-2 text-sm text-emerald-100">
                Registration successful. Your eco basket is ready.
              </p>

              <p className="mt-6 text-xs font-medium text-lime-200">
                Redirecting to login...
              </p>
              <div className="mt-2 h-2 w-full rounded-full bg-white/20 overflow-hidden">
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 2.9, ease: 'linear' }}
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
