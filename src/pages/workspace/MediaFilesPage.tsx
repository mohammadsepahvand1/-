import React, { useCallback, useEffect, useState } from 'react';
import { FolderOpen, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatBytes } from '../../utils/formatters';

interface MediaFileRow {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export const MediaFilesPage: React.FC = () => {
  const { lang, t, apiFetch, notify } = useApp();
  const [files, setFiles] = useState<MediaFileRow[]>([]);

  const load = useCallback(async () => {
    try {
      const rRes = await apiFetch<{ files: MediaFileRow[] }>('/api/v1/recordings');
      setFiles(rRes.files || []);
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
      const res = await apiFetch<{ file: MediaFileRow }>('/api/v1/uploads', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'video/mp4',
          sizeBytes: file.size,
        }),
      });
      setFiles((prev) => [res.file, ...prev]);
      notify(lang === 'fa' ? 'فایل در کتابخانه رسانه ثبت شد.' : 'Media file registered.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload error', 'error');
    }
  };

  const deleteFile = async (id: string) => {
    await apiFetch(`/api/v1/uploads/${id}`, { method: 'DELETE' });
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-[#38BDF8]" />
            <span>{t.sidebar.files}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'کتابخانه فایل‌های ویدئویی و صوتی برای پخش زمان‌بندی‌شده و کانال‌های لوپ ۲۴/۷'
              : 'Uploaded audio/video library for scheduled playlists and 24/7 loop channels'}
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold cursor-pointer">
          <Upload className="w-4 h-4" />
          <span>{lang === 'fa' ? 'آپلود ویدئو یا فایل صوتی' : 'Upload Media File'}</span>
          <input type="file" accept="video/*,audio/*" onChange={handleFileSelect} className="hidden" />
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
        {files.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                <tr>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'نام فایل' : 'Filename'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'نوع' : 'Type'}</th>
                  <th className="text-start py-2.5">{lang === 'fa' ? 'حجم' : 'Size'}</th>
                  <th className="text-end py-2.5">{lang === 'fa' ? 'عملیات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                {files.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 font-semibold">{f.filename}</td>
                    <td className="py-2.5 font-mono">{f.mimeType}</td>
                    <td className="py-2.5 font-mono tabular-nums">{formatBytes(f.sizeBytes, lang)}</td>
                    <td className="py-2.5 text-end">
                      <button
                        type="button"
                        onClick={() => deleteFile(f.id)}
                        className="p-1 text-slate-400 hover:text-[#EF4444]"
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
