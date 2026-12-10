import React from 'react';
import { useApp } from '../context/AppContext';

export const CurrencySwitcher: React.FC = () => {
  const { currency, setCurrency } = useApp();
  return (
    <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-0.5 text-xs">
      {(['toman', 'rial', 'usd'] as const).map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => setCurrency(c)}
          className={`px-2.5 py-1 rounded-md transition ${
            currency === c
              ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          {c === 'toman' ? 'تومان' : c === 'rial' ? 'ریال' : 'USD'}
        </button>
      ))}
    </div>
  );
};
