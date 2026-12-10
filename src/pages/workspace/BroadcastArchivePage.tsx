import React, { useCallback, useEffect, useState } from 'react';
import { Archive, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveStreamSession } from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

export const BroadcastArchivePage: React.FC = () => {
  const { lang, t, apiFetch } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      const sRes = await apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams');
      setStreams(sRes.streams || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = streams.filter((s) =>
    !query.trim() ? true : s.title.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Archive className="w-5 h-5 text-[#22C6A3]" />
            <span>{t.sidebar.archive}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'تاریخچه کامل تمام نشست‌های پخش ایجادشده همراه با جزئیات مقصد و زمان‌بندی'
              : 'Searchable archive of broadcast sessions and destination summaries'}
          </p>
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'fa' ? 'جست‌وجوی پخش...' : 'Search archive...'}
            className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
        {filtered.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap justify-between items-center gap-3 text-xs"
              >
                <div>
                  <div className="text-sm font-bold">{s.title}</div>
                  <div className="text-slate-500 font-mono mt-0.5">
                    {formatDateTime(s.createdAt, lang)} · {s.qualityProfile.resolution} · {s.ingestType}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {formatDuration(s.totalDurationSeconds)} · {s.destinations.length} dest · {s.status}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
