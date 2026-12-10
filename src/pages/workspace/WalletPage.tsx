import React, { useCallback, useEffect, useState } from 'react';
import { Receipt, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { WalletTransaction } from '../../types/kasit';
import { formatMoney } from '../../utils/formatters';

export const WalletPage: React.FC = () => {
  const { lang, currency, setCurrency, user, apiFetch, notify, navigate } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [gateways, setGateways] = useState({
    zarinpalConfigured: false,
    zibalConfigured: false,
    idpayConfigured: false,
    stripeConfigured: false,
  });
  const [topupAmount, setTopupAmount] = useState(2000000);
  const [topupGateway, setTopupGateway] = useState<'sandbox' | 'zarinpal' | 'zibal' | 'idpay' | 'stripe'>('sandbox');
  const [toppingUp, setToppingUp] = useState(false);

  const loadWallet = useCallback(async () => {
    try {
      const d = await apiFetch<{
        balanceRial: number;
        gateways: typeof gateways;
      }>('/api/v1/wallet');
      setBalanceRial(d.balanceRial || 0);
      if (d.gateways) setGateways(d.gateways);
    } catch {
      // handled by apiFetch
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

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setToppingUp(true);
    try {
      const res = await apiFetch<{ balanceRial: number; transaction: WalletTransaction }>('/api/v1/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ amountRial: Number(topupAmount), gateway: topupGateway }),
      });
      setBalanceRial(res.balanceRial);
      notify(lang === 'fa' ? 'کیف پول با موفقیت شارژ شد.' : 'Wallet topped up successfully.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Top-up failed', 'error');
    } finally {
      setToppingUp(false);
    }
  };

  const currentPlan = SUBSCRIPTION_PLANS_SEED.find((p) => p.id === user?.planId) || SUBSCRIPTION_PLANS_SEED[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'کیف پول و درگاه‌های پرداخت' : 'Wallet & Payment Adapters'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'افزایش اعتبار حساب و بررسی وضعیت درگاه‌های ریالی و بین‌المللی'
              : 'Add funds to your account wallet and inspect configured payment adapters'}
          </p>
        </div>

        <div className="flex items-center gap-2">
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
            onClick={() => navigate('/app/transactions')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{lang === 'fa' ? 'تراکنش‌ها' : 'Transactions'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'موجودی کیف پول' : 'Wallet Balance'}</div>
              <div className="text-3xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3] mt-1">
                {formatMoney(balanceRial, currency, lang)}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#38BDF8]/10 text-[#38BDF8] text-xs font-mono">
              {lang === 'fa' ? currentPlan.nameFa : currentPlan.nameEn}
            </span>
          </div>

          <form onSubmit={handleTopup} className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#23334E]">
            <div className="text-xs font-bold">{lang === 'fa' ? 'شارژ سریع کیف پول' : 'Top-Up Wallet'}</div>
            <div className="flex flex-wrap gap-2 text-xs">
              {[500000, 2000000, 5000000, 15000000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTopupAmount(preset)}
                  className={`px-2.5 py-1 rounded-lg border font-mono ${
                    topupAmount === preset
                      ? 'border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3]'
                      : 'border-slate-200 dark:border-[#23334E] text-slate-500'
                  }`}
                >
                  {formatMoney(preset, currency, lang)}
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
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              />
              <select
                value={topupGateway}
                onChange={(e) => setTopupGateway(e.target.value as typeof topupGateway)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
              >
                <option value="sandbox">{lang === 'fa' ? 'درگاه آزمایشی (Sandbox)' : 'Sandbox (Dev)'}</option>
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
                ? lang === 'fa'
                  ? 'در حال افزایش موجودی...'
                  : 'Processing...'
                : lang === 'fa'
                ? 'افزایش موجودی کیف پول'
                : 'Add Funds to Wallet'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3 h-fit">
          <div className="text-sm font-bold">{lang === 'fa' ? 'وضعیت Adapter درگاه‌های پرداخت' : 'Payment Gateway Adapters'}</div>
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
          <p className="text-[11px] text-slate-500">
            {lang === 'fa'
              ? 'در محیط توسعه و تست، درگاه آزمایشی Sandbox برای شارژ فوری کیف پول و فعال‌سازی پلن‌ها فعال است.'
              : 'In development mode, the Sandbox adapter lets you test instant wallet top-ups and plan activation.'}
          </p>
        </div>
      </div>
    </div>
  );
};

export default WalletPage;
