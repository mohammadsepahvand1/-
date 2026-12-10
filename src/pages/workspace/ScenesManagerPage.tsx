import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Trash2, Video } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AspectRatioMode, StudioScene } from '../../types/kasit';

export const ScenesManagerPage: React.FC = () => {
  const { lang, t, apiFetch, notify, navigate } = useApp();
  const [scenes, setScenes] = useState<StudioScene[]>([]);
  const [name, setName] = useState('');
  const [layout, setLayout] = useState<'solo' | 'pip' | 'split' | 'screen_main'>('pip');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('16:9');
  const [virtualBgMode, setVirtualBgMode] = useState<'none' | 'blur' | 'slate_studio'>('none');
  const [lowerThirdTitle, setLowerThirdTitle] = useState('');
  const [lowerThirdSubtitle, setLowerThirdSubtitle] = useState('');
  const [tickerText, setTickerText] = useState('');
  const [showWatermark, setShowWatermark] = useState(true);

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
          virtualBgMode,
          lowerThirdTitle,
          lowerThirdSubtitle,
          tickerText,
          showWatermark,
        }),
      });
      setScenes((prev) => [...prev, res.scene]);
      setName('');
      setLowerThirdTitle('');
      setLowerThirdSubtitle('');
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#22C6A3]" />
          <span>{t.sidebar.scenes}</span>
        </h1>
        <button
          type="button"
          onClick={() => navigate('/app/studio')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
        >
          <Video className="w-4 h-4" />
          <span>{lang === 'fa' ? 'باز کردن استودیو' : 'Open Web Studio'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={createScene}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'ساخت صحنه جدید استودیو' : 'New Studio Scene'}</h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام صحنه (مثلاً گفت‌وگوی دونفره)' : 'Scene name'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as typeof layout)}
              className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            >
              <option value="solo">Solo</option>
              <option value="pip">PiP</option>
              <option value="split">Split Screen</option>
              <option value="screen_main">Screen Main</option>
            </select>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatioMode)}
              className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
            <select
              value={virtualBgMode}
              onChange={(e) => setVirtualBgMode(e.target.value as typeof virtualBgMode)}
              className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            >
              <option value="none">{lang === 'fa' ? 'پس‌زمینه عادی' : 'No BG'}</option>
              <option value="blur">{lang === 'fa' ? 'محو (Blur)' : 'Blur'}</option>
              <option value="slate_studio">{lang === 'fa' ? 'استودیو تیره' : 'Studio Slate'}</option>
            </select>
          </div>
          <input
            type="text"
            value={lowerThirdTitle}
            onChange={(e) => setLowerThirdTitle(e.target.value)}
            placeholder={lang === 'fa' ? 'عنوان زیرنویس مجری' : 'Lower-third title'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="text"
            value={lowerThirdSubtitle}
            onChange={(e) => setLowerThirdSubtitle(e.target.value)}
            placeholder={lang === 'fa' ? 'زیرعنوان / سمت مجری' : 'Lower-third subtitle'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="text"
            value={tickerText}
            onChange={(e) => setTickerText(e.target.value)}
            placeholder={lang === 'fa' ? 'متن متحرک (اختیاری)' : 'Ticker text (optional)'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={showWatermark}
              onChange={(e) => setShowWatermark(e.target.checked)}
              className="accent-[#22C6A3]"
            />
            <span>{lang === 'fa' ? 'نمایش واترمارک کاسیت استریم' : 'Show Kasit Watermark'}</span>
          </label>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {t.common.save}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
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
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{sc.name}</div>
                    <div className="text-xs font-mono text-slate-500 mt-1">
                      {sc.layout} · {sc.aspectRatio} · {sc.virtualBgMode}
                    </div>
                    {(sc.lowerThirdTitle || sc.lowerThirdSubtitle) && (
                      <div className="text-[11px] text-slate-500 mt-1 truncate">
                        {sc.lowerThirdTitle} {sc.lowerThirdSubtitle ? `— ${sc.lowerThirdSubtitle}` : ''}
                      </div>
                    )}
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

export default ScenesManagerPage;
