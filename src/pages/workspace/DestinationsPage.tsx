import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Key,
  Link2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORMS_SEED } from '../../data/platforms';
import { PlatformMark } from '../../components/PlatformMark';
import {
  PlatformAccount,
  PlatformSpec,
  StreamProtocol,
} from '../../types/kasit';

export const DestinationsPage: React.FC = () => {
  const { lang, t, apiFetch, notify, navigate } = useApp();
  const [platforms, setPlatforms] = useState<PlatformSpec[]>(PLATFORMS_SEED);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('youtube');
  const [accountLabel, setAccountLabel] = useState('');
  const [protocol, setProtocol] = useState<StreamProtocol>('RTMP');
  const [serverUrl, setServerUrl] = useState('');
  const [streamKey, setStreamKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editProtocol, setEditProtocol] = useState<StreamProtocol>('RTMP');
  const [editServerUrl, setEditServerUrl] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [pRes, aRes] = await Promise.all([
        fetch('/api/v1/platforms').then((r) => r.json()),
        apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts'),
      ]);
      if (Array.isArray(pRes.platforms)) setPlatforms(pRes.platforms);
      setAccounts(aRes.accounts || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const currentPlatform = platforms.find((p) => p.slug === selectedSlug) || platforms[0];

  useEffect(() => {
    if (currentPlatform) {
      setProtocol(currentPlatform.protocols[0] || 'RTMP');
      setServerUrl(currentPlatform.defaultServerUrl || '');
    }
  }, [selectedSlug, currentPlatform]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ account: PlatformAccount }>('/api/v1/platform-accounts', {
        method: 'POST',
        body: JSON.stringify({
          platformSlug: selectedSlug,
          accountLabel,
          protocol,
          serverUrl,
          streamKey,
        }),
      });
      setAccounts((prev) => [res.account, ...prev]);
      setAccountLabel('');
      setStreamKey('');
      notify(
        lang === 'fa'
          ? 'مقصد استریم با کلید رمزگذاری‌شده AES-256 ذخیره شد.'
          : 'Destination saved with AES-256 encrypted key.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save destination', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleAccount = async (acc: PlatformAccount) => {
    try {
      const res = await apiFetch<{ account: PlatformAccount }>(`/api/v1/platform-accounts/${acc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !acc.isEnabled }),
      });
      setAccounts((prev) => prev.map((a) => (a.id === acc.id ? res.account : a)));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const startEdit = (acc: PlatformAccount) => {
    setEditingId(acc.id);
    setEditLabel(acc.accountLabel);
    setEditProtocol(acc.protocol);
    setEditServerUrl(acc.serverUrl);
  };

  const saveEdit = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ account: PlatformAccount }>(`/api/v1/platform-accounts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          accountLabel: editLabel,
          protocol: editProtocol,
          serverUrl: editServerUrl,
        }),
      });
      setAccounts((prev) => prev.map((a) => (a.id === id ? res.account : a)));
      setEditingId(null);
      notify(lang === 'fa' ? 'تنظیمات مقصد به‌روزرسانی شد.' : 'Destination updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const deleteAccount = async (id: string) => {
    try {
      await apiFetch(`/api/v1/platform-accounts/${id}`, { method: 'DELETE' });
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      notify(lang === 'fa' ? 'مقصد حذف شد.' : 'Destination removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Link2 className="w-5 h-5 text-[#22C6A3]" />
          <span>{t.sidebar.destinations}</span>
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/app/keys')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
          >
            <Key className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{t.sidebar.keys}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/custom-rtmp')}
            className="px-3.5 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
          >
            {t.sidebar.customRtmp}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">
              {lang === 'fa' ? 'افزودن حساب و مقصد پخش جدید' : 'Connect Platform Destination'}
            </h2>
            <ShieldCheck className="w-4 h-4 text-[#22C6A3]" />
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {lang === 'fa'
              ? 'اتصال اصلی بدون نیاز به API Key است. می‌توانید چندین کانال از یک پلتفرم (مثلاً ۲ کانال یوتیوب یا ۳ کانال آپارات) ثبت کنید.'
              : 'Connect multiple channels per platform with encrypted Stream Keys. SSRF protection blocks private/localhost IPs.'}
          </p>

          <div>
            <label className="block text-xs font-medium mb-1">{lang === 'fa' ? 'انتخاب پلتفرم' : 'Platform'}</label>
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            >
              {platforms.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.nameFa} ({p.nameEn}) {p.verificationStatus === 'needs_review' ? '— نیازمند بررسی' : ''}
                </option>
              ))}
            </select>
          </div>

          {currentPlatform?.verificationStatus === 'needs_review' && (
            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {lang === 'fa'
                  ? 'این سرویس در وضعیت «نیازمند بررسی» قرار دارد. تنها در صورت داشتن Server URL و Stream Key رسمی، اطلاعات را وارد کنید.'
                  : 'Marked Needs Review. Enter credentials only if officially issued by the service.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">
                {lang === 'fa' ? 'عنوان کانال / حساب' : 'Account Label'}
              </label>
              <input
                type="text"
                required
                value={accountLabel}
                onChange={(e) => setAccountLabel(e.target.value)}
                placeholder={lang === 'fa' ? 'مثلاً کانال اصلی آپارات' : 'e.g. Main YouTube Channel'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{lang === 'fa' ? 'پروتکل' : 'Protocol'}</label>
              <select
                value={protocol}
                onChange={(e) => setProtocol(e.target.value as StreamProtocol)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
              >
                {(currentPlatform?.protocols || ['RTMP', 'RTMPS', 'SRT']).map((pr) => (
                  <option key={pr} value={pr}>
                    {pr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Server URL (RTMP / RTMPS / SRT)</label>
            <input
              type="text"
              dir="ltr"
              required
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="rtmp://... or rtmps://... or srt://..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Stream Key</label>
            <input
              type="password"
              dir="ltr"
              required
              value={streamKey}
              onChange={(e) => setStreamKey(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {submitting ? '...' : lang === 'fa' ? 'ذخیره امن مقصد' : 'Save Encrypted Destination'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">
              {lang === 'fa' ? 'کانال‌ها و مقصدهای متصل‌شده' : 'Connected Channels & Destinations'}
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{accounts.length}</span>
          </div>

          {accounts.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {lang === 'fa'
                ? 'هنوز هیچ مقصدی متصل نشده است. از فرم کناری اولین پلتفرم خود را اضافه کنید.'
                : 'No destinations connected yet. Add your first platform channel on the left.'}
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PlatformMark slug={acc.platformSlug} />
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{acc.accountLabel}</div>
                        <div className="text-xs font-mono text-slate-500 truncate" dir="ltr">
                          {acc.protocol} · {acc.serverUrl}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleAccount(acc)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                          acc.isEnabled
                            ? 'border-[#22C55E]/40 text-[#22C55E]'
                            : 'border-slate-300 dark:border-[#23334E] text-slate-500'
                        }`}
                      >
                        {acc.isEnabled ? t.common.enable : t.common.disable}
                      </button>
                      <button
                        type="button"
                        onClick={() => (editingId === acc.id ? setEditingId(null) : startEdit(acc))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#38BDF8]"
                        title={lang === 'fa' ? 'ویرایش' : 'Edit'}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAccount(acc.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#EF4444]"
                        title={t.common.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {editingId === acc.id && (
                    <form
                      onSubmit={(e) => saveEdit(e, acc.id)}
                      className="p-3 rounded-xl border border-[#38BDF8]/40 bg-white dark:bg-[#141F32] space-y-2.5 text-xs"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          placeholder={lang === 'fa' ? 'عنوان کانال' : 'Label'}
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                        />
                        <select
                          value={editProtocol}
                          onChange={(e) => setEditProtocol(e.target.value as StreamProtocol)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                        >
                          <option value="RTMP">RTMP</option>
                          <option value="RTMPS">RTMPS</option>
                          <option value="SRT">SRT</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        dir="ltr"
                        required
                        value={editServerUrl}
                        onChange={(e) => setEditServerUrl(e.target.value)}
                        placeholder="Server URL"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1 rounded-lg border border-slate-300 dark:border-[#23334E]"
                        >
                          {t.common.cancel}
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-1 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                        >
                          {t.common.save}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DestinationsPage;
