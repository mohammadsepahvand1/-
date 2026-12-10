import React, { useCallback, useEffect, useState } from 'react';
import { Archive, Plus, Radio, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveStreamSession } from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

export const ArchivePage: React.FC = () => {
  const { lang, t, apiFetch, navigate } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [archiveFilter, setArchiveFilter] = useState<'all' | 'live' | 'offline'>('all');
  const [search, setSearch] = useState('');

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

  const visibleStreams = streams.filter((s) => {
    const matchesStatus = archiveFilter === 'all' ? true : s.status === archiveFilter;
    const matchesSearch =
      !search.trim() ||
      s.title.toLowerCase().includes(search.trim().toLowerCase()) ||
      s.ingestType.toLowerCase().includes(search.trim().toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const totalDuration = streams.reduce((acc, s) => acc + s.totalDurationSeconds, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Archive className="w-5 h-5 text-[#22C6A3]" />
            <span>{t.sidebar.archive}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'بایگانی تاریخچه جلسات پخش، پروفایل کیفیت و تعداد مقصدهای هر پخش'
              : 'Historical broadcast sessions, quality profiles, and destination summaries'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/app/streams')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{t.sidebar.streams}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/streams/new')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.sidebar.createStream}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'کل جلسات بایگانی' : 'Archived Sessions'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">{streams.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'جلسات در حال پخش' : 'Active Live'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#22C55E]">
            {streams.filter((s) => s.status === 'live').length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'جمع مدت پخش' : 'Cumulative Runtime'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
            {formatDuration(totalDuration)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'fa' ? 'جست‌وجو در بایگانی استریم‌ها...' : 'Search broadcast archive...'}
              className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5 text-xs">
            {(['all', 'live', 'offline'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setArchiveFilter(f)}
                className={`px-3 py-1 rounded-md font-mono uppercase ${
                  archiveFilter === f
                    ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {visibleStreams.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
        ) : (
          <div className="space-y-3">
            {visibleStreams.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap justify-between items-center gap-3 text-xs"
              >
                <div>
                  <div className="text-sm font-bold flex items-center gap-2">
                    <span>{s.title}</span>
                    <span
                      className={`text-[11px] font-mono uppercase ${
                        s.status === 'live' ? 'text-[#22C55E]' : 'text-slate-500'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <div className="text-slate-500 font-mono mt-0.5">
                    {formatDateTime(s.createdAt, lang)} · {s.ingestType} · {s.qualityProfile.resolution} ·{' '}
                    {s.qualityProfile.videoBitrateKbps} Kbps
                  </div>
                </div>
                <div className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {formatDuration(s.totalDurationSeconds)} · {s.destinations.length} dest
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ArchivePage;
