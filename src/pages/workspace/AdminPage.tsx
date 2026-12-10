import React, { useCallback, useEffect, useState } from 'react';
import { Download, Mail, Plus, Server, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AuditLogEntry,
  MediaNodeInfo,
  SubscriptionPlan,
  SystemSettings,
  UserAccount,
  UserRole,
} from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

export const AdminPage: React.FC = () => {
  const { lang, user, apiFetch, notify } = useApp();
  const [overview, setOverview] = useState<{
    users: UserAccount[];
    plans: SubscriptionPlan[];
    platformsCount: number;
    streamsSummary: { total: number; live: number };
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
    contactMessages?: Array<{ id: string; name: string; email: string; message: string; createdAt: string }>;
  } | null>(null);

  // Dynamic platform adder form
  const [slug, setSlug] = useState('');
  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [website, setWebsite] = useState('');
  const [category, setCategory] = useState<'iranian' | 'international' | 'infrastructure'>('iranian');
  const [retentionInput, setRetentionInput] = useState(30);

  const load = useCallback(async () => {
    try {
      const d = await apiFetch<NonNullable<typeof overview>>('/api/v1/admin/overview');
      setOverview(d);
      if (d?.systemSettings?.defaultRetentionDays) {
        setRetentionInput(d.systemSettings.defaultRetentionDays);
      }
    } catch {
      // handled
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  if (user?.role !== UserRole.SuperAdmin && user?.role !== UserRole.Admin) {
    return (
      <div className="p-8 rounded-2xl border border-[#EF4444]/40 bg-white dark:bg-[#141F32] text-center text-sm text-[#EF4444]">
        {lang === 'fa' ? '۴۰۳ — دسترسی فقط برای مدیران سیستم مجاز است.' : '403 — Admin access required.'}
      </div>
    );
  }

  const updateUserRole = async (userId: string, role: UserRole) => {
    await apiFetch(`/api/v1/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    notify(lang === 'fa' ? 'نقش کاربر تغییر یافت.' : 'User role updated.', 'success');
    load();
  };

  const updateUserPlan = async (userId: string, planId: string) => {
    await apiFetch(`/api/v1/admin/users/${userId}/plan`, {
      method: 'PATCH',
      body: JSON.stringify({ planId }),
    });
    notify(lang === 'fa' ? 'پلن کاربر تغییر یافت.' : 'User plan updated.', 'success');
    load();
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
    await apiFetch('/api/v1/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    notify(lang === 'fa' ? 'تنظیمات سیستم ذخیره شد.' : 'System settings saved.', 'success');
    load();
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'پنل مدیریت کل سیستم (Kasit Admin)' : 'System Administration Console'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'حفظ حریم خصوصی: مدیر سیستم امکان مشاهده کلیدهای محرمانه استریم کاربران را ندارد و تمام اقدامات حساس در Audit Log ثبت می‌شوند.'
              : 'Privacy enforced: User private Stream Keys are never exposed to administrators. Sensitive actions are recorded in Audit Logs.'}
          </p>
        </div>

        <button
          type="button"
          onClick={exportBackup}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
        >
          <Download className="w-4 h-4" />
          <span>{lang === 'fa' ? 'تهیه نسخه پشتیبان (بدون کلیدها)' : 'Export Redacted Backup'}</span>
        </button>
      </div>

      {overview && (
        <>
          {/* Real Host Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">Host CPU</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
                {overview.hostMetrics.cpuPercent}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">Host RAM</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
                {overview.hostMetrics.ramPercent}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'کل کاربران' : 'Users'}</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums">{overview.users.length}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'استریم‌های زنده / کل' : 'Live / Total Streams'}</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
                {overview.streamsSummary.live} / {overview.streamsSummary.total}
              </div>
            </div>
          </div>

          {/* System Settings & Dynamic Platform Creator */}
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

          {/* Users & RBAC Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'مدیریت کاربران، پلن‌ها و نقش‌های RBAC' : 'Users, Plans & 10-Role RBAC'}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                  <tr>
                    <th className="text-start py-2">User</th>
                    <th className="text-start py-2">Email</th>
                    <th className="text-start py-2">Role</th>
                    <th className="text-start py-2">Plan</th>
                    <th className="text-end py-2">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                  {overview.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 font-semibold">{u.fullName} (@{u.username})</td>
                      <td className="py-2.5 font-mono">{u.email}</td>
                      <td className="py-2.5">
                        <select
                          value={u.role}
                          onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                        >
                          {Object.values(UserRole).map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5">
                        <select
                          value={u.planId}
                          onChange={(e) => updateUserPlan(u.id, e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                        >
                          {overview.plans.map((p) => (
                            <option key={p.id} value={p.id}>
                              {lang === 'fa' ? p.nameFa : p.nameEn}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 text-end font-mono text-slate-500">
                        {formatDateTime(u.createdAt, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Media Nodes, Contact Inbox & Audit Log */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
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

            <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
              <h2 className="text-sm font-bold">{lang === 'fa' ? 'گزارش ممیزی امنیتی (Audit Log)' : 'Security Audit Log'}</h2>
              <div className="space-y-2 max-h-56 overflow-y-auto text-xs font-mono">
                {overview.auditLogs.length === 0 ? (
                  <p className="text-slate-500 py-4">{lang === 'fa' ? 'رویدادی ثبت نشده است.' : 'No audit events yet.'}</p>
                ) : (
                  overview.auditLogs.map((log) => (
                    <div key={log.id} className="p-2 rounded-lg border border-slate-100 dark:border-[#23334E] flex justify-between gap-2">
                      <span>{log.action} ({log.actorName})</span>
                      <span className="text-slate-500">{log.ipAddress}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

