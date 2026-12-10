import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CreditCard,
  Download,
  Film,
  History,
  Radio,
  RefreshCw,
  Search,
  Shield,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ActivityLogCategory,
  ActivityLogEvent,
  ActivityStreamSummary,
} from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

interface ActivityApiResponse {
  events: ActivityLogEvent[];
  streamHistory: ActivityStreamSummary[];
  summary: {
    totalEvents: number;
    streamsCount: number;
    liveStreamsCount: number;
    systemEventsCount: number;
    securityEventsCount: number;
  };
}

export const ActivityLogsPage: React.FC = () => {
  const { lang, t, user, apiFetch, navigate, notify, lastWsEvent } = useApp();
  const [events, setEvents] = useState<ActivityLogEvent[]>([]);
  const [streamHistory, setStreamHistory] = useState<ActivityStreamSummary[]>([]);
  const [summary, setSummary] = useState<ActivityApiResponse['summary']>({
    totalEvents: 0,
    streamsCount: 0,
    liveStreamsCount: 0,
    systemEventsCount: 0,
    securityEventsCount: 0,
  });
  const [category, setCategory] = useState<'all' | ActivityLogCategory>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<ActivityApiResponse>('/api/v1/activity');
      setEvents(data.events || []);
      setStreamHistory(data.streamHistory || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      // handled cleanly by apiFetch
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity, lastWsEvent]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (category !== 'all' && ev.category !== category) return false;
      if (q && !`${ev.title} ${ev.detail} ${ev.eventType} ${ev.status}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [events, category, search]);

  const filteredStreams = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return streamHistory;
    return streamHistory.filter((s) =>
      `${s.title} ${s.ingestType} ${s.status} ${s.resolution}`.toLowerCase().includes(q)
    );
  }, [streamHistory, search]);

  const exportActivityJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      username: user?.username,
      summary,
      events: filteredEvents,
      streamHistory: filteredStreams,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-activity-${user?.username || 'user'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(lang === 'fa' ? 'گزارش فعالیت‌ها ذخیره شد.' : 'Activity log exported.', 'success');
  };

  const categoryBadge = (cat: ActivityLogCategory) => {
    switch (cat) {
      case 'stream':
        return {
          icon: Radio,
          cls: 'bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3]',
          label: lang === 'fa' ? 'استریم' : lang === 'ar' ? 'بث' : 'Stream',
        };
      case 'security':
        return {
          icon: Shield,
          cls: 'bg-[#EF4444]/15 text-[#EF4444]',
          label: lang === 'fa' ? 'امنیت' : lang === 'ar' ? 'أمان' : 'Security',
        };
      case 'billing':
        return {
          icon: CreditCard,
          cls: 'bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8]',
          label: lang === 'fa' ? 'مالی' : lang === 'ar' ? 'الفواتير' : 'Billing',
        };
      case 'recording':
        return {
          icon: Film,
          cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
          label: lang === 'fa' ? 'ضبط' : lang === 'ar' ? 'تسجيل' : 'Recording',
        };
      default:
        return {
          icon: Bell,
          cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
          label: lang === 'fa' ? 'سیستم' : lang === 'ar' ? 'النظام' : 'System',
        };
    }
  };

  const categoryTabs: Array<{ id: 'all' | ActivityLogCategory; labelFa: string; labelEn: string; labelAr: string }> = [
    { id: 'all', labelFa: 'همه رویدادها', labelEn: 'All Events', labelAr: 'الكل' },
    { id: 'stream', labelFa: 'استریم‌ها', labelEn: 'Streams', labelAr: 'البث' },
    { id: 'system', labelFa: 'رویدادهای سیستم', labelEn: 'System', labelAr: 'النظام' },
    { id: 'security', labelFa: 'امنیت و ورود', labelEn: 'Security', labelAr: 'الأمان' },
    { id: 'billing', labelFa: 'مالی و اشتراک', labelEn: 'Billing', labelAr: 'المالية' },
    { id: 'recording', labelFa: 'ضبط‌ها', labelEn: 'Recordings', labelAr: 'التسجيلات' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <History className="w-6 h-6 text-[#22C6A3]" />
            <span>
              {lang === 'fa'
                ? 'گزارش فعالیت‌ها و رویدادهای سیستم'
                : lang === 'ar'
                ? 'سجل النشاط وأحداث النظام'
                : 'Activity Logs & System Events'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? `ردیابی تاریخچه استریم‌ها، ورودها و رویدادهای اختصاصی حساب @${user?.username || 'user'}`
              : lang === 'ar'
              ? `تتبع سجل البث المباشر وأحداث النظام لحساب @${user?.username || 'user'}`
              : `Recent broadcast history and account system events for @${user?.username || 'user'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadActivity}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs font-medium hover:border-[#38BDF8]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'fa' ? 'بروزرسانی' : lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={exportActivityJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'fa' ? 'خروجی JSON' : lang === 'ar' ? 'تصدير JSON' : 'Export JSON'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: lang === 'fa' ? 'کل رویدادهای ثبت‌شده' : lang === 'ar' ? 'إجمالي الأحداث' : 'Total Activity Events',
            value: summary.totalEvents,
            accent: 'text-[#38BDF8]',
          },
          {
            label: lang === 'fa' ? 'تاریخچه استریم‌ها' : lang === 'ar' ? 'سجل البث' : 'Stream Sessions',
            value: summary.streamsCount,
            accent: 'text-[#22C6A3]',
          },
          {
            label: lang === 'fa' ? 'رویدادهای سیستم و ضبط' : lang === 'ar' ? 'أحداث النظام' : 'System & Media Events',
            value: summary.systemEventsCount,
            accent: 'text-amber-500',
          },
          {
            label: lang === 'fa' ? 'رویدادهای امنیتی و ورود' : lang === 'ar' ? 'الأمان والدخول' : 'Security & Sign-ins',
            value: summary.securityEventsCount,
            accent: 'text-[#22C55E]',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{card.label}</div>
            <div className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${card.accent}`}>
              {loading ? '...' : card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 rounded-lg border transition-colors ${
                category === tab.id
                  ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3] font-semibold'
                  : 'border-slate-200 dark:border-[#23334E] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {lang === 'fa' ? tab.labelFa : lang === 'ar' ? tab.labelAr : tab.labelEn}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full ps-8 pe-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
          />
        </div>
      </div>

      {/* Main Split: Chronological Event Timeline + Recent Stream History Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">
              {lang === 'fa'
                ? 'خط زمانی رویدادهای سیستم و پخش'
                : lang === 'ar'
                ? 'الخط الزمني للأحداث'
                : 'System & Broadcast Event Timeline'}
            </h2>
            <span className="text-[11px] font-mono text-slate-500">{filteredEvents.length}</span>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 py-8 text-center">...</p>
          ) : filteredEvents.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pe-1">
              {filteredEvents.map((ev) => {
                const badge = categoryBadge(ev.category);
                const Icon = badge.icon;
                return (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`p-2 rounded-lg shrink-0 ${badge.cls}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold truncate">{ev.title}</span>
                          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 break-words">{ev.detail}</p>
                        <div className="text-[11px] font-mono text-slate-400 mt-1.5 flex flex-wrap items-center gap-2">
                          <span>{formatDateTime(ev.timestamp, lang)}</span>
                          <span>·</span>
                          <span>{ev.eventType}</span>
                          {ev.meta && (
                            <>
                              <span>·</span>
                              <span className="truncate max-w-[180px]">{ev.meta}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded shrink-0 ${
                        ev.status === 'live' || ev.status === 'success' || ev.status === 'completed' || ev.status === 'ready'
                          ? 'bg-[#22C55E]/15 text-[#22C55E]'
                          : ev.status === 'failed' || ev.status === 'error'
                          ? 'bg-[#EF4444]/15 text-[#EF4444]'
                          : 'bg-slate-200/70 dark:bg-[#141F32] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {ev.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Stream History */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#22C6A3]" />
              <span>
                {lang === 'fa'
                  ? 'تاریخچه استریم‌های اخیر'
                  : lang === 'ar'
                  ? 'سجل البث الأخير'
                  : 'Recent Stream History'}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => navigate('/app/streams')}
              className="text-xs text-[#0D9488] dark:text-[#22C6A3] hover:underline"
            >
              {lang === 'fa' ? 'مدیریت استریم‌ها' : 'Manage Streams'}
            </button>
          </div>

          {filteredStreams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#23334E] p-6 text-center space-y-2">
              <p className="text-xs text-slate-500">{t.common.empty}</p>
              <button
                type="button"
                onClick={() => navigate('/app/streams/new')}
                className="px-3.5 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
              >
                {t.sidebar.createStream}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
              {filteredStreams.map((s) => (
                <div
                  key={s.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold truncate">{s.title}</span>
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded ${
                        s.status === 'live'
                          ? 'bg-[#22C55E]/15 text-[#22C55E]'
                          : 'bg-slate-200/70 dark:bg-[#141F32] text-slate-500'
                      }`}
                    >
                      {s.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[11px] font-mono text-slate-500">
                    <span>
                      {s.ingestType} · {s.resolution} @ {s.fps}fps ({s.videoBitrateKbps}k)
                    </span>
                    <span>
                      {s.destinationsCount} dest · {formatDuration(s.totalDurationSeconds)}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {s.startedAt
                      ? `${lang === 'fa' ? 'شروع:' : 'Started:'} ${formatDateTime(s.startedAt, lang)}`
                      : `${lang === 'fa' ? 'ساخت:' : 'Created:'} ${formatDateTime(s.createdAt, lang)}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
