import React from 'react';
import { useApp } from '../../context/AppContext';

export const TermsPage: React.FC = () => {
  const { lang } = useApp();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? 'قوانین و مقررات استفاده از کاسیت استریم' : 'Terms of Service'}
      </h1>
      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          {lang === 'fa'
            ? '۱. کاربران موظفند هنگام اتصال به پلتفرم‌های داخلی و خارجی، قوانین کپی‌رایت، مقررات کشور مبدأ و مقصد و شرایط خدمات پلتفرم مقصد را رعایت نمایند.'
            : '1. Broadcasters must comply with destination platform Terms of Service and applicable broadcasting laws.'}
        </p>
        <p>
          {lang === 'fa'
            ? '۲. در زمان‌بندی پخش ویدئوهای از قبل ضبط‌شده، معرفی محتوای ضبط‌شده به‌عنوان رویداد واقعاً زنده در پلتفرم‌هایی که این کار را ممنوع کرده‌اند مجاز نیست.'
            : '2. Pre-recorded playlists must not be misrepresented as live events where prohibited by destination platforms.'}
        </p>
        <p>
          {lang === 'fa'
            ? '۳. ثبت آدرس‌های شبکه داخلی، localhost یا IPهای خصوصی در اتصال سفارشی RTMP/SRT مسدود بوده و تخلف امنیتی محسوب می‌شود.'
            : '3. Probing internal networks, localhost, or cloud metadata endpoints via custom RTMP URLs is strictly blocked.'}
        </p>
        <p>
          {lang === 'fa'
            ? '۴. دوره آزمایشی ۱ روزه (۲۴ ساعته) جهت ارزیابی امکانات استودیو و رله ارائه می‌شود و استفاده سوء برای دور زدن محدودیت‌های شبکه موجب تعلیق خودکار حساب خواهد شد.'
            : '4. The 1-day (24h) free trial is provided for legitimate broadcast testing; abusive automation results in automatic suspension.'}
        </p>
      </div>
    </div>
  );
};
