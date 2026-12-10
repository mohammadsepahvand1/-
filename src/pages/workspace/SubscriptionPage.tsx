import React, { useCallback, useEffect, useState } from 'react';
import { Clock, CreditCard, Download, Tag } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { CurrencySwitcher } from '../../components/CurrencySwitcher';
import {
  HourlyPackageOffer,
  InvoiceItem,
  SubscriptionPlan,
  SystemSettings,
  UserAccount,
} from '../../types/kasit';
import { formatDateTime, formatMoney, formatRemainingTrial, getTrialModeLabel, getTrialStatusLabel } from '../../utils/formatters';

export const SubscriptionPage: React.FC = () => {
  const { lang, currency, user, token, setAuth, apiFetch, notify, navigate } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(SUBSCRIPTION_PLANS_SEED);
  const [hourlyPackages, setHourlyPackages] = useState<HourlyPackageOffer[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [rateConfig, setRateConfig] = useState<SystemSettings['rateConfig'] | null>(null);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [wRes, iRes, pRes] = await Promise.all([
        apiFetch<{ balanceRial: number; rateConfig?: SystemSettings['rateConfig'] }>('/api/v1/wallet'),
        apiFetch<{ invoices: InvoiceItem[] }>('/api/v1/invoices'),
        apiFetch<{
          plans: SubscriptionPlan[];
          hourlyPackages?: HourlyPackageOffer[];
          rateConfig?: SystemSettings['rateConfig'];
        }>('/api/v1/subscriptions/plans'),
      ]);
      setBalanceRial(wRes.balanceRial || 0);
      setInvoices(iRes.invoices || []);
      if (pRes.plans && pRes.plans.length > 0) setPlans(pRes.plans);
      if (Array.isArray(pRes.hourlyPackages)) setHourlyPackages(pRes.hourlyPackages);
      if (pRes.rateConfig) setRateConfig(pRes.rateConfig);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectPlan = async (planId: string) => {
    try {
      const res = await apiFetch<{ user: UserAccount; invoice: InvoiceItem; balanceRial: number }>(
        '/api/v1/subscriptions/change-plan',
        {
          method: 'POST',
          body: JSON.stringify({ planId, promoCode: promoCode.trim() || undefined }),
        }
      );
      setAuth(token, res.user);
      setBalanceRial(res.balanceRial);
      setInvoices((prev) => [res.invoice, ...prev]);
      notify(
        lang === 'fa'
          ? `اشتراک با موفقیت به ${res.invoice.planName} تغییر یافت.`
          : `Switched to ${res.invoice.planName}.`,
        'success'
      );
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Plan update error', 'warning');
    }
  };

  const buyHourlyPackage = async (packId: string) => {
    try {
      const res = await apiFetch<{ user: UserAccount; invoice: InvoiceItem; balanceRial: number }>(
        `/api/v1/hourly-packages/${packId}/buy`,
        {
          method: 'POST',
          body: JSON.stringify({ promoCode: promoCode.trim() || undefined }),
        }
      );
      setAuth(token, res.user);
      setBalanceRial(res.balanceRial);
      setInvoices((prev) => [res.invoice, ...prev]);
      notify(
        lang === 'fa'
          ? `بسته ساعتی (${res.invoice.planName}) خریداری و فعال شد.`
          : `Hourly package (${res.invoice.planName}) activated.`,
        'success'
      );
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Hourly package error', 'warning');
    }
  };

  const downloadInvoice = (inv: InvoiceItem) => {
    const blob = new Blob([JSON.stringify(inv, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${inv.invoiceNumber}.json`;
    a.click();
  };

  const activateTrialNow = async () => {
    try {
      const res = await apiFetch<{ user: UserAccount; message?: string }>('/api/v1/trial/activate', {
        method: 'POST',
      });
      if (res.user) setAuth(token, res.user);
      notify(res.message || (lang === 'fa' ? 'اعتبار ۱ روزه رایگان فعال شد.' : '1-day trial activated.'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Activation error', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'مدیریت اشتراک و ارتقای پلن' : 'Subscription & Plan Upgrades'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'مشاهده وضعیت دوره رایگان، اعتبار ساعتی، پلن‌های ماهانه و بسته‌های Pay-As-You-Go'
              : 'Manage trial status, hourly credits, monthly plans and promo discounts'}
          </p>
        </div>
        <CurrencySwitcher />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'موجودی کیف پول' : 'Wallet Balance'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
            {formatMoney(balanceRial, currency, lang, rateConfig?.usdToRialRate)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'اعتبار ساعتی باقی‌مانده' : 'Hourly Credits'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
            {Math.floor((user?.hourlyCreditsSeconds || 0) / 3600)}h {Math.floor(((user?.hourlyCreditsSeconds || 0) % 3600) / 60)}m
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 flex flex-col justify-between gap-2">
          <div>
            <div className="text-xs text-slate-500 flex items-center justify-between gap-2">
              <span>{lang === 'fa' ? 'دوره تست رایگان ۱ روزه' : '24h Trial Status'}</span>
              <span className="font-mono text-[11px]">{getTrialStatusLabel(user?.trialStatus, lang)}</span>
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
              {formatRemainingTrial(user?.trialEndsAt, lang, user?.trialStatus).label}
            </div>
          </div>
          {user?.trialStatus === 'ready_to_claim' && (
            <button
              type="button"
              onClick={activateTrialNow}
              className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-[11px] font-semibold"
            >
              {lang === 'fa' ? 'فعال‌سازی اعتبار ۱ روزه رایگان' : 'Activate 1-Day Trial'}
            </button>
          )}
          {user?.trialStatus === 'pending_verification' && (
            <button
              type="button"
              onClick={() => navigate('/verify-account')}
              className="px-3 py-1.5 rounded-lg bg-[#D97706] text-white text-[11px] font-semibold"
            >
              {lang === 'fa' ? 'تأیید حساب برای فعال‌سازی' : 'Verify Account Now'}
            </button>
          )}
        </div>
      </div>

      {hourlyPackages.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#22C6A3]" />
                <span>{lang === 'fa' ? 'بسته‌های ساعتی Pay-As-You-Go (بدون اشتراک ماهانه)' : 'Pay-As-You-Go Hourly Packages'}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'fa'
                  ? 'فقط به‌اندازه ساعات استریم بپردازید؛ زمان مصرفی پس از پایان هر پخش به‌صورت خودکار کسر می‌شود.'
                  : 'Purchase broadcast hours once and consume only the exact seconds you stream live.'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Tag className="w-4 h-4 text-[#38BDF8]" />
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder={lang === 'fa' ? 'کد تخفیف (اختیاری)' : 'Promo code'}
                dir="ltr"
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono w-40"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {hourlyPackages.map((pack) => (
              <div
                key={pack.id}
                className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold">{lang === 'fa' ? pack.nameFa : pack.nameEn}</div>
                  <div className="text-xs font-mono text-slate-500 mt-0.5">{pack.hours} {lang === 'fa' ? 'ساعت اعتبار پخش' : 'Broadcast Hours'}</div>
                  <div className="mt-2 text-lg font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                    {formatMoney(pack.priceRial, currency, lang, rateConfig?.usdToRialRate)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => buyHourlyPackage(pack.id)}
                  className="w-full py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                >
                  {lang === 'fa' ? 'خرید و افزودن ساعت' : 'Purchase Hours'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {rateConfig && (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <span>
            {lang === 'fa'
              ? `دوره رایگان ثبت‌نام جدید: ${rateConfig.freeTrialHours} ساعت (${getTrialModeLabel(rateConfig.trialActivationMode, lang)}) · مالیات: ${rateConfig.taxPercent}%`
              : `New Signup Trial: ${rateConfig.freeTrialHours}h (${getTrialModeLabel(rateConfig.trialActivationMode, lang)}) · Tax: ${rateConfig.taxPercent}%`}
          </span>
          <span className="font-mono text-slate-500 tabular-nums">
            {lang === 'fa' ? 'ترافیک اضافه:' : 'Extra Traffic:'}{' '}
            {formatMoney(rateConfig.extraTrafficPerGbRial, currency, lang, rateConfig.usdToRialRate)} / GB ·{' '}
            {lang === 'fa' ? 'فضای اضافه:' : 'Extra Storage:'}{' '}
            {formatMoney(rateConfig.extraStoragePerGbRial, currency, lang, rateConfig.usdToRialRate)} / GB
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((p) => {
          const isCurrent = user?.planId === p.id;
          return (
            <div
              key={p.id}
              className={`rounded-xl border p-5 space-y-3 flex flex-col justify-between ${
                isCurrent
                  ? 'border-[#22C6A3] bg-[#22C6A3]/5'
                  : 'border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-base font-bold">{lang === 'fa' ? p.nameFa : p.nameEn}</div>
                  {isCurrent && (
                    <span className="text-[11px] font-mono font-bold text-[#22C6A3]">ACTIVE</span>
                  )}
                </div>
                <div className="text-lg font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                  {p.code === 'custom' && p.priceMonthlyRial === 0
                    ? lang === 'fa'
                      ? 'توافقی'
                      : 'Custom'
                    : formatMoney(p.priceMonthlyRial, currency, lang, rateConfig?.usdToRialRate)}
                </div>
                <div className="text-xs text-slate-500">
                  {p.maxDestinations} dest · {p.maxResolution} · {p.maxTrafficGb} GB · {p.storageGb} GB
                </div>
              </div>
              {!(p.code === 'custom' && p.priceMonthlyRial === 0) && (
                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => selectPlan(p.id)}
                  className="w-full py-2 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3] disabled:opacity-40"
                >
                  {isCurrent
                    ? lang === 'fa'
                      ? 'پلن فعلی شما'
                      : 'Current Plan'
                    : p.trialDays > 0
                    ? lang === 'fa'
                      ? `شروع با ${p.trialDays} روز آزمایشی`
                      : `Start ${p.trialDays}d Trial`
                    : lang === 'fa'
                    ? 'فعال‌سازی / پرداخت از کیف پول'
                    : 'Activate Plan'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
        <h2 className="text-sm font-bold">{lang === 'fa' ? 'آخرین فاکتورهای اشتراک' : 'Recent Invoices'}</h2>
        {invoices.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {lang === 'fa' ? 'هنوز فاکتوری صادر نشده است.' : 'No invoices issued yet.'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {invoices.slice(0, 5).map((inv) => (
              <div
                key={inv.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold font-mono">{inv.invoiceNumber}</div>
                  <div className="text-slate-500 mt-0.5">
                    {inv.planName} · {formatDateTime(inv.issuedAt, lang)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold tabular-nums">
                    {formatMoney(inv.totalRial, currency, lang, rateConfig?.usdToRialRate)}
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadInvoice(inv)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
