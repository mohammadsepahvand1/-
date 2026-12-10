import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, CreditCard, Download, FileText, HeartHandshake, Receipt, Search, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ChannelTipEntry, PayoutRequest, WalletTransaction } from '../../types/kasit';
import { formatDateTime, formatMoney } from '../../utils/formatters';

type LedgerTab = 'transactions' | 'payouts' | 'tips';

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const TransactionsPage: React.FC = () => {
  const { lang, currency, setCurrency, apiFetch, navigate } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [usdRate, setUsdRate] = useState(700000);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [receivedTips, setReceivedTips] = useState<ChannelTipEntry[]>([]);
  const [activeTab, setActiveTab] = useState<LedgerTab>('transactions');
  const [typeFilter, setTypeFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const tr = (fa: string, en: string, ar: string) => (lang === 'fa' ? fa : lang === 'ar' ? ar : en);

  const loadLedger = useCallback(async () => {
    try {
      const d = await apiFetch<{
        balanceRial: number;
        transactions: WalletTransaction[];
        payoutRequests?: PayoutRequest[];
        receivedTips?: ChannelTipEntry[];
        usdToRialRate?: number;
      }>('/api/v1/wallet');
      setBalanceRial(d.balanceRial || 0);
      setTransactions(d.transactions || []);
      if (Array.isArray(d.payoutRequests)) setPayoutRequests(d.payoutRequests);
      if (Array.isArray(d.receivedTips)) setReceivedTips(d.receivedTips);
      if (typeof d.usdToRialRate === 'number') setUsdRate(d.usdToRialRate);
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const totalCredit = useMemo(
    () =>
      transactions
        .filter((item) => item.type === 'credit' || item.type === 'refund' || item.type === 'referral_bonus')
        .reduce((acc, item) => acc + item.amountRial, 0),
    [transactions]
  );

  const totalDebit = useMemo(
    () => transactions.filter((item) => item.type === 'debit').reduce((acc, item) => acc + item.amountRial, 0),
    [transactions]
  );

  const totalTipsRial = useMemo(
    () => receivedTips.reduce((acc, tip) => acc + tip.amountRial, 0),
    [receivedTips]
  );

  const visibleTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((item) => {
      if (typeFilter === 'credit' && item.type === 'debit') return false;
      if (typeFilter === 'debit' && item.type !== 'debit') return false;
      if (!q) return true;
      return `${item.description} ${item.gateway || ''} ${item.type} ${item.status}`.toLowerCase().includes(q);
    });
  }, [transactions, typeFilter, searchQuery]);

  const exportCsv = () => {
    const header = ['ID', 'Type', 'Description', 'Gateway', 'Status', 'Amount (IRR)', 'Created At'];
    const rows = visibleTransactions.map((item) => [
      item.id,
      item.type,
      item.description,
      item.gateway || 'wallet',
      item.status,
      item.type === 'debit' ? -item.amountRial : item.amountRial,
      item.createdAt,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Nav */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#38BDF8]" />
            <span>{tr('گزارش تراکنش‌ها و دفتر کل مالی', 'Transactions & Financial Ledger', 'سجل المعاملات والدفتر المالي')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              'ریز تراکنش‌های واریز، کسر اشتراک و مصرف ساعتی، درخواست‌های تسویه بانکی شبا و حمایت‌های بینندگان',
              'Full financial ledger of wallet top-ups, plan & PAYG charges, bank settlements, and viewer tips',
              'سجل مالي كامل للشحن، الباقات، طلبات السحب ودعم المشاهدين'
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
            onClick={exportCsv}
            disabled={visibleTransactions.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Quick Navigation Strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => navigate('/app/wallet')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] hover:border-[#22C6A3]"
        >
          <Wallet className="w-3.5 h-3.5 text-[#22C6A3]" />
          <span>{tr('کیف پول و تسویه', 'Wallet & Payouts', 'المحفظة والسحب')}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/app/subscription')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] hover:border-[#22C6A3]"
        >
          <CreditCard className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span>{tr('اشتراک و پلن‌ها', 'Plans & Subscription', 'الاشتراك والباقات')}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/app/invoices')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] hover:border-[#22C6A3]"
        >
          <FileText className="w-3.5 h-3.5 text-amber-500" />
          <span>{tr('فاکتورهای رسمی', 'Official Invoices', 'الفواتير الرسمية')}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{tr('موجودی فعلی', 'Current Balance', 'الرصيد الحالي')}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
            {formatMoney(balanceRial, currency, lang, usdRate)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{tr('مجموع واریز و پاداش', 'Total Credits', 'إجمالي الإيداعات')}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#22C55E]">
            +{formatMoney(totalCredit, currency, lang, usdRate)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{tr('مجموع هزینه‌ها و برداشت', 'Total Debits', 'إجمالي المصروفات')}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
            -{formatMoney(totalDebit, currency, lang, usdRate)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{tr('حمایت‌های دریافتی کانال', 'Viewer Tips Received', 'الدعم المستلم')}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-500">
            {formatMoney(totalTipsRial, currency, lang, usdRate)}
          </div>
        </div>
      </div>

      {/* Tab Switcher + Ledger Container */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B1220] border border-slate-200 dark:border-[#23334E]">
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                activeTab === 'transactions'
                  ? 'bg-white dark:bg-[#141F32] text-[#0D9488] dark:text-[#22C6A3]'
                  : 'text-slate-500'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>{tr(`تراکنش‌ها (${transactions.length})`, `Transactions (${transactions.length})`, `المعاملات (${transactions.length})`)}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('payouts')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                activeTab === 'payouts'
                  ? 'bg-white dark:bg-[#141F32] text-[#0D9488] dark:text-[#22C6A3]'
                  : 'text-slate-500'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>{tr(`تسویه‌های بانکی (${payoutRequests.length})`, `Payout Requests (${payoutRequests.length})`, `طلبات السحب (${payoutRequests.length})`)}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tips')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                activeTab === 'tips'
                  ? 'bg-white dark:bg-[#141F32] text-[#0D9488] dark:text-[#22C6A3]'
                  : 'text-slate-500'
              }`}
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>{tr(`حمایت‌های بینندگان (${receivedTips.length})`, `Viewer Tips (${receivedTips.length})`, `دعم المشاهدين (${receivedTips.length})`)}</span>
            </button>
          </div>

          {activeTab === 'transactions' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tr('جست‌وجو در شرح یا درگاه...', 'Search ledger...', 'بحث...')}
                  className="ps-8 pe-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs w-48"
                />
              </div>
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
          )}
        </div>

        {/* Tab 1: Transactions Table */}
        {activeTab === 'transactions' && (
          <>
            {visibleTransactions.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                {tr('تراکنشی مطابق فیلتر یافت نشد.', 'No matching transactions found.', 'لا توجد معاملات.')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                    <tr>
                      <th className="text-start py-2">{tr('نوع', 'Type', 'النوع')}</th>
                      <th className="text-start py-2">{tr('شرح', 'Description', 'الوصف')}</th>
                      <th className="text-start py-2">{tr('درگاه / مرجع', 'Gateway', 'البوابة')}</th>
                      <th className="text-start py-2">{tr('وضعیت', 'Status', 'الحالة')}</th>
                      <th className="text-start py-2">{tr('تاریخ', 'Date', 'التاريخ')}</th>
                      <th className="text-end py-2">{tr('مبلغ', 'Amount', 'المبلغ')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                    {visibleTransactions.map((item) => {
                      const isPositive = item.type !== 'debit';
                      return (
                        <tr key={item.id}>
                          <td className="py-2.5 font-mono">
                            <span className={isPositive ? 'text-[#22C55E]' : 'text-[#38BDF8]'}>
                              {item.type.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-2.5">{item.description}</td>
                          <td className="py-2.5 font-mono text-slate-500">{item.gateway || 'wallet'}</td>
                          <td className="py-2.5 font-mono">
                            <span
                              className={
                                item.status === 'completed'
                                  ? 'text-[#22C55E]'
                                  : item.status === 'pending'
                                  ? 'text-amber-500'
                                  : 'text-[#EF4444]'
                              }
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="py-2.5 font-mono text-slate-500 tabular-nums">
                            {formatDateTime(item.createdAt, lang)}
                          </td>
                          <td className="py-2.5 text-end font-mono tabular-nums font-semibold">
                            {isPositive ? '+' : '-'}
                            {formatMoney(item.amountRial, currency, lang, usdRate)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Tab 2: Payout Requests */}
        {activeTab === 'payouts' && (
          <>
            {payoutRequests.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-slate-500">
                  {tr('هنوز درخواست تسویه بانکی ثبت نکرده‌اید.', 'No bank payout requests submitted yet.', 'لا توجد طلبات سحب.')}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/app/wallet')}
                  className="px-4 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
                >
                  {tr('ثبت درخواست تسویه شبا در کیف پول', 'Request Bank Payout in Wallet', 'طلب سحب في المحفظة')}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                    <tr>
                      <th className="text-start py-2">{tr('شماره شبا', 'Sheba IBAN', 'رقم شبا')}</th>
                      <th className="text-start py-2">{tr('صاحب حساب / بانک', 'Holder / Bank', 'صاحب الحساب')}</th>
                      <th className="text-start py-2">{tr('وضعیت', 'Status', 'الحالة')}</th>
                      <th className="text-start py-2">{tr('کد پیگیری / توضیح', 'Reference / Note', 'المرجع')}</th>
                      <th className="text-start py-2">{tr('تاریخ ثبت', 'Submitted', 'التاريخ')}</th>
                      <th className="text-end py-2">{tr('مبلغ', 'Amount', 'المبلغ')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                    {payoutRequests.map((pr) => (
                      <tr key={pr.id}>
                        <td className="py-2.5 font-mono">{pr.shabaIban}</td>
                        <td className="py-2.5">
                          {pr.accountHolderName}
                          {pr.bankName ? <span className="text-slate-400"> ({pr.bankName})</span> : null}
                        </td>
                        <td className="py-2.5 font-mono font-semibold">
                          <span
                            className={
                              pr.status === 'paid'
                                ? 'text-[#22C55E]'
                                : pr.status === 'rejected'
                                ? 'text-[#EF4444]'
                                : 'text-amber-500'
                            }
                          >
                            {pr.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 font-mono text-slate-500">
                          {pr.referenceCode || pr.adminNote || '—'}
                        </td>
                        <td className="py-2.5 font-mono text-slate-500 tabular-nums">
                          {formatDateTime(pr.createdAt, lang)}
                        </td>
                        <td className="py-2.5 text-end font-mono tabular-nums font-semibold">
                          {formatMoney(pr.amountRial, currency, lang, usdRate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Tab 3: Received Viewer Tips */}
        {activeTab === 'tips' && (
          <>
            {receivedTips.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                {tr(
                  'هنوز حمایتی در صفحه عمومی پخش شما ثبت نشده است.',
                  'No viewer tips have been received on your public watch page yet.',
                  'لم يتم استلام أي دعم بعد.'
                )}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                    <tr>
                      <th className="text-start py-2">{tr('حمایت‌کننده', 'Supporter', 'الداعم')}</th>
                      <th className="text-start py-2">{tr('پیام', 'Message', 'الرسالة')}</th>
                      <th className="text-start py-2">{tr('تاریخ', 'Date', 'التاريخ')}</th>
                      <th className="text-end py-2">{tr('مبلغ واریزی', 'Tip Amount', 'المبلغ')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                    {receivedTips.map((tip) => (
                      <tr key={tip.id}>
                        <td className="py-2.5 font-semibold">{tip.senderName}</td>
                        <td className="py-2.5 text-slate-500">{tip.message || '—'}</td>
                        <td className="py-2.5 font-mono text-slate-500 tabular-nums">
                          {formatDateTime(tip.createdAt, lang)}
                        </td>
                        <td className="py-2.5 text-end font-mono tabular-nums font-semibold text-[#22C55E]">
                          +{formatMoney(tip.amountRial, currency, lang, usdRate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default TransactionsPage;
