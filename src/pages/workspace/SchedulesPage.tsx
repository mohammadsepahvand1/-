import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Pause, Play, Plus, Repeat, SkipForward, Square, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PlaylistLoopChannel, ScheduledBroadcast } from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

export const SchedulesPage: React.FC = () => {
  const { lang, t, apiFetch, notify, lastWsEvent } = useApp();
  const [schedules, setSchedules] = useState<ScheduledBroadcast[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistLoopChannel[]>([]);
  const [files, setFiles] = useState<Array<{ id: string; filename: string }>>([]);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'live_studio' | 'obs_rtmp' | 'prerecorded_playlist'>('live_studio');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [loopPlaylist, setLoopPlaylist] = useState(false);
  const [prerecordedNoticeAccepted, setPrerecordedNoticeAccepted] = useState(false);

  const [plTitle, setPlTitle] = useState('');
  const [plFiles, setPlFiles] = useState<string[]>([]);

  const load = useCallback(async () => {
    const [sRes, rRes, pRes] = await Promise.all([
      apiFetch<{ schedules: ScheduledBroadcast[] }>('/api/v1/schedules'),
      apiFetch<{ files: Array<{ id: string; filename: string }> }>('/api/v1/recordings'),
      apiFetch<{ playlists: PlaylistLoopChannel[] }>('/api/v1/playlists'),
    ]);
    setSchedules(sRes.schedules || []);
    setFiles(rRes.files || []);
    setPlaylists(pRes.playlists || []);
  }, [apiFetch]);

  useEffect(() => {
    load().catch(() => {});
  }, [load, lastWsEvent]);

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
          mediaFileIds: selectedFileIds,
          loopPlaylist,
          prerecordedNoticeAccepted,
        }),
      });
      setSchedules((prev) => [res.schedule, ...prev]);
      setTitle('');
      setSelectedFileIds([]);
      notify(lang === 'fa' ? 'زمان‌بندی پخش ثبت شد.' : 'Broadcast scheduled.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updateStatus = async (id: string, status: ScheduledBroadcast['status']) => {
    const res = await apiFetch<{ schedule: ScheduledBroadcast }>(`/api/v1/schedules/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setSchedules((prev) => prev.map((s) => (s.id === id ? res.schedule : s)));
  };

  const remove = async (id: string) => {
    await apiFetch(`/api/v1/schedules/${id}`, { method: 'DELETE' });
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  };

  const createPlaylistChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ playlist: PlaylistLoopChannel }>('/api/v1/playlists', {
        method: 'POST',
        body: JSON.stringify({
          title: plTitle,
          mediaFileIds: plFiles,
          loopForever: true,
        }),
      });
      setPlaylists((prev) => [res.playlist, ...prev]);
      setPlTitle('');
      setPlFiles([]);
      notify(lang === 'fa' ? 'کانال پخش ۲۴ ساعته ساخته شد.' : '24/7 loop channel created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const controlPlaylist = async (id: string, action: 'start' | 'pause' | 'next' | 'stop') => {
    try {
      const res = await apiFetch<{ playlist: PlaylistLoopChannel }>(`/api/v1/playlists/${id}/control`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setPlaylists((prev) => prev.map((p) => (p.id === id ? res.playlist : p)));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const deletePlaylist = async (id: string) => {
    await apiFetch(`/api/v1/playlists/${id}`, { method: 'DELETE' });
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#38BDF8]" />
          <span>{lang === 'fa' ? 'زمان‌بندی و صف پخش (زنده و پلی‌لیست ۲۴/۷)' : 'Schedules & 24/7 Playlist Loop'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'زمان‌بندی پخش‌های زنده و راه‌اندازی کانال‌های خودکار پخش شبانه‌روزی ویدئو'
            : 'Schedule live broadcasts or launch continuous 24/7 automated playlist channels'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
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
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as typeof type)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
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
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">{lang === 'fa' ? 'زمان پایان' : 'End'}</label>
              <input
                type="datetime-local"
                required
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              />
            </div>
          </div>

          {type === 'prerecorded_playlist' && (
            <div className="space-y-3 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs">
              {files.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-semibold">{lang === 'fa' ? 'انتخاب فایل‌های پلی‌لیست:' : 'Attach Media Files:'}</div>
                  {files.map((f) => {
                    const checked = selectedFileIds.includes(f.id);
                    return (
                      <label key={f.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedFileIds((prev) =>
                              checked ? prev.filter((x) => x !== f.id) : [...prev, f.id]
                            )
                          }
                        />
                        <span className="truncate">{f.filename}</span>
                      </label>
                    );
                  })}
                </div>
              )}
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
            className="w-full py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {t.common.save}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'صف برنامه‌ها (تاریخ شمسی / تهران)' : 'Scheduled Events'}</h2>
          {schedules.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="space-y-3">
              {schedules.map((sch) => (
                <div
                  key={sch.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold">{sch.title}</div>
                    <div className="text-xs font-mono text-slate-500 mt-1">
                      {sch.type} · {formatDateTime(sch.startAt, lang)} → {formatDateTime(sch.endAt, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={sch.status}
                      onChange={(e) => updateStatus(sch.id, e.target.value as ScheduledBroadcast['status'])}
                      className="px-2 py-1 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-mono"
                    >
                      <option value="scheduled">scheduled</option>
                      <option value="running">running</option>
                      <option value="completed">completed</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => remove(sch.id)}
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
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
        <form
          onSubmit={createPlaylistChannel}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Repeat className="w-4 h-4 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'ساخت کانال پخش شبانه‌روزی ۲۴/۷ (Loop Channel)' : 'Create 24/7 Playlist Loop Channel'}</span>
          </h2>
          <input
            type="text"
            required
            value={plTitle}
            onChange={(e) => setPlTitle(e.target.value)}
            placeholder={lang === 'fa' ? 'نام کانال ۲۴ ساعته (مثلاً تلویزیون برند)' : 'Channel title'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <div className="space-y-1.5 text-xs">
            <div className="font-semibold text-slate-500">
              {lang === 'fa' ? 'فایل‌های ویدئویی کتابخانه را انتخاب کنید:' : 'Select uploaded media files to loop:'}
            </div>
            {files.length === 0 ? (
              <p className="text-slate-500">
                {lang === 'fa' ? 'ابتدا از بخش فایل‌های رسانه حداقل یک ویدئو ثبت کنید.' : 'Upload media files in the Files tab first.'}
              </p>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1.5 p-2.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]">
                {files.map((f) => {
                  const checked = plFiles.includes(f.id);
                  return (
                    <label key={f.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPlFiles((prev) =>
                            checked ? prev.filter((x) => x !== f.id) : [...prev, f.id]
                          )
                        }
                        className="accent-[#22C6A3]"
                      />
                      <span className="truncate">{f.filename}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={files.length === 0 || plFiles.length === 0}
            className="w-full py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold disabled:opacity-40"
          >
            {lang === 'fa' ? 'ساخت کانال لوپ ۲۴/۷' : 'Create 24/7 Channel'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'کانال‌های ۲۴/۷ فعال و آماده' : '24/7 Loop Channels'}</h2>
          {playlists.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="space-y-3">
              {playlists.map((pl) => (
                <div
                  key={pl.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="text-sm font-bold flex items-center gap-2">
                      <span>{pl.title}</span>
                      <span
                        className={`font-mono text-[11px] uppercase ${
                          pl.status === 'broadcasting' ? 'text-[#22C55E]' : pl.status === 'paused' ? 'text-amber-500' : 'text-slate-500'
                        }`}
                      >
                        {pl.status}
                      </span>
                    </div>
                    <div className="text-slate-500 font-mono mt-1 tabular-nums">
                      {pl.mediaFileIds.length} {lang === 'fa' ? 'فایل' : 'clips'} · Track #{pl.currentIndex + 1} · {formatDuration(pl.totalPlayedSeconds)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {pl.status !== 'broadcasting' ? (
                      <button
                        type="button"
                        onClick={() => controlPlaylist(pl.id, 'start')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#22C55E] text-slate-950 font-semibold"
                      >
                        <Play className="w-3 h-3" />
                        <span>{lang === 'fa' ? 'پخش' : 'Start'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => controlPlaylist(pl.id, 'pause')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold"
                      >
                        <Pause className="w-3 h-3" />
                        <span>{lang === 'fa' ? 'توقف موقت' : 'Pause'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => controlPlaylist(pl.id, 'next')}
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-[#23334E]"
                      title="Next track"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => controlPlaylist(pl.id, 'stop')}
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-[#EF4444]"
                      title="Stop"
                    >
                      <Square className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePlaylist(pl.id)}
                      className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
