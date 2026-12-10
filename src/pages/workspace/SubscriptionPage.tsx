import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { UserAccount } from '../../types/kasit';
import { formatMoney } from '../../utils/formatters';

export const SubscriptionPage: React.FC = () => {
  const { lang, currency, setCurrency, user, token, setAuth, apiFetch, notify, navigate } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    try {
      const d = await apiFetch<{ balanceRial: number }>('/api/v1/wallet');
      setBalanceRial(d.balanceRial || 0);
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const activatePlan = async (planId: string, code: string) => {
    if (code === 'custom') {
      navigate('/contact');
      return;
    }
    setBusyPlanId(planId);
    try {
      const res = await apiFetch<{ user: UserAccount; balanceRial: number }>('/api/v1/subscriptions/change', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      });
      setAuth(token, res.user);
      setBalanceRial(res.balanceRial);
      notify(lang === 'fa' ? 'اشتراک شما با موفقیت فعال شد.' : 'Subscription plan activated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to change plan', 'error');
    } finally {
      setBusyPlanId(null);
    }
  };

  const currentPlan = SUBSCRIPTION_PLANS_SEED.find((p) => p.id === user?.planId) || SUBSCRIPTION_PLANS_SEED[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'مدیریت اشتراک و پلن‌ها' : 'Subscription & Plans'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'ارتقای آنی پلن از محل موجودی کیف پول و مشاهده سقف‌های فنی حساب شما'
              : 'Instant plan switching from wallet balance and current account quota overview'}
          </p>
        </div>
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
      </div>

      {/* Current Plan & Wallet Summary Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'پلن فعال فعلی' : 'Current Active Plan'}</div>
          <div className="text-xl font-bold text-[#0D9488] dark:text-[#22C6A3]">
            {lang === 'fa' ? currentPlan.nameFa : currentPlan.nameEn}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {currentPlan.maxDestinations} dest · {currentPlan.maxConcurrentStreams} concurrent · {currentPlan.maxResolution} ·{' '}
            {currentPlan.maxTrafficGb} GB traffic · {currentPlan.storageGb} GB storage
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="text-end">
            <div className="text-xs text-slate-500">{lang === 'fa' ? 'موجودی کیف پول' : 'Wallet Balance'}</div>
            <div className="text-lg font-bold font-mono tabular-nums">
              {formatMoney(balanceRial, currency, lang)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/app/wallet')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
          >
            <Wallet className="w-4 h-4" />
            <span>{lang === 'fa' ? 'شارژ کیف پول' : 'Top Up Wallet'}</span>
          </button>
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {SUBSCRIPTION_PLANS_SEED.map((p) => {
          const isActive = user?.planId === p.id;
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
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#22C6A3]/20 text-[#0D9488] dark:text-[#22C6A3] text-[11px] font-semibold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{lang === 'fa' ? 'فعال' : 'Active'}</span>
                    </span>
                  )}
                </div>
                <div className="text-lg font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                  {p.code === 'custom'
                    ? lang === 'fa'
                      ? 'توافقی'
                      : 'Custom'
                    : p.priceMonthlyRial === 0
                    ? lang === 'fa'
                      ? 'رایگان'
                      : 'Free'
                    : formatMoney(p.priceMonthlyRial, currency, lang)}
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <div>
                    {p.maxDestinations} {lang === 'fa' ? 'مقصد' : 'dest'} · {p.maxConcurrentStreams}{' '}
                    {lang === 'fa' ? 'پخش هم‌زمان' : 'concurrent'}
                  </div>
                  <div>
                    {p.maxResolution} · {p.maxTrafficGb} GB · {p.storageGb} GB {lang === 'fa' ? 'فضا' : 'storage'}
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
                  ? lang === 'fa'
                    ? 'پلن فعلی شما'
                    : 'Current Plan'
                  : p.code === 'custom'
                  ? lang === 'fa'
                    ? 'تماس با فروش'
                    : 'Contact Sales'
                  : busyPlanId === p.id
                  ? '...'
                  : lang === 'fa'
                  ? 'فعال‌سازی پلن'
                  : 'Activate Plan'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SubscriptionPage;
