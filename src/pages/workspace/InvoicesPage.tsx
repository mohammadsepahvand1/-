import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileText, Printer, Search, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WalletTransaction } from '../../types/kasit';
import { formatDateTime, formatMoney } from '../../utils/formatters';

export const InvoicesPage: React.FC = () => {
  const { lang, currency, setCurrency, user, apiFetch } = useApp();
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [usdRate, setUsdRate] = useState(700000);
  const [search, setSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<WalletTransaction | null>(null);

  const tr = (fa: string, en: string, ar: string) => (lang === 'fa' ? fa : lang === 'ar' ? ar : en);

  const loadInvoices = useCallback(async () => {
    try {
      const d = await apiFetch<{ transactions: WalletTransaction[]; usdToRialRate?: number }>('/api/v1/wallet');
      setTransactions(d.transactions || []);
      if (typeof d.usdToRialRate === 'number') setUsdRate(d.usdToRialRate);
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const downloadInvoice = (item: WalletTransaction) => {
    const invoicePayload = {
      invoiceNumber: `INV-${item.id.slice(0, 8).toUpperCase()}`,
      issuedAt: item.createdAt,
      customer: {
        id: user?.id,
        fullName: user?.fullName,
        username: user?.username,
        email: user?.email,
      },
      type: item.type,
      description: item.description,
      gateway: item.gateway || 'wallet',
      status: item.status,
      amountRial: item.amountRial,
    };
    const blob = new Blob([JSON.stringify(invoicePayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-invoice-${item.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visible = transactions.filter(
    (item) =>
      !search.trim() ||
      item.description.toLowerCase().includes(search.trim().toLowerCase()) ||
      item.id.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#38BDF8]" />
            <span>{tr('فاکتورها و رسیدهای رسمی', 'Invoices & Official Receipts', 'الفواتير والإيصالات')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              'مشاهده پیش‌نمایش چاپی، صدور PDF/چاپ و دریافت نسخه JSON فاکتورهای اشتراک، شارژ و PAYG',
              'Preview printable official invoices, print/PDF receipts, or download JSON archives',
              'معاينة الفواتير الرسمية للطباعة أو التنزيل'
            )}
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

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold">{tr('فاکتورهای صادرشده', 'Issued Invoices', 'الفواتير الصادرة')}</h2>
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('جست‌وجوی شماره یا شرح فاکتور...', 'Search invoice...', 'بحث في الفواتير...')}
              className="w-full ps-9 pe-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {tr('هنوز فاکتوری صادر نشده است.', 'No invoices issued yet.', 'لا توجد فواتير صادرة بعد.')}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visible.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-[#38BDF8]">INV-{item.id.slice(0, 8).toUpperCase()}</div>
                  <div className="font-semibold mt-0.5 truncate">{item.description}</div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    {formatDateTime(item.createdAt, lang)} · {formatMoney(item.amountRial, currency, lang, usdRate)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedInvoice(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{tr('نمایش', 'View', 'عرض')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadInvoice(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] hover:border-[#22C6A3] font-semibold"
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

      {/* Printable Official Invoice Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 print:static print:bg-transparent print:p-0">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5 print:border-0 print:shadow-none print:text-black print:bg-white">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-[#23334E] pb-4">
              <div>
                <div className="text-lg font-bold text-[#0D9488] dark:text-[#22C6A3]">
                  {tr('کاسیت استریم — صورت‌حساب رسمی', 'Kasit Stream — Official Receipt', 'كاسيت ستريم — فاتورة رسمية')}
                </div>
                <div className="font-mono text-xs text-slate-500 mt-1">
                  INV-{selectedInvoice.id.slice(0, 8).toUpperCase()} · {formatDateTime(selectedInvoice.createdAt, lang)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#EF4444] print:hidden"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-1">
                <div className="text-slate-500 font-semibold">{tr('مشخصات مشتری', 'Billed To', 'بيانات العميل')}</div>
                <div className="font-bold">{user?.fullName || user?.username}</div>
                <div className="font-mono text-slate-500">@{user?.username}</div>
                <div className="font-mono text-slate-500">{user?.email}</div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-1">
                <div className="text-slate-500 font-semibold">{tr('جزئیات پرداخت', 'Payment Details', 'تفاصيل الدفع')}</div>
                <div>
                  {tr('نوع:', 'Type:', 'النوع:')} <span className="font-mono uppercase">{selectedInvoice.type}</span>
                </div>
                <div>
                  {tr('روش / درگاه:', 'Method:', 'الطريقة:')}{' '}
                  <span className="font-mono">{selectedInvoice.gateway || 'wallet'}</span>
                </div>
                <div>
                  {tr('وضعیت:', 'Status:', 'الحالة:')}{' '}
                  <span className="font-mono font-bold text-[#22C55E] uppercase">{selectedInvoice.status}</span>
                </div>
              </div>
            </div>

            <table className="w-full text-xs border-y border-slate-200 dark:border-[#23334E]">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                <tr>
                  <th className="text-start py-2.5">{tr('شرح خدمات', 'Description', 'الوصف')}</th>
                  <th className="text-end py-2.5">{tr('مبلغ', 'Amount', 'المبلغ')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-3 font-medium">{selectedInvoice.description}</td>
                  <td className="py-3 text-end font-mono font-bold tabular-nums">
                    {formatMoney(selectedInvoice.amountRial, currency, lang, usdRate)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-bold font-mono tabular-nums">
                {tr('جمع کل:', 'Total:', 'الإجمالي:')}{' '}
                <span className="text-[#0D9488] dark:text-[#22C6A3]">
                  {formatMoney(selectedInvoice.amountRial, currency, lang, usdRate)}
                </span>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => downloadInvoice(selectedInvoice)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{tr('چاپ / ذخیره PDF', 'Print / Save PDF', 'طباعة / PDF')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InvoicesPage;
