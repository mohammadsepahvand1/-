import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, MessageSquare, Pin, RefreshCw, Search, ShieldAlert, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UnifiedChatMessage } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

const SPAM_PRESETS = ['casino', 'bet', 'crypto-airdrop', 'http://', 'https://', 'تبلیغ', 'رایگان'];

export const ModerationConsolePage: React.FC = () => {
  const { lang, apiFetch, notify, setPinnedChatComment } = useApp();
  const [messages, setMessages] = useState<UnifiedChatMessage[]>([]);
  const [bannedWords, setBannedWords] = useState<string[]>([]);
  const [bannedInput, setBannedInput] = useState('');
  const [filter, setFilter] = useState<'all' | 'spam' | 'hidden' | 'pinned'>('all');
  const [search, setSearch] = useState('');

  const loadQueue = useCallback(async () => {
    try {
      const res = await apiFetch<{ messages: UnifiedChatMessage[]; bannedWords: string[] }>(
        '/api/v1/moderation/queue'
      );
      setMessages(res.messages || []);
      setBannedWords(res.bannedWords || []);
      setBannedInput((res.bannedWords || []).join(', '));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error loading moderation queue', 'error');
    }
  }, [apiFetch, notify]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const patchMessage = async (
    id: string,
    patch: { isHidden?: boolean; isSpam?: boolean; isPinned?: boolean }
  ) => {
    const res = await apiFetch<{ message: UnifiedChatMessage }>(
      `/api/v1/moderation/messages/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    setMessages((prev) => prev.map((m) => (m.id === id ? res.message : m)));
    if (patch.isPinned !== undefined) {
      setPinnedChatComment(res.message.isPinned ? res.message : null);
    }
    notify(lang === 'fa' ? 'تغییر نظارتی اعمال شد.' : 'Moderation updated.', 'info');
  };

  const deleteMessage = async (id: string) => {
    await apiFetch(`/api/v1/moderation/messages/${id}`, { method: 'DELETE' });
    setMessages((prev) => prev.filter((m) => m.id !== id));
    notify(lang === 'fa' ? 'پیام به‌طور کامل حذف شد.' : 'Message deleted.', 'info');
  };

  const saveBanned = async () => {
    const words = bannedInput
      .split(/[,،]+/)
      .map((w) => w.trim())
      .filter(Boolean);
    await apiFetch('/api/v1/chat/banned-words', {
      method: 'POST',
      body: JSON.stringify({ words }),
    });
    setBannedWords(words);
    notify(lang === 'fa' ? 'فیلتر واژگان به‌روزرسانی شد.' : 'Word rules updated.', 'success');
  };

  const appendPresets = () => {
    const existing = new Set(
      bannedInput
        .split(/[,،]+/)
        .map((w) => w.trim())
        .filter(Boolean)
    );
    for (const w of SPAM_PRESETS) existing.add(w);
    setBannedInput(Array.from(existing).join(', '));
  };

  const totalCount = messages.length;
  const spamCount = messages.filter((m) => m.isSpam).length;
  const hiddenCount = messages.filter((m) => Boolean(m.isHidden)).length;
  const pinnedCount = messages.filter((m) => m.isPinned).length;

  const visible = messages.filter((m) => {
    if (filter === 'spam' && !m.isSpam) return false;
    if (filter === 'hidden' && !m.isHidden) return false;
    if (filter === 'pinned' && !m.isPinned) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.message.toLowerCase().includes(q) ||
      m.senderName.toLowerCase().includes(q) ||
      m.platformSlug.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#F59E0B]" />
            <span>{lang === 'fa' ? 'کنسول نظارت محتوا و چت (Moderator)' : 'Content & Chat Moderation'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'بازبینی پیام‌های مشکوک/اسپم، مخفی‌کردن یا پین‌کردن کامنت روی استودیوی پخش زنده و تنظیم واژگان ممنوعه'
              : 'Review flagged chat messages, hide/delete spam, pin comments on-screen, and manage banned dictionaries'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadQueue}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs font-semibold hover:border-[#22C6A3]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{lang === 'fa' ? 'بروزرسانی صف' : 'Refresh'}</span>
        </button>
      </div>

      {/* Live Moderation Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'کل پیام‌های رصدشده' : 'Total Monitored'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">{totalCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'اسپم شناسایی‌شده' : 'Flagged Spam'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#EF4444]">{spamCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'پیام‌های مخفی‌شده' : 'Hidden'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#F59E0B]">{hiddenCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'پین روی استودیو' : 'Pinned On-Air'}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#22C6A3]">{pinnedCount}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              { id: 'all', fa: 'همه پیام‌ها', en: 'All' },
              { id: 'spam', fa: 'مشکوک / اسپم', en: 'Spam' },
              { id: 'hidden', fa: 'مخفی‌شده', en: 'Hidden' },
              { id: 'pinned', fa: 'پین‌شده روی پخش', en: 'Pinned' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg border font-semibold ${
                filter === f.id
                  ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                  : 'border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]'
              }`}
            >
              {lang === 'fa' ? f.fa : f.en}
            </button>
          ))}
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'fa' ? 'جست‌وجو متن یا فرستنده...' : 'Search sender or content...'}
            className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          {visible.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-12">
              {lang === 'fa' ? 'پیامی در این صف وجود ندارد.' : 'No messages in queue.'}
            </div>
          ) : (
            visible.map((m) => (
              <div
                key={m.id}
                className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
                  m.isHidden
                    ? 'opacity-65 border-slate-300 dark:border-[#23334E] bg-slate-50 dark:bg-[#0B1220]'
                    : m.isSpam
                    ? 'border-[#EF4444]/40 bg-[#EF4444]/5'
                    : m.isPinned
                    ? 'border-[#22C6A3] bg-[#22C6A3]/10'
                    : 'border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-bold text-slate-900 dark:text-white">{m.senderName}</span>
                    <span>·</span>
                    <span className="font-mono">{m.platformSlug}</span>
                    <span>·</span>
                    <span>{formatDateTime(m.createdAt, lang)}</span>
                    {m.isSpam && <span className="text-[#EF4444] font-semibold">· SPAM</span>}
                    {m.isHidden && <span className="text-slate-500 font-semibold">· HIDDEN</span>}
                    {m.isPinned && <span className="text-[#22C6A3] font-semibold">· PINNED</span>}
                  </div>
                  <div className="text-sm">{m.message}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => patchMessage(m.id, { isPinned: !m.isPinned })}
                    className={`p-2 rounded-lg border ${
                      m.isPinned ? 'border-[#22C6A3] text-[#22C6A3]' : 'border-slate-200 dark:border-[#23334E]'
                    }`}
                    title={lang === 'fa' ? 'پین روی استودیو' : 'Pin'}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => patchMessage(m.id, { isHidden: !m.isHidden })}
                    className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#F59E0B]"
                    title={m.isHidden ? (lang === 'fa' ? 'بازگردانی' : 'Restore') : lang === 'fa' ? 'مخفی‌سازی' : 'Hide'}
                  >
                    {m.isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMessage(m.id)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#EF4444] hover:text-[#EF4444]"
                    title={lang === 'fa' ? 'حذف کامل' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#22C6A3]" />
              <span>{lang === 'fa' ? 'فیلتر واژگان ممنوعه' : 'Banned Word Rules'}</span>
            </h2>
            <button
              type="button"
              onClick={appendPresets}
              className="text-[11px] font-semibold text-[#38BDF8] hover:underline"
            >
              {lang === 'fa' ? '+ افزودن پیش‌فرض ضداسپم' : '+ Add Anti-Spam Presets'}
            </button>
          </div>
          <textarea
            rows={5}
            value={bannedInput}
            onChange={(e) => setBannedInput(e.target.value)}
            placeholder={lang === 'fa' ? 'واژه‌ها را با ویرگول جدا کنید...' : 'Comma-separated keywords...'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
          />
          <button
            type="button"
            onClick={saveBanned}
            className="w-full py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ذخیره قوانین ضداسپم' : 'Save Moderation Dictionary'}
          </button>
          <div className="text-[11px] text-slate-500">
            {lang === 'fa' ? 'واژگان فعال:' : 'Active rules:'}{' '}
            <span className="font-mono font-bold tabular-nums">{bannedWords.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
