import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Download, Film, FolderOpen, Layers, Plus, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AspectRatioMode,
  LiveStreamSession,
  RecordingItem,
  ScheduledBroadcast,
  StudioScene,
} from '../../types/kasit';
import { formatBytes, formatDateTime, formatDuration } from '../../utils/formatters';

export const ScenesManagerPage: React.FC = () => {
  const { lang, t, apiFetch, notify } = useApp();
  const [scenes, setScenes] = useState<StudioScene[]>([]);
  const [name, setName] = useState('');
  const [layout, setLayout] = useState<'solo' | 'pip' | 'split' | 'screen_main'>('pip');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('16:9');
  const [lowerThirdTitle, setLowerThirdTitle] = useState('');
  const [tickerText, setTickerText] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<{ scenes: StudioScene[] }>('/api/v1/studio/scenes');
    setScenes(res.scenes || []);
  }, [apiFetch]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const createScene = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ scene: StudioScene }>('/api/v1/studio/scenes', {
        method: 'POST',
        body: JSON.stringify({
          name,
          layout,
          aspectRatio,
          lowerThirdTitle,
          tickerText,
          showWatermark: true,
        }),
      });
      setScenes((prev) => [...prev, res.scene]);
      setName('');
      setLowerThirdTitle('');
      setTickerText('');
      notify(lang === 'fa' ? 'صحنه ذخیره شد.' : 'Scene saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const removeScene = async (id: string) => {
    await apiFetch(`/api/v1/studio/scenes/${id}`, { method: 'DELETE' });
    setScenes((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Layers className="w-5 h-5 text-[#22C6A3]" />
        <span>{t.sidebar.scenes}</span>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={createScene}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'ساخت صحنه جدید استودیو' : 'New Studio Scene'}</h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام صحنه (مثلاً گفت‌وگوی دونفره)' : 'Scene name'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <div className="grid grid-cols-2 gap-3 text-xs">
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as typeof layout)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            >
              <option value="solo">Solo</option>
              <option value="pip">PiP</option>
              <option value="split">Split Screen</option>
              <option value="screen_main">Screen Main</option>
            </select>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatioMode)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
          </div>
          <input
            type="text"
            value={lowerThirdTitle}
            onChange={(e) => setLowerThirdTitle(e.target.value)}
            placeholder={lang === 'fa' ? 'عنوان زیرنویس مجری' : 'Lower-third title'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="text"
            value={tickerText}
            onChange={(e) => setTickerText(e.target.value)}
            placeholder={lang === 'fa' ? 'متن متحرک (اختیاری)' : 'Ticker text (optional)'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {t.common.save}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'صحنه‌های ذخیره‌شده' : 'Saved Scenes'}</h2>
          {scenes.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scenes.map((sc) => (
                <div
                  key={sc.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex justify-between items-start gap-3"
                >
                  <div>
                    <div className="text-sm font-bold">{sc.name}</div>
                    <div className="text-xs font-mono text-slate-500 mt-1">
                      {sc.layout} · {sc.aspectRatio}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeScene(sc.id)}
                    className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const RecordingsAndFilesPage: React.FC<{ tab: 'recordings' | 'files' | 'archive' }> = ({
  tab,
}) => {
  const { lang, t, apiFetch, notify } = useApp();
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [files, setFiles] = useState<
    Array<{ id: string; filename: string; mimeType: string; sizeBytes: number; createdAt: string }>
  >([]);
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);

  const load = useCallback(async () => {
    try {
      const [rRes, sRes] = await Promise.all([
        apiFetch<{
          recordings: RecordingItem[];
          files: Array<{ id: string; filename: string; mimeType: string; sizeBytes: number; createdAt: string }>;
        }>('/api/v1/recordings'),
        apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams'),
      ]);
      setRecordings(rRes.recordings || []);
      setFiles(rRes.files || []);
      setStreams(sRes.streams || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const requestSignedDownload = async (id: string) => {
    try {
      const res = await apiFetch<{ signedUrl: string; expiresInSeconds: number }>(
        `/api/v1/recordings/${id}/signed-url`,
        { method: 'POST' }
      );
      window.open(res.signedUrl, '_blank', 'noopener');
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
    await apiFetch(`/api/v1/recordings/${id}`, { method: 'DELETE' });
    setRecordings((prev) => prev.filter((r) => r.id !== id));
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await apiFetch<{
        file: { id: string; filename: string; mimeType: string; sizeBytes: number; createdAt: string };
      }>('/api/v1/uploads', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'video/mp4',
          sizeBytes: file.size,
        }),
      });
      setFiles((prev) => [res.file, ...prev]);
      notify(lang === 'fa' ? 'فایل در کتابخانه رسانه ثبت شد.' : 'Media file registered.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload error', 'error');
    }
  };

  const deleteFile = async (id: string) => {
    await apiFetch(`/api/v1/uploads/${id}`, { method: 'DELETE' });
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          {tab === 'files' ? (
            <FolderOpen className="w-5 h-5 text-[#38BDF8]" />
          ) : (
            <Film className="w-5 h-5 text-[#22C6A3]" />
          )}
          <span>
            {tab === 'recordings'
              ? t.sidebar.recordings
              : tab === 'files'
              ? t.sidebar.files
              : t.sidebar.archive}
          </span>
        </h1>

        {tab === 'files' && (
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{lang === 'fa' ? 'آپلود ویدئو یا فایل صوتی' : 'Upload Media File'}</span>
            <input type="file" accept="video/*,audio/*" onChange={handleFileSelect} className="hidden" />
          </label>
        )}
      </div>

      {tab === 'files' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
          {files.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                  <tr>
                    <th className="text-start py-2.5">{lang === 'fa' ? 'نام فایل' : 'Filename'}</th>
                    <th className="text-start py-2.5">{lang === 'fa' ? 'نوع' : 'Type'}</th>
                    <th className="text-start py-2.5">{lang === 'fa' ? 'حجم' : 'Size'}</th>
                    <th className="text-end py-2.5">{lang === 'fa' ? 'عملیات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                  {files.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2.5 font-semibold">{f.filename}</td>
                      <td className="py-2.5 font-mono">{f.mimeType}</td>
                      <td className="py-2.5 font-mono tabular-nums">{formatBytes(f.sizeBytes, lang)}</td>
                      <td className="py-2.5 text-end">
                        <button
                          type="button"
                          onClick={() => deleteFile(f.id)}
                          className="p-1 text-slate-400 hover:text-[#EF4444]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === 'archive' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
          {streams.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="space-y-3">
              {streams.map((s) => (
                <div
                  key={s.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="text-sm font-bold">{s.title}</div>
                    <div className="text-slate-500 font-mono mt-0.5">
                      {formatDateTime(s.createdAt, lang)} · {s.qualityProfile.resolution}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums">
                    {formatDuration(s.totalDurationSeconds)} · {s.destinations.length} dest
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
          {recordings.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa'
                ? 'هنوز ضبط سروری تکمیل نشده است. هنگام ساخت استریم گزینه «ضبط خودکار» را فعال کنید.'
                : 'No server recordings yet. Enable Server Recording when creating a stream.'}
            </p>
          ) : (
            <div className="space-y-3">
              {recordings.map((rec) => (
                <div
                  key={rec.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-sm font-bold">{rec.title}</div>
                    <div className="text-xs font-mono text-slate-500 mt-1 tabular-nums">
                      {rec.format.toUpperCase()} · {rec.resolution} · {formatDuration(rec.durationSeconds)} ·{' '}
                      {formatBytes(rec.sizeBytes, lang)} · Retention {rec.retentionDays}d
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => requestSignedDownload(rec.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'دانلود امضاشده' : 'Signed Download'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRecording(rec.id)}
                      className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const SchedulesAndCalendarPage: React.FC = () => {
  const { lang, t, apiFetch, notify } = useApp();
  const [schedules, setSchedules] = useState<ScheduledBroadcast[]>([]);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'live_studio' | 'obs_rtmp' | 'prerecorded_playlist'>('live_studio');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [loopPlaylist, setLoopPlaylist] = useState(false);
  const [prerecordedNoticeAccepted, setPrerecordedNoticeAccepted] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch<{ schedules: ScheduledBroadcast[] }>('/api/v1/schedules');
    setSchedules(res.schedules || []);
  }, [apiFetch]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ schedule: ScheduledBroadcast }>('/api/v1/schedules', {
        method: 'POST',
        body: JSON.stringify({
          title,
          type,
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          loopPlaylist,
          prerecordedNoticeAccepted,
        }),
      });
      setSchedules((prev) => [res.schedule, ...prev]);
      setTitle('');
      notify(lang === 'fa' ? 'زمان‌بندی پخش ثبت شد.' : 'Broadcast scheduled.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const remove = async (id: string) => {
    await apiFetch(`/api/v1/schedules/${id}`, { method: 'DELETE' });
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Calendar className="w-5 h-5 text-[#38BDF8]" />
        <span>{lang === 'fa' ? 'زمان‌بندی و تقویم پخش (جریان زنده و از قبل ضبط‌شده)' : 'Schedules & Broadcast Calendar'}</span>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'ایجاد زمان‌بندی جدید' : 'New Schedule'}</span>
          </h2>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={lang === 'fa' ? 'عنوان رویداد' : 'Event title'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as typeof type)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          >
            <option value="live_studio">{lang === 'fa' ? 'پخش زنده استودیو' : 'Web Studio Live'}</option>
            <option value="obs_rtmp">{lang === 'fa' ? 'پخش زنده OBS / RTMP' : 'OBS / RTMP Live'}</option>
            <option value="prerecorded_playlist">
              {lang === 'fa' ? 'پخش ویدئوی از قبل ضبط‌شده (Playlist)' : 'Pre-recorded Playlist'}
            </option>
          </select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block mb-1 text-slate-500">{lang === 'fa' ? 'زمان شروع' : 'Start'}</label>
              <input
                type="datetime-local"
                required
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">{lang === 'fa' ? 'زمان پایان' : 'End'}</label>
              <input
                type="datetime-local"
                required
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              />
            </div>
          </div>

          {type === 'prerecorded_playlist' && (
            <div className="space-y-2.5 p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={loopPlaylist}
                  onChange={(e) => setLoopPlaylist(e.target.checked)}
                  className="accent-[#22C6A3]"
                />
                <span>{lang === 'fa' ? 'پخش تکراری (Loop Playlist)' : 'Loop playlist'}</span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prerecordedNoticeAccepted}
                  onChange={(e) => setPrerecordedNoticeAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#22C6A3]"
                />
                <span>
                  {lang === 'fa'
                    ? 'متعهد می‌شوم محتوای ضبط‌شده را برخلاف قوانین پلتفرم مقصد به‌عنوان رویداد واقعاً زنده معرفی نکنم.'
                    : 'I confirm this pre-recorded broadcast complies with destination platform disclosure policies.'}
                </span>
              </label>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {t.common.save}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'تقویم برنامه‌ها (تاریخ شمسی / تهران)' : 'Scheduled Events'}</h2>
          {schedules.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="space-y-3">
              {schedules.map((sch) => (
                <div
                  key={sch.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold">{sch.title}</div>
                    <div className="text-xs font-mono text-slate-500 mt-1">
                      {sch.type} · {formatDateTime(sch.startAt, lang)} → {formatDateTime(sch.endAt, lang)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(sch.id)}
                    className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
