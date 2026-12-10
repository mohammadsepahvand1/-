import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';

export const ResetPasswordPage: React.FC = () => {
  const { lang, navigate, apiFetch, notify } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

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
          {lang === 'fa' ? 'تنظیم رمز عبور جدید' : 'Reset Password'}
        </h1>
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
        <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] flex justify-between text-xs">
          <button type="button" onClick={() => navigate('/forgot-password')} className="text-slate-500 hover:text-[#22C6A3]">
            {lang === 'fa' ? 'ارسال مجدد کد' : 'Request New Code'}
          </button>
          <button type="button" onClick={() => navigate('/login')} className="text-[#0D9488] dark:text-[#22C6A3] font-semibold">
            {lang === 'fa' ? 'ورود' : 'Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
