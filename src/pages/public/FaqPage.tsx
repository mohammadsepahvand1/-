import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';

export const FaqPage: React.FC = () => {
  const { lang } = useApp();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const items = [
    {
      qFa: 'آیا برای اتصال به یوتیوب، آپارات یا تلگرام حتماً به API Key نیاز است؟',
      aFa: 'خیر. اتصال اصلی در کاسیت استریم با استفاده از Stream Key و Server URL (RTMP / RTMPS / SRT) انجام می‌شود. اتصال OAuth اختیاری فقط برای مدیریت خودکار یا خواندن چت در سرویس‌های دارای API رسمی استفاده می‌شود.',
      qEn: 'Is an API Key required to stream to YouTube, Aparat, or Telegram?',
      aEn: 'No. Core multistreaming works directly with Stream Keys and RTMP/RTMPS/SRT Server URLs. OAuth is optional and separate.',
    },
    {
      qFa: 'کلیدهای استریم کاربران چگونه محافظت می‌شوند؟',
      aFa: 'کلیدهای استریم کاربران به‌صورت کاملاً محرمانه در بستر ابری نگهداری می‌شوند، در گزارش‌ها و نسخه‌های پشتیبان ثبت نمی‌شوند و حتی مدیران سیستم نیز امکان مشاهده کلید محرمانه کاربران را ندارند.',
      qEn: 'How are Stream Keys protected?',
      aEn: 'Stream keys are stored privately in the cloud, excluded from reports and backups, and inaccessible even to system administrators.',
    },
    {
      qFa: 'چرا برخی سرویس‌های ایرانی وضعیت «نیازمند بررسی» دارند؟',
      aFa: 'سرویس‌هایی مانند روبیکا، بله، سروش پلاس، آیگپ، گپ، نماشا و تلوبیون تا زمان انتشار رسمی مستندات کلید استریم عمومی با برچسب «نیازمند بررسی» نمایش داده می‌شوند و هیچ آدرس سرور جعلی برای آن‌ها قرار داده نشده است.',
      qEn: 'Why are some Iranian platforms marked Needs Review?',
      aEn: 'Services without publicly confirmed RTMP key issuance are transparently marked Needs Review without fabricating server URLs.',
    },
    {
      qFa: 'آیا بدون OBS و مستقیم از مرورگر می‌توان پخش زنده داشت؟',
      aFa: 'بله. بخش «استودیوی پخش زنده» امکان انتخاب دوربین، میکروفون، اشتراک صفحه، افزودن لوگو، زیرنویس، بنر، دعوت مهمان و ضبط مستقیم از مرورگر را فراهم می‌کند.',
      qEn: 'Can I go live from the browser without OBS?',
      aEn: 'Yes. The Browser Live Studio includes camera/mic capture, screen sharing, canvas scenes, lower-thirds, guest waiting room, and local recording.',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? 'سؤالات متداول' : 'Frequently Asked Questions'}
      </h1>
      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
              className="w-full text-start px-5 py-4 text-sm font-semibold text-slate-900 dark:text-[#EEF4FF] flex items-center justify-between gap-4"
            >
              <span>{lang === 'fa' ? item.qFa : item.qEn}</span>
              <span className="font-mono text-[#22C6A3]">{openIdx === idx ? '−' : '+'}</span>
            </button>
            {openIdx === idx && (
              <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-[#23334E] pt-3">
                {lang === 'fa' ? item.aFa : item.aEn}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default FaqPage;
