import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types/kasit';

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
      notify(
        res.user.trialStatus === 'active'
          ? lang === 'fa'
            ? 'حساب تأیید شد و اعتبار ۱ روزه رایگان شما فعال گردید.'
            : 'Account verified & 1-day free trial activated.'
          : lang === 'fa'
          ? 'حساب شما تأیید شد.'
          : 'Verified successfully.',
        'success'
      );
      navigate('/app/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid code', 'error');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4">
        <h1 className="text-xl font-bold">
          {lang === 'fa' ? 'تأیید ایمیل یا شماره موبایل' : 'Verify Account'}
        </h1>
        {user.trialStatus === 'pending_verification' && (
          <div className="rounded-lg border border-[#22C6A3]/40 bg-[#22C6A3]/10 px-3 py-2 text-xs text-[#0F766E] dark:text-[#7DD3FC]">
            {lang === 'fa'
              ? 'با تکمیل این مرحله، اعتبار ۲۴ ساعته (۱ روز) استفاده رایگان شما به‌صورت خودکار فعال خواهد شد.'
              : 'Completing verification immediately activates your 24-hour (1-day) free trial.'}
          </div>
        )}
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
