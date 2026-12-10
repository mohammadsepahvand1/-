import React from 'react';
import { AlertTriangle, ShieldAlert, Wrench } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ErrorStatePage: React.FC<{ code: '403' | '404' | '429' | '500' | 'maintenance' }> = ({
  code,
}) => {
  const { lang, navigate } = useApp();
  const copyMap = {
    '403': {
      faTitle: '۴۰۳ — عدم دسترسی مجاز',
      faDesc: 'شما مجوز دسترسی به این منبع یا بخش مدیریتی را ندارید.',
      enTitle: '403 — Access Forbidden',
      enDesc: 'You do not have permission to view this resource.',
      Icon: ShieldAlert,
    },
    '404': {
      faTitle: '۴۰۴ — صفحه موردنظر یافت نشد',
      faDesc: 'مسیر درخواست‌شده وجود ندارد یا منتقل شده است.',
      enTitle: '404 — Page Not Found',
      enDesc: 'The requested page could not be found.',
      Icon: AlertTriangle,
    },
    '429': {
      faTitle: '۴۲۹ — محدودیت تعداد درخواست',
      faDesc: 'تعداد درخواست‌های شما از حد مجاز عبور کرده است. لطفاً چند دقیقه صبر کنید.',
      enTitle: '429 — Too Many Requests',
      enDesc: 'Rate limit exceeded. Please wait before trying again.',
      Icon: AlertTriangle,
    },
    '500': {
      faTitle: '۵۰۰ — خطای داخلی سرور',
      faDesc: 'خطایی در پردازش درخواست رخ داد. تیم فنی Kasit AI رویداد را ثبت کرده است.',
      enTitle: '500 — Server Error',
      enDesc: 'An internal server error occurred.',
      Icon: AlertTriangle,
    },
    maintenance: {
      faTitle: 'در حال به‌روزرسانی و نگهداری سرور',
      faDesc: 'سرویس‌های پخش به‌زودی با پایداری بالاتر در دسترس خواهند بود.',
      enTitle: 'Scheduled Maintenance',
      enDesc: 'Kasit Stream is undergoing scheduled maintenance.',
      Icon: Wrench,
    },
  }[code];

  const Icon = copyMap.Icon;
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-5">
      <div className="w-12 h-12 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] flex items-center justify-center mx-auto text-[#F59E0B]">
        <Icon className="w-6 h-6" />
      </div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? copyMap.faTitle : copyMap.enTitle}
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {lang === 'fa' ? copyMap.faDesc : copyMap.enDesc}
      </p>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
      >
        {lang === 'fa' ? 'بازگشت به صفحه اصلی' : 'Back to Home'}
      </button>
    </div>
  );
};

export default ErrorStatePage;
