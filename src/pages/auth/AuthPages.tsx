import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types/kasit';

export const LoginPage: React.FC = () => {
  const { lang, navigate, setAuth, apiFetch, notify } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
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
      navigate('/app/dashboard');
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
            <div>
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
          <button
            type="button"
            onClick={() => navigate('/forgot-password')}
            className="text-slate-500 hover:text-[#22C6A3]"
          >
            {lang === 'fa' ? 'فراموشی رمز عبور' : 'Forgot password?'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="font-semibold text-[#0D9488] dark:text-[#22C6A3] hover:underline"
          >
            {lang === 'fa' ? 'ساخت حساب جدید' : 'Create an account'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { lang, navigate, setAuth, apiFetch, notify } = useApp();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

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
        <div className="flex items-center gap-2.5">
          <UserPlus className="w-5 h-5 text-[#22C6A3]" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'ثبت‌نام در کاسیت استریم' : 'Create Kasit Stream Account'}
          </h1>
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
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-[#0D9488] dark:text-[#22C6A3] font-semibold hover:underline"
          >
            {lang === 'fa' ? 'قبلاً ثبت‌نام کرده‌اید؟ ورود' : 'Already have an account? Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ForgotResetPasswordPage: React.FC<{ mode: 'forgot' | 'reset' }> = ({ mode }) => {
  const { lang, navigate, apiFetch, notify } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'forgot' | 'reset'>(mode);

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      notify(lang === 'fa' ? 'در صورت وجود حساب، کد بازیابی صادر شد.' : 'Recovery code generated if account exists.', 'info');
      setStep('reset');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ identifier, code, newPassword }),
      });
      notify(lang === 'fa' ? 'رمز عبور با موفقیت تغییر یافت.' : 'Password updated.', 'success');
      navigate('/login');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4">
        <h1 className="text-xl font-bold">
          {step === 'forgot'
            ? lang === 'fa'
              ? 'فراموشی رمز عبور'
              : 'Forgot Password'
            : lang === 'fa'
            ? 'تنظیم رمز عبور جدید'
            : 'Reset Password'}
        </h1>
        {step === 'forgot' ? (
          <form onSubmit={handleForgot} className="space-y-4">
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={lang === 'fa' ? 'ایمیل یا شماره موبایل' : 'Email or Mobile'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
            >
              {lang === 'fa' ? 'ارسال کد بازیابی' : 'Send Recovery Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={lang === 'fa' ? 'ایمیل یا شماره موبایل' : 'Email or Mobile'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={lang === 'fa' ? 'کد ۶ رقمی' : '6-digit Code'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={lang === 'fa' ? 'رمز عبور جدید' : 'New Password'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
            >
              {lang === 'fa' ? 'تغییر رمز عبور' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const VerifyAccountPage: React.FC = () => {
  const { lang, user, setAuth, token, apiFetch, navigate, notify } = useApp();
  const [channel, setChannel] = useState<'email' | 'phone'>('email');
  const [code, setCode] = useState('');
  const [previewHint, setPreviewHint] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-sm text-slate-500">
          {lang === 'fa' ? 'لطفاً ابتدا وارد حساب کاربری شوید.' : 'Please sign in first.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
        >
          {lang === 'fa' ? 'ورود' : 'Sign In'}
        </button>
      </div>
    );
  }

  const sendOtp = async () => {
    try {
      const res = await apiFetch<{ devPreviewCode?: string; deliveryConfigured: boolean }>(
        '/api/v1/auth/send-otp',
        {
          method: 'POST',
          body: JSON.stringify({ channel }),
        }
      );
      if (res.devPreviewCode) {
        setPreviewHint(res.devPreviewCode);
      }
      notify(
        res.deliveryConfigured
          ? lang === 'fa'
            ? 'کد تأیید ارسال شد.'
            : 'Verification code sent.'
          : lang === 'fa'
          ? 'SMTP/پیامک تنظیم نشده؛ کد پیش‌نمایش توسعه تولید شد.'
          : 'SMTP/SMS unconfigured; local dev code generated.',
        'info'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ channel, code }),
      });
      setAuth(token, res.user);
      notify(lang === 'fa' ? 'حساب شما تأیید شد.' : 'Verified successfully.', 'success');
      navigate('/app/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid code', 'error');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4">
        <h1 className="text-xl font-bold">
          {lang === 'fa' ? 'تأیید ایمیل یا شماره موبایل' : 'Verify Account'}
        </h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setChannel('email')}
            className={`flex-1 py-2 rounded-lg text-xs font-medium border ${
              channel === 'email'
                ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                : 'border-slate-200 dark:border-[#23334E]'
            }`}
          >
            {lang === 'fa' ? 'تأیید ایمیل' : 'Verify Email'}
          </button>
          <button
            type="button"
            onClick={() => setChannel('phone')}
            className={`flex-1 py-2 rounded-lg text-xs font-medium border ${
              channel === 'phone'
                ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                : 'border-slate-200 dark:border-[#23334E]'
            }`}
          >
            {lang === 'fa' ? 'تأیید موبایل' : 'Verify Phone'}
          </button>
        </div>

        <button
          type="button"
          onClick={sendOtp}
          className="w-full py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
        >
          {lang === 'fa' ? 'ارسال کد یک‌بارمصرف (OTP)' : 'Send OTP Code'}
        </button>

        {previewHint && (
          <div className="p-3 rounded-lg bg-[#38BDF8]/10 border border-[#38BDF8]/30 text-xs font-mono">
            Dev Preview Code (SMTP/SMS not configured): <strong>{previewHint}</strong>
          </div>
        )}

        <form onSubmit={verifyOtp} className="space-y-3">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={lang === 'fa' ? 'کد ۶ رقمی را وارد کنید' : 'Enter 6-digit OTP'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {lang === 'fa' ? 'تأیید و ورود به داشبورد' : 'Verify & Continue'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate('/app/dashboard')}
          className="w-full text-center text-xs text-slate-500 hover:underline"
        >
          {lang === 'fa' ? 'رد کردن و ورود به داشبورد' : 'Skip to Dashboard'}
        </button>
      </div>
    </div>
  );
};
