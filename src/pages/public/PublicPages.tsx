import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  ExternalLink,
  Search,
  Server,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORMS_SEED } from '../../data/platforms';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { formatMoney } from '../../utils/formatters';
import { PlatformMark } from '../../components/PlatformMark';
import { CurrencyDisplay, PlatformCategory, PlatformSpec } from '../../types/kasit';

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

export const PlatformsDirectoryPage: React.FC = () => {
  const { lang, t, navigate } = useApp();
  const [platforms, setPlatforms] = useState<PlatformSpec[]>(PLATFORMS_SEED);
  const [category, setCategory] = useState<'all' | PlatformCategory>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    fetch('/api/v1/platforms')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.platforms)) setPlatforms(d.platforms);
      })
      .catch(() => {});
  }, []);

  const filtered = platforms.filter((p) => {
    const matchesCat = category === 'all' || p.category === category;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.nameFa.toLowerCase().includes(q) ||
      p.nameEn.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'دایرکتوری کامل پلتفرم‌ها و سرورهای استریم' : 'Supported Streaming Platforms & Servers'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'fa'
              ? 'پلتفرم‌های خارجی، سرویس‌های ایرانی تأییدشده، موارد «نیازمند بررسی» بدون جعل آدرس، و سرورهای اختصاصی RTMP/RTMPS/SRT.'
              : 'Global social networks, Iranian streaming services, unverified slots explicitly marked Needs Review, and custom RTMP/RTMPS/SRT infrastructure.'}
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.common.search}
            className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-sm focus:outline-none focus:border-[#22C6A3]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141F32] border border-slate-200 dark:border-[#23334E] w-fit">
        {(
          [
            { id: 'all', fa: `همه (${platforms.length})`, en: `All (${platforms.length})` },
            { id: 'iranian', fa: 'پلتفرم‌های ایرانی', en: 'Iranian Platforms' },
            { id: 'international', fa: 'پلتفرم‌های خارجی', en: 'International' },
            { id: 'infrastructure', fa: 'زیرساخت و RTMP/SRT', en: 'Infrastructure & SRT' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              category === tab.id
                ? 'bg-white dark:bg-[#0B1220] text-slate-900 dark:text-[#22C6A3] shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'fa' ? tab.fa : tab.en}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((plat) => (
          <div
            key={plat.id}
            className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <PlatformMark slug={plat.slug} size="lg" />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-slate-900 dark:text-[#EEF4FF] truncate">
                  {lang === 'fa' ? plat.nameFa : lang === 'ar' ? plat.nameAr : plat.nameEn}
                </h2>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {plat.nameEn} · <span className="font-mono">{plat.protocols.join(', ')}</span>
                </div>
                <div className="mt-2 text-xs">
                  <span
                    className={
                      plat.verificationStatus === 'needs_review'
                        ? 'text-amber-600 dark:text-[#F59E0B] font-medium'
                        : 'text-[#0D9488] dark:text-[#22C6A3] font-medium'
                    }
                  >
                    {plat.verificationStatus === 'needs_review'
                      ? t.common.needsReview
                      : plat.verificationStatus === 'verified'
                      ? t.common.verified
                      : t.common.perChannel}
                  </span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {plat.maxResolution} / {plat.maxFps}fps
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => navigate(`/platforms/${plat.slug}`)}
                className="font-semibold text-[#0D9488] dark:text-[#22C6A3] hover:underline"
              >
                {lang === 'fa' ? 'راهنمای دریافت کلید و اتصال' : 'Key Guide & Specs'}
              </button>
              <a
                href={plat.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                <span>{lang === 'fa' ? 'وب‌سایت' : 'Site'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PlatformDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, t, navigate, user } = useApp();
  const [platform, setPlatform] = useState<PlatformSpec | null>(
    () => PLATFORMS_SEED.find((p) => p.slug === slug) || null
  );

  useEffect(() => {
    fetch(`/api/v1/platforms/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.platform) setPlatform(d.platform);
      })
      .catch(() => {});
  }, [slug]);

  if (!platform) {
    return <ErrorStatePage code="404" />;
  }

  const BackIcon = lang === 'en' ? ArrowLeft : ArrowRight;
  const guides =
    lang === 'fa' ? platform.keyGuideFa : lang === 'ar' ? platform.keyGuideAr : platform.keyGuideEn;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <button
        type="button"
        onClick={() => navigate('/platforms')}
        className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#22C6A3]"
      >
        <BackIcon className="w-4 h-4" />
        <span>{lang === 'fa' ? 'بازگشت به فهرست پلتفرم‌ها' : 'Back to Platforms'}</span>
      </button>

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <PlatformMark slug={platform.slug} size="lg" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-[#EEF4FF]">
              {platform.nameFa} · {platform.nameEn}
            </h1>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
              <span className="font-mono">{platform.protocols.join(' / ')}</span>
              <span>·</span>
              <span>
                {platform.verificationStatus === 'needs_review'
                  ? t.common.needsReview
                  : platform.verificationStatus === 'verified'
                  ? t.common.verified
                  : t.common.perChannel}
              </span>
              <span>·</span>
              <span>
                OAuth: {platform.oauthAvailable ? (lang === 'fa' ? 'پشتیبانی اختیاری' : 'Optional') : (lang === 'fa' ? 'بدون نیاز (Stream Key)' : 'Stream Key Only')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href={platform.liveDashboardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
          >
            <span>{lang === 'fa' ? 'داشبورد پخش زنده پلتفرم' : 'Live Dashboard'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => navigate(user ? '/app/destinations' : '/login')}
            className="px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'اتصال حساب در کاسیت استریم' : 'Connect in Console'}
          </button>
        </div>
      </div>

      {platform.verificationStatus === 'needs_review' && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-start gap-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            {lang === 'fa'
              ? 'وضعیت این سرویس «نیازمند بررسی» است. برای حفظ شفافیت، هیچ آدرس سرور یا کلید تأییدنشده‌ای به‌صورت پیش‌فرض جعل نشده است. در صورت دریافت رسمی آدرس RTMP از سرویس مقصد، می‌توانید آن را به‌صورت دستی ثبت کنید.'
              : 'This platform is marked Needs Review. No unverified server URLs are fabricated. Manual verified endpoint entry remains available.'}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'مشخصات فنی و آدرس سرور' : 'Technical Limits & Server URL'}
          </h2>
          <dl className="space-y-3 text-xs">
            <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-[#23334E]">
              <dt className="text-slate-500 dark:text-slate-400">
                {lang === 'fa' ? 'آدرس سرور پیش‌فرض' : 'Default Server URL'}
              </dt>
              <dd className="font-mono text-end break-all">
                {platform.defaultServerUrl || (lang === 'fa' ? 'دریافت اختصاصی از پنل کانال' : 'Per-channel from dashboard')}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-[#23334E]">
              <dt className="text-slate-500 dark:text-slate-400">{lang === 'fa' ? 'حداکثر رزولوشن' : 'Max Resolution'}</dt>
              <dd className="font-mono tabular-nums">{platform.maxResolution}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-[#23334E]">
              <dt className="text-slate-500 dark:text-slate-400">{lang === 'fa' ? 'حداکثر فریم‌ریت' : 'Max FPS'}</dt>
              <dd className="font-mono tabular-nums">{platform.maxFps} FPS</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-[#23334E]">
              <dt className="text-slate-500 dark:text-slate-400">{lang === 'fa' ? 'حداکثر بیت‌ریت' : 'Max Bitrate'}</dt>
              <dd className="font-mono tabular-nums">{platform.maxBitrateKbps} Kbps</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500 dark:text-slate-400">{lang === 'fa' ? 'نسبت تصویر مجاز' : 'Aspect Ratios'}</dt>
              <dd className="font-mono tabular-nums">{platform.supportedAspectRatios.join(' · ')}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'راهنمای متنی و تصویری دریافت کلید استریم' : 'Step-by-Step Stream Key Guide'}
          </h2>
          <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-decimal list-inside">
            {guides.map((step, idx) => (
              <li key={idx} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>

          {/* Clean Visual Connection Diagram */}
          <div className="mt-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-4">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-3">
              {lang === 'fa' ? 'نمودار جریان اتصال امن' : 'Visual Connection Flow'}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <div className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
                1. {platform.nameEn}
              </div>
              <span className="text-[#22C6A3]">→</span>
              <div className="px-2.5 py-1.5 rounded-lg border border-[#22C6A3]/50 bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]">
                2. AES-256 Key Vault
              </div>
              <span className="text-[#38BDF8]">→</span>
              <div className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
                3. Relay ({platform.protocols[0]})
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const PricingPage: React.FC = () => {
  const { lang, currency, setCurrency, navigate, user } = useApp();
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'تعرفه‌ها و پلن‌های اشتراک کاسیت استریم' : 'Kasit Stream Pricing & Plans'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'fa'
              ? 'مبالغ پایه در دیتابیس با واحد ریال (Integer) نگهداری می‌شوند و ارقام با جداکننده سه‌رقمی نمایش داده می‌شوند.'
              : 'Authoritative integer Rial storage with configurable Toman, IRR, or USD display.'}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-1 bg-white dark:bg-[#141F32]">
          {(['toman', 'rial', 'usd'] as CurrencyDisplay[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCurrency(c)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                currency === c
                  ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {c === 'toman' ? 'تومان' : c === 'rial' ? 'ریال' : 'USD'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {SUBSCRIPTION_PLANS_SEED.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl border p-6 flex flex-col justify-between bg-white dark:bg-[#141F32] ${
              plan.code === 'pro'
                ? 'border-[#0D9488] dark:border-[#22C6A3]'
                : 'border-slate-200 dark:border-[#23334E]'
            }`}
          >
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'fa' ? plan.audienceFa : plan.audienceEn}
              </div>
              <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-[#EEF4FF]">
                {lang === 'fa' ? plan.nameFa : plan.nameEn}
              </h2>
              <div className="mt-4 text-2xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
                {plan.code === 'custom'
                  ? lang === 'fa'
                    ? 'توافقی / سازمانی'
                    : 'Custom Quote'
                  : formatMoney(plan.priceMonthlyRial, currency, lang)}
              </div>

              <ul className="mt-5 space-y-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-[#23334E] pt-4">
                <li className="flex justify-between">
                  <span>{lang === 'fa' ? 'تعداد مقصدهای مجاز' : 'Allowed Destinations'}</span>
                  <span className="font-mono tabular-nums font-semibold">{plan.maxDestinations}</span>
                </li>
                <li className="flex justify-between">
                  <span>{lang === 'fa' ? 'استریم هم‌زمان' : 'Concurrent Streams'}</span>
                  <span className="font-mono tabular-nums font-semibold">{plan.maxConcurrentStreams}</span>
                </li>
                <li className="flex justify-between">
                  <span>{lang === 'fa' ? 'حداکثر کیفیت' : 'Max Resolution'}</span>
                  <span className="font-mono tabular-nums font-semibold">{plan.maxResolution}</span>
                </li>
                <li className="flex justify-between">
                  <span>{lang === 'fa' ? 'حداکثر بیت‌ریت' : 'Max Bitrate'}</span>
                  <span className="font-mono tabular-nums font-semibold">{plan.maxBitrateKbps} Kbps</span>
                </li>
                <li className="flex justify-between">
                  <span>{lang === 'fa' ? 'ساعت پخش ماهانه' : 'Monthly Hours'}</span>
                  <span className="font-mono tabular-nums font-semibold">{plan.maxMonthlyHours}</span>
                </li>
                <li className="flex justify-between">
                  <span>{lang === 'fa' ? 'ترافیک و فضا' : 'Traffic / Storage'}</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {plan.maxTrafficGb} GB / {plan.storageGb} GB
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>{lang === 'fa' ? 'اعضای تیم' : 'Team Members'}</span>
                  <span className="font-mono tabular-nums font-semibold">{plan.teamMembersLimit}</span>
                </li>
                <li className="flex justify-between">
                  <span>{lang === 'fa' ? 'ضبط و هوش مصنوعی' : 'Recording & AI'}</span>
                  <span>
                    {plan.recordingEnabled ? <Check className="w-4 h-4 text-[#22C55E] inline" /> : '—'}
                  </span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(plan.code === 'custom' ? '/contact' : user ? '/app/subscription' : '/register')
              }
              className={`mt-6 w-full py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                plan.code === 'pro'
                  ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                  : 'border border-slate-300 dark:border-[#23334E] hover:border-[#22C6A3]'
              }`}
            >
              {plan.code === 'custom'
                ? lang === 'fa'
                  ? 'درخواست مشاوره سازمانی'
                  : 'Contact Sales'
                : lang === 'fa'
                ? 'شروع با این پلن'
                : 'Choose Plan'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => {
  const { lang } = useApp();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? 'درباره کاسیت استریم و Kasit AI' : 'About Kasit Stream & Kasit AI'}
      </h1>
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          {lang === 'fa'
            ? 'کاسیت استریم (Kasit Stream v1.0.0) محصول تخصصی شرکت Kasit AI با شعار «یک پخش، هزاران مخاطب» است که برای حذف پیچیدگی ارسال هم‌زمان ویدئوی زنده به پلتفرم‌های ایرانی و بین‌المللی طراحی شده است.'
            : 'Kasit Stream v1.0.0, developed by Kasit AI, enables creators and broadcasters to send a single live feed and relay it simultaneously across Iranian and international streaming platforms.'}
        </p>
        <h2 className="text-base font-bold text-slate-900 dark:text-[#EEF4FF] pt-2">
          {lang === 'fa' ? 'اهداف معماری ظرفیت و مقیاس‌پذیری' : 'Capacity Architecture Design Targets'}
        </h2>
        <p>
          {lang === 'fa'
            ? 'معماری چندلایه (Ingest، Relay، Transcoding، Recording، AI Workers، PostgreSQL + PgBouncer و Redis) برای سناریوهای ۱۰ هزار، ۱۰۰ هزار و ۱ میلیون کاربر ثبت‌نام‌شده و ۱۰۰ تا ۱۰۰۰ پخش‌کننده هم‌زمان در کلاستر چندسروری طراحی شده است. این اعداد اهداف طراحی معماری هستند و استقرار نهایی بر اساس آزمون فشار واقعی و سخت‌افزار سرور تنظیم می‌شود.'
            : 'Designed for horizontal multi-node scaling across 10k, 100k, and 1M registered users and 100–1,000 concurrent broadcasters (architectural design targets subject to hardware load testing).'}
        </p>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { lang, apiFetch, notify } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/v1/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setSent(true);
      notify(lang === 'fa' ? 'پیام شما با موفقیت ثبت شد.' : 'Message sent successfully.', 'success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? 'تماس با تیم کاسیت استریم' : 'Contact Kasit Stream'}
      </h1>
      {sent && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 p-4 text-sm text-[#16A34A] dark:text-[#22C55E]">
          {lang === 'fa'
            ? 'درخواست شما در سیستم پشتیبانی ثبت شد و کارشناسان Kasit AI پیگیری خواهند کرد.'
            : 'Your message has been recorded in our support queue.'}
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'fa' ? 'نام و نام خانوادگی' : 'Full Name'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'fa' ? 'ایمیل' : 'Email'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1.5">
            {lang === 'fa' ? 'موضوع' : 'Subject'}
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1.5">
            {lang === 'fa' ? 'پیام شما' : 'Message'}
          </label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold disabled:opacity-60"
        >
          {submitting
            ? lang === 'fa'
              ? 'در حال ارسال...'
              : 'Sending...'
            : lang === 'fa'
            ? 'ارسال پیام'
            : 'Send Message'}
        </button>
      </form>
    </div>
  );
};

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
      aFa: 'تمام کلیدها با الگوریتم AES-256-GCM در سرور رمزگذاری می‌شوند، در لاگ‌ها و فایل‌های بکاپ ثبت نمی‌شوند و حتی مدیر سیستم نیز به‌صورت پیش‌فرض امکان مشاهده کلید محرمانه کاربران را ندارد.',
      qEn: 'How are Stream Keys protected?',
      aEn: 'All keys are encrypted at rest with AES-256-GCM, excluded from logs and admin backups, and hidden even from system administrators.',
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

export const LegalPage: React.FC<{ mode: 'terms' | 'privacy' }> = ({ mode }) => {
  const { lang } = useApp();
  const isTerms = mode === 'terms';
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {isTerms
          ? lang === 'fa'
            ? 'قوانین و مقررات استفاده از کاسیت استریم'
            : 'Terms of Service'
          : lang === 'fa'
          ? 'سیاست حفظ حریم خصوصی'
          : 'Privacy Policy'}
      </h1>
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {isTerms ? (
          <>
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
          </>
        ) : (
          <>
            <p>
              {lang === 'fa'
                ? '۱. کلیدهای استریم و توکن‌های دسترسی با استاندارد AES-256-GCM رمزگذاری شده و در هیچ لاگ عمومی یا گزارش مانیتورینگ ذخیره نمی‌شوند.'
                : '1. Stream keys and tokens are encrypted at rest with AES-256-GCM and never written to telemetry logs.'}
            </p>
            <p>
              {lang === 'fa'
                ? '۲. درخواست مجوز دوربین و میکروفون در استودیوی مرورگر تنها در لحظه انتخاب کاربر و با رضایت صریح انجام می‌شود.'
                : '2. Browser camera and microphone permissions are requested only upon explicit user action inside Web Studio.'}
            </p>
            <p>
              {lang === 'fa'
                ? '۳. کاربر در هر زمان می‌تواند از بخش پروفایل نسخه خروجی اطلاعات شخصی خود را دریافت کرده یا حساب کاربری خود را به‌طور کامل حذف کند.'
                : '3. Users may export their personal data or permanently delete their account from Profile settings at any time.'}
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export const LearnCenterPage: React.FC = () => {
  const { lang } = useApp();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex items-center gap-3">
        <BookOpen className="w-6 h-6 text-[#0D9488] dark:text-[#22C6A3]" />
        <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
          {lang === 'fa' ? 'مرکز آموزش: راهنمای OBS و FFmpeg' : 'Training Center: OBS & FFmpeg Guides'}
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-3">
          <h2 className="text-lg font-bold">
            {lang === 'fa' ? '۱. تنظیمات استاندارد OBS Studio' : '1. OBS Studio Setup'}
          </h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc list-inside">
            <li>{lang === 'fa' ? 'مسیر Settings → Stream → Service: Custom' : 'Settings → Stream → Service: Custom'}</li>
            <li>
              {lang === 'fa' ? 'Server:' : 'Server:'}{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0B1220]">
                rtmp://ingest.kasitstream.local/live
              </code>
            </li>
            <li>{lang === 'fa' ? 'Keyframe Interval: دقیقاً 2 ثانیه (اجباری برای HLS/پلتفرم‌ها)' : 'Keyframe Interval: 2 seconds'}</li>
            <li>{lang === 'fa' ? 'Rate Control: CBR · Audio: AAC 128 Kbps 48kHz' : 'Rate Control: CBR · Audio: AAC 128 Kbps 48kHz'}</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-3">
          <h2 className="text-lg font-bold">
            {lang === 'fa' ? '۲. ارسال مستقیم با FFmpeg (بدون Shell ناامن)' : '2. FFmpeg Direct Relay Example'}
          </h2>
          <pre
            dir="ltr"
            className="text-xs font-mono p-4 rounded-xl bg-[#0B1220] text-[#EEF4FF] overflow-x-auto leading-relaxed"
          >
{`ffmpeg -re -i input.mp4 \\
  -c:v libx264 -preset veryfast -b:v 4500k \\
  -maxrate 4500k -bufsize 9000k -g 60 \\
  -c:a aac -b:a 128k -ar 48000 \\
  -f flv "rtmp://ingest.kasitstream.local/live/YOUR_KEY"`}
          </pre>
        </div>
      </div>
    </div>
  );
};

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

export const ServiceStatusPage: React.FC = () => {
  const { lang } = useApp();
  const [statusData, setStatusData] = useState<{
    uptimeSeconds: number;
    maintenanceMode: boolean;
    nodes: Array<{ id: string; name: string; region: string; role: string; status: string }>;
    hostMetrics: { cpuPercent: number; ramPercent: number; activeStreams: number };
  } | null>(null);

  useEffect(() => {
    fetch('/api/v1/status/public')
      .then((r) => r.json())
      .then((d) => setStatusData(d))
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="flex items-center gap-3">
        <Activity className="w-6 h-6 text-[#22C55E]" />
        <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
          {lang === 'fa' ? 'وضعیت لحظه‌ای سرویس‌ها و گره‌های رسانه' : 'Service & Media Node Status'}
        </h1>
      </div>

      {!statusData ? (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 text-sm text-slate-500">
          {lang === 'fa' ? 'در حال دریافت وضعیت واقعی سرور...' : 'Loading live host metrics...'}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'مصرف واقعی CPU میزبان' : 'Host CPU'}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
                {statusData.hostMetrics.cpuPercent}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'مصرف واقعی RAM میزبان' : 'Host RAM'}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
                {statusData.hostMetrics.ramPercent}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'استریم‌های زنده فعال' : 'Active Live Streams'}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
                {statusData.hostMetrics.activeStreams}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {statusData.nodes.map((node) => (
              <div
                key={node.id}
                className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <Server className="w-5 h-5 text-[#38BDF8]" />
                  <div>
                    <div className="text-sm font-semibold">{node.name}</div>
                    <div className="text-xs font-mono text-slate-500">
                      {node.region} · {node.role}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#22C55E]">{node.status}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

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
