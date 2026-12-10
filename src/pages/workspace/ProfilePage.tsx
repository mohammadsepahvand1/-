import React, { useEffect, useState } from 'react';
import { Copy, Download, ExternalLink, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

export const ProfilePage: React.FC = () => {
  const { lang, t, user, token, setAuth, apiFetch, notify, navigate } = useApp();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [channelBio, setChannelBio] = useState(user?.channelBio || '');
  const [tipsEnabled, setTipsEnabled] = useState(user?.tipsEnabled !== false);
  const [saving, setSaving] = useState(false);

  const tr = (fa: string, en: string, ar: string) => (lang === 'fa' ? fa : lang === 'ar' ? ar : en);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
    setChannelBio(user.channelBio || '');
    setTipsEnabled(user.tipsEnabled !== false);
  }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, channelBio, tipsEnabled }),
      });
      setAuth(token, res.user);
      notify(tr('اطلاعات پروفایل و کانال عمومی ذخیره شد.', 'Profile and public channel updated.', 'تم تحديث الملف الشخصي والقناة العامة.'), 'success');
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
  const watchUrl = user ? `${window.location.origin}/watch/${user.username}` : '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <User className="w-5 h-5 text-[#38BDF8]" />
          <span>{tr('پروفایل و هویت کاربری', 'Account Profile & Public Channel', 'الملف الشخصي والقناة العامة')}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {tr(
            'اطلاعات هویتی، تنظیمات صفحه پخش عمومی (/watch)، فعال‌سازی حمایت مالی بینندگان و خروجی اطلاعات',
            'Identity details, public watch page (/watch) bio & viewer tipping, and personal data export',
            'بيانات الهوية وإعدادات صفحة البث العامة وتصدير البيانات'
          )}
        </p>
      </div>

      {user && (
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono font-bold">@{user.username}</span>
            <span className={user.emailVerified ? 'font-mono text-[#22C55E]' : 'font-mono text-amber-500'}>
              {tr('ایمیل:', 'Email:', 'البريد:')} {user.emailVerified ? 'Verified' : 'Unverified'}
            </span>
            <span className={user.phoneVerified ? 'font-mono text-[#22C55E]' : 'font-mono text-amber-500'}>
              {tr('موبایل:', 'Phone:', 'الهاتف:')} {user.phoneVerified ? 'Verified' : 'Unverified'}
            </span>
            <span className="font-mono text-slate-500 tabular-nums">
              {tr('عضویت:', 'Joined:', 'انضم:')} {formatDateTime(user.createdAt, lang)}
            </span>
          </div>
          {(!user.emailVerified || !user.phoneVerified) && (
            <button
              type="button"
              onClick={() => navigate('/verify-account')}
              className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
            >
              {tr('تأیید ایمیل / موبایل', 'Verify Email / Phone', 'تأكيد البريد / الهاتف')}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={saveProfile}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{tr('اطلاعات پایه حساب و معرفی کانال', 'Account & Public Channel Details', 'بيانات الحساب والقناة')}</h2>
          <div className="text-xs font-mono text-slate-500">
            {user?.email} · @{user?.username} · {user?.role}
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{tr('نام کامل', 'Full Name', 'الاسم الكامل')}</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={tr('نام کامل', 'Full Name', 'الاسم الكامل')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{tr('شماره موبایل', 'Phone Number', 'رقم الهاتف')}</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={tr('شماره موبایل', 'Phone', 'الهاتف')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {tr('توضیحات کانال در صفحه پخش عمومی', 'Public Watch Channel Bio', 'وصف القناة في صفحة البث العامة')}
            </label>
            <textarea
              rows={3}
              maxLength={320}
              value={channelBio}
              onChange={(e) => setChannelBio(e.target.value)}
              placeholder={tr(
                'معرفی کوتاه کانال و برنامه پخش زنده برای مخاطبان صفحه عمومی...',
                'Short channel bio & broadcast schedule shown on your /watch page...',
                'نبذة قصيرة عن القناة وجدول البث للمشاهدين...'
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm resize-none"
            />
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs cursor-pointer">
            <span>
              {tr(
                'دریافت حمایت مالی (دونیت آنی به کیف پول) در صفحه عمومی پخش',
                'Enable direct viewer tips (instant wallet credit) on public watch page',
                'تفعيل الدعم المالي المباشر من المشاهدين في صفحة البث العامة'
              )}
            </span>
            <input
              type="checkbox"
              checked={tipsEnabled}
              onChange={(e) => setTipsEnabled(e.target.checked)}
              className="accent-[#22C6A3]"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold disabled:opacity-60"
          >
            {saving ? '...' : tr('ذخیره اطلاعات پروفایل و کانال', 'Save Profile & Channel', 'حفظ البيانات')}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold">{tr('صفحه پخش عمومی اختصاصی (Watch Page)', 'Public Branded Watch Page', 'صفحة البث العامة')}</h2>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono text-xs break-all">
              {watchUrl}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(watchUrl);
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
                  onClick={() => navigate(`/watch/${user.username}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{tr('مشاهده صفحه عمومی', 'Open Public Watch', 'فتح صفحة البث')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold">{tr('آدرس پنل اختصاصی شما', 'Personal Workspace URL', 'رابط لوحة العمل')}</h2>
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
                  <span>{tr('باز کردن پنل', 'Open Panel', 'فتح اللوحة')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold">{tr('پشتیبان‌گیری داده‌های شخصی', 'Personal Data Export', 'تصدير البيانات الشخصية')}</h2>
            <p className="text-xs text-slate-500">
              {tr(
                'دانلود نسخه کامل اطلاعات حساب و تاریخچه استریم‌های شخصی در قالب JSON',
                'Download a portable JSON archive of your account details and stream records.',
                'تنزيل نسخة JSON من بيانات حسابك وسجل البث.'
              )}
            </p>
            <button
              type="button"
              onClick={exportPersonalData}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
            >
              <Download className="w-4 h-4" />
              <span>{tr('دریافت نسخه اطلاعات شخصی (JSON)', 'Export Personal Data', 'تصدير البيانات (JSON)')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
