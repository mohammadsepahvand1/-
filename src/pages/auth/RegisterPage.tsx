import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SystemSettings, UserAccount } from '../../types/kasit';

export const RegisterPage: React.FC = () => {
  const { lang, navigate, setAuth, apiFetch, notify } = useApp();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [trialPolicy, setTrialPolicy] = useState<{
    enabled: boolean;
    hours: number;
    mode: NonNullable<SystemSettings['rateConfig']['trialActivationMode']>;
  }>({ enabled: true, hours: 24, mode: 'auto_on_register' });
  const [referralCode, setReferralCode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('ref') || '';
    } catch {
      return '';
    }
  });
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<{ rateConfig?: SystemSettings['rateConfig'] }>('/api/v1/subscriptions/plans')
      .then((d) => {
        if (d.rateConfig) {
          setTrialPolicy({
            enabled: d.rateConfig.freeTrialEnabled ?? true,
            hours: d.rateConfig.freeTrialHours ?? 24,
            mode: d.rateConfig.trialActivationMode ?? 'auto_on_register',
          });
        }
      })
      .catch(() => {});
  }, [apiFetch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: UserAccount }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          username,
          email,
          phone,
          password,
          referralCode: referralCode.trim() || undefined,
          consentAccepted,
        }),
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

  const trialBannerText = (() => {
    if (!trialPolicy.enabled) {
      return lang === 'fa'
        ? 'طرح اعتبار ۱ روزه رایگان موقتاً غیرفعال است؛ پس از ثبت‌نام می‌توانید بسته ساعتی یا اشتراک دلخواه تهیه کنید.'
        : 'Free trial grants are currently paused by admin policy; hourly packs are available right after signup.';
    }
    if (trialPolicy.mode === 'after_verification') {
      return lang === 'fa'
        ? `هر کاربر جدید بلافاصله پس از تأیید ایمیل یا موبایل، ${trialPolicy.hours} ساعت (۱ روز کامل) اعتبار استفاده رایگان دریافت می‌کند.`
        : `Verify your email or phone right after signup to unlock ${trialPolicy.hours}h (1 full day) of free access.`;
    }
    if (trialPolicy.mode === 'on_first_stream') {
      return lang === 'fa'
        ? `با ثبت‌نام در سیستم، ${trialPolicy.hours} ساعت (۱ روز) اعتبار رایگان رزرو می‌شود و شمارش آن با دکمه فعال‌سازی یا اولین پخش زنده آغاز می‌گردد.`
        : `Receive ${trialPolicy.hours}h (1 full day) of free credit that starts ticking only when you activate or launch your first broadcast.`;
    }
    if (trialPolicy.mode === 'manual_admin_approval') {
      return lang === 'fa'
        ? `پس از ثبت‌نام، درخواست اعتبار ${trialPolicy.hours} ساعته رایگان (۱ روز کامل) برای تأیید سریع مدیر ثبت خواهد شد.`
        : `After signup, your ${trialPolicy.hours}h (1-day) free credit enters the admin activation queue.`;
    }
    return lang === 'fa'
      ? `هر کاربر جدید پس از ثبت‌نام، به مدت ${trialPolicy.hours} ساعت (۱ روز کامل) از استفاده رایگان با تمام قابلیت‌های پایه بهره‌مند می‌شود.`
      : `Every new user automatically receives a full ${trialPolicy.hours}-hour (1-day) free trial upon signup.`;
  })();

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <UserPlus className="w-5 h-5 text-[#22C6A3]" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'ثبت‌نام در کاسیت استریم' : 'Create Kasit Stream Account'}
          </h1>
        </div>

        <div className="rounded-xl border border-[#22C6A3]/40 bg-[#22C6A3]/10 px-4 py-3 text-xs text-[#0F766E] dark:text-[#7DD3FC]">
          {trialBannerText}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'fa' ? 'رمز عبور قوی (حداقل ۸ کاراکتر)' : 'Strong Password (min 8 chars)'}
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
            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'fa' ? 'کد معرف (اختیاری)' : 'Referral Code (Optional)'}
              </label>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="KASIT-..."
                dir="ltr"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
              />
            </div>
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
