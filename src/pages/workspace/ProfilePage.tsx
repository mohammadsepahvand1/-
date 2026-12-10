import React, { useEffect, useState } from 'react';
import { Copy, Download, ExternalLink, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

export const ProfilePage: React.FC = () => {
  const { lang, t, user, token, setAuth, apiFetch, notify, navigate } = useApp();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
  }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone }),
      });
      setAuth(token, res.user);
      notify(lang === 'fa' ? 'اطلاعات پروفایل ذخیره شد.' : 'Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setSaving(false);
    }
  };

  const exportPersonalData = async () => {
    const data = await apiFetch('/api/v1/profile/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-personal-data-${user?.username || 'export'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const personalUrl = user ? `${window.location.origin}/u/${user.username}` : '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <User className="w-5 h-5 text-[#38BDF8]" />
          <span>{lang === 'fa' ? 'پروفایل و هویت کاربری' : 'Account Profile'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'اطلاعات هویتی، نشانی پنل اختصاصی، وضعیت تأیید ایمیل/موبایل و دریافت نسخه پشتیبان'
            : 'Identity details, personal panel URL, verification status, and personal data export'}
        </p>
      </div>

      {user && (
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono font-bold">@{user.username}</span>
            <span className={user.emailVerified ? 'font-mono text-[#22C55E]' : 'font-mono text-amber-500'}>
              {lang === 'fa' ? 'ایمیل:' : 'Email:'} {user.emailVerified ? 'Verified' : 'Unverified'}
            </span>
            <span className={user.phoneVerified ? 'font-mono text-[#22C55E]' : 'font-mono text-amber-500'}>
              {lang === 'fa' ? 'موبایل:' : 'Phone:'} {user.phoneVerified ? 'Verified' : 'Unverified'}
            </span>
            <span className="font-mono text-slate-500">
              {lang === 'fa' ? 'عضویت:' : 'Joined:'} {formatDateTime(user.createdAt, lang)}
            </span>
          </div>
          {(!user.emailVerified || !user.phoneVerified) && (
            <button
              type="button"
              onClick={() => navigate('/verify-account')}
              className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
            >
              {lang === 'fa' ? 'تأیید ایمیل / موبایل' : 'Verify Email / Phone'}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={saveProfile}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'اطلاعات پایه حساب' : 'Basic Account Details'}</h2>
          <div className="text-xs font-mono text-slate-500">
            {user?.email} · @{user?.username} · {user?.role}
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{lang === 'fa' ? 'نام کامل' : 'Full Name'}</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={lang === 'fa' ? 'نام کامل' : 'Full Name'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{lang === 'fa' ? 'شماره موبایل' : 'Phone Number'}</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={lang === 'fa' ? 'شماره موبایل' : 'Phone'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold disabled:opacity-60"
          >
            {saving ? '...' : lang === 'fa' ? 'ذخیره اطلاعات پروفایل' : 'Save Profile'}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'آدرس پنل اختصاصی شما' : 'Personal Workspace URL'}</h2>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono text-xs break-all">
              {personalUrl}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(personalUrl);
                  notify(t.common.copied, 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t.common.copy}</span>
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => navigate(`/u/${user.username}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{lang === 'fa' ? 'باز کردن پنل' : 'Open Panel'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'پشتیبان‌گیری داده‌های شخصی' : 'Personal Data Export'}</h2>
            <p className="text-xs text-slate-500">
              {lang === 'fa'
                ? 'دانلود نسخه کامل اطلاعات حساب و تاریخچه استریم‌های شخصی در قالب JSON'
                : 'Download a portable JSON archive of your account details and stream records.'}
            </p>
            <button
              type="button"
              onClick={exportPersonalData}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'fa' ? 'دریافت نسخه اطلاعات شخصی (JSON)' : 'Export Personal Data'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
