import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 end-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4">
      {toasts.map((toast) => {
        const colors =
          toast.type === 'success'
            ? 'border-[#22C55E]/40 bg-white dark:bg-[#141F32] text-slate-900 dark:text-[#EEF4FF]'
            : toast.type === 'error'
            ? 'border-[#EF4444]/40 bg-white dark:bg-[#141F32] text-slate-900 dark:text-[#EEF4FF]'
            : toast.type === 'warning'
            ? 'border-[#F59E0B]/40 bg-white dark:bg-[#141F32] text-slate-900 dark:text-[#EEF4FF]'
            : 'border-[#38BDF8]/40 bg-white dark:bg-[#141F32] text-slate-900 dark:text-[#EEF4FF]';

        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error' || toast.type === 'warning'
            ? AlertCircle
            : Info;

        const iconColor =
          toast.type === 'success'
            ? 'text-[#22C55E]'
            : toast.type === 'error'
            ? 'text-[#EF4444]'
            : toast.type === 'warning'
            ? 'text-[#F59E0B]'
            : 'text-[#38BDF8]';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${colors}`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <p className="text-xs leading-relaxed flex-1">{toast.text}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
              aria-label="Close notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
