import React from 'react';
import { useApp } from '../../context/AppContext';

export const FeaturesPage: React.FC = () => {
  const { lang, navigate } = useApp();
  const sections = [
    {
      num: '01',
      titleFa: 'موتور پخش هم‌زمان با Circuit Breaker',
      titleEn: 'Fault-Tolerant Multistream Relay Engine',
      descFa:
        'دریافت جریان از OBS، مرورگر یا FFmpeg و ارسال مستقل به ده‌ها مقصد. پشتیبانی از Stream Copy بدون مصرف اضافی CPU، توقف یک مقصد بدون قطع سایر خروجی‌ها، اتصال مجدد خودکار با Exponential Backoff و Jitter.',
      descEn:
        'Single ingest fanned out to independent destination workers. Stream Copy bypasses unnecessary transcoding; automatic Exponential Backoff + Jitter and per-destination Circuit Breakers isolate failures.',
    },
    {
      num: '02',
      titleFa: 'کیفیت 240p تا 4K و نسبت‌های 16:9 / 9:16 / 1:1',
      titleEn: 'Adaptive 240p–4K Profiles & Multi-Aspect Output',
      descFa:
        'تنظیم کامل FPS (۲۴، ۲۵، ۳۰، ۵۰، ۶۰)، بیت‌ریت ویدئو و صدا، Keyframe Interval، کدک‌های H.264 / H.265 / AV1 و AAC / Opus، شتاب‌دهنده سخت‌افزاری NVENC / QSV / VAAPI و هشدار ناسازگاری با پلتفرم مقصد.',
      descEn:
        'Full control over FPS (24–60), CBR/ABR bitrate, Keyframe intervals, H.264/H.265/AV1, AAC/Opus, NVENC/QSV/VAAPI hardware acceleration, and automated Crop/Pad/Scale compatibility checks.',
    },
    {
      num: '03',
      titleFa: 'استودیوی پخش زنده تحت مرورگر (Web Studio)',
      titleEn: 'Browser-Based Live Studio',
      descFa:
        'انتخاب دوربین و میکروفون، اشتراک صفحه نمایش، تصویر در تصویر، لوگو و واترمارک، بنر متنی، زیرنویس زنده، اتاق انتظار مهمانان، شمارش معکوس، اسلاید اضطراری و ضبط مستقیم بدون نصب نرم‌افزار جانبی.',
      descEn:
        'Camera/mic switching, screen sharing, canvas scene compositor, PiP, logos, lower-thirds, scrolling tickers, failover slate, guest waiting room, and local MediaRecorder capture.',
    },
    {
      num: '04',
      titleFa: 'پخش لوپ ۲۴/۷، ضبط ابری و زمان‌بندی',
      titleEn: '24/7 Playlist Loops & Compliant Scheduler',
      descFa:
        'ساخت کانال‌های لوپ دائمی ۲۴ ساعته از فایل‌های ویدئویی، ضبط MP4/MKV با لینک دانلود امضاشده با تاریخ انقضا، و الزام شفاف‌سازی محتوای ضبط‌شده طبق قوانین پلتفرم مقصد.',
      descEn:
        'Continuous 24/7 looping playlist channels, MP4/MKV cloud recordings with signed expiring URLs, and scheduled playlists honoring destination platform policies.',
    },
    {
      num: '05',
      titleFa: 'ترجمه صوتی زنده هم‌زمان (Live Translation) و Kasit AI',
      titleEn: 'Real-Time Speech-to-Speech Live Translation & Kasit AI',
      descFa:
        'ترجمه بلادرنگ گفتار به گفتار روی بیش از ۷۰ زبان با بازسازی صدای ۲۴kHz، رونوشت دوزبانه لحظه‌ای، خروجی زیرنویس SRT، اتصال مستقیم به استودیوی پخش و دستیار هوشمند تولید متادیتا.',
      descEn:
        'Low-latency speech-to-speech translation across 70+ languages with 24kHz PCM voice synthesis, speaker voice mirroring or preset voices, live dual captions synced to Web Studio, and SRT export.',
    },
    {
      num: '06',
      titleFa: 'امنیت سازمانی، کلید API محدود و محافظت SSRF',
      titleEn: 'Enterprise Security, Scoped API Keys & SSRF Guard',
      descFa:
        'رمزگذاری AES-256-GCM برای کلیدهای استریم، هش رمز عبور با Salt یکتا، کنترل دسترسی ۱۰ نقش RBAC در سطح بک‌اند، کلیدهای API با محدودیت IP و Scope، مسدودسازی کامل IPهای خصوصی و Audit Log جامع.',
      descEn:
        'AES-256-GCM encrypted credentials, salted password hashing, 10-role backend RBAC, IP-restricted scoped developer API keys, strict SSRF blocking, and audit logs.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
          {lang === 'fa' ? 'امکانات و معماری کاسیت استریم' : 'Kasit Stream Capabilities & Architecture'}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {lang === 'fa'
            ? 'یک زیرساخت کامل از استودیوی مرورگر تا کلاستر چندسروری برای پخش زنده هم‌زمان، کانال‌های ۲۴/۷، ضبط، هوش مصنوعی و درآمدزایی SaaS.'
            : 'End-to-end live broadcast infrastructure spanning browser production, 24/7 loop channels, multi-node relay, recording, AI workers, and SaaS billing.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sections.map((sec) => (
          <div
            key={sec.num}
            className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-3"
          >
            <div className="font-mono text-xs font-semibold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
              {sec.num}
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#EEF4FF]">
              {lang === 'fa' ? sec.titleFa : sec.titleEn}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'fa' ? sec.descFa : sec.descEn}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigate('/platforms')}
          className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
        >
          {lang === 'fa' ? 'مشاهده پلتفرم‌ها' : 'Explore Platforms'}
        </button>
        <button
          type="button"
          onClick={() => navigate('/app/studio')}
          className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] text-sm font-medium"
        >
          {lang === 'fa' ? 'تست استودیوی مرورگر' : 'Open Browser Studio'}
        </button>
      </div>
    </div>
  );
};
