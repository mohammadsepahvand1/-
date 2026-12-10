import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AspectRatioMode, StudioScene } from '../../types/kasit';

export const ScenesManagerPage: React.FC = () => {
  const { lang, t, apiFetch, notify } = useApp();
  const [scenes, setScenes] = useState<StudioScene[]>([]);
  const [name, setName] = useState('');
  const [layout, setLayout] = useState<'solo' | 'pip' | 'split' | 'screen_main'>('pip');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('16:9');
  const [lowerThirdTitle, setLowerThirdTitle] = useState('');
  const [tickerText, setTickerText] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<{ scenes: StudioScene[] }>('/api/v1/studio/scenes');
    setScenes(res.scenes || []);
  }, [apiFetch]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const createScene = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ scene: StudioScene }>('/api/v1/studio/scenes', {
        method: 'POST',
        body: JSON.stringify({
          name,
          layout,
          aspectRatio,
          lowerThirdTitle,
          tickerText,
          showWatermark: true,
        }),
      });
      setScenes((prev) => [...prev, res.scene]);
      setName('');
      setLowerThirdTitle('');
      setTickerText('');
      notify(lang === 'fa' ? 'صحنه ذخیره شد.' : 'Scene saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const removeScene = async (id: string) => {
    await apiFetch(`/api/v1/studio/scenes/${id}`, { method: 'DELETE' });
    setScenes((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#22C6A3]" />
          <span>{t.sidebar.scenes}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'چیدمان‌های آماده استودیو، زیرنویس مجری و متن متحرک'
            : 'Saved Web Studio layouts, lower-thirds and live tickers'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={createScene}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'ساخت صحنه جدید استودیو' : 'New Studio Scene'}</h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام صحنه (مثلاً گفت‌وگوی دونفره)' : 'Scene name'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <div className="grid grid-cols-2 gap-3 text-xs">
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as typeof layout)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            >
              <option value="solo">Solo</option>
              <option value="pip">PiP</option>
              <option value="split">Split Screen</option>
              <option value="screen_main">Screen Main</option>
            </select>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatioMode)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
          </div>
          <input
            type="text"
            value={lowerThirdTitle}
            onChange={(e) => setLowerThirdTitle(e.target.value)}
            placeholder={lang === 'fa' ? 'عنوان زیرنویس مجری' : 'Lower-third title'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="text"
            value={tickerText}
            onChange={(e) => setTickerText(e.target.value)}
            placeholder={lang === 'fa' ? 'متن متحرک (اختیاری)' : 'Ticker text (optional)'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {t.common.save}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'صحنه‌های ذخیره‌شده' : 'Saved Scenes'}</h2>
          {scenes.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scenes.map((sc) => (
                <div
                  key={sc.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex justify-between items-start gap-3"
                >
                  <div>
                    <div className="text-sm font-bold">{sc.name}</div>
                    <div className="text-xs font-mono text-slate-500 mt-1">
                      {sc.layout} · {sc.aspectRatio}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeScene(sc.id)}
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
