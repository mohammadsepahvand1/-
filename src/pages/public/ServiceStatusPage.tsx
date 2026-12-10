import React, { useEffect, useState } from 'react';
import { Activity, Server } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ServiceStatusPage: React.FC = () => {
  const { lang } = useApp();
  const [statusData, setStatusData] = useState<{
    uptimeSeconds: number;
    maintenanceMode: boolean;
    nodes: Array<{ id: string; name: string; region: string; role: string; status: string }>;
    hostMetrics: { cpuPercent: number; ramPercent: number; activeStreams: number };
  } | null>(null);

  useEffect(() => {
    fetch('/api/v1/status/public')
      .then((r) => r.json())
      .then((d) => setStatusData(d))
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="flex items-center gap-3">
        <Activity className="w-6 h-6 text-[#22C55E]" />
        <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
          {lang === 'fa' ? 'وضعیت لحظه‌ای سرویس‌ها و گره‌های رسانه' : 'Service & Media Node Status'}
        </h1>
      </div>

      {!statusData ? (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 text-sm text-slate-500">
          {lang === 'fa' ? 'در حال دریافت وضعیت واقعی سرور...' : 'Loading live host metrics...'}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'مصرف واقعی CPU میزبان' : 'Host CPU'}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
                {statusData.hostMetrics.cpuPercent}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'مصرف واقعی RAM میزبان' : 'Host RAM'}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
                {statusData.hostMetrics.ramPercent}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
              <div className="text-xs text-slate-500">{lang === 'fa' ? 'استریم‌های زنده فعال' : 'Active Live Streams'}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
                {statusData.hostMetrics.activeStreams}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {statusData.nodes.map((node) => (
              <div
                key={node.id}
                className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <Server className="w-5 h-5 text-[#38BDF8]" />
                  <div>
                    <div className="text-sm font-semibold">{node.name}</div>
                    <div className="text-xs font-mono text-slate-500">
                      {node.region} · {node.role}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#22C55E]">{node.status}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default ServiceStatusPage;
