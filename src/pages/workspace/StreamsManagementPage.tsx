import React, { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  Play,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Square,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PlatformMark } from '../../components/PlatformMark';
import { LiveStreamSession, PlatformAccount } from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

export const StreamsManagementPage: React.FC = () => {
  const { lang, t, apiFetch, notify, navigate, lastWsEvent } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [addDestMap, setAddDestMap] = useState<Record<string, string>>({});
  const [rotatedKeys, setRotatedKeys] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editBitrate, setEditBitrate] = useState(4500);
  const [editRecordEnabled, setEditRecordEnabled] = useState(true);
  const [nowTs, setNowTs] = useState(() => Date.now());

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

  useEffect(() => {
    if (!streams.some((s) => s.status === 'live')) return;
    const id = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [streams]);

  const startStream = async (id: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}/start`, {
      method: 'POST',
    });
    setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
    notify(lang === 'fa' ? 'تمام مقصدهای فعال استریم شروع شدند.' : 'Broadcast started.', 'success');
  };

  const stopStream = async (id: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}/stop`, {
      method: 'POST',
    });
    setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
    notify(lang === 'fa' ? 'پخش متوقف شد.' : 'Broadcast stopped.', 'info');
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

  const rotateIngestKey = async (id: string) => {
    try {
      const res = await apiFetch<{ stream: LiveStreamSession; ingestKeyOnce: string }>(
        `/api/v1/streams/${id}/rotate-key`,
        { method: 'POST' }
      );
      setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
      setRotatedKeys((prev) => ({ ...prev, [id]: res.ingestKeyOnce }));
      notify(lang === 'fa' ? 'کلید ورودی جدید تولید شد.' : 'New ingest key generated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const startEditStream = (s: LiveStreamSession) => {
    setEditingId(s.id);
    setEditTitle(s.title);
    setEditDescription(s.description || '');
    setEditBitrate(s.qualityProfile.videoBitrateKbps);
    setEditRecordEnabled(s.recordEnabled);
  };

  const saveEditStream = async (e: React.FormEvent, stream: LiveStreamSession) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${stream.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          recordEnabled: editRecordEnabled,
          qualityProfile: {
            ...stream.qualityProfile,
            videoBitrateKbps: editBitrate,
          },
        }),
      });
      setStreams((prev) => prev.map((s) => (s.id === stream.id ? res.stream : s)));
      setEditingId(null);
      notify(lang === 'fa' ? 'استریم ویرایش شد.' : 'Stream updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const deleteStream = async (id: string) => {
    await apiFetch(`/api/v1/streams/${id}`, { method: 'DELETE' });
    setStreams((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{lang === 'fa' ? 'مدیریت استریم‌ها و موتور رله' : 'Multistream Engine Console'}</h1>
        <button
          type="button"
          onClick={() => navigate('/app/streams/new')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'fa' ? 'ساخت استریم' : 'New Stream'}</span>
        </button>
      </div>

      {streams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-12 text-center space-y-3">
          <Radio className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-medium">{lang === 'fa' ? 'هنوز استریمی نساخته‌اید' : 'No streams created yet'}</p>
          <button
            type="button"
            onClick={() => navigate('/app/streams/new')}
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ساخت اولین استریم' : 'Create First Stream'}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {streams.map((stream) => {
            const liveElapsed =
              stream.status === 'live' && stream.startedAt
                ? Math.max(0, Math.floor((nowTs - new Date(stream.startedAt).getTime()) / 1000))
                : 0;
            return (
              <div
                key={stream.id}
                className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-lg font-bold">{stream.title}</h2>
                      <span
                        className={`text-xs font-mono font-bold ${
                          stream.status === 'live' ? 'text-[#22C55E]' : 'text-slate-500'
                        }`}
                      >
                        {stream.status.toUpperCase()}
                        {stream.status === 'live' ? ` · ${formatDuration(liveElapsed)}` : ''}
                      </span>
                    </div>
                    {stream.description && (
                      <p className="text-xs text-slate-500 mt-0.5">{stream.description}</p>
                    )}
                    <div className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                      {stream.qualityProfile.resolution} · {stream.qualityProfile.fps}fps ·{' '}
                      {stream.qualityProfile.videoBitrateKbps} Kbps · {stream.qualityProfile.aspectRatio} · Node:{' '}
                      {stream.assignedNodeId || 'auto'} · Total: {formatDuration(stream.totalDurationSeconds + liveElapsed)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {stream.status !== 'live' ? (
                      <button
                        type="button"
                        onClick={() => startStream(stream.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#22C55E] text-slate-950 text-xs font-bold"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{lang === 'fa' ? 'شروع هم‌زمان خروجی‌ها' : 'Start All Outputs'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => stopStream(stream.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EF4444] text-white text-xs font-bold"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>{lang === 'fa' ? 'توقف هم‌زمان' : 'Stop All'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => rotateIngestKey(stream.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs font-medium hover:border-[#38BDF8]"
                      title={lang === 'fa' ? 'تغییر کلید ورودی OBS' : 'Rotate Ingest Key'}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'کلید جدید' : 'Rotate Key'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => (editingId === stream.id ? setEditingId(null) : startEditStream(stream))}
                      className="p-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-slate-400 hover:text-[#38BDF8]"
                      title={lang === 'fa' ? 'ویرایش استریم' : 'Edit stream'}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteStream(stream.id)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-slate-400 hover:text-[#EF4444]"
                      title="Delete stream"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {rotatedKeys[stream.id] && (
                  <div className="p-3 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span dir="ltr">New OBS Key: {rotatedKeys[stream.id]}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(rotatedKeys[stream.id]);
                        notify(t.common.copied, 'success');
                      }}
                      className="px-2.5 py-1 rounded border border-[#22C55E] text-[#16A34A] dark:text-[#22C55E]"
                    >
                      {t.common.copy}
                    </button>
                  </div>
                )}

                {editingId === stream.id && (
                  <form
                    onSubmit={(e) => saveEditStream(e, stream)}
                    className="p-4 rounded-xl border border-[#38BDF8]/40 bg-[#F8FAFC] dark:bg-[#0B1220] space-y-3 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder={lang === 'fa' ? 'عنوان استریم' : 'Stream Title'}
                        className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32]"
                      />
                      <input
                        type="number"
                        min={500}
                        max={50000}
                        value={editBitrate}
                        onChange={(e) => setEditBitrate(Number(e.target.value))}
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] font-mono"
                      />
                    </div>
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder={lang === 'fa' ? 'توضیحات...' : 'Description...'}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editRecordEnabled}
                          onChange={(e) => setEditRecordEnabled(e.target.checked)}
                          className="accent-[#22C6A3]"
                        />
                        <span>{lang === 'fa' ? 'ضبط خودکار روی سرور' : 'Server Recording'}</span>
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E]"
                        >
                          {t.common.cancel}
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                        >
                          {t.common.save}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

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
                          className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-3 flex items-center justify-between gap-2"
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

                <div className="text-[11px] font-mono text-slate-400 flex flex-wrap justify-between gap-2">
                  <span>
                    Ingest: {stream.ingestUrl} · Key: {stream.maskedIngestKey}
                  </span>
                  <span>{formatDateTime(stream.createdAt, lang)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StreamsManagementPage;
