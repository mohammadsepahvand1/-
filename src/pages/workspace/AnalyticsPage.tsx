import React, { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveStreamSession, PlatformAccount, RecordingItem } from '../../types/kasit';
import { calculateCapacity, formatBytes, formatDuration } from '../../utils/formatters';

export const AnalyticsPage: React.FC = () => {
  const { lang, apiFetch } = useApp();
  const [concurrentStreams, setConcurrentStreams] = useState(100);
  const [inputBitrateKbps, setInputBitrateKbps] = useState(4500);
  const [avgDestinations, setAvgDestinations] = useState(4);
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);

  useEffect(() => {
    Promise.all([
      apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams'),
      apiFetch<{ accounts: PlatformAccount[] }>('/api/v1/platform-accounts'),
      apiFetch<{ recordings: RecordingItem[] }>('/api/v1/recordings'),
    ])
      .then(([sRes, aRes, rRes]) => {
        setStreams(sRes.streams || []);
        setAccounts(aRes.accounts || []);
        setRecordings(rRes.recordings || []);
      })
      .catch(() => {});
  }, [apiFetch]);

  const totalDuration = streams.reduce((acc, s) => acc + s.totalDurationSeconds, 0);
  const totalStorage = recordings.reduce((acc, r) => acc + r.sizeBytes, 0);
  const avgBitrate =
    streams.length > 0
      ? Math.round(streams.reduce((acc, s) => acc + s.qualityProfile.videoBitrateKbps, 0) / streams.length)
      : 0;
  const cap = calculateCapacity(concurrentStreams, inputBitrateKbps, avgDestinations);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Activity className="w-5 h-5 text-[#38BDF8]" />
        <span>{lang === 'fa' ? 'گزارش‌ها و ماشین‌حساب ظرفیت شبکه' : 'Analytics & Capacity Planner'}</span>
      </h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: lang === 'fa' ? 'کل استریم‌های من' : 'My Streams', val: String(streams.length) },
          { label: lang === 'fa' ? 'مجموع زمان پخش' : 'Total Broadcast Time', val: formatDuration(totalDuration) },
          { label: lang === 'fa' ? 'میانگین بیت‌ریت' : 'Avg Video Bitrate', val: avgBitrate ? `${avgBitrate} Kbps` : '0 Kbps' },
          { label: lang === 'fa' ? 'فضای ضبط مصرفی' : 'Storage Used', val: `${formatBytes(totalStorage, lang)} (${accounts.length} dest)` },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4"
          >
            <div className="text-xs text-slate-500">{card.label}</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0D9488] dark:text-[#22C6A3]">
              {card.val}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold">
            {lang === 'fa' ? 'فرمول محاسبه پهنای باند ورودی و خروجی' : 'Inbound & Outbound Bandwidth Formula'}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'پهنای باند ورودی = تعداد پخش‌های هم‌زمان × بیت‌ریت ورودی | پهنای باند خروجی = مجموع بیت‌ریت تمام مقصدهای فعال'
              : 'Inbound = Concurrent Streams × Input Bitrate | Outbound = Σ Active Destination Bitrates'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">
              {lang === 'fa' ? 'تعداد پخش هم‌زمان' : 'Concurrent Streams'}
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={concurrentStreams}
              onChange={(e) => setConcurrentStreams(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">
              {lang === 'fa' ? 'بیت‌ریت ورودی (Kbps)' : 'Input Bitrate (Kbps)'}
            </label>
            <input
              type="number"
              min={500}
              max={50000}
              value={inputBitrateKbps}
              onChange={(e) => setInputBitrateKbps(Math.max(500, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">
              {lang === 'fa' ? 'میانگین مقصدهای فعال هر پخش' : 'Avg Destinations / Stream'}
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={avgDestinations}
              onChange={(e) => setAvgDestinations(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]">
            <div className="text-xs text-slate-500">{lang === 'fa' ? 'پهنای باند ورودی' : 'Inbound Bandwidth'}</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#38BDF8]">
              {cap.inboundMbps} Mbps
            </div>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]">
            <div className="text-xs text-slate-500">{lang === 'fa' ? 'پهنای باند خروجی' : 'Outbound Bandwidth'}</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#22C6A3]">
              {cap.outboundMbps} Mbps
            </div>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]">
            <div className="text-xs text-slate-500">{lang === 'fa' ? 'جمع کل ترافیک شبکه' : 'Total Cluster Throughput'}</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
              {cap.totalMbps} Mbps
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
