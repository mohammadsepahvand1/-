import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Clock,
  Copy,
  Download,
  Image as ImageIcon,
  Languages,
  Layers,
  Mic,
  MicOff,
  MonitorUp,
  Radio,
  Save,
  Sliders,
  Square,
  UserCheck,
  UserPlus,
  UserX,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AspectRatioMode, LiveStreamSession, StudioScene } from '../../types/kasit';

interface GuestEntry {
  id: string;
  roomCode: string;
  guestName: string;
  status: 'waiting' | 'admitted' | 'muted' | 'removed';
  micMuted: boolean;
  camEnabled: boolean;
}

export const WebStudioPage: React.FC = () => {
  const {
    lang,
    apiFetch,
    notify,
    pinnedChatComment,
    setPinnedChatComment,
    liveTranslatedCaption,
    setLiveTranslatedCaption,
    user,
    navigate,
  } = useApp();

  // Hardware & Media Streams
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCamId, setSelectedCamId] = useState<string>('');
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [camActive, setCamActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [micGain, setMicGain] = useState(1);
  const [micLevel, setMicLevel] = useState(0);
  const [screenActive, setScreenActive] = useState(false);

  // Compositor & Scene Controls
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('16:9');
  const [layout, setLayout] = useState<'solo' | 'pip' | 'split' | 'screen_main'>('pip');
  const [virtualBg, setVirtualBg] = useState<'none' | 'blur' | 'slate_studio'>('none');
  const [lowerThirdTitle, setLowerThirdTitle] = useState(
    user?.fullName || (lang === 'fa' ? 'مجری برنامه' : 'Studio Host')
  );
  const [lowerThirdSub, setLowerThirdSub] = useState(
    lang === 'fa' ? 'پخش زنده از کاسیت استریم' : 'Live on Kasit Stream'
  );
  const [showLowerThird, setShowLowerThird] = useState(true);
  const [tickerText, setTickerText] = useState(
    lang === 'fa' ? 'کاسیت استریم — یک پخش، هزاران مخاطب' : 'Kasit Stream — One Broadcast, Thousands of Viewers'
  );
  const [showTicker, setShowTicker] = useState(false);
  const [showWatermark, setShowWatermark] = useState(true);
  const [showLiveCaptionOverlay, setShowLiveCaptionOverlay] = useState(true);
  const [promoBanner, setPromoBanner] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [resolutionLabel, setResolutionLabel] = useState<'720p' | '1080p'>('720p');

  // Powerups: Failover Slate, Canvas Countdown Overlay, Speech Clarity, Saved Scenes
  const [failoverActive, setFailoverActive] = useState(false);
  const [countdownSecondsLeft, setCountdownSecondsLeft] = useState<number>(0);
  const [countdownActive, setCountdownActive] = useState(false);
  const [speechClarity, setSpeechClarity] = useState(true);
  const [savedScenes, setSavedScenes] = useState<StudioScene[]>([]);
  const [newSceneName, setNewSceneName] = useState('');

  // Broadcast & Recording State
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [selectedStreamId, setSelectedStreamId] = useState<string>('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);

  // Guests Waiting Room
  const [guests, setGuests] = useState<GuestEntry[]>([]);
  const [newGuestName, setNewGuestName] = useState('');

  // Refs for WebRTC / Canvas / Audio
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const tickerOffsetRef = useRef<number>(0);

  const loadStudioMeta = useCallback(async () => {
    if (!user) return;
    try {
      const [sRes, gRes, scRes] = await Promise.all([
        apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams'),
        apiFetch<{ guests: GuestEntry[] }>('/api/v1/studio/guests'),
        apiFetch<{ scenes: StudioScene[] }>('/api/v1/studio/scenes'),
      ]);
      setStreams(sRes.streams || []);
      if (sRes.streams?.length && !selectedStreamId) {
        setSelectedStreamId(sRes.streams[0].id);
        setFailoverActive(Boolean(sRes.streams[0].isFailoverActive));
      }
      setGuests(gRes.guests || []);
      setSavedScenes(scRes.scenes || []);
    } catch {
      // Unauthenticated preview mode still works locally
    }
  }, [apiFetch, selectedStreamId, user]);

  useEffect(() => {
    loadStudioMeta();
  }, [loadStudioMeta]);

  // Cleanup media tracks on unmount
  useEffect(() => {
    return () => {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  // Live duration timer
  useEffect(() => {
    if (!isLive) return;
    const id = setInterval(() => setLiveSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isLive]);

  // Countdown overlay timer
  useEffect(() => {
    if (!countdownActive || countdownSecondsLeft <= 0) {
      if (countdownActive && countdownSecondsLeft <= 0) setCountdownActive(false);
      return;
    }
    const id = setInterval(() => {
      setCountdownSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [countdownActive, countdownSecondsLeft]);

  const requestCameraAndMic = async () => {
    try {
      const constraints: MediaStreamConstraints = {
        video: selectedCamId
          ? { deviceId: { exact: selectedCamId }, width: resolutionLabel === '1080p' ? 1920 : 1280 }
          : { width: resolutionLabel === '1080p' ? 1920 : 1280, height: resolutionLabel === '1080p' ? 1080 : 720 },
        audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = stream;
      if (camVideoRef.current) {
        camVideoRef.current.srcObject = stream;
        await camVideoRef.current.play().catch(() => {});
      }
      setCamActive(true);

      // Enumerate available devices after permission grant
      const devList = await navigator.mediaDevices.enumerateDevices();
      setDevices(devList);

      // Setup Real Web Audio API Microphone Level Meter
      if (audioCtxRef.current) {
        await audioCtxRef.current.close().catch(() => {});
      }
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = speechClarity ? 90 : 10;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = speechClarity ? -24 : 0;
      compressor.ratio.value = speechClarity ? 4 : 1;
      const gainNode = ctx.createGain();
      gainNode.gain.value = micMuted ? 0 : micGain;
      gainNodeRef.current = gainNode;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(highpass);
      highpass.connect(compressor);
      compressor.connect(gainNode);
      gainNode.connect(analyser);

      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') return;
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
        requestAnimationFrame(updateMeter);
      };
      updateMeter();

      notify(lang === 'fa' ? 'دوربین و میکروفون با موفقیت متصل شدند.' : 'Camera & microphone active.', 'success');
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : lang === 'fa'
          ? 'دسترسی به دوربین یا میکروفون رد شد.'
          : 'Media permission denied.',
        'error'
      );
    }
  };

  const stopCameraAndMic = () => {
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    setCamActive(false);
    setMicLevel(0);
  };

  const toggleMicMute = () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    camStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = nextMuted ? 0 : micGain;
    }
  };

  const handleMicGainChange = (val: number) => {
    setMicGain(val);
    if (gainNodeRef.current && !micMuted) {
      gainNodeRef.current.gain.value = val;
    }
  };

  const toggleScreenShare = async () => {
    if (screenActive) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      screenStreamRef.current = stream;
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
        await screenVideoRef.current.play().catch(() => {});
      }
      setScreenActive(true);
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setScreenActive(false);
      });
    } catch {
      notify(lang === 'fa' ? 'اشتراک صفحه لغو شد.' : 'Screen share cancelled.', 'info');
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        const img = new Image();
        img.src = reader.result;
        logoImgRef.current = img;
      }
    };
    reader.readAsDataURL(file);
  };

  // Real-time Canvas Compositor Loop
  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dims =
      aspectRatio === '16:9'
        ? { w: 1280, h: 720 }
        : aspectRatio === '9:16'
        ? { w: 720, h: 1280 }
        : { w: 720, h: 720 };
    canvas.width = dims.w;
    canvas.height = dims.h;

    const renderFrame = () => {
      const { w, h } = dims;
      ctx.fillStyle = virtualBg === 'slate_studio' ? '#141F32' : '#0B1220';
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural studio grid when camera off
      if (!camActive && !screenActive) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y < h; y += 64) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 22px Vazirmatn, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          lang === 'fa'
            ? 'پیش‌نمایش استودیوی کاسیت — دوربین یا اشتراک صفحه را فعال کنید'
            : 'Kasit Studio Canvas — Enable Camera or Screen Share',
          w / 2,
          h / 2
        );
      }

      const camEl = camVideoRef.current;
      const scrEl = screenVideoRef.current;

      ctx.save();
      if (virtualBg === 'blur') {
        ctx.filter = 'blur(4px)';
      }

      if (screenActive && scrEl && scrEl.readyState >= 2) {
        if (layout === 'split' && camActive && camEl && camEl.readyState >= 2) {
          ctx.drawImage(scrEl, 0, 0, w * 0.65, h);
          ctx.drawImage(camEl, w * 0.66, 0, w * 0.34, h);
        } else {
          ctx.drawImage(scrEl, 0, 0, w, h);
          if (camActive && camEl && camEl.readyState >= 2 && layout === 'pip') {
            const pipW = Math.round(w * 0.26);
            const pipH = Math.round((pipW * 9) / 16);
            ctx.strokeStyle = '#22C6A3';
            ctx.lineWidth = 3;
            ctx.drawImage(camEl, w - pipW - 28, h - pipH - 80, pipW, pipH);
            ctx.strokeRect(w - pipW - 28, h - pipH - 80, pipW, pipH);
          }
        }
      } else if (camActive && camEl && camEl.readyState >= 2) {
        ctx.filter = 'none';
        ctx.drawImage(camEl, 0, 0, w, h);
      }
      ctx.restore();

      // Watermark
      if (showWatermark) {
        ctx.fillStyle = 'rgba(11, 18, 32, 0.72)';
        ctx.fillRect(24, 24, 175, 36);
        ctx.fillStyle = '#22C6A3';
        ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('KASIT STREAM', 38, 47);
      }

      // Uploaded Custom Logo
      if (logoImgRef.current && logoImgRef.current.complete) {
        ctx.drawImage(logoImgRef.current, w - 116, 24, 88, 88);
      }

      // Promo Banner
      if (promoBanner.trim()) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.92)';
        ctx.fillRect(24, 74, Math.min(w - 48, 540), 38);
        ctx.fillStyle = '#06211B';
        ctx.font = '700 16px Vazirmatn, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(promoBanner.trim(), 38, 99);
      }

      // Pinned Unified Chat Comment Overlay
      if (pinnedChatComment) {
        const boxY = h - 165;
        ctx.fillStyle = 'rgba(20, 31, 50, 0.92)';
        ctx.fillRect(28, boxY, Math.min(w - 56, 620), 66);
        ctx.fillStyle = '#38BDF8';
        ctx.font = '700 14px Vazirmatn, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${pinnedChatComment.senderName} (${pinnedChatComment.platformSlug})`, 44, boxY + 24);
        ctx.fillStyle = '#EEF4FF';
        ctx.font = '500 16px Vazirmatn, sans-serif';
        ctx.fillText(pinnedChatComment.message.slice(0, 72), 44, boxY + 49);
      }

      // Presenter Lower-Third
      if (showLowerThird && (lowerThirdTitle.trim() || lowerThirdSub.trim())) {
        const ltY = h - 92;
        ctx.fillStyle = 'rgba(11, 18, 32, 0.88)';
        ctx.fillRect(28, ltY, 420, 62);
        ctx.fillStyle = '#22C6A3';
        ctx.fillRect(28, ltY, 6, 62);
        ctx.fillStyle = '#EEF4FF';
        ctx.font = '700 18px Vazirmatn, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(lowerThirdTitle.slice(0, 38), 46, ltY + 26);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '400 13px Vazirmatn, sans-serif';
        ctx.fillText(lowerThirdSub.slice(0, 50), 46, ltY + 49);
      }

      // Live Speech-to-Speech Translated Subtitle Overlay
      if (showLiveCaptionOverlay && liveTranslatedCaption?.text.trim()) {
        const capText = liveTranslatedCaption.text.trim().slice(-110);
        const capY = showTicker ? h - 86 : h - 54;
        const capW = Math.min(w - 96, 860);
        const capX = (w - capW) / 2;
        ctx.fillStyle = 'rgba(11, 18, 32, 0.90)';
        ctx.fillRect(capX, capY, capW, 40);
        ctx.strokeStyle = 'rgba(34, 198, 163, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(capX, capY, capW, 40);
        ctx.fillStyle = '#EEF4FF';
        ctx.font = '600 16px Vazirmatn, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(capText, w / 2, capY + 25);
      }

      // Scrolling Ticker
      if (showTicker && tickerText.trim()) {
        ctx.fillStyle = '#0B1220';
        ctx.fillRect(0, h - 34, w, 34);
        ctx.fillStyle = '#22C6A3';
        ctx.font = '600 15px Vazirmatn, sans-serif';
        ctx.textAlign = 'left';
        tickerOffsetRef.current = (tickerOffsetRef.current + 1.5) % (w + 500);
        ctx.fillText(tickerText, w - tickerOffsetRef.current, h - 11);
      }

      // Live Countdown Overlay (Top-Right)
      if (countdownActive && countdownSecondsLeft > 0) {
        const mins = String(Math.floor(countdownSecondsLeft / 60)).padStart(2, '0');
        const secs = String(countdownSecondsLeft % 60).padStart(2, '0');
        ctx.fillStyle = 'rgba(11, 18, 32, 0.86)';
        ctx.fillRect(w - 190, 24, 166, 48);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.strokeRect(w - 190, 24, 166, 48);
        ctx.fillStyle = '#38BDF8';
        ctx.font = '700 22px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${mins}:${secs}`, w - 107, 56);
      }

      // Failover Standby Slate Overlay
      if (failoverActive) {
        ctx.fillStyle = 'rgba(11, 18, 32, 0.96)';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 4;
        ctx.strokeRect(24, 24, w - 48, h - 48);
        ctx.fillStyle = '#F59E0B';
        ctx.font = '700 26px Vazirmatn, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          lang === 'fa' ? 'حالت اسلاید اضطراری فعال است (Standby Slate)' : 'FAILOVER STANDBY SLATE ACTIVE',
          w / 2,
          h / 2 - 14
        );
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '500 17px Vazirmatn, sans-serif';
        ctx.fillText(
          lang === 'fa'
            ? 'ارتباط اصلی در حال بازیابی است — پخش تا لحظاتی دیگر ادامه می‌یابد'
            : 'Recovering primary uplink — broadcast resumes shortly',
          w / 2,
          h / 2 + 24
        );
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    aspectRatio,
    camActive,
    countdownActive,
    countdownSecondsLeft,
    failoverActive,
    lang,
    layout,
    liveTranslatedCaption,
    logoDataUrl,
    lowerThirdSub,
    lowerThirdTitle,
    pinnedChatComment,
    promoBanner,
    screenActive,
    showLiveCaptionOverlay,
    showLowerThird,
    showTicker,
    showWatermark,
    tickerText,
    virtualBg,
  ]);

  const startLocalRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      notify(lang === 'fa' ? 'مرورگر از ضبط محلی پشتیبانی نمی‌کند.' : 'MediaRecorder unavailable.', 'error');
      return;
    }
    const canvasStream = canvas.captureStream(30);
    if (camStreamRef.current) {
      camStreamRef.current.getAudioTracks().forEach((track) => canvasStream.addTrack(track));
    }
    recordedChunksRef.current = [];
    const recorder = new MediaRecorder(canvasStream, { mimeType: 'video/webm' });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      setRecordedBlobUrl(URL.createObjectURL(blob));
      setIsRecordingLocal(false);
    };
    recorder.start(1000);
    mediaRecorderRef.current = recorder;
    setIsRecordingLocal(true);
    notify(lang === 'fa' ? 'ضبط محلی مرورگر شروع شد.' : 'Local browser recording started.', 'success');
  };

  const stopLocalRecording = () => {
    mediaRecorderRef.current?.stop();
  };

  const triggerGoLive = () => {
    if (isLive) {
      // Stop broadcast
      setIsLive(false);
      setLiveSeconds(0);
      if (user && selectedStreamId) {
        apiFetch(`/api/v1/streams/${selectedStreamId}/stop`, { method: 'POST' }).catch(() => {});
      }
      notify(lang === 'fa' ? 'پخش استودیو متوقف شد.' : 'Studio broadcast stopped.', 'info');
      return;
    }

    // 3-2-1 Countdown
    setCountdown(3);
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          setIsLive(true);
          if (user && selectedStreamId) {
            apiFetch(`/api/v1/streams/${selectedStreamId}/start`, { method: 'POST' }).catch(() => {});
          }
          notify(lang === 'fa' ? 'پخش زنده استودیو آغاز شد!' : 'Studio is now LIVE!', 'success');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const addGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuestName.trim()) return;
    if (!user) {
      notify(lang === 'fa' ? 'برای مدیریت مهمانان وارد حساب شوید.' : 'Sign in to invite guests.', 'warning');
      return;
    }
    try {
      const res = await apiFetch<{ guest: GuestEntry }>('/api/v1/studio/guests', {
        method: 'POST',
        body: JSON.stringify({ guestName: newGuestName }),
      });
      setGuests((prev) => [res.guest, ...prev]);
      setNewGuestName('');
      notify(lang === 'fa' ? 'لینک دعوت مهمان ساخته شد.' : 'Guest invite created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updateGuest = async (id: string, patch: Partial<GuestEntry>) => {
    try {
      const res = await apiFetch<{ guest: GuestEntry }>(`/api/v1/studio/guests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setGuests((prev) => prev.map((g) => (g.id === id ? res.guest : g)));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const toggleFailoverSlate = async () => {
    const next = !failoverActive;
    setFailoverActive(next);
    if (user && selectedStreamId) {
      try {
        await apiFetch(`/api/v1/streams/${selectedStreamId}/failover`, {
          method: 'POST',
          body: JSON.stringify({ active: next }),
        });
      } catch {
        // local slate preview still toggles
      }
    }
    notify(
      next
        ? lang === 'fa'
          ? 'اسلاید اضطراری (Failover Slate) فعال شد.'
          : 'Failover Standby Slate enabled.'
        : lang === 'fa'
        ? 'اسلاید اضطراری غیرفعال شد.'
        : 'Failover Standby Slate cleared.',
      next ? 'warning' : 'info'
    );
  };

  const saveCurrentScene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newSceneName.trim()) return;
    try {
      const res = await apiFetch<{ scene: StudioScene }>('/api/v1/studio/scenes', {
        method: 'POST',
        body: JSON.stringify({
          name: newSceneName,
          layout,
          aspectRatio,
          lowerThirdTitle,
          lowerThirdSubtitle: lowerThirdSub,
          tickerText,
          showWatermark,
          virtualBgMode: virtualBg,
        }),
      });
      setSavedScenes((prev) => [...prev, res.scene]);
      setNewSceneName('');
      notify(lang === 'fa' ? 'پریست صحنه در استودیو ذخیره شد.' : 'Studio scene saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const applySavedScene = (sc: StudioScene) => {
    setLayout(sc.layout);
    setAspectRatio(sc.aspectRatio);
    setLowerThirdTitle(sc.lowerThirdTitle);
    setLowerThirdSub(sc.lowerThirdSubtitle);
    setTickerText(sc.tickerText);
    setShowWatermark(sc.showWatermark);
    setVirtualBg(sc.virtualBgMode);
    notify(lang === 'fa' ? `صحنه «${sc.name}» اعمال شد.` : `Scene "${sc.name}" applied.`, 'info');
  };

  const videoDevices = devices.filter((d) => d.kind === 'videoinput');
  const audioDevices = devices.filter((d) => d.kind === 'audioinput');

  return (
    <div className="space-y-6">
      {/* Hidden source video elements for Canvas compositor */}
      <video ref={camVideoRef} muted playsInline className="hidden" />
      <video ref={screenVideoRef} muted playsInline className="hidden" />

      {/* Top Studio Control Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {user && streams.length > 0 ? (
            <select
              value={selectedStreamId}
              onChange={(e) => setSelectedStreamId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-medium"
            >
              {streams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.destinations.length} {lang === 'fa' ? 'مقصد' : 'dest'})
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => navigate(user ? '/app/streams/new' : '/login')}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-medium hover:border-[#22C6A3]"
            >
              {user
                ? lang === 'fa'
                  ? '+ اتصال به استریم جدید'
                  : '+ Link Stream Target'
                : lang === 'fa'
                ? 'حالت آزمایش استودیو (برای پخش به مقصد وارد شوید)'
                : 'Preview Studio (Sign in to relay)'}
            </button>
          )}

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5 text-xs">
            {(['16:9', '9:16', '1:1'] as AspectRatioMode[]).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => setAspectRatio(ar)}
                className={`px-2.5 py-1 rounded-md font-mono ${
                  aspectRatio === ar
                    ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>

          <select
            value={resolutionLabel}
            onChange={(e) => setResolutionLabel(e.target.value as '720p' | '1080p')}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
          >
            <option value="720p">720p HD</option>
            <option value="1080p">1080p Full HD</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isLive && (
            <span className="px-3 py-1.5 rounded-lg bg-[#EF4444]/15 text-[#EF4444] text-xs font-mono font-bold tabular-nums">
              LIVE · {String(Math.floor(liveSeconds / 60)).padStart(2, '0')}:
              {String(liveSeconds % 60).padStart(2, '0')}
            </span>
          )}

          {user && (
            <button
              type="button"
              onClick={() => navigate('/app/live-translate')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-medium hover:border-[#22C6A3]"
            >
              <Languages className="w-3.5 h-3.5 text-[#22C6A3]" />
              <span>{lang === 'fa' ? 'مترجم صوتی زنده' : 'Live Translation'}</span>
            </button>
          )}

          {!isRecordingLocal ? (
            <button
              type="button"
              onClick={startLocalRecording}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-semibold hover:border-[#38BDF8]"
            >
              {lang === 'fa' ? 'ضبط محلی' : 'Local Record'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopLocalRecording}
              className="px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold"
            >
              {lang === 'fa' ? 'توقف ضبط' : 'Stop Record'}
            </button>
          )}

          {recordedBlobUrl && (
            <a
              href={recordedBlobUrl}
              download={`kasit-studio-${Date.now()}.webm`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#22C55E] text-[#22C55E] text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? 'دانلود ضبط' : 'Download WebM'}</span>
            </a>
          )}

          <button
            type="button"
            onClick={triggerGoLive}
            disabled={countdown !== null}
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition-colors ${
              isLive
                ? 'bg-[#EF4444] text-white'
                : 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
            }`}
          >
            {isLive ? <Square className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
            <span>
              {countdown !== null
                ? `${countdown}...`
                : isLive
                ? lang === 'fa'
                  ? 'پایان پخش'
                  : 'End Broadcast'
                : lang === 'fa'
                ? 'شروع پخش زنده'
                : 'Go Live'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Studio Stage + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Canvas Viewport */}
        <div className="lg:col-span-8 space-y-4">
          <div className="relative rounded-2xl border border-slate-200 dark:border-[#23334E] bg-[#0B1220] p-3 flex items-center justify-center overflow-hidden">
            <canvas
              ref={canvasRef}
              className="max-h-[480px] w-auto max-w-full rounded-xl bg-[#0B1220]"
            />
            {countdown !== null && (
              <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                <div className="text-7xl font-bold font-mono text-[#22C6A3]">{countdown}</div>
              </div>
            )}
          </div>

          {/* Hardware Device Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {!camActive ? (
                <button
                  type="button"
                  onClick={requestCameraAndMic}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                >
                  <Camera className="w-4 h-4" />
                  <span>{lang === 'fa' ? 'فعال‌سازی دوربین و میکروفون' : 'Enable Camera & Mic'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCameraAndMic}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#EF4444]/50 text-[#EF4444] text-xs font-semibold"
                >
                  <CameraOff className="w-4 h-4" />
                  <span>{lang === 'fa' ? 'قطع دوربین' : 'Stop Camera'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleMicMute}
                disabled={!camActive}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] text-xs font-medium disabled:opacity-40"
              >
                {micMuted ? <MicOff className="w-4 h-4 text-[#EF4444]" /> : <Mic className="w-4 h-4 text-[#22C55E]" />}
                <span>{micMuted ? (lang === 'fa' ? 'بی‌صدا' : 'Muted') : (lang === 'fa' ? 'میکروفون فعال' : 'Mic On')}</span>
              </button>

              <button
                type="button"
                onClick={toggleScreenShare}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium ${
                  screenActive
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                    : 'border-slate-300 dark:border-[#23334E]'
                }`}
              >
                <MonitorUp className="w-4 h-4" />
                <span>{screenActive ? (lang === 'fa' ? 'توقف اشتراک صفحه' : 'Stop Screen') : (lang === 'fa' ? 'اشتراک صفحه / پنجره' : 'Share Screen')}</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeechClarity((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium ${
                  speechClarity
                    ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                    : 'border-slate-300 dark:border-[#23334E]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>{lang === 'fa' ? 'فیلتر وضوح صدا' : 'Voice Gate'}</span>
              </button>

              <button
                type="button"
                onClick={toggleFailoverSlate}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold ${
                  failoverActive
                    ? 'border-amber-500 bg-amber-500/20 text-amber-500'
                    : 'border-slate-300 dark:border-[#23334E] text-slate-600 dark:text-slate-300'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{lang === 'fa' ? 'اسلاید اضطراری' : 'Failover Slate'}</span>
              </button>
            </div>

            {/* Real Audio Level Meter */}
            <div className="flex items-center gap-3 min-w-[200px]">
              <Volume2 className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-[#0B1220] overflow-hidden">
                <div
                  className="h-full bg-[#22C6A3] transition-all duration-75"
                  style={{ width: `${micMuted ? 0 : micLevel}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={micGain}
                onChange={(e) => handleMicGainChange(Number(e.target.value))}
                className="w-16 accent-[#22C6A3]"
                aria-label="Mic gain"
              />
            </div>
          </div>

          {devices.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={selectedCamId}
                onChange={(e) => setSelectedCamId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
              >
                <option value="">{lang === 'fa' ? 'دوربین پیش‌فرض' : 'Default Camera'}</option>
                {videoDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || d.deviceId.slice(0, 10)}
                  </option>
                ))}
              </select>
              <select
                value={selectedMicId}
                onChange={(e) => setSelectedMicId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
              >
                <option value="">{lang === 'fa' ? 'میکروفون پیش‌فرض' : 'Default Microphone'}</option>
                {audioDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || d.deviceId.slice(0, 10)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Right Panel: Scenes, Overlays, Virtual BG, Guests */}
        <div className="lg:col-span-4 space-y-4">
          {/* Scene Layout & Virtual Background */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 space-y-3">
            <h2 className="text-xs font-bold flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#22C6A3]" />
              <span>{lang === 'fa' ? 'چیدمان صحنه و پس‌زمینه مجازی' : 'Scene Layout & Virtual BG'}</span>
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(
                [
                  { id: 'solo', fa: 'تک‌نفره', en: 'Solo' },
                  { id: 'pip', fa: 'تصویر در تصویر', en: 'PiP' },
                  { id: 'split', fa: 'دو ستونی', en: 'Split' },
                  { id: 'screen_main', fa: 'صفحه اصلی', en: 'Screen' },
                ] as const
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayout(l.id)}
                  className={`py-2 px-3 rounded-lg border font-medium ${
                    layout === l.id
                      ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                      : 'border-slate-200 dark:border-[#23334E]'
                  }`}
                >
                  {lang === 'fa' ? l.fa : l.en}
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-1 text-xs">
              {(
                [
                  { id: 'none', fa: 'عادی', en: 'None' },
                  { id: 'blur', fa: 'محو پس‌زمینه', en: 'Blur' },
                  { id: 'slate_studio', fa: 'استودیو تیره', en: 'Studio Slate' },
                ] as const
              ).map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setVirtualBg(bg.id)}
                  className={`flex-1 py-1.5 rounded-lg border ${
                    virtualBg === bg.id
                      ? 'border-[#38BDF8] bg-[#38BDF8]/10 text-[#38BDF8]'
                      : 'border-slate-200 dark:border-[#23334E]'
                  }`}
                >
                  {lang === 'fa' ? bg.fa : bg.en}
                </button>
              ))}
            </div>

            {/* Countdown Timer & Saved Scene Presets */}
            <div className="pt-2 border-t border-slate-200 dark:border-[#23334E] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>{lang === 'fa' ? 'شمارش معکوس روی تصویر' : 'Stream Countdown Overlay'}</span>
                </span>
                {countdownActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setCountdownActive(false);
                      setCountdownSecondsLeft(0);
                    }}
                    className="text-[#EF4444] font-semibold"
                  >
                    {lang === 'fa' ? 'توقف' : 'Clear'}
                  </button>
                )}
              </div>
              <div className="flex gap-1.5 text-xs">
                {[60, 300, 600].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setCountdownSecondsLeft(sec);
                      setCountdownActive(true);
                    }}
                    className="flex-1 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] font-mono hover:border-[#38BDF8]"
                  >
                    {sec / 60}m
                  </button>
                ))}
              </div>
              {user && (
                <form onSubmit={saveCurrentScene} className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newSceneName}
                    onChange={(e) => setNewSceneName(e.target.value)}
                    placeholder={lang === 'fa' ? 'ذخیره صحنه فعلی...' : 'Save scene preset...'}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
                  >
                    <Save className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
              {savedScenes.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {savedScenes.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => applySavedScene(sc)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#23334E] text-[11px] font-medium hover:border-[#22C6A3]"
                    >
                      {sc.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Overlays: Lower-Third, Banner, Ticker, Logo */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 space-y-3">
            <h2 className="text-xs font-bold">{lang === 'fa' ? 'گرافیک، زیرنویس و لوگو' : 'Graphics, Lower-Third & Logo'}</h2>
            <input
              type="text"
              value={lowerThirdTitle}
              onChange={(e) => setLowerThirdTitle(e.target.value)}
              placeholder={lang === 'fa' ? 'نام مجری' : 'Presenter Name'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
            <input
              type="text"
              value={lowerThirdSub}
              onChange={(e) => setLowerThirdSub(e.target.value)}
              placeholder={lang === 'fa' ? 'سمت / عنوان زیرنویس' : 'Subtitle'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
            <input
              type="text"
              value={promoBanner}
              onChange={(e) => setPromoBanner(e.target.value)}
              placeholder={lang === 'fa' ? 'بنر تبلیغاتی یا اطلاعیه روی تصویر' : 'Promo banner text'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />
            <input
              type="text"
              value={tickerText}
              onChange={(e) => setTickerText(e.target.value)}
              placeholder={lang === 'fa' ? 'متن متحرک پایین صفحه' : 'Scrolling ticker text'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
            />

            <div className="flex flex-wrap gap-3 text-xs pt-1">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showLowerThird}
                  onChange={(e) => setShowLowerThird(e.target.checked)}
                  className="accent-[#22C6A3]"
                />
                <span>{lang === 'fa' ? 'نام مجری' : 'Lower-Third'}</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showTicker}
                  onChange={(e) => setShowTicker(e.target.checked)}
                  className="accent-[#22C6A3]"
                />
                <span>{lang === 'fa' ? 'متن متحرک' : 'Ticker'}</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showWatermark}
                  onChange={(e) => setShowWatermark(e.target.checked)}
                  className="accent-[#22C6A3]"
                />
                <span>{lang === 'fa' ? 'واترمارک' : 'Watermark'}</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showLiveCaptionOverlay}
                  onChange={(e) => setShowLiveCaptionOverlay(e.target.checked)}
                  className="accent-[#22C6A3]"
                />
                <span>{lang === 'fa' ? 'زیرنویس ترجمه زنده' : 'Live Translation Captions'}</span>
              </label>
            </div>

            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-[#23334E] text-xs cursor-pointer hover:border-[#22C6A3]">
              <ImageIcon className="w-4 h-4 text-[#38BDF8]" />
              <span>{lang === 'fa' ? 'افزودن تصویر / لوگوی سفارشی' : 'Upload Logo / Image Overlay'}</span>
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </label>

            {pinnedChatComment && (
              <div className="p-2.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-xs flex items-center justify-between gap-2">
                <span className="truncate">
                  {lang === 'fa' ? 'کامنت پین‌شده:' : 'Pinned:'} {pinnedChatComment.message}
                </span>
                <button
                  type="button"
                  onClick={() => setPinnedChatComment(null)}
                  className="text-[#EF4444] shrink-0"
                >
                  ×
                </button>
              </div>
            )}

            {liveTranslatedCaption && (
              <div className="p-2.5 rounded-lg border border-[#22C6A3]/40 bg-[#22C6A3]/10 text-xs flex items-center justify-between gap-2">
                <span className="truncate">
                  {lang === 'fa' ? 'زیرنویس ترجمه:' : 'Live Translation:'} {liveTranslatedCaption.text}
                </span>
                <button
                  type="button"
                  onClick={() => setLiveTranslatedCaption(null)}
                  className="text-[#EF4444] shrink-0"
                >
                  ×
                </button>
              </div>
            )}
          </div>

          {/* Guests Waiting Room */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4 space-y-3">
            <h2 className="text-xs font-bold flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#38BDF8]" />
              <span>{lang === 'fa' ? 'اتاق انتظار و دعوت مهمان (WebRTC / SFU)' : 'Guest Waiting Room'}</span>
            </h2>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {lang === 'fa'
                ? 'معماری پیشنهادی SFU: LiveKit یا mediasoup برای گفت‌وگوی چندنفره کم‌تأخیر با WebRTC + STUN/TURN.'
                : 'SFU architecture ready for LiveKit / mediasoup multi-party WebRTC rooms over STUN/TURN.'}
            </p>
            <form onSubmit={addGuest} className="flex gap-2">
              <input
                type="text"
                value={newGuestName}
                onChange={(e) => setNewGuestName(e.target.value)}
                placeholder={lang === 'fa' ? 'نام مهمان جدید' : 'Guest name'}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
              >
                {lang === 'fa' ? 'دعوت' : 'Invite'}
              </button>
            </form>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {guests.map((g) => (
                <div
                  key={g.id}
                  className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{g.guestName}</div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {g.status} · {g.roomCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(`${window.location.origin}/app/studio?guest=${g.roomCode}`);
                        notify(lang === 'fa' ? 'لینک دعوت کپی شد.' : 'Invite link copied.', 'info');
                      }}
                      className="p-1 text-slate-400 hover:text-[#38BDF8]"
                      title="Copy invite link"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateGuest(g.id, { status: 'admitted' })}
                      className="p-1 text-[#22C55E]"
                      title="Admit"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateGuest(g.id, { micMuted: !g.micMuted })}
                      className="p-1 text-amber-500"
                      title="Mute"
                    >
                      {g.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateGuest(g.id, { status: 'removed' })}
                      className="p-1 text-[#EF4444]"
                      title="Remove"
                    >
                      <UserX className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
