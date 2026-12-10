import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { formatMoney } from '../../utils/formatters';
import { CurrencyDisplay, HourlyPackageOffer } from '../../types/kasit';

export const PricingPage: React.FC = () => {
  const { lang, currency, setCurrency, navigate, user } = useApp();
  const [plans, setPlans] = useState(SUBSCRIPTION_PLANS_SEED);
  const [hourlyPackages, setHourlyPackages] = useState<HourlyPackageOffer[]>([]);
  const [freeTrialHours, setFreeTrialHours] = useState(24);
  const [usdRate, setUsdRate] = useState(700000);

  useEffect(() => {
    fetch('/api/v1/subscriptions/plans')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.plans) && d.plans.length > 0) setPlans(d.plans);
        if (Array.isArray(d.hourlyPackages)) setHourlyPackages(d.hourlyPackages);
        if (d.rateConfig?.freeTrialHours !== undefined) setFreeTrialHours(d.rateConfig.freeTrialHours);
        if (d.rateConfig?.usdToRialRate) setUsdRate(d.rateConfig.usdToRialRate);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'تعرفه‌ها و پلن‌های اشتراک کاسیت استریم' : 'Kasit Stream Pricing & Plans'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'fa'
              ? `هر کاربر جدید بلافاصله پس از ثبت‌نام ${freeTrialHours} ساعت (۱ روز کامل) استفاده رایگان دارد. نرخ‌ها توسط مدیریت اصلی به‌روزرسانی می‌شوند.`
              : `Every new user receives ${freeTrialHours} hours (1 full day) of free access upon signup.`}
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
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-xl border p-6 flex flex-col justify-between bg-white dark:bg-[#141F32] ${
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
                {plan.code === 'custom' && plan.priceMonthlyRial === 0
                  ? lang === 'fa'
                    ? 'توافقی / سازمانی'
                    : 'Custom Quote'
                  : formatMoney(plan.priceMonthlyRial, currency, lang, usdRate)}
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
                  <span>{lang === 'fa' ? 'دوره رایگان' : 'Free Trial'}</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {plan.trialDays > 0 ? `${plan.trialDays} ${lang === 'fa' ? 'روز' : 'day'}` : '—'}
                  </span>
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
                navigate(
                  plan.code === 'custom' && plan.priceMonthlyRial === 0
                    ? '/contact'
                    : user
                    ? '/app/subscription'
                    : '/register'
                )
              }
              className={`mt-6 w-full py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                plan.code === 'pro'
                  ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                  : 'border border-slate-300 dark:border-[#23334E] hover:border-[#22C6A3]'
              }`}
            >
              {plan.code === 'custom' && plan.priceMonthlyRial === 0
                ? lang === 'fa'
                  ? 'درخواست مشاوره سازمانی'
                  : 'Contact Sales'
                : lang === 'fa'
                ? 'شروع با ۱ روز رایگان / فعال‌سازی'
                : 'Start 1-Day Trial'}
            </button>
          </div>
        ))}
      </div>

      {hourlyPackages.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-[#EEF4FF]">
              {lang === 'fa' ? 'بسته‌های ساعتی (Pay-As-You-Go)' : 'Pay-As-You-Go Hourly Packages'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'fa'
                ? 'بدون تعهد اشتراک ماهانه؛ ساعت مورد نیاز را تهیه کنید و هر زمان مایل بودید استریم بگیرید.'
                : 'No monthly commitment — buy exact broadcast hours and use them whenever you go live.'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {hourlyPackages.map((pack) => (
              <div
                key={pack.id}
                className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="text-base font-bold">{lang === 'fa' ? pack.nameFa : pack.nameEn}</div>
                  <div className="text-xs font-mono text-slate-500 mt-1">
                    {pack.hours} {lang === 'fa' ? 'ساعت اعتبار پخش زنده' : 'Broadcast Hours'}
                  </div>
                  <div className="mt-3 text-xl font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                    {formatMoney(pack.priceRial, currency, lang, usdRate)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(user ? '/app/subscription' : '/register')}
                  className="w-full py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
                >
                  {lang === 'fa' ? 'تهیه بسته ساعتی' : 'Get Hourly Pack'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
