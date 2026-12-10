import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types/kasit';

export const LoginPage: React.FC = () => {
  const { lang, user, navigate, setAuth, logout, apiFetch, notify } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [twoFactorPreview, setTwoFactorPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // First-run Super Admin setup/claim state
  const [requiresAdminClaim, setRequiresAdminClaim] = useState(false);
  const [claimEmail, setClaimEmail] = useState('');
  const [claimUsername, setClaimUsername] = useState('');
  const [claimFullName, setClaimFullName] = useState('');
  const [claimPassword, setClaimPassword] = useState('');

  useEffect(() => {
    fetch('/api/v1/auth/bootstrap-status')
      .then((r) => r.json())
      .then((d) => {
        if (d.requiresAdminClaim) setRequiresAdminClaim(true);
      })
      .catch(() => {});
  }, []);

  if (user) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4 text-center">
          <h1 className="text-lg font-bold">
            {lang === 'fa' ? `شما با حساب @${user.username} وارد شده‌اید` : `Signed in as @${user.username}`}
          </h1>
          <p className="text-xs text-slate-500">
            {user.fullName} · {user.email}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(`/u/${user.username}`)}
              className="flex-1 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
            >
              {lang === 'fa' ? 'ورود به پنل اختصاصی من' : 'Open My Personal Panel'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold text-[#EF4444]"
            >
              {lang === 'fa' ? 'خروج و تغییر حساب' : 'Sign Out / Switch'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, otpCode: otpCode || undefined }),
      });
      const data = await res.json();
      if (res.status === 202 && data.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        if (data.devPreviewCode) setTwoFactorPreview(data.devPreviewCode);
        notify(
          lang === 'fa'
            ? 'کد تأیید دومرحله‌ای صادر شد.'
            : 'Two-factor code required.',
          'info'
        );
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }
      setAuth(data.token, data.user as UserAccount);
      notify(lang === 'fa' ? 'ورود با موفقیت انجام شد.' : 'Signed in successfully.', 'success');
      navigate(`/u/${(data.user as UserAccount).username}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Login error', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: UserAccount }>('/api/v1/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({
          email: claimEmail,
          username: claimUsername,
          fullName: claimFullName,
          password: claimPassword,
        }),
      });
      setAuth(data.token, data.user);
      notify(
        lang === 'fa'
          ? 'حساب مدیر ارشد سیستم (Super Admin) با موفقیت ایجاد و فعال شد.'
          : 'Super Admin account claimed successfully.',
        'success'
      );
      navigate('/app/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Setup error', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12 space-y-6">
      {requiresAdminClaim && (
        <div className="rounded-2xl border border-[#22C6A3]/50 bg-white dark:bg-[#141F32] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#0D9488] dark:text-[#22C6A3] text-sm font-bold">
            <ShieldCheck className="w-5 h-5" />
            <span>
              {lang === 'fa'
                ? 'راه‌اندازی اولیه: ثبت مدیر ارشد (Super Admin)'
                : 'First-Run Setup: Claim Super Admin'}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {lang === 'fa'
              ? 'هیچ حساب مدیری در دیتابیس ثبت نشده است (فاقد رمز پیش‌فرض ناامن). برای مدیریت کل سیستم، اولین حساب Super Admin را با رمز عبور دلخواه ایجاد کنید.'
              : 'No administrator exists yet. Create the initial Super Admin account with your own strong password.'}
          </p>
          <form onSubmit={handleClaimAdmin} className="space-y-3">
            <input
              type="text"
              required
              value={claimFullName}
              onChange={(e) => setClaimFullName(e.target.value)}
              placeholder={lang === 'fa' ? 'نام کامل مدیر' : 'Full Name'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={claimUsername}
                onChange={(e) => setClaimUsername(e.target.value)}
                placeholder={lang === 'fa' ? 'نام کاربری' : 'Username'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
              />
              <input
                type="email"
                required
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder={lang === 'fa' ? 'ایمیل' : 'Email'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
              />
            </div>
            <input
              type="password"
              required
              minLength={8}
              value={claimPassword}
              onChange={(e) => setClaimPassword(e.target.value)}
              placeholder={lang === 'fa' ? 'رمز عبور قوی (حداقل ۸ کاراکتر)' : 'Strong password (min 8 chars)'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
            >
              {lang === 'fa' ? 'ایجاد حساب مدیر ارشد و ورود' : 'Create Super Admin & Sign In'}
            </button>
          </form>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-[#38BDF8]" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'ورود به کاسیت استریم' : 'Sign In to Kasit Stream'}
          </h1>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'fa' ? 'ایمیل، شماره موبایل یا نام کاربری' : 'Email, Mobile, or Username'}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'fa' ? 'رمز عبور' : 'Password'}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>

          {requiresTwoFactor && (
            <div className="space-y-2">
              {twoFactorPreview && (
                <div className="p-2.5 rounded-lg bg-[#38BDF8]/10 border border-[#38BDF8]/30 text-xs font-mono">
                  Dev Preview 2FA Code: <strong>{twoFactorPreview}</strong>
                </div>
              )}
              <label className="block text-xs font-medium mb-1.5 text-[#38BDF8]">
                {lang === 'fa' ? 'کد احراز هویت دومرحله‌ای (2FA)' : 'Two-Factor OTP Code'}
              </label>
              <input
                type="text"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#38BDF8] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold disabled:opacity-60"
          >
            {loading
              ? lang === 'fa'
                ? 'در حال بررسی...'
                : 'Signing in...'
              : lang === 'fa'
              ? 'ورود به پنل'
              : 'Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-[#23334E] flex items-center justify-between text-xs">
          <a
            href="/forgot-password"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                navigate('/forgot-password');
              }
            }}
            className="text-slate-500 hover:text-[#22C6A3]"
          >
            {lang === 'fa' ? 'فراموشی رمز عبور' : 'Forgot password?'}
          </a>
          <a
            href="/register"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                navigate('/register');
              }
            }}
            className="font-semibold text-[#0D9488] dark:text-[#22C6A3] hover:underline"
          >
            {lang === 'fa' ? 'ساخت حساب جدید' : 'Create an account'}
          </a>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
