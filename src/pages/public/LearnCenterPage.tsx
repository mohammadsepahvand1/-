import React from 'react';
import { BookOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LearnCenterPage: React.FC = () => {
  const { lang } = useApp();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex items-center gap-3">
        <BookOpen className="w-6 h-6 text-[#0D9488] dark:text-[#22C6A3]" />
        <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
          {lang === 'fa' ? 'مرکز آموزش: راهنمای OBS و FFmpeg' : 'Training Center: OBS & FFmpeg Guides'}
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-3">
          <h2 className="text-lg font-bold">
            {lang === 'fa' ? '۱. تنظیمات استاندارد OBS Studio' : '1. OBS Studio Setup'}
          </h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc list-inside">
            <li>{lang === 'fa' ? 'مسیر Settings → Stream → Service: Custom' : 'Settings → Stream → Service: Custom'}</li>
            <li>
              {lang === 'fa' ? 'Server:' : 'Server:'}{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0B1220]">
                rtmp://ingest.kasitstream.local/live
              </code>
            </li>
            <li>{lang === 'fa' ? 'Keyframe Interval: دقیقاً 2 ثانیه (اجباری برای HLS/پلتفرم‌ها)' : 'Keyframe Interval: 2 seconds'}</li>
            <li>{lang === 'fa' ? 'Rate Control: CBR · Audio: AAC 128 Kbps 48kHz' : 'Rate Control: CBR · Audio: AAC 128 Kbps 48kHz'}</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-3">
          <h2 className="text-lg font-bold">
            {lang === 'fa' ? '۲. ارسال مستقیم با FFmpeg (بدون Shell ناامن)' : '2. FFmpeg Direct Relay Example'}
          </h2>
          <pre
            dir="ltr"
            className="text-xs font-mono p-4 rounded-xl bg-[#0B1220] text-[#EEF4FF] overflow-x-auto leading-relaxed"
          >
{`ffmpeg -re -i input.mp4 \\
  -c:v libx264 -preset veryfast -b:v 4500k \\
  -maxrate 4500k -bufsize 9000k -g 60 \\
  -c:a aac -b:a 128k -ar 48000 \\
  -f flv "rtmp://ingest.kasitstream.local/live/YOUR_KEY"`}
          </pre>
        </div>
      </div>
    </div>
  );
};

export default LearnCenterPage;
