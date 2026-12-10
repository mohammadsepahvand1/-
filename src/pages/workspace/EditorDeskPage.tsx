import React, { useCallback, useEffect, useState } from 'react';
import { Download, Film, FolderOpen, Search, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RecordingItem } from '../../types/kasit';
import { formatBytes, formatDuration } from '../../utils/formatters';

interface MediaFileRow {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export const EditorDeskPage: React.FC = () => {
  const { lang, apiFetch, notify, navigate } = useApp();
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [files, setFiles] = useState<MediaFileRow[]>([]);
  const [tab, setTab] = useState<'recordings' | 'files'>('recordings');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const loadAssets = useCallback(async () => {
    try {
      const res = await apiFetch<{ recordings: RecordingItem[]; files: MediaFileRow[] }>('/api/v1/recordings');
      setRecordings(res.recordings || []);
      setFiles(res.files || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const startEdit = (r: RecordingItem) => {
    setEditingId(r.id);
    setEditTitle(r.title);
    setEditNotes(r.clipNotes || '');
  };

  const saveEdit = async (id: string) => {
    const res = await apiFetch<{ recording: RecordingItem }>(`/api/v1/recordings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: editTitle, clipNotes: editNotes }),
    });
    setRecordings((prev) => prev.map((r) => (r.id === id ? res.recording : r)));
    setEditingId(null);
    notify(lang === 'fa' ? 'تغییرات و یادداشت‌های تدوین ذخیره شد.' : 'Clip metadata saved.', 'success');
  };

  const downloadSigned = async (id: string) => {
    const res = await apiFetch<{ signedUrl: string }>(`/api/v1/recordings/${id}/signed-url`, {
      method: 'POST',
    });
    window.location.href = res.signedUrl;
  };

  const deleteRecording = async (id: string) => {
    await apiFetch(`/api/v1/recordings/${id}`, { method: 'DELETE' });
    setRecordings((prev) => prev.filter((r) => r.id !== id));
    notify(lang === 'fa' ? 'فایل ضبط‌شده حذف شد.' : 'Recording removed.', 'info');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      notify(lang === 'fa' ? 'فایل در کتابخانه تدوین ثبت شد.' : 'Media file registered.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload error', 'error');
    }
  };

  const deleteFile = async (id: string) => {
    await apiFetch(`/api/v1/uploads/${id}`, { method: 'DELETE' });
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const q = search.trim().toLowerCase();
  const filteredRecordings = recordings.filter(
    (r) => !q || r.title.toLowerCase().includes(q) || (r.clipNotes || '').toLowerCase().includes(q)
  );
  const filteredFiles = files.filter((f) => !q || f.filename.toLowerCase().includes(q));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Film className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'میز کار تدوین‌گر و آرشیو (Editor)' : 'Media Editor & Archive Desk'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'مدیریت فایل‌های ضبط‌شده و آپلودها، ثبت تایم‌کدهای تدوین، دریافت لینک امضاشده و اتصال به Kasit AI'
              : 'Annotate highlight clip notes, manage media files, export signed downloads, and launch AI tools'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/app/ai')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-semibold"
          >
            Kasit AI
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/schedules')}
            className="px-3.5 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ساخت پلی‌لیست بازپخش' : 'Schedule Playlist'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#23334E] pb-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('recordings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
              tab === 'recordings'
                ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                : 'border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>{lang === 'fa' ? 'ضبط‌های استریم' : 'Stream Recordings'} ({recordings.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('files')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
              tab === 'files'
                ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                : 'border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{lang === 'fa' ? 'کتابخانه فایل‌های ویدئو' : 'Media Library'} ({files.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'fa' ? 'جست‌وجوی فایل یا یادداشت...' : 'Search clips or files...'}
              className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
            />
          </div>
          {tab === 'files' && (
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? 'آپلود رسانه' : 'Upload'}</span>
              <input type="file" accept="video/*,audio/*" onChange={handleFileUpload} className="hidden" />
            </label>
          )}
        </div>
      </div>

      {tab === 'recordings' ? (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          {filteredRecordings.length === 0 ? (
            <div className="text-xs text-slate-500 py-10 text-center">
              {lang === 'fa'
                ? 'ویدئوی ضبط‌شده‌ای یافت نشد.'
                : 'No recordings match your filter.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRecordings.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm">{r.title}</div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5 tabular-nums">
                        {r.format.toUpperCase()} · {r.resolution} · {formatDuration(r.durationSeconds)} ·{' '}
                        {formatBytes(r.sizeBytes, lang)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(r)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-semibold"
                      >
                        {lang === 'fa' ? 'ویرایش و یادداشت برش' : 'Edit & Clip Notes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSigned(r.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{lang === 'fa' ? 'دانلود امضاشده' : 'Signed Download'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRecording(r.id)}
                        className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {r.clipNotes && editingId !== r.id && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 p-2.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
                      <span className="font-semibold">{lang === 'fa' ? 'یادداشت تدوین: ' : 'Clip Notes: '}</span>
                      {r.clipNotes}
                    </div>
                  )}

                  {editingId === r.id && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-[#23334E]">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
                      />
                      <textarea
                        rows={3}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder={lang === 'fa' ? 'تایم‌کدهای مهم (مثلاً 00:12:40 معرفی محصول)...' : 'Key highlight timecodes...'}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(r.id)}
                          className="px-4 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                        >
                          {lang === 'fa' ? 'ذخیره' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs"
                        >
                          {lang === 'fa' ? 'انصراف' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 overflow-x-auto">
          {filteredFiles.length === 0 ? (
            <div className="text-xs text-slate-500 py-10 text-center">
              {lang === 'fa' ? 'فایل رسانه‌ای ثبت نشده است.' : 'No uploaded media files.'}
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-[#23334E]">
                <tr>
                  <th className="text-start py-2">{lang === 'fa' ? 'نام فایل' : 'Filename'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'فرمت' : 'MIME Type'}</th>
                  <th className="text-start py-2">{lang === 'fa' ? 'حجم' : 'Size'}</th>
                  <th className="text-end py-2">{lang === 'fa' ? 'حذف' : 'Delete'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#23334E]">
                {filteredFiles.map((f) => (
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
          )}
        </div>
      )}
    </div>
  );
};
