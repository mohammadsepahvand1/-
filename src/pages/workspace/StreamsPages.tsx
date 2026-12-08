import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  Key,
  Play,
  Plus,
  Power,
  Radio,
  ShieldCheck,
  Square,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORMS_SEED } from '../../data/platforms';
import { PlatformMark } from '../../components/PlatformMark';
import {
  AspectRatioMode,
  AudioCodec,
  HardwareAccel,
  LiveStreamSession,
  PlatformAccount,
  PlatformSpec,
  StreamProtocol,
  VideoCodec,
} from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

export const DestinationsAndKeysPage: React.FC<{ initialCustomOnly?: boolean }> = ({
  initialCustomOnly = false,
}) => {
  const { lang, t, apiFetch, notify } = useApp();
  const [platforms, setPlatforms] = useState<PlatformSpec[]>(PLATFORMS_SEED);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(initialCustomOnly ? 'custom-rtmp' : 'youtube');
  const [accountLabel, setAccountLabel] = useState('');
  const [protocol, setProtocol] = useState<StreamProtocol>('RTMP');
  const [serverUrl, setServerUrl] = useState('');
  const [streamKey, setStreamKey] = useState('');
  const [revealedKeys, setRevealedKeys] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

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

  const copyKey = async (id: string) => {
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Destination Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h1 className="text-base font-bold">
              {initialCustomOnly
                ? lang === 'fa'
                  ? 'اتصال سفارشی RTMP / RTMPS / SRT'
                  : 'Custom RTMP / RTMPS / SRT Endpoint'
                : lang === 'fa'
                ? 'افزودن حساب و مقصد پخش جدید'
                : 'Connect Platform Destination'}
            </h1>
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

        {/* Connected Accounts List */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Key className="w-4 h-4 text-[#38BDF8]" />
              <span>{lang === 'fa' ? 'مقصدها و کلیدهای متصل‌شده' : 'Connected Destinations & Keys'}</span>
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
              {accounts.map((acc) => {
                const isShown = Boolean(revealedKeys[acc.id]);
                return (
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
                          onClick={() => deleteAccount(acc.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#EF4444]"
                          title={t.common.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#23334E] text-xs">
                      <div className="font-mono text-slate-600 dark:text-slate-300" dir="ltr">
                        {isShown ? revealedKeys[acc.id] : acc.maskedStreamKey}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => revealOrHide(acc.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#23334E] hover:border-[#38BDF8]"
                        >
                          {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{isShown ? t.common.hide : t.common.show}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyKey(acc.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{t.common.copy}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const CreateStreamPage: React.FC = () => {
  const { lang, apiFetch, notify, navigate } = useApp();
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ingestType, setIngestType] = useState<'obs_rtmp' | 'web_studio' | 'mobile_webrtc' | 'prerecorded'>('obs_rtmp');
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [resolution, setResolution] = useState<'240p' | '360p' | '480p' | '720p' | '1080p' | '1440p' | '2160p'>('1080p');
  const [fps, setFps] = useState<24 | 25 | 30 | 50 | 60>(30);
  const [videoBitrateKbps, setVideoBitrateKbps] = useState(4500);
  const [audioBitrateKbps, setAudioBitrateKbps] = useState(128);
  const [keyframeIntervalSec, setKeyframeIntervalSec] = useState(2);
  const [videoCodec, setVideoCodec] = useState<VideoCodec>('H.264');
  const [audioCodec, setAudioCodec] = useState<AudioCodec>('AAC');
  const [hwAccel, setHwAccel] = useState<HardwareAccel>('none');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('16:9');
  const [cropMode, setCropMode] = useState<'scale' | 'crop' | 'pad'>('scale');
  const [adaptiveBitrate, setAdaptiveBitrate] = useState(true);
  const [recordEnabled, setRecordEnabled] = useState(true);
  const [recordFormat, setRecordFormat] = useState<'mp4' | 'mkv'>('mp4');
  const [createdKeyOnce, setCreatedKeyOnce] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts')
      .then((d) => setAccounts(d.accounts || []))
      .catch(() => {});
  }, [apiFetch]);

  // Compatibility warnings per selected destination platform
  const warnings: string[] = [];
  for (const aid of selectedAccountIds) {
    const acc = accounts.find((a) => a.id === aid);
    const spec = PLATFORMS_SEED.find((p) => p.slug === acc?.platformSlug);
    if (!spec) continue;
    if (!spec.supportedAspectRatios.includes(aspectRatio)) {
      warnings.push(
        lang === 'fa'
          ? `هشدار: ${spec.nameFa} از نسبت تصویر ${aspectRatio} پشتیبانی کامل ندارد (پیشنهادی: ${spec.supportedAspectRatios.join('/')}).`
          : `Warning: ${spec.nameEn} prefers ${spec.supportedAspectRatios.join('/')} over ${aspectRatio}.`
      );
    }
    if (videoBitrateKbps > spec.maxBitrateKbps) {
      warnings.push(
        lang === 'fa'
          ? `هشدار: بیت‌ریت ${videoBitrateKbps} Kbps از سقف ${spec.nameFa} (${spec.maxBitrateKbps} Kbps) بیشتر است.`
          : `Warning: Bitrate exceeds ${spec.nameEn} limit (${spec.maxBitrateKbps} Kbps).`
      );
    }
  }

  const toggleDest = (id: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ stream: LiveStreamSession; ingestKeyOnce: string }>('/api/v1/streams', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          ingestType,
          destinationIds: selectedAccountIds,
          recordEnabled,
          recordFormat,
          qualityProfile: {
            resolution,
            fps,
            videoBitrateKbps,
            audioBitrateKbps,
            keyframeIntervalSec,
            sampleRateHz: 48000,
            audioChannels: 2,
            videoCodec,
            audioCodec,
            hwAccel,
            aspectRatio,
            cropMode,
            adaptiveBitrate,
          },
        }),
      });
      setCreatedKeyOnce(res.ingestKeyOnce);
      notify(lang === 'fa' ? 'استریم ایجاد شد.' : 'Stream created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">
        {lang === 'fa' ? 'ساخت استریم و پروفایل کیفیت' : 'Create Multistream Session'}
      </h1>

      {createdKeyOnce && (
        <div className="rounded-2xl border border-[#22C55E]/50 bg-[#22C55E]/10 p-5 space-y-3">
          <div className="text-sm font-bold text-[#16A34A] dark:text-[#22C55E]">
            {lang === 'fa' ? 'استریم آماده است! کلید ورودی OBS:' : 'Stream Created! Ingest Key (shown once):'}
          </div>
          <div className="p-3 rounded-xl bg-[#0B1220] text-[#EEF4FF] font-mono text-xs space-y-1" dir="ltr">
            <div>Server: rtmp://ingest.kasitstream.local/live</div>
            <div>Stream Key: {createdKeyOnce}</div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate('/app/streams')}
              className="px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
            >
              {lang === 'fa' ? 'مدیریت استریم‌ها' : 'Go to Streams'}
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">{lang === 'fa' ? 'عنوان پخش' : 'Broadcast Title'}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{lang === 'fa' ? 'منبع ورودی' : 'Ingest Source'}</label>
            <select
              value={ingestType}
              onChange={(e) => setIngestType(e.target.value as typeof ingestType)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            >
              <option value="obs_rtmp">OBS / FFmpeg (RTMP)</option>
              <option value="web_studio">Kasit Browser Web Studio</option>
              <option value="mobile_webrtc">Mobile WebRTC</option>
              <option value="prerecorded">Pre-recorded Playlist</option>
            </select>
          </div>
        </div>

        {/* Quality Profile Grid */}
        <div className="pt-2 border-t border-slate-200 dark:border-[#23334E] space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'پروفایل تصویر، صدا و کدک' : 'Video, Audio & Codec Profile'}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Resolution</label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as typeof resolution)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              >
                {['240p', '360p', '480p', '720p', '1080p', '1440p', '2160p'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">FPS</label>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) as typeof fps)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              >
                {[24, 25, 30, 50, 60].map((f) => (
                  <option key={f} value={f}>{f} FPS</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Video Bitrate (Kbps)</label>
              <input
                type="number"
                min={500}
                max={50000}
                value={videoBitrateKbps}
                onChange={(e) => setVideoBitrateKbps(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Audio Bitrate (Kbps)</label>
              <input
                type="number"
                min={64}
                max={320}
                value={audioBitrateKbps}
                onChange={(e) => setAudioBitrateKbps(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Video Codec</label>
              <select
                value={videoCodec}
                onChange={(e) => setVideoCodec(e.target.value as VideoCodec)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              >
                <option value="H.264">H.264</option>
                <option value="H.265">H.265</option>
                <option value="AV1">AV1</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Audio Codec</label>
              <select
                value={audioCodec}
                onChange={(e) => setAudioCodec(e.target.value as AudioCodec)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              >
                <option value="AAC">AAC</option>
                <option value="Opus">Opus</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Hardware Accel</label>
              <select
                value={hwAccel}
                onChange={(e) => setHwAccel(e.target.value as HardwareAccel)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              >
                <option value="none">CPU (Stream Copy / x264)</option>
                <option value="nvenc">NVIDIA NVENC</option>
                <option value="qsv">Intel Quick Sync</option>
                <option value="vaapi">AMD AMF / VAAPI</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Aspect &amp; Crop</label>
              <div className="flex gap-1">
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatioMode)}
                  className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="1:1">1:1</option>
                </select>
                <select
                  value={cropMode}
                  onChange={(e) => setCropMode(e.target.value as typeof cropMode)}
                  className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
                >
                  <option value="scale">Scale</option>
                  <option value="crop">Crop</option>
                  <option value="pad">Pad</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-xs pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={adaptiveBitrate}
                onChange={(e) => setAdaptiveBitrate(e.target.checked)}
                className="accent-[#22C6A3]"
              />
              <span>Adaptive Bitrate</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={recordEnabled}
                onChange={(e) => setRecordEnabled(e.target.checked)}
                className="accent-[#22C6A3]"
              />
              <span>{lang === 'fa' ? 'ضبط خودکار روی سرور' : 'Server Recording'}</span>
            </label>
            {recordEnabled && (
              <select
                value={recordFormat}
                onChange={(e) => setRecordFormat(e.target.value as 'mp4' | 'mkv')}
                className="px-2 py-1 rounded-md border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              >
                <option value="mp4">MP4</option>
                <option value="mkv">MKV</option>
              </select>
            )}
            <label className="flex items-center gap-2">
              <span>Keyframe (sec):</span>
              <input
                type="number"
                min={1}
                max={5}
                value={keyframeIntervalSec}
                onChange={(e) => setKeyframeIntervalSec(Number(e.target.value))}
                className="w-14 px-2 py-1 rounded-md border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              />
            </label>
          </div>
        </div>

        {/* Select Destinations */}
        <div className="pt-2 border-t border-slate-200 dark:border-[#23334E] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'انتخاب مقصدهای پخش هم‌زمان' : 'Select Multistream Destinations'}</h2>
            <button
              type="button"
              onClick={() => navigate('/app/destinations')}
              className="text-xs text-[#0D9488] dark:text-[#22C6A3] hover:underline"
            >
              + {lang === 'fa' ? 'افزودن مقصد جدید' : 'Add Destination'}
            </button>
          </div>

          {accounts.length === 0 ? (
            <p className="text-xs text-slate-500">
              {lang === 'fa' ? 'هنوز مقصدی تعریف نکرده‌اید.' : 'No destination accounts yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {accounts.map((acc) => {
                const checked = selectedAccountIds.includes(acc.id);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => toggleDest(acc.id)}
                    className={`p-3 rounded-xl border text-start flex items-center justify-between gap-2 transition-colors ${
                      checked
                        ? 'border-[#22C6A3] bg-[#22C6A3]/10'
                        : 'border-slate-200 dark:border-[#23334E]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlatformMark slug={acc.platformSlug} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{acc.accountLabel}</div>
                        <div className="text-[11px] font-mono text-slate-500">{acc.protocol}</div>
                      </div>
                    </div>
                    {checked && <Check className="w-4 h-4 text-[#22C6A3] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {warnings.length > 0 && (
            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-1 text-xs text-amber-800 dark:text-amber-200">
              {warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
        >
          {lang === 'fa' ? 'ایجاد استریم' : 'Create Stream'}
        </button>
      </form>
    </div>
  );
};

export const StreamsManagementPage: React.FC = () => {
  const { lang, apiFetch, notify, navigate, lastWsEvent } = useApp();
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [addDestMap, setAddDestMap] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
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
    loadData();
  }, [loadData, lastWsEvent]);

  const startStream = async (id: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}/start`, {
      method: 'POST',
    });
    setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
    notify(lang === 'fa' ? 'تمام مقصدهای فعال استریم شروع شدند.' : 'Broadcast started.', 'success');
  };

  const stopStream = async (id: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${id}/stop`, {
      method: 'POST',
    });
    setStreams((prev) => prev.map((s) => (s.id === id ? res.stream : s)));
    notify(lang === 'fa' ? 'پخش متوقف شد.' : 'Broadcast stopped.', 'info');
  };

  const toggleDest = async (streamId: string, destId: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(
      `/api/v1/streams/${streamId}/destinations/${destId}/toggle`,
      { method: 'POST' }
    );
    setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
  };

  const addDestLive = async (streamId: string) => {
    const platformAccountId = addDestMap[streamId];
    if (!platformAccountId) return;
    const res = await apiFetch<{ stream: LiveStreamSession }>(`/api/v1/streams/${streamId}/destinations`, {
      method: 'POST',
      body: JSON.stringify({ platformAccountId }),
    });
    setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
    notify(lang === 'fa' ? 'مقصد به استریم اضافه شد.' : 'Destination added.', 'success');
  };

  const removeDest = async (streamId: string, destId: string) => {
    const res = await apiFetch<{ stream: LiveStreamSession }>(
      `/api/v1/streams/${streamId}/destinations/${destId}`,
      { method: 'DELETE' }
    );
    setStreams((prev) => prev.map((s) => (s.id === streamId ? res.stream : s)));
  };

  const deleteStream = async (id: string) => {
    await apiFetch(`/api/v1/streams/${id}`, { method: 'DELETE' });
    setStreams((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{lang === 'fa' ? 'مدیریت استریم‌ها و موتور رله' : 'Multistream Engine Console'}</h1>
        <button
          type="button"
          onClick={() => navigate('/app/streams/new')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'fa' ? 'ساخت استریم' : 'New Stream'}</span>
        </button>
      </div>

      {streams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-12 text-center space-y-3">
          <Radio className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-medium">{lang === 'fa' ? 'هنوز استریمی نساخته‌اید' : 'No streams created yet'}</p>
          <button
            type="button"
            onClick={() => navigate('/app/streams/new')}
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ساخت اولین استریم' : 'Create First Stream'}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {streams.map((stream) => (
            <div
              key={stream.id}
              className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold">{stream.title}</h2>
                    <span
                      className={`text-xs font-mono font-bold ${
                        stream.status === 'live' ? 'text-[#22C55E]' : 'text-slate-500'
                      }`}
                    >
                      {stream.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                    {stream.qualityProfile.resolution} · {stream.qualityProfile.fps}fps ·{' '}
                    {stream.qualityProfile.videoBitrateKbps} Kbps · {stream.qualityProfile.aspectRatio} · Node:{' '}
                    {stream.assignedNodeId || 'auto'} · Total: {formatDuration(stream.totalDurationSeconds)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {stream.status !== 'live' ? (
                    <button
                      type="button"
                      onClick={() => startStream(stream.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#22C55E] text-slate-950 text-xs font-bold"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'شروع هم‌زمان خروجی‌ها' : 'Start All Outputs'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => stopStream(stream.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EF4444] text-white text-xs font-bold"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'توقف هم‌زمان' : 'Stop All'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteStream(stream.id)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-slate-400 hover:text-[#EF4444]"
                    title="Delete stream"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Independent Destinations Grid */}
              <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-500">
                    {lang === 'fa'
                      ? 'مدیریت مستقل هر مقصد (توقف، افزودن یا حذف حین پخش بدون قطع سایرین)'
                      : 'Independent Destination Controls (live hot-add / hot-stop)'}
                  </div>
                  {accounts.length > 0 && (
                    <div className="flex items-center gap-2">
                      <select
                        value={addDestMap[stream.id] || ''}
                        onChange={(e) =>
                          setAddDestMap((prev) => ({ ...prev, [stream.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                      >
                        <option value="">{lang === 'fa' ? 'افزودن مقصد...' : 'Add destination...'}</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.accountLabel}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => addDestLive(stream.id)}
                        className="px-3 py-1.5 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>

                {stream.destinations.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {lang === 'fa' ? 'مقصدی متصل نیست.' : 'No destination bound.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {stream.destinations.map((dest) => (
                      <div
                        key={dest.id}
                        className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-3 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlatformMark slug={dest.platformSlug} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{dest.accountLabel}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {dest.status}
                              {dest.actualBitrateKbps ? ` · ${dest.actualBitrateKbps}k` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleDest(stream.id, dest.id)}
                            className={`p-1.5 rounded-lg border text-xs ${
                              dest.enabled
                                ? 'border-[#22C55E]/40 text-[#22C55E]'
                                : 'border-slate-300 dark:border-[#23334E] text-slate-400'
                            }`}
                            title="Toggle output"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeDest(stream.id, dest.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#EF4444]"
                            title="Remove destination"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="text-[11px] font-mono text-slate-400 flex justify-between">
                <span>Ingest: {stream.ingestUrl}</span>
                <span>{formatDateTime(stream.createdAt, lang)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
