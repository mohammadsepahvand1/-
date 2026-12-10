import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, CreditCard, FileText, Receipt, Tag, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { SubscriptionPlan, UserAccount } from '../../types/kasit';
import { formatMoney, formatTrialRemaining } from '../../utils/formatters';

export const SubscriptionPage: React.FC = () => {
  const { lang, currency, setCurrency, user, token, setAuth, apiFetch, notify, navigate } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(SUBSCRIPTION_PLANS_SEED);
  const [usdRate, setUsdRate] = useState(700000);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountPercent: number } | null>(null);

  const tr = (fa: string, en: string, ar: string) => (lang === 'fa' ? fa : lang === 'ar' ? ar : en);

  const loadWalletAndPlans = useCallback(async () => {
    try {
      const [d, pRes] = await Promise.all([
        apiFetch<{ balanceRial: number; usdToRialRate?: number }>('/api/v1/wallet'),
        fetch('/api/v1/subscriptions/plans').then((r) => (r.ok ? r.json() : null)),
      ]);
      setBalanceRial(d.balanceRial || 0);
      if (typeof d.usdToRialRate === 'number') setUsdRate(d.usdToRialRate);
      if (Array.isArray(pRes?.plans)) setPlans(pRes.plans);
      if (typeof pRes?.rates?.usdToRialRate === 'number') setUsdRate(pRes.rates.usdToRialRate);
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch]);

  useEffect(() => {
    loadWalletAndPlans();
  }, [loadWalletAndPlans]);

  const checkDiscountCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promoInput.trim().toUpperCase();
    if (!trimmed) {
      setAppliedPromo(null);
      return;
    }
    const samplePaidPlan = plans.find((p) => p.priceMonthlyRial > 0) || plans[0];
    try {
      const res = await apiFetch<{ discountPercent: number; promoCode?: string }>('/api/v1/subscriptions/preview', {
        method: 'POST',
        body: JSON.stringify({ planId: samplePaidPlan.id, promoCode: trimmed }),
      });
      if (res.discountPercent > 0) {
        setAppliedPromo({ code: res.promoCode || trimmed, discountPercent: res.discountPercent });
        notify(
          tr(`کد تخفیف ${res.discountPercent}٪ روی پلن‌ها اعمال شد.`, `${res.discountPercent}% discount applied to paid plans.`, `تم تطبيق خصم ${res.discountPercent}%.`),
          'success'
        );
      }
    } catch (err) {
      setAppliedPromo(null);
      notify(err instanceof Error ? err.message : 'Invalid discount code', 'error');
    }
  };

  const activatePlan = async (planId: string, code: string) => {
    if (code === 'custom') {
      navigate('/contact');
      return;
    }
    setBusyPlanId(planId);
    try {
      const res = await apiFetch<{ user: UserAccount; balanceRial: number }>('/api/v1/subscriptions/change', {
        method: 'POST',
        body: JSON.stringify({ planId, promoCode: appliedPromo?.code || undefined }),
      });
      setAuth(token, res.user);
      setBalanceRial(res.balanceRial);
      setAppliedPromo(null);
      setPromoInput('');
      notify(tr('اشتراک شما با موفقیت فعال شد.', 'Subscription plan activated.', 'تم تفعيل الباقة بنجاح.'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to change plan', 'error');
    } finally {
      setBusyPlanId(null);
    }
  };

  const activeLookupId = user?.effectivePlanId || user?.planId;
  const currentPlan = plans.find((p) => p.id === activeLookupId) || plans[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#38BDF8]" />
            <span>{tr('مدیریت اشتراک و پلن‌ها', 'Subscription & Plans', 'الاشتراكات والباقات')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              'ارتقای آنی پلن از محل موجودی کیف پول، اعمال کد تخفیف و مشاهده سقف‌های فنی حساب',
              'Instant plan switching from wallet balance with discount code support and quota overview',
              'ترقية الباقة فوراً من رصيد المحفظة مع دعم أكواد الخصم'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5 text-xs">
            {(['toman', 'rial', 'usd'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={`px-2.5 py-1 rounded-md ${
                  currency === c
                    ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {c === 'toman' ? 'تومان' : c === 'rial' ? 'ریال' : 'USD'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('/app/invoices')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{tr('فاکتورها', 'Invoices', 'الفواتير')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/transactions')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{tr('تراکنش‌ها', 'Ledger', 'السجل')}</span>
          </button>
        </div>
      </div>

      {/* Current Plan, Billing Mode & Wallet Summary Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-slate-500">{tr('پلن فعال فعلی', 'Current Active Plan', 'الباقة النشطة حالياً')}</div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold text-[#0D9488] dark:text-[#22C6A3]">
              {lang === 'fa' ? currentPlan.nameFa : currentPlan.nameEn}
            </span>
            {user?.billingMode === 'payg' && (
              <span className="text-xs font-mono text-[#38BDF8]">· PAYG ACTIVE</span>
            )}
          </div>
          {user?.isTrialActive && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8]">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {tr(
                  `دوره ۱ روزه تست رایگان فعال — زمان باقی‌مانده: ${formatTrialRemaining(user.trialExpiresAt, lang)}`,
                  `1-Day Free Trial Active — ${formatTrialRemaining(user.trialExpiresAt, lang)} left`,
                  `التجربة المجانية نشطة — المتبقي: ${formatTrialRemaining(user.trialExpiresAt, lang)}`
                )}
              </span>
            </div>
          )}
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {currentPlan.maxDestinations} dest · {currentPlan.maxConcurrentStreams} concurrent · {currentPlan.maxResolution} ·{' '}
            {currentPlan.maxTrafficGb} GB traffic · {currentPlan.storageGb} GB storage
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="text-end">
            <div className="text-xs text-slate-500">{tr('موجودی کیف پول', 'Wallet Balance', 'رصيد المحفظة')}</div>
            <div className="text-lg font-bold font-mono tabular-nums">
              {formatMoney(balanceRial, currency, lang, usdRate)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/app/wallet')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
          >
            <Wallet className="w-4 h-4" />
            <span>{tr('شارژ کیف پول / PAYG', 'Top Up / PAYG', 'شحن المحفظة')}</span>
          </button>
        </div>
      </div>

      {/* Discount Promo Code Strip */}
      <form
        onSubmit={checkDiscountCode}
        className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="flex items-center gap-2 font-semibold">
          <Tag className="w-4 h-4 text-[#22C6A3]" />
          <span>{tr('کد تخفیف خرید اشتراک دارید؟', 'Have a subscription discount code?', 'هل لديك رمز خصم؟')}</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={promoInput}
            onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
            placeholder={tr('مثلاً OFF20', 'e.g. OFF20', 'رمز الخصم')}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono uppercase"
          />
          <button
            type="submit"
            className="px-4 py-1.5 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold"
          >
            {tr('اعمال کد تخفیف', 'Apply Discount', 'تطبيق الخصم')}
          </button>
          {appliedPromo && (
            <span className="font-mono font-bold text-[#22C55E]">
              {appliedPromo.code} (-{appliedPromo.discountPercent}%)
            </span>
          )}
        </div>
      </form>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((p) => {
          const isActive = user?.planId === p.id;
          const discountedRial =
            appliedPromo && p.priceMonthlyRial > 0
              ? Math.max(0, Math.round(p.priceMonthlyRial * (1 - appliedPromo.discountPercent / 100)))
              : p.priceMonthlyRial;
          return (
            <div
              key={p.id}
              className={`rounded-2xl border p-5 space-y-3 flex flex-col justify-between ${
                isActive
                  ? 'border-[#22C6A3] bg-[#22C6A3]/5 dark:bg-[#22C6A3]/10'
                  : 'border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-base font-bold">{lang === 'fa' ? p.nameFa : p.nameEn}</div>
                  {isActive && (
                    <span className="inline-flex items-center gap-1 text-[#0D9488] dark:text-[#22C6A3] text-[11px] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{tr('فعال', 'Active', 'نشط')}</span>
                    </span>
                  )}
                </div>
                <div className="space-y-0.5">
                  {appliedPromo && p.priceMonthlyRial > 0 && p.code !== 'custom' && (
                    <div className="text-xs font-mono line-through text-slate-400 tabular-nums">
                      {formatMoney(p.priceMonthlyRial, currency, lang, usdRate)}
                    </div>
                  )}
                  <div className="text-lg font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                    {p.code === 'custom'
                      ? tr('توافقی', 'Custom', 'مخصص')
                      : discountedRial === 0
                      ? tr('رایگان', 'Free', 'مجاني')
                      : formatMoney(discountedRial, currency, lang, usdRate)}
                  </div>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <div>
                    {p.maxDestinations} {tr('مقصد', 'dest', 'وجهات')} · {p.maxConcurrentStreams}{' '}
                    {tr('پخش هم‌زمان', 'concurrent', 'متزامن')}
                  </div>
                  <div>
                    {p.maxResolution} · {p.maxTrafficGb} GB · {p.storageGb} GB {tr('فضا', 'storage', 'تخزين')}
                  </div>
                  <div>
                    {p.recordingEnabled ? 'REC ✓' : 'REC ✕'} · {p.aiEnabled ? 'Kasit AI ✓' : 'Kasit AI ✕'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={isActive || busyPlanId === p.id}
                onClick={() => activatePlan(p.id, p.code)}
                className={`w-full py-2 rounded-xl text-xs font-semibold ${
                  isActive
                    ? 'border border-[#22C6A3]/40 text-[#0D9488] dark:text-[#22C6A3] cursor-default'
                    : 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] hover:opacity-95'
                }`}
              >
                {isActive
                  ? tr('پلن فعلی شما', 'Current Plan', 'خطتك الحالية')
                  : p.code === 'custom'
                  ? tr('تماس با فروش', 'Contact Sales', 'تواصل مع المبيعات')
                  : busyPlanId === p.id
                  ? '...'
                  : tr('فعال‌سازی پلن', 'Activate Plan', 'تفعيل الخطة')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SubscriptionPage;
