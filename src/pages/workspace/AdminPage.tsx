import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Coins,
  Cpu,
  Download,
  Inbox,
  Lock,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Unlock,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AuditLogEntry,
  HourlyPackageOffer,
  InvoiceItem,
  MediaNodeInfo,
  PlatformSpec,
  PlaylistLoopChannel,
  PostStreamReport,
  PromoCodeItem,
  SubscriptionPlan,
  SupportTicket,
  SystemSettings,
  TrialActivationEvent,
  TrialActivationMode,
  TrialActivationStatus,
  UserAccount,
  UserRole,
  WalletTransaction,
  WhiteLabelConfig,
} from '../../types/kasit';
import {
  formatBytes,
  formatDateTime,
  formatDuration,
  formatMoney,
  formatRemainingTrial,
  getTrialModeLabel,
  getTrialStatusLabel,
} from '../../utils/formatters';

interface AdminUserRow extends UserAccount {
  effectiveTrialStatus?: TrialActivationStatus;
  sameIpAccountsCount?: number;
  trialStreamedMinutes?: number;
  walletBalanceRial: number;
  streamsCount: number;
  liveStreamsCount: number;
  destinationsCount: number;
  storageBytes: number;
  activeSessionsCount: number;
}

interface AdminStreamRow {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  status: 'offline' | 'starting' | 'live' | 'stopping' | 'error';
  ingestType: string;
  maskedIngestKey: string;
  resolution: string;
  fps: number;
  videoBitrateKbps: number;
  totalDurationSeconds: number;
  destinationsCount: number;
  activeDestinationsCount: number;
  assignedNodeId: string | null;
  startedAt: string | null;
}

interface AdminTrialSummary {
  totalEligible: number;
  activeNow: number;
  expiringSoonCount: number;
  pendingVerificationCount: number;
  readyToClaimCount: number;
  pendingApprovalCount: number;
  expiredCount: number;
  convertedCount: number;
  revokedOrBlockedCount: number;
  conversionRatePercent: number;
  totalTrialMinutesStreamed: number;
  duplicateIpClusters: number;
}

interface AdminOverviewData {
  users: AdminUserRow[];
  trialSummary?: AdminTrialSummary;
  trialEvents?: TrialActivationEvent[];
  plans: SubscriptionPlan[];
  hourlyPackages?: HourlyPackageOffer[];
  promoCodes?: PromoCodeItem[];
  platformsCount: number;
  streamsSummary: { total: number; live: number };
  allStreams: AdminStreamRow[];
  allPlaylists?: Array<PlaylistLoopChannel & { ownerName: string }>;
  recentReports?: PostStreamReport[];
  allTickets: SupportTicket[];
  recentInvoices: InvoiceItem[];
  recentTransactions: WalletTransaction[];
  financialTotals: {
    totalRevenueRial: number;
    totalWalletBalanceRial: number;
    invoicesCount: number;
    totalDestinationsCount: number;
    totalRecordingsBytes: number;
  };
  securityStats: {
    activeSessionsTotal: number;
    wsConnectedCount: number;
    twoFactorUsersCount: number;
    scopedApiKeysCount?: number;
    activeLockouts: Array<{ key: string; count: number; lockedUntil: string; lastAttemptAt: string }>;
    failedLoginsRecent: Array<{
      id: string;
      userId: string;
      email: string;
      ipAddress: string;
      userAgent: string;
      createdAt: string;
    }>;
  };
  mediaNodes: MediaNodeInfo[];
  hostMetrics: {
    cpuPercent: number;
    ramPercent: number;
    totalMemMb: number;
    freeMemMb: number;
    uptimeSeconds: number;
  };
  systemSettings: SystemSettings;
  auditLogs: AuditLogEntry[];
  contactMessages: Array<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    createdAt: string;
  }>;
}

type AdminTab = 'monitor' | 'trials' | 'users' | 'rates' | 'security' | 'nodes_platforms' | 'settings_audit';
type TrialFilterKey =
  | 'all'
  | 'active'
  | 'expiring_soon'
  | 'pending_approval'
  | 'pending_verification'
  | 'ready_to_claim'
  | 'expired'
  | 'converted'
  | 'revoked';

export const AdminPage: React.FC = () => {
  const { lang, currency, setCurrency, user, apiFetch, notify, refreshBranding } = useApp();
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [platforms, setPlatforms] = useState<PlatformSpec[]>([]);
  const [activeTab, setActiveTab] = useState<AdminTab>('monitor');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [trialFilter, setTrialFilter] = useState<TrialFilterKey>('all');
  const [trialSearch, setTrialSearch] = useState('');

  const [userSearch, setUserSearch] = useState('');
  const [walletUserId, setWalletUserId] = useState('');
  const [walletAmount, setWalletAmount] = useState('500000');
  const [walletNote, setWalletNote] = useState('');

  const [rateDraft, setRateDraft] = useState<SystemSettings['rateConfig']>({
    freeTrialEnabled: true,
    freeTrialHours: 24,
    trialActivationMode: 'auto_on_register',
    maxTrialsPerIp: 3,
    trialMaxDestinations: 2,
    usdToRialRate: 700000,
    taxPercent: 9,
    extraTrafficPerGbRial: 150000,
    extraStoragePerGbRial: 100000,
    extraDestinationPriceRial: 900000,
    aiMinuteRateRial: 50000,
    hourlyRateRial: 350000,
    referralBonusPercent: 10,
  });

  const [securityDraft, setSecurityDraft] = useState<SystemSettings['securityPolicy']>({
    minPasswordLength: 8,
    requireStrongPassword: true,
    maxLoginAttempts: 5,
    lockoutMinutes: 15,
    apiRateLimitPerMin: 180,
    maxConcurrentSessions: 5,
    sessionIdleTimeoutMinutes: 120,
    enforceTwoFactorForStaff: false,
    strictSsrfGuard: true,
  });

  const [planDrafts, setPlanDrafts] = useState<
    Record<
      string,
      {
        nameFa: string;
        priceMonthlyRial: number;
        trialDays: number;
        maxDestinations: number;
        maxMonthlyHours: number;
        maxTrafficGb: number;
        storageGb: number;
      }
    >
  >({});

  const [newPlanNameFa, setNewPlanNameFa] = useState('');
  const [newPlanNameEn, setNewPlanNameEn] = useState('');
  const [newPlanPrice, setNewPlanPrice] = useState(9900000);
  const [newPlanDest, setNewPlanDest] = useState(10);
  const [newPlanHours, setNewPlanHours] = useState(100);
  const [newPlanTrial, setNewPlanTrial] = useState(1);

  const [nodeName, setNodeName] = useState('');
  const [nodeRegion, setNodeRegion] = useState<MediaNodeInfo['region']>('ir-thr');
  const [nodeRole, setNodeRole] = useState<MediaNodeInfo['role']>('hybrid');
  const [nodeMaxStreams, setNodeMaxStreams] = useState(250);

  const [slug, setSlug] = useState('');
  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [website, setWebsite] = useState('');
  const [defaultServerUrl, setDefaultServerUrl] = useState('');
  const [category, setCategory] = useState<'iranian' | 'international' | 'infrastructure'>('iranian');
  const [platformSearch, setPlatformSearch] = useState('');

  const [retentionDraft, setRetentionDraft] = useState(30);

  const [newPackNameFa, setNewPackNameFa] = useState('');
  const [newPackHours, setNewPackHours] = useState(25);
  const [newPackPrice, setNewPackPrice] = useState(7500000);

  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoPercent, setNewPromoPercent] = useState(15);
  const [newPromoMaxUses, setNewPromoMaxUses] = useState(50);

  const [whiteLabelDraft, setWhiteLabelDraft] = useState<WhiteLabelConfig>({
    enabled: false,
    brandNameFa: 'کاسیت استریم',
    brandNameEn: 'Kasit Stream',
    customDomain: '',
    supportEmail: 'support@kasit.ir',
    primaryColor: '#22C6A3',
    hidePoweredBy: false,
  });

  const load = useCallback(async () => {
    try {
      const [d, pRes] = await Promise.all([
        apiFetch<AdminOverviewData>('/api/v1/admin/overview'),
        apiFetch<{ platforms: PlatformSpec[] }>('/api/v1/platforms'),
      ]);
      setOverview(d);
      setPlatforms(pRes.platforms || []);
      setRetentionDraft(d.systemSettings.defaultRetentionDays || 30);
      if (d.systemSettings.rateConfig) {
        setRateDraft(d.systemSettings.rateConfig);
      }
      if (d.systemSettings.securityPolicy) {
        setSecurityDraft(d.systemSettings.securityPolicy);
      }
      if (d.systemSettings.whiteLabel) {
        setWhiteLabelDraft(d.systemSettings.whiteLabel);
      }
      const drafts: typeof planDrafts = {};
      for (const p of d.plans) {
        drafts[p.id] = {
          nameFa: p.nameFa,
          priceMonthlyRial: p.priceMonthlyRial,
          trialDays: p.trialDays,
          maxDestinations: p.maxDestinations,
          maxMonthlyHours: p.maxMonthlyHours,
          maxTrafficGb: p.maxTrafficGb,
          storageGb: p.storageGb,
        };
      }
      setPlanDrafts(drafts);
      if (!walletUserId && d.users.length > 0) {
        setWalletUserId(d.users[0].id);
      }
    } catch {
      // Handled gracefully
    }
  }, [apiFetch, walletUserId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      load();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, load]);

  if (user?.role !== UserRole.SuperAdmin && user?.role !== UserRole.Admin) {
    return (
      <div className="p-8 rounded-2xl border border-[#EF4444]/40 bg-white dark:bg-[#141F32] text-center text-sm text-[#EF4444]">
        {lang === 'fa' ? '۴۰۳ — دسترسی فقط برای مدیران سیستم مجاز است.' : '403 — Admin access required.'}
      </div>
    );
  }

  const updateUserRole = async (userId: string, role: UserRole) => {
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      notify(lang === 'fa' ? 'نقش کاربر تغییر یافت.' : 'User role updated.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updateUserStatus = async (userId: string, patch: { isSuspended?: boolean; planId?: string }) => {
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      notify(lang === 'fa' ? 'وضعیت/پلن کاربر به‌روزرسانی شد.' : 'User status/plan updated.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const runTrialAction = async (
    userId: string,
    action: 'activate' | 'extend' | 'expire' | 'revoke' | 'reset',
    extendHours = 24
  ) => {
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/trial`, {
        method: 'POST',
        body: JSON.stringify({ action, extendHours }),
      });
      const msg =
        action === 'activate'
          ? lang === 'fa'
            ? `اعتبار رایگان ${extendHours} ساعته فعال شد.`
            : `${extendHours}h free trial activated.`
          : action === 'extend'
          ? lang === 'fa'
            ? `${extendHours} ساعت استفاده رایگان تمدید شد.`
            : `Extended free trial by ${extendHours}h.`
          : action === 'reset'
          ? lang === 'fa'
            ? 'دوره رایگان کاربر مجدداً بازنشانی و فعال شد.'
            : 'Free trial reset to fresh window.'
          : action === 'revoke'
          ? lang === 'fa'
            ? 'اعتبار رایگان کاربر لغو و مسدود شد.'
            : 'Free trial revoked.'
          : lang === 'fa'
          ? 'دوره رایگان کاربر منقضی شد.'
          : 'Trial expired.';
      notify(msg, action === 'revoke' || action === 'expire' ? 'warning' : 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const adjustTrial = async (userId: string, extendHours: number) => {
    await runTrialAction(userId, extendHours > 0 ? 'extend' : 'expire', extendHours);
  };

  const runTrialBulkAction = async (bulkAction: 'approve_pending' | 'sync_expired') => {
    try {
      const res = await apiFetch<{ affected: number }>('/api/v1/admin/trials/bulk-action', {
        method: 'POST',
        body: JSON.stringify({ action: bulkAction, hours: rateDraft.freeTrialHours || 24 }),
      });
      notify(
        lang === 'fa'
          ? `${res.affected} حساب در عملیات دسته‌جمعی به‌روزرسانی شد.`
          : `Updated ${res.affected} user accounts.`,
        'success'
      );
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const exportTrialsCsv = () => {
    const rows = overview?.users || [];
    const header = ['username', 'email', 'signupIp', 'trialStatus', 'trialActivatedAt', 'trialEndsAt', 'streamsCount', 'trialMinutes', 'planId'];
    const csvLines = [
      header.join(','),
      ...rows.map((u) =>
        [
          u.username,
          u.email,
          u.signupIp || '',
          u.effectiveTrialStatus || u.trialStatus || '',
          u.trialActivatedAt || '',
          u.trialEndsAt || '',
          String(u.streamsCount),
          String(u.trialStreamedMinutes ?? 0),
          u.planId,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kasit-trial-activations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const revokeUserSessions = async (userId: string) => {
    try {
      const res = await apiFetch<{ revoked: number }>(`/api/v1/admin/users/${userId}/revoke-sessions`, {
        method: 'POST',
      });
      notify(
        lang === 'fa' ? `${res.revoked} نشست فعال کاربر باطل شد.` : `Revoked ${res.revoked} sessions.`,
        'info'
      );
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const forceStopStream = async (streamId: string) => {
    try {
      await apiFetch(`/api/v1/admin/streams/${streamId}/force-stop`, { method: 'POST' });
      notify(lang === 'fa' ? 'استریم با دستور مدیریت متوقف شد.' : 'Stream force-stopped.', 'warning');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const clearLockout = async (key: string) => {
    try {
      await apiFetch('/api/v1/admin/security/clear-lockouts', {
        method: 'POST',
        body: JSON.stringify({ key }),
      });
      notify(lang === 'fa' ? 'محدودیت ورود برطرف شد.' : 'Lockout cleared.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const adjustUserWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletUserId) return;
    try {
      await apiFetch(`/api/v1/admin/users/${walletUserId}/wallet-credit`, {
        method: 'POST',
        body: JSON.stringify({
          amountRial: Math.round(Number(walletAmount)),
          description: walletNote.trim() || undefined,
        }),
      });
      setWalletNote('');
      notify(lang === 'fa' ? 'تعدیل کیف پول ثبت شد.' : 'Wallet adjusted.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const saveRateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ rateConfig: rateDraft }),
      });
      notify(lang === 'fa' ? 'نرخ‌گذاری و قوانین دوره رایگان ذخیره شد.' : 'Rates and trial policy saved.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const saveSecurityPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ securityPolicy: securityDraft }),
      });
      notify(lang === 'fa' ? 'سیاست‌های امنیتی سطح بالا اعمال شد.' : 'High-security policy updated.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const savePlanQuota = async (planId: string) => {
    const draft = planDrafts[planId];
    if (!draft) return;
    try {
      await apiFetch(`/api/v1/admin/plans/${planId}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      notify(lang === 'fa' ? 'تعرفه و سهمیه پلن ذخیره شد.' : 'Plan rates saved.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const createPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/plans', {
        method: 'POST',
        body: JSON.stringify({
          nameFa: newPlanNameFa,
          nameEn: newPlanNameEn || newPlanNameFa,
          priceMonthlyRial: newPlanPrice,
          maxDestinations: newPlanDest,
          maxMonthlyHours: newPlanHours,
          trialDays: newPlanTrial,
        }),
      });
      setNewPlanNameFa('');
      setNewPlanNameEn('');
      notify(lang === 'fa' ? 'پلن جدید ایجاد شد.' : 'Custom plan created.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const deletePlan = async (planId: string) => {
    try {
      await apiFetch(`/api/v1/admin/plans/${planId}`, { method: 'DELETE' });
      notify(lang === 'fa' ? 'پلن حذف شد.' : 'Plan removed.', 'info');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const addNode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/nodes', {
        method: 'POST',
        body: JSON.stringify({
          name: nodeName,
          region: nodeRegion,
          role: nodeRole,
          maxStreams: nodeMaxStreams,
        }),
      });
      setNodeName('');
      notify(lang === 'fa' ? 'گره رسانه اضافه شد.' : 'Media node added.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updateNodeStatus = async (nodeId: string, status: MediaNodeInfo['status']) => {
    try {
      await apiFetch(`/api/v1/admin/nodes/${nodeId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(lang === 'fa' ? 'وضعیت گره تغییر یافت.' : 'Node status updated.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const addPlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/platforms', {
        method: 'POST',
        body: JSON.stringify({ slug, nameFa, nameEn, website, defaultServerUrl, category }),
      });
      setSlug('');
      setNameFa('');
      setNameEn('');
      setWebsite('');
      setDefaultServerUrl('');
      notify(lang === 'fa' ? 'پلتفرم به کاتالوگ اضافه شد.' : 'Platform added.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updatePlatformStatus = async (
    targetSlug: string,
    verificationStatus: PlatformSpec['verificationStatus']
  ) => {
    try {
      await apiFetch(`/api/v1/admin/platforms/${targetSlug}`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus }),
      });
      notify(lang === 'fa' ? 'وضعیت پلتفرم ذخیره شد.' : 'Platform updated.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const removePlatform = async (targetSlug: string) => {
    try {
      await apiFetch(`/api/v1/admin/platforms/${targetSlug}`, { method: 'DELETE' });
      notify(lang === 'fa' ? 'پلتفرم حذف شد.' : 'Platform deleted.', 'info');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const toggleSetting = async (patch: Partial<SystemSettings>) => {
    try {
      await apiFetch('/api/v1/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (patch.whiteLabel) {
        await refreshBranding();
      }
      notify(lang === 'fa' ? 'تنظیمات ذخیره شد.' : 'Settings saved.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const createHourlyPack = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/hourly-packages', {
        method: 'POST',
        body: JSON.stringify({ nameFa: newPackNameFa, hours: newPackHours, priceRial: newPackPrice }),
      });
      setNewPackNameFa('');
      notify(lang === 'fa' ? 'بسته ساعتی جدید ثبت شد.' : 'Hourly package created.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const toggleHourlyPack = async (pack: HourlyPackageOffer) => {
    try {
      await apiFetch(`/api/v1/admin/hourly-packages/${pack.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !pack.isActive }),
      });
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const deleteHourlyPack = async (id: string) => {
    try {
      await apiFetch(`/api/v1/admin/hourly-packages/${id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/promo-codes', {
        method: 'POST',
        body: JSON.stringify({ code: newPromoCode, discountPercent: newPromoPercent, maxUses: newPromoMaxUses }),
      });
      setNewPromoCode('');
      notify(lang === 'fa' ? 'کد تخفیف ایجاد شد.' : 'Promo code created.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const togglePromo = async (promo: PromoCodeItem) => {
    try {
      await apiFetch(`/api/v1/admin/promo-codes/${promo.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !promo.isActive }),
      });
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const deletePromo = async (id: string) => {
    try {
      await apiFetch(`/api/v1/admin/promo-codes/${id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const exportBackup = async () => {
    const data = await apiFetch('/api/v1/admin/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kasit-stream-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  const filteredUsers = (overview?.users || []).filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q)
    );
  });

  const filteredPlatforms = platforms.filter((p) => {
    const q = platformSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.slug.toLowerCase().includes(q) ||
      p.nameFa.toLowerCase().includes(q) ||
      p.nameEn.toLowerCase().includes(q)
    );
  });

  const usdRate = overview?.systemSettings.rateConfig?.usdToRialRate || 700000;

  const trialEligibleRows = (overview?.users || []).filter(
    (u) => (u.effectiveTrialStatus || u.trialStatus) !== 'exempt'
  );
  const filteredTrialRows = trialEligibleRows.filter((u) => {
    const status = u.effectiveTrialStatus || u.trialStatus || 'expired';
    const msLeft = u.trialEndsAt ? new Date(u.trialEndsAt).getTime() - Date.now() : 0;
    const matchFilter =
      trialFilter === 'all'
        ? true
        : trialFilter === 'expiring_soon'
        ? status === 'active' && msLeft > 0 && msLeft < 6 * 3600000
        : trialFilter === 'revoked'
        ? status === 'revoked' || status === 'blocked_duplicate_ip'
        : status === trialFilter;
    if (!matchFilter) return false;
    const q = trialSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      (u.signupIp || '').toLowerCase().includes(q)
    );
  });

  const tabs: Array<{ id: AdminTab; labelFa: string; labelEn: string }> = [
    { id: 'monitor', labelFa: 'پایش زنده کل سیستم', labelEn: 'Live System Monitor' },
    { id: 'trials', labelFa: 'اعتبار ۱ روزه و نظارت فعال‌سازی', labelEn: '1-Day Trial & Activation' },
    { id: 'users', labelFa: 'کاربران، نقش‌ها و کیف پول', labelEn: 'Users, Roles & Wallet' },
    { id: 'rates', labelFa: 'مدیریت نرخ‌ها و تعرفه پلن‌ها', labelEn: 'Rate Card & Pricing' },
    { id: 'security', labelFa: 'امنیت بالا و نشست‌ها', labelEn: 'High Security Center' },
    { id: 'nodes_platforms', labelFa: 'نودها، پلتفرم‌ها و تماس‌ها', labelEn: 'Nodes, Platforms & Inbox' },
    { id: 'settings_audit', labelFa: 'هوش مصنوعی و لاگ ممیزی', labelEn: 'AI & Audit Log' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#38BDF8]" />
            <span>
              {lang === 'fa' ? 'مرکز فرماندهی و پایش مدیریت اصلی' : 'Primary Super Admin Command Center'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'رصد کامل استریم‌ها، نرخ‌گذاری تعرفه‌ها، دوره ۱ روزه رایگان کاربران و کنترل امنیتی (با حفظ محرمانگی کلید استریم کاربران).'
              : 'Full telemetry, pricing rate management, 1-day trial enforcement, and security defense (user private stream keys stay encrypted).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5 text-xs">
            {(['toman', 'rial', 'usd'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={`px-2 py-1 rounded-md ${
                  currency === c
                    ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {c === 'toman' ? 'تومان' : c === 'rial' ? 'ریال' : 'USD'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap ${
              autoRefresh
                ? 'border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3]'
                : 'border-slate-300 dark:border-[#23334E] text-slate-500'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{autoRefresh ? (lang === 'fa' ? 'پایش خودکار فعال' : 'Live Poll ON') : lang === 'fa' ? 'پایش دستی' : 'Manual'}</span>
          </button>

          <button
            type="button"
            onClick={exportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3] whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'fa' ? 'بکاپ رمززدایی‌نشده' : 'Redacted Backup'}</span>
          </button>
        </div>
      </div>

      {overview && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-[11px] text-slate-500">CPU / RAM Host</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                {overview.hostMetrics.cpuPercent}% · {overview.hostMetrics.ramPercent}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'استریم زنده / کل' : 'Live / Total'}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#22C55E]">
                {overview.streamsSummary.live} / {overview.streamsSummary.total}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'کل کاربران / نشست‌ها' : 'Users / Sessions'}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                {overview.users.length} / {overview.securityStats.activeSessionsTotal}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'مقصدها / نودها' : 'Dest / Nodes'}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
                {overview.financialTotals.totalDestinationsCount} / {overview.mediaNodes.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'درآمد کل فاکتورها' : 'Total Revenue'}</div>
              <div className="mt-1 text-base font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
                {formatMoney(overview.financialTotals.totalRevenueRial, currency, lang, usdRate)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'قفل / WS / کلید API' : 'Lockouts / API Keys'}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#F59E0B]">
                {overview.securityStats.activeLockouts.length} · {overview.securityStats.wsConnectedCount} WS · {overview.securityStats.scopedApiKeysCount ?? 0} Key
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#23334E] pb-3">
            {tabs.map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setActiveTab(tabItem.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === tabItem.id
                    ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                    : 'border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang === 'fa' ? tabItem.labelFa : tabItem.labelEn}
              </button>
            ))}
          </div>

          {activeTab === 'monitor' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#22C55E]" />
                    <span>{lang === 'fa' ? 'رصد لحظه‌ای تمام استریم‌های کاربران' : 'Global Live & Scheduled Streams Monitor'}</span>
                  </h2>
                  <span className="text-xs font-mono text-slate-500">
                    {overview.allStreams.length} {lang === 'fa' ? 'استریم ثبت‌شده' : 'streams'}
                  </span>
                </div>

                {overview.allStreams.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    {lang === 'fa' ? 'هنوز استریمی توسط کاربران ثبت نشده است.' : 'No streams recorded yet.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                        <tr>
                          <th className="text-start py-2">{lang === 'fa' ? 'عنوان استریم' : 'Stream Title'}</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'مالک' : 'Owner'}</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'وضعیت' : 'Status'}</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'مشخصات' : 'Profile'}</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'مقصدها / مدت' : 'Dest / Duration'}</th>
                          <th className="text-end py-2">{lang === 'fa' ? 'کنترل' : 'Control'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                        {overview.allStreams.map((st) => (
                          <tr key={st.id}>
                            <td className="py-2.5 font-semibold">
                              {st.title}
                              <div className="text-[11px] font-mono text-slate-500">
                                {st.ingestType} · {st.maskedIngestKey}
                              </div>
                            </td>
                            <td className="py-2.5">
                              <div>{st.ownerName}</div>
                              <div className="text-[11px] font-mono text-slate-500">{st.ownerEmail}</div>
                            </td>
                            <td className="py-2.5 font-mono">
                              <span className={st.status === 'live' ? 'text-[#22C55E] font-bold' : 'text-slate-500'}>
                                {st.status.toUpperCase()}
                              </span>
                            </td>
                            <td className="py-2.5 font-mono tabular-nums">
                              {st.resolution} · {st.fps}fps · {st.videoBitrateKbps}k
                            </td>
                            <td className="py-2.5 font-mono tabular-nums">
                              {st.activeDestinationsCount}/{st.destinationsCount} · {formatDuration(st.totalDurationSeconds)}
                            </td>
                            <td className="py-2.5 text-end">
                              {st.status === 'live' ? (
                                <button
                                  type="button"
                                  onClick={() => forceStopStream(st.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EF4444]/15 text-[#EF4444] text-[11px] font-semibold"
                                >
                                  <Square className="w-3 h-3" />
                                  <span>{lang === 'fa' ? 'توقف اضطراری' : 'Force Stop'}</span>
                                </button>
                              ) : (
                                <span className="text-slate-400 font-mono">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'تراکنش‌ها و فاکتورهای مالی اخیر' : 'Global Invoices & Financial Activity'}</h2>
                  <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                    {overview.recentInvoices.length === 0 && overview.recentTransactions.length === 0 ? (
                      <p className="text-slate-500 py-4">{lang === 'fa' ? 'تراکنشی ثبت نشده است.' : 'No financial transactions yet.'}</p>
                    ) : (
                      overview.recentInvoices.map((inv) => (
                        <div key={inv.id} className="p-2.5 rounded-xl border border-slate-100 dark:border-[#23334E] flex justify-between gap-2">
                          <div>
                            <div className="font-mono font-bold">{inv.invoiceNumber} · {inv.planName}</div>
                            <div className="text-slate-500">{formatDateTime(inv.issuedAt, lang)}</div>
                          </div>
                          <span className="font-mono font-bold tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
                            {formatMoney(inv.totalRial, currency, lang, usdRate)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'خلاصه تیکت‌های پشتیبانی فعال' : 'Global Support Tickets Watch'}</h2>
                  <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                    {overview.allTickets.length === 0 ? (
                      <p className="text-slate-500 py-4">{lang === 'fa' ? 'تیکتی ثبت نشده است.' : 'No support tickets.'}</p>
                    ) : (
                      overview.allTickets.map((tk) => (
                        <div key={tk.id} className="p-2.5 rounded-xl border border-slate-100 dark:border-[#23334E] flex justify-between gap-2">
                          <div>
                            <div className="font-semibold">{tk.subject}</div>
                            <div className="text-slate-500 font-mono">
                              {tk.category} · {tk.priority} · {formatDateTime(tk.updatedAt, lang)}
                            </div>
                          </div>
                          <span className="font-mono text-[#38BDF8]">{tk.status}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'کانال‌های لوپ ۲۴/۷ کاربران' : 'Global 24/7 Playlist Loop Channels'}</h2>
                  <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                    {(overview.allPlaylists || []).length === 0 ? (
                      <p className="text-slate-500 py-4">{lang === 'fa' ? 'کانال لوپ فعالی ثبت نشده است.' : 'No 24/7 loop channels yet.'}</p>
                    ) : (
                      (overview.allPlaylists || []).map((pl) => (
                        <div key={pl.id} className="p-2.5 rounded-xl border border-slate-100 dark:border-[#23334E] flex justify-between gap-2">
                          <div>
                            <div className="font-semibold">{pl.title}</div>
                            <div className="text-slate-500 font-mono">
                              {pl.ownerName} · {pl.mediaFileIds.length} files · {formatDuration(pl.totalPlayedSeconds)}
                            </div>
                          </div>
                          <span className={`font-mono font-bold ${pl.status === 'broadcasting' ? 'text-[#22C55E]' : 'text-slate-500'}`}>
                            {pl.status.toUpperCase()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'گزارش‌های اخیر پس از پخش (سلامت و پایداری)' : 'Recent Post-Stream Health Reports'}</h2>
                  <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                    {(overview.recentReports || []).length === 0 ? (
                      <p className="text-slate-500 py-4">{lang === 'fa' ? 'گزارشی ثبت نشده است.' : 'No post-stream reports yet.'}</p>
                    ) : (
                      (overview.recentReports || []).map((rp) => (
                        <div key={rp.id} className="p-2.5 rounded-xl border border-slate-100 dark:border-[#23334E] flex justify-between gap-2">
                          <div>
                            <div className="font-semibold">{rp.streamTitle}</div>
                            <div className="text-slate-500 font-mono tabular-nums">
                              {formatDuration(rp.durationSeconds)} · {rp.avgBitrateKbps} Kbps · {rp.stabilityPercent}% stability
                            </div>
                          </div>
                          <span className="font-mono text-[#22C6A3] tabular-nums">{rp.destinationsCount} dest</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'trials' && (
            <div className="space-y-6">
              {/* 6-KPI Trial Activation Telemetry Strip */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
                <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'اعتبار فعال کنونی' : 'Active 1-Day Trials'}
                  </div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#16A34A] dark:text-[#22C55E]">
                    {overview.trialSummary?.activeNow ?? 0}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                    {overview.trialSummary?.expiringSoonCount ?? 0} {lang === 'fa' ? 'نزدیک انقضا' : 'expiring <6h'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'در انتظار تایید / ایمیل' : 'Pending Approval / OTP'}
                  </div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#D97706] dark:text-[#F59E0B]">
                    {(overview.trialSummary?.pendingApprovalCount ?? 0) + (overview.trialSummary?.pendingVerificationCount ?? 0)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                    {overview.trialSummary?.pendingApprovalCount ?? 0} admin · {overview.trialSummary?.pendingVerificationCount ?? 0} OTP
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'آماده شروع (اولین پخش)' : 'Ready to Claim'}
                  </div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
                    {overview.trialSummary?.readyToClaimCount ?? 0}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                    {overview.trialSummary?.totalTrialMinutesStreamed ?? 0} {lang === 'fa' ? 'دقیقه پخش' : 'min streamed'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'منقضی‌شده بدون خرید' : 'Expired Trials'}
                  </div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {overview.trialSummary?.expiredCount ?? 0}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                    {lang === 'fa' ? `از ${overview.trialSummary?.totalEligible ?? 0} کاربر` : `of ${overview.trialSummary?.totalEligible ?? 0} eligible`}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'تبدیل به خریدار واقعی' : 'Converted to Paid'}
                  </div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
                    {overview.trialSummary?.convertedCount ?? 0}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#0D9488] dark:text-[#22C6A3] font-mono tabular-nums">
                    {overview.trialSummary?.conversionRatePercent ?? 0}% {lang === 'fa' ? 'نرخ تبدیل' : 'conversion'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'لغو یا مسدودی تعدد IP' : 'Revoked / Duplicate IP'}
                  </div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#EF4444]">
                    {overview.trialSummary?.revokedOrBlockedCount ?? 0}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                    {overview.trialSummary?.duplicateIpClusters ?? 0} {lang === 'fa' ? 'خوشه IP مشترک' : 'shared IP clusters'}
                  </div>
                </div>
              </div>

              {/* Policy Control Bar */}
              <form
                onSubmit={saveRateConfig}
                className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold">
                      {lang === 'fa' ? 'پیکربندی قوانین اعطا و فعال‌سازی اعتبار ۱ روزه رایگان' : '1-Day Free Credit Policy & Anti-Abuse Rules'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === 'fa'
                        ? `حالت فعلی سیستم: ${getTrialModeLabel(rateDraft.trialActivationMode, lang)}`
                        : `Current Mode: ${getTrialModeLabel(rateDraft.trialActivationMode, lang)}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => runTrialBulkAction('approve_pending')}
                      className="px-3 py-1.5 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold whitespace-nowrap"
                    >
                      {lang === 'fa' ? 'تأیید و فعال‌سازی کل صف انتظار' : 'Approve All Pending'}
                    </button>
                    <button
                      type="button"
                      onClick={() => runTrialBulkAction('sync_expired')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] font-semibold whitespace-nowrap"
                    >
                      {lang === 'fa' ? 'همگام‌سازی منقضی‌ها' : 'Sync Expired'}
                    </button>
                    <button
                      type="button"
                      onClick={exportTrialsCsv}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] font-semibold whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'گزارش CSV' : 'CSV Report'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] cursor-pointer">
                    <span className="font-medium">
                      {lang === 'fa' ? 'طرح ۱ روزه رایگان فعال' : 'Enable 1-Day Trial'}
                    </span>
                    <input
                      type="checkbox"
                      checked={rateDraft.freeTrialEnabled ?? true}
                      onChange={(e) => setRateDraft((r) => ({ ...r, freeTrialEnabled: e.target.checked }))}
                      className="accent-[#22C6A3]"
                    />
                  </label>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'روش فعال‌سازی برای کاربران جدید' : 'Activation Mode'}
                    </label>
                    <select
                      value={rateDraft.trialActivationMode ?? 'auto_on_register'}
                      onChange={(e) =>
                        setRateDraft((r) => ({
                          ...r,
                          trialActivationMode: e.target.value as TrialActivationMode,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                    >
                      <option value="auto_on_register">
                        {lang === 'fa' ? 'خودکار در لحظه ثبت‌نام' : 'Auto on Signup'}
                      </option>
                      <option value="after_verification">
                        {lang === 'fa' ? 'پس از تأیید ایمیل / موبایل' : 'After OTP Verification'}
                      </option>
                      <option value="on_first_stream">
                        {lang === 'fa' ? 'دکمه شروع یا اولین پخش زنده' : 'On Claim or First Broadcast'}
                      </option>
                      <option value="manual_admin_approval">
                        {lang === 'fa' ? 'نیازمند تأیید دستی مدیر' : 'Manual Admin Approval'}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'مدت اعتبار (ساعت)' : 'Trial Duration (hours)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={rateDraft.freeTrialHours}
                      onChange={(e) => setRateDraft((r) => ({ ...r, freeTrialHours: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'حداکثر اعتبار هر IP (۰ = آزاد)' : 'Max Trials per IP (0 = unlim)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={rateDraft.maxTrialsPerIp ?? 3}
                      onChange={(e) => setRateDraft((r) => ({ ...r, maxTrialsPerIp: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>

                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="block text-[11px] text-slate-500 mb-1">
                        {lang === 'fa' ? 'سقف مقصد تست' : 'Max Dest'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={rateDraft.trialMaxDestinations ?? 2}
                        onChange={(e) =>
                          setRateDraft((r) => ({ ...r, trialMaxDestinations: Number(e.target.value) }))
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold whitespace-nowrap"
                    >
                      {lang === 'fa' ? 'ذخیره سیاست' : 'Save Policy'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Live Activation Status Monitoring Table */}
              <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-bold">
                    {lang === 'fa'
                      ? 'نظارت لحظه‌ای بر وضعیت فعال‌سازی و مصرف اعتبار ۱ روزه کاربران جدید'
                      : 'User 1-Day Trial Activation & Consumption Monitor'}
                  </h2>
                  <input
                    type="search"
                    value={trialSearch}
                    onChange={(e) => setTrialSearch(e.target.value)}
                    placeholder={lang === 'fa' ? 'جست‌وجوی نام، ایمیل، نام کاربری یا IP...' : 'Search user or IP...'}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs w-64"
                  />
                </div>

                {/* Status Filter Segmented Controls */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {(
                    [
                      ['all', lang === 'fa' ? 'همه کاربران' : 'All', trialEligibleRows.length],
                      ['active', lang === 'fa' ? 'فعال' : 'Active', overview.trialSummary?.activeNow ?? 0],
                      ['expiring_soon', lang === 'fa' ? 'نزدیک انقضا (<6h)' : 'Expiring <6h', overview.trialSummary?.expiringSoonCount ?? 0],
                      ['pending_approval', lang === 'fa' ? 'صف تایید مدیر' : 'Needs Approval', overview.trialSummary?.pendingApprovalCount ?? 0],
                      ['pending_verification', lang === 'fa' ? 'منتظر تایید حساب' : 'Unverified', overview.trialSummary?.pendingVerificationCount ?? 0],
                      ['ready_to_claim', lang === 'fa' ? 'آماده فعال‌سازی' : 'Ready', overview.trialSummary?.readyToClaimCount ?? 0],
                      ['expired', lang === 'fa' ? 'منقضی' : 'Expired', overview.trialSummary?.expiredCount ?? 0],
                      ['converted', lang === 'fa' ? 'تبدیل به خریدار' : 'Converted', overview.trialSummary?.convertedCount ?? 0],
                      ['revoked', lang === 'fa' ? 'لغو / مسدود IP' : 'Blocked/Revoked', overview.trialSummary?.revokedOrBlockedCount ?? 0],
                    ] as const
                  ).map(([key, label, count]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTrialFilter(key)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                        trialFilter === key
                          ? 'border-[#22C6A3] bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                          : 'border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {label} ({count})
                    </button>
                  ))}
                </div>

                {filteredTrialRows.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    {lang === 'fa'
                      ? 'هیچ کاربری در این وضعیت ثبت نشده است.'
                      : 'No user accounts match this trial filter.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                        <tr>
                          <th className="text-start py-2.5">{lang === 'fa' ? 'کاربر و زمان ثبت‌نام' : 'User & Signup'}</th>
                          <th className="text-start py-2.5">{lang === 'fa' ? 'تأیید حساب و IP' : 'Verification & IP'}</th>
                          <th className="text-start py-2.5">{lang === 'fa' ? 'وضعیت فعال‌سازی' : 'Activation Status'}</th>
                          <th className="text-start py-2.5">{lang === 'fa' ? 'زمان باقی‌مانده' : 'Remaining Window'}</th>
                          <th className="text-start py-2.5">{lang === 'fa' ? 'مصرف در دوره رایگان' : 'Trial Usage'}</th>
                          <th className="text-end py-2.5">{lang === 'fa' ? 'اقدامات مدیر' : 'Admin Controls'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                        {filteredTrialRows.map((u) => {
                          const effStatus = u.effectiveTrialStatus || u.trialStatus || 'expired';
                          const trialInfo = formatRemainingTrial(u.trialEndsAt, lang, effStatus);
                          const msLeft = u.trialEndsAt ? Math.max(0, new Date(u.trialEndsAt).getTime() - Date.now()) : 0;
                          const totalMs =
                            u.trialEndsAt && (u.trialActivatedAt || u.trialStartedAt)
                              ? Math.max(
                                  3600000,
                                  new Date(u.trialEndsAt).getTime() -
                                    new Date((u.trialActivatedAt || u.trialStartedAt)!).getTime()
                                )
                              : 24 * 3600000;
                          const pctLeft =
                            effStatus === 'active'
                              ? Math.max(0, Math.min(100, Math.round((msLeft / totalMs) * 100)))
                              : effStatus === 'ready_to_claim'
                              ? 100
                              : 0;
                          const statusColor =
                            effStatus === 'active'
                              ? 'text-[#16A34A] dark:text-[#22C55E]'
                              : effStatus === 'converted'
                              ? 'text-[#0D9488] dark:text-[#22C6A3]'
                              : effStatus === 'pending_approval' || effStatus === 'pending_verification'
                              ? 'text-[#D97706] dark:text-[#F59E0B]'
                              : effStatus === 'revoked' || effStatus === 'blocked_duplicate_ip' || effStatus === 'expired'
                              ? 'text-[#DC2626] dark:text-[#EF4444]'
                              : 'text-[#38BDF8]';

                          return (
                            <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-[#0B1220]/40">
                              <td className="py-3">
                                <div className="font-semibold">{u.fullName}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  @{u.username} · {u.email}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {formatDateTime(u.createdAt, lang)}
                                </div>
                              </td>

                              <td className="py-3 space-y-0.5">
                                <div className="font-mono text-[11px] tabular-nums" dir="ltr">
                                  {u.signupIp || '0.0.0.0'}
                                  {(u.sameIpAccountsCount || 1) > 1 && (
                                    <span className="ms-1.5 text-[#D97706] dark:text-[#F59E0B] font-bold">
                                      ({u.sameIpAccountsCount} accs)
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {lang === 'fa' ? 'ایمیل:' : 'Email:'}{' '}
                                  <span className={u.emailVerified ? 'text-[#22C55E] font-semibold' : 'text-slate-400'}>
                                    {u.emailVerified ? (lang === 'fa' ? 'تأییدشده' : 'Yes') : lang === 'fa' ? 'تأییدنشده' : 'No'}
                                  </span>
                                  {' · '}
                                  {lang === 'fa' ? 'موبایل:' : 'Phone:'}{' '}
                                  <span className={u.phoneVerified ? 'text-[#22C55E] font-semibold' : 'text-slate-400'}>
                                    {u.phoneVerified ? (lang === 'fa' ? 'تأییدشده' : 'Yes') : lang === 'fa' ? 'خیر' : 'No'}
                                  </span>
                                </div>
                              </td>

                              <td className="py-3">
                                <div className={`font-semibold ${statusColor}`}>
                                  {getTrialStatusLabel(effStatus, lang)}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {u.trialActivatedAt
                                    ? `${lang === 'fa' ? 'فعال‌سازی:' : 'Activated:'} ${formatDateTime(u.trialActivatedAt, lang)}`
                                    : lang === 'fa'
                                    ? 'هنوز شروع نشده'
                                    : 'Not started yet'}
                                </div>
                              </td>

                              <td className="py-3 min-w-[160px] space-y-1">
                                <div className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200">
                                  {effStatus === 'active' && msLeft > 0
                                    ? formatDuration(Math.floor(msLeft / 1000))
                                    : trialInfo.label}
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#0B1220] overflow-hidden">
                                  <div
                                    className={`h-full ${
                                      effStatus === 'active'
                                        ? 'bg-[#22C6A3]'
                                        : effStatus === 'converted'
                                        ? 'bg-[#38BDF8]'
                                        : 'bg-slate-400'
                                    }`}
                                    style={{ width: `${effStatus === 'converted' ? 100 : pctLeft}%` }}
                                  />
                                </div>
                              </td>

                              <td className="py-3 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                                <div>
                                  {u.trialStreamedMinutes ?? 0} {lang === 'fa' ? 'دقیقه' : 'min'} · {u.streamsCount}{' '}
                                  {lang === 'fa' ? 'استریم' : 'streams'}
                                </div>
                                <div className="text-slate-500">
                                  {u.destinationsCount} {lang === 'fa' ? 'مقصد' : 'dest'}
                                </div>
                              </td>

                              <td className="py-3 text-end">
                                <div className="inline-flex flex-wrap justify-end gap-1">
                                  {(effStatus === 'pending_approval' ||
                                    effStatus === 'pending_verification' ||
                                    effStatus === 'ready_to_claim' ||
                                    effStatus === 'blocked_duplicate_ip') && (
                                    <button
                                      type="button"
                                      onClick={() => runTrialAction(u.id, 'activate', rateDraft.freeTrialHours || 24)}
                                      className="px-2 py-1 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-[11px] font-semibold"
                                    >
                                      {lang === 'fa' ? 'تایید و فعال‌سازی ۲۴h' : 'Activate 24h'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => runTrialAction(u.id, 'extend', 24)}
                                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] text-[11px] hover:border-[#22C6A3]"
                                  >
                                    +۲۴h
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => runTrialAction(u.id, 'reset', rateDraft.freeTrialHours || 24)}
                                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] text-[11px] hover:border-[#38BDF8]"
                                  >
                                    {lang === 'fa' ? 'ریست' : 'Reset'}
                                  </button>
                                  {effStatus !== 'revoked' && (
                                    <button
                                      type="button"
                                      onClick={() => runTrialAction(u.id, 'revoke', 0)}
                                      className="px-2 py-1 rounded-lg bg-[#EF4444]/15 text-[#EF4444] text-[11px] font-semibold"
                                    >
                                      {lang === 'fa' ? 'لغو اعتبار' : 'Revoke'}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Activation Events Audit Feed */}
              <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold">
                    {lang === 'fa'
                      ? 'تاریخچه رویدادهای فعال‌سازی، تمدید، انقضا و تبدیل اعتبار ۱ روزه'
                      : '1-Day Trial Activation Event Timeline'}
                  </h2>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {(overview.trialEvents || []).length} events
                  </span>
                </div>
                {(overview.trialEvents || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    {lang === 'fa' ? 'هنوز رویداد فعال‌سازی ثبت نشده است.' : 'No trial activation events logged yet.'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {(overview.trialEvents || []).map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-lg border border-slate-100 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold">
                            <span>{ev.fullName}</span>
                            <span className="text-slate-500 font-mono ms-1.5">(@{ev.username})</span>
                            <span className="ms-2 font-mono text-[#0D9488] dark:text-[#22C6A3]">{ev.action}</span>
                            {ev.hoursGranted > 0 && (
                              <span className="ms-2 font-mono text-[#38BDF8] tabular-nums">+{ev.hoursGranted}h</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {ev.note || '—'} · {lang === 'fa' ? 'اقدام‌کننده:' : 'Actor:'} {ev.actorName} · IP: {ev.ipAddress}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {formatDateTime(ev.createdAt, lang)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#22C6A3]" />
                    <span>{lang === 'fa' ? 'مدیریت کامل کاربران، دوره رایگان ۱ روزه و نشست‌ها' : 'Complete User Governance, 1-Day Trial & Sessions'}</span>
                  </h2>
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder={lang === 'fa' ? 'جست‌وجوی نام، نام کاربری یا ایمیل...' : 'Search user or email...'}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                      <tr>
                        <th className="text-start py-2">{lang === 'fa' ? 'کاربر' : 'User'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'نقش / پلن' : 'Role / Plan'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'دوره رایگان / مصرف' : 'Trial & Usage'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'موجودی کیف پول' : 'Wallet'}</th>
                        <th className="text-end py-2">{lang === 'fa' ? 'مدیریت' : 'Controls'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                      {filteredUsers.map((u) => {
                        const effTrialStatus = u.effectiveTrialStatus || u.trialStatus;
                        const trial = formatRemainingTrial(u.trialEndsAt, lang, effTrialStatus);
                        return (
                          <tr key={u.id}>
                            <td className="py-3">
                              <div className="font-semibold flex items-center gap-1.5">
                                <span>{u.fullName}</span>
                                {u.isPrimaryAdmin && (
                                  <span className="text-[10px] font-mono text-[#0D9488] dark:text-[#22C6A3]">
                                    (PRIMARY OWNER)
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                @{u.username} · {u.email}
                              </div>
                            </td>
                            <td className="py-3 space-y-1.5">
                              <select
                                value={u.role}
                                disabled={Boolean(u.isPrimaryAdmin)}
                                onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                                className="block w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono disabled:opacity-60"
                              >
                                {Object.values(UserRole).map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={u.planId}
                                onChange={(e) => updateUserStatus(u.id, { planId: e.target.value })}
                                className="block w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                              >
                                {overview.plans.map((pl) => (
                                  <option key={pl.id} value={pl.id}>
                                    {lang === 'fa' ? pl.nameFa : pl.nameEn}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 space-y-1">
                              <div className="font-mono text-[11px] tabular-nums">
                                {u.liveStreamsCount}/{u.streamsCount} streams · {u.destinationsCount} dest · {u.activeSessionsCount} sess · {formatBytes(u.storageBytes, lang)}
                              </div>
                              <div
                                className={`text-[11px] ${
                                  effTrialStatus === 'converted'
                                    ? 'text-[#38BDF8]'
                                    : trial.expired
                                    ? 'text-[#EF4444]'
                                    : 'text-[#22C55E]'
                                }`}
                              >
                                {u.isPrimaryAdmin ? (lang === 'fa' ? 'نامحدود سازمانی' : 'Unlimited Admin') : trial.label}
                              </div>
                            </td>
                            <td className="py-3 font-mono font-bold tabular-nums">
                              {formatMoney(u.walletBalanceRial, currency, lang, usdRate)}
                            </td>
                            <td className="py-3 text-end">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                {!u.isPrimaryAdmin && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => adjustTrial(u.id, 24)}
                                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] text-[11px] hover:border-[#22C6A3]"
                                    >
                                      +۲۴h رایگان
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => adjustTrial(u.id, -1)}
                                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] text-[11px] hover:border-amber-500"
                                    >
                                      پایان رایگان
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => updateUserStatus(u.id, { isSuspended: !u.isSuspended })}
                                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                                        u.isSuspended ? 'bg-[#22C55E]/15 text-[#22C55E]' : 'bg-[#EF4444]/15 text-[#EF4444]'
                                      }`}
                                    >
                                      {u.isSuspended ? 'رفع تعلیق' : 'تعلیق'}
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => revokeUserSessions(u.id)}
                                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] text-[11px] hover:border-[#EF4444]"
                                >
                                  خروج نشست‌ها
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <form
                onSubmit={adjustUserWallet}
                className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
              >
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#38BDF8]" />
                  <span>{lang === 'fa' ? 'تعدیل اعتبار کیف پول کاربر (ریال صحیح)' : 'Adjust User Wallet Balance (Integer Rial)'}</span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                  <select
                    value={walletUserId}
                    onChange={(e) => setWalletUserId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                  >
                    {overview.users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.email})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    required
                    value={walletAmount}
                    onChange={(e) => setWalletAmount(e.target.value)}
                    placeholder={lang === 'fa' ? 'مبلغ به ریال (منفی برای کسر)' : 'Amount Rial (negative to debit)'}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                  />
                  <input
                    type="text"
                    value={walletNote}
                    onChange={(e) => setWalletNote(e.target.value)}
                    placeholder={lang === 'fa' ? 'شرح تراکنش (اختیاری)' : 'Note'}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                  >
                    {lang === 'fa' ? 'اعمال تعدیل کیف پول' : 'Apply Adjustment'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'rates' && (
            <div className="space-y-6">
              <form
                onSubmit={saveRateConfig}
                className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
              >
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Coins className="w-4 h-4 text-[#22C6A3]" />
                  <span>{lang === 'fa' ? 'تعیین نرخ‌های سراسری، نرخ ارز، مالیات و دوره رایگان کاربران' : 'Global Pricing Rates, Currency & 1-Day Trial Configuration'}</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'مدت استفاده رایگان کاربر جدید (ساعت)' : 'New User Free Trial (hours)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={720}
                      value={rateDraft.freeTrialHours}
                      onChange={(e) => setRateDraft((r) => ({ ...r, freeTrialHours: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'نرخ تبدیل ۱ دلار به ریال' : 'USD to IRR Exchange Rate'}
                    </label>
                    <input
                      type="number"
                      min={10000}
                      value={rateDraft.usdToRialRate}
                      onChange={(e) => setRateDraft((r) => ({ ...r, usdToRialRate: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'درصد مالیات فاکتور (%)' : 'Invoice Tax (%)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={rateDraft.taxPercent}
                      onChange={(e) => setRateDraft((r) => ({ ...r, taxPercent: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'نرخ هر GB ترافیک مازاد (ریال)' : 'Extra Traffic / GB (IRR)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rateDraft.extraTrafficPerGbRial}
                      onChange={(e) => setRateDraft((r) => ({ ...r, extraTrafficPerGbRial: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'نرخ هر GB فضای ضبط اضافه (ریال)' : 'Extra Storage / GB (IRR)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rateDraft.extraStoragePerGbRial}
                      onChange={(e) => setRateDraft((r) => ({ ...r, extraStoragePerGbRial: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'نرخ هر مقصد استریم اضافه (ریال)' : 'Extra Destination Slot (IRR)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rateDraft.extraDestinationPriceRial}
                      onChange={(e) => setRateDraft((r) => ({ ...r, extraDestinationPriceRial: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'تعرفه هر دقیقه پردازش AI (ریال)' : 'AI Minute Rate (IRR)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rateDraft.aiMinuteRateRial}
                      onChange={(e) => setRateDraft((r) => ({ ...r, aiMinuteRateRial: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'تعرفه پایه هر ساعت پخش (ریال)' : 'Hourly Broadcast Rate (IRR)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rateDraft.hourlyRateRial}
                      onChange={(e) => setRateDraft((r) => ({ ...r, hourlyRateRial: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'پاداش کد معرف (%)' : 'Referral Bonus (%)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={rateDraft.referralBonusPercent}
                      onChange={(e) => setRateDraft((r) => ({ ...r, referralBonusPercent: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div className="flex items-end sm:col-span-2 lg:col-span-3">
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                    >
                      {lang === 'fa' ? 'ذخیره تمام نرخ‌ها' : 'Save Rate Card'}
                    </button>
                  </div>
                </div>
              </form>

              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <h2 className="text-sm font-bold">{lang === 'fa' ? 'مدیریت تعرفه ماهانه، روز رایگان و سهمیه پلن‌ها' : 'Subscription Tier Prices & Quotas'}</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                      <tr>
                        <th className="text-start py-2">{lang === 'fa' ? 'نام پلن' : 'Plan'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'قیمت ماهانه (ریال)' : 'Monthly (IRR)'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'روز رایگان' : 'Trial (d)'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'مقصدها' : 'Dest'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'ساعت' : 'Hours'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'ترافیک/ضبط (GB)' : 'Traffic / Storage'}</th>
                        <th className="text-end py-2">{lang === 'fa' ? 'عملیات' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                      {overview.plans.map((pl) => {
                        const d = planDrafts[pl.id] || {
                          nameFa: pl.nameFa,
                          priceMonthlyRial: pl.priceMonthlyRial,
                          trialDays: pl.trialDays,
                          maxDestinations: pl.maxDestinations,
                          maxMonthlyHours: pl.maxMonthlyHours,
                          maxTrafficGb: pl.maxTrafficGb,
                          storageGb: pl.storageGb,
                        };
                        return (
                          <tr key={pl.id}>
                            <td className="py-2.5">
                              <input
                                type="text"
                                value={d.nameFa}
                                onChange={(e) =>
                                  setPlanDrafts((prev) => ({ ...prev, [pl.id]: { ...d, nameFa: e.target.value } }))
                                }
                                className="w-28 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-semibold"
                              />
                              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                {formatMoney(d.priceMonthlyRial, currency, lang, usdRate)}
                              </div>
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={0}
                                value={d.priceMonthlyRial}
                                onChange={(e) =>
                                  setPlanDrafts((prev) => ({
                                    ...prev,
                                    [pl.id]: { ...d, priceMonthlyRial: Number(e.target.value) },
                                  }))
                                }
                                className="w-28 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={0}
                                max={90}
                                value={d.trialDays}
                                onChange={(e) =>
                                  setPlanDrafts((prev) => ({
                                    ...prev,
                                    [pl.id]: { ...d, trialDays: Number(e.target.value) },
                                  }))
                                }
                                className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={1}
                                value={d.maxDestinations}
                                onChange={(e) =>
                                  setPlanDrafts((prev) => ({
                                    ...prev,
                                    [pl.id]: { ...d, maxDestinations: Number(e.target.value) },
                                  }))
                                }
                                className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={1}
                                value={d.maxMonthlyHours}
                                onChange={(e) =>
                                  setPlanDrafts((prev) => ({
                                    ...prev,
                                    [pl.id]: { ...d, maxMonthlyHours: Number(e.target.value) },
                                  }))
                                }
                                className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5 flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                value={d.maxTrafficGb}
                                onChange={(e) =>
                                  setPlanDrafts((prev) => ({
                                    ...prev,
                                    [pl.id]: { ...d, maxTrafficGb: Number(e.target.value) },
                                  }))
                                }
                                className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                              <input
                                type="number"
                                min={1}
                                value={d.storageGb}
                                onChange={(e) =>
                                  setPlanDrafts((prev) => ({
                                    ...prev,
                                    [pl.id]: { ...d, storageGb: Number(e.target.value) },
                                  }))
                                }
                                className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5 text-end space-x-1.5">
                              <button
                                type="button"
                                onClick={() => savePlanQuota(pl.id)}
                                className="px-3 py-1 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                              >
                                ذخیره
                              </button>
                              {pl.id !== 'plan-free' && (
                                <button
                                  type="button"
                                  onClick={() => deletePlan(pl.id)}
                                  className="p-1 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/10 align-middle"
                                  aria-label="Delete plan"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <form onSubmit={createPlan} className="pt-4 border-t border-slate-200 dark:border-[#23334E] grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
                  <input
                    type="text"
                    required
                    value={newPlanNameFa}
                    onChange={(e) => setNewPlanNameFa(e.target.value)}
                    placeholder={lang === 'fa' ? 'نام پلن جدید (فارسی)' : 'New Plan Name'}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                  />
                  <input
                    type="text"
                    value={newPlanNameEn}
                    onChange={(e) => setNewPlanNameEn(e.target.value)}
                    placeholder="English Name"
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                  />
                  <input
                    type="number"
                    value={newPlanPrice}
                    onChange={(e) => setNewPlanPrice(Number(e.target.value))}
                    placeholder="Price IRR"
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                  />
                  <input
                    type="number"
                    value={newPlanDest}
                    onChange={(e) => setNewPlanDest(Number(e.target.value))}
                    placeholder="Destinations"
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                  />
                  <input
                    type="number"
                    value={newPlanHours}
                    onChange={(e) => setNewPlanHours(Number(e.target.value))}
                    placeholder="Monthly Hours"
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold"
                  >
                    + {lang === 'fa' ? 'ایجاد پلن' : 'Add Plan'}
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'مدیریت بسته‌های ساعتی (Pay-As-You-Go)' : 'Pay-As-You-Go Hourly Packages'}</h2>
                  <form onSubmit={createHourlyPack} className="grid grid-cols-4 gap-2 text-xs">
                    <input
                      type="text"
                      required
                      value={newPackNameFa}
                      onChange={(e) => setNewPackNameFa(e.target.value)}
                      placeholder={lang === 'fa' ? 'نام بسته' : 'Pack Name'}
                      className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                    />
                    <input
                      type="number"
                      min={1}
                      value={newPackHours}
                      onChange={(e) => setNewPackHours(Number(e.target.value))}
                      placeholder="Hours"
                      className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newPackPrice}
                      onChange={(e) => setNewPackPrice(Number(e.target.value))}
                      placeholder="IRR"
                      className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                    <button
                      type="submit"
                      className="col-span-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                    >
                      + {lang === 'fa' ? 'افزودن بسته ساعتی' : 'Add Hourly Package'}
                    </button>
                  </form>
                  <div className="space-y-2 text-xs">
                    {(overview.hourlyPackages || []).map((pk) => (
                      <div key={pk.id} className="p-2.5 rounded-xl border border-slate-200 dark:border-[#23334E] flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold">{pk.nameFa}</div>
                          <div className="font-mono text-slate-500 tabular-nums">
                            {pk.hours}h · {formatMoney(pk.priceRial, currency, lang, usdRate)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleHourlyPack(pk)}
                            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] ${pk.isActive ? 'bg-[#22C55E]/15 text-[#22C55E]' : 'bg-slate-200 dark:bg-[#0B1220] text-slate-500'}`}
                          >
                            {pk.isActive ? 'ACTIVE' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteHourlyPack(pk.id)}
                            className="p-1 text-[#EF4444]"
                            aria-label="Delete package"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'مدیریت کدهای تخفیف (Promo Codes)' : 'Promo Codes Manager'}</h2>
                  <form onSubmit={createPromo} className="grid grid-cols-4 gap-2 text-xs">
                    <input
                      type="text"
                      required
                      value={newPromoCode}
                      onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                      placeholder="KASIT20"
                      dir="ltr"
                      className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={newPromoPercent}
                      onChange={(e) => setNewPromoPercent(Number(e.target.value))}
                      placeholder="%"
                      className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                    <input
                      type="number"
                      min={1}
                      value={newPromoMaxUses}
                      onChange={(e) => setNewPromoMaxUses(Number(e.target.value))}
                      placeholder="Max"
                      className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                    <button
                      type="submit"
                      className="col-span-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                    >
                      + {lang === 'fa' ? 'ایجاد کد تخفیف' : 'Create Promo Code'}
                    </button>
                  </form>
                  <div className="space-y-2 text-xs">
                    {(overview.promoCodes || []).length === 0 ? (
                      <p className="text-slate-500 py-3">{lang === 'fa' ? 'کد تخفیفی ثبت نشده است.' : 'No promo codes created yet.'}</p>
                    ) : (
                      (overview.promoCodes || []).map((pr) => (
                        <div key={pr.id} className="p-2.5 rounded-xl border border-slate-200 dark:border-[#23334E] flex items-center justify-between gap-2">
                          <div>
                            <div className="font-mono font-bold text-[#38BDF8]">{pr.code} · {pr.discountPercent}% OFF</div>
                            <div className="font-mono text-slate-500 tabular-nums">
                              {pr.usedCount}/{pr.maxUses} used
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => togglePromo(pr)}
                              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] ${pr.isActive ? 'bg-[#22C55E]/15 text-[#22C55E]' : 'bg-slate-200 dark:bg-[#0B1220] text-slate-500'}`}
                            >
                              {pr.isActive ? 'ACTIVE' : 'OFF'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePromo(pr.id)}
                              className="p-1 text-[#EF4444]"
                              aria-label="Delete promo code"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-6">
              <form
                onSubmit={saveSecurityPolicy}
                className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
              >
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#EF4444]" />
                  <span>{lang === 'fa' ? 'پیکربندی سیاست‌های امنیتی سطح بالا' : 'High-Security Hardening Policy'}</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'حداقل طول رمز عبور' : 'Min Password Length'}
                    </label>
                    <input
                      type="number"
                      min={8}
                      max={32}
                      value={securityDraft.minPasswordLength}
                      onChange={(e) => setSecurityDraft((s) => ({ ...s, minPasswordLength: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'حداکثر تلاش ناموفق ورود' : 'Max Failed Login Attempts'}
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={securityDraft.maxLoginAttempts}
                      onChange={(e) => setSecurityDraft((s) => ({ ...s, maxLoginAttempts: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'مدت قفل خودکار پس از خطا (دقیقه)' : 'Brute-Force Lockout (min)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={securityDraft.lockoutMinutes}
                      onChange={(e) => setSecurityDraft((s) => ({ ...s, lockoutMinutes: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'محدودیت درخواست API (در دقیقه / IP)' : 'API Rate Limit (req/min/IP)'}
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={5000}
                      value={securityDraft.apiRateLimitPerMin}
                      onChange={(e) => setSecurityDraft((s) => ({ ...s, apiRateLimitPerMin: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'حداکثر نشست هم‌زمان هر کاربر' : 'Max Concurrent Sessions'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={securityDraft.maxConcurrentSessions}
                      onChange={(e) => setSecurityDraft((s) => ({ ...s, maxConcurrentSessions: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {lang === 'fa' ? 'تایم‌اوت نشست غیرفعال (دقیقه)' : 'Session Idle Timeout (min)'}
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={1440}
                      value={securityDraft.sessionIdleTimeoutMinutes}
                      onChange={(e) => setSecurityDraft((s) => ({ ...s, sessionIdleTimeoutMinutes: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    />
                  </div>
                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#23334E] cursor-pointer">
                    <span>{lang === 'fa' ? 'الزام رمز پیچیده (۳ نوع کاراکتر)' : 'Require Strong Password'}</span>
                    <input
                      type="checkbox"
                      checked={securityDraft.requireStrongPassword}
                      onChange={(e) => setSecurityDraft((s) => ({ ...s, requireStrongPassword: e.target.checked }))}
                      className="accent-[#22C6A3]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#23334E] cursor-pointer">
                    <span>{lang === 'fa' ? 'الزام 2FA برای همکاران (Staff)' : 'Enforce 2FA for Staff'}</span>
                    <input
                      type="checkbox"
                      checked={securityDraft.enforceTwoFactorForStaff}
                      onChange={(e) => setSecurityDraft((s) => ({ ...s, enforceTwoFactorForStaff: e.target.checked }))}
                      className="accent-[#22C6A3]"
                    />
                  </label>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                  >
                    {lang === 'fa' ? 'اعمال سیاست‌های امنیتی' : 'Save Security Policy'}
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">{lang === 'fa' ? 'محدودیت‌ها و IPهای قفل‌شده (Brute-Force Guard)' : 'Active Brute-Force Lockouts'}</h2>
                    {overview.securityStats.activeLockouts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => clearLockout('all')}
                        className="text-xs text-[#22C6A3] font-semibold hover:underline"
                      >
                        {lang === 'fa' ? 'بازگشایی همه' : 'Clear All'}
                      </button>
                    )}
                  </div>
                  {overview.securityStats.activeLockouts.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">{lang === 'fa' ? 'هیچ IP یا حسابی در وضعیت قفل نیست.' : 'No active lockouts.'}</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {overview.securityStats.activeLockouts.map((lk) => (
                        <div key={lk.key} className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] flex items-center justify-between gap-2">
                          <div>
                            <div className="font-mono font-bold text-[#EF4444]">{lk.key}</div>
                            <div className="text-slate-500 font-mono">
                              {lk.count} failed attempts · {lk.lockedUntil ? formatDateTime(lk.lockedUntil, lang) : 'tracked'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => clearLockout(lk.key)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            <span>{lang === 'fa' ? 'رفع قفل' : 'Unlock'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'تلاش‌های ناموفق ورود اخیر' : 'Recent Failed Login Attempts'}</h2>
                  {overview.securityStats.failedLoginsRecent.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">{lang === 'fa' ? 'تلاش ناموفقی ثبت نشده است.' : 'No failed logins recorded.'}</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto text-xs font-mono">
                      {overview.securityStats.failedLoginsRecent.map((fl) => (
                        <div key={fl.id} className="p-2.5 rounded-lg border border-slate-100 dark:border-[#23334E]">
                          <div className="flex justify-between font-semibold">
                            <span>{fl.email}</span>
                            <span className="text-[#EF4444]">{fl.ipAddress}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {formatDateTime(fl.createdAt, lang)} · {fl.userAgent}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'nodes_platforms' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Server className="w-4 h-4 text-[#22C6A3]" />
                    <span>{lang === 'fa' ? 'گره‌های رسانه و وضعیت کلاستر' : 'Cluster Media Nodes'}</span>
                  </h2>
                  <div className="space-y-2.5">
                    {overview.mediaNodes.map((n) => (
                      <div
                        key={n.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-bold">{n.name}</div>
                          <div className="font-mono text-slate-500 mt-0.5 tabular-nums">
                            {n.region} · {n.role} · {n.activeStreams}/{n.maxStreams} streams
                          </div>
                        </div>
                        <select
                          value={n.status}
                          onChange={(e) => updateNodeStatus(n.id, e.target.value as MediaNodeInfo['status'])}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] font-mono"
                        >
                          <option value="healthy">healthy</option>
                          <option value="degraded">degraded</option>
                          <option value="offline">offline</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={addNode}
                  className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3"
                >
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#38BDF8]" />
                    <span>{lang === 'fa' ? 'افزودن نود رسانه جدید' : 'Provision Media Node'}</span>
                  </h2>
                  <div className="space-y-3 text-xs">
                    <input
                      type="text"
                      required
                      value={nodeName}
                      onChange={(e) => setNodeName(e.target.value)}
                      placeholder={lang === 'fa' ? 'نام گره (مثلاً Tehran Relay 02)' : 'Node Name'}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <select
                        value={nodeRegion}
                        onChange={(e) => setNodeRegion(e.target.value as MediaNodeInfo['region'])}
                        className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                      >
                        <option value="ir-thr">ir-thr (Tehran)</option>
                        <option value="ir-mhd">ir-mhd (Mashhad)</option>
                        <option value="eu-fra">eu-fra (Frankfurt)</option>
                        <option value="eu-lon">eu-lon (London)</option>
                        <option value="me-dxb">me-dxb (Dubai)</option>
                      </select>
                      <select
                        value={nodeRole}
                        onChange={(e) => setNodeRole(e.target.value as MediaNodeInfo['role'])}
                        className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                      >
                        <option value="hybrid">hybrid</option>
                        <option value="ingest">ingest</option>
                        <option value="relay">relay</option>
                        <option value="transcode">transcode</option>
                      </select>
                    </div>
                    <input
                      type="number"
                      min={10}
                      max={10000}
                      value={nodeMaxStreams}
                      onChange={(e) => setNodeMaxStreams(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                    >
                      {lang === 'fa' ? 'افزودن گره' : 'Add Node'}
                    </button>
                  </div>
                </form>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={addPlatform}
                  className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3"
                >
                  <h2 className="text-sm font-bold flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-[#22C6A3]" />
                    <span>{lang === 'fa' ? 'افزودن پلتفرم جدید' : 'Add Platform Dynamically'}</span>
                  </h2>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="slug"
                      className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    />
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as typeof category)}
                      className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                    >
                      <option value="iranian">Iranian</option>
                      <option value="international">International</option>
                      <option value="infrastructure">Infrastructure</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={nameFa}
                      onChange={(e) => setNameFa(e.target.value)}
                      placeholder={lang === 'fa' ? 'نام فارسی' : 'Persian Name'}
                      className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                    />
                    <input
                      type="text"
                      required
                      value={nameEn}
                      onChange={(e) => setNameEn(e.target.value)}
                      placeholder="English Name"
                      className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                    />
                  </div>
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={defaultServerUrl}
                    onChange={(e) => setDefaultServerUrl(e.target.value)}
                    placeholder="rtmp://live.example.com/app (optional)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                  >
                    {lang === 'fa' ? 'ثبت پلتفرم' : 'Register Platform'}
                  </button>
                </form>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-[#38BDF8]" />
                    <span>{lang === 'fa' ? 'صندوق پیام‌های فرم تماس' : 'Contact Inbox'}</span>
                  </h2>
                  {overview.contactMessages.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">{lang === 'fa' ? 'پیامی ثبت نشده است.' : 'No inquiries yet.'}</p>
                  ) : (
                    <div className="space-y-2.5 max-h-60 overflow-y-auto">
                      {overview.contactMessages.map((msg) => (
                        <div key={msg.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs space-y-1">
                          <div className="flex justify-between gap-2 font-semibold">
                            <span>{msg.subject}</span>
                            <span className="font-mono text-slate-500">{formatDateTime(msg.createdAt, lang)}</span>
                          </div>
                          <div className="text-slate-500 font-mono">
                            {msg.name} · {msg.email}
                          </div>
                          <p className="text-slate-700 dark:text-slate-300">{msg.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'مدیریت کاتالوگ پلتفرم‌ها' : 'Platform Catalog'}</h2>
                  <input
                    type="search"
                    value={platformSearch}
                    onChange={(e) => setPlatformSearch(e.target.value)}
                    placeholder={lang === 'fa' ? 'جست‌وجو...' : 'Search...'}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredPlatforms.map((plat) => (
                    <div
                      key={plat.slug}
                      className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold truncate">{lang === 'fa' ? plat.nameFa : plat.nameEn}</span>
                        <span className="font-mono text-slate-500">{plat.slug}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={plat.verificationStatus}
                          onChange={(e) =>
                            updatePlatformStatus(
                              plat.slug,
                              e.target.value as PlatformSpec['verificationStatus']
                            )
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] font-mono text-[11px]"
                        >
                          <option value="verified">verified</option>
                          <option value="per_channel_url">per_channel_url</option>
                          <option value="needs_review">needs_review</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removePlatform(plat.slug)}
                          className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/10"
                          aria-label="Delete platform"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings_audit' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#22C6A3]" />
                  <span>{lang === 'fa' ? 'تنظیمات سیستم و موتورهای AI' : 'System & AI Pipeline Controls'}</span>
                </h2>
                <div className="space-y-3 text-xs">
                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#23334E] cursor-pointer">
                    <span className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
                      <span>{lang === 'fa' ? 'حالت تعمیرات (Maintenance Mode)' : 'Maintenance Mode'}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={overview.systemSettings.maintenanceMode}
                      onChange={(e) => toggleSetting({ maintenanceMode: e.target.checked })}
                      className="accent-[#22C6A3]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#23334E] cursor-pointer">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#22C6A3]" />
                      <span>{lang === 'fa' ? 'فعال‌سازی سراسری Kasit AI' : 'Global Kasit AI Engine'}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={overview.systemSettings.aiEnabledGlobal}
                      onChange={(e) => toggleSetting({ aiEnabledGlobal: e.target.checked })}
                      className="accent-[#22C6A3]"
                    />
                  </label>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-2">
                    <div className="font-semibold">{lang === 'fa' ? 'مدل‌های فعال پردازش AI' : 'Active AI Pipeline Workers'}</div>
                    {(
                      [
                        ['fasterWhisper', 'faster-whisper (STT / Captions)'],
                        ['vosk', 'Vosk Persian Offline Model'],
                        ['sileroVad', 'Silero VAD (Voice Activity)'],
                        ['rnnoise', 'RNNoise Audio Denoise'],
                        ['multilingualTranslate', 'FA ↔ EN ↔ AR Live Translation'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center justify-between cursor-pointer py-1">
                        <span className="font-mono text-[11px]">{label}</span>
                        <input
                          type="checkbox"
                          checked={overview.systemSettings.aiModels[key]}
                          onChange={(e) =>
                            toggleSetting({
                              aiModels: {
                                ...overview.systemSettings.aiModels,
                                [key]: e.target.checked,
                              },
                            })
                          }
                          className="accent-[#22C6A3]"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] flex items-center justify-between gap-3">
                    <span>{lang === 'fa' ? 'نگهداری پیش‌فرض ضبط (روز)' : 'Default Recording Retention (days)'}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={retentionDraft}
                        onChange={(e) => setRetentionDraft(Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSetting({ defaultRetentionDays: retentionDraft })}
                        className="px-3 py-1 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                      >
                        اعمال
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{lang === 'fa' ? 'برندینگ اختصاصی (White-Label)' : 'White-Label Branding'}</span>
                      <input
                        type="checkbox"
                        checked={whiteLabelDraft.enabled}
                        onChange={(e) => setWhiteLabelDraft((w) => ({ ...w, enabled: e.target.checked }))}
                        className="accent-[#22C6A3]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={whiteLabelDraft.brandNameFa}
                        onChange={(e) => setWhiteLabelDraft((w) => ({ ...w, brandNameFa: e.target.value }))}
                        placeholder={lang === 'fa' ? 'نام برند فارسی' : 'Brand FA'}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                      />
                      <input
                        type="text"
                        value={whiteLabelDraft.brandNameEn}
                        onChange={(e) => setWhiteLabelDraft((w) => ({ ...w, brandNameEn: e.target.value }))}
                        placeholder="Brand EN"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                      />
                      <input
                        type="text"
                        value={whiteLabelDraft.customDomain}
                        onChange={(e) => setWhiteLabelDraft((w) => ({ ...w, customDomain: e.target.value }))}
                        placeholder="live.agency.ir"
                        dir="ltr"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                      />
                      <input
                        type="email"
                        value={whiteLabelDraft.supportEmail}
                        onChange={(e) => setWhiteLabelDraft((w) => ({ ...w, supportEmail: e.target.value }))}
                        placeholder="support@agency.ir"
                        dir="ltr"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={whiteLabelDraft.hidePoweredBy}
                          onChange={(e) => setWhiteLabelDraft((w) => ({ ...w, hidePoweredBy: e.target.checked }))}
                          className="accent-[#22C6A3]"
                        />
                        <span>{lang === 'fa' ? 'مخفی‌سازی Powered By' : 'Hide Powered By'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => toggleSetting({ whiteLabel: whiteLabelDraft })}
                        className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                      >
                        {lang === 'fa' ? 'ذخیره برندینگ' : 'Save Branding'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                <h2 className="text-sm font-bold">{lang === 'fa' ? 'گزارش ممیزی امنیتی (Audit Log)' : 'Security Audit Log'}</h2>
                <div className="space-y-2 max-h-[440px] overflow-y-auto text-xs font-mono">
                  {overview.auditLogs.length === 0 ? (
                    <p className="text-slate-500 py-4">{lang === 'fa' ? 'رویدادی ثبت نشده است.' : 'No audit events yet.'}</p>
                  ) : (
                    overview.auditLogs.map((log) => (
                      <div key={log.id} className="p-2.5 rounded-lg border border-slate-100 dark:border-[#23334E] space-y-0.5">
                        <div className="flex justify-between gap-2 font-semibold">
                          <span>{log.action}</span>
                          <span className="text-slate-500">{log.ipAddress}</span>
                        </div>
                        <div className="text-slate-500">
                          {log.actorName} · {log.targetType}:{log.targetId} · {formatDateTime(log.createdAt, lang)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
