import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Play, Plus, Trash2, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PlatformAccount, ScheduledBroadcast } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

export const SchedulesPage: React.FC = () => {
  const { lang, t, apiFetch, notify, navigate } = useApp();
  const [schedules, setSchedules] = useState<ScheduledBroadcast[]>([]);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [destinationIds, setDestinationIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'live_studio' | 'obs_rtmp' | 'prerecorded_playlist'>('live_studio');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [loopPlaylist, setLoopPlaylist] = useState(false);
  const [prerecordedNoticeAccepted, setPrerecordedNoticeAccepted] = useState(false);

  const load = useCallback(async () => {
    const [schRes, accRes] = await Promise.all([
      apiFetch<{ schedules: ScheduledBroadcast[] }>('/api/v1/schedules'),
      apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts'),
    ]);
    setSchedules(schRes.schedules || []);
    setAccounts(accRes.accounts || []);
  }, [apiFetch]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const toggleDest = (id: string) => {
    setDestinationIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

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
          destinationIds,
          loopPlaylist,
          prerecordedNoticeAccepted,
        }),
      });
      setSchedules((prev) => [res.schedule, ...prev]);
      setTitle('');
      setDestinationIds([]);
      notify(lang === 'fa' ? 'زمان‌بندی پخش ثبت شد.' : 'Broadcast scheduled.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updateStatus = async (id: string, status: ScheduledBroadcast['status']) => {
    try {
      const res = await apiFetch<{ schedule: ScheduledBroadcast }>(`/api/v1/schedules/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSchedules((prev) => prev.map((s) => (s.id === id ? res.schedule : s)));
      notify(lang === 'fa' ? 'وضعیت زمان‌بندی تغییر کرد.' : 'Schedule status updated.', 'info');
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#38BDF8]" />
            <span>{t.sidebar.schedules}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'زمان‌بندی پخش‌های زنده و فهرست‌های پخش از قبل ضبط‌شده با مقصدهای متصل'
              : 'Schedule live broadcasts and pre-recorded playlists across selected destinations'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/calendar')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
        >
          <Calendar className="w-4 h-4 text-[#22C6A3]" />
          <span>{t.sidebar.calendar}</span>
        </button>
      </div>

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

          {accounts.length > 0 && (
            <div className="space-y-1.5 text-xs">
              <div className="text-slate-500">{lang === 'fa' ? 'مقصدهای متصل برای این رویداد' : 'Target Destinations'}</div>
              <div className="flex flex-wrap gap-1.5">
                {accounts.map((acc) => {
                  const selected = destinationIds.includes(acc.id);
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => toggleDest(acc.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] ${
                        selected
                          ? 'border-[#22C6A3] bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3] font-semibold'
                          : 'border-slate-200 dark:border-[#23334E] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {acc.accountLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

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
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'فهرست برنامه‌های زمان‌بندی‌شده' : 'Scheduled Events'}</h2>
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
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{sch.title}</span>
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-[#141F32]">
                        {sch.status}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-500 mt-1">
                      {sch.type} · {sch.destinationIds.length} dest · {formatDateTime(sch.startAt, lang)} →{' '}
                      {formatDateTime(sch.endAt, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {sch.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => updateStatus(sch.id, 'running')}
                        className="p-1.5 rounded-lg text-[#22C55E] hover:bg-[#22C55E]/10"
                        title="Start"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                    )}
                    {(sch.status === 'scheduled' || sch.status === 'running') && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateStatus(sch.id, 'completed')}
                          className="p-1.5 rounded-lg text-[#38BDF8] hover:bg-[#38BDF8]/10"
                          title="Complete"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(sch.id, 'cancelled')}
                          className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/10"
                          title="Cancel"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(sch.id)}
                      className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                      title="Delete"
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
    </div>
  );
};

export default SchedulesPage;
