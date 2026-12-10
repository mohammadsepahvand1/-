import React, { useCallback, useEffect, useState } from 'react';
import { Headphones, Inbox, Mail, RefreshCw, Search, Send, UserCheck, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SupportTicket, UserRole } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

interface SupportDeskResponse {
  tickets: SupportTicket[];
  contactMessages: Array<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    createdAt: string;
  }>;
  userSummaries: Array<{
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
    planId: string;
    isSuspended: boolean;
    streamsCount: number;
  }>;
}

const CANNED_TEMPLATES = [
  {
    labelFa: 'تنظیمات استاندارد OBS',
    labelEn: 'OBS Keyframe 2s Guide',
    bodyFa: 'لطفاً در نرم‌افزار OBS گزینه Keyframe Interval را روی 2 ثانیه، Rate Control را روی CBR و کدک تصویر را روی H.264 قرار دهید تا رله به تمام مقصدها بدون افت فریم انجام شود.',
    bodyEn: 'Please configure OBS Keyframe Interval to 2s, Rate Control to CBR, and Video Encoder to H.264 for optimal relay compatibility.',
  },
  {
    labelFa: 'بررسی خطای اتصال مقصد',
    labelEn: 'Verify RTMP/Stream Key',
    bodyFa: 'لطفاً از بخش «مقصدها» صحت Server URL و معتبر بودن Stream Key خود را بررسی کرده و پس از ذخیره مجدد، خروجی را از کنسول استریم روشن کنید.',
    bodyEn: 'Please verify your destination Server URL and active Stream Key in the Destinations vault, then toggle the output back ON.',
  },
  {
    labelFa: 'تایید اشتراک و ساعت رایگان',
    labelEn: 'Trial & Billing Status',
    bodyFa: 'اشتراک و اعتبار ساعتی حساب شما بررسی شد. می‌توانید باقی‌مانده ساعات تست رایگان یا بسته‌های Pay-As-You-Go را در بخش «اشتراک و تعرفه» مشاهده کنید.',
    bodyEn: 'Your account plan and hourly credits have been verified. Remaining trial hours and packages are visible under Subscription.',
  },
];

export const SupportDeskPage: React.FC = () => {
  const { lang, apiFetch, notify } = useApp();
  const [data, setData] = useState<SupportDeskResponse>({
    tickets: [],
    contactMessages: [],
    userSummaries: [],
  });
  const [tab, setTab] = useState<'tickets' | 'contacts' | 'diagnostics'>('tickets');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [diagSearch, setDiagSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(false);

  const loadDesk = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<SupportDeskResponse>('/api/v1/support/desk');
      setData(res);
      if (!selectedId && res.tickets.length > 0) {
        setSelectedId(res.tickets[0].id);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load support desk', 'error');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, notify, selectedId]);

  useEffect(() => {
    loadDesk();
  }, [loadDesk]);

  const filteredTickets = data.tickets.filter((t) => {
    const matchStatus = statusFilter === 'all' || t.status === statusFilter;
    const matchCategory = categoryFilter === 'all' || t.category === categoryFilter;
    const matchPriority = priorityFilter === 'all' || t.priority === priorityFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      t.subject.toLowerCase().includes(q) ||
      (t.userEmail || '').toLowerCase().includes(q);
    return matchStatus && matchCategory && matchPriority && matchSearch;
  });

  const filteredUsers = data.userSummaries.filter((u) => {
    const q = diagSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const activeTicket = data.tickets.find((t) => t.id === selectedId) || null;

  const updateTicketMeta = async (
    ticketId: string,
    patch: { status?: SupportTicket['status']; priority?: SupportTicket['priority'] }
  ) => {
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>(`/api/v1/support/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setData((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) => (t.id === ticketId ? { ...t, ...res.ticket } : t)),
      }));
      notify(lang === 'fa' ? 'وضعیت تیکت به‌روزرسانی شد.' : 'Ticket updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>(
        `/api/v1/support/tickets/${activeTicket.id}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({ body: replyText }),
        }
      );
      setData((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id === activeTicket.id ? { ...res.ticket, userEmail: t.userEmail } : t
        ),
      }));
      setReplyText('');
      notify(lang === 'fa' ? 'پاسخ پشتیبانی ارسال شد.' : 'Support reply sent.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const openCount = data.tickets.filter((t) => t.status === 'open').length;
  const inProgressCount = data.tickets.filter((t) => t.status === 'in_progress').length;
  const urgentCount = data.tickets.filter((t) => t.priority === 'urgent' && t.status !== 'closed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Headphones className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'میز کار تخصصی پشتیبانی' : 'Support Specialist Desk'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'پاسخ‌گویی سریع به تیکت‌ها با الگوهای آماده، صندوق پیام تماس عمومی و عیب‌یابی غیرحساس حساب مشتریان'
              : 'SLA ticket triage with quick reply macros, public contact inbox, and privacy-safe customer diagnostics'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadDesk}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-semibold hover:border-[#22C6A3]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'fa' ? 'بروزرسانی صف' : 'Refresh Queue'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'تیکت‌های باز' : 'Open Tickets'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">{openCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'در حال بررسی' : 'In Progress'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#22C6A3]">{inProgressCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'اولویت فوری' : 'Urgent Unclosed'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#EF4444]">{urgentCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'صندوق تماس عمومی' : 'Contact Messages'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">{data.contactMessages.length}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#23334E] pb-3">
        {(
          [
            { id: 'tickets', fa: 'تیکت‌های کاربران', en: 'Ticket Queue', icon: Inbox },
            { id: 'contacts', fa: 'صندوق فرم تماس عمومی', en: 'Public Contact Inbox', icon: Mail },
            { id: 'diagnostics', fa: 'عیب‌یابی غیرحساس کاربران', en: 'User Plan Diagnostics', icon: UserCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                active
                  ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                  : 'border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? item.fa : item.en}</span>
            </button>
          );
        })}
      </div>

      {tab === 'tickets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'fa' ? 'جست‌وجو موضوع یا ایمیل...' : 'Search subject or email...'}
                className="w-full ps-8 pe-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
              >
                <option value="all">{lang === 'fa' ? 'همه وضعیت‌ها' : 'All Status'}</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
              >
                <option value="all">{lang === 'fa' ? 'همه دسته‌ها' : 'All Categories'}</option>
                <option value="technical">Technical</option>
                <option value="platform">Platform</option>
                <option value="billing">Billing</option>
                <option value="security">Security</option>
              </select>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
              >
                <option value="all">{lang === 'fa' ? 'همه اولویت‌ها' : 'All Priority'}</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            {filteredTickets.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-10">
                {lang === 'fa' ? 'تیکتی در این فیلتر وجود ندارد.' : 'No tickets match this filter.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-[460px] overflow-y-auto">
                {filteredTickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-start p-3 rounded-lg border transition ${
                      selectedId === t.id
                        ? 'border-[#22C6A3] bg-[#22C6A3]/10'
                        : 'border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="truncate">{t.subject}</span>
                      <span
                        className={`font-mono text-[10px] shrink-0 ${
                          t.priority === 'urgent' ? 'text-[#EF4444]' : 'text-slate-500'
                        }`}
                      >
                        {t.priority}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 flex items-center justify-between">
                      <span className="truncate">{t.userEmail || t.category}</span>
                      <span className="font-mono">{t.status}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
            {!activeTicket ? (
              <div className="text-xs text-slate-500 py-16 text-center">
                {lang === 'fa'
                  ? 'یک تیکت را برای بررسی و پاسخ انتخاب کنید.'
                  : 'Select a ticket to inspect and respond.'}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-[#23334E]">
                  <div>
                    <h2 className="text-base font-bold">{activeTicket.subject}</h2>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {activeTicket.userEmail || activeTicket.userId} · {activeTicket.category} ·{' '}
                      {formatDateTime(activeTicket.createdAt, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={activeTicket.priority}
                      onChange={(e) =>
                        updateTicketMeta(activeTicket.id, {
                          priority: e.target.value as SupportTicket['priority'],
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
                    >
                      <option value="low">low</option>
                      <option value="medium">medium</option>
                      <option value="high">high</option>
                      <option value="urgent">urgent</option>
                    </select>
                    <select
                      value={activeTicket.status}
                      onChange={(e) =>
                        updateTicketMeta(activeTicket.id, {
                          status: e.target.value as SupportTicket['status'],
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
                    >
                      <option value="open">open</option>
                      <option value="in_progress">in_progress</option>
                      <option value="resolved">resolved</option>
                      <option value="closed">closed</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[260px] overflow-y-auto">
                  {activeTicket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-lg text-xs ${
                        m.senderRole !== 'user'
                          ? 'bg-[#22C6A3]/10 border border-[#22C6A3]/30'
                          : 'bg-[#F8FAFC] dark:bg-[#0B1220] border border-slate-200 dark:border-[#23334E]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {m.senderName} ({m.senderRole})
                        </span>
                        <span>{formatDateTime(m.createdAt, lang)}</span>
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                    </div>
                  ))}
                </div>

                {/* Quick Reply Templates */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#23334E]">
                  <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-[#22C6A3]" />
                    <span>{lang === 'fa' ? 'پاسخ‌های آماده تخصصی:' : 'Quick Support Templates:'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CANNED_TEMPLATES.map((tpl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setReplyText(lang === 'fa' ? tpl.bodyFa : tpl.bodyEn)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-[11px] hover:border-[#22C6A3]"
                      >
                        {lang === 'fa' ? tpl.labelFa : tpl.labelEn}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={sendReply} className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={lang === 'fa' ? 'پاسخ رسمی کارشناس پشتیبانی...' : 'Official support reply...'}
                    className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{lang === 'fa' ? 'ارسال پاسخ' : 'Send'}</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'contacts' && (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">
            {lang === 'fa' ? 'پیام‌های ثبت‌شده از فرم تماس با ما' : 'Submitted Public Contact Messages'}
          </h2>
          {data.contactMessages.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa' ? 'پیامی دریافت نشده است.' : 'No contact messages yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {data.contactMessages.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sm">{c.subject}</span>
                    <span className="text-slate-500 font-mono">{formatDateTime(c.createdAt, lang)}</span>
                  </div>
                  <div className="text-slate-500 font-mono">
                    {c.name} · {c.email}
                  </div>
                  <p className="pt-1 leading-relaxed">{c.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'diagnostics' && (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {lang === 'fa'
                ? 'نمایش مشخصات غیرمحرمانه حساب‌ها جهت راهنمایی مشتریان (کلیدهای استریم و رمزها هرگز نمایش داده نمی‌شوند).'
                : 'Read-only non-secret user diagnostics for support verification.'}
            </p>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="search"
                value={diagSearch}
                onChange={(e) => setDiagSearch(e.target.value)}
                placeholder={lang === 'fa' ? 'جست‌وجوی ایمیل یا نام...' : 'Search user diagnostics...'}
                className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
              />
            </div>
          </div>

          <table className="w-full text-xs text-start">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#23334E] text-slate-500">
                <th className="py-2 text-start">{lang === 'fa' ? 'نام' : 'Name'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'ایمیل' : 'Email'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'نقش' : 'Role'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'پلن' : 'Plan'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'تعداد استریم' : 'Streams'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'وضعیت' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
              {filteredUsers.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 font-semibold">{u.fullName}</td>
                  <td className="py-2.5 font-mono text-slate-500">{u.email}</td>
                  <td className="py-2.5 font-mono">{u.role}</td>
                  <td className="py-2.5 font-mono">{u.planId}</td>
                  <td className="py-2.5 font-mono tabular-nums">{u.streamsCount}</td>
                  <td className="py-2.5">
                    <span className={u.isSuspended ? 'text-[#EF4444]' : 'text-[#22C6A3]'}>
                      {u.isSuspended ? 'Suspended' : 'Active'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
