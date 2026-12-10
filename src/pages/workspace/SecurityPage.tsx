import React, { useCallback, useEffect, useState } from 'react';
import { Shield, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount, UserSessionInfo } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

export const SecurityPage: React.FC = () => {
  const { lang, user, token, setAuth, apiFetch, notify, logout, navigate } = useApp();
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(Boolean(user?.twoFactorEnabled));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [history, setHistory] = useState<Array<{ id: string; ipAddress: string; status: string; createdAt: string }>>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!user) return;
    setTwoFactorEnabled(Boolean(user.twoFactorEnabled));
  }, [user]);

  const loadSecurity = useCallback(async () => {
    try {
      const res = await apiFetch<{ sessions: UserSessionInfo[]; history: typeof history }>('/api/v1/auth/sessions');
      setSessions(res.sessions || []);
      setHistory(res.history || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const toggle2FA = async (nextVal: boolean) => {
    setTwoFactorEnabled(nextVal);
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({ twoFactorEnabled: nextVal }),
      });
      setAuth(token, res.user);
      notify(
        nextVal
          ? lang === 'fa'
            ? 'احراز هویت دومرحله‌ای فعال شد.'
            : 'Two-factor authentication enabled.'
          : lang === 'fa'
          ? 'احراز هویت دومرحله‌ای غیرفعال شد.'
          : 'Two-factor authentication disabled.',
        'success'
      );
    } catch (err) {
      setTwoFactorEnabled(!nextVal);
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

  const revokeSession = async (id: string) => {
    await apiFetch(`/api/v1/auth/sessions/${id}`, { method: 'DELETE' });
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const logoutAll = async () => {
    await apiFetch('/api/v1/auth/logout-all', { method: 'POST' });
    await logout();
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
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#22C6A3]" />
          <span>{lang === 'fa' ? 'تنظیمات امنیتی، نشست‌ها و تاریخچه ورود' : 'Security, Sessions & Audit'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'احراز هویت دومرحله‌ای، تغییر رمز عبور، لغو نشست‌های فعال و گزارش ورودها'
            : 'Manage two-factor protection, password rotation, active devices, and login audit trail'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'احراز هویت دومرحله‌ای (2FA)' : 'Two-Factor Authentication'}</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {lang === 'fa'
              ? 'با فعال‌سازی 2FA، هنگام ورود از دستگاه جدید لایه حفاظتی اضافی اعمال می‌شود.'
              : 'Adding 2FA strengthens access protection for your destinations and stream keys.'}
          </p>
          <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]">
            <input
              type="checkbox"
              checked={twoFactorEnabled}
              onChange={(e) => toggle2FA(e.target.checked)}
              className="accent-[#22C6A3]"
            />
            <span>{lang === 'fa' ? 'فعال‌سازی احراز هویت دومرحله‌ای (2FA)' : 'Enable Two-Factor Auth (2FA)'}</span>
          </label>
        </div>

        <form
          onSubmit={changePassword}
          className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'تغییر رمز عبور' : 'Change Password'}</h2>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder={lang === 'fa' ? 'رمز عبور فعلی' : 'Current Password'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={lang === 'fa' ? 'رمز عبور جدید (حداقل ۸ کاراکتر)' : 'New Password (min 8 chars)'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'به‌روزرسانی رمز عبور' : 'Update Password'}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'دستگاه‌ها و نشست‌های فعال' : 'Active Sessions'}</h2>
            <button
              type="button"
              onClick={logoutAll}
              className="text-xs text-[#EF4444] font-semibold hover:underline"
            >
              {lang === 'fa' ? 'خروج از تمام دستگاه‌ها' : 'Sign Out All Devices'}
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{s.deviceName}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {s.ipAddress} ·{' '}
                    {s.isCurrent ? (lang === 'fa' ? 'نشست فعلی' : 'Current') : formatDateTime(s.lastActiveAt, lang)}
                  </div>
                </div>
                {!s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => revokeSession(s.id)}
                    className="p-1.5 text-[#EF4444]"
                    aria-label="Revoke session"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'تاریخچه ورود' : 'Login History'}</h2>
          <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
            {history.map((h) => (
              <div
                key={h.id}
                className="p-2.5 rounded-lg border border-slate-100 dark:border-[#23334E] flex justify-between font-mono"
              >
                <span className={h.status === 'success' ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                  {h.status.toUpperCase()} · {h.ipAddress}
                </span>
                <span className="text-slate-500">{formatDateTime(h.createdAt, lang)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#EF4444]/30 bg-white dark:bg-[#141F32] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-[#EF4444]">{lang === 'fa' ? 'منطقه خطر — حذف حساب کاربری' : 'Danger Zone'}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'fa'
              ? 'حذف حساب کاربری باعث پاک‌سازی دائمی تنظیمات، استریم‌ها و کلیدهای متصل می‌شود.'
              : 'Permanently delete your account, stream destinations, and stored recordings.'}
          </p>
        </div>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-xl border border-[#EF4444]/40 text-[#EF4444] text-xs font-semibold"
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

export default SecurityPage;
