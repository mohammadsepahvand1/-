import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Cpu, MessageSquare, Pin, Search, Send, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UnifiedChatMessage } from '../../types/kasit';
import { calculateCapacity, formatDateTime } from '../../utils/formatters';

export const UnifiedChatPage: React.FC = () => {
  const { lang, apiFetch, notify, lastWsEvent, setPinnedChatComment } = useApp();
  const [messages, setMessages] = useState<UnifiedChatMessage[]>([]);
  const [bannedWords, setBannedWords] = useState<string[]>([]);
  const [bannedInput, setBannedInput] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');

  const loadChat = useCallback(async () => {
    try {
      const res = await apiFetch<{ messages: UnifiedChatMessage[]; bannedWords: string[] }>('/api/v1/chat');
      setMessages(res.messages || []);
      setBannedWords(res.bannedWords || []);
      setBannedInput((res.bannedWords || []).join(', '));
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

  const visible = messages.filter((m) => {
    const matchesSearch =
      !search.trim() ||
      m.message.toLowerCase().includes(search.toLowerCase()) ||
      m.senderName.toLowerCase().includes(search.toLowerCase());
    const matchesPlatform = platformFilter === 'all' || m.platformSlug === platformFilter;
    return matchesSearch && matchesPlatform;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'مدیریت هم‌زمان کامنت‌ها (Unified Chat)' : 'Unified Live Chat Console'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'توجه شفاف: دریافت کامنت از پلتفرم‌های خارجی نیازمند اتصال OAuth/API رسمی همان پلتفرم است و تنها از طریق Stream Key امکان‌پذیر نیست.'
              : 'Note: External platform chat ingestion requires official per-platform OAuth/API modules, not Stream Key alone.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'fa' ? 'جست‌وجوی کامنت یا کاربر...' : 'Search messages...'}
                className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
              />
            </div>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            >
              <option value="all">{lang === 'fa' ? 'همه پلتفرم‌ها' : 'All Platforms'}</option>
              <option value="kasit-studio">Kasit Studio</option>
              <option value="youtube">YouTube (OAuth)</option>
              <option value="twitch">Twitch (OAuth)</option>
            </select>
          </div>

          <div className="min-h-[260px] max-h-[380px] overflow-y-auto space-y-2.5 border border-slate-100 dark:border-[#23334E] rounded-xl p-3 bg-[#F8FAFC] dark:bg-[#0B1220]">
            {visible.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-12">
                {lang === 'fa' ? 'پیامی ثبت نشده است.' : 'No chat messages yet.'}
              </div>
            ) : (
              visible.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl border flex items-start justify-between gap-3 text-xs ${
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
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? 'ارسال' : 'Send'}</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'فیلتر کلمات ممنوع و ضد اسپم' : 'Banned Words & Anti-Spam'}</h2>
          <textarea
            rows={4}
            value={bannedInput}
            onChange={(e) => setBannedInput(e.target.value)}
            placeholder={lang === 'fa' ? 'کلمات را با ویرگول جدا کنید...' : 'Comma-separated words...'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
          />
          <button
            type="button"
            onClick={saveBannedWords}
            className="w-full py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3]"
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
  );
};

export const KasitAIPage: React.FC = () => {
  const { lang, apiFetch, notify } = useApp();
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
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Cpu className="w-5 h-5 text-[#22C6A3]" />
          <span>Kasit AI Engine</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'طراحی‌شده برای مدل‌های متن‌باز محلی (Faster-Whisper, Vosk, Silero VAD, RNNoise, PyTorch/ONNX) بدون وابستگی اجباری به API پولی.'
            : 'Open-source local worker architecture (Faster-Whisper, Vosk, Silero VAD, RNNoise, PyTorch/ONNX) for Persian, English & Arabic.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={runAssist}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4"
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
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />

          <button
            type="submit"
            disabled={running}
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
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

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3 h-fit">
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

export const TeamsAndGuestsPage: React.FC<{ mode: 'teams' | 'guests' }> = ({ mode }) => {
  const { lang, apiFetch, notify } = useApp();
  const [members, setMembers] = useState<Array<{ id: string; email: string; name: string; role: string; status: string }>>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('stream_operator');

  useEffect(() => {
    apiFetch<{ members: typeof members }>('/api/v1/teams')
      .then((d) => setMembers(d.members || []))
      .catch(() => {});
  }, [apiFetch]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ member: (typeof members)[0] }>('/api/v1/teams', {
        method: 'POST',
        body: JSON.stringify({ email, name, role }),
      });
      setMembers((prev) => [...prev, res.member]);
      setEmail('');
      setName('');
      notify(lang === 'fa' ? 'دعوت‌نامه عضو تیم ثبت شد.' : 'Team member invited.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const remove = async (id: string) => {
    await apiFetch(`/api/v1/teams/${id}`, { method: 'DELETE' });
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Users className="w-5 h-5 text-[#22C6A3]" />
        <span>
          {mode === 'guests'
            ? lang === 'fa'
              ? 'مدیریت مهمانان (از استودیوی پخش زنده مدیریت می‌شود)'
              : 'Guest Management'
            : lang === 'fa'
            ? 'مدیریت تیم و سازمان'
            : 'Teams & Organization RBAC'}
        </span>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={invite}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'افزودن عضو جدید تیم' : 'Invite Team Member'}</h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام عضو' : 'Member name'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="member@company.com"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
          >
            <option value="organization_owner">Organization Owner</option>
            <option value="team_manager">Team Manager</option>
            <option value="stream_operator">Stream Operator</option>
            <option value="moderator">Moderator</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {lang === 'fa' ? 'ارسال دعوت' : 'Invite Member'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'اعضای تیم' : 'Team Members'}</h2>
          {members.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa' ? 'عضوی اضافه نشده است.' : 'No team members yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold">{m.name}</div>
                    <div className="text-slate-500 font-mono">
                      {m.email} · {m.role} · {m.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(m.id)}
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

export const AnalyticsAndCapacityPage: React.FC = () => {
  const { lang } = useApp();
  const [concurrentStreams, setConcurrentStreams] = useState(100);
  const [inputBitrateKbps, setInputBitrateKbps] = useState(4500);
  const [avgDestinations, setAvgDestinations] = useState(4);

  const cap = calculateCapacity(concurrentStreams, inputBitrateKbps, avgDestinations);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Activity className="w-5 h-5 text-[#38BDF8]" />
        <span>{lang === 'fa' ? 'گزارش‌ها و ماشین‌حساب ظرفیت شبکه' : 'Analytics & Capacity Planner'}</span>
      </h1>

      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold">
            {lang === 'fa' ? 'فرمول محاسبه پهنای باند ورودی و خروجی' : 'Inbound & Outbound Bandwidth Formula'}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'پهنای باند ورودی = تعداد پخش‌های هم‌زمان × بیت‌ریت ورودی | پهنای باند خروجی = مجموع بیت‌ریت تمام مقصدهای فعال'
              : 'Inbound = Concurrent Streams × Input Bitrate | Outbound = Σ Active Destination Bitrates'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">
              {lang === 'fa' ? 'تعداد پخش هم‌زمان' : 'Concurrent Streams'}
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={concurrentStreams}
              onChange={(e) => setConcurrentStreams(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">
              {lang === 'fa' ? 'بیت‌ریت ورودی (Kbps)' : 'Input Bitrate (Kbps)'}
            </label>
            <input
              type="number"
              min={500}
              max={50000}
              value={inputBitrateKbps}
              onChange={(e) => setInputBitrateKbps(Math.max(500, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">
              {lang === 'fa' ? 'میانگین مقصدهای فعال هر پخش' : 'Avg Destinations / Stream'}
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={avgDestinations}
              onChange={(e) => setAvgDestinations(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]">
            <div className="text-xs text-slate-500">{lang === 'fa' ? 'پهنای باند ورودی' : 'Inbound Bandwidth'}</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#38BDF8]">
              {cap.inboundMbps} Mbps
            </div>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]">
            <div className="text-xs text-slate-500">{lang === 'fa' ? 'پهنای باند خروجی' : 'Outbound Bandwidth'}</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#22C6A3]">
              {cap.outboundMbps} Mbps
            </div>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]">
            <div className="text-xs text-slate-500">{lang === 'fa' ? 'جمع کل ترافیک شبکه' : 'Total Cluster Throughput'}</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
              {cap.totalMbps} Mbps
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
