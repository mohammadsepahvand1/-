import React, { useCallback, useEffect, useState } from 'react';
import { HardDrive, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PlatformAccount, StreamProtocol } from '../../types/kasit';

export const CustomRtmpPage: React.FC = () => {
  const { lang, t, apiFetch, notify } = useApp();
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [accountLabel, setAccountLabel] = useState('');
  const [protocol, setProtocol] = useState<StreamProtocol>('RTMP');
  const [serverUrl, setServerUrl] = useState('');
  const [streamKey, setStreamKey] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const aRes = await apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts');
      setAccounts((aRes.accounts || []).filter((a) => ['custom-rtmp', 'custom-srt', 'nginx-rtmp', 'mediamtx', 'wowza', 'obs-relay'].includes(a.platformSlug)));
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const slug = protocol === 'SRT' ? 'custom-srt' : 'custom-rtmp';
      const res = await apiFetch<{ account: PlatformAccount }>('/api/v1/platform-accounts', {
        method: 'POST',
        body: JSON.stringify({
          platformSlug: slug,
          accountLabel,
          protocol,
          serverUrl,
          streamKey,
        }),
      });
      setAccounts((prev) => [res.account, ...prev]);
      setAccountLabel('');
      setServerUrl('');
      setStreamKey('');
      notify(
        lang === 'fa'
          ? 'سرور سفارشی با بررسی امنیتی SSRF ذخیره شد.'
          : 'Custom endpoint saved after SSRF verification.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Validation failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteAccount = async (id: string) => {
    await apiFetch(`/api/v1/platform-accounts/${id}`, { method: 'DELETE' });
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    notify(lang === 'fa' ? 'سرور سفارشی حذف شد.' : 'Custom endpoint deleted.', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'سرورهای سفارشی RTMP / RTMPS / SRT' : 'Custom RTMP / RTMPS / SRT Servers'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'اتصال به Nginx-RTMP، MediaMTX، SRS، Wowza یا CDN اختصاصی با مسدودسازی خودکار IPهای داخلی (SSRF Shield).'
              : 'Connect custom Nginx-RTMP, MediaMTX, SRS, or SRT endpoints with strict SSRF protection.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'ثبت سرور اختصاصی' : 'Add Custom Endpoint'}</h2>
            <ShieldCheck className="w-4 h-4 text-[#22C6A3]" />
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            {(['RTMP', 'RTMPS', 'SRT'] as StreamProtocol[]).map((pr) => (
              <button
                key={pr}
                type="button"
                onClick={() => setProtocol(pr)}
                className={`py-2 rounded-xl border font-mono font-semibold ${
                  protocol === pr
                    ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                    : 'border-slate-200 dark:border-[#23334E] text-slate-500'
                }`}
              >
                {pr}
              </button>
            ))}
          </div>

          <input
            type="text"
            required
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
            placeholder={lang === 'fa' ? 'نام سرور (مثلاً CDN اختصاصی)' : 'Endpoint label'}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />

          <input
            type="text"
            dir="ltr"
            required
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            placeholder={protocol === 'SRT' ? 'srt://stream.example.com:9000' : `${protocol.toLowerCase()}://stream.example.com/live`}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
          />

          <input
            type="password"
            dir="ltr"
            required
            value={streamKey}
            onChange={(e) => setStreamKey(e.target.value)}
            placeholder="Stream Key / Passphrase"
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {submitting ? '...' : lang === 'fa' ? 'اعتبارسنجی و ذخیره سرور' : 'Validate & Save Endpoint'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'سرورهای سفارشی فعال' : 'Active Custom Endpoints'}</h2>
          {accounts.length === 0 ? (
            <p className="text-xs text-slate-500 py-10 text-center">{t.common.empty}</p>
          ) : (
            <div className="space-y-3">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{acc.accountLabel}</div>
                    <div className="font-mono text-slate-500 mt-0.5 break-all" dir="ltr">
                      {acc.protocol} · {acc.serverUrl} · {acc.maskedStreamKey}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteAccount(acc.id)}
                    className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomRtmpPage;
