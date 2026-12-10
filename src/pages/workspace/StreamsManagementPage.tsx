import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Play,
  Plus,
  Power,
  Radio,
  Square,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PlatformMark } from '../../components/PlatformMark';
import { LiveStreamSession, PlatformAccount } from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

export const StreamsManagementPage: React.FC = () => {
  const { lang, user, token, setAuth, apiFetch, notify, navigate, lastWsEvent } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [addDestMap, setAddDestMap] = useState<Record<string, string>>({});
  const [editingStreamId, setEditingStreamId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [sRes, aRes] = await Promise.all([
        apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams'),
        apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts'),
      ]);
      setStreams(sRes.streams || []);
      setAccounts(aRes.accounts || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadData();
  }, [loadData, lastWsEvent]);

  const startStream = async (id: string) => {
    try {
      const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}/start`, {
        method: 'POST',
      });
      setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
      if (user?.trialStatus === 'ready_to_claim') {
        apiFetch<{ user: typeof user }>('/api/v1/profile')
          .then((p) => p.user && setAuth(token, p.user))
          .catch(() => {});
      }
      notify(lang === 'fa' ? 'تمام مقصدهای فعال استریم شروع شدند.' : 'Broadcast started.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to start stream', 'warning');
    }
  };

  const stopStream = async (id: string) => {
    try {
      const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}/stop`, {
        method: 'POST',
      });
      setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
      notify(lang === 'fa' ? 'پخش متوقف شد.' : 'Broadcast stopped.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error stopping stream', 'error');
    }
  };

  const saveEditStream = async (id: string) => {
    if (!editTitle.trim()) return;
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: editTitle }),
    });
    setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
    setEditingStreamId(null);
    notify(lang === 'fa' ? 'عنوان استریم به‌روزرسانی شد.' : 'Stream updated.', 'success');
  };

  const toggleDest = async (streamId: string, destId: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(
      `/api/v1/streams/${streamId}/destinations/${destId}/toggle`,
      { method: 'POST' }
    );
    setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
  };

  const addDestLive = async (streamId: string) => {
    const platformAccountId = addDestMap[streamId];
    if (!platformAccountId) return;
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${streamId}/destinations`, {
      method: 'POST',
      body: JSON.stringify({ platformAccountId }),
    });
    setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
    notify(lang === 'fa' ? 'مقصد به استریم اضافه شد.' : 'Destination added.', 'success');
  };

  const removeDest = async (streamId: string, destId: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(
      `/api/v1/streams/${streamId}/destinations/${destId}`,
      { method: 'DELETE' }
    );
    setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
  };

  const toggleFailover = async (stream: LiveStreamSession) => {
    const next = !stream.isFailoverActive;
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${stream.id}/failover`, {
      method: 'POST',
      body: JSON.stringify({ active: next }),
    });
    setStreams((prev) => prev.map((s) => (s.id === stream.id ? res.stream : s)));
    notify(
      next
        ? lang === 'fa'
          ? 'اسلاید اضطراری (Failover) برای جلوگیری از قطع پخش فعال شد.'
          : 'Failover Standby Slate activated.'
        : lang === 'fa'
        ? 'پخش به ورودی اصلی بازگشت.'
        : 'Failover cleared.',
      next ? 'warning' : 'success'
    );
  };

  const deleteStream = async (id: string) => {
    await apiFetch(`/api/v1/streams/${id}`, { method: 'DELETE' });
    setStreams((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'مدیریت استریم‌ها و موتور رله' : 'Multistream Engine Console'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'کنترل شروع و توقف، افزودن یا قطع مستقل هر مقصد حین پخش و سوئیچ اضطراری Failover'
              : 'Live relay control, hot-add/toggle destinations, and instant failover standby slate'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/streams/new')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'fa' ? 'ساخت استریم' : 'New Stream'}</span>
        </button>
      </div>

      {streams.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-12 text-center space-y-3">
          <Radio className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-medium">{lang === 'fa' ? 'هنوز استریمی نساخته‌اید' : 'No streams created yet'}</p>
          <button
            type="button"
            onClick={() => navigate('/app/streams/new')}
            className="px-5 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ساخت اولین استریم' : 'Create First Stream'}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {streams.map((stream) => (
            <div
              key={stream.id}
              className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  {editingStreamId === stream.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => saveEditStream(stream.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                      >
                        {lang === 'fa' ? 'ذخیره' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingStreamId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs"
                      >
                        {lang === 'fa' ? 'انصراف' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-bold">{stream.title}</h2>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStreamId(stream.id);
                          setEditTitle(stream.title);
                        }}
                        className="p-1 text-slate-400 hover:text-[#22C6A3]"
                        title="Rename stream"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <span
                        className={`text-xs font-mono font-bold ${
                          stream.status === 'live' ? 'text-[#22C55E]' : 'text-slate-500'
                        }`}
                      >
                        {stream.status.toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                    {stream.qualityProfile.resolution} · {stream.qualityProfile.fps}fps ·{' '}
                    {stream.qualityProfile.videoBitrateKbps} Kbps · {stream.qualityProfile.aspectRatio} · Node:{' '}
                    {stream.assignedNodeId || 'auto'} · Total: {formatDuration(stream.totalDurationSeconds)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFailover(stream)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold ${
                      stream.isFailoverActive
                        ? 'border-amber-500 bg-amber-500/20 text-amber-500'
                        : 'border-slate-300 dark:border-[#23334E] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {stream.isFailoverActive
                        ? lang === 'fa'
                          ? 'اسلاید اضطراری: فعال'
                          : 'Failover ON'
                        : lang === 'fa'
                        ? 'اسلاید اضطراری'
                        : 'Failover Slate'}
                    </span>
                  </button>
                  {stream.status !== 'live' ? (
                    <button
                      type="button"
                      onClick={() => startStream(stream.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22C55E] text-slate-950 text-xs font-bold"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'شروع هم‌زمان خروجی‌ها' : 'Start All Outputs'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => stopStream(stream.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EF4444] text-white text-xs font-bold"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'توقف هم‌زمان' : 'Stop All'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteStream(stream.id)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] text-slate-400 hover:text-[#EF4444]"
                    title="Delete stream"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-500">
                    {lang === 'fa'
                      ? 'مدیریت مستقل هر مقصد (توقف، افزودن یا حذف حین پخش بدون قطع سایرین)'
                      : 'Independent Destination Controls (live hot-add / hot-stop)'}
                  </div>
                  {accounts.length > 0 && (
                    <div className="flex items-center gap-2">
                      <select
                        value={addDestMap[stream.id] || ''}
                        onChange={(e) =>
                          setAddDestMap((prev) => ({ ...prev, [stream.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                      >
                        <option value="">{lang === 'fa' ? 'افزودن مقصد...' : 'Add destination...'}</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.accountLabel}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => addDestLive(stream.id)}
                        className="px-3 py-1.5 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>

                {stream.destinations.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {lang === 'fa' ? 'مقصدی متصل نیست.' : 'No destination bound.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {stream.destinations.map((dest) => (
                      <div
                        key={dest.id}
                        className="rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-3 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlatformMark slug={dest.platformSlug} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{dest.accountLabel}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {dest.status}
                              {dest.actualBitrateKbps ? ` · ${dest.actualBitrateKbps}k` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleDest(stream.id, dest.id)}
                            className={`p-1.5 rounded-lg border text-xs ${
                              dest.enabled
                                ? 'border-[#22C55E]/40 text-[#22C55E]'
                                : 'border-slate-300 dark:border-[#23334E] text-slate-400'
                            }`}
                            title="Toggle output"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeDest(stream.id, dest.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#EF4444]"
                            title="Remove destination"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="text-[11px] font-mono text-slate-400 flex justify-between">
                <span>Ingest: {stream.ingestUrl}</span>
                <span>{formatDateTime(stream.createdAt, lang)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
