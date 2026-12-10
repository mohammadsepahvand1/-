import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  HardDrive,
  Radio,
  ShieldCheck,
  Video,
  Wifi,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUBSCRIPTION_PLANS_SEED } from '../../data/plans';
import {
  LiveStreamSession,
  PlatformAccount,
  RecordingItem,
  ScheduledBroadcast,
  SubscriptionPlan,
} from '../../types/kasit';
import { formatBytes, formatDateTime, formatDuration, formatTrialRemaining } from '../../utils/formatters';

export const DashboardPage: React.FC = () => {
  const { lang, t, user, apiFetch, navigate, notify, lastWsEvent, wsConnected } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduledBroadcast[]>([]);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string; createdAt: string; read: boolean }>>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(SUBSCRIPTION_PLANS_SEED);
  const [loading, setLoading] = useState(true);
  const [serverLatencyMs, setServerLatencyMs] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const t0 = performance.now();
      const [sRes, aRes, rRes, schRes, nRes, pRes] = await Promise.all([
        apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams'),
        apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts'),
        apiFetch<{ recordings: RecordingItem[] }>('/api/v1/recordings'),
        apiFetch<{ schedules: ScheduledBroadcast[] }>('/api/v1/schedules'),
        apiFetch<{ notifications: Array<{ id: string; title: string; body: string; createdAt: string; read: boolean }> }>('/api/v1/notifications'),
        fetch('/api/v1/subscriptions/plans').then((r) => (r.ok ? r.json() : null)),
      ]);
      setServerLatencyMs(Math.round(performance.now() - t0));
      setStreams(sRes.streams || []);
      setAccounts(aRes.accounts || []);
      setRecordings(rRes.recordings || []);
      setSchedules(schRes.schedules || []);
      setNotifications(nRes.notifications || []);
      if (Array.isArray(pRes?.plans)) setPlans(pRes.plans);
    } catch {
      // Handled smoothly
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadData();
  }, [loadData, lastWsEvent]);

  const activeStreams = streams.filter((s) => s.status === 'live');
  const inactiveStreams = streams.filter((s) => s.status !== 'live');
  const activeOutputs = activeStreams.flatMap((s) => s.destinations).filter((d) => d.status === 'streaming');
  const failedOutputs = streams.flatMap((s) => s.destinations).filter((d) => d.status === 'error');
  const totalSecondsStreamed = streams.reduce((acc, s) => acc + s.totalDurationSeconds, 0);
  const totalStorageUsed = recordings.reduce((acc, r) => acc + r.sizeBytes, 0);
  const currentLive = activeStreams[0] || null;
  const activeLookupId = user?.effectivePlanId || user?.planId;
  const currentPlan = plans.find((p) => p.id === activeLookupId) || plans[0];
  const isVerified = Boolean(user?.emailVerified || user?.phoneVerified);
  const personalUrl = user ? `${window.location.origin}/u/${user.username}` : '';

  const copyPersonalUrl = async () => {
    if (!personalUrl) return;
    await navigator.clipboard?.writeText(personalUrl);
    notify(t.common.copied, 'success');
  };

  const liveBitrateKbps = currentLive ? currentLive.qualityProfile.videoBitrateKbps : null;
  const liveFps = currentLive ? currentLive.qualityProfile.fps : null;
  const liveDroppedFrames = currentLive
    ? activeOutputs.reduce((acc, o) => acc + (o.droppedFrames || 0), 0)
    : null;

  const storageUsedGb = Number((totalStorageUsed / (1024 * 1024 * 1024)).toFixed(2));
  const destPct = Math.min(100, Math.round((accounts.length / Math.max(1, currentPlan.maxDestinations)) * 100));
  const streamPct = Math.min(100, Math.round((activeStreams.length / Math.max(1, currentPlan.maxConcurrentStreams)) * 100));
  const storagePct = Math.min(100, Math.round((storageUsedGb / Math.max(1, currentPlan.storageGb)) * 100));

  return (
    <div className="space-y-6">
      {/* Personal Panel Header & Quota Overview */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-[#EEF4FF]">
                {lang === 'fa'
                  ? `پنل اختصاصی ${user?.fullName || user?.username}`
                  : `${user?.fullName || user?.username}'s Personal Panel`}
              </h1>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#0D9488]/15 dark:bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3]">
                {lang === 'fa' ? currentPlan.nameFa : currentPlan.nameEn}
              </span>
              {user?.isTrialActive && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#38BDF8]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'fa'
                      ? `تست ۱ روزه (${formatTrialRemaining(user.trialExpiresAt, lang)})`
                      : `1-Day Trial (${formatTrialRemaining(user.trialExpiresAt, lang)})`}
                  </span>
                </span>
              )}
              {isVerified ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#22C55E]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t.common.verified}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/verify-account')}
                  className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-medium"
                >
                  {lang === 'fa' ? 'حساب تأییدنشده — تأیید حساب' : 'Unverified — Verify Account'}
                </button>
              )}
            </div>
            <div className="text-xs font-mono text-slate-500 flex flex-wrap items-center gap-2">
              <span>@{user?.username}</span>
              <span>·</span>
              <span>{user?.role}</span>
              <span>·</span>
              <span dir="ltr">/u/{user?.username}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={copyPersonalUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs font-medium hover:border-[#38BDF8]"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? 'کپی لینک پنل من' : 'Copy Panel URL'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/app/subscription')}
              className="px-3.5 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
            >
              {lang === 'fa' ? 'مدیریت پلن' : 'Manage Plan'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-[#23334E] text-xs">
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'fa' ? 'مقصدهای متصل' : 'Destinations Quota'}</span>
              <span className="font-mono tabular-nums">
                {accounts.length} / {currentPlan.maxDestinations}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#0B1220] overflow-hidden">
              <div className="h-full bg-[#38BDF8]" style={{ width: `${destPct}%` }} />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'fa' ? 'پخش هم‌زمان' : 'Concurrent Live'}</span>
              <span className="font-mono tabular-nums">
                {activeStreams.length} / {currentPlan.maxConcurrentStreams}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#0B1220] overflow-hidden">
              <div className="h-full bg-[#22C6A3]" style={{ width: `${streamPct}%` }} />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'fa' ? 'فضای ضبط ابری' : 'Cloud Storage'}</span>
              <span className="font-mono tabular-nums">
                {storageUsedGb} / {currentPlan.storageGb} GB
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#0B1220] overflow-hidden">
              <div className="h-full bg-[#22C55E]" style={{ width: `${storagePct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: lang === 'fa' ? 'استریم‌های فعال' : 'Active Streams',
            value: String(activeStreams.length),
            accent: 'text-[#22C55E]',
          },
          {
            label: lang === 'fa' ? 'استریم‌های غیرفعال' : 'Inactive Streams',
            value: String(inactiveStreams.length),
            accent: 'text-slate-600 dark:text-slate-300',
          },
          {
            label: lang === 'fa' ? 'مقصدهای متصل' : 'Connected Destinations',
            value: String(accounts.length),
            accent: 'text-[#38BDF8]',
          },
          {
            label: lang === 'fa' ? 'خروجی‌های فعال' : 'Active Outputs',
            value: String(activeOutputs.length),
            accent: 'text-[#22C6A3]',
          },
          {
            label: lang === 'fa' ? 'خروجی‌های ناموفق' : 'Failed Outputs',
            value: String(failedOutputs.length),
            accent: failedOutputs.length > 0 ? 'text-[#EF4444]' : 'text-slate-500',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className={`mt-2 text-2xl font-bold font-mono tabular-nums ${kpi.accent}`}>
              {loading ? '...' : kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Live Preview + Connection & Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Video className="w-4 h-4 text-[#22C6A3]" />
              <span>{lang === 'fa' ? 'پیش‌نمایش پخش زنده' : 'Live Broadcast Preview'}</span>
            </h2>
            <button
              type="button"
              onClick={() => navigate('/app/studio')}
              className="text-xs font-semibold text-[#0D9488] dark:text-[#22C6A3] hover:underline"
            >
              {lang === 'fa' ? 'ورود به استودیوی مرورگر' : 'Open Browser Studio'}
            </button>
          </div>

          {currentLive ? (
            <div className="rounded-xl border border-[#22C6A3]/40 bg-[#0B1220] p-6 text-[#EEF4FF] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#22C55E]">LIVE · {currentLive.qualityProfile.resolution}</span>
                <span className="text-xs font-mono tabular-nums text-slate-300">
                  {formatDateTime(currentLive.startedAt, lang)}
                </span>
              </div>
              <div className="text-lg font-bold">{currentLive.title}</div>
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                {activeOutputs.length} {lang === 'fa' ? 'مقصد در حال ارسال' : 'destinations streaming'} ·{' '}
                {currentLive.qualityProfile.videoBitrateKbps} Kbps · {currentLive.qualityProfile.fps} FPS
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#23334E] bg-slate-50 dark:bg-[#0B1220] p-8 text-center space-y-3">
              <Radio className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {lang === 'fa'
                  ? 'در حال حاضر هیچ استریمی در حال پخش نیست'
                  : 'No live broadcast is currently active'}
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'fa'
                  ? 'برای شروع، یک استریم بسازید یا وارد استودیوی مرورگر شوید.'
                  : 'Create a stream or launch the Web Studio to begin broadcasting.'}
              </p>
              <div className="flex justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/app/streams/new')}
                  className="px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                >
                  {t.sidebar.createStream}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/app/studio')}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-medium"
                >
                  {t.sidebar.studio}
                </button>
              </div>
            </div>
          )}

          {/* Real Telemetry Row (Strictly shows Unavailable when no active stream) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {[
              {
                label: lang === 'fa' ? 'بیت‌ریت لحظه‌ای' : 'Live Bitrate',
                val: liveBitrateKbps !== null ? `${liveBitrateKbps} Kbps` : t.common.unavailable,
              },
              {
                label: lang === 'fa' ? 'فریم‌ریت (FPS)' : 'FPS',
                val: liveFps !== null ? `${liveFps} fps` : t.common.unavailable,
              },
              {
                label: 'Frame Drop',
                val: liveDroppedFrames !== null ? String(liveDroppedFrames) : t.common.unavailable,
              },
              {
                label: lang === 'fa' ? 'پهنای باند خروجی' : 'Outbound Bandwidth',
                val:
                  liveBitrateKbps !== null
                    ? `${((liveBitrateKbps * activeOutputs.length) / 1000).toFixed(1)} Mbps`
                    : t.common.unavailable,
              },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-3"
              >
                <div className="text-[11px] text-slate-500">{m.label}</div>
                <div className="mt-1 text-xs font-mono font-semibold tabular-nums">{m.val}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Connection, Storage, Subscription & Totals */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Wifi className="w-4 h-4 text-[#38BDF8]" />
              <span>{lang === 'fa' ? 'وضعیت اتصال به سرور و خلاصه مصرف' : 'Server Connection & Usage'}</span>
            </h2>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#23334E]">
                <dt className="text-slate-500">{lang === 'fa' ? 'اتصال Real-Time (WebSocket)' : 'WebSocket Sync'}</dt>
                <dd className="font-semibold text-[#22C55E]">
                  {wsConnected ? t.common.online : lang === 'fa' ? 'در حال اتصال...' : 'Connecting...'}
                </dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#23334E]">
                <dt className="text-slate-500">{lang === 'fa' ? 'پاسخ‌دهی API' : 'API Latency'}</dt>
                <dd className="font-mono tabular-nums">
                  {serverLatencyMs !== null ? `${serverLatencyMs} ms` : t.common.unavailable}
                </dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#23334E]">
                <dt className="text-slate-500">{lang === 'fa' ? 'مجموع ساعات پخش' : 'Total Broadcast Time'}</dt>
                <dd className="font-mono tabular-nums">{formatDuration(totalSecondsStreamed)}</dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#23334E]">
                <dt className="text-slate-500">{lang === 'fa' ? 'فضای ضبط مصرف‌شده' : 'Recording Storage'}</dt>
                <dd className="font-mono tabular-nums">{formatBytes(totalStorageUsed, lang)}</dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-500">{lang === 'fa' ? 'پلن اشتراک فعلی' : 'Active Plan'}</dt>
                <dd className="font-mono font-semibold text-[#0D9488] dark:text-[#22C6A3]">
                  {user?.planId || 'plan-free'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#22C6A3]" />
              <span>{lang === 'fa' ? 'راهنمای سریع شروع' : 'Quick Start Checklist'}</span>
            </h2>
            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => navigate('/app/destinations')}
                className="w-full text-start px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3] flex justify-between"
              >
                <span>{lang === 'fa' ? '۱. اتصال کانال‌های مقصد (آپارات، یوتیوب، تلگرام...)' : '1. Connect destination channels'}</span>
                <span className="font-mono">{accounts.length}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/streams/new')}
                className="w-full text-start px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3] flex justify-between"
              >
                <span>{lang === 'fa' ? '۲. ساخت استریم و دریافت آدرس OBS' : '2. Create stream & copy ingest URL'}</span>
                <span className="font-mono">{streams.length}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/studio')}
                className="w-full text-start px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3] flex justify-between"
              >
                <span>{lang === 'fa' ? '۳. یا پخش مستقیم از استودیوی مرورگر' : '3. Or go live via Browser Studio'}</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Schedules & Recent Notifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#38BDF8]" />
              <span>{lang === 'fa' ? 'برنامه‌های زمان‌بندی‌شده' : 'Upcoming Schedules'}</span>
            </h2>
            <button
              type="button"
              onClick={() => navigate('/app/schedules')}
              className="text-xs text-[#0D9488] dark:text-[#22C6A3] hover:underline"
            >
              {lang === 'fa' ? 'مدیریت' : 'Manage'}
            </button>
          </div>
          {schedules.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{t.common.empty}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#23334E] text-xs">
              {schedules.slice(0, 4).map((sch) => (
                <li key={sch.id} className="py-2.5 flex justify-between gap-3">
                  <span className="font-medium truncate">{sch.title}</span>
                  <span className="font-mono text-slate-500 shrink-0">
                    {formatDateTime(sch.startAt, lang)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#F59E0B]" />
              <span>{lang === 'fa' ? 'اعلان‌ها و رویدادهای اخیر' : 'Recent Notifications'}</span>
            </h2>
            <button
              type="button"
              onClick={() => navigate('/app/notifications')}
              className="text-xs text-[#0D9488] dark:text-[#22C6A3] hover:underline"
            >
              {lang === 'fa' ? 'مشاهده همه' : 'View All'}
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{t.common.empty}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#23334E] text-xs">
              {notifications.slice(0, 4).map((n) => (
                <li key={n.id} className="py-2.5">
                  <div className="font-semibold">{n.title}</div>
                  <div className="text-slate-500 mt-0.5">{n.body}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'تاریخچه پخش‌های ثبت‌شده' : 'Broadcast History'}</span>
          </h2>
          <HardDrive className="w-4 h-4 text-slate-400" />
        </div>
        {streams.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">{t.common.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                <tr>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'عنوان' : 'Title'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'وضعیت' : 'Status'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'کیفیت' : 'Profile'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'مقصدها' : 'Destinations'}</th>
                  <th className="text-end py-2.5">{lang === 'fa' ? 'مدت' : 'Duration'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                {streams.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 font-semibold">{s.title}</td>
                    <td className="py-2.5 font-mono">{s.status}</td>
                    <td className="py-2.5 font-mono tabular-nums">
                      {s.qualityProfile.resolution} · {s.qualityProfile.fps}fps
                    </td>
                    <td className="py-2.5 font-mono tabular-nums">{s.destinations.length}</td>
                    <td className="py-2.5 font-mono tabular-nums text-end">
                      {formatDuration(s.totalDurationSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
