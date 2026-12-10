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
        'انتخاب دوربین و میکروفون، اشتراک صفحه نمایش، تصویر در تصویر، لوگو و واترمارک، بنر متنی، زیرنویس زنده، اتاق انتظار مهمانان، شمارش معکوس و ضبط مستقیم بدون نصب نرم‌افزار جانبی.',
      descEn:
        'Camera/mic switching, screen sharing, canvas scene compositor, PiP, logos, lower-thirds, scrolling tickers, guest waiting room, and local MediaRecorder capture.',
    },
    {
      num: '04',
      titleFa: 'ضبط ابری، S3/MinIO و پخش زمان‌بندی‌شده',
      titleEn: 'Server Recording & Compliant Playlist Scheduler',
      descFa:
        'ضبط با فرمت MP4/MKV، لینک دانلود امضاشده با تاریخ انقضا، آپلود فایل‌های بزرگ، صف پلی‌لیست ترتیبی و تکراری با الزام شفاف‌سازی محتوای ضبط‌شده طبق قوانین پلتفرم مقصد.',
      descEn:
        'MP4/MKV server recordings with signed expiring URLs, chunked uploads, and scheduled playlists enforcing destination platform pre-recorded content policies.',
    },
    {
      num: '05',
      titleFa: 'موتور هوش مصنوعی محلی Kasit AI',
      titleEn: 'Local-First Kasit AI Engine',
      descFa:
        'طراحی‌شده برای مدل‌های متن‌باز محلی (Faster-Whisper، Vosk، Silero VAD، RNNoise، PyTorch/ONNX) جهت زیرنویس فارسی/انگلیسی/عربی، تشخیص اسپم، خلاصه‌سازی و پیشنهاد بیت‌ریت بدون وابستگی اجباری به API پولی.',
      descEn:
        'Designed for open-source local workers (Faster-Whisper, Vosk, Silero VAD, RNNoise) supporting Persian, English, and Arabic transcription, spam detection, and bitrate tuning.',
    },
    {
      num: '06',
      titleFa: 'امنیت سازمانی و محافظت SSRF',
      titleEn: 'Enterprise Security & SSRF Protection',
      descFa:
        'رمزگذاری AES-256-GCM برای کلیدهای استریم، هش رمز عبور با Salt یکتا، کنترل دسترسی RBAC در سطح بک‌اند، مسدودسازی کامل IPهای خصوصی و Metadata در RTMP سفارشی و Audit Log جامع.',
      descEn:
        'AES-256-GCM encrypted credentials, salted password hashing, backend RBAC, strict SSRF blocking for custom RTMP/RTMPS/SRT endpoints, and redacted admin audit logs.',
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
            ? 'یک زیرساخت کامل از استودیوی مرورگر تا کلاستر چندسروری برای پخش زنده هم‌زمان، ضبط، هوش مصنوعی و درآمدزایی SaaS.'
            : 'End-to-end live broadcast infrastructure spanning browser production, multi-node relay, recording, AI workers, and SaaS billing.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sections.map((sec) => (
          <div
            key={sec.num}
            className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-3"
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

export default FeaturesPage;
