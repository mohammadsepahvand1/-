import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cpu,
  Globe,
  Layers,
  Lock,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  Video,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORMS_SEED } from '../../data/platforms';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { formatMoney } from '../../utils/formatters';
import { PlatformMark } from '../../components/PlatformMark';
import { PWAInstallButton } from '../../components/PWAInstall';
import { LanguageCode, PlatformCategory, SubscriptionPlan } from '../../types/kasit';

export const HomePage: React.FC = () => {
  const { lang, setLang, t, theme, toggleTheme, currency, navigate, user } = useApp();
  const [platformTab, setPlatformTab] = useState<'all' | PlatformCategory>('all');
  const [heroImgError, setHeroImgError] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(SUBSCRIPTION_PLANS_SEED);
  const [usdRate, setUsdRate] = useState(700000);

  useEffect(() => {
    fetch('/api/v1/subscriptions/plans')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.plans)) setPlans(d.plans);
        if (typeof d?.rates?.usdToRialRate === 'number') setUsdRate(d.rates.usdToRialRate);
      })
      .catch(() => {});
  }, []);

  const ArrowIcon = lang === 'en' ? ArrowRight : ArrowLeft;

  const filteredPlatforms = PLATFORMS_SEED.filter((p) =>
    platformTab === 'all' ? true : p.category === platformTab
  ).slice(0, 12);

  return (
    <div>
      {/* Compact Workspace Preferences Strip below header (keeps Top Bar strictly 3 zones) */}
      <div className="border-b border-slate-200 dark:border-[#23334E] bg-white/70 dark:bg-[#0F1829]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <span>{t.slogan}</span>
            <span aria-hidden="true">·</span>
            <span>{t.developer}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-slate-200 dark:border-[#23334E] p-0.5">
              {(['fa', 'en', 'ar'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                    lang === code
                      ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {code === 'fa' ? 'فارسی' : code === 'ar' ? 'عربي' : 'EN'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3] transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {theme === 'dark' ? t.common.themeLight : t.common.themeDark}
              </span>
            </button>
            <PWAInstallButton compact />
          </div>
        </div>
      </div>

      {/* Hero Section: Balanced 2-Column Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="text-xs font-medium text-[#0D9488] dark:text-[#22C6A3] flex items-center gap-2">
              <span>{t.brandName}</span>
              <span aria-hidden="true">·</span>
              <span>{t.slogan}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.25] tracking-tight text-slate-950 dark:text-[#EEF4FF] text-balance">
              {t.hero.headline}
            </h1>

            <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
              {t.hero.subheadline}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => navigate(user ? '/app/studio' : '/register')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/platforms')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-[#23334E] text-sm font-medium text-slate-800 dark:text-[#EEF4FF] hover:border-[#38BDF8] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t.hero.secondaryCta}</span>
              </button>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-[#23334E] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t.hero.trustIran}</span>
              <span aria-hidden="true">·</span>
              <span>{t.hero.trustSecurity}</span>
              <span aria-hidden="true">·</span>
              <span>{t.hero.trustStudio}</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#23334E] bg-[#141F32]">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/hero_studio_broadcast_1795611916265.jpg"
                  alt="Kasit Stream live multistreaming studio"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[320px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0B1220] to-[#141F32]">
                  <Radio className="w-12 h-12 text-[#22C6A3] mb-3" />
                  <p className="text-sm font-semibold text-[#EEF4FF]">{t.brandName}</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/90 via-[#0B1220]/20 to-transparent flex items-end p-6">
                <div className="w-full flex flex-wrap items-center justify-between gap-4 text-xs text-[#EEF4FF]">
                  <div>
                    <p className="font-semibold text-sm">
                      {lang === 'fa'
                        ? 'معماری پخش هم‌زمان کم‌تأخیر'
                        : lang === 'ar'
                        ? 'هندسة البث المتزامن منخفض التأخير'
                        : 'Low-Latency Multistream Relay Architecture'}
                    </p>
                    <p className="text-slate-300 mt-0.5 font-mono tabular-nums">
                      RTMP · RTMPS · SRT · WebRTC · Stream Copy &amp; Transcode
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/app/studio')}
                    className="px-3.5 py-2 rounded-lg bg-[#38BDF8] text-[#06211B] font-semibold whitespace-nowrap shrink-0 hover:opacity-90"
                  >
                    {lang === 'fa' ? 'باز کردن استودیو' : 'Open Studio'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Pipeline Strip */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '01',
              titleFa: 'ورودی یکتا (Ingest)',
              titleEn: 'Single Ingest',
              descFa: 'OBS، استودیو مرورگر، موبایل یا فایل ضبط‌شده',
              descEn: 'OBS, Browser Studio, Mobile WebRTC, or Pre-recorded',
            },
            {
              step: '02',
              titleFa: 'بررسی و آماده‌سازی مسیر',
              titleEn: 'Stream Verification',
              descFa: 'بررسی سلامت جریان و آماده‌سازی امن مقصدهای پخش',
              descEn: 'Automatic stream health checks and safe destination routing',
            },
            {
              step: '03',
              titleFa: 'پردازش هوشمند',
              titleEn: 'Copy or Transcode',
              descFa: 'Stream Copy بدون فشار CPU یا تبدیل 16:9 / 9:16 / 1:1',
              descEn: 'Zero-copy relay or controlled NVENC/QSV/CPU transcoding',
            },
            {
              step: '04',
              titleFa: 'رله هم‌زمان مقصدها',
              titleEn: 'Multistream Fan-Out',
              descFa: 'مدیریت مستقل هر خروجی با اتصال مجدد خودکار و Circuit Breaker',
              descEn: 'Independent destination workers with exponential backoff',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5"
            >
              <div className="font-mono text-xs font-semibold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                {item.step}
              </div>
              <h2 className="mt-2 text-sm font-semibold text-slate-900 dark:text-[#EEF4FF]">
                {lang === 'fa' ? item.titleFa : item.titleEn}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {lang === 'fa' ? item.descFa : item.descEn}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Supported Platforms Showcase */}
      <section className="border-y border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#0F1829]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-[#EEF4FF]">
                {lang === 'fa'
                  ? 'پشتیبانی از شبکه‌های اجتماعی ایرانی، خارجی و سرورهای اختصاصی'
                  : lang === 'ar'
                  ? 'دعم المنصات الإيرانية والعالمية وخوادم البث المخصصة'
                  : 'Iranian, Global & Infrastructure Platforms'}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                {lang === 'fa'
                  ? 'اتصال مستقیم با Stream Key و Server URL بدون الزام به API Key، با امکان افزودن چندین کانال از هر پلتفرم.'
                  : 'Connect multiple channels per platform directly with your Stream Keys—no API Key required.'}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1220] border border-slate-200 dark:border-[#23334E] self-start">
              {(
                [
                  { id: 'all', labelFa: 'همه', labelEn: 'All' },
                  { id: 'iranian', labelFa: 'ایرانی', labelEn: 'Iranian' },
                  { id: 'international', labelFa: 'خارجی', labelEn: 'Global' },
                  { id: 'infrastructure', labelFa: 'زیرساخت و RTMP', labelEn: 'Infra & SRT' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPlatformTab(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    platformTab === tab.id
                      ? 'bg-white dark:bg-[#141F32] text-slate-900 dark:text-[#22C6A3] shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'fa' ? tab.labelFa : tab.labelEn}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredPlatforms.map((plat) => (
              <button
                key={plat.id}
                type="button"
                onClick={() => navigate(`/platforms/${plat.slug}`)}
                className="text-start rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#141F32] p-4 hover:border-[#22C6A3] transition-colors flex items-start gap-3"
              >
                <PlatformMark slug={plat.slug} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#EEF4FF] truncate">
                    {lang === 'fa' ? plat.nameFa : lang === 'ar' ? plat.nameAr : plat.nameEn}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono">{plat.protocols.join('/')}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        plat.verificationStatus === 'needs_review'
                          ? 'text-amber-600 dark:text-[#F59E0B]'
                          : 'text-[#0D9488] dark:text-[#22C6A3]'
                      }
                    >
                      {plat.verificationStatus === 'needs_review'
                        ? t.common.needsReview
                        : plat.verificationStatus === 'verified'
                        ? t.common.verified
                        : t.common.perChannel}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => navigate('/platforms')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D9488] dark:text-[#22C6A3] hover:underline"
            >
              <span>
                {lang === 'fa'
                  ? `مشاهده تمام ${PLATFORMS_SEED.length} پلتفرم و راهنمای دریافت کلید`
                  : `View all ${PLATFORMS_SEED.length} platforms & key guides`}
              </span>
              <ArrowIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Core Capabilities Asymmetric Bento */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa'
              ? 'معماری کامل استودیو تا زیرساخت چندسروری'
              : 'From Browser Studio to Multi-Node Infrastructure'}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'fa'
              ? 'هر بخش به‌صورت واقعی، ماژولار و امن برای پخش‌های تجاری، آموزشی و سازمانی طراحی شده است.'
              : 'Modular, production-grade broadcast tooling with strict security and zero external lock-in.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3] flex items-center justify-center mb-4">
                <Video className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-[#EEF4FF]">
                {lang === 'fa' ? 'استودیوی حرفه‌ای داخل مرورگر (Web Studio)' : 'Browser Live Studio'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {lang === 'fa'
                  ? 'پخش مستقیم با وب‌کم، میکروفون، اشتراک صفحه، تصویر در تصویر، افزودن لوگو، زیرنویس و متن متحرک، اتاق انتظار مهمانان و ضبط محلی بدون نیاز به نصب OBS.'
                  : 'Go live directly from Chrome/Firefox/Edge with camera, screen share, scenes, lower-thirds, logos, virtual backgrounds, guest waiting room, and local recording.'}
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-[#23334E] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>16:9 · 9:16 · 1:1 Canvas Compositor</span>
              <button
                type="button"
                onClick={() => navigate('/app/studio')}
                className="font-semibold text-[#0D9488] dark:text-[#22C6A3] hover:underline"
              >
                {lang === 'fa' ? 'ورود به استودیو' : 'Open Studio'}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6">
            <div className="w-10 h-10 rounded-lg bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-[#EEF4FF]">
              {lang === 'fa' ? 'حفظ حریم خصوصی و امنیت حساب' : 'Account Privacy & Protection'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'fa'
                ? 'حفظ محرمانگی کامل کلیدهای پخش، دسترسی اختصاصی به کانال‌های شخصی و محافظت پیوسته از اطلاعات حساب در تمام مراحل پخش.'
                : 'Full confidentiality for your stream credentials, private channel isolation, and continuous account protection.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6">
            <div className="w-10 h-10 rounded-lg bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3] flex items-center justify-center mb-4">
              <Cpu className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-[#EEF4FF]">
              {lang === 'fa' ? 'موتور هوش مصنوعی Kasit AI' : 'Local-First Kasit AI Engine'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'fa'
                ? 'پشتیبانی از مدل‌های متن‌باز محلی (Faster-Whisper، Vosk، Silero VAD، RNNoise) برای زیرنویس زنده، خلاصه پخش، تشخیص اسپم و پیشنهاد بیت‌ریت.'
                : 'Open-source local worker architecture for speech-to-text, spam filtering, metadata generation, and bitrate recommendations.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6">
            <div className="w-10 h-10 rounded-lg bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center mb-4">
              <Layers className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-[#EEF4FF]">
              {lang === 'fa' ? 'ضبط سرور و پخش زمان‌بندی‌شده' : 'Recording & Pre-Recorded Scheduler'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'fa'
                ? 'ضبط MP4/MKV، لینک دانلود امضاشده با تاریخ انقضا، آپلود فایل و پخش ترتیبی/تکراری با رعایت قوانین پلتفرم‌های مقصد.'
                : 'MP4/MKV recording with signed expiring downloads, playlist queuing, and compliant scheduled playback.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6">
            <div className="w-10 h-10 rounded-lg bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3] flex items-center justify-center mb-4">
              <Globe className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-[#EEF4FF]">
              {lang === 'fa' ? 'استقرار ترکیبی ایران و خارج' : 'Hybrid Multi-Node Scaling'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'fa'
                ? 'توزیع بار بین گره‌های داخل و خارج کشور بر اساس بار CPU، RAM، GPU و دسترسی شبکه به مقصدها با Failover خودکار.'
                : 'Route ingest and relay nodes across Tehran, Frankfurt, and regional clusters with automated failover.'}
            </p>
          </div>
        </div>
      </section>

      {/* Pricing Summary */}
      <section className="border-t border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#0F1829]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-[#EEF4FF]">
                {lang === 'fa' ? 'پلن‌های شفاف اشتراک و درآمدزایی SaaS' : 'Transparent SaaS Plans'}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                {lang === 'fa'
                  ? 'ذخیره مبالغ در دیتابیس با واحد ریال و نمایش قابل تنظیم تومان، ریال یا دلار با جداسازی سه‌رقمی.'
                  : 'All billing amounts stored in exact integer Rials with configurable Toman / IRR / USD display.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/pricing')}
              className="text-sm font-semibold text-[#0D9488] dark:text-[#22C6A3] hover:underline"
            >
              {lang === 'fa' ? 'مقایسه کامل ۶ پلن' : 'Compare all 6 plans'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.slice(0, 3).map((plan) => (
              <div
                key={plan.id}
                className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#141F32] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'fa' ? plan.audienceFa : plan.audienceEn}
                  </div>
                  <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-[#EEF4FF]">
                    {lang === 'fa' ? plan.nameFa : plan.nameEn}
                  </h3>
                  <div className="mt-4 text-2xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
                    {formatMoney(plan.priceMonthlyRial, currency, lang, usdRate)}
                  </div>
                  <ul className="mt-5 space-y-2.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-[#23334E] pt-4">
                    <li className="flex justify-between">
                      <span>{lang === 'fa' ? 'مقصد هم‌زمان' : 'Destinations'}</span>
                      <span className="font-mono tabular-nums font-semibold">{plan.maxDestinations}</span>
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
                      <span>{lang === 'fa' ? 'ضبط ابری' : 'Cloud Recording'}</span>
                      <span>{plan.recordingEnabled ? (lang === 'fa' ? 'دارد' : 'Included') : (lang === 'fa' ? 'ندارد' : 'No')}</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(user ? '/app/subscription' : '/register')}
                  className="mt-6 w-full py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] hover:border-[#22C6A3] text-sm font-semibold text-slate-900 dark:text-[#EEF4FF] transition-colors"
                >
                  {lang === 'fa' ? 'انتخاب پلن' : 'Select Plan'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Trust & CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0D9488] dark:text-[#22C6A3]">
              <ShieldCheck className="w-4 h-4" />
              <span>{t.developer}</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-[#EEF4FF]">
              {lang === 'fa'
                ? 'آماده راه‌اندازی اولین پخش هم‌زمان خود هستید؟'
                : 'Ready to launch your first multistream broadcast?'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {lang === 'fa'
                ? 'بدون نیاز به ثبت کلید آزمایشی جعلی؛ هم‌اکنون حساب خود را بسازید و اولین کانال استریم خود را متصل کنید.'
                : 'Create your account and connect your verified RTMP, RTMPS, or SRT destinations in under two minutes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(user ? '/app/dashboard' : '/register')}
            className="px-6 py-3 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90"
          >
            {user ? t.nav.dashboard : (lang === 'fa' ? 'ثبت‌نام و شروع' : 'Create Account')}
          </button>
        </div>
      </section>
    </div>
  );
};
