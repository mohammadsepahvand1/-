import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CurrencySwitcher } from '../../components/CurrencySwitcher';
import { InvoiceItem } from '../../types/kasit';
import { formatDateTime, formatMoney } from '../../utils/formatters';

export const InvoicesPage: React.FC = () => {
  const { lang, currency, apiFetch } = useApp();
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);

  useEffect(() => {
    apiFetch<{ invoices: InvoiceItem[] }>('/api/v1/invoices')
      .then((res) => setInvoices(res.invoices || []))
      .catch(() => {});
  }, [apiFetch]);

  const downloadInvoice = (inv: InvoiceItem) => {
    const blob = new Blob([JSON.stringify(inv, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${inv.invoiceNumber}.json`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'فاکتورهای رسمی و رسیدها' : 'Official Invoices & Receipts'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'مشاهده و دانلود فایل JSON تمام فاکتورهای اشتراک و بسته‌های ساعتی'
              : 'Inspect and download itemized JSON invoices for subscriptions and hourly packages'}
          </p>
        </div>
        <CurrencySwitcher />
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
        {invoices.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa' ? 'هنوز فاکتوری صادر نشده است.' : 'No invoices issued yet.'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {invoices.map((inv) => (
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
                    {formatMoney(inv.totalRial, currency, lang)}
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
