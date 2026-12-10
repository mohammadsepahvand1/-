import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORMS_SEED } from '../../data/platforms';
import { PlatformMark } from '../../components/PlatformMark';
import { PlatformSpec } from '../../types/kasit';
import { ErrorStatePage } from './ErrorStatePage';

export const PlatformDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, t, navigate, user } = useApp();
  const [platform, setPlatform] = useState<PlatformSpec | null>(
    () => PLATFORMS_SEED.find((p) => p.slug === slug) || null
  );

  useEffect(() => {
    setPlatform(PLATFORMS_SEED.find((p) => p.slug === slug) || null);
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
                {lang === 'fa' ? '۲. مسیر امن ابری' : '2. Secure Cloud Routing'}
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

export default PlatformDetailPage;
