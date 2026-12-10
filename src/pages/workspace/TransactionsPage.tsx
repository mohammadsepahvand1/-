import React, { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CurrencySwitcher } from '../../components/CurrencySwitcher';
import { WalletTransaction } from '../../types/kasit';
import { formatDateTime, formatMoney } from '../../utils/formatters';

export const TransactionsPage: React.FC = () => {
  const { lang, currency, apiFetch } = useApp();
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);

  useEffect(() => {
    apiFetch<{ transactions: WalletTransaction[] }>('/api/v1/wallet')
      .then((res) => setTransactions(res.transactions || []))
      .catch(() => {});
  }, [apiFetch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'دفتر کل تراکنش‌های مالی' : 'Financial Transactions Ledger'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'گزارش کامل واریزها، کسر هزینه اشتراک و پاداش معرفی دوستان'
              : 'Complete ledger of credits, debits and referral bonus settlements'}
          </p>
        </div>
        <CurrencySwitcher />
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
        {transactions.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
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
                  {formatMoney(tr.amountRial, currency, lang)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
