import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { TRANSLATIONS, TranslationBundle } from '../data/i18n';
import {
  CurrencyDisplay,
  LanguageCode,
  ThemeMode,
  UserAccount,
  WhiteLabelConfig,
} from '../types/kasit';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  text: string;
}

interface AppContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: TranslationBundle;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  currency: CurrencyDisplay;
  setCurrency: (c: CurrencyDisplay) => void;
  route: string;
  navigate: (path: string) => void;
  token: string | null;
  user: UserAccount | null;
  setAuth: (token: string | null, user: UserAccount | null) => void;
  logout: () => Promise<void>;
  apiFetch: <T = unknown>(url: string, options?: RequestInit) => Promise<T>;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  wsConnected: boolean;
  lastWsEvent: { event: string; payload: unknown; ts: string } | null;
  pinnedChatComment: { senderName: string; message: string; platformSlug: string } | null;
  setPinnedChatComment: (c: { senderName: string; message: string; platformSlug: string } | null) => void;
  liveTranslatedCaption: { text: string; targetLang: string; updatedAt: number } | null;
  setLiveTranslatedCaption: (c: { text: string; targetLang: string; updatedAt: number } | null) => void;
  branding: WhiteLabelConfig;
  refreshBranding: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LanguageCode>('fa');
  const [theme, setThemeState] = useState<ThemeMode>('dark');
  const [currency, setCurrency] = useState<CurrencyDisplay>('toman');
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');

  // Security rule: Hold bearer token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastWsEvent, setLastWsEvent] = useState<{ event: string; payload: unknown; ts: string } | null>(null);
  const [pinnedChatComment, setPinnedChatComment] = useState<{
    senderName: string;
    message: string;
    platformSlug: string;
  } | null>(null);
  const [liveTranslatedCaption, setLiveTranslatedCaption] = useState<{
    text: string;
    targetLang: string;
    updatedAt: number;
  } | null>(null);
  const [branding, setBranding] = useState<WhiteLabelConfig>({
    enabled: false,
    brandNameFa: 'کاسیت استریم',
    brandNameEn: 'Kasit Stream',
    customDomain: '',
    supportEmail: 'support@kasit.ir',
    primaryColor: '#22C6A3',
    hidePoweredBy: false,
  });

  const wsRef = useRef<WebSocket | null>(null);

  const refreshBranding = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/branding');
      if (res.ok) {
        const data = await res.json();
        if (data?.whiteLabel) {
          setBranding(data.whiteLabel);
        }
      }
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  useEffect(() => {
    if (branding.enabled) {
      document.title = lang === 'en' ? branding.brandNameEn : branding.brandNameFa;
    } else {
      document.title = lang === 'en' ? 'Kasit Stream — Multistream Platform' : 'کاسیت استریم | پلتفرم پخش زنده هم‌زمان';
    }
  }, [branding, lang]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'en' ? 'ltr' : 'rtl';
  }, [lang]);

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const setLang = useCallback((next: LanguageCode) => {
    setLangState(next);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const setAuth = useCallback((nextToken: string | null, nextUser: UserAccount | null) => {
    setToken(nextToken);
    setUser(nextUser);
    if (nextUser) {
      setLangState(nextUser.preferredLanguage || 'fa');
      setCurrency(nextUser.currencyDisplay || 'toman');
    }
  }, []);

  const apiFetch = useCallback(
    async <T = unknown,>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token]
  );

  const logout = useCallback(async () => {
    if (token) {
      try {
        await apiFetch('/api/v1/auth/logout', { method: 'POST' });
      } catch {
        // Ignore network errors on signout
      }
    }
    setToken(null);
    setUser(null);
    navigate('/');
  }, [apiFetch, navigate, token]);

  // Real-time WebSocket connection when authenticated
  useEffect(() => {
    if (!token) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    const connect = () => {
      if (cancelled) return;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token }));
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.event === 'auth:ok') {
            setWsConnected(true);
          } else if (msg.event && msg.event !== 'pong') {
            setLastWsEvent({ event: msg.event, payload: msg.payload, ts: msg.ts });
            if (msg.event === 'chat:pinned' && msg.payload) {
              setPinnedChatComment(msg.payload.isPinned ? msg.payload : null);
            }
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!cancelled) {
          setTimeout(connect, 3000);
        }
      };
    };

    connect();
    return () => {
      cancelled = true;
      if (wsRef.current) wsRef.current.close();
    };
  }, [token]);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        theme,
        setTheme,
        toggleTheme,
        currency,
        setCurrency,
        route,
        navigate,
        token,
        user,
        setAuth,
        logout,
        apiFetch,
        toasts,
        notify,
        dismissToast,
        wsConnected,
        lastWsEvent,
        pinnedChatComment,
        setPinnedChatComment,
        liveTranslatedCaption,
        setLiveTranslatedCaption,
        branding,
        refreshBranding,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
