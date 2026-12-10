import React, { useCallback, useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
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
  const { lang, apiFetch, notify } = useApp();
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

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
    await apiFetch('/api/v1/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    notify(lang === 'fa' ? 'همه اعلان‌ها خوانده شدند.' : 'All notifications marked read.', 'success');
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible = notifications.filter((n) => (filter === 'unread' ? !n.read : true));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#F59E0B]" />
          <span>{lang === 'fa' ? 'اعلان‌ها' : 'Notifications'}</span>
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-md ${
                filter === 'all'
                  ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                  : 'text-slate-500'
              }`}
            >
              {lang === 'fa' ? 'همه' : 'All'}
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 rounded-md ${
                filter === 'unread'
                  ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                  : 'text-slate-500'
              }`}
            >
              {lang === 'fa' ? `خوانده‌نشده (${unreadCount})` : `Unread (${unreadCount})`}
            </button>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="px-3.5 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
            >
              {lang === 'fa' ? `علامت‌گذاری همه (${unreadCount})` : `Mark All Read (${unreadCount})`}
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
        {visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa' ? 'اعلانی وجود ندارد.' : 'No notifications.'}
          </p>
        ) : (
          visible.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-xl border flex items-start justify-between gap-4 ${
                n.read ? 'border-slate-200 dark:border-[#23334E] opacity-80' : 'border-[#22C6A3]/50 bg-[#22C6A3]/5'
              }`}
            >
              <div>
                <div className="text-sm font-bold">{n.title}</div>
                <div className="text-xs text-slate-500 mt-1">{n.body}</div>
                <div className="text-[11px] font-mono text-slate-400 mt-1">{formatDateTime(n.createdAt, lang)}</div>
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

export default NotificationsPage;
