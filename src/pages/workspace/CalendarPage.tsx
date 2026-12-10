import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveStreamSession, ScheduledBroadcast } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const CalendarPage: React.FC = () => {
  const { lang, t, apiFetch, navigate } = useApp();
  const [schedules, setSchedules] = useState<ScheduledBroadcast[]>([]);
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(() => dayKey(new Date()));

  const load = useCallback(async () => {
    const [schRes, strRes] = await Promise.all([
      apiFetch<{ schedules: ScheduledBroadcast[] }>('/api/v1/schedules'),
      apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams'),
    ]);
    setSchedules(schRes.schedules || []);
    setStreams(strRes.streams || []);
  }, [apiFetch]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const monthTitle = useMemo(() => {
    const locale = lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar-SA' : 'en-US';
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(cursor);
  }, [cursor, lang]);

  const weekdayLabels = useMemo(() => {
    if (lang === 'fa') return ['یک', 'دو', 'سه', 'چهار', 'پنج', 'جمعه', 'شنبه'];
    if (lang === 'ar') return ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  }, [lang]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const items: Array<{ key: string; date: Date | null }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      items.push({ key: `pad-${i}`, date: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dt = new Date(year, month, day);
      items.push({ key: dayKey(dt), date: dt });
    }
    return items;
  }, [cursor]);

  const eventsByDay = useMemo(() => {
    const map: Record<
      string,
      Array<{ id: string; title: string; kind: 'schedule' | 'stream'; status: string; timeIso: string }>
    > = {};
    for (const s of schedules) {
      const k = dayKey(new Date(s.startAt));
      if (!map[k]) map[k] = [];
      map[k].push({ id: s.id, title: s.title, kind: 'schedule', status: s.status, timeIso: s.startAt });
    }
    for (const st of streams) {
      const ts = st.startedAt || st.createdAt;
      const k = dayKey(new Date(ts));
      if (!map[k]) map[k] = [];
      map[k].push({ id: st.id, title: st.title, kind: 'stream', status: st.status, timeIso: ts });
    }
    return map;
  }, [schedules, streams]);

  const selectedEvents = eventsByDay[selectedDay] || [];

  const shiftMonth = (delta: number) => {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-[#22C6A3]" />
            <span>{t.sidebar.calendar}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'نمای ماهانه پخش‌های زمان‌بندی‌شده و جلسات زنده ثبت‌شده'
              : 'Monthly overview of scheduled broadcasts and recorded live sessions'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/app/schedules')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'fa' ? 'افزودن زمان‌بندی' : 'Add Scheduled Broadcast'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">{monthTitle}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3]"
                aria-label="Previous month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-medium"
              >
                {lang === 'fa' ? 'امروز' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3]"
                aria-label="Next month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-500">
            {weekdayLabels.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((cell) => {
              if (!cell.date) {
                return <div key={cell.key} className="h-20 rounded-xl bg-slate-50/40 dark:bg-[#0B1220]/30" />;
              }
              const evs = eventsByDay[cell.key] || [];
              const isSelected = selectedDay === cell.key;
              const isToday = dayKey(new Date()) === cell.key;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDay(cell.key)}
                  className={`h-20 p-2 rounded-xl border text-start flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-[#22C6A3] bg-[#22C6A3]/10'
                      : 'border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isToday ? 'text-[#0D9488] dark:text-[#22C6A3] font-bold' : ''
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  {evs.length > 0 && (
                    <div className="space-y-0.5 overflow-hidden">
                      <div className="text-[10px] font-semibold truncate text-[#38BDF8]">
                        {evs[0].title}
                      </div>
                      {evs.length > 1 && (
                        <div className="text-[10px] font-mono text-slate-500">+{evs.length - 1}</div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'رویدادهای روز انتخاب‌شده' : 'Selected Day Events'}</h2>
            <span className="text-xs font-mono text-slate-500">{selectedDay}</span>
          </div>

          {selectedEvents.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa' ? 'پخش زمان‌بندی‌شده‌ای در این روز ثبت نشده است.' : 'No broadcasts recorded on this day.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {selectedEvents.map((ev) => (
                <div
                  key={`${ev.kind}-${ev.id}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold truncate">{ev.title}</span>
                    <span className="font-mono text-[10px] uppercase text-[#38BDF8]">{ev.kind}</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {ev.status} · {formatDateTime(ev.timeIso, lang)}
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

export default CalendarPage;
