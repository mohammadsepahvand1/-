import React, { useEffect, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ScheduledBroadcast } from '../../types/kasit';

export const BroadcastCalendarPage: React.FC = () => {
  const { lang, apiFetch, navigate } = useApp();
  const [schedules, setSchedules] = useState<ScheduledBroadcast[]>([]);
  const [cursor, setCursor] = useState(() => new Date());

  useEffect(() => {
    apiFetch<{ schedules: ScheduledBroadcast[] }>('/api/v1/schedules')
      .then((r) => setSchedules(r.schedules || []))
      .catch(() => {});
  }, [apiFetch]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: firstDayOffset + daysInMonth }, (_, i) =>
    i < firstDayOffset ? null : i - firstDayOffset + 1
  );

  const monthLabel = new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', {
    year: 'numeric',
    month: 'long',
  }).format(cursor);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'تقویم پخش ماهانه (نمای روزانه)' : 'Monthly Broadcast Calendar'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'مشاهده رویدادهای زنده و پلی‌لیست‌های زمان‌بندی‌شده بر اساس روزهای ماه'
              : 'Visual monthly grid of all scheduled live and pre-recorded broadcasts'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="px-3 text-xs font-bold min-w-[130px] text-center">{monthLabel}</span>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/schedules')}
            className="ms-2 px-3.5 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            + {lang === 'fa' ? 'افزودن برنامه' : 'Add Event'}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
        <div className="grid grid-cols-7 gap-2 text-xs">
          {cells.map((day, idx) => {
            if (!day) {
              return <div key={`empty-${idx}`} className="min-h-[86px] rounded-lg bg-slate-50/40 dark:bg-[#0B1220]/40" />;
            }
            const dayEvents = schedules.filter((s) => {
              const d = new Date(s.startAt);
              return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
            });
            return (
              <div
                key={day}
                className="min-h-[86px] rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-2 space-y-1"
              >
                <div className="font-mono font-bold text-[11px] text-slate-500">{day}</div>
                {dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-1.5 py-1 rounded bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3] text-[10px] font-semibold truncate"
                    title={ev.title}
                  >
                    {ev.title}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
