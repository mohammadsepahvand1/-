import React from 'react';
import { Code2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ApiDocsPage: React.FC = () => {
  const { lang } = useApp();
  const endpoints = [
    { method: 'POST', path: '/api/v1/auth/register', descFa: 'ثبت‌نام کاربر با ایمیل، موبایل و نام کاربری', descEn: 'Register account' },
    { method: 'POST', path: '/api/v1/auth/login', descFa: 'ورود و دریافت توکن نشست (همراه با 2FA در صورت فعال بودن)', descEn: 'Authenticate session' },
    { method: 'GET', path: '/api/v1/platforms', descFa: 'فهرست کامل پلتفرم‌های ایرانی، خارجی و زیرساختی', descEn: 'List platforms catalog' },
    { method: 'POST', path: '/api/v1/platform-accounts', descFa: 'افزودن کانال جدید با اعتبارسنجی SSRF و رمزگذاری کلید', descEn: 'Add encrypted destination' },
    { method: 'POST', path: '/api/v1/streams', descFa: 'ساخت استریم با پروفایل کیفیت و اتصال چند مقصد', descEn: 'Create multistream session' },
    { method: 'POST', path: '/api/v1/streams/:id/start', descFa: 'شروع پخش هم‌زمان روی مقصدهای فعال', descEn: 'Start relay outputs' },
    { method: 'POST', path: '/api/v1/streams/:id/destinations/:destId/toggle', descFa: 'قطع یا وصل یک مقصد بدون قطع سایر مقصدها', descEn: 'Toggle individual output' },
    { method: 'POST', path: '/api/v1/recordings/:id/signed-url', descFa: 'صدور لینک دانلود امضاشده با تاریخ انقضا', descEn: 'Issue signed download URL' },
    { method: 'POST', path: '/api/v1/ai/assist', descFa: 'اجرای دستیار هوش مصنوعی (تولید متادیتا / پیشنهاد بیت‌ریت)', descEn: 'Run Kasit AI assist' },
    { method: 'GET', path: '/api/v1/activity', descFa: 'گزارش رویدادها و تاریخچه استریم‌های کاربر جاری', descEn: 'User activity & stream history logs' },
    { method: 'GET', path: '/api/v1/admin/overview', descFa: 'آمار سیستم و نودها (فقط Admin، بدون افشای کلید استریم)', descEn: 'Admin telemetry (no keys)' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="flex items-center gap-3">
        <Code2 className="w-6 h-6 text-[#38BDF8]" />
        <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
          {lang === 'fa' ? 'مستندات REST API v1' : 'REST API v1 Reference'}
        </h1>
      </div>
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-[#0F1829] border-b border-slate-200 dark:border-[#23334E] text-xs text-slate-500">
            <tr>
              <th className="text-start px-4 py-3">Method</th>
              <th className="text-start px-4 py-3">Endpoint</th>
              <th className="text-start px-4 py-3">{lang === 'fa' ? 'توضیح' : 'Description'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
            {endpoints.map((ep) => (
              <tr key={ep.path} className="hover:bg-slate-50 dark:hover:bg-[#0B1220]/40">
                <td className="px-4 py-3 font-mono text-xs font-bold text-[#0D9488] dark:text-[#22C6A3]">
                  {ep.method}
                </td>
                <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                  {ep.path}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                  {lang === 'fa' ? ep.descFa : ep.descEn}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ApiDocsPage;
