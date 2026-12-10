import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  HardDrive,
  PauseCircle,
  RefreshCw,
  Server,
  XCircle,
} from 'lucide-react';
import { DaemonHealthStatus, LanguageCode, SystemDiagnosticsOverview } from '../../types/kasit';
import { formatBytes, formatDateTime, formatDuration } from '../../utils/formatters';

interface DiagnosticsWidgetProps {
  diagnostics: SystemDiagnosticsOverview;
  lang: LanguageCode;
  refreshing: boolean;
  onRefresh: () => void;
}

type DaemonFilter = 'all' | 'running' | 'attention';

export const DiagnosticsWidget: React.FC<DiagnosticsWidgetProps> = ({
  diagnostics,
  lang,
  refreshing,
  onRefresh,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [daemonFilter, setDaemonFilter] = useState<DaemonFilter>('all');

  const tr = (fa: string, en: string, ar: string) =>
    lang === 'fa' ? fa : lang === 'ar' ? ar : en;

  const { daemons, storage, runtime } = diagnostics;

  const counts = useMemo(() => {
    let running = 0;
    let idle = 0;
    let degraded = 0;
    let offline = 0;
    for (const d of daemons) {
      if (d.status === 'running') running += 1;
      else if (d.status === 'idle') idle += 1;
      else if (d.status === 'degraded') degraded += 1;
      else offline += 1;
    }
    return { running, idle, degraded, offline, total: daemons.length };
  }, [daemons]);

  const filteredDaemons = useMemo(() => {
    if (daemonFilter === 'running') {
      return daemons.filter((d) => d.status === 'running');
    }
    if (daemonFilter === 'attention') {
      return daemons.filter((d) => d.status !== 'running');
    }
    return daemons;
  }, [daemons, daemonFilter]);

  const renderDaemonStatus = (status: DaemonHealthStatus['status']) => {
    if (status === 'running') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[#16A34A] dark:text-[#22C55E] font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('فعال', 'Running', 'نشط')}</span>
        </span>
      );
    }
    if (status === 'idle') {
      return (
        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
          <PauseCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('آماده‌به‌کار', 'Idle', 'خامل')}</span>
        </span>
      );
    }
    if (status === 'degraded') {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('مختل / هشدار', 'Degraded', 'متدهور')}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[#DC2626] dark:text-[#EF4444] font-semibold">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{tr('متوقف', 'Offline', 'متوقف')}</span>
      </span>
    );
  };

  const renderMountStatus = () => {
    if (storage.mountStatus === 'healthy') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[#16A34A] dark:text-[#22C55E] font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('سالم', 'Healthy', 'سليم')}</span>
        </span>
      );
    }
    if (storage.mountStatus === 'warning') {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('هشدار ظرفیت (≥۸۰٪)', 'Capacity Warning', 'تحذير السعة')}</span>
        </span>
      );
    }
    if (storage.mountStatus === 'critical') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[#DC2626] dark:text-[#EF4444] font-semibold">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('بحرانی (≥۹۲٪)', 'Critical', 'حرج')}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
        <PauseCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{tr('غیرقابل اندازه‌گیری', 'Unavailable', 'غير متاح')}</span>
      </span>
    );
  };

  const diskPct = storage.diskUsagePercent !== null ? Math.min(100, Math.max(0, storage.diskUsagePercent)) : 0;
  const diskBarColor =
    storage.mountStatus === 'critical'
      ? 'bg-[#EF4444]'
      : storage.mountStatus === 'warning'
      ? 'bg-amber-500'
      : 'bg-[#10B981] dark:bg-[#22C55E]';

  const heapPct =
    runtime.heapTotalMb > 0
      ? Math.min(100, Math.round((runtime.heapUsedMb / runtime.heapTotalMb) * 1000) / 10)
      : 0;

  const appStoredBytes = storage.recordingsBytes + storage.mediaFilesBytes + storage.storeDbBytes;
  const quotaUtilPct =
    storage.allocatedQuotaBytes > 0
      ? Math.min(100, Math.round(((storage.recordingsBytes + storage.mediaFilesBytes) / storage.allocatedQuotaBytes) * 1000) / 10)
      : null;

  return (
    <section
      aria-label={tr('عیب‌یابی سروهای استریم و سلامت ذخیره‌سازی', 'Streaming Server Daemons & Storage Health Diagnostics', 'تشخيص خدمات البث وصحة التخزين')}
      className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#23334E] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#0D9488] dark:text-[#22C6A3] shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#EEF4FF]">
              {tr(
                'عیب‌یابی سرویس‌های فعال استریم و سلامت فضای ذخیره‌سازی',
                'Streaming Server Daemons & Storage Health Diagnostics',
                'تشخيص خوادم البث النشطة وصحة التخزين'
              )}
            </h2>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-[#16A34A] dark:text-[#22C55E] font-semibold">
              {counts.running}/{counts.total} {tr('فعال', 'Running', 'نشط')}
            </span>
            {counts.idle > 0 && (
              <>
                <span>·</span>
                <span>
                  {counts.idle} {tr('آماده‌به‌کار', 'Idle', 'خامل')}
                </span>
              </>
            )}
            {(counts.degraded > 0 || counts.offline > 0) && (
              <>
                <span>·</span>
                <span className="text-[#DC2626] dark:text-[#EF4444] font-semibold">
                  {counts.degraded + counts.offline} {tr('نیازمند بررسی', 'Alerts', 'تنبيه')}
                </span>
              </>
            )}
            <span>·</span>
            <span>
              {storage.diskUsagePercent !== null
                ? `${tr('دیسک', 'Disk', 'القرص')} ${storage.diskUsagePercent}%`
                : `${tr('دیسک', 'Disk', 'القرص')} —`}
            </span>
            <span>·</span>
            <span>
              RSS {runtime.rssMb} MB · Load {runtime.loadAvg1m} ({runtime.cpuCount}c)
            </span>
            <span>·</span>
            <span>{formatDateTime(runtime.measuredAt, lang)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {expanded && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-0.5 text-[11px]">
              {(
                [
                  { id: 'all', fa: 'همه', en: 'All', ar: 'الكل' },
                  { id: 'running', fa: 'فعال', en: 'Running', ar: 'نشط' },
                  { id: 'attention', fa: 'آماده / هشدار', en: 'Idle / Alerts', ar: 'خامل / تنبيه' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDaemonFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    daemonFilter === opt.id
                      ? 'bg-white dark:bg-[#141F32] text-slate-900 dark:text-[#EEF4FF] shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-[#EEF4FF]'
                  }`}
                >
                  {tr(opt.fa, opt.en, opt.ar)}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#38BDF8] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{tr('به‌روزرسانی سنجش', 'Poll Diagnostics', 'تحديث القياس')}</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#0D9488]"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{expanded ? tr('جمع‌کردن', 'Collapse', 'طي') : tr('جزئیات', 'Expand', 'توسيع')}</span>
          </button>
        </div>
      </div>

      {/* Expandable Two-Column Diagnostics Matrix */}
      {expanded && (
        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x rtl:xl:divide-x-reverse divide-slate-200 dark:divide-[#23334E]">
          {/* Left: Active Streaming Server Daemons Table */}
          <div className="xl:col-span-7 p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 dark:text-[#EEF4FF]">
                {tr(
                  'دیمن‌ها و زیرسیستم‌های سرور استریم',
                  'Active Streaming Server Daemons',
                  'خدمات وخوادم البث النشطة'
                )}
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {filteredDaemons.length} / {daemons.length}
              </span>
            </div>

            {filteredDaemons.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {tr('موردی با این فیلتر یافت نشد.', 'No daemons match this filter.', 'لا توجد خدمات مطابقة لهذا المرشح.')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-[11px] text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                    <tr>
                      <th className="text-start py-2 font-semibold">{tr('سرویس / پروتکل', 'Daemon / Protocol', 'الخدمة / البروتوكول')}</th>
                      <th className="text-start py-2 font-semibold">{tr('وضعیت', 'State', 'الحالة')}</th>
                      <th className="text-start py-2 font-semibold">{tr('PID / پورت', 'PID / Port', 'المعرف / المنفذ')}</th>
                      <th className="text-start py-2 font-semibold">{tr('ترافیک / ورکر', 'Activity / Workers', 'النشاط / العمال')}</th>
                      <th className="text-end py-2 font-semibold">{tr('حافظه / آپتایم', 'Mem / Uptime', 'الذاكرة / التشغيل')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                    {filteredDaemons.map((d) => {
                      const daemonName = lang === 'fa' ? d.nameFa : lang === 'ar' ? d.nameAr : d.nameEn;
                      const daemonDetail = lang === 'fa' ? d.detailFa : lang === 'ar' ? d.detailAr : d.detailEn;
                      return (
                        <tr key={d.id}>
                          <td className="py-2.5 pe-3 align-top">
                            <div className="font-semibold text-slate-900 dark:text-[#EEF4FF]">{daemonName}</div>
                            <div className="font-mono text-[11px] text-slate-500">{d.protocolOrTransport}</div>
                          </td>
                          <td className="py-2.5 pe-3 align-top whitespace-nowrap">{renderDaemonStatus(d.status)}</td>
                          <td className="py-2.5 pe-3 align-top font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {d.pid !== null ? `PID ${d.pid}` : tr('داخلی', 'Internal', 'داخلي')}
                            {d.port !== null ? ` · :${d.port}` : ''}
                          </td>
                          <td className="py-2.5 pe-3 align-top font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
                            {daemonDetail}
                          </td>
                          <td className="py-2.5 align-top text-end font-mono text-[11px] tabular-nums text-slate-500 whitespace-nowrap">
                            <div>
                              {d.memoryRssMb !== null
                                ? `${d.memoryRssMb} MB`
                                : tr('اشتراکی', 'Shared', 'مشترك')}
                            </div>
                            <div className="text-[10px] text-slate-400">{formatDuration(d.uptimeSeconds)}</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right: Storage Health & Process Telemetry */}
          <div className="xl:col-span-5 divide-y divide-slate-200 dark:divide-[#23334E]">
            {/* Host Volume Health */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800 dark:text-[#EEF4FF] inline-flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-[#38BDF8]" />
                  <span>{tr('سلامت دیسک و حجم ذخیره‌سازی', 'Storage Health & Volume Capacity', 'صحة التخزين وسعة القرص')}</span>
                </span>
                {renderMountStatus()}
              </div>

              {storage.diskTotalBytes !== null && storage.diskUsedBytes !== null && storage.diskFreeBytes !== null ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300">
                      {formatBytes(storage.diskUsedBytes, lang)} / {formatBytes(storage.diskTotalBytes, lang)}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-[#EEF4FF]">{diskPct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-sm bg-slate-100 dark:bg-[#0B1220] overflow-hidden">
                    <div className={`h-full ${diskBarColor}`} style={{ width: `${diskPct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                    <span>
                      {tr('فضای آزاد:', 'Free:', 'المساحة الحرة:')} {formatBytes(storage.diskFreeBytes, lang)}
                    </span>
                    <span>
                      {tr('داده برنامه:', 'App footprint:', 'حجم بيانات التطبيق:')} {formatBytes(appStoredBytes, lang)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  {tr(
                    'سنجش سطح سیستم‌عامل در این محیط در دسترس نیست؛ آمار فایل‌های برنامه در ادامه نمایش داده می‌شود.',
                    'OS volume statfs unavailable in this runtime; application storage metrics shown below.',
                    'قياس القرص غير متاح في هذه البيئة؛ تعرض مقاييس تخزين التطبيق أدناه.'
                  )}
                </p>
              )}
            </div>

            {/* Application Storage Breakdown */}
            <div className="p-5 space-y-2.5 text-xs">
              <div className="font-bold text-slate-800 dark:text-[#EEF4FF]">
                {tr('تفکیک فضای ذخیره‌سازی برنامه', 'Application Storage Breakdown', 'تفصيل مساحة تخزين التطبيق')}
              </div>
              <dl className="divide-y divide-slate-100 dark:divide-[#23334E]">
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">
                    {tr('آرشیو ضبط ابری (Recordings)', 'Cloud DVR Recordings', 'تسجيلات السحابة')}
                  </dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-[#EEF4FF]">
                    {storage.recordingsCount} · {formatBytes(storage.recordingsBytes, lang)}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">
                    {tr('کتابخانه فایل‌های رسانه‌ای', 'Uploaded Media Assets', 'مكتبة ملفات الوسائط')}
                  </dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-[#EEF4FF]">
                    {storage.mediaFilesCount} · {formatBytes(storage.mediaFilesBytes, lang)}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">
                    {tr('پایگاه وضعیت سیستم', 'System State Store', 'مخزن حالة النظام')}
                  </dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-[#EEF4FF]">
                    {formatBytes(storage.storeDbBytes, lang)}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">
                    {tr('کل سهمیه تخصیص‌یافته کاربران', 'Allocated User Quota', 'الحصة المخصصة للمستخدمين')}
                  </dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-[#EEF4FF]">
                    {formatBytes(storage.allocatedQuotaBytes, lang)}
                    {quotaUtilPct !== null ? ` (${quotaUtilPct}% ${tr('مصرف', 'used', 'مستخدم')})` : ''}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">
                    {tr('سیاست نگهداری خودکار', 'Auto-Retention Policy', 'سياسة الاحتفاظ التلقائي')}
                  </dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-[#EEF4FF]">
                    {storage.retentionDays} {tr('روز', 'days', 'يوم')}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Runtime Worker Memory */}
            <div className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-[#EEF4FF] inline-flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-[#0D9488] dark:text-[#22C6A3]" />
                  <span>{tr('حافظه پروسه ورکر (Heap / RSS)', 'Worker Process Memory (Heap / RSS)', 'ذاكرة معالج الخادم')}</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                  {heapPct}% heap
                </span>
              </div>
              <div className="h-1.5 w-full rounded-sm bg-slate-100 dark:bg-[#0B1220] overflow-hidden">
                <div className="h-full bg-[#38BDF8]" style={{ width: `${heapPct}%` }} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500">
                <span>
                  Heap: {runtime.heapUsedMb} / {runtime.heapTotalMb} MB
                </span>
                <span>
                  RSS: {runtime.rssMb} MB · Ext: {runtime.externalMb} MB
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
