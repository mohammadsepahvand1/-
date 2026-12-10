import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Pin, Search, Send, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UnifiedChatMessage } from '../../types/kasit';
import { formatDateTime } from '../../utils/formatters';

export const UnifiedChatPage: React.FC = () => {
  const { lang, apiFetch, notify, lastWsEvent, setPinnedChatComment } = useApp();
  const [messages, setMessages] = useState<UnifiedChatMessage[]>([]);
  const [bannedWords, setBannedWords] = useState<string[]>([]);
  const [bannedInput, setBannedInput] = useState('');
  const [macros, setMacros] = useState<string[]>([]);
  const [newMacro, setNewMacro] = useState('');
  const [hideSpam, setHideSpam] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');

  const loadChat = useCallback(async () => {
    try {
      const res = await apiFetch<{ messages: UnifiedChatMessage[]; bannedWords: string[]; macros?: string[] }>('/api/v1/chat');
      setMessages(res.messages || []);
      setBannedWords(res.bannedWords || []);
      setBannedInput((res.bannedWords || []).join(', '));
      setMacros(res.macros || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadChat();
  }, [loadChat, lastWsEvent]);

  const sendMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    try {
      const res = await apiFetch<{ message: UnifiedChatMessage }>('/api/v1/chat', {
        method: 'POST',
        body: JSON.stringify({ message: newMessage, platformSlug: 'kasit-studio' }),
      });
      setMessages((prev) => [...prev, res.message]);
      setNewMessage('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const togglePin = async (id: string) => {
    const res = await apiFetch<{ message: UnifiedChatMessage }>(`/api/v1/chat/${id}/pin`, {
      method: 'POST',
    });
    setMessages((prev) =>
      prev.map((m) => ({
        ...m,
        isPinned: m.id === id ? res.message.isPinned : false,
      }))
    );
    setPinnedChatComment(res.message.isPinned ? res.message : null);
    notify(
      res.message.isPinned
        ? lang === 'fa'
          ? 'کامنت روی استودیوی پخش پین شد.'
          : 'Comment pinned to Studio overlay.'
        : lang === 'fa'
        ? 'پین برداشته شد.'
        : 'Unpinned.',
      'info'
    );
  };

  const saveBannedWords = async () => {
    const words = bannedInput
      .split(/[,،]+/)
      .map((w) => w.trim())
      .filter(Boolean);
    await apiFetch('/api/v1/chat/banned-words', {
      method: 'POST',
      body: JSON.stringify({ words }),
    });
    setBannedWords(words);
    notify(lang === 'fa' ? 'فهرست کلمات ممنوع ذخیره شد.' : 'Banned words saved.', 'success');
  };

  const saveMacrosList = async (nextMacros: string[]) => {
    const res = await apiFetch<{ macros: string[] }>('/api/v1/chat/macros', {
      method: 'POST',
      body: JSON.stringify({ macros: nextMacros }),
    });
    setMacros(res.macros || []);
  };

  const addMacro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMacro.trim()) return;
    await saveMacrosList([...macros, newMacro.trim()]);
    setNewMacro('');
    notify(lang === 'fa' ? 'پاسخ آماده اضافه شد.' : 'Quick macro saved.', 'success');
  };

  const sendMacro = async (text: string) => {
    const res = await apiFetch<{ message: UnifiedChatMessage }>('/api/v1/chat', {
      method: 'POST',
      body: JSON.stringify({ message: text, platformSlug: 'kasit-studio' }),
    });
    setMessages((prev) => [...prev, res.message]);
  };

  const visible = messages.filter((m) => {
    if (hideSpam && m.isSpam) return false;
    if (m.isHidden) return false;
    const matchesSearch =
      !search.trim() ||
      m.message.toLowerCase().includes(search.toLowerCase()) ||
      m.senderName.toLowerCase().includes(search.toLowerCase());
    const matchesPlatform = platformFilter === 'all' || m.platformSlug === platformFilter;
    return matchesSearch && matchesPlatform;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-[#38BDF8]" />
          <span>{lang === 'fa' ? 'مدیریت هم‌زمان کامنت‌ها (Unified Chat)' : 'Unified Live Chat Console'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'توجه شفاف: دریافت کامنت از پلتفرم‌های خارجی نیازمند اتصال OAuth/API رسمی همان پلتفرم است و تنها از طریق Stream Key امکان‌پذیر نیست.'
            : 'Note: External platform chat ingestion requires official per-platform OAuth/API modules, not Stream Key alone.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'fa' ? 'جست‌وجوی کامنت یا کاربر...' : 'Search messages...'}
                className="w-full ps-9 pe-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
              />
            </div>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            >
              <option value="all">{lang === 'fa' ? 'همه پلتفرم‌ها' : 'All Platforms'}</option>
              <option value="kasit-studio">Kasit Studio</option>
              <option value="youtube">YouTube (OAuth)</option>
              <option value="twitch">Twitch (OAuth)</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs px-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hideSpam}
                onChange={(e) => setHideSpam(e.target.checked)}
                className="accent-[#22C6A3]"
              />
              <span>{lang === 'fa' ? 'مخفی‌سازی اسپم' : 'Hide Spam'}</span>
            </label>
          </div>

          <div className="min-h-[260px] max-h-[380px] overflow-y-auto space-y-2.5 border border-slate-100 dark:border-[#23334E] rounded-lg p-3 bg-[#F8FAFC] dark:bg-[#0B1220]">
            {visible.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-12">
                {lang === 'fa' ? 'پیامی ثبت نشده است.' : 'No chat messages yet.'}
              </div>
            ) : (
              visible.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-lg border flex items-start justify-between gap-3 text-xs ${
                    m.isSpam
                      ? 'border-[#EF4444]/40 bg-[#EF4444]/5'
                      : m.isPinned
                      ? 'border-[#22C6A3] bg-[#22C6A3]/10'
                      : 'border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-bold text-slate-900 dark:text-[#EEF4FF]">{m.senderName}</span>
                      <span>·</span>
                      <span className="font-mono">{m.platformSlug}</span>
                      <span>·</span>
                      <span className="font-mono uppercase">{m.detectedLang}</span>
                      {m.isSpam && <span className="text-[#EF4444] font-semibold">· SPAM</span>}
                      <span>·</span>
                      <span>{formatDateTime(m.createdAt, lang)}</span>
                    </div>
                    <div className="text-sm">{m.message}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePin(m.id)}
                    className={`p-1.5 rounded-lg border shrink-0 ${
                      m.isPinned
                        ? 'border-[#22C6A3] text-[#22C6A3]'
                        : 'border-slate-200 dark:border-[#23334E] text-slate-400'
                    }`}
                    title="Pin to Studio Overlay"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={sendMsg} className="flex gap-2">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder={lang === 'fa' ? 'ارسال پیام یا پاسخ در استودیو...' : 'Send studio chat message...'}
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? 'ارسال' : 'Send'}</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-4 space-y-4 h-fit">
          <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-[#22C6A3]" />
              <span>{lang === 'fa' ? 'پاسخ‌های سریع آماده (Quick Macros)' : 'Quick-Reply Macros'}</span>
            </h2>
            <form onSubmit={addMacro} className="flex gap-2">
              <input
                type="text"
                value={newMacro}
                onChange={(e) => setNewMacro(e.target.value)}
                placeholder={lang === 'fa' ? 'متن ماکرو جدید...' : 'New quick macro...'}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
              >
                +
              </button>
            </form>
            {macros.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                {lang === 'fa' ? 'ماکرویی ثبت نشده است.' : 'No quick replies saved yet.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {macros.map((mac, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs">
                    <button
                      type="button"
                      onClick={() => sendMacro(mac)}
                      className="text-start flex-1 truncate hover:text-[#22C6A3]"
                      title="Send now"
                    >
                      {mac}
                    </button>
                    <button
                      type="button"
                      onClick={() => saveMacrosList(macros.filter((_, idx) => idx !== i))}
                      className="text-slate-400 hover:text-[#EF4444]"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
            <h2 className="text-sm font-bold">{lang === 'fa' ? 'فیلتر کلمات ممنوع و ضد اسپم' : 'Banned Words & Anti-Spam'}</h2>
            <textarea
              rows={3}
              value={bannedInput}
              onChange={(e) => setBannedInput(e.target.value)}
              placeholder={lang === 'fa' ? 'کلمات را با ویرگول جدا کنید...' : 'Comma-separated words...'}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
            <button
              type="button"
              onClick={saveBannedWords}
              className="w-full py-2 rounded-lg border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
            >
              {lang === 'fa' ? 'ذخیره فیلتر کلمات' : 'Save Word Filter'}
            </button>
            <div className="text-[11px] text-slate-500">
              {lang === 'fa' ? 'تعداد کلمات فعال:' : 'Active rules:'}{' '}
              <span className="font-mono font-semibold">{bannedWords.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
