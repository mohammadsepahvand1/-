import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  History,
  Languages,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Save,
  Square,
  Subtitles,
  Trash2,
  Volume2,
  VolumeX,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LiveTranslationSessionRecord, LiveTranslationTurn } from '../../types/kasit';
import { formatDateTime, formatDuration } from '../../utils/formatters';

interface VoicePresetItem {
  id: string;
  displayName: string;
  description?: string;
  gender?: string;
  languageCode?: string;
  accent?: string;
}

const TARGET_LANGUAGES = [
  { code: 'en', fa: 'انگلیسی (English)', en: 'English (en)', ar: 'الإنجليزية (en)' },
  { code: 'fa', fa: 'فارسی (Persian)', en: 'Persian (fa)', ar: 'الفارسية (fa)' },
  { code: 'ar', fa: 'عربی (Arabic)', en: 'Arabic (ar)', ar: 'العربية (ar)' },
  { code: 'tr', fa: 'ترکی استانبولی (Turkish)', en: 'Turkish (tr)', ar: 'التركية (tr)' },
  { code: 'es', fa: 'اسپانیایی (Spanish)', en: 'Spanish (es)', ar: 'الإسبانية (es)' },
  { code: 'fr', fa: 'فرانسوی (French)', en: 'French (fr)', ar: 'الفرنسية (fr)' },
  { code: 'de', fa: 'آلمانی (German)', en: 'German (de)', ar: 'الألمانية (de)' },
  { code: 'ru', fa: 'روسی (Russian)', en: 'Russian (ru)', ar: 'الروسية (ru)' },
  { code: 'zh', fa: 'چینی (Chinese)', en: 'Chinese (zh)', ar: 'الصينية (zh)' },
  { code: 'ja', fa: 'ژاپنی (Japanese)', en: 'Japanese (ja)', ar: 'اليابانية (ja)' },
  { code: 'ko', fa: 'کره‌ای (Korean)', en: 'Korean (ko)', ar: 'الكورية (ko)' },
  { code: 'hi', fa: 'هندی (Hindi)', en: 'Hindi (hi)', ar: 'الهندية (hi)' },
  { code: 'ur', fa: 'اردو (Urdu)', en: 'Urdu (ur)', ar: 'الأردية (ur)' },
  { code: 'pt', fa: 'پرتغالی (Portuguese)', en: 'Portuguese (pt)', ar: 'البرتغالية (pt)' },
  { code: 'it', fa: 'ایتالیایی (Italian)', en: 'Italian (it)', ar: 'الإيطالية (it)' },
  { code: 'nl', fa: 'هلندی (Dutch)', en: 'Dutch (nl)', ar: 'الهولندية (nl)' },
  { code: 'pl', fa: 'لهستانی (Polish)', en: 'Polish (pl)', ar: 'البولندية (pl)' },
  { code: 'uk', fa: 'اوکراینی (Ukrainian)', en: 'Ukrainian (uk)', ar: 'الأوكرانية (uk)' },
  { code: 'id', fa: 'اندونزیایی (Indonesian)', en: 'Indonesian (id)', ar: 'الإندونيسية (id)' },
  { code: 'ms', fa: 'مالایی (Malay)', en: 'Malay (ms)', ar: 'الماليزية (ms)' },
  { code: 'th', fa: 'تایلندی (Thai)', en: 'Thai (th)', ar: 'التايلاندية (th)' },
  { code: 'vi', fa: 'ویتنامی (Vietnamese)', en: 'Vietnamese (vi)', ar: 'الفيتنامية (vi)' },
  { code: 'sv', fa: 'سوئدی (Swedish)', en: 'Swedish (sv)', ar: 'السويدية (sv)' },
  { code: 'el', fa: 'یونانی (Greek)', en: 'Greek (el)', ar: 'اليونانية (el)' },
  { code: 'he', fa: 'عبری (Hebrew)', en: 'Hebrew (he)', ar: 'العبرية (he)' },
];

const QUICK_PRESETS = [
  { labelFa: 'ترجمه به انگلیسی', labelEn: 'Target: English', code: 'en' },
  { labelFa: 'ترجمه به فارسی', labelEn: 'Target: Persian', code: 'fa' },
  { labelFa: 'ترجمه به عربی', labelEn: 'Target: Arabic', code: 'ar' },
  { labelFa: 'ترجمه به ترکی', labelEn: 'Target: Turkish', code: 'tr' },
  { labelFa: 'ترجمه به اسپانیایی', labelEn: 'Target: Spanish', code: 'es' },
  { labelFa: 'ترجمه به آلمانی', labelEn: 'Target: German', code: 'de' },
];

const FALLBACK_VOICES: VoicePresetItem[] = [
  { id: 'Zephyr', displayName: 'Zephyr', gender: 'Bright', description: 'Clear broadcast delivery' },
  { id: 'Kore', displayName: 'Kore', gender: 'Warm', description: 'Balanced studio narration' },
  { id: 'Puck', displayName: 'Puck', gender: 'Dynamic', description: 'Energetic conversational tone' },
  { id: 'Charon', displayName: 'Charon', gender: 'Deep', description: 'Authoritative host voice' },
  { id: 'Fenrir', displayName: 'Fenrir', gender: 'Strong', description: 'Crisp documentary tone' },
  { id: 'Aoede', displayName: 'Aoede', gender: 'Melodic', description: 'Smooth expressive voice' },
  { id: 'Leda', displayName: 'Leda', gender: 'Calm', description: 'Gentle interpreter voice' },
  { id: 'Orus', displayName: 'Orus', gender: 'Firm', description: 'Neutral newsroom voice' },
];

function downsampleTo16kHz(buffer: Float32Array, sampleRate: number): Float32Array {
  if (sampleRate === 16000) return buffer;
  const ratio = sampleRate / 16000;
  const newLength = Math.max(1, Math.round(buffer.length / ratio));
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = buffer[idx] ?? 0;
    const s1 = buffer[Math.min(idx + 1, buffer.length - 1)] ?? s0;
    result[i] = s0 + (s1 - s0) * frac;
  }
  return result;
}

function encodeFloat32ToPcm16Base64(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function decodePcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.length / 2);
  const view = new DataView(bytes.buffer);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

function formatSrtTimestamp(msFromStart: number): string {
  const totalMs = Math.max(0, Math.floor(msFromStart));
  const hours = Math.floor(totalMs / 3600000);
  const minutes = Math.floor((totalMs % 3600000) / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export const LiveTranslationPage: React.FC = () => {
  const { lang, token, apiFetch, notify, navigate, setLiveTranslatedCaption, liveTranslatedCaption } = useApp();

  // Translation configuration
  const [targetLanguageCode, setTargetLanguageCode] = useState<string>('en');
  const [customLanguageCode, setCustomLanguageCode] = useState<string>('');
  const [voiceName, setVoiceName] = useState<string>(''); // '' = mirror speaker voice
  const [echoTargetLanguage, setEchoTargetLanguage] = useState<boolean>(false);
  const [syncCaptionsToStudio, setSyncCaptionsToStudio] = useState<boolean>(true);

  // Audio device & mixer controls
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [speakerMuted, setSpeakerMuted] = useState<boolean>(false);
  const [outputVolume, setOutputVolume] = useState<number>(1);
  const [micLevel, setMicLevel] = useState<number>(0);

  // Live session status & telemetry
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [chunksSent, setChunksSent] = useState<number>(0);
  const [chunksReceived, setChunksReceived] = useState<number>(0);

  // Transcript turns & saved archive
  const [turns, setTurns] = useState<LiveTranslationTurn[]>([]);
  const [voices, setVoices] = useState<VoicePresetItem[]>(FALLBACK_VOICES);
  const [loadingVoices, setLoadingVoices] = useState<boolean>(false);
  const [savedSessions, setSavedSessions] = useState<LiveTranslationSessionRecord[]>([]);
  const [savingSession, setSavingSession] = useState<boolean>(false);

  // Mutable refs for WebSocket / AudioContext callbacks (avoids stale closures)
  const wsRef = useRef<WebSocket | null>(null);
  const sessionReadyRef = useRef<boolean>(false);
  const micMutedRef = useRef<boolean>(false);
  const syncCaptionsRef = useRef<boolean>(true);
  const targetLangRef = useRef<string>('en');
  const tokenRef = useRef<string | null>(token);

  const micStreamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const currentTurnIdsRef = useRef<{ input: string | null; output: string | null }>({
    input: null,
    output: null,
  });
  const feedBottomRef = useRef<HTMLDivElement | null>(null);

  const effectiveTargetLang = useMemo(
    () => (customLanguageCode.trim() ? customLanguageCode.trim() : targetLanguageCode),
    [customLanguageCode, targetLanguageCode]
  );

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    syncCaptionsRef.current = syncCaptionsToStudio;
  }, [syncCaptionsToStudio]);

  useEffect(() => {
    targetLangRef.current = effectiveTargetLang;
  }, [effectiveTargetLang]);

  useEffect(() => {
    if (outputGainRef.current) {
      outputGainRef.current.gain.value = speakerMuted ? 0 : outputVolume;
    }
  }, [outputVolume, speakerMuted]);

  useEffect(() => {
    if (status !== 'live') return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [status]);

  useEffect(() => {
    feedBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns.length]);

  const loadSavedSessions = useCallback(async () => {
    try {
      const res = await apiFetch<{ sessions: LiveTranslationSessionRecord[] }>('/api/v1/live-translate/sessions');
      setSavedSessions(res.sessions || []);
    } catch {
      // Ignore if offline or unauthenticated
    }
  }, [apiFetch]);

  const loadPresetVoices = useCallback(async () => {
    setLoadingVoices(true);
    try {
      const res = await apiFetch<{ voices: VoicePresetItem[] }>('/api/v1/live-translate/voices');
      if (Array.isArray(res.voices) && res.voices.length > 0) {
        setVoices(res.voices);
      }
    } catch {
      // Keep curated preset fallback list when voice catalog cannot be reached
    } finally {
      setLoadingVoices(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadSavedSessions();
    loadPresetVoices();
    navigator.mediaDevices?.enumerateDevices?.().then((devs) => {
      setAudioDevices(devs.filter((d) => d.kind === 'audioinput'));
    }).catch(() => {});
  }, [loadPresetVoices, loadSavedSessions]);

  const clearOutputAudioQueue = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const teardownAudioAndSocket = useCallback(() => {
    sessionReadyRef.current = false;

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    clearOutputAudioQueue();

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    outputGainRef.current = null;

    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
    setMicLevel(0);
  }, [clearOutputAudioQueue]);

  useEffect(() => {
    return () => {
      teardownAudioAndSocket();
    };
  }, [teardownAudioAndSocket]);

  const appendTranscriptDelta = useCallback((role: 'input' | 'output', deltaText: string) => {
    const clean = deltaText;
    if (!clean) return;
    setTurns((prev) => {
      const existingId = currentTurnIdsRef.current[role];
      const existingIndex = existingId ? prev.findIndex((t) => t.id === existingId) : -1;
      if (existingIndex !== -1) {
        const updated = [...prev];
        const cur = updated[existingIndex];
        const joined = `${cur.text}${cur.text && !cur.text.endsWith(' ') && !clean.startsWith(' ') ? ' ' : ''}${clean}`;
        updated[existingIndex] = { ...cur, text: joined };
        if (role === 'output' && syncCaptionsRef.current) {
          setLiveTranslatedCaption({
            text: joined,
            targetLang: targetLangRef.current,
            updatedAt: Date.now(),
          });
        }
        return updated;
      }

      const newId = crypto.randomUUID();
      currentTurnIdsRef.current[role] = newId;
      const trimmed = clean.trimStart();
      if (role === 'output' && syncCaptionsRef.current && trimmed) {
        setLiveTranslatedCaption({
          text: trimmed,
          targetLang: targetLangRef.current,
          updatedAt: Date.now(),
        });
      }
      return [
        ...prev,
        {
          id: newId,
          role,
          text: trimmed,
          timestamp: new Date().toISOString(),
        },
      ];
    });
  }, [setLiveTranslatedCaption]);

  const play24kHzPcmChunk = useCallback((base64Audio: string) => {
    const outCtx = outputAudioCtxRef.current;
    const outGain = outputGainRef.current;
    if (!outCtx || !outGain || outCtx.state === 'closed') return;
    if (outCtx.state === 'suspended') {
      outCtx.resume().catch(() => {});
    }

    const samples = decodePcm16Base64ToFloat32(base64Audio);
    if (samples.length === 0) return;

    const buffer = outCtx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = outCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outGain);

    const startAt = Math.max(outCtx.currentTime + 0.02, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const startLiveTranslation = async () => {
    if (status === 'connecting' || status === 'live') return;
    setErrorBanner('');

    if (!effectiveTargetLang || !/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})?$/.test(effectiveTargetLang)) {
      const msg =
        lang === 'fa'
          ? 'کد زبان مقصد نامعتبر است (مثال معتبر: en, fa, ar, es, tr).'
          : 'Invalid target language code (example: en, fa, ar, es, tr).';
      setErrorBanner(msg);
      notify(msg, 'error');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      const msg =
        lang === 'fa'
          ? 'مرورگر شما از ضبط صوت میکروفون پشتیبانی نمی‌کند.'
          : 'Your browser does not support microphone capture.';
      setErrorBanner(msg);
      notify(msg, 'error');
      return;
    }

    setStatus('connecting');
    setElapsedSeconds(0);
    setChunksSent(0);
    setChunksReceived(0);
    currentTurnIdsRef.current = { input: null, output: null };

    try {
      // Request microphone stream
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(selectedMicId ? { deviceId: { exact: selectedMicId } } : {}),
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      const devList = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      if (devList.length > 0) {
        setAudioDevices(devList.filter((d) => d.kind === 'audioinput'));
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      // Dedicated 16kHz AudioContext for mic PCM capture
      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      inputAudioCtxRef.current = inputCtx;

      // Dedicated 24kHz AudioContext for model speech synthesis playback
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      outputAudioCtxRef.current = outputCtx;
      const outGain = outputCtx.createGain();
      outGain.gain.value = speakerMuted ? 0 : outputVolume;
      outGain.connect(outputCtx.destination);
      outputGainRef.current = outGain;
      nextStartTimeRef.current = 0;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      // Connect through a zero-gain sink so onaudioprocess ticks without local mic feedback
      const silentSink = inputCtx.createGain();
      silentSink.gain.value = 0;
      source.connect(processor);
      processor.connect(silentSink);
      silentSink.connect(inputCtx.destination);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live-translate`);
      wsRef.current = ws;

      processor.onaudioprocess = (event) => {
        const inputData = event.inputBuffer.getChannelData(0);
        // Live RMS VU meter
        let sumSq = 0;
        for (let i = 0; i < inputData.length; i++) {
          sumSq += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sumSq / inputData.length);
        setMicLevel(micMutedRef.current ? 0 : Math.min(100, Math.round(rms * 320)));

        if (micMutedRef.current) return;
        if (!sessionReadyRef.current) return;
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

        const resampled = downsampleTo16kHz(inputData, inputCtx.sampleRate);
        const base64Pcm = encodeFloat32ToPcm16Base64(resampled);
        wsRef.current.send(JSON.stringify({ audio: base64Pcm }));
        setChunksSent((c) => c + 1);
      };

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            token: tokenRef.current,
            targetLanguageCode: effectiveTargetLang,
            echoTargetLanguage,
            voiceName: voiceName || undefined,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            audio?: string;
            text?: string;
            message?: string;
            code?: string;
          };

          if (msg.type === 'ready') {
            sessionReadyRef.current = true;
            setStatus('live');
            notify(
              lang === 'fa'
                ? 'ترجمه صوتی زنده متصل و فعال شد.'
                : 'Live speech translation session active.',
              'success'
            );
          } else if (msg.type === 'audio' && msg.audio) {
            setChunksReceived((c) => c + 1);
            play24kHzPcmChunk(msg.audio);
          } else if (msg.type === 'inputTranscript' && msg.text) {
            appendTranscriptDelta('input', msg.text);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            appendTranscriptDelta('output', msg.text);
          } else if (msg.type === 'interrupted') {
            clearOutputAudioQueue();
            currentTurnIdsRef.current.output = null;
          } else if (msg.type === 'turnComplete') {
            currentTurnIdsRef.current = { input: null, output: null };
          } else if (msg.type === 'error') {
            const errMsg = msg.message || 'Live translation error';
            setErrorBanner(errMsg);
            setStatus('error');
            notify(errMsg, 'error');
            teardownAudioAndSocket();
          } else if (msg.type === 'closed') {
            sessionReadyRef.current = false;
            setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
          }
        } catch {
          // Ignore invalid JSON message
        }
      };

      ws.onerror = () => {
        const msg =
          lang === 'fa'
            ? 'خطا در ارتباط WebSocket با سرور ترجمه زنده.'
            : 'WebSocket connection error during live translation.';
        setErrorBanner(msg);
        setStatus('error');
        notify(msg, 'error');
        teardownAudioAndSocket();
      };

      ws.onclose = () => {
        sessionReadyRef.current = false;
        setStatus((prev) => (prev === 'live' || prev === 'connecting' ? 'idle' : prev));
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : lang === 'fa'
          ? 'امکان دسترسی به میکروفون یا شروع جلسه وجود ندارد.'
          : 'Could not initialize microphone or live translation.';
      setErrorBanner(msg);
      setStatus('error');
      notify(msg, 'error');
      teardownAudioAndSocket();
    }
  };

  const stopLiveTranslation = () => {
    teardownAudioAndSocket();
    setStatus('idle');
    notify(lang === 'fa' ? 'جلسه ترجمه زنده متوقف شد.' : 'Live translation stopped.', 'info');
  };

  const saveSessionToHistory = async () => {
    if (turns.length === 0) return;
    setSavingSession(true);
    try {
      await apiFetch('/api/v1/live-translate/sessions', {
        method: 'POST',
        body: JSON.stringify({
          targetLanguageCode: effectiveTargetLang,
          voiceName: voiceName || undefined,
          echoTargetLanguage,
          durationSeconds: elapsedSeconds,
          turns,
        }),
      });
      await loadSavedSessions();
      notify(lang === 'fa' ? 'جلسه ترجمه با موفقیت ذخیره شد.' : 'Translation transcript saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save error', 'error');
    } finally {
      setSavingSession(false);
    }
  };

  const deleteSavedSession = async (id: string) => {
    try {
      await apiFetch(`/api/v1/live-translate/sessions/${id}`, { method: 'DELETE' });
      setSavedSessions((prev) => prev.filter((s) => s.id !== id));
      notify(lang === 'fa' ? 'حذف شد.' : 'Deleted.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete error', 'error');
    }
  };

  const exportTranscriptTxt = (sessionTurns: LiveTranslationTurn[], filenamePrefix: string) => {
    const lines = sessionTurns.map(
      (item) =>
        `[${new Date(item.timestamp).toLocaleTimeString()}] ${item.role === 'input' ? 'SOURCE' : 'TRANSLATION'}: ${item.text}`
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}-${effectiveTargetLang}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportTranscriptSrt = (sessionTurns: LiveTranslationTurn[], filenamePrefix: string) => {
    const outputTurns = sessionTurns.filter((item) => item.role === 'output');
    if (outputTurns.length === 0) {
      notify(lang === 'fa' ? 'متن ترجمه‌شده‌ای برای خروجی SRT وجود ندارد.' : 'No translated lines to export.', 'warning');
      return;
    }
    const baseMs = new Date(outputTurns[0].timestamp).getTime();
    const srt = outputTurns
      .map((item, idx) => {
        const startMs = Math.max(0, new Date(item.timestamp).getTime() - baseMs);
        const nextMs =
          idx < outputTurns.length - 1
            ? Math.max(startMs + 1500, new Date(outputTurns[idx + 1].timestamp).getTime() - baseMs)
            : startMs + 4000;
        return `${idx + 1}\n${formatSrtTimestamp(startMs)} --> ${formatSrtTimestamp(nextMs)}\n${item.text}\n`;
      })
      .join('\n');
    const blob = new Blob([srt], { type: 'application/x-subrip;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}-${effectiveTargetLang}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inputTurns = useMemo(() => turns.filter((t) => t.role === 'input'), [turns]);
  const outputTurns = useMemo(() => turns.filter((t) => t.role === 'output'), [turns]);

  return (
    <div className="space-y-6">
      {/* Header & Studio Link */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Languages className="w-5 h-5 text-[#22C6A3]" />
            <span>
              {lang === 'fa'
                ? 'مترجم زنده صوتی و دوبله هم‌زمان (Live Speech-to-Speech Translation)'
                : lang === 'ar'
                ? 'المترجم الصوتي المباشر والدبلجة الفورية'
                : 'Real-Time Speech-to-Speech Live Translation'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'ترجمه گفتار به گفتار با کمترین تأخیر روی شبکه ۷۰+ زبان، همراه با رونوشت زنده ورودی/خروجی و اتصال مستقیم به زیرنویس استودیو.'
              : 'Low-latency Gemini Live speech-to-speech interpretation across 70+ languages with dual transcription, 24kHz PCM synthesis, and Studio caption bridge.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/app/studio')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#23334E] text-xs font-medium hover:border-[#22C6A3]"
          >
            <Subtitles className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'باز کردن استودیوی پخش' : 'Open Web Studio'}</span>
          </button>
          {status === 'live' || status === 'connecting' ? (
            <button
              type="button"
              onClick={stopLiveTranslation}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EF4444] text-white text-xs font-bold"
            >
              <Square className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? 'توقف ترجمه زنده' : 'Stop Interpreting'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startLiveTranslation}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-bold"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>{lang === 'fa' ? 'شروع ترجمه صوتی زنده' : 'Start Live Translation'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Telemetry Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'وضعیت موتور' : 'Session Status'}</div>
          <div
            className={`mt-1 text-sm font-bold font-mono ${
              status === 'live'
                ? 'text-[#22C55E]'
                : status === 'connecting'
                ? 'text-[#F59E0B]'
                : status === 'error'
                ? 'text-[#EF4444]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {status === 'live'
              ? lang === 'fa'
                ? 'در حال ترجمه زنده'
                : 'LIVE INTERPRETING'
              : status === 'connecting'
              ? lang === 'fa'
                ? 'در حال اتصال...'
                : 'CONNECTING...'
              : status === 'error'
              ? lang === 'fa'
                ? 'خطا'
                : 'ERROR'
              : lang === 'fa'
              ? 'آماده شروع'
              : 'STANDBY'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'مدت جلسه' : 'Session Time'}</div>
          <div className="mt-1 text-sm font-bold font-mono tabular-nums">
            {formatDuration(elapsedSeconds)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'بسته‌های صوتی (IN/OUT)' : 'PCM Chunks (IN/OUT)'}</div>
          <div className="mt-1 text-sm font-bold font-mono tabular-nums">
            {chunksSent} / {chunksReceived}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'نرخ نمونه ورودی / خروجی' : 'Audio Format'}</div>
          <div className="mt-1 text-xs font-bold font-mono tabular-nums text-[#38BDF8]" dir="ltr">
            16kHz PCM → 24kHz PCM
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-4">
          <div className="text-[11px] text-slate-500">{lang === 'fa' ? 'سطح صدای میکروفون' : 'Mic Input Level'}</div>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-[#0B1220] overflow-hidden">
              <div
                className="h-full bg-[#22C6A3] transition-all duration-75"
                style={{ width: `${micLevel}%` }}
              />
            </div>
            <span className="text-[11px] font-mono tabular-nums w-8 text-end">{micLevel}%</span>
          </div>
        </div>
      </div>

      {errorBanner && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 flex items-start gap-3 text-xs text-[#EF4444]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">
              {lang === 'fa' ? 'خطای راه‌اندازی ترجمه زنده' : 'Live Translation Error'}
            </div>
            <div>{errorBanner}</div>
          </div>
        </div>
      )}

      {/* Configuration & Audio Hardware Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">
              {lang === 'fa' ? 'تنظیمات زبان و صدای خروجی' : 'Language & Output Voice Config'}
            </h2>
            <span className="text-[11px] font-mono text-[#0D9488] dark:text-[#22C6A3]">
              gemini-4-live-translate
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.code}
                type="button"
                disabled={status === 'live' || status === 'connecting'}
                onClick={() => {
                  setTargetLanguageCode(preset.code);
                  setCustomLanguageCode('');
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium disabled:opacity-50 ${
                  effectiveTargetLang === preset.code
                    ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                    : 'border-slate-200 dark:border-[#23334E]'
                }`}
              >
                {lang === 'fa' ? preset.labelFa : preset.labelEn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="text-slate-500">{lang === 'fa' ? 'زبان مقصد (۷۰+ زبان)' : 'Target Language'}</span>
              <select
                value={targetLanguageCode}
                disabled={status === 'live' || status === 'connecting'}
                onChange={(e) => {
                  setTargetLanguageCode(e.target.value);
                  setCustomLanguageCode('');
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] disabled:opacity-50"
              >
                {TARGET_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {lang === 'fa' ? item.fa : lang === 'ar' ? item.ar : item.en}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="text-slate-500">{lang === 'fa' ? 'کد زبان دلخواه (اختیاری)' : 'Custom BCP-47 Code (Optional)'}</span>
              <input
                type="text"
                dir="ltr"
                disabled={status === 'live' || status === 'connecting'}
                value={customLanguageCode}
                onChange={(e) => setCustomLanguageCode(e.target.value)}
                placeholder="e.g. pt-BR, fr-CA, bn"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono disabled:opacity-50"
              />
            </label>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">
                {lang === 'fa' ? 'صدای گوینده ترجمه (Preset Voice)' : 'Translated Output Voice'}
              </span>
              <button
                type="button"
                onClick={loadPresetVoices}
                disabled={loadingVoices}
                className="inline-flex items-center gap-1 text-[11px] text-[#38BDF8] hover:underline"
              >
                <RefreshCw className={`w-3 h-3 ${loadingVoices ? 'animate-spin' : ''}`} />
                <span>{lang === 'fa' ? 'به‌روزرسانی فهرست صداها' : 'Refresh Voices'}</span>
              </button>
            </div>
            <select
              value={voiceName}
              disabled={status === 'live' || status === 'connecting'}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] disabled:opacity-50"
            >
              <option value="">
                {lang === 'fa'
                  ? 'همسان‌سازی خودکار با صدای هر گوینده (Mirror Voice)'
                  : 'Mirror Each Speaker Voice Automatically (Recommended)'}
              </option>
              {voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.displayName} {v.gender ? `(${v.gender})` : ''} {v.accent ? `· ${v.accent}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 pt-1 text-xs border-t border-slate-100 dark:border-[#23334E]">
            <label className="flex items-center justify-between gap-2 cursor-pointer pt-2">
              <span className="text-slate-600 dark:text-slate-300">
                {lang === 'fa'
                  ? 'ارسال خودکار ترجمه به زیرنویس زنده استودیو'
                  : 'Sync live captions directly to Broadcast Studio canvas'}
              </span>
              <input
                type="checkbox"
                checked={syncCaptionsToStudio}
                onChange={(e) => setSyncCaptionsToStudio(e.target.checked)}
                className="accent-[#22C6A3]"
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-slate-600 dark:text-slate-300">
                {lang === 'fa'
                  ? 'تکرار جمله زمانی که گوینده هم‌زبان مقصد است (echoTargetLanguage)'
                  : 'Echo input when speaker already uses target language'}
              </span>
              <input
                type="checkbox"
                disabled={status === 'live' || status === 'connecting'}
                checked={echoTargetLanguage}
                onChange={(e) => setEchoTargetLanguage(e.target.checked)}
                className="accent-[#22C6A3]"
              />
            </label>
          </div>

          {/* Audio Device Controls */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#23334E] text-xs">
            <label className="space-y-1 block">
              <span className="text-slate-500">{lang === 'fa' ? 'میکروفون ورودی (16kHz)' : 'Microphone Device (16kHz)'}</span>
              <select
                value={selectedMicId}
                disabled={status === 'live' || status === 'connecting'}
                onChange={(e) => setSelectedMicId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] disabled:opacity-50"
              >
                <option value="">{lang === 'fa' ? 'میکروفون پیش‌فرض سیستم' : 'Default System Microphone'}</option>
                {audioDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Microphone (${d.deviceId.slice(0, 8)})`}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMicMuted((m) => !m)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium ${
                  micMuted
                    ? 'border-[#EF4444]/50 bg-[#EF4444]/10 text-[#EF4444]'
                    : 'border-slate-200 dark:border-[#23334E]'
                }`}
              >
                {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#22C55E]" />}
                <span>{micMuted ? (lang === 'fa' ? 'میکروفون بی‌صدا' : 'Mic Muted') : lang === 'fa' ? 'میکروفون روشن' : 'Mic Active'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeakerMuted((m) => !m)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium ${
                  speakerMuted
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-500'
                    : 'border-slate-200 dark:border-[#23334E]'
                }`}
              >
                {speakerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" />}
                <span>{speakerMuted ? (lang === 'fa' ? 'خروجی بی‌صدا' : 'Output Muted') : lang === 'fa' ? 'پخش ۲۴kHz فعال' : '24kHz Audio On'}</span>
              </button>

              <button
                type="button"
                onClick={clearOutputAudioQueue}
                disabled={status !== 'live'}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs disabled:opacity-40"
              >
                {lang === 'fa' ? 'پاک‌کردن صف صدا' : 'Flush Queue'}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-slate-500 whitespace-nowrap">{lang === 'fa' ? 'بلندی صدای ترجمه' : 'Output Gain'}</span>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={outputVolume}
                onChange={(e) => setOutputVolume(Number(e.target.value))}
                className="flex-1 accent-[#22C6A3]"
              />
              <span className="font-mono text-[11px] tabular-nums w-10 text-end">
                {Math.round(outputVolume * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Live Bilingual Transcripts & Caption Preview */}
        <div className="lg:col-span-7 space-y-4">
          {/* Active Studio Subtitle Preview */}
          <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#0B1220] text-[#EEF4FF] p-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 font-semibold text-[#22C6A3]">
                <Subtitles className="w-3.5 h-3.5" />
                <span>
                  {lang === 'fa'
                    ? 'پیش‌نمایش زیرنویس زنده متصل به استودیو'
                    : 'Live Broadcast Caption Overlay Preview'}
                </span>
              </span>
              {liveTranslatedCaption && (
                <button
                  type="button"
                  onClick={() => setLiveTranslatedCaption(null)}
                  className="text-slate-400 hover:text-white"
                >
                  {lang === 'fa' ? 'پاک‌کردن زیرنویس' : 'Clear Caption'}
                </button>
              )}
            </div>
            <div className="min-h-[46px] flex items-center justify-center rounded-lg bg-black/50 px-4 py-2 text-center text-sm font-medium">
              {liveTranslatedCaption?.text ||
                (lang === 'fa'
                  ? 'با شروع صحبت در میکروفون، ترجمه هم‌زمان صوتی و متنی در اینجا و روی تصویر استودیو نمایش داده می‌شود...'
                  : 'Speak into your microphone to hear translated 24kHz audio and see real-time captions here...')}
            </div>
          </div>

          {/* Transcript Feed Actions */}
          <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">
                {lang === 'fa'
                  ? 'رونوشت زنده دوزبانه (ورودی و ترجمه)'
                  : 'Live Dual-Stream Transcription'}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  disabled={turns.length === 0 || savingSession}
                  onClick={saveSessionToHistory}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] font-semibold disabled:opacity-40"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingSession ? '...' : lang === 'fa' ? 'ذخیره جلسه' : 'Save Session'}</span>
                </button>
                <button
                  type="button"
                  disabled={turns.length === 0}
                  onClick={() => exportTranscriptTxt(turns, 'kasit-live-translation')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>TXT</span>
                </button>
                <button
                  type="button"
                  disabled={outputTurns.length === 0}
                  onClick={() => exportTranscriptSrt(turns, 'kasit-subtitles')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>SRT</span>
                </button>
                <button
                  type="button"
                  disabled={turns.length === 0}
                  onClick={() => {
                    setTurns([]);
                    currentTurnIdsRef.current = { input: null, output: null };
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-slate-500 disabled:opacity-40"
                >
                  {lang === 'fa' ? 'پاک‌کردن' : 'Clear'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Source Speech Column */}
              <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] p-3.5 flex flex-col h-80">
                <div className="text-[11px] font-bold text-slate-500 pb-2 border-b border-slate-200 dark:border-[#23334E] flex items-center justify-between">
                  <span>{lang === 'fa' ? 'گفتار تشخیص‌داده‌شده (مبدأ)' : 'Detected Source Speech'}</span>
                  <span className="font-mono tabular-nums">{inputTurns.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2.5 pt-2.5 text-xs">
                  {inputTurns.length === 0 ? (
                    <div className="text-slate-400 text-center py-12">
                      {lang === 'fa' ? 'هنوز گفتاری دریافت نشده است.' : 'Waiting for microphone speech...'}
                    </div>
                  ) : (
                    inputTurns.map((item) => (
                      <div key={item.id} className="p-2.5 rounded-lg bg-white dark:bg-[#141F32] border border-slate-200/70 dark:border-[#23334E] space-y-1">
                        <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                          {new Date(item.timestamp).toLocaleTimeString()}
                        </div>
                        <p className="leading-relaxed">{item.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Translated Speech Column */}
              <div className="rounded-xl border border-[#22C6A3]/40 bg-[#F8FAFC] dark:bg-[#0B1220] p-3.5 flex flex-col h-80">
                <div className="text-[11px] font-bold text-[#0D9488] dark:text-[#22C6A3] pb-2 border-b border-slate-200 dark:border-[#23334E] flex items-center justify-between">
                  <span>
                    {lang === 'fa'
                      ? `متن و صوت ترجمه‌شده (${effectiveTargetLang})`
                      : `Translated Speech (${effectiveTargetLang})`}
                  </span>
                  <span className="font-mono tabular-nums">{outputTurns.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2.5 pt-2.5 text-xs">
                  {outputTurns.length === 0 ? (
                    <div className="text-slate-400 text-center py-12">
                      {lang === 'fa' ? 'ترجمه هم‌زمان اینجا ظاهر می‌شود.' : 'Translated speech will appear here...'}
                    </div>
                  ) : (
                    outputTurns.map((item) => (
                      <div key={item.id} className="p-2.5 rounded-lg bg-white dark:bg-[#141F32] border border-[#22C6A3]/30 space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                          <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setLiveTranslatedCaption({
                                  text: item.text,
                                  targetLang: effectiveTargetLang,
                                  updatedAt: Date.now(),
                                });
                                notify(lang === 'fa' ? 'به زیرنویس استودیو ارسال شد.' : 'Sent to Studio overlay.', 'success');
                              }}
                              className="text-[#38BDF8] hover:underline"
                            >
                              {lang === 'fa' ? 'پین در استودیو' : 'Pin Caption'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(item.text);
                                notify(lang === 'fa' ? 'کپی شد.' : 'Copied.', 'info');
                              }}
                              className="hover:text-[#22C6A3]"
                              title="Copy"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="leading-relaxed">{item.text}</p>
                      </div>
                    ))
                  )}
                  <div ref={feedBottomRef} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Sessions History */}
      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <History className="w-4 h-4 text-[#38BDF8]" />
            <span>{lang === 'fa' ? 'آرشیو جلسات ترجمه زنده ذخیره‌شده' : 'Saved Live Translation Sessions'}</span>
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {savedSessions.length}
          </span>
        </div>

        {savedSessions.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {lang === 'fa'
              ? 'هنوز جلسه ترجمه زنده‌ای ذخیره نکرده‌اید.'
              : 'No saved translation sessions yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {savedSessions.map((sess) => (
              <div
                key={sess.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#22C6A3]" />
                    <span className="font-mono uppercase">{sess.targetLanguageCode}</span>
                    {sess.voiceName && (
                      <span className="text-slate-500 font-mono">· {sess.voiceName}</span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {formatDuration(sess.durationSeconds)} · {sess.turns.length} lines
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {formatDateTime(sess.createdAt, lang)}
                </div>
                <p className="text-slate-600 dark:text-slate-300 line-clamp-2">
                  {sess.turns.find((t) => t.role === 'output')?.text || sess.turns[0]?.text}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setTurns(sess.turns)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] hover:border-[#22C6A3]"
                  >
                    {lang === 'fa' ? 'بارگذاری در نمایشگر' : 'Load'}
                  </button>
                  <button
                    type="button"
                    onClick={() => exportTranscriptSrt(sess.turns, `session-${sess.id.slice(0, 6)}`)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#23334E]"
                  >
                    SRT
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavedSession(sess.id)}
                    className="p-1 text-[#EF4444] ms-auto"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
