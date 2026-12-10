import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  BellRing,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  Eye,
  Gift,
  HeartHandshake,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  Unlock,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ActiveRateLockout,
  AdminAlertIncident,
  AdminAlertRule,
  AdminFinanceOverview,
  AdminLiveStreamSummary,
  AdminPermission,
  AdminUserSummary,
  AuditLogEntry,
  FailedLoginAttempt,
  LiveStreamSession,
  LoginHistoryEntry,
  MediaNodeInfo,
  PaygRatesConfig,
  PlatformAccount,
  PromoCode,
  SubscriptionPlan,
  SystemDiagnosticsOverview,
  SystemSettings,
  UserAccount,
  UserRole,
  WalletTransaction,
} from '../../types/kasit';
import { DiagnosticsWidget } from '../../components/admin/DiagnosticsWidget';
import { formatDateTime, formatDuration, formatMoney, formatTrialRemaining } from '../../utils/formatters';

type AdminTab = 'users' | 'security' | 'rates' | 'finance' | 'system';

const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'users_view',
  'users_manage',
  'security',
  'rates',
  'finance_view',
  'finance_manage',
  'system',
];

const ADMIN_PERMISSION_OPTIONS: Array<{
  id: AdminPermission;
  labelFa: string;
  labelEn: string;
  labelAr: string;
  descFa: string;
  descEn: string;
  descAr: string;
}> = [
  {
    id: 'users_view',
    labelFa: 'مشاهده کاربران و استریم‌ها',
    labelEn: 'View Users & Live Streams',
    labelAr: 'عرض المستخدمين والبث المباشر',
    descFa: 'مشاهده فهرست حساب‌ها، جزئیات پروفایل و پخش‌های زنده فعال.',
    descEn: 'View registered user accounts, inspector details, and active broadcasts.',
    descAr: 'عرض قائمة الحسابات وتفاصيل المستخدمين والبث النشط.',
  },
  {
    id: 'users_manage',
    labelFa: 'مدیریت کاربران و کنترل پخش',
    labelEn: 'Manage Users & Force-Stop',
    labelAr: 'إدارة المستخدمين وإيقاف البث',
    descFa: 'تعلیق/فعال‌سازی حساب، تأیید ایمیل، تغییر پلن، مدیریت تست ۱ روزه، بستن نشست‌ها و توقف اضطراری استریم.',
    descEn: 'Suspend/activate accounts, verify email, switch plans, manage 1-day trials, revoke sessions, and force-stop streams.',
    descAr: 'تعليق/تفعيل الحسابات، التحقق، تغيير الباقات، إدارة التجربة، وإيقاف البث.',
  },
  {
    id: 'security',
    labelFa: 'امنیت، ورود ناموفق و هشدارها',
    labelEn: 'Security & Failed Logins',
    labelAr: 'الأمان ومحاولات الدخول الفاشلة',
    descFa: 'رصد لاگ ورودهای ناموفق، رفع قفل IP، گزارش ممیزی و مدیریت قوانین هشدار خودکار.',
    descEn: 'Monitor failed logins, unlock rate-limited IPs, view audit logs, and manage automated alert rules.',
    descAr: 'مراقبة محاولات الدخول الفاشلة وفك الحظر وإدارة قواعد التنبيه.',
  },
  {
    id: 'rates',
    labelFa: 'تعرفه‌ها، نرخ ارز و PAYG',
    labelEn: 'Plan Rates, FX & PAYG Pricing',
    labelAr: 'الأسعار وسعر الصرف و PAYG',
    descFa: 'ویرایش تعرفه و سقف پلن‌ها، تنظیمات تست رایگان پیش‌فرض، نرخ دلار و تعرفه مصرفی ساعتی.',
    descEn: 'Edit subscription plans, trial defaults, USD exchange rate, and PAYG hourly/traffic rates.',
    descAr: 'تعديل أسعار الباقات والتجربة المجانية وسعر الصرف وتعرفة PAYG.',
  },
  {
    id: 'finance_view',
    labelFa: 'مشاهده پنل مالی و تراکنش‌ها',
    labelEn: 'View Finance Ledger & Payouts',
    labelAr: 'عرض اللوحة المالية والمعاملات',
    descFa: 'مشاهده دفتر کل تراکنش‌ها، موجودی کیف پول‌ها، صف تسویه شبا، حمایت‌ها و کدهای تخفیف.',
    descEn: 'Read-only access to the financial ledger, wallet totals, payout queue, tips, and promo codes.',
    descAr: 'عرض الدفتر المالي وطلبات السحب والرموز الترويجية.',
  },
  {
    id: 'finance_manage',
    labelFa: 'عملیات مالی، تسویه و کد تخفیف',
    labelEn: 'Manage Payouts, Promos & Wallets',
    labelAr: 'إدارة المدفوعات والرموز والمحافظ',
    descFa: 'تأیید یا رد تسویه شبا، شارژ/کسر دستی کیف پول کاربر، ساخت/حذف کد هدیه و سیاست حداقل تسویه.',
    descEn: 'Approve/reject bank payouts, adjust user wallets, create/delete promo codes, and edit payout policy.',
    descAr: 'اعتماد/رفض السحب البنكي، تعديل أرصدة المحافظ، وإدارة رموز الخصم.',
  },
  {
    id: 'system',
    labelFa: 'تنظیمات سیستم، گره‌ها و پلتفرم‌ها',
    labelEn: 'System Settings, Nodes & Platforms',
    labelAr: 'إعدادات النظام والعقد والمنصات',
    descFa: 'تغییر وضعیت تعمیرات، مدل‌های هوش مصنوعی، نگهداری ضبط‌ها، افزودن پلتفرم و صندوق پیام تماس.',
    descEn: 'Toggle maintenance mode, AI subsystems, recording retention, dynamic platforms, and contact inbox.',
    descAr: 'تبديل وضع الصيانة والذكاء الاصطناعي والمنصات وصندوق الوارد.',
  },
];

interface AdminOverviewData {
  users: AdminUserSummary[];
  plans: SubscriptionPlan[];
  platformsCount: number;
  streamsSummary: { total: number; live: number };
  liveStreams: AdminLiveStreamSummary[];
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
  failedLogins: FailedLoginAttempt[];
  activeLockouts: ActiveRateLockout[];
  alertRules?: AdminAlertRule[];
  alertIncidents?: AdminAlertIncident[];
  contactMessages?: Array<{ id: string; name: string; email: string; subject?: string; message: string; createdAt: string }>;
  diagnostics?: SystemDiagnosticsOverview;
}

interface UserDetailsPayload {
  user: UserAccount;
  walletBalanceRial: number;
  streams: LiveStreamSession[];
  destinations: PlatformAccount[];
  sessions: Array<{ id: string; deviceName: string; ipAddress: string; lastActiveAt: string }>;
  loginHistory: LoginHistoryEntry[];
  failedLogins: FailedLoginAttempt[];
  transactions: WalletTransaction[];
}

export const AdminPage: React.FC = () => {
  const { lang, currency, user, apiFetch, notify } = useApp();
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [diagnosticsRefreshing, setDiagnosticsRefreshing] = useState(false);

  // User Oversight Filters
  const [userQuery, setUserQuery] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'active' | 'suspended' | 'trial' | 'admins'>('all');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetails, setUserDetails] = useState<UserDetailsPayload | null>(null);
  const [walletAdjType, setWalletAdjType] = useState<'credit' | 'debit'>('credit');
  const [walletAdjAmount, setWalletAdjAmount] = useState(1000000);
  const [walletAdjDesc, setWalletAdjDesc] = useState('');

  // Security Monitor Filters
  const [failedQuery, setFailedQuery] = useState('');
  const [failedReasonFilter, setFailedReasonFilter] = useState<string>('all');
  const [auditQuery, setAuditQuery] = useState('');
  const [auditSeverityFilter, setAuditSeverityFilter] = useState<string>('all');

  // Plan & Rate Management State
  const [planDrafts, setPlanDrafts] = useState<Record<string, SubscriptionPlan>>({});
  const [trialHoursInput, setTrialHoursInput] = useState(24);
  const [trialPlanInput, setTrialPlanInput] = useState('plan-pro');
  const [usdRateInput, setUsdRateInput] = useState(700000);
  const [paygRatesDraft, setPaygRatesDraft] = useState<PaygRatesConfig>({
    enabled: true,
    rialPerStreamHour: 150000,
    rialPerExtraDestinationHour: 50000,
    rialPerGbTraffic: 40000,
  });

  // Automated Alert Rules State
  const [evaluatingRules, setEvaluatingRules] = useState(false);
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, { threshold: number; autoAction: AdminAlertRule['autoAction'] }>>({});
  const [newRuleNameFa, setNewRuleNameFa] = useState('');
  const [newRuleNameEn, setNewRuleNameEn] = useState('');
  const [newRuleMetric, setNewRuleMetric] = useState<AdminAlertRule['metric']>('host_cpu_percent');
  const [newRuleThreshold, setNewRuleThreshold] = useState(85);
  const [newRuleAutoAction, setNewRuleAutoAction] = useState<AdminAlertRule['autoAction']>('notify_only');

  // Finance & Settlements Oversight State
  const [finance, setFinance] = useState<AdminFinanceOverview | null>(null);
  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});
  const [payoutNotes, setPayoutNotes] = useState<Record<string, string>>({});
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoType, setNewPromoType] = useState<PromoCode['type']>('wallet_gift');
  const [newPromoBonusRial, setNewPromoBonusRial] = useState(500000);
  const [newPromoDiscountPercent, setNewPromoDiscountPercent] = useState(20);
  const [newPromoMaxUses, setNewPromoMaxUses] = useState(100);
  const [newPromoValidDays, setNewPromoValidDays] = useState(30);
  const [minPayoutInput, setMinPayoutInput] = useState(500000);
  const [settlementNoteFaInput, setSettlementNoteFaInput] = useState('');
  const [settlementNoteEnInput, setSettlementNoteEnInput] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'credit' | 'debit' | 'payout' | 'promo'>('all');
  const [txSearch, setTxSearch] = useState('');

  // System Settings & Dynamic Platform State
  const [slug, setSlug] = useState('');
  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [website, setWebsite] = useState('');
  const [category, setCategory] = useState<'iranian' | 'international' | 'infrastructure'>('iranian');
  const [retentionInput, setRetentionInput] = useState(30);

  // Delegated Admin Permissions Modal State
  const [permModalUser, setPermModalUser] = useState<AdminUserSummary | null>(null);
  const [permDraft, setPermDraft] = useState<AdminPermission[]>([]);
  const [savingPerms, setSavingPerms] = useState(false);

  const tr = (fa: string, en: string, ar: string) => (lang === 'fa' ? fa : lang === 'ar' ? ar : en);

  const isFullAdmin = user?.role === UserRole.SuperAdmin || user?.role === UserRole.Admin;
  const effectivePerms: AdminPermission[] = useMemo(() => {
    if (isFullAdmin) return ALL_ADMIN_PERMISSIONS;
    return Array.isArray(user?.adminPermissions) ? user.adminPermissions : [];
  }, [isFullAdmin, user?.adminPermissions]);

  const hasPerm = useCallback(
    (required: AdminPermission | AdminPermission[]) => {
      if (isFullAdmin) return true;
      const list = Array.isArray(required) ? required : [required];
      return list.some((p) => effectivePerms.includes(p));
    },
    [isFullAdmin, effectivePerms]
  );

  const allowedTabs = useMemo(() => {
    const defs: Array<{ id: AdminTab; req: AdminPermission[] }> = [
      { id: 'users', req: ['users_view', 'users_manage'] },
      { id: 'security', req: ['security'] },
      { id: 'rates', req: ['rates'] },
      { id: 'finance', req: ['finance_view', 'finance_manage'] },
      { id: 'system', req: ['system'] },
    ];
    return defs.filter((d) => hasPerm(d.req)).map((d) => d.id);
  }, [hasPerm]);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [allowedTabs, activeTab]);

  const loadFinance = useCallback(async () => {
    if (!hasPerm(['finance_view', 'finance_manage'])) return;
    try {
      const f = await apiFetch<AdminFinanceOverview>('/api/v1/admin/finance');
      setFinance(f);
      if (f?.financeConfig) {
        setMinPayoutInput(f.financeConfig.minPayoutRial ?? 500000);
        setSettlementNoteFaInput(f.financeConfig.settlementNoteFa || '');
        setSettlementNoteEnInput(f.financeConfig.settlementNoteEn || '');
      }
    } catch {
      // handled by apiFetch
    }
  }, [apiFetch, hasPerm]);

  const load = useCallback(async () => {
    if (effectivePerms.length === 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [d] = await Promise.all([
        apiFetch<AdminOverviewData>('/api/v1/admin/overview'),
        hasPerm(['finance_view', 'finance_manage']) ? loadFinance() : Promise.resolve(),
      ]);
      setOverview(d);
      if (d?.systemSettings) {
        setRetentionInput(d.systemSettings.defaultRetentionDays ?? 30);
        setTrialHoursInput(d.systemSettings.freeTrialHours ?? 24);
        setTrialPlanInput(d.systemSettings.defaultTrialPlanId || 'plan-pro');
        setUsdRateInput(d.systemSettings.usdToRialRate ?? 700000);
        if (d.systemSettings.paygRates) {
          setPaygRatesDraft({ ...d.systemSettings.paygRates });
        }
        if (d.systemSettings.financeConfig) {
          setMinPayoutInput(d.systemSettings.financeConfig.minPayoutRial ?? 500000);
          setSettlementNoteFaInput(d.systemSettings.financeConfig.settlementNoteFa || '');
          setSettlementNoteEnInput(d.systemSettings.financeConfig.settlementNoteEn || '');
        }
      }
      if (Array.isArray(d?.plans)) {
        const drafts: Record<string, SubscriptionPlan> = {};
        for (const p of d.plans) drafts[p.id] = { ...p };
        setPlanDrafts(drafts);
      }
      if (Array.isArray(d?.alertRules)) {
        const rDrafts: Record<string, { threshold: number; autoAction: AdminAlertRule['autoAction'] }> = {};
        for (const r of d.alertRules) rDrafts[r.id] = { threshold: r.threshold, autoAction: r.autoAction };
        setRuleDrafts(rDrafts);
      }
    } catch {
      // handled by apiFetch
    } finally {
      setLoading(false);
    }
  }, [apiFetch, effectivePerms.length, hasPerm, loadFinance]);

  useEffect(() => {
    load();
  }, [load]);

  const refreshDiagnostics = useCallback(async () => {
    setDiagnosticsRefreshing(true);
    try {
      const diag = await apiFetch<SystemDiagnosticsOverview>('/api/v1/admin/diagnostics');
      setOverview((prev) => (prev ? { ...prev, diagnostics: diag } : prev));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Diagnostics refresh failed', 'error');
    } finally {
      setDiagnosticsRefreshing(false);
    }
  }, [apiFetch, notify]);

  const loadUserDetails = useCallback(
    async (uid: string) => {
      setSelectedUserId(uid);
      setUserDetails(null);
      try {
        const details = await apiFetch<UserDetailsPayload>(`/api/v1/admin/users/${uid}/details`);
        setUserDetails(details);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to load user details', 'error');
      }
    },
    [apiFetch, notify]
  );

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = userQuery.trim().toLowerCase();
    return overview.users.filter((u) => {
      if (userFilter === 'active' && u.status === 'suspended') return false;
      if (userFilter === 'suspended' && u.status !== 'suspended') return false;
      if (userFilter === 'trial' && !u.isTrialActive) return false;
      if (
        userFilter === 'admins' &&
        u.role !== UserRole.SuperAdmin &&
        u.role !== UserRole.Admin &&
        (!u.adminPermissions || u.adminPermissions.length === 0)
      ) {
        return false;
      }
      if (!q) return true;
      return `${u.username} ${u.fullName} ${u.email} ${u.phone}`.toLowerCase().includes(q);
    });
  }, [overview, userFilter, userQuery]);

  const filteredFailedLogins = useMemo(() => {
    if (!overview) return [];
    const q = failedQuery.trim().toLowerCase();
    return overview.failedLogins.filter((f) => {
      if (failedReasonFilter !== 'all' && f.reason !== failedReasonFilter) return false;
      if (!q) return true;
      return `${f.identifier} ${f.ipAddress} ${f.userAgent} ${f.reason}`.toLowerCase().includes(q);
    });
  }, [overview, failedQuery, failedReasonFilter]);

  const filteredAuditLogs = useMemo(() => {
    if (!overview) return [];
    const q = auditQuery.trim().toLowerCase();
    return overview.auditLogs.filter((a) => {
      const sev = a.severity || 'info';
      if (auditSeverityFilter !== 'all' && sev !== auditSeverityFilter) return false;
      if (!q) return true;
      return `${a.action} ${a.actorName} ${a.ipAddress} ${a.targetType} ${a.detail || ''}`.toLowerCase().includes(q);
    });
  }, [overview, auditQuery, auditSeverityFilter]);

  const filteredFinanceTransactions = useMemo(() => {
    if (!finance) return [];
    const q = txSearch.trim().toLowerCase();
    return finance.transactions.filter((item) => {
      if (txTypeFilter === 'credit' && item.type !== 'credit' && item.type !== 'refund') return false;
      if (txTypeFilter === 'debit' && item.type !== 'debit') return false;
      if (txTypeFilter === 'payout' && !(item.gateway || '').startsWith('payout')) return false;
      if (txTypeFilter === 'promo' && item.type !== 'referral_bonus') return false;
      if (!q) return true;
      return `${item.username} ${item.fullName} ${item.description} ${item.gateway || ''} ${item.status}`
        .toLowerCase()
        .includes(q);
    });
  }, [finance, txTypeFilter, txSearch]);

  if (effectivePerms.length === 0) {
    return (
      <div className="p-8 rounded-2xl border border-[#EF4444]/40 bg-white dark:bg-[#141F32] text-center text-sm text-[#EF4444]">
        {lang === 'fa' ? '۴۰۳ — دسترسی فقط برای مدیران سیستم یا کاربران دارای مجوز مدیریت مجاز است.' : '403 — Admin or delegated management access required.'}
      </div>
    );
  }

  const openPermissionsModal = (target: AdminUserSummary) => {
    setPermModalUser(target);
    setPermDraft(Array.isArray(target.adminPermissions) ? [...target.adminPermissions] : []);
  };

  const togglePermDraft = (perm: AdminPermission) => {
    setPermDraft((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  };

  const saveUserPermissions = async () => {
    if (!permModalUser) return;
    setSavingPerms(true);
    try {
      await apiFetch(`/api/v1/admin/users/${permModalUser.id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ permissions: permDraft }),
      });
      notify(
        tr(
          `دسترسی‌های مدیریتی @${permModalUser.username} به‌روزرسانی شد.`,
          `Management permissions updated for @${permModalUser.username}.`,
          `تم تحديث صلاحيات الإدارة لـ @${permModalUser.username}.`
        ),
        'success'
      );
      setPermModalUser(null);
      load();
      if (selectedUserId === permModalUser.id) loadUserDetails(permModalUser.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update permissions', 'error');
    } finally {
      setSavingPerms(false);
    }
  };

  const canManageUsers = hasPerm('users_manage');
  const canManageFinance = hasPerm('finance_manage');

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

  const updateUserPlan = async (userId: string, planId: string) => {
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/plan`, {
        method: 'PATCH',
        body: JSON.stringify({ planId }),
      });
      notify(lang === 'fa' ? 'پلن کاربر تغییر یافت.' : 'User plan updated.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const toggleUserStatus = async (target: AdminUserSummary) => {
    const nextStatus = target.status === 'suspended' ? 'active' : 'suspended';
    try {
      await apiFetch(`/api/v1/admin/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      notify(
        nextStatus === 'suspended'
          ? lang === 'fa'
            ? `حساب @${target.username} تعلیق شد.`
            : `@${target.username} suspended.`
          : lang === 'fa'
          ? `حساب @${target.username} فعال شد.`
          : `@${target.username} activated.`,
        nextStatus === 'suspended' ? 'warning' : 'success'
      );
      load();
      if (selectedUserId === target.id) loadUserDetails(target.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const toggleEmailVerify = async (target: AdminUserSummary) => {
    try {
      await apiFetch(`/api/v1/admin/users/${target.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ emailVerified: !target.emailVerified }),
      });
      notify(lang === 'fa' ? 'وضعیت تأیید حساب به‌روزرسانی شد.' : 'Verification status updated.', 'success');
      load();
      if (selectedUserId === target.id) loadUserDetails(target.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verify update failed', 'error');
    }
  };

  const manageUserTrial = async (userId: string, action: 'grant' | 'extend' | 'revoke', hours = 24) => {
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/trial`, {
        method: 'POST',
        body: JSON.stringify({ action, hours }),
      });
      notify(
        action === 'revoke'
          ? lang === 'fa'
            ? 'تست رایگان کاربر پایان یافت.'
            : 'User trial ended.'
          : lang === 'fa'
          ? `دوره تست ${hours} ساعته فعال/تمدید شد.`
          : `${hours}h free trial granted.`,
        'success'
      );
      load();
      if (selectedUserId === userId) loadUserDetails(userId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Trial update failed', 'error');
    }
  };

  const adjustWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    try {
      await apiFetch(`/api/v1/admin/users/${selectedUserId}/wallet`, {
        method: 'POST',
        body: JSON.stringify({
          type: walletAdjType,
          amountRial: Number(walletAdjAmount),
          description: walletAdjDesc,
        }),
      });
      setWalletAdjDesc('');
      notify(lang === 'fa' ? 'موجودی کیف پول کاربر به‌روزرسانی شد.' : 'User wallet adjusted.', 'success');
      load();
      loadUserDetails(selectedUserId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Wallet adjustment failed', 'error');
    }
  };

  const revokeSessions = async (userId: string) => {
    try {
      const res = await apiFetch<{ revokedCount: number }>(`/api/v1/admin/users/${userId}/revoke-sessions`, {
        method: 'POST',
      });
      notify(
        lang === 'fa' ? `${res.revokedCount} نشست فعال کاربر بسته شد.` : `Revoked ${res.revokedCount} sessions.`,
        'info'
      );
      load();
      if (selectedUserId === userId) loadUserDetails(userId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to revoke sessions', 'error');
    }
  };

  const forceStopStream = async (streamId: string) => {
    try {
      await apiFetch(`/api/v1/admin/streams/${streamId}/force-stop`, { method: 'POST' });
      notify(lang === 'fa' ? 'پخش زنده توسط مدیریت متوقف شد.' : 'Live stream force-stopped.', 'warning');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to stop stream', 'error');
    }
  };

  const unlockSecurityTarget = async (rateKey?: string, clearAll = false) => {
    try {
      const res = await apiFetch<{ cleared: number }>('/api/v1/admin/security/unlock', {
        method: 'POST',
        body: JSON.stringify({ rateKey, clearAll }),
      });
      notify(
        lang === 'fa' ? `${res.cleared} محدودیت ورود رفع شد.` : `Unlocked ${res.cleared} lockout(s).`,
        'success'
      );
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unlock failed', 'error');
    }
  };

  const updatePlanRates = async (planId: string) => {
    const draft = planDrafts[planId];
    if (!draft) return;
    try {
      await apiFetch(`/api/v1/admin/plans/${planId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          priceMonthlyRial: Number(draft.priceMonthlyRial),
          maxDestinations: Number(draft.maxDestinations),
          maxConcurrentStreams: Number(draft.maxConcurrentStreams),
          maxResolution: draft.maxResolution,
          maxBitrateKbps: Number(draft.maxBitrateKbps),
          maxMonthlyHours: Number(draft.maxMonthlyHours),
          maxTrafficGb: Number(draft.maxTrafficGb),
          storageGb: Number(draft.storageGb),
          trialDays: Number(draft.trialDays),
          recordingEnabled: draft.recordingEnabled,
          aiEnabled: draft.aiEnabled,
        }),
      });
      notify(lang === 'fa' ? `تعرفه و نرخ ${draft.nameFa} ذخیره شد.` : `Rates updated for ${draft.nameEn}.`, 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rate update failed', 'error');
    }
  };

  const updatePlanDraft = (planId: string, patch: Partial<SubscriptionPlan>) => {
    setPlanDrafts((prev) => ({
      ...prev,
      [planId]: { ...prev[planId], ...patch },
    }));
  };

  const addPlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/platforms', {
        method: 'POST',
        body: JSON.stringify({ slug, nameFa, nameEn, website, category }),
      });
      setSlug('');
      setNameFa('');
      setNameEn('');
      setWebsite('');
      notify(lang === 'fa' ? 'پلتفرم جدید بدون تغییر سورس اصلی اضافه شد.' : 'Platform added dynamically.', 'success');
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
      notify(lang === 'fa' ? 'تنظیمات سیستم ذخیره شد.' : 'System settings saved.', 'success');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Settings error', 'error');
    }
  };

  const toggleAiModel = async (key: keyof SystemSettings['aiModels'], checked: boolean) => {
    if (!overview) return;
    await toggleSetting({
      aiModels: {
        ...overview.systemSettings.aiModels,
        [key]: checked,
      },
    });
  };

  const evaluateAlertRules = async () => {
    setEvaluatingRules(true);
    try {
      const res = await apiFetch<{
        triggeredCount: number;
        alertRules: AdminAlertRule[];
        alertIncidents: AdminAlertIncident[];
      }>('/api/v1/admin/alert-rules/evaluate', { method: 'POST' });
      setOverview((prev) =>
        prev ? { ...prev, alertRules: res.alertRules, alertIncidents: res.alertIncidents } : prev
      );
      notify(
        res.triggeredCount > 0
          ? tr(
              `${res.triggeredCount} قانون هشدار فعال شد و رخداد جدید ثبت گردید.`,
              `${res.triggeredCount} alert rule(s) triggered.`,
              `تم تفعيل ${res.triggeredCount} قاعدة تنبيه.`
            )
          : tr(
              'ارزیابی انجام شد: تمام شاخص‌ها در محدوده ایمن هستند.',
              'Evaluation complete: all monitored metrics are within threshold.',
              'تم الفحص: جميع المؤشرات ضمن النطاق الآمن.'
            ),
        res.triggeredCount > 0 ? 'warning' : 'success'
      );
      if (res.triggeredCount > 0) load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Evaluation failed', 'error');
    } finally {
      setEvaluatingRules(false);
    }
  };

  const addAlertRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ alertRules: AdminAlertRule[] }>('/api/v1/admin/alert-rules', {
        method: 'POST',
        body: JSON.stringify({
          nameFa: newRuleNameFa,
          nameEn: newRuleNameEn,
          metric: newRuleMetric,
          threshold: Number(newRuleThreshold),
          autoAction: newRuleAutoAction,
        }),
      });
      setOverview((prev) => (prev ? { ...prev, alertRules: res.alertRules } : prev));
      const rDrafts: Record<string, { threshold: number; autoAction: AdminAlertRule['autoAction'] }> = {};
      for (const r of res.alertRules) rDrafts[r.id] = { threshold: r.threshold, autoAction: r.autoAction };
      setRuleDrafts(rDrafts);
      setNewRuleNameFa('');
      setNewRuleNameEn('');
      notify(tr('قانون هشدار جدید ثبت شد.', 'Alert rule added.', 'تمت إضافة قاعدة التنبيه.'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rule creation failed', 'error');
    }
  };

  const updateAlertRule = async (
    ruleId: string,
    patch: Partial<Pick<AdminAlertRule, 'enabled' | 'threshold' | 'autoAction'>>
  ) => {
    try {
      const res = await apiFetch<{ alertRules: AdminAlertRule[] }>(`/api/v1/admin/alert-rules/${ruleId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setOverview((prev) => (prev ? { ...prev, alertRules: res.alertRules } : prev));
      const rDrafts: Record<string, { threshold: number; autoAction: AdminAlertRule['autoAction'] }> = {};
      for (const r of res.alertRules) rDrafts[r.id] = { threshold: r.threshold, autoAction: r.autoAction };
      setRuleDrafts(rDrafts);
      notify(tr('قانون هشدار به‌روزرسانی شد.', 'Alert rule updated.', 'تم تحديث قاعدة التنبيه.'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rule update failed', 'error');
    }
  };

  const deleteAlertRule = async (ruleId: string) => {
    try {
      const res = await apiFetch<{ alertRules: AdminAlertRule[] }>(`/api/v1/admin/alert-rules/${ruleId}`, {
        method: 'DELETE',
      });
      setOverview((prev) => (prev ? { ...prev, alertRules: res.alertRules } : prev));
      notify(tr('قانون هشدار حذف شد.', 'Alert rule deleted.', 'تم حذف قاعدة التنبيه.'), 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const acknowledgeIncident = async (incidentId: string) => {
    try {
      const res = await apiFetch<{ alertIncidents: AdminAlertIncident[] }>(
        `/api/v1/admin/alerts/${incidentId}/acknowledge`,
        { method: 'POST' }
      );
      setOverview((prev) => (prev ? { ...prev, alertIncidents: res.alertIncidents } : prev));
      notify(tr('رخداد هشدار بررسی و تأیید شد.', 'Incident acknowledged.', 'تم تأكيد التنبيه.'), 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Acknowledge failed', 'error');
    }
  };

  const processPayout = async (payoutId: string, action: 'approve' | 'reject') => {
    try {
      await apiFetch(`/api/v1/admin/finance/payouts/${payoutId}`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          referenceCode: payoutRefs[payoutId] || '',
          adminNote: payoutNotes[payoutId] || '',
        }),
      });
      notify(
        action === 'approve'
          ? tr('تسویه شبا تأیید و ثبت شد.', 'Payout approved and marked paid.', 'تمت الموافقة على السحب.')
          : tr('درخواست تسویه رد شد و مبلغ به کیف پول کاربر بازگشت.', 'Payout rejected and refunded to user wallet.', 'تم رفض السحب واسترداد المبلغ.'),
        action === 'approve' ? 'success' : 'warning'
      );
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Payout processing failed', 'error');
    }
  };

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/finance/promos', {
        method: 'POST',
        body: JSON.stringify({
          code: newPromoCode,
          type: newPromoType,
          bonusRial: newPromoType === 'wallet_gift' ? Number(newPromoBonusRial) : 0,
          discountPercent: newPromoType === 'plan_discount' ? Number(newPromoDiscountPercent) : 0,
          maxUses: Number(newPromoMaxUses),
          validDays: Number(newPromoValidDays),
        }),
      });
      setNewPromoCode('');
      notify(tr('کد تخفیف / هدیه ایجاد شد.', 'Promo code created.', 'تم إنشاء الرمز.'), 'success');
      loadFinance();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Promo creation failed', 'error');
    }
  };

  const togglePromoActive = async (promoId: string, active: boolean) => {
    try {
      await apiFetch(`/api/v1/admin/finance/promos/${promoId}`, {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      });
      loadFinance();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update promo', 'error');
    }
  };

  const deletePromo = async (promoId: string) => {
    try {
      await apiFetch(`/api/v1/admin/finance/promos/${promoId}`, { method: 'DELETE' });
      notify(tr('کد حذف شد.', 'Promo code deleted.', 'تم الحذف.'), 'info');
      loadFinance();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete promo', 'error');
    }
  };

  const exportAdminFinanceCsv = () => {
    const csvEscape = (v: string | number) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = ['ID', 'Username', 'Full Name', 'Type', 'Gateway', 'Status', 'Amount (IRR)', 'Description', 'Created At'];
    const rows = filteredFinanceTransactions.map((t) => [
      t.id,
      t.username,
      t.fullName,
      t.type,
      t.gateway || 'wallet',
      t.status,
      t.type === 'debit' ? -t.amountRial : t.amountRial,
      t.description,
      t.createdAt,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-admin-finance-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportBackup = async () => {
    const data = await apiFetch('/api/v1/admin/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-stream-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeTrialCount = overview ? overview.users.filter((u) => u.isTrialActive).length : 0;
  const suspendedCount = overview ? overview.users.filter((u) => u.status === 'suspended').length : 0;
  const openIncidentsCount = overview?.alertIncidents
    ? overview.alertIncidents.filter((i) => !i.acknowledged).length
    : 0;
  const pendingPayoutsCount = finance?.summary.pendingPayoutsCount || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'پنل مدیریت جامع سیستم (Kasit Admin)' : 'System Administration & Oversight Console'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'نظارت آنی بر تمام کاربران، وضعیت دسترسی، تست رایگان ۱ روزه، مدیریت نرخ تعرفه‌ها و رصد تلاش‌های ورود ناموفق.'
              : 'Real-time oversight across all user accounts, 1-day trial provisioning, rate management, and failed-login security monitoring.'}
          </p>
          {!isFullAdmin && (
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#0284C7] dark:text-[#38BDF8] text-xs font-semibold">
              <KeyRound className="w-3.5 h-3.5" />
              <span>
                {tr(
                  `مدیر تفویض‌شده: ${effectivePerms.length} بخش مدیریتی فعال`,
                  `Delegated Manager: ${effectivePerms.length} active permission scopes`,
                  `مدير مفوّض: ${effectivePerms.length} صلاحيات نشطة`
                )}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'fa' ? 'به‌روزرسانی' : 'Refresh'}</span>
          </button>
          {isFullAdmin && (
            <button
              type="button"
              onClick={exportBackup}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'fa' ? 'پشتیبان‌گیری (بدون کلیدها)' : 'Export Redacted Backup'}</span>
            </button>
          )}
        </div>
      </div>

      {overview && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">Host CPU / RAM</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                {overview.hostMetrics.cpuPercent}% / {overview.hostMetrics.ramPercent}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'کل کاربران / تعلیق‌شده' : 'Users / Suspended'}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                {overview.users.length}{' '}
                <span className={suspendedCount > 0 ? 'text-[#EF4444]' : 'text-slate-400'}>
                  / {suspendedCount}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'تست رایگان ۱ روزه فعال' : 'Active Free Trials'}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#22C6A3]">
                {activeTrialCount}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'پخش زنده / کل استریم‌ها' : 'Live / Total Streams'}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
                {overview.streamsSummary.live} / {overview.streamsSummary.total}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'ورود ناموفق / قفل فعال' : 'Failed Logins / Locks'}</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                <span className={overview.failedLogins.length > 0 ? 'text-amber-500' : ''}>
                  {overview.failedLogins.length}
                </span>{' '}
                /{' '}
                <span className={overview.activeLockouts.length > 0 ? 'text-[#EF4444]' : 'text-slate-400'}>
                  {overview.activeLockouts.length}
                </span>
              </div>
            </div>
          </div>

          {overview.diagnostics && (
            <DiagnosticsWidget
              diagnostics={overview.diagnostics}
              lang={lang}
              refreshing={diagnosticsRefreshing}
              onRefresh={refreshDiagnostics}
            />
          )}

          {/* Section Switcher */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#141F32] border border-slate-200 dark:border-[#23334E] w-fit">
            {(
              [
                { id: 'users', icon: Users, fa: 'رصد و مدیریت کاربران', en: 'User Oversight' },
                { id: 'security', icon: ShieldAlert, fa: 'ورودهای ناموفق و امنیت', en: 'Security & Failed Logins' },
                { id: 'rates', icon: DollarSign, fa: 'مدیریت نرخ و تست ۱ روزه', en: 'Rates & Trial Pricing' },
                {
                  id: 'finance',
                  icon: Wallet,
                  fa: pendingPayoutsCount > 0 ? `پنل جامع مالی و تسویه (${pendingPayoutsCount})` : 'پنل جامع مالی و تسویه',
                  en: pendingPayoutsCount > 0 ? `Finance & Settlements (${pendingPayoutsCount})` : 'Finance & Settlements',
                },
                { id: 'system', icon: Server, fa: 'سیستم، گره‌ها و پلتفرم‌ها', en: 'System & Nodes' },
              ] as const
            )
              .filter((tab) => allowedTabs.includes(tab.id))
              .map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      activeTab === tab.id
                        ? 'bg-white dark:bg-[#0B1220] text-[#0D9488] dark:text-[#22C6A3] shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{lang === 'fa' ? tab.fa : tab.en}</span>
                  </button>
                );
              })}
          </div>

          {/* ==================== TAB 1: USER OVERSIGHT & LIVE STREAMS ==================== */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#22C6A3]" />
                    <span>
                      {lang === 'fa'
                        ? `تمامی حساب‌های ثبت‌نام‌شده (${filteredUsers.length})`
                        : `All Registered Accounts (${filteredUsers.length})`}
                    </span>
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                      <input
                        type="text"
                        value={userQuery}
                        onChange={(e) => setUserQuery(e.target.value)}
                        placeholder={lang === 'fa' ? 'جست‌وجوی نام، ایمیل، موبایل...' : 'Search username, email...'}
                        className="ps-8 pe-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs w-56"
                      />
                    </div>
                    <select
                      value={userFilter}
                      onChange={(e) => setUserFilter(e.target.value as typeof userFilter)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                    >
                      <option value="all">{lang === 'fa' ? 'همه حساب‌ها' : 'All Accounts'}</option>
                      <option value="active">{lang === 'fa' ? 'فعال' : 'Active Only'}</option>
                      <option value="suspended">{lang === 'fa' ? 'تعلیق‌شده' : 'Suspended'}</option>
                      <option value="trial">{lang === 'fa' ? 'دارای تست ۱ روزه فعال' : 'Active 1-Day Trial'}</option>
                      <option value="admins">{lang === 'fa' ? 'مدیران' : 'Admins'}</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                      <tr>
                        <th className="text-start py-2.5">{lang === 'fa' ? 'کاربر' : 'User'}</th>
                        <th className="text-start py-2.5">{lang === 'fa' ? 'وضعیت و تأیید' : 'Status'}</th>
                        <th className="text-start py-2.5">{lang === 'fa' ? 'نقش RBAC' : 'Role'}</th>
                        <th className="text-start py-2.5">{lang === 'fa' ? 'پلن' : 'Plan'}</th>
                        <th className="text-start py-2.5">{lang === 'fa' ? 'تست رایگان ۱ روزه' : '1-Day Trial'}</th>
                        <th className="text-start py-2.5">{lang === 'fa' ? 'فعالیت / کیف پول' : 'Activity & Wallet'}</th>
                        <th className="text-end py-2.5">{lang === 'fa' ? 'کنترل فوری' : 'Instant Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                      {filteredUsers.map((u) => {
                        const isSelf = u.id === user?.id;
                        const isSuspended = u.status === 'suspended';
                        const isTargetAdminRole = u.role === UserRole.SuperAdmin || u.role === UserRole.Admin;
                        const rowProtected = !isFullAdmin && isTargetAdminRole;
                        const rowCanManage = canManageUsers && !rowProtected;
                        const delegatedCount = !isTargetAdminRole ? (u.adminPermissions?.length || 0) : 0;
                        return (
                          <tr key={u.id} className={isSuspended ? 'bg-[#EF4444]/5' : ''}>
                            <td className="py-3 align-top">
                              <div className="font-bold text-slate-900 dark:text-[#EEF4FF]">
                                {u.fullName}{' '}
                                <span className="font-mono text-[#0D9488] dark:text-[#22C6A3]">@{u.username}</span>
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {u.email || u.phone || '—'}
                              </div>
                              <div className="font-mono text-[10px] text-slate-400 mt-0.5 tabular-nums">
                                {lang === 'fa' ? 'آخرین ورود:' : 'Last login:'}{' '}
                                {u.lastLoginAt ? formatDateTime(u.lastLoginAt, lang) : '—'}
                              </div>
                            </td>

                            <td className="py-3 align-top space-y-1.5">
                              <div>
                                <button
                                  type="button"
                                  disabled={isSelf || !rowCanManage}
                                  onClick={() => toggleUserStatus(u)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                    isSuspended
                                      ? 'border-[#EF4444]/50 text-[#EF4444] hover:bg-[#EF4444]/10'
                                      : 'border-[#22C55E]/40 text-[#16A34A] dark:text-[#22C55E] hover:bg-[#22C55E]/10'
                                  } disabled:opacity-50`}
                                >
                                  {isSuspended ? <Lock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                                  <span>
                                    {isSuspended
                                      ? lang === 'fa'
                                        ? 'تعلیق‌شده (فعال‌سازی)'
                                        : 'Suspended (Activate)'
                                      : lang === 'fa'
                                      ? 'فعال (تعلیق)'
                                      : 'Active (Suspend)'}
                                  </span>
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={!rowCanManage}
                                onClick={() => toggleEmailVerify(u)}
                                className={`text-[11px] underline disabled:opacity-50 disabled:no-underline ${
                                  u.emailVerified ? 'text-[#22C6A3]' : 'text-amber-500'
                                }`}
                              >
                                {u.emailVerified
                                  ? lang === 'fa'
                                    ? 'ایمیل تأییدشده'
                                    : 'Verified'
                                  : lang === 'fa'
                                  ? 'تأییدنشده (تأیید فوری)'
                                  : 'Unverified (Verify)'}
                              </button>
                            </td>

                            <td className="py-3 align-top space-y-1">
                              <select
                                value={u.role}
                                disabled={isSelf || !isFullAdmin}
                                onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono text-[11px] disabled:opacity-60"
                              >
                                {Object.values(UserRole).map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                              {delegatedCount > 0 && (
                                <div className="font-mono text-[10px] text-[#0284C7] dark:text-[#38BDF8]">
                                  {tr(
                                    `تفویض: ${delegatedCount} دسترسی`,
                                    `Delegated: ${delegatedCount} scopes`,
                                    `مفوّض: ${delegatedCount}`
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 align-top">
                              <select
                                value={u.planId}
                                disabled={!rowCanManage}
                                onChange={(e) => updateUserPlan(u.id, e.target.value)}
                                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono text-[11px] disabled:opacity-60"
                              >
                                {overview.plans.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {lang === 'fa' ? p.nameFa : p.nameEn}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="py-3 align-top space-y-1">
                              <div className="font-mono text-[11px] tabular-nums">
                                {u.isTrialActive ? (
                                  <span className="text-[#22C6A3] font-semibold">
                                    {formatTrialRemaining(u.trialExpiresAt, lang)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">
                                    {u.trialExpiresAt
                                      ? lang === 'fa'
                                        ? 'منقضی‌شده'
                                        : 'Expired'
                                      : lang === 'fa'
                                      ? 'ندارد'
                                      : 'None'}
                                  </span>
                                )}
                              </div>
                              {rowCanManage && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => manageUserTrial(u.id, u.isTrialActive ? 'extend' : 'grant', 24)}
                                    className="px-1.5 py-0.5 rounded border border-[#22C6A3]/50 text-[#0D9488] dark:text-[#22C6A3] text-[10px] font-mono"
                                  >
                                    +24h
                                  </button>
                                  {u.isTrialActive && (
                                    <button
                                      type="button"
                                      onClick={() => manageUserTrial(u.id, 'revoke')}
                                      className="px-1.5 py-0.5 rounded border border-amber-500/50 text-amber-500 text-[10px] font-mono"
                                    >
                                      {lang === 'fa' ? 'پایان' : 'End'}
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 align-top font-mono text-[11px] tabular-nums space-y-0.5">
                              <div>
                                {u.liveStreamsCount > 0 && (
                                  <span className="text-[#22C55E] font-bold">LIVE {u.liveStreamsCount} · </span>
                                )}
                                {u.streamsCount} str · {u.destinationsCount} dst · {u.activeSessionsCount} ses
                              </div>
                              <div className="text-slate-500">
                                {formatMoney(u.walletBalanceRial, currency, lang, overview.systemSettings.usdToRialRate)}
                              </div>
                              {u.failedLoginCount > 0 && (
                                <div className="text-[#EF4444]">
                                  {u.failedLoginCount} {lang === 'fa' ? 'خطای ورود' : 'failed logins'}
                                </div>
                              )}
                            </td>

                            <td className="py-3 align-top text-end">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {isFullAdmin && !isTargetAdminRole && (
                                  <button
                                    type="button"
                                    onClick={() => openPermissionsModal(u)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                                      delegatedCount > 0
                                        ? 'border-[#38BDF8]/60 bg-[#38BDF8]/10 text-[#0284C7] dark:text-[#38BDF8]'
                                        : 'border-slate-300 dark:border-[#23334E] hover:border-[#22C6A3]'
                                    }`}
                                  >
                                    <KeyRound className="w-3 h-3" />
                                    <span>{tr('دسترسی مدیریت', 'Admin Scopes', 'الصلاحيات')}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => loadUserDetails(u.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#23334E] hover:border-[#38BDF8] text-[11px] font-semibold"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>{lang === 'fa' ? 'جزئیات و کیف پول' : 'Inspect'}</span>
                                </button>
                                {rowCanManage && (
                                  <button
                                    type="button"
                                    disabled={u.activeSessionsCount === 0}
                                    onClick={() => revokeSessions(u.id)}
                                    title={lang === 'fa' ? 'بستن نشست‌های فعال' : 'Revoke active sessions'}
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-slate-400 hover:text-[#EF4444] disabled:opacity-40"
                                  >
                                    <LogOut className="w-3.5 h-3.5" />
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
              </div>

              {/* Active Live Streams Across All Users */}
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Radio className="w-4 h-4 text-[#22C55E]" />
                    <span>{lang === 'fa' ? 'پخش‌های زنده در حال اجرا (کل سیستم)' : 'System-Wide Active Broadcasts'}</span>
                  </h2>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {overview.liveStreams.length} LIVE
                  </span>
                </div>
                {overview.liveStreams.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    {lang === 'fa' ? 'هم‌اکنون هیچ پخش زنده‌ای در حال اجرا نیست.' : 'No live broadcasts running right now.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                        <tr>
                          <th className="text-start py-2">{lang === 'fa' ? 'عنوان استریم' : 'Stream Title'}</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'مالک' : 'Owner'}</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'پروفایل' : 'Profile'}</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'مقصدها' : 'Outputs'}</th>
                          <th className="text-end py-2">{lang === 'fa' ? 'کنترل اضطراری' : 'Emergency Control'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                        {overview.liveStreams.map((ls) => (
                          <tr key={ls.id}>
                            <td className="py-2.5 font-semibold">{ls.title}</td>
                            <td className="py-2.5 font-mono">@{ls.ownerUsername}</td>
                            <td className="py-2.5 font-mono tabular-nums">
                              {ls.resolution} · {ls.fps}fps · {ls.videoBitrateKbps}K
                            </td>
                            <td className="py-2.5 font-mono tabular-nums">{ls.activeDestinationsCount}</td>
                            <td className="py-2.5 text-end">
                              {canManageUsers ? (
                                <button
                                  type="button"
                                  onClick={() => forceStopStream(ls.id)}
                                  className="px-3 py-1 rounded-lg border border-[#EF4444]/50 text-[#EF4444] text-[11px] font-semibold hover:bg-[#EF4444]/10"
                                >
                                  {lang === 'fa' ? 'توقف اجباری' : 'Force Stop'}
                                </button>
                              ) : (
                                <span className="text-slate-400 text-[11px] font-mono">READ-ONLY</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 2: FAILED LOGINS, AUTOMATED ALERTS & SECURITY AUDIT ==================== */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              {/* Automated Alert Rules & Incident Monitor */}
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold flex items-center gap-2">
                      <BellRing className="w-4 h-4 text-[#38BDF8]" />
                      <span>
                        {tr(
                          'قوانین هشدار خودکار و رخدادهای امنیتی/زیرساختی',
                          'Automated Alert Rules & Incident Monitor',
                          'قواعد التنبيه التلقائية ومراقب الحوادث'
                        )}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tr(
                        `رخدادهای بررسی‌نشده: ${openIncidentsCount} · اقدام خودکار در صورت عبور از آستانه`,
                        `Open unacknowledged incidents: ${openIncidentsCount} · automated response on threshold breach`,
                        `الحوادث المفتوحة: ${openIncidentsCount}`
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={evaluatingRules}
                    onClick={evaluateAlertRules}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${evaluatingRules ? 'animate-spin' : ''}`} />
                    <span>{tr('ارزیابی قوانین همین الان', 'Evaluate Rules Now', 'فحص القواعد الآن')}</span>
                  </button>
                </div>

                {/* Recent Incidents */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-500">
                    {tr('رخدادهای ثبت‌شده اخیر', 'Recorded Alert Incidents', 'الحوادث المسجلة')}
                  </div>
                  {!overview.alertIncidents || overview.alertIncidents.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3 border-y border-slate-100 dark:border-[#23334E]">
                      {tr('تاکنون هیچ رخداد عبور از آستانه ثبت نشده است.', 'No alert threshold breaches recorded yet.', 'لا توجد حوادث مسجلة.')}
                    </p>
                  ) : (
                    <div className="overflow-x-auto max-h-60 overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                          <tr>
                            <th className="text-start py-2">{tr('سطح', 'Severity', 'الخطورة')}</th>
                            <th className="text-start py-2">{tr('قانون', 'Rule', 'القاعدة')}</th>
                            <th className="text-start py-2">{tr('مقدار / آستانه', 'Observed / Limit', 'القيمة / الحد')}</th>
                            <th className="text-start py-2">{tr('اقدام خودکار', 'Action Taken', 'الإجراء')}</th>
                            <th className="text-start py-2">{tr('زمان', 'Time', 'الوقت')}</th>
                            <th className="text-end py-2">{tr('وضعیت', 'Ack', 'تأكيد')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#23334E] font-mono">
                          {overview.alertIncidents.map((inc) => (
                            <tr key={inc.id}>
                              <td className={`py-2 font-bold ${inc.severity === 'critical' ? 'text-[#EF4444]' : 'text-amber-500'}`}>
                                {inc.severity}
                              </td>
                              <td className="py-2 font-sans font-semibold">{inc.ruleName}</td>
                              <td className="py-2 tabular-nums">
                                {inc.observedValue} / {inc.threshold}
                              </td>
                              <td className="py-2 text-slate-500">{inc.actionTaken}</td>
                              <td className="py-2 text-slate-500 tabular-nums">{formatDateTime(inc.createdAt, lang)}</td>
                              <td className="py-2 text-end font-sans">
                                {inc.acknowledged ? (
                                  <span className="text-[#22C55E] font-mono">ACK</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => acknowledgeIncident(inc.id)}
                                    className="px-2.5 py-1 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold"
                                  >
                                    {tr('تأیید بررسی', 'Acknowledge', 'تأكيد')}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Configured Alert Rules Table */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#23334E]">
                  <div className="text-xs font-bold text-slate-500">
                    {tr('پیکربندی قوانین مانیتورینگ و واکنش خودکار', 'Alert Rules Configuration', 'إعداد قواعد المراقبة')}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                        <tr>
                          <th className="text-start py-2">{tr('عنوان قانون', 'Rule Name', 'اسم القاعدة')}</th>
                          <th className="text-start py-2">{tr('شاخص', 'Metric', 'المؤشر')}</th>
                          <th className="text-start py-2">{tr('آستانه', 'Threshold', 'الحد')}</th>
                          <th className="text-start py-2">{tr('واکنش خودکار', 'Auto Action', 'الإجراء التلقائي')}</th>
                          <th className="text-start py-2">{tr('دفعات / فعال', 'Triggers / Active', 'التكرار / الحالة')}</th>
                          <th className="text-end py-2">{tr('عملیات', 'Actions', 'إجراءات')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                        {(overview.alertRules || []).map((rule) => {
                          const draft = ruleDrafts[rule.id] || {
                            threshold: rule.threshold,
                            autoAction: rule.autoAction,
                          };
                          return (
                            <tr key={rule.id}>
                              <td className="py-2 font-semibold">{lang === 'fa' ? rule.nameFa : rule.nameEn}</td>
                              <td className="py-2 font-mono text-[11px] text-[#38BDF8]">{rule.metric}</td>
                              <td className="py-2">
                                <input
                                  type="number"
                                  min={1}
                                  max={10000}
                                  value={draft.threshold}
                                  onChange={(e) =>
                                    setRuleDrafts((prev) => ({
                                      ...prev,
                                      [rule.id]: { ...draft, threshold: Number(e.target.value) },
                                    }))
                                  }
                                  className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                                />
                              </td>
                              <td className="py-2">
                                <select
                                  value={draft.autoAction}
                                  onChange={(e) =>
                                    setRuleDrafts((prev) => ({
                                      ...prev,
                                      [rule.id]: {
                                        ...draft,
                                        autoAction: e.target.value as AdminAlertRule['autoAction'],
                                      },
                                    }))
                                  }
                                  className="px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono text-[11px]"
                                >
                                  <option value="notify_only">notify_only</option>
                                  <option value="enable_maintenance">enable_maintenance</option>
                                  <option value="lock_top_ip">lock_top_ip</option>
                                </select>
                              </td>
                              <td className="py-2 font-mono tabular-nums">
                                <div className="flex items-center gap-2">
                                  <span>{rule.triggerCount}x</span>
                                  <input
                                    type="checkbox"
                                    checked={rule.enabled}
                                    onChange={(e) => updateAlertRule(rule.id, { enabled: e.target.checked })}
                                    className="accent-[#22C6A3]"
                                  />
                                </div>
                              </td>
                              <td className="py-2 text-end">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateAlertRule(rule.id, {
                                        threshold: draft.threshold,
                                        autoAction: draft.autoAction,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                                  >
                                    {tr('ذخیره', 'Save', 'حفظ')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteAlertRule(rule.id)}
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-[#EF4444] hover:border-[#EF4444]"
                                    aria-label="Delete rule"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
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

                {/* Add New Alert Rule Inline Form */}
                <form
                  onSubmit={addAlertRule}
                  className="pt-3 border-t border-slate-200 dark:border-[#23334E] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs"
                >
                  <input
                    type="text"
                    value={newRuleNameFa}
                    onChange={(e) => setNewRuleNameFa(e.target.value)}
                    placeholder={tr('نام فارسی قانون', 'Persian Rule Name', 'الاسم بالفارسية')}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                  />
                  <input
                    type="text"
                    required
                    value={newRuleNameEn}
                    onChange={(e) => setNewRuleNameEn(e.target.value)}
                    placeholder={tr('نام انگلیسی قانون', 'English Rule Name', 'Rule Name (EN)')}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                  />
                  <select
                    value={newRuleMetric}
                    onChange={(e) => setNewRuleMetric(e.target.value as AdminAlertRule['metric'])}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                  >
                    <option value="host_cpu_percent">host_cpu_percent</option>
                    <option value="host_ram_percent">host_ram_percent</option>
                    <option value="disk_usage_percent">disk_usage_percent</option>
                    <option value="failed_logins_15m">failed_logins_15m</option>
                    <option value="offline_media_nodes">offline_media_nodes</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    required
                    value={newRuleThreshold}
                    onChange={(e) => setNewRuleThreshold(Number(e.target.value))}
                    placeholder="Threshold"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                  />
                  <select
                    value={newRuleAutoAction}
                    onChange={(e) => setNewRuleAutoAction(e.target.value as AdminAlertRule['autoAction'])}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                  >
                    <option value="notify_only">notify_only</option>
                    <option value="enable_maintenance">enable_maintenance</option>
                    <option value="lock_top_ip">lock_top_ip</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{tr('افزودن قانون', 'Add Rule', 'إضافة قاعدة')}</span>
                  </button>
                </form>
              </div>

              {/* Active Brute-Force Rate Lockouts */}
              {overview.activeLockouts.length > 0 && (
                <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/5 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#EF4444]">
                      <AlertTriangle className="w-4 h-4" />
                      <span>
                        {lang === 'fa'
                          ? `هشدار امنیتی: ${overview.activeLockouts.length} آی‌پی/حساب موقتاً قفل شده‌اند`
                          : `Active Brute-Force Lockouts (${overview.activeLockouts.length})`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => unlockSecurityTarget(undefined, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EF4444]/50 text-[#EF4444] text-xs font-semibold"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'رفع قفل همه' : 'Clear All Lockouts'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                    {overview.activeLockouts.map((lock) => (
                      <div
                        key={lock.rateKey}
                        className="p-3 rounded-xl border border-[#EF4444]/30 bg-white dark:bg-[#0B1220] flex items-center justify-between gap-3"
                      >
                        <div className="font-mono space-y-0.5">
                          <div className="font-bold">
                            {lock.ipAddress} · {lock.identifier || '(empty)'}
                          </div>
                          <div className="text-slate-500 tabular-nums">
                            {lock.count} attempts · until {formatDateTime(lock.lockedUntil, lang)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => unlockSecurityTarget(lock.rateKey)}
                          className="px-2.5 py-1 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold"
                        >
                          {lang === 'fa' ? 'رفع قفل' : 'Unlock'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Failed Login Attempts Monitor */}
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                    <span>
                      {lang === 'fa'
                        ? `نظارت بر تلاش‌های ورود ناموفق (${filteredFailedLogins.length})`
                        : `Failed Login Attempts Monitor (${filteredFailedLogins.length})`}
                    </span>
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={failedQuery}
                      onChange={(e) => setFailedQuery(e.target.value)}
                      placeholder={lang === 'fa' ? 'فیلتر با IP یا نام کاربری...' : 'Filter IP or identifier...'}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
                    />
                    <select
                      value={failedReasonFilter}
                      onChange={(e) => setFailedReasonFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                    >
                      <option value="all">{lang === 'fa' ? 'همه دلایل' : 'All Reasons'}</option>
                      <option value="invalid_credentials">{lang === 'fa' ? 'رمز یا نام اشتباه' : 'Invalid Credentials'}</option>
                      <option value="rate_limited">{lang === 'fa' ? 'مسدودسازی موقت (Rate Limit)' : 'Rate Limited'}</option>
                      <option value="account_suspended">{lang === 'fa' ? 'حساب تعلیق‌شده' : 'Account Suspended'}</option>
                      <option value="invalid_otp">{lang === 'fa' ? 'کد 2FA نامعتبر' : 'Invalid 2FA OTP'}</option>
                    </select>
                  </div>
                </div>

                {filteredFailedLogins.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    {lang === 'fa' ? 'هیچ تلاش ورود ناموفقی ثبت نشده است.' : 'No failed login attempts recorded.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                        <tr>
                          <th className="text-start py-2">{lang === 'fa' ? 'شناسه هدف' : 'Identifier'}</th>
                          <th className="text-start py-2">IP</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'دلیل خطا' : 'Reason'}</th>
                          <th className="text-start py-2">{lang === 'fa' ? 'تعداد / قفل' : 'Count / Lock'}</th>
                          <th className="text-start py-2">User-Agent</th>
                          <th className="text-end py-2">{lang === 'fa' ? 'زمان' : 'Time'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#23334E] font-mono">
                        {filteredFailedLogins.map((f) => (
                          <tr key={f.id}>
                            <td className="py-2 font-semibold">{f.identifier}</td>
                            <td className="py-2 text-[#38BDF8]">{f.ipAddress}</td>
                            <td className="py-2">
                              <span
                                className={
                                  f.reason === 'rate_limited' || f.reason === 'account_suspended'
                                    ? 'text-[#EF4444]'
                                    : 'text-amber-500'
                                }
                              >
                                {f.reason}
                              </span>
                            </td>
                            <td className="py-2 tabular-nums">
                              #{f.attemptCount} {f.isLocked ? '· LOCKED' : ''}
                            </td>
                            <td className="py-2 text-[11px] text-slate-500 max-w-xs truncate">
                              {f.userAgent || '—'}
                            </td>
                            <td className="py-2 text-end text-slate-500 tabular-nums">
                              {formatDateTime(f.createdAt, lang)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Advanced Filterable Audit Log */}
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#22C6A3]" />
                    <span>
                      {lang === 'fa'
                        ? `لاگ‌گیری پیشرفته و ممیزی امنیتی (${filteredAuditLogs.length})`
                        : `Advanced Security Audit Log (${filteredAuditLogs.length})`}
                    </span>
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={auditQuery}
                      onChange={(e) => setAuditQuery(e.target.value)}
                      placeholder={lang === 'fa' ? 'جست‌وجوی رویداد، عامل، IP...' : 'Search action, actor, IP...'}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
                    />
                    <select
                      value={auditSeverityFilter}
                      onChange={(e) => setAuditSeverityFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                    >
                      <option value="all">{lang === 'fa' ? 'همه سطوح' : 'All Severities'}</option>
                      <option value="info">info</option>
                      <option value="warning">warning</option>
                      <option value="critical">critical</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                      <tr>
                        <th className="text-start py-2">{lang === 'fa' ? 'سطح' : 'Severity'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'عملیات' : 'Action'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'عامل' : 'Actor'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'جزئیات' : 'Detail'}</th>
                        <th className="text-start py-2">IP</th>
                        <th className="text-end py-2">{lang === 'fa' ? 'زمان' : 'Time'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#23334E] font-mono">
                      {filteredAuditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2">
                            <span
                              className={
                                log.severity === 'critical'
                                  ? 'text-[#EF4444] font-bold'
                                  : log.severity === 'warning'
                                  ? 'text-amber-500 font-semibold'
                                  : 'text-[#22C6A3]'
                              }
                            >
                              {log.severity || 'info'}
                            </span>
                          </td>
                          <td className="py-2 font-semibold">{log.action}</td>
                          <td className="py-2">{log.actorName}</td>
                          <td className="py-2 text-slate-500">{log.detail || `${log.targetType}:${log.targetId.slice(0, 8)}`}</td>
                          <td className="py-2 text-[#38BDF8]">{log.ipAddress}</td>
                          <td className="py-2 text-end text-slate-500 tabular-nums">
                            {formatDateTime(log.createdAt, lang)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: RATE & 1-DAY TRIAL MANAGEMENT ==================== */}
          {activeTab === 'rates' && (
            <div className="space-y-6">
              {/* Global 1-Day Trial & Currency Rate Config */}
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#22C6A3]" />
                    <span>{lang === 'fa' ? 'تنظیمات تست رایگان هر کاربر (۱ روز) و نرخ تبدیل ارز' : 'Global 1-Day Trial & Currency Rate'}</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-500 mb-1">
                      {lang === 'fa' ? 'مدت تست رایگان اولیه برای هر کاربر (ساعت — پیش‌فرض ۲۴)' : 'Default Free Trial Hours (24 = 1 day)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={720}
                      value={trialHoursInput}
                      onChange={(e) => setTrialHoursInput(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">
                      {lang === 'fa' ? 'سطح دسترسی در مدت تست ۱ روزه' : 'Trial Tier Access Level'}
                    </label>
                    <select
                      value={trialPlanInput}
                      onChange={(e) => setTrialPlanInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                    >
                      {overview.plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {lang === 'fa' ? p.nameFa : p.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">
                      {lang === 'fa' ? 'نرخ تبدیل نمایش دلار به ریال (IRR/USD)' : 'Display USD Conversion Rate (IRR)'}
                    </label>
                    <input
                      type="number"
                      min={10000}
                      max={100000000}
                      step={10000}
                      value={usdRateInput}
                      onChange={(e) => setUsdRateInput(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    toggleSetting({
                      freeTrialHours: trialHoursInput,
                      defaultTrialPlanId: trialPlanInput,
                      usdToRialRate: usdRateInput,
                    })
                  }
                  className="px-5 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                >
                  {lang === 'fa' ? 'ذخیره تنظیمات تست و نرخ ارز' : 'Save Trial & Conversion Rates'}
                </button>
              </div>

              {/* Pay-As-You-Go (PAYG) Unit Rates Config */}
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-[#22C6A3]" />
                      <span>
                        {tr(
                          'نرخ تعرفه مصرفی (Pay-As-You-Go / کسر خودکار از کیف پول)',
                          'Pay-As-You-Go (PAYG) Wallet Unit Rates',
                          'أسعار الدفع حسب الاستخدام (PAYG)'
                        )}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tr(
                        'محاسبه خودکار هزینه هنگام توقف پخش زنده بر اساس مدت، تعداد مقصد اضافه و ترافیک مصرفی',
                        'Server-side stream metering deducted from creator wallet on broadcast stop',
                        'احتساب تلقائي للتكلفة من المحفظة عند إيقاف البث'
                      )}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={paygRatesDraft.enabled}
                      onChange={(e) => setPaygRatesDraft((p) => ({ ...p, enabled: e.target.checked }))}
                      className="accent-[#22C6A3]"
                    />
                    <span>{tr('فعال‌سازی حالت PAYG برای کاربران', 'Enable PAYG Mode', 'تفعيل وضع PAYG')}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-500 mb-1">
                      {tr('نرخ پایه هر ساعت پخش زنده (ریال)', 'Base Stream Rate / Hour (IRR)', 'السعر الأساسي لكل ساعة بث')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={paygRatesDraft.rialPerStreamHour}
                      onChange={(e) =>
                        setPaygRatesDraft((p) => ({ ...p, rialPerStreamHour: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                    <div className="mt-1 text-[11px] font-mono text-slate-400">
                      {formatMoney(paygRatesDraft.rialPerStreamHour, 'toman', lang, usdRateInput)}
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">
                      {tr('هر مقصد خروجی اضافه در ساعت (ریال)', 'Extra Output Destination / Hour (IRR)', 'كل وجهة إضافية / ساعة')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={paygRatesDraft.rialPerExtraDestinationHour}
                      onChange={(e) =>
                        setPaygRatesDraft((p) => ({ ...p, rialPerExtraDestinationHour: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                    <div className="mt-1 text-[11px] font-mono text-slate-400">
                      {formatMoney(paygRatesDraft.rialPerExtraDestinationHour, 'toman', lang, usdRateInput)}
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">
                      {tr('نرخ هر گیگابایت ترافیک مصرفی (ریال)', 'Traffic Rate / GB (IRR)', 'سعر كل غيغابايت')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={paygRatesDraft.rialPerGbTraffic}
                      onChange={(e) =>
                        setPaygRatesDraft((p) => ({ ...p, rialPerGbTraffic: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                    />
                    <div className="mt-1 text-[11px] font-mono text-slate-400">
                      {formatMoney(paygRatesDraft.rialPerGbTraffic, 'toman', lang, usdRateInput)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleSetting({ paygRates: paygRatesDraft })}
                  className="px-5 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                >
                  {tr('ذخیره نرخ‌های مصرفی PAYG', 'Save PAYG Unit Rates', 'حفظ أسعار PAYG')}
                </button>
              </div>

              {/* Subscription Plan Rates Matrix */}
              <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#38BDF8]" />
                  <span>{lang === 'fa' ? 'مدیریت نرخ تعرفه‌ها و سهمیه‌های پلن‌ها (ذخیره آنی در سراسر سایت)' : 'Plan Rates & Quota Matrix'}</span>
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                      <tr>
                        <th className="text-start py-2">{lang === 'fa' ? 'پلن' : 'Plan'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'تعرفه ماهانه (ریال)' : 'Monthly Price (IRR)'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'مقصدها' : 'Dest'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'هم‌زمان' : 'Conc'}</th>
                        <th className="text-start py-2">{lang === 'fa' ? 'کیفیت' : 'Max Res'}</th>
                        <th className="text-start py-2">Bitrate</th>
                        <th className="text-start py-2">Traffic / GB</th>
                        <th className="text-start py-2">Storage / GB</th>
                        <th className="text-start py-2">REC / AI</th>
                        <th className="text-end py-2">{lang === 'fa' ? 'ذخیره' : 'Apply'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                      {overview.plans.map((p) => {
                        const d = planDrafts[p.id] || p;
                        return (
                          <tr key={p.id}>
                            <td className="py-2.5">
                              <div className="font-bold">{lang === 'fa' ? p.nameFa : p.nameEn}</div>
                              <div className="font-mono text-[10px] text-slate-500">{p.code}</div>
                            </td>
                            <td className="py-2.5 space-y-1">
                              <input
                                type="number"
                                min={0}
                                step={100000}
                                value={d.priceMonthlyRial}
                                onChange={(e) => updatePlanDraft(p.id, { priceMonthlyRial: Number(e.target.value) })}
                                className="w-32 px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                              <div className="text-[10px] text-slate-400 font-mono">
                                {formatMoney(d.priceMonthlyRial, 'toman', lang, usdRateInput)}
                              </div>
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={1}
                                value={d.maxDestinations}
                                onChange={(e) => updatePlanDraft(p.id, { maxDestinations: Number(e.target.value) })}
                                className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={1}
                                value={d.maxConcurrentStreams}
                                onChange={(e) => updatePlanDraft(p.id, { maxConcurrentStreams: Number(e.target.value) })}
                                className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5">
                              <select
                                value={d.maxResolution}
                                onChange={(e) => updatePlanDraft(p.id, { maxResolution: e.target.value })}
                                className="px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                              >
                                {['720p', '1080p', '1440p', '2160p'].map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={500}
                                step={500}
                                value={d.maxBitrateKbps}
                                onChange={(e) => updatePlanDraft(p.id, { maxBitrateKbps: Number(e.target.value) })}
                                className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={1}
                                value={d.maxTrafficGb}
                                onChange={(e) => updatePlanDraft(p.id, { maxTrafficGb: Number(e.target.value) })}
                                className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={1}
                                value={d.storageGb}
                                onChange={(e) => updatePlanDraft(p.id, { storageGb: Number(e.target.value) })}
                                className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-2.5 space-y-1">
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={d.recordingEnabled}
                                  onChange={(e) => updatePlanDraft(p.id, { recordingEnabled: e.target.checked })}
                                  className="accent-[#22C6A3]"
                                />
                                <span className="font-mono text-[10px]">REC</span>
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={d.aiEnabled}
                                  onChange={(e) => updatePlanDraft(p.id, { aiEnabled: e.target.checked })}
                                  className="accent-[#22C6A3]"
                                />
                                <span className="font-mono text-[10px]">AI</span>
                              </label>
                            </td>
                            <td className="py-2.5 text-end">
                              <button
                                type="button"
                                onClick={() => updatePlanRates(p.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                              >
                                {lang === 'fa' ? 'اعمال' : 'Save'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: COMPREHENSIVE ADMIN FINANCE, PAYOUTS & PROMOS ==================== */}
          {activeTab === 'finance' && (
            <div className="space-y-6">
              {!finance ? (
                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-8 text-center text-xs text-slate-500">
                  {tr('در حال بارگذاری اطلاعات مالی سیستم...', 'Loading system financial ledger...', 'جارٍ تحميل البيانات المالية...')}
                </div>
              ) : (
                <>
                  {/* 6-Card Financial KPI Matrix */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                      <div className="text-xs text-slate-500">
                        {tr('جمع کل موجودی کیف پول کاربران', 'Total User Wallet Balances', 'إجمالي أرصدة المحافظ')}
                      </div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
                        {formatMoney(finance.summary.totalWalletBalancesRial, currency, lang, finance.usdToRialRate)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                      <div className="text-xs text-slate-500">
                        {tr('کل واریزی‌ها و شارژ کیف پول', 'Total Wallet Credits', 'إجمالي الإيداعات')}
                      </div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#22C55E]">
                        {formatMoney(finance.summary.totalCreditsRial, currency, lang, finance.usdToRialRate)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                      <div className="text-xs text-slate-500">
                        {tr('درآمد اشتراک‌های ماهانه', 'Monthly Plan Revenue', 'إيرادات الباقات')}
                      </div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
                        {formatMoney(finance.summary.subscriptionRevenueRial, currency, lang, finance.usdToRialRate)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                      <div className="text-xs text-slate-500">
                        {tr('درآمد مصرفی ساعتی (PAYG)', 'Pay-As-You-Go Revenue', 'إيرادات PAYG')}
                      </div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums">
                        {formatMoney(finance.summary.paygRevenueRial, currency, lang, finance.usdToRialRate)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                      <div className="text-xs text-slate-500">
                        {tr('کل حمایت‌های مالی بینندگان', 'Total Viewer Tips', 'إجمالي دعم المشاهدين')}
                      </div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-500">
                        {formatMoney(finance.summary.totalTipsRial, currency, lang, finance.usdToRialRate)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
                      <div className="text-xs text-slate-500">
                        {tr(
                          `درخواست‌های تسویه در انتظار (${finance.summary.pendingPayoutsCount}) / واریزشده`,
                          `Pending Payouts (${finance.summary.pendingPayoutsCount}) / Settled`,
                          `طلبات السحب المعلقة (${finance.summary.pendingPayoutsCount})`
                        )}
                      </div>
                      <div className="mt-1 text-lg font-bold font-mono tabular-nums">
                        <span className={finance.summary.pendingPayoutsCount > 0 ? 'text-amber-500' : 'text-slate-400'}>
                          {formatMoney(finance.summary.pendingPayoutsRial, currency, lang, finance.usdToRialRate)}
                        </span>
                        <span className="text-xs text-slate-400">
                          {' / '}
                          {formatMoney(finance.summary.paidPayoutsRial, currency, lang, finance.usdToRialRate)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Payout Settlement Queue */}
                  <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-bold flex items-center gap-2">
                        <ArrowDownLeft className="w-4 h-4 text-[#22C6A3]" />
                        <span>
                          {tr(
                            `صف تسویه حساب بانکی شبا (${finance.payoutRequests.length})`,
                            `Bank Payout Settlement Queue (${finance.payoutRequests.length})`,
                            `قائمة تسوية السحب البنكي (${finance.payoutRequests.length})`
                          )}
                        </span>
                      </h2>
                      <span className="text-xs text-slate-500 font-mono">
                        {tr('رد درخواست مبلغ مسدودشده را خودکار به کیف پول برمی‌گرداند', 'Rejecting automatically refunds held wallet funds', '')}
                      </span>
                    </div>

                    {finance.payoutRequests.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        {tr('هنوز درخواست تسویه بانکی ثبت نشده است.', 'No payout requests in queue.', 'لا توجد طلبات سحب.')}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                            <tr>
                              <th className="text-start py-2">{tr('کاربر', 'User', 'المستخدم')}</th>
                              <th className="text-start py-2">{tr('مبلغ تسویه', 'Amount', 'المبلغ')}</th>
                              <th className="text-start py-2">{tr('شبا و صاحب حساب', 'IBAN & Holder', 'شبا واسم الحساب')}</th>
                              <th className="text-start py-2">{tr('وضعیت', 'Status', 'الحالة')}</th>
                              <th className="text-start py-2">{tr('کد پیگیری / توضیح', 'Tracking Ref / Note', 'المرجع')}</th>
                              <th className="text-end py-2">{tr('عملیات مالی', 'Settlement Action', 'الإجراء')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                            {finance.payoutRequests.map((pr) => (
                              <tr key={pr.id} className={pr.status === 'pending' ? 'bg-amber-500/5' : ''}>
                                <td className="py-2.5 align-top">
                                  <div className="font-bold">@{pr.username || 'user'}</div>
                                  <div className="text-[11px] text-slate-500">{pr.fullName}</div>
                                  <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                                    {formatDateTime(pr.createdAt, lang)}
                                  </div>
                                </td>
                                <td className="py-2.5 align-top font-mono font-bold tabular-nums">
                                  {formatMoney(pr.amountRial, currency, lang, finance.usdToRialRate)}
                                </td>
                                <td className="py-2.5 align-top">
                                  <div className="font-mono text-[11px]">{pr.shabaIban}</div>
                                  <div className="text-slate-500">
                                    {pr.accountHolderName}
                                    {pr.bankName ? ` · ${pr.bankName}` : ''}
                                  </div>
                                </td>
                                <td className="py-2.5 align-top font-mono font-semibold">
                                  <span
                                    className={
                                      pr.status === 'paid'
                                        ? 'text-[#22C55E]'
                                        : pr.status === 'rejected'
                                        ? 'text-[#EF4444]'
                                        : 'text-amber-500'
                                    }
                                  >
                                    {pr.status.toUpperCase()}
                                  </span>
                                </td>
                                <td className="py-2.5 align-top">
                                  {pr.status === 'pending' && canManageFinance ? (
                                    <div className="space-y-1">
                                      <input
                                        type="text"
                                        value={payoutRefs[pr.id] || ''}
                                        onChange={(e) => setPayoutRefs((p) => ({ ...p, [pr.id]: e.target.value }))}
                                        placeholder={tr('شماره پیگیری بانکی', 'Bank Reference #', 'رقم المرجع')}
                                        className="w-40 px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono text-[11px]"
                                      />
                                      <input
                                        type="text"
                                        value={payoutNotes[pr.id] || ''}
                                        onChange={(e) => setPayoutNotes((p) => ({ ...p, [pr.id]: e.target.value }))}
                                        placeholder={tr('توضیح / علت رد (اختیاری)', 'Admin note (optional)', 'ملاحظة')}
                                        className="w-40 block px-2 py-1 rounded border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-[11px]"
                                      />
                                    </div>
                                  ) : (
                                    <div className="font-mono text-[11px] text-slate-500">
                                      <div>{pr.referenceCode || '—'}</div>
                                      {pr.adminNote && <div className="text-[10px]">{pr.adminNote}</div>}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 align-top text-end">
                                  {pr.status === 'pending' ? (
                                    canManageFinance ? (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => processPayout(pr.id, 'approve')}
                                          className="px-2.5 py-1 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                                        >
                                          {tr('تأیید و پرداخت شد', 'Approve & Pay', 'اعتماد ودفع')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => processPayout(pr.id, 'reject')}
                                          className="px-2.5 py-1 rounded-lg border border-[#EF4444]/50 text-[#EF4444] font-semibold hover:bg-[#EF4444]/10"
                                        >
                                          {tr('رد و عودت', 'Reject & Refund', 'رفض واسترداد')}
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="font-mono text-[11px] text-slate-400">READ-ONLY</span>
                                    )
                                  ) : (
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {pr.processedAt ? formatDateTime(pr.processedAt, lang) : 'Done'}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Promo & Gift Codes + Payout Config / Gateways */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Promo & Gift Codes Manager */}
                    <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                      <h2 className="text-sm font-bold flex items-center gap-2">
                        <Tag className="w-4 h-4 text-[#38BDF8]" />
                        <span>{tr('مدیریت کدهای هدیه کیف پول و تخفیف اشتراک', 'Promo, Gift & Discount Codes', 'رموز الهدايا والخصومات')}</span>
                      </h2>

                      {canManageFinance && (
                        <form onSubmit={createPromo} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                          <input
                            type="text"
                            required
                            value={newPromoCode}
                            onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                            placeholder="KASIT25"
                            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono uppercase"
                          />
                          <select
                            value={newPromoType}
                            onChange={(e) => setNewPromoType(e.target.value as PromoCode['type'])}
                            className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                          >
                            <option value="wallet_gift">{tr('شارژ هدیه (ریال)', 'Wallet Gift (IRR)', 'هدية محفظة')}</option>
                            <option value="plan_discount">{tr('تخفیف اشتراک (%)', 'Plan Discount (%)', 'خصم باقة')}</option>
                          </select>
                          {newPromoType === 'wallet_gift' ? (
                            <input
                              type="number"
                              min={10000}
                              step={50000}
                              value={newPromoBonusRial}
                              onChange={(e) => setNewPromoBonusRial(Number(e.target.value))}
                              placeholder="Bonus IRR"
                              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                            />
                          ) : (
                            <input
                              type="number"
                              min={1}
                              max={90}
                              value={newPromoDiscountPercent}
                              onChange={(e) => setNewPromoDiscountPercent(Number(e.target.value))}
                              placeholder="Discount %"
                              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                            />
                          )}
                          <input
                            type="number"
                            min={1}
                            value={newPromoMaxUses}
                            onChange={(e) => setNewPromoMaxUses(Number(e.target.value))}
                            placeholder="Max uses"
                            title={tr('حداکثر تعداد استفاده', 'Max Uses', 'الحد الأقصى')}
                            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                          />
                          <input
                            type="number"
                            min={0}
                            value={newPromoValidDays}
                            onChange={(e) => setNewPromoValidDays(Number(e.target.value))}
                            placeholder="Days"
                            title={tr('اعتبار (روز — ۰ بدون انقضا)', 'Valid Days (0 = unlimited)', 'صلاحية بالأيام')}
                            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                          />
                          <button
                            type="submit"
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{tr('ایجاد کد', 'Create', 'إنشاء')}</span>
                          </button>
                        </form>
                      )}

                      {finance.promoCodes.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">
                          {tr('هنوز کد تخفیف یا هدیه‌ای تعریف نشده است.', 'No promo codes defined yet.', 'لا توجد رموز بعد.')}
                        </p>
                      ) : (
                        <div className="overflow-x-auto max-h-64 overflow-y-auto">
                          <table className="w-full text-xs">
                            <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                              <tr>
                                <th className="text-start py-2">{tr('کد', 'Code', 'الرمز')}</th>
                                <th className="text-start py-2">{tr('نوع / ارزش', 'Type / Value', 'النوع / القيمة')}</th>
                                <th className="text-start py-2">{tr('مصرف', 'Usage', 'الاستخدام')}</th>
                                <th className="text-start py-2">{tr('انقضا', 'Expires', 'الانتهاء')}</th>
                                <th className="text-start py-2">{tr('فعال', 'Active', 'نشط')}</th>
                                <th className="text-end py-2">{tr('حذف', 'Del', 'حذف')}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-[#23334E] font-mono">
                              {finance.promoCodes.map((pc) => (
                                <tr key={pc.id}>
                                  <td className="py-2 font-bold text-[#0D9488] dark:text-[#22C6A3]">{pc.code}</td>
                                  <td className="py-2 font-sans">
                                    {pc.type === 'wallet_gift'
                                      ? `${tr('هدیه', 'Gift', 'هدية')}: ${formatMoney(pc.bonusRial, currency, lang, finance.usdToRialRate)}`
                                      : `${tr('تخفیف اشتراک', 'Plan Off', 'خصم')}: ${pc.discountPercent}%`}
                                  </td>
                                  <td className="py-2 tabular-nums">
                                    {pc.usedCount} / {pc.maxUses}
                                  </td>
                                  <td className="py-2 text-slate-500 tabular-nums">
                                    {pc.expiresAt ? formatDateTime(pc.expiresAt, lang) : '∞'}
                                  </td>
                                  <td className="py-2">
                                    <input
                                      type="checkbox"
                                      disabled={!canManageFinance}
                                      checked={pc.active}
                                      onChange={(e) => togglePromoActive(pc.id, e.target.checked)}
                                      className="accent-[#22C6A3] disabled:opacity-50"
                                    />
                                  </td>
                                  <td className="py-2 text-end">
                                    {canManageFinance ? (
                                      <button
                                        type="button"
                                        onClick={() => deletePromo(pc.id)}
                                        className="p-1 rounded border border-slate-200 dark:border-[#23334E] text-[#EF4444]"
                                        aria-label="Delete promo code"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    ) : (
                                      <span className="text-slate-400">—</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Payout Policy & Gateways Status */}
                    <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                      <h2 className="text-sm font-bold flex items-center gap-2">
                        <Gift className="w-4 h-4 text-[#22C6A3]" />
                        <span>{tr('سیاست تسویه و درگاه‌های پرداخت', 'Settlement Policy & Gateways', 'سياسة السحب والبوابات')}</span>
                      </h2>

                      <div className="space-y-3 text-xs">
                        <div>
                          <label className="block text-slate-500 mb-1">
                            {tr('حداقل مبلغ درخواست تسویه (ریال)', 'Minimum Payout Request (IRR)', 'الحد الأدنى للسحب')}
                          </label>
                          <input
                            type="number"
                            min={10000}
                            step={50000}
                            disabled={!canManageFinance}
                            value={minPayoutInput}
                            onChange={(e) => setMinPayoutInput(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums disabled:opacity-60"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-500 mb-1">
                            {tr('یادداشت تسویه (نمایش برای کاربر)', 'Settlement SLA Note (FA)', 'ملاحظة السحب')}
                          </label>
                          <input
                            type="text"
                            disabled={!canManageFinance}
                            value={settlementNoteFaInput}
                            onChange={(e) => setSettlementNoteFaInput(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] disabled:opacity-60"
                          />
                        </div>
                        {canManageFinance && (
                          <button
                            type="button"
                            onClick={() =>
                              toggleSetting({
                                financeConfig: {
                                  minPayoutRial: minPayoutInput,
                                  settlementNoteFa: settlementNoteFaInput,
                                  settlementNoteEn: settlementNoteEnInput,
                                },
                              })
                            }
                            className="w-full py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                          >
                            {tr('ذخیره تنظیمات تسویه', 'Save Payout Policy', 'حفظ الإعدادات')}
                          </button>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] space-y-2 text-xs">
                        <div className="font-semibold text-slate-500">
                          {tr('وضعیت درگاه‌های بانکی متصل', 'Connected Payment Gateways', 'بوابات الدفع')}
                        </div>
                        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                          {(
                            [
                              ['Zarinpal', finance.gateways.zarinpalConfigured],
                              ['Zibal', finance.gateways.zibalConfigured],
                              ['IDPay', finance.gateways.idpayConfigured],
                              ['Stripe', finance.gateways.stripeConfigured],
                            ] as const
                          ).map(([label, ok]) => (
                            <div
                              key={label}
                              className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] flex justify-between"
                            >
                              <span>{label}</span>
                              <span className={ok ? 'text-[#22C55E]' : 'text-slate-400'}>{ok ? 'ON' : 'SANDBOX'}</span>
                            </div>
                          ))}
                        </div>
                        {hasPerm('rates') && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('rates')}
                            className="w-full py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
                          >
                            {tr('تنظیم تعرفه پلن‌ها و نرخ PAYG', 'Edit Plan & PAYG Rates', 'تعديل الأسعار')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Viewer Tips & PAYG Metering Tables */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                      <h2 className="text-sm font-bold flex items-center gap-2">
                        <HeartHandshake className="w-4 h-4 text-amber-500" />
                        <span>{tr(`حمایت‌های مالی اخیر (${finance.channelTips.length})`, `Recent Channel Tips (${finance.channelTips.length})`, 'الدعم المالي')}</span>
                      </h2>
                      {finance.channelTips.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4">{tr('حمایتی ثبت نشده است.', 'No viewer tips recorded yet.', 'لا توجد تبرعات.')}</p>
                      ) : (
                        <div className="overflow-x-auto max-h-56 overflow-y-auto">
                          <table className="w-full text-xs">
                            <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                              <tr>
                                <th className="text-start py-2">{tr('استریمر', 'Creator', 'المنشئ')}</th>
                                <th className="text-start py-2">{tr('حامی', 'Donor', 'الداعم')}</th>
                                <th className="text-start py-2">{tr('تاریخ', 'Date', 'التاريخ')}</th>
                                <th className="text-end py-2">{tr('مبلغ', 'Amount', 'المبلغ')}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                              {finance.channelTips.map((tip) => (
                                <tr key={tip.id}>
                                  <td className="py-2 font-mono">@{tip.hostUsername}</td>
                                  <td className="py-2">{tip.senderName}</td>
                                  <td className="py-2 font-mono text-slate-500 tabular-nums">{formatDateTime(tip.createdAt, lang)}</td>
                                  <td className="py-2 text-end font-mono font-semibold text-[#22C55E]">
                                    +{formatMoney(tip.amountRial, currency, lang, finance.usdToRialRate)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                      <h2 className="text-sm font-bold flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#38BDF8]" />
                        <span>{tr(`مصرف ساعتی PAYG کاربران (${finance.paygUsageRecords.length})`, `PAYG Usage Ledger (${finance.paygUsageRecords.length})`, 'سجل PAYG')}</span>
                      </h2>
                      {finance.paygUsageRecords.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4">{tr('رکورد مصرفی PAYG ثبت نشده است.', 'No PAYG usage billed yet.', 'لا توجد سجلات.')}</p>
                      ) : (
                        <div className="overflow-x-auto max-h-56 overflow-y-auto">
                          <table className="w-full text-xs">
                            <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                              <tr>
                                <th className="text-start py-2">{tr('کاربر', 'User', 'المستخدم')}</th>
                                <th className="text-start py-2">{tr('پخش / مدت', 'Stream / Dur', 'البث / المدة')}</th>
                                <th className="text-start py-2">{tr('ترافیک', 'Traffic', 'الحركة')}</th>
                                <th className="text-end py-2">{tr('صورتحساب', 'Billed', 'المبلغ')}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                              {finance.paygUsageRecords.map((rec) => (
                                <tr key={rec.id}>
                                  <td className="py-2 font-mono">@{rec.username}</td>
                                  <td className="py-2">
                                    <div className="truncate max-w-[140px] font-medium">{rec.streamTitle}</div>
                                    <div className="font-mono text-[10px] text-slate-500">{formatDuration(rec.durationSeconds)}</div>
                                  </td>
                                  <td className="py-2 font-mono tabular-nums">{rec.estimatedTrafficGb} GB</td>
                                  <td className="py-2 text-end font-mono font-semibold text-[#38BDF8]">
                                    {formatMoney(rec.totalCostRial, currency, lang, finance.usdToRialRate)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* System-Wide Financial Ledger */}
                  <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-sm font-bold flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-[#22C6A3]" />
                        <span>
                          {tr(
                            `دفتر کل تراکنش‌های مالی کل سیستم (${filteredFinanceTransactions.length})`,
                            `System-Wide Financial Ledger (${filteredFinanceTransactions.length})`,
                            `الدفتر المالي للنظام (${filteredFinanceTransactions.length})`
                          )}
                        </span>
                      </h2>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
                          <input
                            type="text"
                            value={txSearch}
                            onChange={(e) => setTxSearch(e.target.value)}
                            placeholder={tr('جست‌وجوی کاربر یا شرح...', 'Search user or note...', 'بحث...')}
                            className="ps-8 pe-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs w-48"
                          />
                        </div>
                        <select
                          value={txTypeFilter}
                          onChange={(e) => setTxTypeFilter(e.target.value as typeof txTypeFilter)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                        >
                          <option value="all">{tr('همه تراکنش‌ها', 'All Types', 'الكل')}</option>
                          <option value="credit">{tr('واریزی / عودت', 'Credits & Refunds', 'الإيداعات')}</option>
                          <option value="debit">{tr('برداشت / خرید', 'Debits & Charges', 'الخصومات')}</option>
                          <option value="payout">{tr('تسویه شبا', 'Bank Payouts', 'السحب البنكي')}</option>
                          <option value="promo">{tr('کدهای هدیه', 'Promo Gifts', 'رموز الهدايا')}</option>
                        </select>
                        <button
                          type="button"
                          onClick={exportAdminFinanceCsv}
                          disabled={filteredFinanceTransactions.length === 0}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3] disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>CSV</span>
                        </button>
                      </div>
                    </div>

                    {filteredFinanceTransactions.length === 0 ? (
                      <p className="text-xs text-slate-500 py-6 text-center">
                        {tr('تراکنشی یافت نشد.', 'No transactions found.', 'لا توجد معاملات.')}
                      </p>
                    ) : (
                      <div className="overflow-x-auto max-h-96 overflow-y-auto">
                        <table className="w-full text-xs">
                          <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                            <tr>
                              <th className="text-start py-2">{tr('کاربر', 'User', 'المستخدم')}</th>
                              <th className="text-start py-2">{tr('نوع', 'Type', 'النوع')}</th>
                              <th className="text-start py-2">{tr('شرح', 'Description', 'الوصف')}</th>
                              <th className="text-start py-2">{tr('درگاه / مرجع', 'Gateway', 'البوابة')}</th>
                              <th className="text-start py-2">{tr('وضعیت', 'Status', 'الحالة')}</th>
                              <th className="text-start py-2">{tr('تاریخ', 'Date', 'التاريخ')}</th>
                              <th className="text-end py-2">{tr('مبلغ', 'Amount', 'المبلغ')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                            {filteredFinanceTransactions.map((tx) => (
                              <tr key={tx.id}>
                                <td className="py-2 font-mono">@{tx.username}</td>
                                <td className="py-2 font-mono">
                                  <span className={tx.type === 'debit' ? 'text-[#38BDF8]' : 'text-[#22C55E]'}>
                                    {tx.type.toUpperCase()}
                                  </span>
                                </td>
                                <td className="py-2">{tx.description}</td>
                                <td className="py-2 font-mono text-slate-500">{tx.gateway || 'wallet'}</td>
                                <td className="py-2 font-mono text-slate-500">{tx.status}</td>
                                <td className="py-2 font-mono text-slate-500 tabular-nums">
                                  {formatDateTime(tx.createdAt, lang)}
                                </td>
                                <td className="py-2 text-end font-mono tabular-nums font-semibold">
                                  {tx.type === 'debit' ? '-' : '+'}
                                  {formatMoney(tx.amountRial, currency, lang, finance.usdToRialRate)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ==================== TAB 5: SYSTEM SETTINGS, MEDIA NODES & PLATFORMS ==================== */}
          {activeTab === 'system' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
                  <h2 className="text-sm font-bold">{lang === 'fa' ? 'تنظیمات کل سیستم و هوش مصنوعی' : 'Global System & AI Controls'}</h2>
                  <div className="space-y-3 text-xs">
                    <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#23334E] cursor-pointer">
                      <span>{lang === 'fa' ? 'حالت تعمیرات و نگهداری (Maintenance Mode)' : 'Maintenance Mode'}</span>
                      <input
                        type="checkbox"
                        checked={overview.systemSettings.maintenanceMode}
                        onChange={(e) => toggleSetting({ maintenanceMode: e.target.checked })}
                        className="accent-[#22C6A3]"
                      />
                    </label>
                    <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#23334E] cursor-pointer">
                      <span>{lang === 'fa' ? 'فعال‌سازی سراسری موتور هوش مصنوعی Kasit AI' : 'Enable Global Kasit AI Engine'}</span>
                      <input
                        type="checkbox"
                        checked={overview.systemSettings.aiEnabledGlobal}
                        onChange={(e) => toggleSetting({ aiEnabledGlobal: e.target.checked })}
                        className="accent-[#22C6A3]"
                      />
                    </label>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-2">
                      <div className="font-semibold">{lang === 'fa' ? 'مدل‌های فعال پردازش صدا و ترجمه' : 'Enabled AI Subsystems'}</div>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { key: 'fasterWhisper', label: 'Faster Whisper' },
                            { key: 'vosk', label: 'Vosk Offline ASR' },
                            { key: 'sileroVad', label: 'Silero VAD' },
                            { key: 'rnnoise', label: 'RNNoise' },
                            { key: 'multilingualTranslate', label: 'Multilingual Translate' },
                          ] as const
                        ).map((m) => (
                          <label key={m.key} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={overview.systemSettings.aiModels[m.key]}
                              onChange={(e) => toggleAiModel(m.key, e.target.checked)}
                              className="accent-[#22C6A3]"
                            />
                            <span className="font-mono text-[11px]">{m.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] flex flex-wrap items-center justify-between gap-2">
                      <span>{lang === 'fa' ? 'نگهداری خودکار ضبط‌ها (روز)' : 'Default Recording Retention (days)'}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={retentionInput}
                          onChange={(e) => setRetentionInput(Number(e.target.value))}
                          className="w-20 px-2 py-1 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono text-center"
                        />
                        <button
                          type="button"
                          onClick={() => toggleSetting({ defaultRetentionDays: retentionInput })}
                          className="px-3 py-1 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] font-semibold"
                        >
                          {lang === 'fa' ? 'ذخیره' : 'Save'}
                        </button>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] flex justify-between">
                      <span>SMTP / SMS Configuration</span>
                      <span className="font-mono">
                        SMTP: {overview.systemSettings.smtpConfigured ? 'ON' : 'Unset'} · SMS:{' '}
                        {overview.systemSettings.smsConfigured ? 'ON' : 'Unset'}
                      </span>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={addPlatform}
                  className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3 h-fit"
                >
                  <h2 className="text-sm font-bold flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-[#22C6A3]" />
                    <span>{lang === 'fa' ? 'افزودن پلتفرم جدید (بدون تغییر سورس)' : 'Add Platform Dynamically'}</span>
                  </h2>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="slug (e.g. new-platform)"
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
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                  >
                    {lang === 'fa' ? 'ثبت پلتفرم در کاتالوگ' : 'Register Platform'}
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Server className="w-4 h-4 text-[#22C6A3]" />
                    <span>{lang === 'fa' ? 'گره‌های رسانه و کلاستر' : 'Media & Worker Nodes'}</span>
                  </h2>
                  {overview.mediaNodes.map((n) => (
                    <div
                      key={n.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold">{n.name}</div>
                        <div className="font-mono text-slate-500">
                          {n.region} · {n.role} · {n.activeStreams}/{n.maxStreams} streams
                        </div>
                      </div>
                      <span className="font-mono text-[#22C55E]">{n.status}</span>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#38BDF8]" />
                    <span>{lang === 'fa' ? 'پیام‌های فرم تماس' : 'Contact Form Inbox'}</span>
                  </h2>
                  <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                    {!overview.contactMessages || overview.contactMessages.length === 0 ? (
                      <p className="text-slate-500 py-4">{lang === 'fa' ? 'پیامی ثبت نشده است.' : 'No contact inquiries yet.'}</p>
                    ) : (
                      overview.contactMessages.map((msg) => (
                        <div key={msg.id} className="p-2.5 rounded-lg border border-slate-100 dark:border-[#23334E] space-y-1">
                          <div className="flex justify-between font-semibold">
                            <span>{msg.name}</span>
                            <span className="font-mono text-[11px] text-slate-400">{msg.email}</span>
                          </div>
                          <p className="text-slate-500">{msg.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================== USER INSPECTOR MODAL ==================== */}
      {selectedUserId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#23334E] pb-3">
              <div>
                <h3 className="text-base font-bold">
                  {userDetails ? `${userDetails.user.fullName} (@${userDetails.user.username})` : '...'}
                </h3>
                {userDetails && (
                  <p className="text-xs font-mono text-slate-500">
                    {userDetails.user.email} · {userDetails.user.role} ·{' '}
                    {userDetails.user.status === 'suspended' ? 'SUSPENDED' : 'ACTIVE'}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#EF4444]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!userDetails ? (
              <div className="py-10 text-center text-xs text-slate-500">...</div>
            ) : (
              <div className="space-y-5 text-xs">
                {/* Wallet Balance & Adjustment (Requires finance_manage to edit) */}
                {canManageFinance ? (
                  <form
                    onSubmit={adjustWallet}
                    className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <Wallet className="w-4 h-4 text-[#22C6A3]" />
                        <span>{lang === 'fa' ? 'مدیریت کیف پول کاربر' : 'Adjust User Wallet'}</span>
                      </span>
                      <span className="font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                        {formatMoney(userDetails.walletBalanceRial, currency, lang, overview?.systemSettings.usdToRialRate)}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <select
                        value={walletAdjType}
                        onChange={(e) => setWalletAdjType(e.target.value as 'credit' | 'debit')}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32]"
                      >
                        <option value="credit">{lang === 'fa' ? 'افزایش اعتبار (+)' : 'Credit (+)'}</option>
                        <option value="debit">{lang === 'fa' ? 'کسر اعتبار (-)' : 'Debit (-)'}</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        required
                        value={walletAdjAmount}
                        onChange={(e) => setWalletAdjAmount(Number(e.target.value))}
                        placeholder="Amount (Rial)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] font-mono"
                      />
                      <input
                        type="text"
                        value={walletAdjDesc}
                        onChange={(e) => setWalletAdjDesc(e.target.value)}
                        placeholder={lang === 'fa' ? 'توضیح تراکنش' : 'Reason / Note'}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32]"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                      >
                        {lang === 'fa' ? 'ثبت تغییر کیف پول' : 'Apply Adjustment'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-[#22C6A3]" />
                      <span>{lang === 'fa' ? 'موجودی کیف پول کاربر' : 'User Wallet Balance'}</span>
                    </span>
                    <span className="font-mono font-bold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                      {formatMoney(userDetails.walletBalanceRial, currency, lang, overview?.systemSettings.usdToRialRate)}
                    </span>
                  </div>
                )}

                {/* Streams & Destinations (Keys Masked / Never Exposed) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-2">
                    <div className="font-bold">
                      {lang === 'fa' ? `استریم‌ها (${userDetails.streams.length})` : `Streams (${userDetails.streams.length})`}
                    </div>
                    {userDetails.streams.length === 0 ? (
                      <p className="text-slate-500">—</p>
                    ) : (
                      <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                        {userDetails.streams.map((s) => (
                          <li key={s.id} className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium">{s.title}</span>
                            <span className="font-mono text-[11px] text-[#22C6A3]">{s.status}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-2">
                    <div className="font-bold">
                      {lang === 'fa'
                        ? `مقصدهای متصل (${userDetails.destinations.length} — کلیدها مخفی)`
                        : `Connected Destinations (${userDetails.destinations.length} — Keys Redacted)`}
                    </div>
                    {userDetails.destinations.length === 0 ? (
                      <p className="text-slate-500">—</p>
                    ) : (
                      <ul className="space-y-1.5 max-h-40 overflow-y-auto font-mono text-[11px]">
                        {userDetails.destinations.map((d) => (
                          <li key={d.id} className="flex justify-between gap-2">
                            <span className="truncate">{d.accountLabel}</span>
                            <span className="text-slate-500">{d.protocol}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Sessions & Failed Logins */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">
                        {lang === 'fa' ? `نشست‌های فعال (${userDetails.sessions.length})` : `Active Sessions (${userDetails.sessions.length})`}
                      </span>
                      {canManageUsers &&
                        !(!isFullAdmin && (userDetails.user.role === UserRole.SuperAdmin || userDetails.user.role === UserRole.Admin)) && (
                          <button
                            type="button"
                            onClick={() => revokeSessions(userDetails.user.id)}
                            className="text-[11px] text-[#EF4444] hover:underline"
                          >
                            {lang === 'fa' ? 'خروج همه دستگاه‌ها' : 'Revoke All'}
                          </button>
                        )}
                    </div>
                    {userDetails.sessions.length === 0 ? (
                      <p className="text-slate-500">—</p>
                    ) : (
                      <ul className="space-y-1.5 max-h-36 overflow-y-auto font-mono text-[11px]">
                        {userDetails.sessions.map((ses) => (
                          <li key={ses.id} className="flex justify-between gap-2">
                            <span className="truncate">{ses.ipAddress}</span>
                            <span className="text-slate-500">{formatDateTime(ses.lastActiveAt, lang)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] space-y-2">
                    <div className="font-bold">
                      {lang === 'fa'
                        ? `تلاش‌های ورود ناموفق مرتبط (${userDetails.failedLogins.length})`
                        : `User Failed Logins (${userDetails.failedLogins.length})`}
                    </div>
                    {userDetails.failedLogins.length === 0 ? (
                      <p className="text-slate-500">—</p>
                    ) : (
                      <ul className="space-y-1.5 max-h-36 overflow-y-auto font-mono text-[11px]">
                        {userDetails.failedLogins.map((f) => (
                          <li key={f.id} className="flex justify-between gap-2 text-[#EF4444]">
                            <span>{f.ipAddress} ({f.reason})</span>
                            <span>{formatDateTime(f.createdAt, lang)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== DELEGATED ADMIN PERMISSIONS MODAL ==================== */}
      {isFullAdmin && permModalUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#23334E] pb-3">
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#38BDF8]" />
                  <span>
                    {tr(
                      `تفویض دسترسی مدیریتی — ${permModalUser.fullName} (@${permModalUser.username})`,
                      `Delegate Admin Scopes — ${permModalUser.fullName} (@${permModalUser.username})`,
                      `تفويض صلاحيات الإدارة — ${permModalUser.fullName}`
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {tr(
                    'بخش‌هایی که برای این کاربر فعال کنید، بلافاصله پس از ورود او در پنل مدیریت نمایش داده می‌شوند و تنها همان بخش‌ها قابل دسترسی خواهند بود.',
                    'Selected scopes grant scoped access to the corresponding Admin Panel tabs and server actions while keeping all other sections restricted.',
                    'تمنح الصلاحيات المحددة وصولاً محدوداً إلى أقسام الإدارة المطابقة فقط.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPermModalUser(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#EF4444]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-slate-500">
                {tr(
                  `${permDraft.length} از ${ALL_ADMIN_PERMISSIONS.length} دسترسی انتخاب شده`,
                  `${permDraft.length} of ${ALL_ADMIN_PERMISSIONS.length} scopes selected`,
                  `${permDraft.length} / ${ALL_ADMIN_PERMISSIONS.length}`
                )}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPermDraft([...ALL_ADMIN_PERMISSIONS])}
                  className="px-2.5 py-1 rounded-lg border border-[#22C6A3]/50 text-[#0D9488] dark:text-[#22C6A3] font-semibold"
                >
                  {tr('انتخاب همه', 'Select All', 'تحديد الكل')}
                </button>
                <button
                  type="button"
                  onClick={() => setPermDraft([])}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#23334E] text-slate-500 font-semibold"
                >
                  {tr('لغو تمام دسترسی‌ها', 'Revoke All', 'إلغاء الكل')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {ADMIN_PERMISSION_OPTIONS.map((opt) => {
                const checked = permDraft.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'border-[#22C6A3] bg-[#22C6A3]/5'
                        : 'border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] hover:border-slate-300 dark:hover:border-[#334155]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePermDraft(opt.id)}
                      className="mt-0.5 accent-[#22C6A3]"
                    />
                    <div className="space-y-1">
                      <div className="font-bold text-slate-900 dark:text-[#EEF4FF]">
                        {tr(opt.labelFa, opt.labelEn, opt.labelAr)}
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        {tr(opt.descFa, opt.descEn, opt.descAr)}
                      </p>
                      <div className="font-mono text-[10px] text-slate-400">{opt.id}</div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#23334E]">
              <button
                type="button"
                onClick={() => setPermModalUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold"
              >
                {tr('انصراف', 'Cancel', 'إلغاء')}
              </button>
              <button
                type="button"
                disabled={savingPerms}
                onClick={saveUserPermissions}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold disabled:opacity-60"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {savingPerms
                    ? tr('در حال ذخیره...', 'Saving...', 'جارٍ الحفظ...')
                    : tr('ذخیره دسترسی‌های مدیریتی', 'Save Admin Scopes', 'حفظ الصلاحيات')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
