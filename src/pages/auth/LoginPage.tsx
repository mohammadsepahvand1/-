import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount, UserRole } from '../../types/kasit';

function userHasAdminAccess(u: UserAccount | null | undefined): boolean {
  if (!u) return false;
  return (
    u.role === UserRole.SuperAdmin ||
    u.role === UserRole.Admin ||
    (Array.isArray(u.adminPermissions) && u.adminPermissions.length > 0)
  );
}

export const LoginPage: React.FC = () => {
  const { lang, user, navigate, setAuth, logout, notify } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [twoFactorPreview, setTwoFactorPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user) {
    const canAdmin = userHasAdminAccess(user);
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
              onClick={() => navigate(canAdmin ? '/app/admin' : `/u/${user.username}`)}
              className="flex-1 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
            >
              {canAdmin
                ? lang === 'fa'
                  ? 'ورود به پنل مدیریت'
                  : 'Open Admin Console'
                : lang === 'fa'
                ? 'ورود به پنل اختصاصی من'
                : 'Open My Personal Panel'}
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
          lang === 'fa' ? 'کد تأیید دومرحله‌ای صادر شد.' : 'Two-factor code required.',
          'info'
        );
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }
      const signedInUser = data.user as UserAccount;
      setAuth(data.token, signedInUser);
      notify(lang === 'fa' ? 'ورود با موفقیت انجام شد.' : 'Signed in successfully.', 'success');
      if (userHasAdminAccess(signedInUser)) {
        navigate('/app/admin');
      } else {
        navigate(`/u/${signedInUser.username}`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Login error', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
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
                  2FA Code: <strong>{twoFactorPreview}</strong>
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
