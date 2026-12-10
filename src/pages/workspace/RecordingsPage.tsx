import React, { useCallback, useEffect, useState } from 'react';
import { Download, Edit3, Film, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RecordingItem } from '../../types/kasit';
import { formatBytes, formatDuration } from '../../utils/formatters';

export const RecordingsPage: React.FC = () => {
  const { lang, t, apiFetch, notify } = useApp();
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editClipNotes, setEditClipNotes] = useState('');

  const load = useCallback(async () => {
    try {
      const rRes = await apiFetch<{ recordings: RecordingItem[] }>('/api/v1/recordings');
      setRecordings(rRes.recordings || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const requestSignedDownload = async (id: string) => {
    try {
      const res = await apiFetch<{ signedUrl: string; expiresInSeconds: number }>(
        `/api/v1/recordings/${id}/signed-url`,
        { method: 'POST' }
      );
      window.location.href = res.signedUrl;
      notify(
        lang === 'fa'
          ? `لینک دانلود امضاشده با اعتبار ${res.expiresInSeconds} ثانیه صادر شد.`
          : `Signed download link issued (${res.expiresInSeconds}s TTL).`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const saveRecordingEdit = async (id: string) => {
    const res = await apiFetch<{ recording: RecordingItem }>(`/api/v1/recordings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: editTitle, clipNotes: editClipNotes }),
    });
    setRecordings((prev) => prev.map((r) => (r.id === id ? res.recording : r)));
    setEditingRecId(null);
    notify(lang === 'fa' ? 'یادداشت و عنوان ضبط ذخیره شد.' : 'Recording updated.', 'success');
  };

  const deleteRecording = async (id: string) => {
    await apiFetch(`/api/v1/recordings/${id}`, { method: 'DELETE' });
    setRecordings((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Film className="w-5 h-5 text-[#22C6A3]" />
          <span>{t.sidebar.recordings}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'فایل‌های ضبط‌شده خودکار استریم‌ها با فرمت MP4/MKV و لینک دانلود امضاشده زمان‌دار'
            : 'Automated MP4/MKV server recordings with clip notes and signed expiring download URLs'}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5">
        {recordings.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {lang === 'fa'
              ? 'هنوز ضبط سروری تکمیل نشده است. هنگام ساخت استریم گزینه «ضبط خودکار» را فعال کنید.'
              : 'No server recordings yet. Enable Server Recording when creating a stream.'}
          </p>
        ) : (
          <div className="space-y-3">
            {recordings.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold">{rec.title}</div>
                    <div className="text-xs font-mono text-slate-500 mt-1 tabular-nums">
                      {rec.format.toUpperCase()} · {rec.resolution} · {formatDuration(rec.durationSeconds)} ·{' '}
                      {formatBytes(rec.sizeBytes, lang)} · Retention {rec.retentionDays}d
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRecId(rec.id);
                        setEditTitle(rec.title);
                        setEditClipNotes(rec.clipNotes || '');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'یادداشت تدوین' : 'Notes'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => requestSignedDownload(rec.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'دانلود امضاشده' : 'Signed Download'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRecording(rec.id)}
                      className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {rec.clipNotes && editingRecId !== rec.id && (
                  <div className="text-xs text-slate-500 border-t border-slate-200 dark:border-[#23334E] pt-2">
                    {rec.clipNotes}
                  </div>
                )}
                {editingRecId === rec.id && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#23334E]">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
                    />
                    <textarea
                      rows={2}
                      value={editClipNotes}
                      onChange={(e) => setEditClipNotes(e.target.value)}
                      placeholder={lang === 'fa' ? 'نکات تدوین و زمان‌های مهم...' : 'Clip notes...'}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => saveRecordingEdit(rec.id)}
                        className="px-3 py-1 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                      >
                        {t.common.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRecId(null)}
                        className="px-3 py-1 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
