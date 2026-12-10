import React, { useCallback, useEffect, useState } from 'react';
import { FolderOpen, Search, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatBytes, formatDateTime, formatDuration } from '../../utils/formatters';

interface MediaFileRow {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds?: number;
  createdAt: string;
}

async function probeMediaDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const isAudio = file.type.startsWith('audio/');
    const el = document.createElement(isAudio ? 'audio' : 'video');
    const url = URL.createObjectURL(file);
    const done = (secs: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(secs) && secs > 0 ? Math.round(secs) : 0);
    };
    const timer = setTimeout(() => done(0), 1500);
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      clearTimeout(timer);
      done(el.duration);
    };
    el.onerror = () => {
      clearTimeout(timer);
      done(0);
    };
    el.src = url;
  });
}

export const FilesPage: React.FC = () => {
  const { lang, t, apiFetch, notify } = useApp();
  const [files, setFiles] = useState<MediaFileRow[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ files: MediaFileRow[] }>('/api/v1/recordings');
      setFiles(res.files || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const durationSeconds = await probeMediaDuration(file);
      const res = await apiFetch<{ file: MediaFileRow }>('/api/v1/uploads', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'video/mp4',
          sizeBytes: file.size,
          durationSeconds,
        }),
      });
      setFiles((prev) => [res.file, ...prev]);
      notify(lang === 'fa' ? 'فایل در کتابخانه رسانه ثبت شد.' : 'Media file registered.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload error', 'error');
    }
    e.target.value = '';
  };

  const deleteFile = async (id: string) => {
    try {
      await apiFetch(`/api/v1/uploads/${id}`, { method: 'DELETE' });
      setFiles((prev) => prev.filter((f) => f.id !== id));
      notify(lang === 'fa' ? 'فایل حذف شد.' : 'File removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const totalSize = files.reduce((acc, f) => acc + f.sizeBytes, 0);
  const visible = files.filter(
    (f) =>
      !search.trim() ||
      f.filename.toLowerCase().includes(search.trim().toLowerCase()) ||
      f.mimeType.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-[#38BDF8]" />
            <span>{t.sidebar.files}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'مدیریت فایل‌های ویدئویی و صوتی برای پخش از قبل ضبط‌شده و لیست‌های پخش'
              : 'Video and audio asset library for pre-recorded playlists and scheduled rebroadcasts'}
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold cursor-pointer">
          <Upload className="w-4 h-4" />
          <span>{lang === 'fa' ? 'آپلود ویدئو یا فایل صوتی' : 'Upload Media File'}</span>
          <input type="file" accept="video/*,audio/*" onChange={handleFileSelect} className="hidden" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'تعداد فایل‌ها' : 'Registered Media Files'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">{files.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'حجم کل کتابخانه' : 'Library Volume'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#38BDF8]">
            {formatBytes(totalSize, lang)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'fa' ? 'جست‌وجوی نام یا فرمت فایل...' : 'Search media filename or MIME...'}
            className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
          />
        </div>

        {visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                <tr>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'نام فایل' : 'Filename'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'نوع' : 'Type'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'مدت' : 'Duration'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'حجم' : 'Size'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'تاریخ ثبت' : 'Added'}</th>
                  <th className="text-end py-2.5">{lang === 'fa' ? 'عملیات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                {visible.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 font-semibold">{f.filename}</td>
                    <td className="py-2.5 font-mono">{f.mimeType}</td>
                    <td className="py-2.5 font-mono tabular-nums">
                      {f.durationSeconds ? formatDuration(f.durationSeconds) : '—'}
                    </td>
                    <td className="py-2.5 font-mono tabular-nums">{formatBytes(f.sizeBytes, lang)}</td>
                    <td className="py-2.5 font-mono text-slate-500">{formatDateTime(f.createdAt, lang)}</td>
                    <td className="py-2.5 text-end">
                      <button
                        type="button"
                        onClick={() => deleteFile(f.id)}
                        className="p-1 text-slate-400 hover:text-[#EF4444]"
                        aria-label="Delete file"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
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

export default FilesPage;
