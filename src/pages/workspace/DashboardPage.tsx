import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  HardDrive,
  Radio,
  ShieldCheck,
  Video,
  Wifi,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ROLE_DESCRIPTORS } from '../../data/roles';
import {
  LiveStreamSession,
  PlatformAccount,
  RecordingItem,
  ScheduledBroadcast,
  SubscriptionPlan,
  UserRole,
} from '../../types/kasit';
import { formatBytes, formatDateTime, formatDuration, formatRemainingTrial, getTrialStatusLabel } from '../../utils/formatters';

export const DashboardPage: React.FC = () => {
  const { lang, t, user, token, setAuth, apiFetch, navigate, notify, lastWsEvent, wsConnected } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduledBroadcast[]>([]);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string; createdAt: string; read: boolean }>>([]);
  const [activePlan, setActivePlan] = useState<SubscriptionPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverLatencyMs, setServerLatencyMs] = useState<number | null>(null);
  const [activatingTrial, setActivatingTrial] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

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
        apiFetch<{ plans: SubscriptionPlan[] }>('/api/v1/subscriptions/plans'),
      ]);
      setServerLatencyMs(Math.round(performance.now() - t0));
      setStreams(sRes.streams || []);
      setAccounts(aRes.accounts || []);
      setRecordings(rRes.recordings || []);
      setSchedules(schRes.schedules || []);
      setNotifications(nRes.notifications || []);
      const foundPlan = (pRes.plans || []).find((pl) => pl.id === user?.planId) || pRes.plans?.[0] || null;
      setActivePlan(foundPlan);
    } catch {
      // Handled smoothly
    } finally {
      setLoading(false);
    }
  }, [apiFetch, user?.planId]);

  useEffect(() => {
    loadData();
  }, [loadData, lastWsEvent]);

  useEffect(() => {
    if (user?.trialStatus !== 'active' && !user?.trialEndsAt) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [user?.trialStatus, user?.trialEndsAt]);

  const handleActivateTrial = async () => {
    setActivatingTrial(true);
    try {
      const res = await apiFetch<{ user: typeof user; activated?: boolean; pendingApproval?: boolean; message?: string }>(
        '/api/v1/trial/activate',
        { method: 'POST' }
      );
      if (res.user) setAuth(token, res.user);
      notify(
        res.message ||
          (lang === 'fa'
            ? 'اعتبار ۱ روزه رایگان (۲۴ ساعت) با موفقیت فعال شد.'
            : '1-day (24h) free trial activated.'),
        res.pendingApproval ? 'info' : 'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Activation failed', 'warning');
    } finally {
      setActivatingTrial(false);
    }
  };

  const refreshProfileStatus = async () => {
    try {
      const res = await apiFetch<{ user: typeof user }>('/api/v1/profile');
      if (res.user) {
        setAuth(token, res.user);
        notify(lang === 'fa' ? 'وضعیت اعتبار به‌روزرسانی شد.' : 'Trial status refreshed.', 'info');
      }
    } catch {
      // ignore
    }
  };

  const roleInfo = ROLE_DESCRIPTORS[user?.role || UserRole.NormalUser];
  const roleTitle =
    lang === 'fa' ? roleInfo.titleFa : lang === 'ar' ? roleInfo.titleAr : roleInfo.titleEn;
  const roleSummary =
    lang === 'fa' ? roleInfo.summaryFa : lang === 'ar' ? roleInfo.summaryAr : roleInfo.summaryEn;

  const activeStreams = streams.filter((s) => s.status === 'live');
  const inactiveStreams = streams.filter((s) => s.status !== 'live');
  const activeOutputs = activeStreams.flatMap((s) => s.destinations).filter((d) => d.status === 'streaming');
  const failedOutputs = streams.flatMap((s) => s.destinations).filter((d) => d.status === 'error');
  const totalSecondsStreamed = streams.reduce((acc, s) => acc + s.totalDurationSeconds, 0);
  const totalStorageUsed = recordings.reduce((acc, r) => acc + r.sizeBytes, 0);
  const currentLive = activeStreams[0] || null;

  const liveBitrateKbps = currentLive ? currentLive.qualityProfile.videoBitrateKbps : null;
  const liveFps = currentLive ? currentLive.qualityProfile.fps : null;
  const liveDroppedFrames = currentLive
    ? activeOutputs.reduce((acc, o) => acc + (o.droppedFrames || 0), 0)
    : null;

  const tStatus = user?.trialStatus;
  const trialStatus = formatRemainingTrial(user?.trialEndsAt, lang, tStatus);
  const hourlyCreditsSec = user?.hourlyCreditsSeconds || 0;
  const hourlyHours = Math.floor(hourlyCreditsSec / 3600);
  const hourlyMins = Math.floor((hourlyCreditsSec % 3600) / 60);
  const trialMsLeft = user?.trialEndsAt ? Math.max(0, new Date(user.trialEndsAt).getTime() - nowTick) : 0;
  const trialTotalMs =
    user?.trialEndsAt && (user?.trialActivatedAt || user?.trialStartedAt)
      ? Math.max(
          3600000,
          new Date(user.trialEndsAt).getTime() -
            new Date((user.trialActivatedAt || user.trialStartedAt)!).getTime()
        )
      : 24 * 3600000;
  const trialPercentRemaining =
    tStatus === 'ready_to_claim'
      ? 100
      : user?.trialEndsAt
      ? Math.max(0, Math.min(100, Math.round((trialMsLeft / trialTotalMs) * 100)))
      : 0;
  const isUrgentTrial = Boolean(trialStatus.active && tStatus === 'active' && trialMsLeft > 0 && trialMsLeft < 6 * 3600000);
  const showTrialBanner = Boolean(
    user && !user.isPrimaryAdmin && tStatus !== 'exempt' && (user.planId === 'plan-free' || hourlyCreditsSec > 0 || tStatus !== 'converted')
  );

  return (
    <div className="space-y-6">
      {showTrialBanner && (
        <div
          className={`rounded-xl border p-4 space-y-3 ${
            (trialStatus.expired || tStatus === 'revoked' || tStatus === 'blocked_duplicate_ip') && hourlyCreditsSec <= 0
              ? 'border-[#EF4444]/50 bg-[#EF4444]/10'
              : tStatus === 'pending_verification' || tStatus === 'pending_approval' || isUrgentTrial
              ? 'border-[#F59E0B]/60 bg-[#F59E0B]/10'
              : tStatus === 'ready_to_claim'
              ? 'border-[#22C6A3]/50 bg-[#22C6A3]/10'
              : 'border-[#38BDF8]/40 bg-[#38BDF8]/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs space-y-1">
              <div className="font-bold flex flex-wrap items-center gap-2">
                <span>
                  {lang === 'fa' ? 'وضعیت اعتبار ۱ روزه رایگان و شارژ ساعتی' : '1-Day Trial Credit & Pay-As-You-Go Balance'}
                </span>
                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  · {getTrialStatusLabel(tStatus, lang)}
                </span>
                {isUrgentTrial && (
                  <span className="font-mono text-[11px] font-bold text-[#D97706] dark:text-[#F59E0B]">
                    · {lang === 'fa' ? 'کمتر از ۶ ساعت باقی مانده' : 'URGENT (<6h left)'}
                  </span>
                )}
              </div>
              <div
                className={
                  (trialStatus.expired || tStatus === 'revoked' || tStatus === 'blocked_duplicate_ip') && hourlyCreditsSec <= 0
                    ? 'text-[#EF4444] font-semibold'
                    : isUrgentTrial || tStatus === 'pending_verification' || tStatus === 'pending_approval'
                    ? 'text-[#B45309] dark:text-[#FBBF24] font-semibold'
                    : 'text-slate-700 dark:text-slate-200'
                }
              >
                {trialStatus.label}
                {tStatus === 'active' && trialMsLeft > 0 && (
                  <span className="ms-2 font-mono font-bold tabular-nums" dir="ltr">
                    ({formatDuration(Math.floor(trialMsLeft / 1000))})
                  </span>
                )}
                {hourlyCreditsSec > 0 && (
                  <span className="ms-2 font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                    · {lang === 'fa' ? `شارژ ساعتی: ${hourlyHours} ساعت و ${hourlyMins} دقیقه` : `Hourly Credits: ${hourlyHours}h ${hourlyMins}m`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {tStatus === 'ready_to_claim' && (
                <button
                  type="button"
                  disabled={activatingTrial}
                  onClick={handleActivateTrial}
                  className="px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  {activatingTrial
                    ? lang === 'fa'
                      ? 'در حال فعال‌سازی...'
                      : 'Activating...'
                    : lang === 'fa'
                    ? 'فعال‌سازی اعتبار ۱ روزه رایگان'
                    : 'Activate 1-Day Free Credit'}
                </button>
              )}
              {tStatus === 'pending_verification' && (
                <button
                  type="button"
                  onClick={() => navigate('/verify-account')}
                  className="px-4 py-2 rounded-lg bg-[#D97706] text-white text-xs font-semibold whitespace-nowrap"
                >
                  {lang === 'fa' ? 'تأیید ایمیل / موبایل و دریافت ۲۴h' : 'Verify Account to Unlock 24h'}
                </button>
              )}
              {tStatus === 'pending_approval' && (
                <button
                  type="button"
                  onClick={refreshProfileStatus}
                  className="px-3.5 py-2 rounded-lg border border-[#D97706]/50 text-[#B45309] dark:text-[#FBBF24] text-xs font-semibold whitespace-nowrap"
                >
                  {lang === 'fa' ? 'بررسی وضعیت تایید مدیر' : 'Refresh Approval Status'}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/app/subscription')}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-semibold hover:border-[#22C6A3] whitespace-nowrap"
              >
                {lang === 'fa' ? 'خرید بسته ساعتی / ارتقای پلن' : 'Buy Hourly Pack / Upgrade'}
              </button>
            </div>
          </div>

          {(tStatus === 'active' || tStatus === 'ready_to_claim') && user?.planId === 'plan-free' && (
            <div className="space-y-1">
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#0B1220] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    trialStatus.expired
                      ? 'bg-[#EF4444]'
                      : isUrgentTrial
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#22C6A3]'
                  }`}
                  style={{ width: `${trialPercentRemaining}%` }}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-[11px] font-mono text-slate-500 tabular-nums">
                <span>
                  {trialPercentRemaining}% {lang === 'fa' ? 'باقی‌مانده' : 'remaining'}
                  {' · '}
                  {user.emailVerified || user.phoneVerified
                    ? lang === 'fa'
                      ? 'حساب تأییدشده'
                      : 'Verified'
                    : lang === 'fa'
                    ? 'در انتظار تأیید ایمیل/موبایل'
                    : 'Unverified'}
                </span>
                {user.referralCode && (
                  <span>{lang === 'fa' ? `کد معرفی: ${user.referralCode}` : `Ref: ${user.referralCode}`}</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-[#22C6A3]/35 bg-white dark:bg-[#141F32] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0D9488] dark:text-[#22C6A3]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{roleTitle}</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {roleSummary}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {roleInfo.homePanelPath !== '/app/dashboard' && (
            <button
              type="button"
              onClick={() => navigate(roleInfo.homePanelPath)}
              className="px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold whitespace-nowrap"
            >
              {lang === 'fa' ? 'ورود به پنل اختصاصی نقش شما' : 'Open My Role Console'}
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/app/roles')}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3] whitespace-nowrap"
          >
            {lang === 'fa' ? 'راهنمای تمام پنل‌های اشخاص' : 'All Role Panels'}
          </button>
        </div>
      </div>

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

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Wifi className="w-4 h-4 text-[#38BDF8]" />
              <span>{lang === 'fa' ? 'وضعیت اتصال به سرور و سهمیه پلن' : 'Server Connection & Plan Quotas'}</span>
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
                <dd className="font-mono tabular-nums">
                  {formatBytes(totalStorageUsed, lang)}
                  {activePlan ? ` / ${activePlan.storageGb} GB` : ''}
                </dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-[#23334E]">
                <dt className="text-slate-500">{lang === 'fa' ? 'سهمیه پلن فعلی' : 'Active Plan & Quotas'}</dt>
                <dd className="font-mono font-semibold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                  {activePlan
                    ? `${lang === 'fa' ? activePlan.nameFa : activePlan.nameEn} · ${accounts.length}/${activePlan.maxDestinations}`
                    : user?.planId || 'plan-free'}
                </dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-500">{lang === 'fa' ? 'اعتبار ساعتی Pay-As-You-Go' : 'Hourly Credits Balance'}</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {hourlyCreditsSec > 0 ? `${hourlyHours}h ${hourlyMins}m` : lang === 'fa' ? '۰ ساعت' : '0h'}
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
                <span className="font-mono tabular-nums">{accounts.length}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/streams/new')}
                className="w-full text-start px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3] flex justify-between"
              >
                <span>{lang === 'fa' ? '۲. ساخت استریم و دریافت آدرس OBS' : '2. Create stream & copy ingest URL'}</span>
                <span className="font-mono tabular-nums">{streams.length}</span>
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
