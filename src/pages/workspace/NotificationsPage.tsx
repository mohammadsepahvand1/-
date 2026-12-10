import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime } from '../../utils/formatters';

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export const NotificationsPage: React.FC = () => {
  const { lang, apiFetch } = useApp();
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch<{ notifications: NotificationRow[] }>('/api/v1/notifications');
    setNotifications(res.notifications || []);
  }, [apiFetch]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const markRead = async (id: string) => {
    await apiFetch(`/api/v1/notifications/${id}/read`, { method: 'POST' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(unread.map((n) => apiFetch(`/api/v1/notifications/${n.id}/read`, { method: 'POST' })));
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#F59E0B]" />
            <span>{lang === 'fa' ? 'اعلان‌ها' : 'Notifications'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'هشدارهای پخش زنده، امنیت حساب و وضعیت فاکتورها'
              : 'Broadcast, account security and billing alerts'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
          >
            <CheckCheck className="w-4 h-4 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'علامت‌گذاری همه به‌عنوان خوانده‌شده' : 'Mark All Read'}</span>
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
        {notifications.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa' ? 'اعلانی وجود ندارد.' : 'No notifications.'}
          </p>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-xl border flex items-start justify-between gap-4 ${
                n.read
                  ? 'border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]/70'
                  : 'border-[#22C6A3]/40 bg-[#22C6A3]/5'
              }`}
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
                  className="px-3 py-1 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs shrink-0"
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
};
