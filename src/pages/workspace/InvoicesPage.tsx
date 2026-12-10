import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileText, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WalletTransaction } from '../../types/kasit';
import { formatDateTime, formatMoney } from '../../utils/formatters';

export const InvoicesPage: React.FC = () => {
  const { lang, currency, setCurrency, user, apiFetch } = useApp();
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [search, setSearch] = useState('');

  const loadInvoices = useCallback(async () => {
    try {
      const d = await apiFetch<{ transactions: WalletTransaction[] }>('/api/v1/wallet');
      setTransactions(d.transactions || []);
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const downloadInvoice = (tr: WalletTransaction) => {
    const invoicePayload = {
      invoiceNumber: `INV-${tr.id.slice(0, 8).toUpperCase()}`,
      issuedAt: tr.createdAt,
      customer: {
        id: user?.id,
        fullName: user?.fullName,
        username: user?.username,
        email: user?.email,
      },
      type: tr.type,
      description: tr.description,
      gateway: tr.gateway || 'wallet',
      status: tr.status,
      amountRial: tr.amountRial,
    };
    const blob = new Blob([JSON.stringify(invoicePayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-invoice-${tr.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visible = transactions.filter(
    (tr) =>
      !search.trim() ||
      tr.description.toLowerCase().includes(search.trim().toLowerCase()) ||
      tr.id.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'فاکتورها و رسیدهای رسمی' : 'Invoices & Receipts'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'مشاهده و دریافت نسخه JSON فاکتورهای اشتراک و شارژ کیف پول'
              : 'Browse and export downloadable JSON receipts for subscriptions and top-ups'}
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

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'فاکتورهای صادرشده' : 'Issued Invoices'}</h2>
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'fa' ? 'جست‌وجوی شماره یا شرح فاکتور...' : 'Search invoice...'}
              className="w-full ps-9 pe-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa' ? 'هنوز فاکتوری صادر نشده است.' : 'No invoices issued yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visible.map((tr) => (
              <div
                key={tr.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-mono font-bold text-[#38BDF8]">INV-{tr.id.slice(0, 8).toUpperCase()}</div>
                  <div className="font-semibold mt-0.5">{tr.description}</div>
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {formatDateTime(tr.createdAt, lang)} · {formatMoney(tr.amountRial, currency, lang)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadInvoice(tr)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] hover:border-[#22C6A3] font-semibold shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'fa' ? 'رسید' : 'JSON'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default InvoicesPage;
