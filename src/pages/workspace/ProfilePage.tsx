import React, { useState } from 'react';
import { Download, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types/kasit';

export const ProfilePage: React.FC = () => {
  const { lang, user, token, setAuth, apiFetch, notify, navigate } = useApp();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(Boolean(user?.twoFactorEnabled));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, twoFactorEnabled }),
      });
      setAuth(token, res.user);
      notify(lang === 'fa' ? 'پروفایل به‌روزرسانی شد.' : 'Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/profile/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      notify(lang === 'fa' ? 'رمز عبور با موفقیت تغییر یافت.' : 'Password updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const exportPersonalData = async () => {
    const data = await apiFetch('/api/v1/profile/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kasit-personal-data-${user?.username || 'export'}.json`;
    a.click();
  };

  const deleteAccount = async () => {
    await apiFetch('/api/v1/profile', { method: 'DELETE' });
    setAuth(null, null);
    navigate('/');
    notify(lang === 'fa' ? 'حساب کاربری حذف شد.' : 'Account deleted.', 'info');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <User className="w-5 h-5 text-[#38BDF8]" />
          <span>{lang === 'fa' ? 'پروفایل کاربری' : 'User Profile'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'اطلاعات هویتی حساب، تنظیم ورود دومرحله‌ای (2FA)، تغییر رمز و دریافت نسخه داده‌های شخصی'
            : 'Identity preferences, 2FA toggle, password update and personal data export'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={saveProfile}
          className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'اطلاعات حساب و احراز هویت دومرحله‌ای' : 'Profile & 2FA'}</h2>
          <div className="text-xs font-mono text-slate-500">
            {user?.email} · @{user?.username} · {user?.role}
          </div>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام کامل' : 'Full Name'}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={lang === 'fa' ? 'شماره موبایل' : 'Phone'}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
          />
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={twoFactorEnabled}
              onChange={(e) => setTwoFactorEnabled(e.target.checked)}
              className="accent-[#22C6A3]"
            />
            <span>{lang === 'fa' ? 'فعال‌سازی احراز هویت دومرحله‌ای (2FA)' : 'Enable Two-Factor Auth (2FA)'}</span>
          </label>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ذخیره تغییرات' : 'Save Changes'}
          </button>
        </form>

        <form
          onSubmit={changePassword}
          className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'تغییر رمز عبور' : 'Change Password'}</h2>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder={lang === 'fa' ? 'رمز عبور فعلی' : 'Current Password'}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={lang === 'fa' ? 'رمز عبور جدید (حداقل ۸ کاراکتر)' : 'New Password (min 8 chars)'}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
          >
            {lang === 'fa' ? 'به‌روزرسانی رمز عبور' : 'Update Password'}
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={exportPersonalData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
        >
          <Download className="w-4 h-4" />
          <span>{lang === 'fa' ? 'دریافت نسخه اطلاعات شخصی (JSON)' : 'Export Personal Data'}</span>
        </button>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-lg border border-[#EF4444]/40 text-[#EF4444] text-xs font-semibold"
          >
            {lang === 'fa' ? 'حذف حساب کاربری' : 'Delete Account'}
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#EF4444]">
              {lang === 'fa' ? 'آیا از حذف دائمی مطمئن هستید؟' : 'Confirm permanent deletion?'}
            </span>
            <button
              type="button"
              onClick={deleteAccount}
              className="px-3 py-1.5 rounded-lg bg-[#EF4444] text-white text-xs font-semibold"
            >
              {lang === 'fa' ? 'بله، حذف شود' : 'Yes, Delete'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
            >
              {lang === 'fa' ? 'انصراف' : 'Cancel'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
