import React, { useState } from 'react';
import { Cpu, Languages } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const KasitAIPage: React.FC = () => {
  const { lang, apiFetch, notify, navigate } = useApp();
  const [task, setTask] = useState<'metadata_generate' | 'bitrate_advice' | 'summarize'>('metadata_generate');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [engineUsed, setEngineUsed] = useState('');
  const [running, setRunning] = useState(false);

  const runAssist = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await apiFetch<{ engine: string; result: string }>('/api/v1/ai/assist', {
        method: 'POST',
        body: JSON.stringify({ task, input, targetLang: lang }),
      });
      setOutput(res.result);
      setEngineUsed(res.engine);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'AI error', 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#22C6A3]" />
            <span>Kasit AI Engine</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'هوش مصنوعی سمت سرور با مدل‌های Gemini Live Translation و Gemini Hydrogen برای تولید متادیتا، پیشنهاد بیت‌ریت و ترجمه گفتار زنده.'
              : 'Server-side Gemini AI assistant & Real-Time Speech-to-Speech Live Translation console for multilingual broadcasts.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/app/live-translate')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-bold"
        >
          <Languages className="w-4 h-4" />
          <span>{lang === 'fa' ? 'ورود به استودیوی ترجمه زنده صوتی' : 'Open Live Speech Translation'}</span>
        </button>
      </div>

      <div className="rounded-xl border border-[#22C6A3]/35 bg-[#22C6A3]/5 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 text-xs">
          <div className="font-bold text-[#0D9488] dark:text-[#22C6A3] flex items-center gap-1.5">
            <Languages className="w-4 h-4" />
            <span>
              {lang === 'fa'
                ? 'ترجمه صوتی زنده هم‌زمان (۷۰+ زبان · ۲۴kHz PCM)'
                : 'Real-Time Speech-to-Speech Translation (70+ Languages · 24kHz PCM)'}
            </span>
          </div>
          <p className="text-slate-600 dark:text-slate-300">
            {lang === 'fa'
              ? 'صدای مجری را به‌صورت لحظه‌ای به زبان مخاطبان بین‌المللی دوبله و زیرنویس کنید و مستقیماً روی تصویر استودیو نمایش دهید.'
              : 'Interpret live microphone audio directly into 70+ target languages with preset or mirrored speaker voices and live captions.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/live-translate')}
          className="px-3.5 py-2 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold hover:bg-[#22C6A3]/10"
        >
          {lang === 'fa' ? 'اجرای مترجم زنده ←' : 'Launch Interpreter →'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={runAssist}
          className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
        >
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'metadata_generate', fa: 'تولید عنوان، توضیح و هشتگ', en: 'Title & Hashtags' },
                { id: 'bitrate_advice', fa: 'پیشنهاد تنظیمات بیت‌ریت', en: 'Bitrate Advisor' },
                { id: 'summarize', fa: 'خلاصه‌سازی متن پخش', en: 'Broadcast Summary' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTask(item.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                  task === item.id
                    ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                    : 'border-slate-200 dark:border-[#23334E]'
                }`}
              >
                {lang === 'fa' ? item.fa : item.en}
              </button>
            ))}
          </div>

          <textarea
            rows={4}
            required
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              lang === 'fa'
                ? 'موضوع پخش زنده یا متن گفتار را بنویسید...'
                : 'Enter broadcast topic or transcript...'
            }
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />

          <button
            type="submit"
            disabled={running}
            className="px-5 py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {running ? '...' : lang === 'fa' ? 'اجرای پردازش هوش مصنوعی' : 'Run Kasit AI'}
          </button>

          {output && (
            <div className="p-4 rounded-xl border border-[#22C6A3]/40 bg-[#F8FAFC] dark:bg-[#0B1220] space-y-2">
              <div className="text-[11px] font-mono text-[#0D9488] dark:text-[#22C6A3]">
                Engine: {engineUsed}
              </div>
              <pre className="whitespace-pre-wrap text-xs leading-relaxed font-sans">{output}</pre>
            </div>
          )}
        </form>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3 h-fit">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'مدل‌ها و کتابخانه‌های هسته Worker' : 'Local AI Worker Stack'}</h2>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            {[
              ['Faster-Whisper / Whisper', 'ASR & Live Persian/English/Arabic Subtitles'],
              ['Vosk + Silero VAD', 'Low-latency offline speech & silence detection'],
              ['RNNoise', 'Real-time neural background noise suppression'],
              ['PyTorch / ONNX Runtime', 'Independent AI worker isolation (non-blocking relay)'],
              ['OpenCV / MediaPipe', 'Virtual background segmentation & highlight clips'],
            ].map(([name, desc]) => (
              <li key={name} className="p-2.5 rounded-lg border border-slate-100 dark:border-[#23334E]">
                <div className="font-mono font-semibold text-[#0D9488] dark:text-[#22C6A3]">{name}</div>
                <div className="text-slate-500 mt-0.5">{desc}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
