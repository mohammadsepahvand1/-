import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';

export const ForgotPasswordPage: React.FC = () => {
  const { lang, navigate, apiFetch, notify } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [previewHint, setPreviewHint] = useState<string | null>(null);

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ devPreviewCode?: string }>('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      if (res.devPreviewCode) setPreviewHint(res.devPreviewCode);
      notify(
        lang === 'fa'
          ? 'در صورت وجود حساب، کد بازیابی صادر شد.'
          : 'Recovery code generated if account exists.',
        'info'
      );
      if (!res.devPreviewCode) {
        navigate('/reset-password');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4">
        <h1 className="text-xl font-bold">
          {lang === 'fa' ? 'فراموشی رمز عبور' : 'Forgot Password'}
        </h1>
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

        {previewHint && (
          <div className="p-3 rounded-lg bg-[#38BDF8]/10 border border-[#38BDF8]/30 text-xs font-mono space-y-2">
            <div>
              Dev Preview Recovery Code: <strong>{previewHint}</strong>
            </div>
            <button
              type="button"
              onClick={() => navigate('/reset-password')}
              className="text-[#0D9488] dark:text-[#22C6A3] font-semibold hover:underline"
            >
              {lang === 'fa' ? 'ادامه به صفحه تنظیم رمز جدید →' : 'Continue to Reset Password →'}
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] flex justify-between text-xs">
          <button type="button" onClick={() => navigate('/login')} className="text-slate-500 hover:text-[#22C6A3]">
            {lang === 'fa' ? 'بازگشت به ورود' : 'Back to Sign In'}
          </button>
          <button type="button" onClick={() => navigate('/reset-password')} className="text-[#0D9488] dark:text-[#22C6A3] font-semibold">
            {lang === 'fa' ? 'کد بازیابی دارم' : 'Already have a code'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
