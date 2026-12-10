import React, { useCallback, useEffect, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SupportTicket } from '../../types/kasit';

export const SupportPage: React.FC = () => {
  const { lang, apiFetch, notify } = useApp();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<'technical' | 'billing' | 'platform' | 'security'>('technical');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await apiFetch<{ tickets: SupportTicket[] }>('/api/v1/support/tickets');
    setTickets(res.tickets || []);
  }, [apiFetch]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>('/api/v1/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, body, category, priority }),
      });
      setTickets((prev) => [res.ticket, ...prev]);
      setSubject('');
      setBody('');
      notify(lang === 'fa' ? 'تیکت پشتیبانی ثبت شد.' : 'Support ticket created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const replyTicket = async (id: string) => {
    const text = replyMap[id];
    if (!text?.trim()) return;
    const res = await apiFetch<{ ticket: SupportTicket }>(`/api/v1/support/tickets/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ body: text }),
    });
    setTickets((prev) => prev.map((t) => (t.id === id ? res.ticket : t)));
    setReplyMap((prev) => ({ ...prev, [id]: '' }));
  };

  const updateTicketStatus = async (id: string, status: SupportTicket['status']) => {
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>(`/api/v1/support/tickets/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setTickets((prev) => prev.map((t) => (t.id === id ? res.ticket : t)));
      notify(lang === 'fa' ? 'وضعیت تیکت تغییر یافت.' : 'Ticket status updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <HelpCircle className="w-5 h-5 text-[#38BDF8]" />
        <span>{lang === 'fa' ? 'پشتیبانی و ثبت تیکت' : 'Support Tickets'}</span>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={createTicket}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'ثبت تیکت جدید' : 'Open Ticket'}</h2>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={lang === 'fa' ? 'موضوع تیکت' : 'Ticket subject'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <div className="grid grid-cols-2 gap-3 text-xs">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            >
              <option value="technical">Technical</option>
              <option value="platform">Platform</option>
              <option value="billing">Billing</option>
              <option value="security">Security</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as typeof priority)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <textarea
            rows={4}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={lang === 'fa' ? 'شرح مشکل یا درخواست...' : 'Describe your request...'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {lang === 'fa' ? 'ارسال تیکت' : 'Submit Ticket'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {tickets.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-8 text-center text-xs text-slate-500">
              {lang === 'fa' ? 'تیکتی ثبت نشده است.' : 'No tickets yet.'}
            </div>
          ) : (
            tickets.map((tkt) => (
              <div
                key={tkt.id}
                className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3"
              >
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                  <span className="text-sm font-bold">{tkt.subject}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#38BDF8]">
                      {tkt.category} · {tkt.priority}
                    </span>
                    <select
                      value={tkt.status}
                      onChange={(e) => updateTicketStatus(tkt.id, e.target.value as SupportTicket['status'])}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono text-[11px]"
                    >
                      <option value="open">open</option>
                      <option value="in_progress">in_progress</option>
                      <option value="resolved">resolved</option>
                      <option value="closed">closed</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  {tkt.messages.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl border border-slate-100 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                    >
                      <div className="font-semibold text-[#0D9488] dark:text-[#22C6A3]">
                        {m.senderName} ({m.senderRole})
                      </div>
                      <div className="mt-1">{m.body}</div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyMap[tkt.id] || ''}
                    onChange={(e) => setReplyMap((p) => ({ ...p, [tkt.id]: e.target.value }))}
                    placeholder={lang === 'fa' ? 'پاسخ...' : 'Reply...'}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => replyTicket(tkt.id)}
                    className="px-4 py-2 rounded-xl border border-[#22C6A3] text-xs font-semibold"
                  >
                    {lang === 'fa' ? 'ارسال' : 'Send'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default SupportPage;
