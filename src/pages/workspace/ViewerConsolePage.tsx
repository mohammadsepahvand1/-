import React, { useEffect, useState } from 'react';
import { Activity, Download, Search, Server } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MediaNodeInfo, PostStreamReport } from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

interface ViewerReportResponse {
  streams: Array<{
    id: string;
    title: string;
    status: string;
    ingestType: string;
    resolution: string;
    fps: number;
    videoBitrateKbps: number;
    totalDurationSeconds: number;
    destinationsCount: number;
    activeDestinationsCount: number;
    startedAt: string | null;
  }>;
  nodes: MediaNodeInfo[];
  generatedAt: string;
}

export const ViewerConsolePage: React.FC = () => {
  const { lang, apiFetch } = useApp();
  const [report, setReport] = useState<ViewerReportResponse>({
    streams: [],
    nodes: [],
    generatedAt: '',
  });
  const [postReports, setPostReports] = useState<PostStreamReport[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([
      apiFetch<ViewerReportResponse>('/api/v1/viewer/report').then(setReport),
      apiFetch<{ reports: PostStreamReport[] }>('/api/v1/reports').then((r) => setPostReports(r.reports || [])),
    ]).catch(() => {});
  }, [apiFetch]);

  const exportCsv = () => {
    const headers = ['id,title,status,resolution,fps,bitrate_kbps,duration_sec,destinations'];
    const rows = report.streams.map(
      (s) =>
        `"${s.id}","${s.title.replace(/"/g, '""')}",${s.status},${s.resolution},${s.fps},${s.videoBitrateKbps},${s.totalDurationSeconds},${s.activeDestinationsCount}/${s.destinationsCount}`
    );
    const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-viewer-report-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ telemetry: report, postStreamReports: postReports }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasit-viewer-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const q = search.trim().toLowerCase();
  const filteredStreams = report.streams.filter((s) => !q || s.title.toLowerCase().includes(q));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'پنل بیننده و ناظر گزارش (فقط‌خواندنی)' : 'Viewer Read-Only Report Console'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'مشاهده وضعیت استریم‌ها، پایداری پس از پخش و سلامت سرورها بدون دسترسی به کلیدها یا تغییر تنظیمات'
              : 'Stakeholder read-only live telemetry, post-stream stability reports, and media cluster health'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-semibold hover:border-[#22C6A3]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-semibold hover:border-[#38BDF8]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'استریم‌های در حال پخش' : 'Live Streams'}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#22C6A3]">
            {report.streams.filter((s) => s.status === 'live').length}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'کل استریم‌ها' : 'Total Streams'}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums">{report.streams.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'گره‌های سالم' : 'Healthy Nodes'}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#38BDF8]">
            {report.nodes.filter((n) => n.status === 'healthy').length} / {report.nodes.length}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 overflow-x-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'گزارش لحظه‌ای پخش‌ها' : 'Stream Telemetry Summary'}</h2>
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'fa' ? 'فیلتر عنوان استریم...' : 'Filter stream title...'}
              className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
          </div>
        </div>

        {filteredStreams.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa' ? 'استریمی ثبت نشده است.' : 'No streams recorded yet.'}
          </p>
        ) : (
          <table className="w-full text-xs text-start">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#23334E] text-slate-500">
                <th className="py-2 text-start">{lang === 'fa' ? 'عنوان' : 'Title'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'وضعیت' : 'Status'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'کیفیت' : 'Profile'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'مقصدها' : 'Destinations'}</th>
                <th className="py-2 text-start">{lang === 'fa' ? 'مدت‌زمان کل' : 'Duration'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
              {filteredStreams.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 font-semibold">{s.title}</td>
                  <td className="py-2.5 font-mono">
                    <span className={s.status === 'live' ? 'text-[#22C6A3]' : 'text-slate-500'}>
                      {s.status}
                    </span>
                  </td>
                  <td className="py-2.5 font-mono tabular-nums">
                    {s.resolution} · {s.fps}fps · {s.videoBitrateKbps} kbps
                  </td>
                  <td className="py-2.5 font-mono tabular-nums">
                    {s.activeDestinationsCount} / {s.destinationsCount}
                  </td>
                  <td className="py-2.5 font-mono tabular-nums">
                    {formatDuration(s.totalDurationSeconds)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'گزارش‌های پایداری پس از پخش' : 'Post-Stream Health Reports'}</h2>
          {postReports.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {lang === 'fa' ? 'هنوز گزارشی ثبت نشده است.' : 'No completed stream reports yet.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
              {postReports.map((pr) => (
                <div
                  key={pr.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold">{pr.streamTitle}</div>
                    <div className="text-slate-500 font-mono">
                      {formatDuration(pr.durationSeconds)} · {pr.avgBitrateKbps} kbps · {formatDateTime(pr.endedAt, lang)}
                    </div>
                  </div>
                  <span className="font-mono font-bold text-[#22C55E] tabular-nums">{pr.stabilityPercent}%</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Server className="w-4 h-4 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'سلامت گره‌های رله رسانه' : 'Media Relay Nodes Health'}</span>
          </h2>
          <div className="space-y-2 text-xs">
            {report.nodes.map((node) => (
              <div
                key={node.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold">{node.name}</div>
                  <div className="font-mono text-slate-500">{node.region} · {node.role}</div>
                </div>
                <div className="text-end font-mono tabular-nums">
                  <div className={node.status === 'healthy' ? 'text-[#22C55E]' : 'text-amber-500'}>{node.status}</div>
                  <div className="text-[11px] text-slate-500">
                    CPU {node.cpuPercent}% · {node.activeStreams}/{node.maxStreams}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
