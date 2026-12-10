import React, { useCallback, useEffect, useState } from 'react';
import { Download, Film, Search, Trash2, Video } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RecordingItem } from '../../types/kasit';
import { formatBytes, formatDateTime, formatDuration } from '../../utils/formatters';

export const RecordingsPage: React.FC = () => {
  const { lang, t, apiFetch, notify, navigate } = useApp();
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [search, setSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | 'mp4' | 'mkv' | 'webm'>('all');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ recordings: RecordingItem[] }>('/api/v1/recordings');
      setRecordings(res.recordings || []);
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const requestSignedDownload = async (rec: RecordingItem) => {
    try {
      const res = await apiFetch<{ signedUrl: string; expiresInSeconds: number }>(
        `/api/v1/recordings/${rec.id}/signed-url`,
        { method: 'POST' }
      );
      const a = document.createElement('a');
      a.href = res.signedUrl;
      a.download = `${rec.id}-metadata.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      notify(
        lang === 'fa'
          ? `لینک دانلود امضاشده با اعتبار ${res.expiresInSeconds} ثانیه صادر شد.`
          : `Signed download link issued (${res.expiresInSeconds}s TTL).`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const deleteRecording = async (id: string) => {
    try {
      await apiFetch(`/api/v1/recordings/${id}`, { method: 'DELETE' });
      setRecordings((prev) => prev.filter((r) => r.id !== id));
      notify(lang === 'fa' ? 'فایل ضبط‌شده حذف شد.' : 'Recording removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const totalBytes = recordings.reduce((acc, r) => acc + r.sizeBytes, 0);
  const totalSeconds = recordings.reduce((acc, r) => acc + r.durationSeconds, 0);

  const visible = recordings.filter((r) => {
    const matchesSearch = !search.trim() || r.title.toLowerCase().includes(search.trim().toLowerCase());
    const matchesFmt = formatFilter === 'all' || r.format === formatFilter;
    return matchesSearch && matchesFmt;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Film className="w-5 h-5 text-[#22C6A3]" />
            <span>{t.sidebar.recordings}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'فایل‌های ضبط‌شده خودکار روی سرور با لینک دانلود امضاشده موقت'
              : 'Server-side broadcast recordings with expiring signed downloads'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/streams/new')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
        >
          <Video className="w-4 h-4" />
          <span>{lang === 'fa' ? 'شروع پخش با ضبط' : 'New Recorded Stream'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'تعداد ضبط‌ها' : 'Recordings Count'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">{recordings.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'مجموع زمان ضبط' : 'Total Duration'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
            {formatDuration(totalSeconds)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'حجم ذخیره‌سازی' : 'Storage Used'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
            {formatBytes(totalBytes, lang)}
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
              placeholder={lang === 'fa' ? 'جست‌وجو در ضبط‌ها...' : 'Search recordings...'}
              className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5 text-xs">
            {(['all', 'mp4', 'mkv', 'webm'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3 py-1 rounded-md font-mono uppercase ${
                  formatFilter === fmt
                    ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa'
              ? 'هنوز ضبط سروری تکمیل نشده است. هنگام ساخت استریم گزینه «ضبط خودکار» را فعال کنید.'
              : 'No server recordings yet. Enable Server Recording when creating a stream.'}
          </p>
        ) : (
          <div className="space-y-3">
            {visible.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-bold">{rec.title}</div>
                  <div className="text-xs font-mono text-slate-500 mt-1 tabular-nums">
                    {rec.format.toUpperCase()} · {rec.resolution} · {formatDuration(rec.durationSeconds)} ·{' '}
                    {formatBytes(rec.sizeBytes, lang)} · {formatDateTime(rec.createdAt, lang)} · Retention {rec.retentionDays}d
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => requestSignedDownload(rec)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'fa' ? 'دانلود امضاشده' : 'Signed Download'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRecording(rec.id)}
                    className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                    aria-label="Delete recording"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default RecordingsPage;
