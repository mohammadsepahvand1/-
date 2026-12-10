import React from 'react';
import { Code2, Key } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ApiDocsPage: React.FC = () => {
  const { lang, navigate, user } = useApp();
  const endpoints = [
    { method: 'POST', path: '/api/v1/auth/register', descFa: 'ثبت‌نام کاربر با ایمیل، موبایل، نام کاربری و کد معرف', descEn: 'Register account + 24h trial' },
    { method: 'POST', path: '/api/v1/auth/login', descFa: 'ورود و دریافت توکن نشست (همراه با 2FA در صورت فعال بودن)', descEn: 'Authenticate session' },
    { method: 'GET', path: '/api/v1/platforms', descFa: 'فهرست کامل پلتفرم‌های ایرانی، خارجی و زیرساختی', descEn: 'List platforms catalog' },
    { method: 'POST', path: '/api/v1/platform-accounts', descFa: 'افزودن کانال جدید با اعتبارسنجی SSRF و رمزگذاری AES-256-GCM', descEn: 'Add encrypted destination' },
    { method: 'POST', path: '/api/v1/streams', descFa: 'ساخت استریم با پروفایل کیفیت، اسلاید اضطراری و چند مقصد', descEn: 'Create multistream session' },
    { method: 'POST', path: '/api/v1/streams/:id/start', descFa: 'شروع پخش هم‌زمان روی مقصدهای فعال', descEn: 'Start relay outputs' },
    { method: 'POST', path: '/api/v1/streams/:id/failover', descFa: 'فعال یا غیرفعال‌کردن آنی اسلاید اضطراری بدون قطع مقصدها', descEn: 'Toggle failover standby slate' },
    { method: 'POST', path: '/api/v1/streams/:id/destinations/:destId/toggle', descFa: 'قطع یا وصل یک مقصد بدون قطع سایر مقصدها', descEn: 'Toggle individual output' },
    { method: 'GET/POST', path: '/api/v1/playlists', descFa: 'ساخت و کنترل کانال‌های لوپ ۲۴ ساعته فایل‌های ویدئویی', descEn: '24/7 looping playlist channels' },
    { method: 'GET', path: '/api/v1/reports', descFa: 'دریافت گزارش سلامت، بیت‌ریت و پایداری پس از پایان پخش', descEn: 'Post-stream stability reports' },
    { method: 'GET/POST', path: '/api/v1/security/api-keys', descFa: 'صدور و ابطال کلیدهای API محدودشده با Scope و IP Allowlist', descEn: 'Scoped X-API-Key management' },
    { method: 'POST', path: '/api/v1/recordings/:id/signed-url', descFa: 'صدور لینک دانلود امضاشده با تاریخ انقضا', descEn: 'Issue signed download URL' },
    { method: 'POST', path: '/api/v1/ai/assist', descFa: 'اجرای دستیار هوش مصنوعی (تولید متادیتا / پیشنهاد بیت‌ریت)', descEn: 'Run Kasit AI assist' },
    { method: 'GET', path: '/api/v1/live-translate/voices', descFa: 'دریافت فهرست صداهای آماده برای مترجم صوتی زنده', descEn: 'List prebuilt voices for Live Translation' },
    { method: 'GET/POST', path: '/api/v1/live-translate/sessions', descFa: 'ذخیره و بازیابی آرشیو جلسات و رونوشت‌های ترجمه زنده', descEn: 'Save & list Live Translation sessions' },
    { method: 'WS', path: '/ws/live-translate', descFa: 'بریج WebSocket بلادرنگ برای ترجمه گفتار به گفتار (۱۶kHz IN / ۲۴kHz OUT)', descEn: 'Real-time speech-to-speech Live API WebSocket bridge' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Code2 className="w-6 h-6 text-[#38BDF8]" />
          <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'مستندات REST API v1' : 'REST API v1 Reference'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate(user ? '/app/security' : '/login')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
        >
          <Key className="w-3.5 h-3.5 text-[#22C6A3]" />
          <span>{lang === 'fa' ? 'مدیریت کلیدهای API' : 'Manage API Keys'}</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-2 text-xs">
        <div className="font-bold">
          {lang === 'fa' ? 'احراز هویت با کلید API محدود (Scoped X-API-Key)' : 'Authentication via Scoped X-API-Key Header'}
        </div>
        <pre dir="ltr" className="p-3 rounded-lg bg-[#0B1220] text-[#EEF4FF] font-mono overflow-x-auto">
{`curl -H "X-API-Key: kst_live_YOUR_SCOPED_KEY" \\
  https://your-domain.tld/api/v1/streams`}
        </pre>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] overflow-hidden">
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
