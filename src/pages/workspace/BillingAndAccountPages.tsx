import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CreditCard, Download, HelpCircle, Shield, Trash2, User, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import { SupportTicket, UserAccount, UserSessionInfo, WalletTransaction } from '../../types/kasit';
import { formatDateTime, formatMoney } from '../../utils/formatters';

export const BillingWorkspacePage: React.FC<{ tab: 'subscription' | 'wallet' | 'invoices' | 'transactions' }> = ({
  tab,
}) => {
  const { lang, currency, setCurrency, apiFetch, notify } = useApp();
  const [balanceRial, setBalanceRial] = useState(0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [gateways, setGateways] = useState({
    zarinpalConfigured: false,
    zibalConfigured: false,
    idpayConfigured: false,
    stripeConfigured: false,
  });

  useEffect(() => {
    apiFetch<{
      balanceRial: number;
      transactions: WalletTransaction[];
      gateways: typeof gateways;
    }>('/api/v1/wallet')
      .then((d) => {
        setBalanceRial(d.balanceRial || 0);
        setTransactions(d.transactions || []);
        if (d.gateways) setGateways(d.gateways);
      })
      .catch(() => {});
  }, [apiFetch]);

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
        <h1 className="text-2xl font-bold flex items-center gap-2">
          {tab === 'wallet' ? <Wallet className="w-5 h-5 text-[#22C6A3]" /> : <CreditCard className="w-5 h-5 text-[#38BDF8]" />}
          <span>
            {tab === 'subscription'
              ? lang === 'fa'
                ? 'مدیریت اشتراک و پلن‌ها'
                : 'Subscription & Plans'
              : tab === 'wallet'
              ? lang === 'fa'
                ? 'کیف پول و درگاه‌های پرداخت'
                : 'Wallet & Payment Adapters'
              : tab === 'invoices'
              ? lang === 'fa'
                ? 'فاکتورها'
                : 'Invoices'
              : lang === 'fa'
              ? 'گزارش تراکنش‌ها'
              : 'Transactions'}
          </span>
        </h1>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'موجودی کیف پول' : 'Wallet Balance'}</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
            {formatMoney(balanceRial, currency, lang)}
          </div>
          <p className="text-xs text-slate-500">
            {lang === 'fa'
              ? 'مبالغ در دیتابیس با واحد ریال ذخیره شده و با جداکننده سه‌رقمی نمایش داده می‌شوند.'
              : 'Stored in integer Rials.'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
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

      {tab === 'subscription' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SUBSCRIPTION_PLANS_SEED.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-2"
            >
              <div className="text-base font-bold">{lang === 'fa' ? p.nameFa : p.nameEn}</div>
              <div className="text-lg font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                {p.code === 'custom'
                  ? lang === 'fa'
                    ? 'توافقی'
                    : 'Custom'
                  : formatMoney(p.priceMonthlyRial, currency, lang)}
              </div>
              <div className="text-xs text-slate-500">
                {p.maxDestinations} dest · {p.maxResolution} · {p.maxTrafficGb} GB
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
        <h2 className="text-sm font-bold">{lang === 'fa' ? 'تراکنش‌ها و فاکتورها' : 'Transactions & Invoices'}</h2>
        {transactions.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {lang === 'fa' ? 'تراکنشی ثبت نشده است.' : 'No transactions recorded yet.'}
          </p>
        ) : (
          <div className="space-y-2">
            {transactions.map((tr) => (
              <div key={tr.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs flex justify-between">
                <span>{tr.description}</span>
                <span className="font-mono tabular-nums">{formatMoney(tr.amountRial, currency, lang)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const NotificationsAndSupportPage: React.FC<{ mode: 'notifications' | 'support' }> = ({
  mode,
}) => {
  const { lang, apiFetch, notify } = useApp();
  const [notifications, setNotifications] = useState<
    Array<{ id: string; title: string; body: string; read: boolean; createdAt: string }>
  >([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<'technical' | 'billing' | 'platform' | 'security'>('technical');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (mode === 'notifications') {
      const res = await apiFetch<{ notifications: typeof notifications }>('/api/v1/notifications');
      setNotifications(res.notifications || []);
    } else {
      const res = await apiFetch<{ tickets: SupportTicket[] }>('/api/v1/support/tickets');
      setTickets(res.tickets || []);
    }
  }, [apiFetch, mode]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const markRead = async (id: string) => {
    await apiFetch(`/api/v1/notifications/${id}/read`, { method: 'POST' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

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

  if (mode === 'notifications') {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#F59E0B]" />
          <span>{lang === 'fa' ? 'اعلان‌ها' : 'Notifications'}</span>
        </h1>
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa' ? 'اعلانی وجود ندارد.' : 'No notifications.'}
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] flex items-start justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-bold">{n.title}</div>
                  <div className="text-xs text-slate-500 mt-1">{n.body}</div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1">
                    {formatDateTime(n.createdAt, lang)}
                  </div>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="px-3 py-1 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs"
                  >
                    {lang === 'fa' ? 'خوانده شد' : 'Mark Read'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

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
                <div className="flex justify-between items-center text-xs">
                  <span className="text-sm font-bold">{tkt.subject}</span>
                  <span className="font-mono text-[#38BDF8]">
                    {tkt.category} · {tkt.priority} · {tkt.status}
                  </span>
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

export const ProfileAndSecurityPage: React.FC<{ tab: 'profile' | 'settings' | 'security' }> = ({
  tab,
}) => {
  const { lang, user, token, setAuth, apiFetch, notify, logout, navigate } = useApp();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(Boolean(user?.twoFactorEnabled));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [history, setHistory] = useState<Array<{ id: string; ipAddress: string; status: string; createdAt: string }>>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadSecurity = useCallback(async () => {
    try {
      const res = await apiFetch<{ sessions: UserSessionInfo[]; history: typeof history }>('/api/v1/auth/sessions');
      setSessions(res.sessions || []);
      setHistory(res.history || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, twoFactorEnabled }),
      });
      setAuth(token, res.user);
      notify(lang === 'fa' ? 'پروفایل به‌روزرسانی شد.' : 'Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/profile/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      notify(lang === 'fa' ? 'رمز عبور با موفقیت تغییر یافت.' : 'Password updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const revokeSession = async (id: string) => {
    await apiFetch(`/api/v1/auth/sessions/${id}`, { method: 'DELETE' });
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const logoutAll = async () => {
    await apiFetch('/api/v1/auth/logout-all', { method: 'POST' });
    await logout();
  };

  const exportPersonalData = async () => {
    const data = await apiFetch('/api/v1/profile/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kasit-personal-data-${user?.username || 'export'}.json`;
    a.click();
  };

  const deleteAccount = async () => {
    await apiFetch('/api/v1/profile', { method: 'DELETE' });
    setAuth(null, null);
    navigate('/');
    notify(lang === 'fa' ? 'حساب کاربری حذف شد.' : 'Account deleted.', 'info');
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        {tab === 'security' ? <Shield className="w-5 h-5 text-[#22C6A3]" /> : <User className="w-5 h-5 text-[#38BDF8]" />}
        <span>
          {tab === 'security'
            ? lang === 'fa'
              ? 'تنظیمات امنیتی، نشست‌ها و تاریخچه ورود'
              : 'Security, Sessions & Audit'
            : lang === 'fa'
            ? 'پروفایل و تنظیمات حساب کاربری'
            : 'Profile & Account Settings'}
        </span>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={saveProfile}
          className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'اطلاعات حساب و احراز هویت دومرحله‌ای' : 'Profile & 2FA'}</h2>
          <div className="text-xs font-mono text-slate-500">
            {user?.email} · {user?.username} · {user?.role}
          </div>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام کامل' : 'Full Name'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={lang === 'fa' ? 'شماره موبایل' : 'Phone'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
          />
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={twoFactorEnabled}
              onChange={(e) => setTwoFactorEnabled(e.target.checked)}
              className="accent-[#22C6A3]"
            />
            <span>{lang === 'fa' ? 'فعال‌سازی احراز هویت دومرحله‌ای (2FA)' : 'Enable Two-Factor Auth (2FA)'}</span>
          </label>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ذخیره تغییرات' : 'Save Changes'}
          </button>
        </form>

        <form
          onSubmit={changePassword}
          className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'تغییر رمز عبور' : 'Change Password'}</h2>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder={lang === 'fa' ? 'رمز عبور فعلی' : 'Current Password'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={lang === 'fa' ? 'رمز عبور جدید (حداقل ۸ کاراکتر)' : 'New Password (min 8 chars)'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
          >
            {lang === 'fa' ? 'به‌روزرسانی رمز عبور' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Connected Devices & Login History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'دستگاه‌ها و نشست‌های فعال' : 'Active Sessions'}</h2>
            <button
              type="button"
              onClick={logoutAll}
              className="text-xs text-[#EF4444] font-semibold hover:underline"
            >
              {lang === 'fa' ? 'خروج از تمام دستگاه‌ها' : 'Sign Out All Devices'}
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{s.deviceName}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {s.ipAddress} · {s.isCurrent ? (lang === 'fa' ? 'نشست فعلی' : 'Current') : formatDateTime(s.lastActiveAt, lang)}
                  </div>
                </div>
                {!s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => revokeSession(s.id)}
                    className="p-1.5 text-[#EF4444]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'تاریخچه ورود' : 'Login History'}</h2>
          <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
            {history.map((h) => (
              <div
                key={h.id}
                className="p-2.5 rounded-lg border border-slate-100 dark:border-[#23334E] flex justify-between font-mono"
              >
                <span className={h.status === 'success' ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                  {h.status.toUpperCase()} · {h.ipAddress}
                </span>
                <span className="text-slate-500">{formatDateTime(h.createdAt, lang)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Personal Data Export & Account Deletion */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={exportPersonalData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
        >
          <Download className="w-4 h-4" />
          <span>{lang === 'fa' ? 'دریافت نسخه اطلاعات شخصی (JSON)' : 'Export Personal Data'}</span>
        </button>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-xl border border-[#EF4444]/40 text-[#EF4444] text-xs font-semibold"
          >
            {lang === 'fa' ? 'حذف حساب کاربری' : 'Delete Account'}
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#EF4444]">
              {lang === 'fa' ? 'آیا از حذف دائمی مطمئن هستید؟' : 'Confirm permanent deletion?'}
            </span>
            <button
              type="button"
              onClick={deleteAccount}
              className="px-3 py-1.5 rounded-lg bg-[#EF4444] text-white text-xs font-semibold"
            >
              {lang === 'fa' ? 'بله، حذف شود' : 'Yes, Delete'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
            >
              {lang === 'fa' ? 'انصراف' : 'Cancel'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
