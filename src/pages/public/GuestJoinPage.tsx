import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  Radio,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface GuestRoomPayload {
  guest: {
    id: string;
    roomCode: string;
    guestName: string;
    status: 'waiting' | 'admitted' | 'muted' | 'removed';
    micMuted: boolean;
    camEnabled: boolean;
    createdAt: string;
  };
  host: { username: string; fullName: string } | null;
  liveStreamTitle: string | null;
}

export const GuestJoinPage: React.FC<{ roomCode: string }> = ({ roomCode }) => {
  const { lang, currency, notify } = useApp();
  const [room, setRoom] = useState<GuestRoomPayload | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [deviceConnected, setDeviceConnected] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const tr = (fa: string, en: string, ar: string) =>
    lang === 'fa' ? fa : lang === 'ar' ? ar : en;

  const loadRoom = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/public/guest/${encodeURIComponent(roomCode)}`);
      if (!res.ok) {
        setNotFound(true);
        return;
      }
      const data = (await res.json()) as GuestRoomPayload;
      setRoom(data);
      setDisplayName((prev) => prev || data.guest.guestName);
      setNotFound(false);
    } catch {
      setNotFound(true);
    }
  }, [roomCode]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  // Real-time WebSocket subscription for studio host stage state changes
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      ws.onopen = () => {
        ws?.send(JSON.stringify({ type: 'join_public_room', room: `guest:${roomCode}` }));
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event === 'guest:state' && msg.payload) {
            setRoom((prev) =>
              prev ? { ...prev, guest: { ...prev.guest, ...msg.payload } } : prev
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
  }, [roomCode]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const connectCameraMic = async () => {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = media;
      if (videoRef.current) {
        videoRef.current.srcObject = media;
        await videoRef.current.play().catch(() => {});
      }
      setDeviceConnected(true);

      if (audioCtxRef.current) await audioCtxRef.current.close().catch(() => {});
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(media);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') return;
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch {
      notify(tr('دسترسی دوربین یا میکروفون مجاز نشد.', 'Camera/microphone permission denied.', 'تم رفض إذن الكاميرا أو الميكروفون.'), 'error');
    }
  };

  const syncGuestState = async (patch: { micMuted?: boolean; camEnabled?: boolean; guestName?: string }) => {
    try {
      const res = await fetch(`/api/v1/public/guest/${encodeURIComponent(roomCode)}/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const d = await res.json();
        setRoom((prev) => (prev ? { ...prev, guest: d.guest } : prev));
        if (typeof patch.micMuted === 'boolean' && streamRef.current) {
          streamRef.current.getAudioTracks().forEach((t) => {
            t.enabled = !patch.micMuted;
          });
        }
        if (typeof patch.camEnabled === 'boolean' && streamRef.current) {
          streamRef.current.getVideoTracks().forEach((t) => {
            t.enabled = Boolean(patch.camEnabled);
          });
        }
      }
    } catch {
      notify(tr('به‌روزرسانی وضعیت ناموفق بود.', 'Failed to update guest state.', 'فشل تحديث الحالة.'), 'error');
    }
  };

  if (notFound) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-3">
        <XCircle className="w-10 h-10 text-[#EF4444] mx-auto" />
        <h1 className="text-xl font-bold">{tr('اتاق دعوت مهمان یافت نشد', 'Guest Room Not Found', 'غرفة الضيف غير موجودة')}</h1>
        <p className="text-xs text-slate-500">
          {tr('لینک دعوت منقضی شده یا توسط میزبان حذف شده است.', 'This invite link may have expired or been removed by the host.', 'انتهت صلاحية رابط الدعوة أو تم حذفه.')}
        </p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center text-xs text-slate-500">
        {tr('در حال اتصال به اتاق استودیو...', 'Connecting to studio room...', 'جارٍ الاتصال بغرفة الاستوديو...')}
      </div>
    );
  }

  const { guest, host, liveStreamTitle } = room;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-currency={currency}>
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-[#22C6A3]" />
            <span>
              {tr('اتاق مهمان هم‌زمان استودیو', 'Live Co-Host Green Room', 'غرفة الضيف المباشرة')} ·{' '}
              <span className="font-mono">#{guest.roomCode}</span>
            </span>
          </div>
          <h1 className="text-xl font-bold mt-1">
            {liveStreamTitle || (host ? `${host.fullName} (@${host.username})` : 'Kasit Studio')}
          </h1>
        </div>

        <div className="text-xs font-semibold">
          {guest.status === 'admitted' ? (
            <span className="inline-flex items-center gap-1.5 text-[#16A34A] dark:text-[#22C55E]">
              <CheckCircle2 className="w-4 h-4" />
              <span>{tr('روی استیج زنده (Admitted)', 'On Live Stage', 'على البث المباشر')}</span>
            </span>
          ) : guest.status === 'removed' ? (
            <span className="inline-flex items-center gap-1.5 text-[#DC2626] dark:text-[#EF4444]">
              <XCircle className="w-4 h-4" />
              <span>{tr('از استیج خارج شدید', 'Removed from Stage', 'تمت الإزالة من البث')}</span>
            </span>
          ) : guest.status === 'muted' ? (
            <span className="inline-flex items-center gap-1.5 text-amber-500">
              <AlertTriangle className="w-4 h-4" />
              <span>{tr('میکروفون توسط میزبان بسته شد', 'Muted by Host', 'تم كتم الصوت')}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[#38BDF8]">
              <Clock className="w-4 h-4" />
              <span>{tr('در اتاق انتظار استودیو', 'Waiting in Green Room', 'في غرفة الانتظار')}</span>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-[#0B1220] overflow-hidden">
          <div className="aspect-video relative flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`w-full h-full object-cover ${deviceConnected && guest.camEnabled ? 'block' : 'hidden'}`}
            />
            {(!deviceConnected || !guest.camEnabled) && (
              <div className="text-center text-slate-400 space-y-2 p-6">
                <CameraOff className="w-10 h-10 mx-auto text-slate-500" />
                <div className="text-xs">
                  {deviceConnected
                    ? tr('دوربین خاموش است', 'Camera disabled', 'الكاميرا متوقفة')
                    : tr('برای پیش‌نمایش و حضور در برنامه دوربین و میکروفون را فعال کنید', 'Enable camera and mic to join the green room', 'فعّل الكاميرا والميكروفون للانضمام')}
                </div>
              </div>
            )}
          </div>
          <div className="px-4 py-3 border-t border-[#23334E] bg-[#141F32] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {!deviceConnected ? (
                <button
                  type="button"
                  onClick={connectCameraMic}
                  className="px-4 py-2 rounded-xl bg-[#22C6A3] text-[#06211B] text-xs font-bold"
                >
                  {tr('اتصال دوربین و میکروفون', 'Connect Camera & Mic', 'تشغيل الكاميرا والميكروفون')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => syncGuestState({ micMuted: !guest.micMuted })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                      guest.micMuted ? 'border-[#EF4444]/60 text-[#EF4444]' : 'border-[#22C6A3]/60 text-[#22C6A3]'
                    }`}
                  >
                    {guest.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{guest.micMuted ? tr('بی‌صدا', 'Muted', 'مكتوم') : tr('میکروفون روشن', 'Mic On', 'الميكروفون نشط')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => syncGuestState({ camEnabled: !guest.camEnabled })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                      !guest.camEnabled ? 'border-slate-600 text-slate-400' : 'border-[#38BDF8]/60 text-[#38BDF8]'
                    }`}
                  >
                    {guest.camEnabled ? <Camera className="w-3.5 h-3.5" /> : <CameraOff className="w-3.5 h-3.5" />}
                    <span>{guest.camEnabled ? tr('دوربین روشن', 'Cam On', 'الكاميرا نشطة') : tr('دوربین خاموش', 'Cam Off', 'الكاميرا متوقفة')}</span>
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
              <Volume2 className="w-3.5 h-3.5 text-[#22C6A3]" />
              <div className="w-24 h-1.5 rounded-sm bg-[#0B1220] overflow-hidden">
                <div className="h-full bg-[#22C6A3]" style={{ width: `${guest.micMuted ? 0 : micLevel}%` }} />
              </div>
              <span>{guest.micMuted ? 0 : micLevel}%</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold">{tr('تنظیمات نمایش نام مهمان', 'Co-Host Identity', 'هوية الضيف')}</h2>
          <div className="space-y-2 text-xs">
            <label className="block text-slate-500">{tr('نام نمایشی در زیرنویس پخش', 'On-Screen Name', 'الاسم الظاهر على الشاشة')}</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220]"
            />
            <button
              type="button"
              onClick={() => syncGuestState({ guestName: displayName })}
              className="px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold"
            >
              {tr('به‌روزرسانی نام', 'Update Name', 'تحديث الاسم')}
            </button>
          </div>
          <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] text-xs text-slate-500 leading-relaxed space-y-1.5">
            <div>
              {tr('میزبان:', 'Host:', 'المضيف:')}{' '}
              <span className="font-semibold text-slate-900 dark:text-[#EEF4FF]">
                {host ? `${host.fullName} (@${host.username})` : '—'}
              </span>
            </div>
            <p>
              {tr(
                'پس از تأیید میزبان در اتاق کنترل، تصویر و صدای شما بدون نیاز به نصب نرم‌افزار وارد پخش هم‌زمان می‌شود.',
                'Once admitted by the studio host, your feed joins the live multistream broadcast.',
                'بمجرد قبول المضيف، ينضم بثك مباشرة إلى البث المتعدد.'
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GuestJoinPage;
