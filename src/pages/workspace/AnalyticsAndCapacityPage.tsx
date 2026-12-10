import React, { useEffect, useState } from 'react';
import { Activity, Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PostStreamReport } from '../../types/kasit';
import { calculateCapacity, formatDateTime, formatDuration } from '../../utils/formatters';

export const AnalyticsAndCapacityPage: React.FC = () => {
  const { lang, apiFetch } = useApp();
  const [concurrentStreams, setConcurrentStreams] = useState(100);
  const [inputBitrateKbps, setInputBitrateKbps] = useState(4500);
  const [avgDestinations, setAvgDestinations] = useState(4);
  const [postReports, setPostReports] = useState<PostStreamReport[]>([]);
  const [report, setReport] = useState<{
    streams: Array<{
      id: string;
      title: string;
      status: string;
      resolution: string;
      fps: number;
      videoBitrateKbps: number;
      totalDurationSeconds: number;
      destinationsCount: number;
      activeDestinationsCount: number;
    }>;
  }>({ streams: [] });

  useEffect(() => {
    Promise.all([
      apiFetch<typeof report>('/api/v1/viewer/report').then(setReport),
      apiFetch<{ reports: PostStreamReport[] }>('/api/v1/reports').then((r) => setPostReports(r.reports || [])),
    ]).catch(() => {});
  }, [apiFetch]);

  const cap = calculateCapacity(concurrentStreams, inputBitrateKbps, avgDestinations);
  const totalSec = report.streams.reduce((sum, s) => sum + s.totalDurationSeconds, 0);

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify({ report, postStreamReports: postReports, capacityEstimate: cap }, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kasit-analytics-${Date.now()}.json`;
    a.click();
  };

  const downloadCsv = () => {
    const header = 'Stream,StartedAt,DurationSec,AvgBitrateKbps,DroppedFrames,StabilityPct,Destinations\n';
    const rows = postReports
      .map((r) => `"${r.streamTitle.replace(/"/g, '""')}",${r.startedAt},${r.durationSeconds},${r.avgBitrateKbps},${r.droppedFrames},${r.stabilityPercent},${r.destinationsCount}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kasit-post-stream-reports-${Date.now()}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'گزارش‌های تحلیلی و ماشین‌حساب ظرفیت شبکه' : 'Analytics & Capacity Planner'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'پایش مصرف پهنای باند ورودی/خروجی و گزارش‌های خودکار سلامت پخش پس از اتمام هر استریم'
              : 'Live relay metrics, inbound/outbound bandwidth calculator and post-stream health reports'}
          </p>
        </div>
        <button
          type="button"
          onClick={downloadJson}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-semibold"
        >
          {lang === 'fa' ? 'خروجی JSON آمارها' : 'Export Analytics JSON'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'کل استریم‌های ثبت‌شده' : 'Recorded Streams'}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums">{report.streams.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'پخش‌های زنده فعال' : 'Currently Live'}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#22C6A3]">
            {report.streams.filter((s) => s.status === 'live').length}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'مجموع زمان پخش (ثانیه)' : 'Total Air Time (sec)'}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#38BDF8]">{totalSec}</div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5">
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
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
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
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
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
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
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

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">
              {lang === 'fa' ? 'گزارش‌های خودکار پس از پایان پخش (Post-Stream Reports)' : 'Auto-Generated Post-Stream Reports'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'fa'
                ? 'بلافاصله پس از توقف هر پخش زنده، مدت‌زمان، پایداری، افت فریم و میانگین بیت‌ریت ثبت می‌شود.'
                : 'Generated automatically whenever a live broadcast ends with stability and bitrate metrics.'}
            </p>
          </div>
          {postReports.length > 0 && (
            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? 'دانلود CSV گزارش‌ها' : 'Export CSV'}</span>
            </button>
          )}
        </div>
        {postReports.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {lang === 'fa'
              ? 'هنوز گزارشی ثبت نشده است. با شروع و توقف یک استریم، گزارش به‌صورت خودکار ساخته می‌شود.'
              : 'No post-stream reports yet. Stop any live stream to generate one automatically.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                <tr>
                  <th className="text-start py-2">{lang === 'fa' ? 'عنوان استریم' : 'Stream'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'مدت پخش' : 'Duration'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'میانگین بیت‌ریت' : 'Avg Bitrate'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'پایداری' : 'Stability'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'مقصدها' : 'Outputs'}</th>
                  <th className="text-end py-2">{lang === 'fa' ? 'زمان پایان' : 'Ended At'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                {postReports.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 font-semibold">{r.streamTitle}</td>
                    <td className="py-2.5 font-mono tabular-nums">{formatDuration(r.durationSeconds)}</td>
                    <td className="py-2.5 font-mono tabular-nums">{r.avgBitrateKbps} Kbps</td>
                    <td className="py-2.5 font-mono tabular-nums text-[#22C55E]">{r.stabilityPercent}%</td>
                    <td className="py-2.5 font-mono tabular-nums">{r.destinationsCount}</td>
                    <td className="py-2.5 text-end font-mono">{formatDateTime(r.endedAt, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
