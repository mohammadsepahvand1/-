import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { TRANSLATIONS, TranslationBundle } from '../data/i18n';
import {
  CurrencyDisplay,
  LanguageCode,
  ThemeMode,
  UserAccount,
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
  authReady: boolean;
  setAuth: (token: string | null, user: UserAccount | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  apiFetch: <T = unknown>(url: string, options?: RequestInit) => Promise<T>;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  wsConnected: boolean;
  lastWsEvent: { event: string; payload: unknown; ts: string } | null;
  pinnedChatComment: { senderName: string; message: string; platformSlug: string } | null;
  setPinnedChatComment: (c: { senderName: string; message: string; platformSlug: string } | null) => void;
}

const SESSION_TOKEN_KEY = 'kasit_session_token';

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null) {
  try {
    if (token) {
      window.localStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LanguageCode>('fa');
  const [theme, setThemeState] = useState<ThemeMode>('dark');
  const [currency, setCurrency] = useState<CurrencyDisplay>('toman');
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');

  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => !readStoredToken());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastWsEvent, setLastWsEvent] = useState<{ event: string; payload: unknown; ts: string } | null>(null);
  const [pinnedChatComment, setPinnedChatComment] = useState<{
    senderName: string;
    message: string;
    platformSlug: string;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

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
    const targetPathname = path.split('?')[0] || '/';
    if (path !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', path);
    }
    setRoute(targetPathname);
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
    writeStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setAuthReady(true);
    if (nextUser) {
      setLangState(nextUser.preferredLanguage || 'fa');
      setCurrency(nextUser.currencyDisplay || 'toman');
    }
  }, []);

  // Hydrate persisted user session on initial load
  useEffect(() => {
    const initialToken = readStoredToken();
    if (!initialToken) {
      setAuthReady(true);
      return;
    }
    let cancelled = false;
    fetch('/api/v1/profile', {
      headers: { Authorization: `Bearer ${initialToken}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Session expired');
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.user) {
          setToken(initialToken);
          setUser(data.user as UserAccount);
          setLangState((data.user as UserAccount).preferredLanguage || 'fa');
          setCurrency((data.user as UserAccount).currencyDisplay || 'toman');
        } else {
          writeStoredToken(null);
          setToken(null);
          setUser(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        writeStoredToken(null);
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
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
      if (res.status === 401 && token) {
        writeStoredToken(null);
        setToken(null);
        setUser(null);
      }
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token]
  );

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/profile');
      if (res.user) {
        setUser(res.user);
      }
    } catch {
      // ignore
    }
  }, [apiFetch, token]);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await apiFetch('/api/v1/auth/logout', { method: 'POST' });
      } catch {
        // Ignore network errors on signout
      }
    }
    writeStoredToken(null);
    setToken(null);
    setUser(null);
    setPinnedChatComment(null);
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
        authReady,
        setAuth,
        refreshUser,
        logout,
        apiFetch,
        toasts,
        notify,
        dismissToast,
        wsConnected,
        lastWsEvent,
        pinnedChatComment,
        setPinnedChatComment,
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
