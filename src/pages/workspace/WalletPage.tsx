import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CurrencySwitcher } from '../../components/CurrencySwitcher';
import { SystemSettings, WalletTransaction } from '../../types/kasit';
import { formatDateTime, formatMoney, formatRemainingTrial } from '../../utils/formatters';

export const WalletPage: React.FC = () => {
  const { lang, currency, user, apiFetch, notify } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [rateConfig, setRateConfig] = useState<SystemSettings['rateConfig'] | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [gateways, setGateways] = useState({
    zarinpalConfigured: false,
    zibalConfigured: false,
    idpayConfigured: false,
    stripeConfigured: false,
  });

  const loadWallet = useCallback(async () => {
    try {
      const wRes = await apiFetch<{
        balanceRial: number;
        transactions: WalletTransaction[];
        gateways: typeof gateways;
        rateConfig?: SystemSettings['rateConfig'];
      }>('/api/v1/wallet');
      setBalanceRial(wRes.balanceRial || 0);
      setTransactions(wRes.transactions || []);
      if (wRes.gateways) setGateways(wRes.gateways);
      if (wRes.rateConfig) setRateConfig(wRes.rateConfig);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const testCheckout = async (gateway: string) => {
    try {
      await apiFetch('/api/v1/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({ gateway }),
      });
      notify(lang === 'fa' ? 'درگاه آماده پرداخت است.' : 'Gateway ready.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gateway error', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'کیف پول، کد معرفی و درگاه‌ها' : 'Wallet, Referral & Gateways'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'موجودی ریالی/ارزی، دعوت دوستان با پاداش خودکار و وضعیت اتصال درگاه‌های پرداخت'
              : 'Account wallet balance, referral rewards, payment adapters and ledger history'}
          </p>
        </div>
        <CurrencySwitcher />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'موجودی کیف پول' : 'Wallet Balance'}</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
            {formatMoney(balanceRial, currency, lang, rateConfig?.usdToRialRate)}
          </div>
          {user?.trialEndsAt && (
            <div className="text-xs pt-2 border-t border-slate-100 dark:border-[#23334E] text-slate-600 dark:text-slate-300">
              {formatRemainingTrial(user.trialEndsAt, lang).label}
            </div>
          )}
          <div className="pt-2 border-t border-slate-100 dark:border-[#23334E] flex items-center justify-between text-xs">
            <span className="text-slate-500">{lang === 'fa' ? 'اعتبار ساعتی باقی‌مانده:' : 'Hourly Credits:'}</span>
            <span className="font-mono font-bold tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
              {Math.floor((user?.hourlyCreditsSeconds || 0) / 3600)}h {Math.floor(((user?.hourlyCreditsSeconds || 0) % 3600) / 60)}m
            </span>
          </div>
          {user?.referralCode && (
            <div className="pt-2 border-t border-slate-100 dark:border-[#23334E] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">{lang === 'fa' ? 'کد معرفی و لینک دعوت:' : 'Referral Code & Link:'}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(user.referralCode || '');
                      notify(lang === 'fa' ? 'کد معرفی کپی شد.' : 'Referral copied.', 'info');
                    }}
                    className="inline-flex items-center gap-1.5 font-mono font-bold text-[#38BDF8]"
                  >
                    <span>{user.referralCode}</span>
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/register?ref=${encodeURIComponent(user.referralCode || '')}`);
                      notify(lang === 'fa' ? 'لینک دعوت کپی شد.' : 'Invite link copied.', 'info');
                    }}
                    className="px-2 py-1 rounded-lg border border-slate-300 dark:border-[#23334E] text-[11px] hover:border-[#38BDF8]"
                  >
                    {lang === 'fa' ? 'کپی لینک' : 'Copy URL'}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  {lang === 'fa'
                    ? `پاداش معرفی (${rateConfig?.referralBonusPercent ?? 10}% از اولین خرید دوستان)`
                    : `Referral Reward (${rateConfig?.referralBonusPercent ?? 10}% first purchase bonus)`}
                </span>
                <span className="font-mono font-semibold text-[#22C6A3] tabular-nums">
                  {formatMoney(user.referralBonusEarnedRial || 0, currency, lang, rateConfig?.usdToRialRate)}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <div className="text-sm font-bold">{lang === 'fa' ? 'وضعیت Adapter درگاه‌های پرداخت' : 'Payment Gateway Adapters'}</div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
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
                    ? lang === 'fa'
                      ? 'متصل و تأییدشده'
                      : 'Configured'
                    : lang === 'fa'
                    ? 'در انتظار تنظیم کلید سرور (.env)'
                    : 'Awaiting Merchant Env Key'}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
        <h2 className="text-sm font-bold">{lang === 'fa' ? 'آخرین گردش‌های کیف پول' : 'Wallet Activity'}</h2>
        {transactions.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {lang === 'fa' ? 'تراکنشی ثبت نشده است.' : 'No transactions recorded yet.'}
          </p>
        ) : (
          <div className="space-y-2">
            {transactions.map((tr) => (
              <div
                key={tr.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold">{tr.description}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {tr.type} · {tr.status} · {formatDateTime(tr.createdAt, lang)}
                  </div>
                </div>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    tr.type === 'credit' || tr.type === 'referral_bonus'
                      ? 'text-[#22C6A3]'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {formatMoney(tr.amountRial, currency, lang, rateConfig?.usdToRialRate)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
