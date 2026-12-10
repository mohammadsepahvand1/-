import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Key, Shield, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ApiKeyScope, ScopedApiKeyPublic, UserSessionInfo } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

export const SecurityPage: React.FC = () => {
  const { lang, apiFetch, notify, logout } = useApp();
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [history, setHistory] = useState<Array<{ id: string; ipAddress: string; status: string; createdAt: string }>>([]);
  const [apiKeys, setApiKeys] = useState<ScopedApiKeyPublic[]>([]);
  const [apiKeyLabel, setApiKeyLabel] = useState('');
  const [apiKeyScopes, setApiKeyScopes] = useState<ApiKeyScope[]>(['streams:read']);
  const [apiKeyAllowedIps, setApiKeyAllowedIps] = useState('');
  const [apiKeyExpiresDays, setApiKeyExpiresDays] = useState(90);
  const [plainKeyOnce, setPlainKeyOnce] = useState<string | null>(null);

  const loadSecurity = useCallback(async () => {
    try {
      const [res, keysRes] = await Promise.all([
        apiFetch<{ sessions: UserSessionInfo[]; history: typeof history }>('/api/v1/auth/sessions'),
        apiFetch<{ apiKeys: ScopedApiKeyPublic[] }>('/api/v1/security/api-keys'),
      ]);
      setSessions(res.sessions || []);
      setHistory(res.history || []);
      setApiKeys(keysRes.apiKeys || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const revokeSession = async (id: string) => {
    await apiFetch(`/api/v1/auth/sessions/${id}`, { method: 'DELETE' });
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const logoutAll = async () => {
    await apiFetch('/api/v1/auth/logout-all', { method: 'POST' });
    await logout();
  };

  const createApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ apiKey: ScopedApiKeyPublic; plainKeyOnce: string }>(
        '/api/v1/security/api-keys',
        {
          method: 'POST',
          body: JSON.stringify({
            label: apiKeyLabel,
            scopes: apiKeyScopes,
            allowedIps: apiKeyAllowedIps.trim() || undefined,
            expiresDays: apiKeyExpiresDays,
          }),
        }
      );
      setApiKeys((prev) => [res.apiKey, ...prev]);
      setPlainKeyOnce(res.plainKeyOnce);
      setApiKeyLabel('');
      setApiKeyAllowedIps('');
      notify(lang === 'fa' ? 'کلید API با دسترسی محدود صادر شد.' : 'Scoped API key generated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'API key error', 'error');
    }
  };

  const revokeApiKey = async (id: string) => {
    try {
      await apiFetch(`/api/v1/security/api-keys/${id}`, { method: 'DELETE' });
      setApiKeys((prev) => prev.map((k) => (k.id === id ? { ...k, revoked: true } : k)));
      notify(lang === 'fa' ? 'کلید API باطل شد.' : 'API key revoked.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const toggleScope = (scope: ApiKeyScope) => {
    setApiKeyScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#22C6A3]" />
          <span>{lang === 'fa' ? 'تنظیمات امنیتی، نشست‌ها و کلیدهای API' : 'Security, Sessions & Scoped API Keys'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'مدیریت دستگاه‌های متصل، تاریخچه ورود و صدور کلیدهای محدود X-API-Key برای اتوماسیون'
            : 'Manage connected sessions, audit login events and issue IP-restricted developer API keys'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'دستگاه‌ها و نشست‌های فعال' : 'Active Sessions'}</h2>
            <button
              type="button"
              onClick={logoutAll}
              className="text-xs text-[#EF4444] font-semibold hover:underline"
            >
              {lang === 'fa' ? 'خروج از تمام دستگاه‌ها' : 'Sign Out All Devices'}
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{s.deviceName}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {s.ipAddress} · {s.isCurrent ? (lang === 'fa' ? 'نشست فعلی' : 'Current') : formatDateTime(s.lastActiveAt, lang)}
                  </div>
                </div>
                {!s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => revokeSession(s.id)}
                    className="p-1.5 text-[#EF4444]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'تاریخچه ورود' : 'Login History'}</h2>
          <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
            {history.map((h) => (
              <div
                key={h.id}
                className="p-2.5 rounded-lg border border-slate-100 dark:border-[#23334E] flex justify-between font-mono"
              >
                <span className={h.status === 'success' ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                  {h.status.toUpperCase()} · {h.ipAddress}
                </span>
                <span className="text-slate-500">{formatDateTime(h.createdAt, lang)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Key className="w-4 h-4 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'کلیدهای API توسعه‌دهندگان با سطح دسترسی محدود (Scoped API Keys)' : 'Scoped Developer API Keys'}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'با هدر X-API-Key برای اتوماسیون OBS، گزارش‌گیری و اتصال نرم‌افزارهای جانبی با محدودیت IP و دسترسی مشخص.'
              : 'Authenticate external automation via X-API-Key header with granular scopes, IP allowlists, and auto-expiry.'}
          </p>
        </div>

        {plainKeyOnce && (
          <div className="p-4 rounded-lg border border-[#22C6A3] bg-[#22C6A3]/10 space-y-2 text-xs">
            <div className="font-bold text-[#0D9488] dark:text-[#22C6A3]">
              {lang === 'fa'
                ? 'کلید API زیر فقط یک بار نمایش داده می‌شود. آن را در جای امن ذخیره کنید:'
                : 'Copy this API key now — it will never be displayed again:'}
            </div>
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0B1220] text-[#EEF4FF] font-mono">
              <span className="truncate">{plainKeyOnce}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(plainKeyOnce);
                  notify(lang === 'fa' ? 'کلید API کپی شد.' : 'API key copied.', 'info');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#22C6A3] text-[#06211B] font-semibold shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{lang === 'fa' ? 'کپی' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}

        <form onSubmit={createApiKey} className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs items-end">
          <div className="md:col-span-3">
            <label className="block text-[11px] text-slate-500 mb-1">
              {lang === 'fa' ? 'برچسب کلید' : 'Key Label'}
            </label>
            <input
              type="text"
              required
              value={apiKeyLabel}
              onChange={(e) => setApiKeyLabel(e.target.value)}
              placeholder={lang === 'fa' ? 'مثلاً OBS Automation' : 'e.g. Studio Worker'}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-[11px] text-slate-500 mb-1">
              {lang === 'fa' ? 'دسترسی‌ها (Scopes)' : 'Permission Scopes'}
            </label>
            <div className="flex flex-wrap gap-2 py-1.5">
              {(['streams:read', 'streams:write', 'analytics:read', 'chat:write'] as ApiKeyScope[]).map((sc) => (
                <label key={sc} className="inline-flex items-center gap-1 cursor-pointer font-mono text-[11px]">
                  <input
                    type="checkbox"
                    checked={apiKeyScopes.includes(sc)}
                    onChange={() => toggleScope(sc)}
                    className="accent-[#22C6A3]"
                  />
                  <span>{sc}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] text-slate-500 mb-1">
              {lang === 'fa' ? 'IP مجاز (اختیاری)' : 'Allowed IPs (CSV)'}
            </label>
            <input
              type="text"
              value={apiKeyAllowedIps}
              onChange={(e) => setApiKeyAllowedIps(e.target.value)}
              placeholder="1.2.3.4"
              dir="ltr"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-[11px] text-slate-500 mb-1">
              {lang === 'fa' ? 'انقضا (روز)' : 'Days'}
            </label>
            <input
              type="number"
              min={0}
              max={365}
              value={apiKeyExpiresDays}
              onChange={(e) => setApiKeyExpiresDays(Number(e.target.value))}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold whitespace-nowrap"
            >
              {lang === 'fa' ? 'صدور کلید API' : 'Generate Key'}
            </button>
          </div>
        </form>

        <div className="space-y-2 text-xs">
          {apiKeys.length === 0 ? (
            <p className="text-slate-500 py-3">{lang === 'fa' ? 'هنوز کلید API صادر نشده است.' : 'No API keys issued yet.'}</p>
          ) : (
            apiKeys.map((k) => (
              <div
                key={k.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold flex items-center gap-2">
                    <span>{k.label}</span>
                    <span className="font-mono text-slate-500">{k.prefix}...</span>
                    {k.revoked && <span className="font-mono text-[#EF4444]">REVOKED</span>}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {k.scopes.join(', ')}
                    {k.allowedIps.length > 0 ? ` · IPs: ${k.allowedIps.join(', ')}` : ''}
                    {k.expiresAt ? ` · Exp: ${formatDateTime(k.expiresAt, lang)}` : ''}
                    {k.lastUsedAt ? ` · Last: ${formatDateTime(k.lastUsedAt, lang)}` : ''}
                  </div>
                </div>
                {!k.revoked && (
                  <button
                    type="button"
                    onClick={() => revokeApiKey(k.id)}
                    className="px-3 py-1 rounded-lg border border-[#EF4444]/40 text-[#EF4444] text-[11px] font-semibold whitespace-nowrap"
                  >
                    {lang === 'fa' ? 'لغو اعتبار' : 'Revoke'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
