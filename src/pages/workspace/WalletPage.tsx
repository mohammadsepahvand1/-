import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  Calculator,
  CreditCard,
  FileText,
  Gauge,
  Gift,
  HeartHandshake,
  Receipt,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import {
  ChannelTipEntry,
  PaygRatesConfig,
  PaygUsageRecord,
  PayoutRequest,
  SubscriptionPlan,
  WalletTransaction,
} from '../../types/kasit';
import { formatDateTime, formatDuration, formatMoney } from '../../utils/formatters';

export const WalletPage: React.FC = () => {
  const { lang, currency, setCurrency, user, refreshUser, apiFetch, notify, navigate } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(SUBSCRIPTION_PLANS_SEED);
  const [usdRate, setUsdRate] = useState(700000);
  const [billingMode, setBillingMode] = useState<'subscription' | 'payg'>('subscription');
  const [paygRates, setPaygRates] = useState<PaygRatesConfig>({
    enabled: true,
    rialPerStreamHour: 150000,
    rialPerExtraDestinationHour: 50000,
    rialPerGbTraffic: 40000,
  });
  const [paygUsageHistory, setPaygUsageHistory] = useState<PaygUsageRecord[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [receivedTips, setReceivedTips] = useState<ChannelTipEntry[]>([]);
  const [minPayoutRial, setMinPayoutRial] = useState(500000);
  const [settlementNote, setSettlementNote] = useState('');
  const [gateways, setGateways] = useState({
    zarinpalConfigured: false,
    zibalConfigured: false,
    idpayConfigured: false,
    stripeConfigured: false,
  });

  // Top-up state
  const [topupAmount, setTopupAmount] = useState(2000000);
  const [topupGateway, setTopupGateway] = useState<'sandbox' | 'zarinpal' | 'zibal' | 'idpay' | 'stripe'>('sandbox');
  const [toppingUp, setToppingUp] = useState(false);

  // Gift Promo redeem state
  const [promoCode, setPromoCode] = useState('');
  const [redeemingPromo, setRedeemingPromo] = useState(false);

  // Bank Payout request state
  const [payoutAmount, setPayoutAmount] = useState(500000);
  const [shabaIban, setShabaIban] = useState('');
  const [accountHolderName, setAccountHolderName] = useState(user?.fullName || '');
  const [bankName, setBankName] = useState('');
  const [requestingPayout, setRequestingPayout] = useState(false);

  // Interactive PAYG Estimator inputs
  const [estHours, setEstHours] = useState(2);
  const [estDestinations, setEstDestinations] = useState(3);
  const [estBitrateMbps, setEstBitrateMbps] = useState(4.5);

  const tr = (fa: string, en: string, ar: string) => (lang === 'fa' ? fa : lang === 'ar' ? ar : en);

  const loadWallet = useCallback(async () => {
    try {
      const [d, pRes] = await Promise.all([
        apiFetch<{
          balanceRial: number;
          gateways: typeof gateways;
          billingMode?: 'subscription' | 'payg';
          paygRates?: PaygRatesConfig;
          paygUsageHistory?: PaygUsageRecord[];
          payoutRequests?: PayoutRequest[];
          receivedTips?: ChannelTipEntry[];
          usdToRialRate?: number;
          financeConfig?: { minPayoutRial: number; settlementNoteFa?: string; settlementNoteEn?: string };
        }>('/api/v1/wallet'),
        fetch('/api/v1/subscriptions/plans').then((r) => (r.ok ? r.json() : null)),
      ]);
      setBalanceRial(d.balanceRial || 0);
      if (d.gateways) setGateways(d.gateways);
      if (d.billingMode) setBillingMode(d.billingMode);
      if (d.paygRates) setPaygRates(d.paygRates);
      if (Array.isArray(d.paygUsageHistory)) setPaygUsageHistory(d.paygUsageHistory);
      if (Array.isArray(d.payoutRequests)) setPayoutRequests(d.payoutRequests);
      if (Array.isArray(d.receivedTips)) setReceivedTips(d.receivedTips);
      if (typeof d.usdToRialRate === 'number') setUsdRate(d.usdToRialRate);
      if (d.financeConfig) {
        setMinPayoutRial(d.financeConfig.minPayoutRial || 500000);
        setSettlementNote(
          lang === 'fa' ? d.financeConfig.settlementNoteFa || '' : d.financeConfig.settlementNoteEn || ''
        );
      }
      if (Array.isArray(pRes?.plans)) setPlans(pRes.plans);
      if (typeof pRes?.rates?.usdToRialRate === 'number') setUsdRate(pRes.rates.usdToRialRate);
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch, lang]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  useEffect(() => {
    if (user?.fullName && !accountHolderName) {
      setAccountHolderName(user.fullName);
    }
  }, [user, accountHolderName]);

  const switchBillingMode = async (nextMode: 'subscription' | 'payg') => {
    try {
      await apiFetch('/api/v1/wallet/billing-mode', {
        method: 'POST',
        body: JSON.stringify({ billingMode: nextMode }),
      });
      setBillingMode(nextMode);
      await refreshUser();
      notify(
        nextMode === 'payg'
          ? tr('حالت پرداخت مصرفی (Pay-As-You-Go) فعال شد.', 'Switched to Pay-As-You-Go wallet metering.', 'تم التبديل إلى الدفع حسب الاستخدام.')
          : tr('حالت اشتراک ماهانه فعال شد.', 'Switched to monthly subscription billing.', 'تم التبديل إلى الاشتراك الشهري.'),
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Billing mode update failed', 'error');
    }
  };

  const testCheckout = async (gateway: string) => {
    try {
      await apiFetch('/api/v1/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({ gateway }),
      });
      notify(tr('درگاه آماده پرداخت است.', 'Gateway is active and ready.', 'البوابة جاهزة للدفع.'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gateway unavailable', 'warning');
    }
  };

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setToppingUp(true);
    try {
      const res = await apiFetch<{ balanceRial: number; transaction: WalletTransaction }>('/api/v1/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ amountRial: Number(topupAmount), gateway: topupGateway }),
      });
      setBalanceRial(res.balanceRial);
      notify(tr('کیف پول با موفقیت شارژ شد.', 'Wallet topped up successfully.', 'تم شحن المحفظة بنجاح.'), 'success');
      loadWallet();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Top-up failed', 'error');
    } finally {
      setToppingUp(false);
    }
  };

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setRedeemingPromo(true);
    try {
      const res = await apiFetch<{ balanceRial: number; bonusRial: number }>('/api/v1/wallet/redeem-promo', {
        method: 'POST',
        body: JSON.stringify({ code: promoCode.trim() }),
      });
      setBalanceRial(res.balanceRial);
      setPromoCode('');
      notify(
        tr(
          `کد هدیه اعمال شد و ${formatMoney(res.bonusRial, currency, lang, usdRate)} به کیف پول افزوده شد.`,
          `Gift code redeemed (+${formatMoney(res.bonusRial, currency, lang, usdRate)}).`,
          'تم استرداد رمز الهدية بنجاح.'
        ),
        'success'
      );
      loadWallet();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Promo redeem failed', 'error');
    } finally {
      setRedeemingPromo(false);
    }
  };

  const handlePayoutRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingPayout(true);
    try {
      const res = await apiFetch<{ balanceRial: number; payout: PayoutRequest }>('/api/v1/wallet/payout', {
        method: 'POST',
        body: JSON.stringify({
          amountRial: Number(payoutAmount),
          shabaIban,
          accountHolderName,
          bankName,
        }),
      });
      setBalanceRial(res.balanceRial);
      setShabaIban('');
      notify(
        tr(
          'درخواست تسویه حساب بانکی ثبت و مبلغ تا زمان واریز رزرو شد.',
          'Bank payout request submitted and reserved for settlement.',
          'تم إرسال طلب التسوية البنكية بنجاح.'
        ),
        'success'
      );
      loadWallet();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Payout request failed', 'error');
    } finally {
      setRequestingPayout(false);
    }
  };

  const currentPlan = plans.find((p) => p.id === (user?.effectivePlanId || user?.planId)) || plans[0];

  const estTrafficGb = Number(
    ((((estBitrateMbps * 1000 * estDestinations) / 8) * (estHours * 3600)) / (1024 * 1024)).toFixed(2)
  );
  const estTotalCost = Math.round(
    estHours * paygRates.rialPerStreamHour +
      estHours * Math.max(0, estDestinations - 1) * paygRates.rialPerExtraDestinationHour +
      estTrafficGb * paygRates.rialPerGbTraffic
  );

  const totalTipsRial = receivedTips.reduce((sum, item) => sum + item.amountRial, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#22C6A3]" />
            <span>{tr('پنل مالی، کیف پول و تسویه حساب', 'Wallet, Settlements & PAYG Billing', 'المحفظة والتسويات والفوترة')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              'شارژ آنلاین، کد هدیه، انتخاب مدل اشتراکی یا مصرفی، برآورد هزینه و درخواست تسویه به حساب بانکی',
              'Add funds, redeem gift codes, toggle subscription vs PAYG billing, and request bank payouts',
              'شحن الرصيد، استرداد رموز الهدايا، وطلب التسوية البنكية'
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
            onClick={() => navigate('/app/subscription')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
          >
            <CreditCard className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{tr('اشتراک‌ها', 'Plans', 'الخطط')}</span>
          </button>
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

      {/* Billing Mode & Active PAYG Unit Rates */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-5 space-y-2">
          <div className="text-xs font-bold flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-[#38BDF8]" />
            <span>{tr('مدل محاسبه هزینه حساب', 'Account Billing Model', 'نموذج الفوترة')}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => switchBillingMode('subscription')}
              className={`p-3 rounded-xl border text-start transition-colors ${
                billingMode === 'subscription'
                  ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-slate-900 dark:text-[#EEF4FF]'
                  : 'border-slate-200 dark:border-[#23334E] text-slate-500'
              }`}
            >
              <div className="font-bold">{tr('اشتراک ماهانه', 'Monthly Plan', 'اشتراك شهري')}</div>
              <div className="text-[11px] font-mono mt-0.5">
                {lang === 'fa' ? currentPlan.nameFa : currentPlan.nameEn}
              </div>
            </button>
            <button
              type="button"
              disabled={!paygRates.enabled}
              onClick={() => switchBillingMode('payg')}
              className={`p-3 rounded-xl border text-start transition-colors disabled:opacity-50 ${
                billingMode === 'payg'
                  ? 'border-[#38BDF8] bg-[#38BDF8]/10 text-slate-900 dark:text-[#EEF4FF]'
                  : 'border-slate-200 dark:border-[#23334E] text-slate-500'
              }`}
            >
              <div className="font-bold">{tr('پرداخت مصرفی (PAYG)', 'Pay-As-You-Go', 'الدفع حسب الاستخدام')}</div>
              <div className="text-[11px] font-mono mt-0.5">
                {paygRates.enabled
                  ? tr('کسر خودکار از کیف پول', 'Auto wallet metering', 'خصم تلقائي')
                  : tr('غیرفعال', 'Disabled', 'معطل')}
              </div>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs border-t lg:border-t-0 lg:border-s border-slate-200 dark:border-[#23334E] pt-4 lg:pt-0 lg:ps-5">
          <div>
            <div className="text-slate-500">{tr('نرخ هر ساعت پخش', 'Rate / Stream Hour', 'السعر / ساعة')}</div>
            <div className="mt-1 font-mono font-bold tabular-nums text-sm">
              {formatMoney(paygRates.rialPerStreamHour, currency, lang, usdRate)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">{tr('هر مقصد اضافی / ساعت', 'Extra Dest / Hour', 'وجهة إضافية / ساعة')}</div>
            <div className="mt-1 font-mono font-bold tabular-nums text-sm">
              {formatMoney(paygRates.rialPerExtraDestinationHour, currency, lang, usdRate)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">{tr('هر گیگابایت ترافیک', 'Rate / GB Traffic', 'السعر / غيغابايت')}</div>
            <div className="mt-1 font-mono font-bold tabular-nums text-sm">
              {formatMoney(paygRates.rialPerGbTraffic, currency, lang, usdRate)}
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Top-Up + Gift Promo vs Estimator + Gateways */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500">{tr('موجودی کیف پول', 'Wallet Balance', 'رصيد المحفظة')}</div>
                <div className="text-3xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3] mt-1">
                  {formatMoney(balanceRial, currency, lang, usdRate)}
                </div>
              </div>
              <span className="text-xs font-mono text-[#38BDF8]">
                {billingMode === 'payg' ? 'PAYG' : lang === 'fa' ? currentPlan.nameFa : currentPlan.nameEn}
              </span>
            </div>

            <form onSubmit={handleTopup} className="space-y-3 pt-3 border-t border-slate-200 dark:border-[#23334E]">
              <div className="text-xs font-bold">{tr('شارژ سریع کیف پول', 'Top-Up Wallet', 'شحن المحفظة')}</div>
              <div className="flex flex-wrap gap-2 text-xs">
                {[500000, 2000000, 5000000, 15000000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTopupAmount(preset)}
                    className={`px-2.5 py-1 rounded-lg border font-mono tabular-nums ${
                      topupAmount === preset
                        ? 'border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3]'
                        : 'border-slate-200 dark:border-[#23334E] text-slate-500'
                    }`}
                  >
                    {formatMoney(preset, currency, lang, usdRate)}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  type="number"
                  min={100000}
                  max={1000000000}
                  step={50000}
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                />
                <select
                  value={topupGateway}
                  onChange={(e) => setTopupGateway(e.target.value as typeof topupGateway)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                >
                  <option value="sandbox">{tr('پرداخت آزمایشی (تست)', 'Sandbox (Test)', 'بوابة تجريبية')}</option>
                  <option value="zarinpal">Zarinpal</option>
                  <option value="zibal">Zibal</option>
                  <option value="idpay">IDPay</option>
                  <option value="stripe">Stripe</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={toppingUp}
                className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold disabled:opacity-60"
              >
                {toppingUp
                  ? tr('در حال افزایش موجودی...', 'Processing...', 'جارٍ المعالجة...')
                  : tr('افزایش موجودی کیف پول', 'Add Funds to Wallet', 'إضافة رصيد')}
              </button>
            </form>

            {/* Gift Promo Code Box */}
            <form onSubmit={handleRedeemPromo} className="space-y-2 pt-3 border-t border-slate-200 dark:border-[#23334E]">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>{tr('اعمال کد هدیه اعتبار کیف پول', 'Redeem Wallet Gift Code', 'استرداد رمز هدية')}</span>
              </div>
              <div className="flex gap-2 text-xs">
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder={tr('مثلاً KASITGIFT', 'e.g. KASITGIFT', 'رمز الهدية')}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={redeemingPromo || !promoCode.trim()}
                  className="px-4 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold disabled:opacity-50"
                >
                  {redeemingPromo ? '...' : tr('ثبت کد', 'Redeem', 'تطبيق')}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {/* PAYG Interactive Cost Estimator */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#22C6A3]" />
                <span>{tr('محاسبه‌گر هزینه مصرفی پخش زنده', 'PAYG Broadcast Cost Estimator', 'حاسبة تكلفة البث')}</span>
              </h2>
              <span className="font-mono font-bold text-sm text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                {formatMoney(estTotalCost, currency, lang, usdRate)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">{tr('مدت پخش (ساعت)', 'Duration (hrs)', 'المدة (ساعات)')}</label>
                <input
                  type="number"
                  min={0.5}
                  max={48}
                  step={0.5}
                  value={estHours}
                  onChange={(e) => setEstHours(Math.max(0.5, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">{tr('تعداد مقصدها', 'Destinations', 'الوجهات')}</label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={estDestinations}
                  onChange={(e) => setEstDestinations(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">{tr('بیت‌ریت (Mbps)', 'Bitrate (Mbps)', 'معدل البت')}</label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  step={0.5}
                  value={estBitrateMbps}
                  onChange={(e) => setEstBitrateMbps(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                />
              </div>
            </div>
            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
              {tr('ترافیک برآوردی:', 'Estimated Traffic:', 'البيانات المتوقعة:')} {estTrafficGb} GB
            </div>
          </div>

          {/* Payment Gateways Status */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3 h-fit">
            <div className="text-sm font-bold">{tr('درگاه‌های پرداخت آنلاین', 'Online Payment Gateways', 'بوابات الدفع')}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                { id: 'zarinpal', label: 'زرین‌پال (Zarinpal)', ok: gateways.zarinpalConfigured },
                { id: 'zibal', label: 'زیبال (Zibal)', ok: gateways.zibalConfigured },
                { id: 'idpay', label: 'آیدی‌پی (IDPay)', ok: gateways.idpayConfigured },
                { id: 'stripe', label: 'Stripe (International)', ok: gateways.stripeConfigured },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => testCheckout(g.id)}
                  className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] text-start hover:border-[#38BDF8]"
                >
                  <div className="font-semibold">{g.label}</div>
                  <div className={`mt-1 text-[11px] ${g.ok ? 'text-[#22C55E]' : 'text-amber-500'}`}>
                    {g.ok
                      ? tr('فعال و آماده پرداخت', 'Active & Connected', 'مفعلة ومتصلة')
                      : tr('در انتظار فعال‌سازی توسط مدیر', 'Pending Activation', 'بانتظار التفعيل')}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bank Payout / Settlement Request & Received Viewer Tips */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handlePayoutRequest}
          className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <ArrowDownLeft className="w-4 h-4 text-[#38BDF8]" />
              <span>{tr('درخواست تسویه حساب بانکی (برداشت موجودی)', 'Bank Settlement / Payout Request', 'طلب تسوية بنكية')}</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              Min: {formatMoney(minPayoutRial, currency, lang, usdRate)}
            </span>
          </div>
          {settlementNote && <p className="text-xs text-slate-500">{settlementNote}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">{tr('مبلغ برداشت (ریال)', 'Amount (IRR)', 'المبلغ (ريال)')}</label>
              <input
                type="number"
                required
                min={minPayoutRial}
                max={Math.max(minPayoutRial, balanceRial)}
                step={50000}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">{tr('نام بانک (اختیاری)', 'Bank Name (Optional)', 'اسم البنك')}</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder={tr('مثلاً سامان / ملت / ملی', 'e.g. Saman / Mellat', 'اسم البنك')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">{tr('شماره شبا (IR + ۲۴ رقم)', 'Sheba IBAN (IR + 24 digits)', 'رقم الآيبان (IR + 24 رقم)')}</label>
              <input
                type="text"
                required
                value={shabaIban}
                onChange={(e) => setShabaIban(e.target.value.toUpperCase())}
                placeholder="IR000000000000000000000000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">{tr('نام صاحب حساب', 'Account Holder Name', 'اسم صاحب الحساب')}</label>
              <input
                type="text"
                required
                value={accountHolderName}
                onChange={(e) => setAccountHolderName(e.target.value)}
                placeholder={tr('نام و نام خانوادگی مطابق شبا', 'Full Name', 'الاسم الكامل')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={requestingPayout || balanceRial < minPayoutRial}
            className="px-5 py-2.5 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold hover:bg-[#22C6A3]/10 disabled:opacity-50"
          >
            {requestingPayout
              ? '...'
              : tr('ثبت درخواست تسویه به حساب بانکی', 'Submit Payout Request', 'إرسال طلب السحب')}
          </button>

          {payoutRequests.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] space-y-2">
              <div className="text-xs font-bold text-slate-500">{tr('سوابق درخواست‌های تسویه', 'Your Payout History', 'سجل طلبات التسوية')}</div>
              <div className="divide-y divide-slate-100 dark:divide-[#23334E] text-xs max-h-48 overflow-y-auto">
                {payoutRequests.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono font-semibold tabular-nums">
                        {formatMoney(p.amountRial, currency, lang, usdRate)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {p.shabaIban.slice(0, 8)}...{p.shabaIban.slice(-4)} · {formatDateTime(p.createdAt, lang)}
                      </div>
                      {p.referenceCode && (
                        <div className="font-mono text-[11px] text-[#22C55E]">Ref: {p.referenceCode}</div>
                      )}
                    </div>
                    <span
                      className={`font-mono font-semibold uppercase ${
                        p.status === 'paid'
                          ? 'text-[#22C55E]'
                          : p.status === 'rejected'
                          ? 'text-[#EF4444]'
                          : 'text-amber-500'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Viewer Tips Received */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-[#22C6A3]" />
              <span>{tr('حمایت‌های مالی دریافتی از بینندگان', 'Creator Tips Received', 'الدعم المالي المستلم')}</span>
            </h2>
            <span className="font-mono font-bold text-xs text-[#22C55E] tabular-nums">
              +{formatMoney(totalTipsRial, currency, lang, usdRate)}
            </span>
          </div>
          {receivedTips.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {tr(
                'هنوز حمایت مالی از صفحه پخش عمومی شما ثبت نشده است.',
                'No direct viewer tips received on your public watch page yet.',
                'لا توجد مساهمات مالية مستلمة بعد.'
              )}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#23334E] max-h-64 overflow-y-auto text-xs">
              {receivedTips.map((tip) => (
                <div key={tip.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold">{tip.senderName}</div>
                    {tip.message && <div className="text-slate-500">{tip.message}</div>}
                    <div className="text-[11px] font-mono text-slate-400">{formatDateTime(tip.createdAt, lang)}</div>
                  </div>
                  <span className="font-mono font-bold text-[#22C55E] tabular-nums">
                    +{formatMoney(tip.amountRial, currency, lang, usdRate)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Metered PAYG Sessions Ledger */}
      {paygUsageHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{tr('تاریخچه مصرف و کسر PAYG استریم‌ها', 'Metered PAYG Broadcast Ledger', 'سجل استهلاك PAYG')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                <tr>
                  <th className="text-start py-2">{tr('استریم', 'Stream', 'البث')}</th>
                  <th className="text-start py-2">{tr('مدت / مقصد', 'Duration / Dest', 'المدة / الوجهات')}</th>
                  <th className="text-start py-2">{tr('ترافیک', 'Traffic', 'البيانات')}</th>
                  <th className="text-start py-2">{tr('هزینه', 'Billed', 'المبلغ')}</th>
                  <th className="text-end py-2">{tr('زمان', 'Time', 'الوقت')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#23334E] font-mono tabular-nums">
                {paygUsageHistory.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 font-sans font-semibold">{item.streamTitle}</td>
                    <td className="py-2">
                      {formatDuration(item.durationSeconds)} · {item.destinationsCount} dst
                    </td>
                    <td className="py-2">{item.estimatedTrafficGb} GB</td>
                    <td className="py-2 text-[#0D9488] dark:text-[#22C6A3] font-semibold">
                      {formatMoney(item.totalCostRial, currency, lang, usdRate)}
                    </td>
                    <td className="py-2 text-end text-slate-500">{formatDateTime(item.createdAt, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default WalletPage;
