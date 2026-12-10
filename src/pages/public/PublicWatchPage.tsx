import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Heart,
  MessageSquare,
  Radio,
  Send,
  Share2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ChannelTipEntry, UnifiedChatMessage } from '../../types/kasit';
import { formatDateTime, formatMoney } from '../../utils/formatters';

interface PublicWatchPayload {
  channel: {
    username: string;
    fullName: string;
    bio: string;
    tipsEnabled: boolean;
  };
  stream: {
    id: string;
    title: string;
    description: string;
    status: string;
    resolution: string;
    fps: number;
    aspectRatio: string;
    startedAt: string | null;
    failoverState: 'primary_ingest' | 'failover_engaged' | 'standby';
    fallbackLabel: string;
    destinationsCount: number;
  } | null;
  viewerCount: number;
  messages: UnifiedChatMessage[];
  recentTips: ChannelTipEntry[];
  usdToRialRate: number;
}

export const PublicWatchPage: React.FC<{ username: string }> = ({ username }) => {
  const { lang, currency, notify } = useApp();
  const [data, setData] = useState<PublicWatchPayload | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [viewerName, setViewerName] = useState('');
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const [tipSender, setTipSender] = useState('');
  const [tipAmount, setTipAmount] = useState(200000);
  const [tipMessage, setTipMessage] = useState('');
  const [sendingTip, setSendingTip] = useState(false);

  const tr = (fa: string, en: string, ar: string) =>
    lang === 'fa' ? fa : lang === 'ar' ? ar : en;

  const loadChannel = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/public/watch/${encodeURIComponent(username)}`);
      if (!res.ok) {
        setNotFound(true);
        return;
      }
      const payload = (await res.json()) as PublicWatchPayload;
      setData(payload);
      setNotFound(false);
    } catch {
      setNotFound(true);
    }
  }, [username]);

  useEffect(() => {
    loadChannel();
  }, [loadChannel]);

  // Real-time WebSocket subscription for live viewers, chat, tips, and failover updates
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const roomName = `watch:${username.toLowerCase()}`;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      ws.onopen = () => {
        ws?.send(JSON.stringify({ type: 'join_public_room', room: roomName }));
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event === 'watch:viewers' && typeof msg.payload?.viewerCount === 'number') {
            setData((prev) => (prev ? { ...prev, viewerCount: msg.payload.viewerCount } : prev));
          } else if (msg.event === 'chat:message' && msg.payload) {
            setData((prev) => {
              if (!prev) return prev;
              if (prev.messages.some((m) => m.id === msg.payload.id)) return prev;
              return { ...prev, messages: [...prev.messages, msg.payload] };
            });
          } else if (msg.event === 'watch:tip' && msg.payload) {
            setData((prev) => {
              if (!prev) return prev;
              if (prev.recentTips.some((t) => t.id === msg.payload.id)) return prev;
              return { ...prev, recentTips: [msg.payload, ...prev.recentTips] };
            });
          } else if (msg.event === 'watch:stream_updated' && msg.payload) {
            setData((prev) =>
              prev && prev.stream
                ? {
                    ...prev,
                    stream: {
                      ...prev.stream,
                      status: msg.payload.status ?? prev.stream.status,
                      title: msg.payload.title ?? prev.stream.title,
                      failoverState: msg.payload.failoverState ?? prev.stream.failoverState,
                      fallbackLabel: msg.payload.fallbackLabel ?? prev.stream.fallbackLabel,
                    },
                  }
                : prev
            );
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore
    }
    return () => {
      ws?.close();
    };
  }, [username]);

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setSendingChat(true);
    try {
      const res = await fetch(`/api/v1/public/watch/${encodeURIComponent(username)}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderName: viewerName || tr('بیننده', 'Viewer', 'مشاهد'), message: chatText }),
      });
      if (res.ok) {
        const d = await res.json();
        setChatText('');
        setData((prev) => {
          if (!prev || prev.messages.some((m) => m.id === d.message.id)) return prev;
          return { ...prev, messages: [...prev.messages, d.message] };
        });
      }
    } finally {
      setSendingChat(false);
    }
  };

  const sendTip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTip(true);
    try {
      const res = await fetch(`/api/v1/public/watch/${encodeURIComponent(username)}/tip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: tipSender || tr('حامی کانال', 'Supporter', 'داعم'),
          amountRial: Number(tipAmount),
          message: tipMessage,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error || 'Tip failed', 'error');
        return;
      }
      setTipMessage('');
      notify(tr('حمایت مالی شما با موفقیت ثبت و به کیف پول میزبان واریز شد.', 'Support tip sent to creator!', 'تم إرسال الدعم بنجاح!'), 'success');
    } finally {
      setSendingTip(false);
    }
  };

  if (notFound) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-3">
        <Radio className="w-10 h-10 text-slate-400 mx-auto" />
        <h1 className="text-xl font-bold">{tr('کانال پخش یافت نشد', 'Channel Not Found', 'القناة غير موجودة')}</h1>
        <p className="text-xs text-slate-500">@{username}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center text-xs text-slate-500">
        {tr('در حال بارگذاری صفحه تماشا...', 'Loading broadcast channel...', 'جارٍ تحميل صفحة البث...')}
      </div>
    );
  }

  const { channel, stream, viewerCount, messages, recentTips, usdToRialRate } = data;
  const isLive = stream?.status === 'live';
  const isFailover = isLive && stream?.failoverState === 'failover_engaged';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Branded Channel Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold">{channel.fullName}</h1>
            <span className="font-mono text-xs text-[#0D9488] dark:text-[#22C6A3]">@{channel.username}</span>
          </div>
          {channel.bio && <p className="text-xs text-slate-500">{channel.bio}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <Eye className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{viewerCount} {tr('تماشاگر آنلاین', 'watching', 'مشاهد')}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href);
              notify(tr('لینک کانال کپی شد.', 'Watch page URL copied.', 'تم نسخ رابط القناة.'), 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] font-sans font-semibold hover:border-[#22C6A3]"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{tr('اشتراک‌گذاری کانال', 'Share Channel', 'مشاركة القناة')}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Stage + Creator Tipping */}
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-[#0B1220] overflow-hidden">
            <div className="aspect-video flex flex-col items-center justify-center p-6 text-center space-y-3">
              {isFailover ? (
                <>
                  <AlertTriangle className="w-10 h-10 text-amber-400" />
                  <div className="text-xs font-mono text-amber-400 font-bold">
                    FAILOVER STANDBY SLATE ACTIVE
                  </div>
                  <h2 className="text-lg font-bold text-[#EEF4FF]">
                    {stream?.fallbackLabel || stream?.title}
                  </h2>
                  <p className="text-xs text-slate-400 max-w-md">
                    {tr(
                      'اتصال میزبان در حال بازیابی است؛ پخش زنده بدون قطع لینک ادامه دارد.',
                      'Host ingest reconnecting smoothly — standby slate active without dropping stream link.',
                      'جارٍ استعادة اتصال المضيف دون انقطاع البث.'
                    )}
                  </p>
                </>
              ) : isLive && stream ? (
                <>
                  <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#22C55E]">
                    <Radio className="w-4 h-4" />
                    <span>LIVE · {stream.resolution} · {stream.fps}fps · {stream.aspectRatio}</span>
                  </div>
                  <h2 className="text-2xl font-bold text-[#EEF4FF]">{stream.title}</h2>
                  {stream.description && (
                    <p className="text-xs text-slate-400 max-w-lg">{stream.description}</p>
                  )}
                  <div className="text-[11px] font-mono text-slate-500">
                    {tr('تعداد مقاصد هم‌زمان:', 'Active multistream outputs:', 'الوجهات النشطة:')} {stream.destinationsCount}
                  </div>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-9 h-9 text-slate-600" />
                  <h2 className="text-lg font-bold text-slate-200">
                    {stream?.title || channel.fullName}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {tr(
                      'پخش زنده در حال حاضر آفلاین است. می‌توانید در چت پیام بگذارید یا از کانال حمایت کنید.',
                      'Broadcast is currently offline. You can leave a chat message or send creator support below.',
                      'البث غير متصل حالياً. يمكنك إرسال رسالة أو دعم القناة أدناه.'
                    )}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Creator Support / Tip Box */}
          {channel.tipsEnabled && (
            <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[#EF4444]" />
                  <span>{tr('حمایت مالی زنده از سازنده محتوا (Donate)', 'Support Creator Directly', 'دعم صانع المحتوى')}</span>
                </h3>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {recentTips.length} {tr('حمایت اخیر', 'recent tips', 'دعم أخير')}
                </span>
              </div>

              <form onSubmit={sendTip} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
                <input
                  type="text"
                  value={tipSender}
                  onChange={(e) => setTipSender(e.target.value)}
                  placeholder={tr('نام شما', 'Your Name', 'اسمك')}
                  className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                />
                <input
                  type="number"
                  min={50000}
                  step={50000}
                  value={tipAmount}
                  onChange={(e) => setTipAmount(Number(e.target.value))}
                  className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
                />
                <input
                  type="text"
                  value={tipMessage}
                  onChange={(e) => setTipMessage(e.target.value)}
                  placeholder={tr('پیام حمایت روی استریم...', 'Shoutout message...', 'رسالة الدعم...')}
                  className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
                />
                <button
                  type="submit"
                  disabled={sendingTip}
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold disabled:opacity-60"
                >
                  {tr('ارسال حمایت', 'Send Tip', 'إرسال')}
                </button>
              </form>

              {recentTips.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-[#23334E] text-xs">
                  {recentTips.slice(0, 5).map((tip) => (
                    <div key={tip.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold">{tip.senderName}</span>
                        {tip.message && <span className="text-slate-500"> — {tip.message}</span>}
                      </div>
                      <span className="font-mono font-semibold text-[#0D9488] dark:text-[#22C6A3] tabular-nums">
                        {formatMoney(tip.amountRial, currency, lang, usdToRialRate)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Unified Channel Chat */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] flex flex-col h-[540px]">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#23334E] flex items-center justify-between text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#38BDF8]" />
              <span>{tr('چت زنده کانال', 'Live Channel Chat', 'الدردشة المباشرة')}</span>
            </span>
            <span className="font-mono text-slate-400 tabular-nums">{messages.length}</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
            {messages.length === 0 ? (
              <p className="text-slate-500 text-center py-8">
                {tr('اولین پیام را بنویسید...', 'Be the first to say hello...', 'كن أول من يرسل رسالة...')}
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="border-b border-slate-100 dark:border-[#23334E]/60 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0D9488] dark:text-[#22C6A3]">{m.senderName}</span>
                    <span className="font-mono text-[10px] text-slate-400">{formatDateTime(m.createdAt, lang)}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 mt-0.5">{m.message}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={sendChat} className="p-3 border-t border-slate-200 dark:border-[#23334E] space-y-2 text-xs">
            <input
              type="text"
              value={viewerName}
              onChange={(e) => setViewerName(e.target.value)}
              placeholder={tr('نام نمایشی شما', 'Display name', 'اسمك')}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={tr('پیام خود را بنویسید...', 'Write a message...', 'اكتب رسالة...')}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
              />
              <button
                type="submit"
                disabled={sendingChat}
                className="px-3.5 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PublicWatchPage;
