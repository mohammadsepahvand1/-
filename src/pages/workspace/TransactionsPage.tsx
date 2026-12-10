import React, { useCallback, useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WalletTransaction } from '../../types/kasit';
import { formatDateTime, formatMoney } from '../../utils/formatters';

export const TransactionsPage: React.FC = () => {
  const { lang, currency, setCurrency, apiFetch } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | 'credit' | 'debit'>('all');

  const loadLedger = useCallback(async () => {
    try {
      const d = await apiFetch<{ balanceRial: number; transactions: WalletTransaction[] }>('/api/v1/wallet');
      setBalanceRial(d.balanceRial || 0);
      setTransactions(d.transactions || []);
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const totalCredit = transactions
    .filter((tr) => tr.type === 'credit' || tr.type === 'refund' || tr.type === 'referral_bonus')
    .reduce((acc, tr) => acc + tr.amountRial, 0);
  const totalDebit = transactions
    .filter((tr) => tr.type === 'debit')
    .reduce((acc, tr) => acc + tr.amountRial, 0);

  const visible = transactions.filter((tr) => {
    if (typeFilter === 'all') return true;
    if (typeFilter === 'credit') return tr.type !== 'debit';
    return tr.type === 'debit';
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'گزارش تراکنش‌ها' : 'Transactions Ledger'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'ریز تراکنش‌های واریز، کسر اشتراک، درگاه پرداخت و وضعیت تسویه'
              : 'Complete financial ledger of wallet top-ups, plan charges, and gateways'}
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'موجودی فعلی' : 'Current Balance'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
            {formatMoney(balanceRial, currency, lang)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'مجموع واریزها' : 'Total Credits'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#22C55E]">
            +{formatMoney(totalCredit, currency, lang)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'مجموع هزینه‌ها' : 'Total Debits'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
            -{formatMoney(totalDebit, currency, lang)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'دفتر کل تراکنش‌ها' : 'Financial History'}</h2>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5 text-xs">
            {(['all', 'credit', 'debit'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setTypeFilter(f)}
                className={`px-3 py-1 rounded-md font-mono uppercase ${
                  typeFilter === f
                    ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa' ? 'تراکنشی ثبت نشده است.' : 'No transactions recorded yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                <tr>
                  <th className="text-start py-2">{lang === 'fa' ? 'نوع' : 'Type'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'شرح' : 'Description'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'درگاه' : 'Gateway'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'وضعیت' : 'Status'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'تاریخ' : 'Date'}</th>
                  <th className="text-end py-2">{lang === 'fa' ? 'مبلغ' : 'Amount'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                {visible.map((tr) => (
                  <tr key={tr.id}>
                    <td className="py-2.5 font-mono">
                      <span className={tr.type === 'credit' ? 'text-[#22C55E]' : 'text-[#38BDF8]'}>
                        {tr.type.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-2.5">{tr.description}</td>
                    <td className="py-2.5 font-mono text-slate-500">{tr.gateway || 'wallet'}</td>
                    <td className="py-2.5 font-mono text-slate-500">{tr.status}</td>
                    <td className="py-2.5 font-mono text-slate-500">{formatDateTime(tr.createdAt, lang)}</td>
                    <td className="py-2.5 text-end font-mono tabular-nums font-semibold">
                      {tr.type === 'credit' ? '+' : '-'}
                      {formatMoney(tr.amountRial, currency, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default TransactionsPage;
