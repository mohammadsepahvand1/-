import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Key, Radio, RefreshCw, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PlatformMark } from '../../components/PlatformMark';
import { LiveStreamSession, PlatformAccount } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

export const StreamKeysVaultPage: React.FC = () => {
  const { lang, t, apiFetch, notify } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [revealedIngestKeys, setRevealedIngestKeys] = useState<Record<string, string>>({});
  const [revealedDestKeys, setRevealedDestKeys] = useState<Record<string, string>>({});
  const [rotateInputs, setRotateInputs] = useState<Record<string, string>>({});

  const loadVault = useCallback(async () => {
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
    loadVault();
  }, [loadVault]);

  const rotateIngestKey = async (streamId: string) => {
    try {
      const res = await apiFetch<{ stream: LiveStreamSession; ingestKeyOnce: string }>(
        `/api/v1/streams/${streamId}/rotate-ingest-key`,
        { method: 'POST' }
      );
      setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
      setRevealedIngestKeys((prev) => ({ ...prev, [streamId]: res.ingestKeyOnce }));
      notify(
        lang === 'fa'
          ? 'کلید ورودی OBS جدید صادر شد (فقط همین یک‌بار نمایش داده می‌شود).'
          : 'New OBS ingest key rotated.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const revealDestKey = async (id: string) => {
    if (revealedDestKeys[id]) {
      setRevealedDestKeys((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }
    const res = await apiFetch<{ streamKey: string }>(`/api/v1/platform-accounts/${id}/reveal-key`, {
      method: 'POST',
    });
    setRevealedDestKeys((prev) => ({ ...prev, [id]: res.streamKey }));
  };

  const rotateDestKey = async (id: string) => {
    const newKey = rotateInputs[id];
    if (!newKey || newKey.trim().length < 4) {
      notify(lang === 'fa' ? 'کلید جدید (حداقل ۴ کاراکتر) را وارد کنید.' : 'Enter new key.', 'warning');
      return;
    }
    const res = await apiFetch<{ account: PlatformAccount }>(
      `/api/v1/platform-accounts/${id}/rotate-key`,
      {
        method: 'POST',
        body: JSON.stringify({ streamKey: newKey }),
      }
    );
    setAccounts((prev) => prev.map((a) => (a.id === id ? res.account : a)));
    setRotateInputs((prev) => ({ ...prev, [id]: '' }));
    notify(lang === 'fa' ? 'کلید مقصد با رمزنگاری AES-256 چرخش یافت.' : 'Destination key rotated.', 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Key className="w-5 h-5 text-[#22C6A3]" />
          <span>{lang === 'fa' ? 'خزانه امن کلیدهای استریم و چرخش کلید' : 'Stream Keys & Ingest Security Vault'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'مدیریت متمرکز کلیدهای ورودی OBS و کلیدهای مقصد رمزگذاری‌شده با AES-256-GCM همراه با قابلیت چرخش فوری (Key Rotation)'
            : 'Centralized AES-256-GCM vault for OBS ingest endpoints and destination stream key rotation'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'کلیدهای ورودی OBS / FFmpeg (Ingest Keys)' : 'OBS / FFmpeg Ingest Keys'}</span>
          </h2>
          {streams.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa' ? 'ابتدا یک استریم ایجاد کنید.' : 'Create a stream first.'}
            </p>
          ) : (
            <div className="space-y-3">
              {streams.map((st) => (
                <div
                  key={st.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm">{st.title}</span>
                    <button
                      type="button"
                      onClick={() => rotateIngestKey(st.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#38BDF8] text-[#38BDF8] font-semibold"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{lang === 'fa' ? 'چرخش کلید OBS' : 'Rotate Ingest Key'}</span>
                    </button>
                  </div>
                  <div className="font-mono text-slate-500" dir="ltr">
                    Server: {st.ingestUrl}
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono" dir="ltr">
                    <span>
                      Key: {revealedIngestKeys[st.id] || st.maskedIngestKey}
                    </span>
                    {revealedIngestKeys[st.id] && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(revealedIngestKeys[st.id]);
                          notify(t.common.copied, 'success');
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#22C6A3] text-[#22C6A3]"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{t.common.copy}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'کلیدهای خروجی پلتفرم‌ها (AES-256)' : 'Destination Platform Keys'}</span>
          </h2>
          {accounts.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa' ? 'هیچ مقصد متصلی وجود ندارد.' : 'No connected destinations.'}
            </p>
          ) : (
            <div className="space-y-3">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <PlatformMark slug={acc.platformSlug} size="sm" />
                      <div className="min-w-0">
                        <div className="font-bold truncate">{acc.accountLabel}</div>
                        <div className="font-mono text-[11px] text-slate-500" dir="ltr">
                          {revealedDestKeys[acc.id] || acc.maskedStreamKey}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => revealDestKey(acc.id)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#23334E]"
                    >
                      {revealedDestKeys[acc.id] ? t.common.hide : t.common.show}
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="password"
                      dir="ltr"
                      value={rotateInputs[acc.id] || ''}
                      onChange={(e) =>
                        setRotateInputs((prev) => ({ ...prev, [acc.id]: e.target.value }))
                      }
                      placeholder={lang === 'fa' ? 'جایگزینی با Stream Key جدید...' : 'Enter replacement stream key...'}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => rotateDestKey(acc.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold whitespace-nowrap"
                    >
                      {lang === 'fa' ? 'به‌روزرسانی کلید' : 'Rotate'}
                    </button>
                  </div>
                  {acc.lastRotatedAt && (
                    <div className="text-[11px] text-slate-500">
                      {lang === 'fa' ? 'آخرین چرخش کلید:' : 'Last rotated:'}{' '}
                      {formatDateTime(acc.lastRotatedAt, lang)}
                    </div>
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
