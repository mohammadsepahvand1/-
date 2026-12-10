import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ClipboardCheck,
  Copy,
  Radio,
  RefreshCw,
  Sliders,
  Square,
  Video,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveStreamSession, MediaNodeInfo } from '../../types/kasit';
import { PlatformMark } from '../../components/PlatformMark';

export const OperatorControlRoomPage: React.FC = () => {
  const { lang, apiFetch, notify, navigate, lastWsEvent } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [nodes, setNodes] = useState<MediaNodeInfo[]>([]);
  const [rotatedKeys, setRotatedKeys] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState({
    keyframe: true,
    bitrate: true,
    audio: false,
    destinations: false,
  });

  const loadDeck = useCallback(async () => {
    try {
      const res = await apiFetch<{ streams: LiveStreamSession[]; nodes: MediaNodeInfo[] }>(
        '/api/v1/operator/streams'
      );
      setStreams(res.streams || []);
      setNodes(res.nodes || []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error loading operator deck', 'error');
    }
  }, [apiFetch, notify]);

  useEffect(() => {
    loadDeck();
  }, [loadDeck, lastWsEvent]);

  const startStream = async (id: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}/start`, {
      method: 'POST',
    });
    setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
    notify(lang === 'fa' ? 'پخش زنده توسط اپراتور شروع شد.' : 'Stream started.', 'success');
  };

  const stopStream = async (id: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}/stop`, {
      method: 'POST',
    });
    setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
    notify(lang === 'fa' ? 'پخش زنده متوقف شد.' : 'Stream stopped.', 'info');
  };

  const toggleDest = async (streamId: string, destId: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(
      `/api/v1/streams/${streamId}/destinations/${destId}/toggle`,
      { method: 'POST' }
    );
    setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
  };

  const toggleFailover = async (st: LiveStreamSession) => {
    const next = !st.isFailoverActive;
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${st.id}/failover`, {
      method: 'POST',
      body: JSON.stringify({ active: next }),
    });
    setStreams((prev) => prev.map((s) => (s.id === st.id ? res.stream : s)));
    notify(
      next
        ? lang === 'fa'
          ? 'اسلاید اضطراری (Failover Slate) فعال شد.'
          : 'Failover Slate ON.'
        : lang === 'fa'
        ? 'پخش به ورودی اصلی بازگشت.'
        : 'Failover Slate cleared.',
      next ? 'warning' : 'success'
    );
  };

  const rotateIngest = async (streamId: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession; ingestKeyOnce: string }>(
      `/api/v1/streams/${streamId}/rotate-ingest-key`,
      { method: 'POST' }
    );
    setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
    setRotatedKeys((prev) => ({ ...prev, [streamId]: res.ingestKeyOnce }));
    notify(lang === 'fa' ? 'کلید ورودی جدید صادر شد.' : 'OBS ingest key rotated.', 'success');
  };

  const readyCount = Object.values(checks).filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'اتاق فرمان اپراتور پخش زنده' : 'Stream Operator Control Room'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'کنترل مستقیم استریم‌های واگذارشده، اسلاید اضطراری Failover، چرخش کلید OBS و قطع/وصل مستقل هر مقصد'
              : 'Operate assigned broadcasts, toggle Failover Slate, rotate OBS ingest keys, and control live outputs'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/studio')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold whitespace-nowrap"
        >
          <Video className="w-4 h-4" />
          <span>{lang === 'fa' ? 'ورود به استودیوی پخش' : 'Open Web Studio'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#38BDF8]" />
              <span>{lang === 'fa' ? 'چک‌لیست فنی پیش از پخش' : 'Pre-Flight Checklist'}</span>
            </h2>
            <span className="text-xs font-mono font-bold text-[#22C6A3] tabular-nums">{readyCount} / 4</span>
          </div>

          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#0B1220] overflow-hidden">
            <div className="h-full bg-[#22C6A3] transition-all" style={{ width: `${(readyCount / 4) * 100}%` }} />
          </div>

          <div className="space-y-2.5 text-xs">
            {(
              [
                ['keyframe', lang === 'fa' ? 'تنظیم Keyframe Interval برابر ۲ ثانیه در OBS' : 'OBS Keyframe Interval = 2s'],
                ['bitrate', lang === 'fa' ? 'بیت‌ریت متناسب با سقف مقصدها (CBR/ABR)' : 'Bitrate aligned with destinations'],
                ['audio', lang === 'fa' ? 'تست میکروفون ۴۸kHz و سطح صدا (VU Meter)' : '48kHz Mic & Audio VU check'],
                ['destinations', lang === 'fa' ? 'بررسی فعال‌بودن کلید مقصدهای انتخابی' : 'Destination stream keys verified'],
              ] as const
            ).map(([k, label]) => (
              <label
                key={k}
                className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checks[k]}
                  onChange={(e) => setChecks((p) => ({ ...p, [k]: e.target.checked }))}
                  className="accent-[#22C6A3]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-[#23334E] space-y-2">
            <div className="text-xs font-bold">{lang === 'fa' ? 'وضعیت سرورهای Relay' : 'Media Nodes Status'}</div>
            {nodes.map((n) => (
              <div key={n.id} className="flex items-center justify-between text-xs text-slate-500">
                <span>{n.name}</span>
                <span className="font-mono text-[#22C6A3] tabular-nums">
                  {n.status} · {n.activeStreams}/{n.maxStreams}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {streams.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-10 text-center text-xs text-slate-500">
              {lang === 'fa'
                ? 'هیچ استریمی به شما واگذار نشده است. از بخش استریم‌ها بسازید یا از مالک سازمان تخصیص بگیرید.'
                : 'No streams available or assigned to your operator account yet.'}
            </div>
          ) : (
            streams.map((st) => (
              <div
                key={st.id}
                className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-base flex items-center gap-2">
                      <span>{st.title}</span>
                      <span
                        className={`text-xs font-mono ${
                          st.status === 'live' ? 'text-[#22C6A3]' : 'text-slate-500'
                        }`}
                      >
                        · {st.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-500 mt-1">
                      {st.qualityProfile.resolution} · {st.qualityProfile.fps}fps ·{' '}
                      {st.qualityProfile.videoBitrateKbps} kbps · {st.ingestUrl}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleFailover(st)}
                      className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-semibold ${
                        st.isFailoverActive
                          ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                          : 'border-slate-200 dark:border-[#23334E]'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{st.isFailoverActive ? 'Failover ON' : 'Failover Slate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => rotateIngest(st.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs"
                      title="Rotate Ingest Key"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'چرخش کلید' : 'Rotate Key'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(st.ingestUrl);
                        notify(lang === 'fa' ? 'آدرس Ingest کپی شد.' : 'Ingest URL copied.', 'info');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Ingest URL</span>
                    </button>
                    {st.status === 'live' ? (
                      <button
                        type="button"
                        onClick={() => stopStream(st.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EF4444] text-white text-xs font-semibold"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>{lang === 'fa' ? 'توقف پخش' : 'Stop'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startStream(st.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>{lang === 'fa' ? 'شروع پخش' : 'Go Live'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {rotatedKeys[st.id] && (
                  <div className="p-2.5 rounded-lg bg-[#0B1220] text-[#EEF4FF] font-mono text-xs flex items-center justify-between gap-2" dir="ltr">
                    <span>New Key: {rotatedKeys[st.id]}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(rotatedKeys[st.id]);
                        notify(lang === 'fa' ? 'کپی شد.' : 'Copied.', 'success');
                      }}
                      className="px-2 py-1 rounded bg-[#22C6A3] text-[#06211B] font-semibold"
                    >
                      Copy
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {st.destinations.map((d) => (
                    <div
                      key={d.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <PlatformMark slug={d.platformSlug} size="sm" />
                        <div className="truncate">
                          <div className="font-semibold truncate">{d.accountLabel}</div>
                          <div className="text-[11px] font-mono text-slate-500">{d.status}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleDest(st.id, d.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                          d.enabled
                            ? 'border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3]'
                            : 'border-slate-300 dark:border-[#23334E] text-slate-400'
                        }`}
                      >
                        {d.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
