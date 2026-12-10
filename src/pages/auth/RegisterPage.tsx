import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types/kasit';

export const RegisterPage: React.FC = () => {
  const { lang, user, navigate, setAuth, logout, apiFetch, notify } = useApp();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  if (user) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4 text-center">
          <h1 className="text-lg font-bold">
            {lang === 'fa' ? `حساب فعال: @${user.username}` : `Active Account: @${user.username}`}
          </h1>
          <p className="text-xs text-slate-500">
            {lang === 'fa'
              ? 'برای ساخت حساب جدید دیگری، ابتدا از حساب فعلی خارج شوید یا به پنل خود بروید.'
              : 'Sign out first to register a different account, or open your workspace.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(`/u/${user.username}`)}
              className="flex-1 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
            >
              {lang === 'fa' ? 'ورود به پنل من' : 'Open My Panel'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold text-[#EF4444]"
            >
              {lang === 'fa' ? 'خروج' : 'Sign Out'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: UserAccount }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, username, email, phone, password, consentAccepted }),
      });
      setAuth(data.token, data.user);
      notify(lang === 'fa' ? 'حساب شما ساخته شد.' : 'Account created.', 'success');
      navigate('/verify-account');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Registration error', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-[#22C6A3]" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-[#EEF4FF]">
              {lang === 'fa' ? 'ثبت‌نام در کاسیت استریم' : 'Create Kasit Stream Account'}
            </h1>
          </div>
          <p className="text-xs text-[#0D9488] dark:text-[#22C6A3] font-medium">
            {lang === 'fa'
              ? 'هر کاربر جدید پس از ثبت‌نام، ۱ روز (۲۴ ساعت) استفاده رایگان با دسترسی کامل دریافت می‌کند.'
              : 'Every new account automatically starts with a 1-day (24-hour) free trial.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'fa' ? 'نام و نام خانوادگی' : 'Full Name'}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'fa' ? 'نام کاربری' : 'Username'}
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'fa' ? 'ایمیل' : 'Email'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'fa' ? 'شماره موبایل (اختیاری)' : 'Mobile (Optional)'}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              {lang === 'fa' ? 'رمز عبور (حداقل ۸ کاراکتر)' : 'Password (min 8 chars)'}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 accent-[#22C6A3]"
            />
            <span>
              {lang === 'fa'
                ? 'قوانین و مقررات و سیاست حفظ حریم خصوصی کاسیت استریم را مطالعه کرده و می‌پذیرم.'
                : 'I accept the Kasit Stream Terms of Service and Privacy Policy.'}
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold disabled:opacity-60"
          >
            {loading
              ? lang === 'fa'
                ? 'در حال ثبت...'
                : 'Registering...'
              : lang === 'fa'
              ? 'ثبت‌نام و ادامه'
              : 'Create Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-[#23334E] text-center text-xs">
          <a
            href="/login"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                navigate('/login');
              }
            }}
            className="text-[#0D9488] dark:text-[#22C6A3] font-semibold hover:underline"
          >
            {lang === 'fa' ? 'قبلاً ثبت‌نام کرده‌اید؟ ورود' : 'Already have an account? Sign In'}
          </a>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
