import React, { useEffect, useState } from 'react';
import { Check, PlusCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORMS_SEED } from '../../data/platforms';
import { PlatformMark } from '../../components/PlatformMark';
import {
  AspectRatioMode,
  AudioCodec,
  HardwareAccel,
  LiveStreamSession,
  PlatformAccount,
  VideoCodec,
} from '../../types/kasit';

export const CreateStreamPage: React.FC = () => {
  const { lang, apiFetch, notify, navigate } = useApp();
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ingestType, setIngestType] = useState<LiveStreamSession['ingestType']>('obs_rtmp');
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
  const [failoverEnabled, setFailoverEnabled] = useState(true);
  const [failoverSlateTitle, setFailoverSlateTitle] = useState('در حال بازیابی موقت ارتباط');
  const [createdKeyOnce, setCreatedKeyOnce] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts')
      .then((d) => setAccounts(d.accounts || []))
      .catch(() => {});
  }, [apiFetch]);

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
          failoverEnabled,
          failoverSlateTitle,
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
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-[#22C6A3]" />
          <span>{lang === 'fa' ? 'ساخت استریم و پروفایل کیفیت' : 'Create Multistream Session'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'پیکربندی کدک، بیت‌ریت، نسبت تصویر و انتخاب مقصدهای پخش هم‌زمان'
            : 'Configure encoding profile, failover slate, recording and simultaneous destinations'}
        </p>
      </div>

      {createdKeyOnce && (
        <div className="rounded-xl border border-[#22C55E]/50 bg-[#22C55E]/10 p-5 space-y-3">
          <div className="text-sm font-bold text-[#16A34A] dark:text-[#22C55E]">
            {lang === 'fa' ? 'استریم آماده است! کلید ورودی OBS:' : 'Stream Created! Ingest Key (shown once):'}
          </div>
          <div className="p-3 rounded-lg bg-[#0B1220] text-[#EEF4FF] font-mono text-xs space-y-1" dir="ltr">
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
        className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">{lang === 'fa' ? 'عنوان پخش' : 'Broadcast Title'}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{lang === 'fa' ? 'منبع ورودی' : 'Ingest Source'}</label>
            <select
              value={ingestType}
              onChange={(e) => setIngestType(e.target.value as LiveStreamSession['ingestType'])}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            >
              <option value="obs_rtmp">OBS / FFmpeg (RTMP)</option>
              <option value="web_studio">Kasit Browser Web Studio</option>
              <option value="mobile_webrtc">Mobile WebRTC</option>
              <option value="prerecorded">Pre-recorded Playlist</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1">{lang === 'fa' ? 'توضیحات پخش (اختیاری)' : 'Description (optional)'}</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={lang === 'fa' ? 'شرح کوتاه برای آرشیو و تیم تولید' : 'Short notes for operators'}
            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
        </div>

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
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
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
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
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
                className="w-14 px-2 py-1 rounded-md border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={failoverEnabled}
                onChange={(e) => setFailoverEnabled(e.target.checked)}
                className="accent-[#22C6A3]"
              />
              <span>
                {lang === 'fa'
                  ? 'اسلاید اضطراری خودکار هنگام قطع ورودی (Failover Slate)'
                  : 'Enable Failover Standby Slate'}
              </span>
            </label>
            {failoverEnabled && (
              <input
                type="text"
                value={failoverSlateTitle}
                onChange={(e) => setFailoverSlateTitle(e.target.value)}
                placeholder={lang === 'fa' ? 'متن اسلاید اضطراری' : 'Failover banner title'}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
              />
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-[#23334E] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">
              {lang === 'fa' ? 'انتخاب مقصدهای پخش هم‌زمان' : 'Select Multistream Destinations'}
            </h2>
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
            <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 space-y-1 text-xs text-amber-800 dark:text-amber-200">
              {warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          className="px-6 py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
        >
          {lang === 'fa' ? 'ایجاد استریم' : 'Create Stream'}
        </button>
      </form>
    </div>
  );
};
