import React, { useEffect, useState } from 'react';
import { Check, Gauge } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { formatMoney } from '../../utils/formatters';
import { CurrencyDisplay, PaygRatesConfig, SubscriptionPlan } from '../../types/kasit';

export const PricingPage: React.FC = () => {
  const { lang, currency, setCurrency, navigate, user } = useApp();
  const [plans, setPlans] = useState<SubscriptionPlan[]>(SUBSCRIPTION_PLANS_SEED);
  const [usdRate, setUsdRate] = useState(700000);
  const [trialHours, setTrialHours] = useState(24);
  const [paygRates, setPaygRates] = useState<PaygRatesConfig>({
    enabled: true,
    rialPerStreamHour: 150000,
    rialPerExtraDestinationHour: 50000,
    rialPerGbTraffic: 40000,
  });

  useEffect(() => {
    fetch('/api/v1/subscriptions/plans')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.plans)) setPlans(d.plans);
        if (typeof d?.rates?.usdToRialRate === 'number') setUsdRate(d.rates.usdToRialRate);
        if (typeof d?.rates?.freeTrialHours === 'number') setTrialHours(d.rates.freeTrialHours);
        if (d?.rates?.paygRates) setPaygRates(d.rates.paygRates);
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
              ? `شامل ${trialHours} ساعت (${Math.max(1, Math.round(trialHours / 24))} روز) تست رایگان اولیه برای هر کاربر. مبالغ پایه بر حسب ریال و قابل تنظیم توسط مدیریت هستند.`
              : `Includes ${trialHours}h initial free trial for every user. Live pricing managed in Rials with Toman, IRR, or USD display.`}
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

      {/* Transparent Pay-As-You-Go (PAYG) Option */}
      {paygRates.enabled && (
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-[#EEF4FF] flex items-center gap-2">
                <Gauge className="w-5 h-5 text-[#22C6A3]" />
                <span>
                  {lang === 'fa'
                    ? 'گزینه مصرفی بدون اشتراک ماهانه (Pay-As-You-Go)'
                    : 'Flexible Pay-As-You-Go (PAYG) Wallet Metering'}
                </span>
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {lang === 'fa'
                  ? 'بدون نیاز به خرید اشتراک ثابت ماهانه، کیف پول خود را شارژ کنید و فقط به ازای ساعت پخش زنده، مقصد اضافه و ترافیک مصرفی بپردازید.'
                  : 'Top up your wallet once and pay strictly per broadcast hour, extra simultaneous output, and traffic consumed.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(user ? '/app/wallet' : '/register')}
              className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
            >
              {user
                ? lang === 'fa'
                  ? 'فعال‌سازی در کیف پول'
                  : 'Enable in Wallet'
                : lang === 'fa'
                ? 'شروع با کیف پول مصرفی'
                : 'Start with PAYG'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-4">
              <div className="text-xs text-slate-500">
                {lang === 'fa' ? 'نرخ پایه هر ساعت پخش زنده' : 'Base Broadcast / Hour'}
              </div>
              <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
                {formatMoney(paygRates.rialPerStreamHour, currency, lang, usdRate)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-4">
              <div className="text-xs text-slate-500">
                {lang === 'fa' ? 'هر مقصد خروجی اضافه / ساعت' : 'Extra Output Destination / Hour'}
              </div>
              <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-[#38BDF8]">
                {formatMoney(paygRates.rialPerExtraDestinationHour, currency, lang, usdRate)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-4">
              <div className="text-xs text-slate-500">
                {lang === 'fa' ? 'هر گیگابایت ترافیک مصرفی' : 'Traffic Usage / GB'}
              </div>
              <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-amber-500">
                {formatMoney(paygRates.rialPerGbTraffic, currency, lang, usdRate)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PricingPage;
