import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Eye, EyeOff, Key, RefreshCw, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PlatformMark } from '../../components/PlatformMark';
import { LiveStreamSession, PlatformAccount } from '../../types/kasit';

export const StreamKeysPage: React.FC = () => {
  const { lang, t, apiFetch, notify, navigate } = useApp();
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, string>>({});
  const [rotatedKeys, setRotatedKeys] = useState<Record<string, string>>({});
  const [updatingKeyId, setUpdatingKeyId] = useState<string | null>(null);
  const [newKeyInput, setNewKeyInput] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [aRes, sRes] = await Promise.all([
        apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts'),
        apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams'),
      ]);
      setAccounts(aRes.accounts || []);
      setStreams(sRes.streams || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const revealOrHide = async (id: string) => {
    if (revealedKeys[id]) {
      setRevealedKeys((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }
    try {
      const res = await apiFetch<{ streamKey: string }>(`/api/v1/platform-accounts/${id}/reveal-key`, {
        method: 'POST',
      });
      setRevealedKeys((prev) => ({ ...prev, [id]: res.streamKey }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const copyDestKey = async (id: string) => {
    let key = revealedKeys[id];
    if (!key) {
      const res = await apiFetch<{ streamKey: string }>(`/api/v1/platform-accounts/${id}/reveal-key`, {
        method: 'POST',
      });
      key = res.streamKey;
    }
    await navigator.clipboard.writeText(key);
    notify(t.common.copied, 'success');
  };

  const saveNewDestKey = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!newKeyInput.trim()) return;
    try {
      const res = await apiFetch<{ account: PlatformAccount }>(`/api/v1/platform-accounts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ streamKey: newKeyInput.trim() }),
      });
      setAccounts((prev) => prev.map((a) => (a.id === id ? res.account : a)));
      setUpdatingKeyId(null);
      setNewKeyInput('');
      setRevealedKeys((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      notify(lang === 'fa' ? 'کلید جدید با AES-256 ذخیره شد.' : 'New AES-256 key saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const rotateIngestKey = async (streamId: string) => {
    try {
      const res = await apiFetch<{ stream: LiveStreamSession; ingestKeyOnce: string }>(
        `/api/v1/streams/${streamId}/rotate-key`,
        { method: 'POST' }
      );
      setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
      setRotatedKeys((prev) => ({ ...prev, [streamId]: res.ingestKeyOnce }));
      notify(lang === 'fa' ? 'کلید ورودی جدید تولید شد.' : 'New ingest key generated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Key className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'گاوصندوق کلیدهای استریم (AES-256-GCM)' : 'Encrypted Stream Keys Vault'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'مشاهده، کپی، تغییر کلیدهای مقصد و چرخش کلیدهای ورودی OBS استریم‌ها.'
              : 'Reveal, copy, rotate destination stream keys and OBS ingest keys securely.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/destinations')}
          className="px-4 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
        >
          + {lang === 'fa' ? 'افزودن مقصد جدید' : 'Add Destination'}
        </button>
      </div>

      {/* Outbound Destination Keys */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'کلیدهای خروجی پلتفرم‌ها' : 'Destination Output Keys'}</span>
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">{accounts.length}</span>
        </div>

        {accounts.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa' ? 'هنوز هیچ کلیدی ذخیره نشده است.' : 'No destination keys saved yet.'}
          </p>
        ) : (
          <div className="space-y-3">
            {accounts.map((acc) => {
              const isShown = Boolean(revealedKeys[acc.id]);
              return (
                <div
                  key={acc.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PlatformMark slug={acc.platformSlug} />
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{acc.accountLabel}</div>
                        <div className="text-xs font-mono text-slate-500 truncate" dir="ltr">
                          {acc.protocol} · {acc.serverUrl}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => revealOrHide(acc.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#38BDF8]"
                      >
                        {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isShown ? t.common.hide : t.common.show}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyDestKey(acc.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t.common.copy}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUpdatingKeyId(updatingKeyId === acc.id ? null : acc.id);
                          setNewKeyInput('');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-[#0D9488] dark:text-[#22C6A3]"
                      >
                        {lang === 'fa' ? 'تغییر کلید' : 'Replace Key'}
                      </button>
                    </div>
                  </div>

                  <div className="text-xs font-mono p-2.5 rounded-lg bg-white dark:bg-[#141F32] border border-slate-200 dark:border-[#23334E] break-all" dir="ltr">
                    {isShown ? revealedKeys[acc.id] : acc.maskedStreamKey}
                  </div>

                  {updatingKeyId === acc.id && (
                    <form onSubmit={(e) => saveNewDestKey(e, acc.id)} className="flex gap-2">
                      <input
                        type="password"
                        dir="ltr"
                        required
                        value={newKeyInput}
                        onChange={(e) => setNewKeyInput(e.target.value)}
                        placeholder={lang === 'fa' ? 'کلید استریم جدید...' : 'New Stream Key...'}
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-mono"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                      >
                        {t.common.save}
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inbound OBS / FFmpeg Stream Ingest Keys */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <h2 className="text-sm font-bold">
          {lang === 'fa' ? 'کلیدهای ورودی OBS / FFmpeg استریم‌ها' : 'Stream Ingest Keys (OBS / FFmpeg)'}
        </h2>
        {streams.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">{t.common.empty}</p>
        ) : (
          <div className="space-y-3">
            {streams.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm">{s.title}</div>
                  <div className="font-mono text-slate-500 mt-0.5 break-all" dir="ltr">
                    {s.ingestUrl} · {rotatedKeys[s.id] || s.maskedIngestKey}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {rotatedKeys[s.id] && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(rotatedKeys[s.id]);
                        notify(t.common.copied, 'success');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#22C55E] text-[#16A34A] dark:text-[#22C55E] font-semibold"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t.common.copy}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => rotateIngestKey(s.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] hover:border-[#38BDF8] font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{lang === 'fa' ? 'چرخش کلید' : 'Rotate Key'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StreamKeysPage;
