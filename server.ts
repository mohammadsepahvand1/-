import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import {
  createSignedDownloadToken,
  decryptSecret,
  encryptSecret,
  generateToken,
  hashPassword,
  maskStreamKey,
  sanitizeText,
  validateStreamEndpointUrl,
  verifyPassword,
  verifySignedDownloadToken,
} from './server/security';
import { loadStore, saveStore, StoredUser } from './server/store';
import {
  ApiKeyScope,
  LiveStreamSession,
  PlatformSpec,
  PlaylistLoopChannel,
  PostStreamReport,
  PromoCodeItem,
  StreamDestinationBinding,
  TrialActivationEvent,
  TrialActivationStatus,
  UserRole,
} from './src/types/kasit';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini clients (v1 default for text, v1beta for Live API & /voices)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Rate limiting & brute-force protection maps
const loginAttempts = new Map<string, { count: number; lockedUntil: number; lastAttemptAt: string }>();
const apiRequestCounters = new Map<string, { count: number; windowStart: number }>();
const otpChallenges = new Map<string, { code: string; target: string; expiresAt: number }>();

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

const STAFF_EXEMPT_ROLES = [
  UserRole.SuperAdmin,
  UserRole.Admin,
  UserRole.Support,
  UserRole.Moderator,
  UserRole.OrganizationOwner,
  UserRole.TeamManager,
  UserRole.StreamOperator,
  UserRole.Editor,
];

function computeTrialStatus(u: StoredUser, fallbackHours = 24): TrialActivationStatus {
  if (u.isPrimaryAdmin || STAFF_EXEMPT_ROLES.includes(u.role)) {
    return 'exempt';
  }
  if (u.planId && u.planId !== 'plan-free') {
    if (!u.subscriptionEndsAt || new Date(u.subscriptionEndsAt).getTime() > Date.now()) {
      return 'converted';
    }
  }
  if (u.trialStatus === 'converted') return 'converted';
  if (u.trialStatus === 'revoked' || u.trialStatus === 'blocked_duplicate_ip') {
    return u.trialStatus;
  }
  if (
    u.trialStatus === 'pending_verification' ||
    u.trialStatus === 'ready_to_claim' ||
    u.trialStatus === 'pending_approval'
  ) {
    return u.trialStatus;
  }
  if (u.trialEndsAt) {
    return Date.now() < new Date(u.trialEndsAt).getTime() ? 'active' : 'expired';
  }
  const createdMs = new Date(u.createdAt).getTime();
  return Date.now() < createdMs + fallbackHours * 3600000 ? 'active' : 'expired';
}

function toPublicUser(u: StoredUser) {
  const { passwordHash: _ph, ...safe } = u;
  return {
    ...safe,
    trialStatus: computeTrialStatus(u),
  };
}

function validatePasswordStrength(password: string, minLen = 8, requireStrong = true): { valid: boolean; reason?: string } {
  if (typeof password !== 'string' || password.length < minLen) {
    return { valid: false, reason: `Password must be at least ${minLen} characters` };
  }
  if (!requireStrong) return { valid: true };
  const lowered = password.toLowerCase();
  if (['12345678', 'password', 'qwertyui', 'admin123', '11111111'].includes(lowered)) {
    return { valid: false, reason: 'Password is too common; choose a stronger combination' };
  }
  let classes = 0;
  if (/[a-z]/.test(password)) classes++;
  if (/[A-Z]/.test(password)) classes++;
  if (/\d/.test(password)) classes++;
  if (/[^a-zA-Z0-9]/.test(password)) classes++;
  if (classes < 3) {
    return {
      valid: false,
      reason: 'Password must include at least 3 of: lowercase, uppercase, digits, symbols',
    };
  }
  return { valid: true };
}

function recordTrialEvent(
  store: ReturnType<typeof loadStore>,
  user: StoredUser,
  action: TrialActivationEvent['action'],
  hoursGranted: number,
  actorName: string,
  note?: string,
  ipAddress?: string
) {
  store.trialEvents.unshift({
    id: crypto.randomUUID(),
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    email: user.email,
    ipAddress: ipAddress || user.signupIp || '0.0.0.0',
    action,
    hoursGranted,
    actorName,
    note,
    createdAt: new Date().toISOString(),
  });
  if (store.trialEvents.length > 500) {
    store.trialEvents.length = 500;
  }
}

function activateUserTrialWindow(
  user: StoredUser,
  store: ReturnType<typeof loadStore>,
  action: TrialActivationEvent['action'],
  actorName: string,
  hoursOverride?: number,
  note?: string
) {
  const freeHours = Math.max(1, hoursOverride ?? (store.systemSettings.rateConfig?.freeTrialHours ?? 24));
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const endsAt = new Date(nowMs + freeHours * 3600000).toISOString();
  user.trialStatus = 'active';
  user.trialActivatedAt = now;
  user.trialStartedAt = user.trialStartedAt || now;
  user.trialEndsAt = endsAt;
  recordTrialEvent(store, user, action, freeHours, actorName, note);
  store.notifications.unshift({
    id: crypto.randomUUID(),
    userId: user.id,
    title: `اعتبار ${freeHours} ساعته رایگان شما فعال شد`,
    body: `اعتبار استفاده رایگان (${freeHours} ساعت) تا ${new Date(endsAt).toLocaleString('fa-IR')} برای حساب شما فعال گردید.`,
    eventType: 'trial_activated',
    read: false,
    createdAt: now,
  });
}

function hasActiveTrialOrPaidPlan(user: StoredUser, store: ReturnType<typeof loadStore>): boolean {
  const freeHours = store.systemSettings.rateConfig?.freeTrialHours ?? 24;
  const status = computeTrialStatus(user, freeHours);
  return status === 'exempt' || status === 'converted' || status === 'active';
}

function hasActiveBroadcastAccess(
  user: StoredUser,
  store: ReturnType<typeof loadStore>,
  options?: { allowAutoActivateReadyTrial?: boolean }
): { allowed: boolean; reason?: string; code?: string } {
  const freeHours = store.systemSettings.rateConfig?.freeTrialHours ?? 24;
  const status = computeTrialStatus(user, freeHours);

  if (status === 'exempt' || status === 'converted' || status === 'active') {
    return { allowed: true };
  }
  if ((user.hourlyCreditsSeconds || 0) > 0) {
    return { allowed: true };
  }
  if (status === 'ready_to_claim' && options?.allowAutoActivateReadyTrial) {
    return { allowed: true };
  }
  if (status === 'pending_verification') {
    return {
      allowed: false,
      code: 'TRIAL_PENDING_VERIFICATION',
      reason: 'برای فعال‌سازی اعتبار ۱ روزه رایگان، ابتدا ایمیل یا شماره موبایل خود را در بخش تأیید حساب تایید کنید.',
    };
  }
  if (status === 'pending_approval') {
    return {
      allowed: false,
      code: 'TRIAL_PENDING_APPROVAL',
      reason: 'حساب شما در صف بررسی و تأیید مدیریت برای فعال‌سازی اعتبار ۱ روزه رایگان است.',
    };
  }
  if (status === 'ready_to_claim') {
    return {
      allowed: false,
      code: 'TRIAL_READY_TO_CLAIM',
      reason: 'اعتبار ۱ روزه رایگان شما آماده است؛ لطفاً ابتدا از داشبورد روی دکمه فعال‌سازی کلیک کنید.',
    };
  }
  if (status === 'revoked' || status === 'blocked_duplicate_ip') {
    return {
      allowed: false,
      code: 'TRIAL_REVOKED',
      reason: 'اعتبار رایگان این حساب به دلیل سیاست‌های کنترلی مسدود یا لغو شده است. برای ادامه پلن تهیه کنید.',
    };
  }
  return {
    allowed: false,
    code: 'TRIAL_EXPIRED',
    reason: 'دوره ۱ روزه استفاده رایگان و اعتبار ساعتی شما به پایان رسیده است. لطفاً پلن اشتراک یا بسته ساعتی فعال کنید. (1-day free trial expired)',
  };
}

function normalizeClientIp(rawIp: string | undefined): string {
  const ip = (rawIp || '').trim();
  if (ip.startsWith('::ffff:')) return ip.slice(7);
  if (ip === '::1') return '127.0.0.1';
  return ip;
}

function deductHourlyCreditsOnStop(owner: StoredUser | undefined, elapsedSeconds: number, store: ReturnType<typeof loadStore>) {
  if (!owner || elapsedSeconds <= 0) return;
  if (!hasActiveTrialOrPaidPlan(owner, store) && (owner.hourlyCreditsSeconds || 0) > 0) {
    owner.hourlyCreditsSeconds = Math.max(0, (owner.hourlyCreditsSeconds || 0) - elapsedSeconds);
  }
}

function createPostStreamReport(stream: LiveStreamSession, elapsedSeconds: number, store: ReturnType<typeof loadStore>): PostStreamReport {
  const activeDests = stream.destinations.filter((d) => d.enabled);
  const droppedFrames = stream.destinations.reduce((sum, d) => sum + (d.droppedFrames || 0), 0);
  const avgBitrateKbps = activeDests.length > 0
    ? Math.round(
        activeDests.reduce((sum, d) => sum + (d.actualBitrateKbps || stream.qualityProfile.videoBitrateKbps), 0) /
          activeDests.length
      )
    : stream.qualityProfile.videoBitrateKbps;
  const totalExpectedFrames = Math.max(1, elapsedSeconds * (stream.qualityProfile.fps || 30));
  const stabilityPercent = Number(Math.max(0, Math.min(100, 100 - (droppedFrames / totalExpectedFrames) * 100)).toFixed(2));
  const now = new Date().toISOString();
  const report: PostStreamReport = {
    id: crypto.randomUUID(),
    streamId: stream.id,
    userId: stream.userId,
    streamTitle: stream.title,
    startedAt: stream.startedAt || now,
    endedAt: stream.endedAt || now,
    durationSeconds: elapsedSeconds,
    avgBitrateKbps,
    peakConcurrentViewers: 0,
    droppedFrames,
    stabilityPercent,
    destinationsCount: activeDests.length,
    createdAt: now,
  };
  store.postStreamReports.unshift(report);
  if (store.postStreamReports.length > 500) {
    store.postStreamReports.length = 500;
  }
  return report;
}

function resolvePromoCode(
  store: ReturnType<typeof loadStore>,
  subtotalRial: number,
  rawPromoCode: unknown
): { discountRial: number; promo: PromoCodeItem | null; error?: string } {
  const code = sanitizeText(rawPromoCode, 40).toUpperCase();
  if (!code) return { discountRial: 0, promo: null };
  const promo = store.promoCodes.find((p) => p.code.toUpperCase() === code && p.isActive);
  if (!promo) {
    return { discountRial: 0, promo: null, error: 'کد تخفیف نامعتبر یا غیرفعال است' };
  }
  if (promo.expiresAt && new Date(promo.expiresAt).getTime() <= Date.now()) {
    return { discountRial: 0, promo: null, error: 'تاریخ اعتبار کد تخفیف به پایان رسیده است' };
  }
  if (promo.usedCount >= promo.maxUses) {
    return { discountRial: 0, promo: null, error: 'ظرفیت استفاده از این کد تخفیف تکمیل شده است' };
  }
  const discountRial = Math.min(subtotalRial, Math.round(subtotalRial * (promo.discountPercent / 100)));
  return { discountRial, promo };
}

function applyReferralBonus(store: ReturnType<typeof loadStore>, buyer: StoredUser, paidTotalRial: number) {
  if (!buyer.referredByCode || paidTotalRial <= 0) return;
  const alreadyHadPaidInvoice = store.invoices.some((i) => i.userId === buyer.id && i.totalRial > 0);
  if (alreadyHadPaidInvoice) return;
  const referrer = store.users.find(
    (u) => u.referralCode && u.referralCode.toUpperCase() === buyer.referredByCode!.toUpperCase() && u.id !== buyer.id
  );
  if (!referrer) return;
  const bonusPercent = store.systemSettings.rateConfig?.referralBonusPercent ?? 10;
  const bonusRial = Math.round(paidTotalRial * (bonusPercent / 100));
  if (bonusRial <= 0) return;
  store.walletBalances[referrer.id] = (store.walletBalances[referrer.id] || 0) + bonusRial;
  referrer.referralBonusEarnedRial = (referrer.referralBonusEarnedRial || 0) + bonusRial;
  const now = new Date().toISOString();
  store.walletTransactions.unshift({
    id: crypto.randomUUID(),
    userId: referrer.id,
    type: 'referral_bonus',
    amountRial: bonusRial,
    description: `پاداش معرفی (${bonusPercent}٪ از اولین خرید ${buyer.username})`,
    gateway: 'referral_program',
    status: 'completed',
    createdAt: now,
  });
  store.notifications.unshift({
    id: crypto.randomUUID(),
    userId: referrer.id,
    title: `دریافت پاداش معرفی: ${bonusRial.toLocaleString('fa-IR')} ریال`,
    body: `کاربر ${buyer.username} اولین خرید خود را انجام داد و پاداش معرفی به کیف پول شما واریز شد.`,
    eventType: 'referral_bonus',
    read: false,
    createdAt: now,
  });
}

function syncPrimaryAdminFromEnv() {
  const envPw = process.env.PRIMARY_ADMIN_PASSWORD;
  if (!envPw || envPw.trim().length < 8) return;
  const store = loadStore();
  const username = sanitizeText(process.env.PRIMARY_ADMIN_USERNAME || 'mohammadsepahvand', 64).toLowerCase();
  const email = sanitizeText(process.env.PRIMARY_ADMIN_EMAIL || 'mohammadsepahvand.it@gmail.com', 160).toLowerCase();
  const existing = store.users.find((u) => u.isPrimaryAdmin || u.username === username || u.email === email);
  const now = new Date().toISOString();
  if (existing) {
    existing.username = username;
    existing.email = email;
    existing.role = UserRole.SuperAdmin;
    existing.isPrimaryAdmin = true;
    existing.isSuspended = false;
    existing.emailVerified = true;
    existing.planId = 'plan-enterprise';
    existing.passwordHash = hashPassword(envPw);
  } else {
    store.users.unshift({
      id: crypto.randomUUID(),
      email,
      phone: '',
      username,
      fullName: 'محمد سپهوند (مدیریت اصلی)',
      role: UserRole.SuperAdmin,
      isPrimaryAdmin: true,
      emailVerified: true,
      phoneVerified: false,
      twoFactorEnabled: false,
      preferredLanguage: 'fa',
      currencyDisplay: 'toman',
      referralCode: 'KASIT-ADMIN',
      trialStartedAt: now,
      trialEndsAt: null,
      consentAcceptedAt: now,
      planId: 'plan-enterprise',
      passwordHash: hashPassword(envPw),
      createdAt: now,
    });
  }
  saveStore(store);
}

function recordAudit(actorId: string, actorName: string, action: string, targetType: string, targetId: string, ip: string) {
  const store = loadStore();
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    actorId,
    actorName,
    action,
    targetType,
    targetId,
    ipAddress: ip,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 500) {
    store.auditLogs.length = 500;
  }
  saveStore(store);
}

interface AuthedRequest extends Request {
  user?: StoredUser;
  sessionId?: string;
  apiKeyScopes?: ApiKeyScope[];
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  const headerApiKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const bearerToken = auth && auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const apiKeyCandidate = headerApiKey || (bearerToken.startsWith('ks_api_') ? bearerToken : '');

  const store = loadStore();

  if (apiKeyCandidate) {
    const keyHash = hashSessionToken(apiKeyCandidate);
    const apiKeyRec = store.apiKeys.find((k) => k.keyHash === keyHash);
    if (!apiKeyRec || apiKeyRec.revoked) {
      res.status(401).json({ error: 'Invalid or revoked API key', code: 'API_KEY_INVALID' });
      return;
    }
    if (apiKeyRec.expiresAt && new Date(apiKeyRec.expiresAt).getTime() <= Date.now()) {
      res.status(401).json({ error: 'API key has expired', code: 'API_KEY_EXPIRED' });
      return;
    }
    const clientIp = normalizeClientIp(req.ip);
    if (apiKeyRec.allowedIps.length > 0 && !apiKeyRec.allowedIps.includes(clientIp)) {
      res.status(403).json({ error: 'Source IP not allowed for this API key', code: 'API_KEY_IP_BLOCKED' });
      return;
    }
    const user = store.users.find((u) => u.id === apiKeyRec.userId);
    if (!user) {
      res.status(401).json({ error: 'Account not found', code: 'UNAUTHORIZED' });
      return;
    }
    if (user.isSuspended) {
      res.status(403).json({ error: 'Account is suspended by administrator', code: 'ACCOUNT_SUSPENDED' });
      return;
    }
    apiKeyRec.lastUsedAt = new Date().toISOString();
    saveStore(store);
    req.user = user;
    req.apiKeyScopes = apiKeyRec.scopes;
    next();
    return;
  }

  if (!bearerToken) {
    res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
    return;
  }
  const tokenHash = hashSessionToken(bearerToken);
  const session = store.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) {
    res.status(401).json({ error: 'Session expired or revoked', code: 'SESSION_INVALID' });
    return;
  }
  const idleLimitMin = store.systemSettings.securityPolicy?.sessionIdleTimeoutMinutes ?? 120;
  if (idleLimitMin > 0 && Date.now() - new Date(session.lastActiveAt).getTime() > idleLimitMin * 60 * 1000) {
    store.sessions = store.sessions.filter((s) => s.id !== session.id);
    saveStore(store);
    res.status(401).json({ error: 'Session timed out due to inactivity', code: 'SESSION_TIMEOUT' });
    return;
  }
  const user = store.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found', code: 'UNAUTHORIZED' });
    return;
  }
  if (user.isSuspended) {
    res.status(403).json({ error: 'Account is suspended by administrator', code: 'ACCOUNT_SUSPENDED' });
    return;
  }
  session.lastActiveAt = new Date().toISOString();
  saveStore(store);
  req.user = user;
  req.sessionId = session.id;
  next();
}

function requireScope(scope: ApiKeyScope) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (req.apiKeyScopes && !req.apiKeyScopes.includes(scope)) {
      res.status(403).json({
        error: `API key missing required scope: ${scope}`,
        code: 'INSUFFICIENT_SCOPE',
      });
      return;
    }
    next();
  };
}

function requireRoles(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
}

// WebSocket Client Registry
interface WsClientMeta {
  ws: WebSocket;
  userId?: string;
  rooms: Set<string>;
}
const wsClients = new Set<WsClientMeta>();

function broadcastRoom(room: string, event: string, payload: unknown) {
  const msg = JSON.stringify({ event, room, payload, ts: new Date().toISOString() });
  for (const client of wsClients) {
    if (client.rooms.has(room) && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msg);
    }
  }
}

function broadcastUser(userId: string, event: string, payload: unknown) {
  broadcastRoom(`user:${userId}`, event, payload);
}

async function startServer() {
  syncPrimaryAdminFromEnv();
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  // High-security HTTP headers & same-origin / allowlisted CORS policy
  app.use((req, res, next) => {
    const reqId = crypto.randomUUID();
    res.setHeader('X-Request-Id', reqId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (isProduction) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const origin = req.headers.origin;
    if (origin) {
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const appUrl = process.env.APP_URL;
      const allowedOrigin =
        (host && (origin === `https://${host}` || origin === `http://${host}`)) ||
        (appUrl && origin === new URL(appUrl).origin) ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:');
      if (allowedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key, X-Requested-With');
      }
      if (req.method === 'OPTIONS') {
        res.sendStatus(allowedOrigin ? 204 : 403);
        return;
      }
    }
    next();
  });

  const api = express.Router();

  // Global per-IP API rate limiter governed by admin securityPolicy
  api.use((req, res, next) => {
    const store = loadStore();
    const limit = store.systemSettings.securityPolicy?.apiRateLimitPerMin ?? 180;
    const ip = req.ip || '0.0.0.0';
    const now = Date.now();
    const rec = apiRequestCounters.get(ip);
    if (!rec || now - rec.windowStart > 60_000) {
      apiRequestCounters.set(ip, { count: 1, windowStart: now });
      next();
      return;
    }
    rec.count += 1;
    if (rec.count > limit) {
      res.setHeader('Retry-After', '60');
      res.status(429).json({
        error: 'Rate limit exceeded. Slow down requests.',
        code: 'API_RATE_LIMITED',
      });
      return;
    }
    next();
  });

  // ================= HEALTH, BRANDING & PUBLIC STATUS =================
  api.get('/branding', (_req, res) => {
    const store = loadStore();
    res.json({ whiteLabel: store.systemSettings.whiteLabel });
  });

  api.get('/health', (_req, res) => {
    const store = loadStore();
    res.json({
      status: 'ok',
      version: '1.0.0',
      maintenanceMode: store.systemSettings.maintenanceMode,
      timestamp: new Date().toISOString(),
    });
  });

  api.get('/status/public', (_req, res) => {
    const store = loadStore();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMemPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);
    const load1m = os.loadavg()[0];
    const cpuCount = os.cpus().length || 1;
    const cpuPercent = Math.min(100, Math.round((load1m / cpuCount) * 100));

    res.json({
      service: 'Kasit Stream Platform',
      uptimeSeconds: Math.floor(process.uptime()),
      maintenanceMode: store.systemSettings.maintenanceMode,
      nodes: store.mediaNodes.map((n) => ({
        id: n.id,
        name: n.name,
        region: n.region,
        role: n.role,
        status: n.status,
      })),
      hostMetrics: {
        cpuPercent,
        ramPercent: usedMemPercent,
        activeStreams: store.streams.filter((s) => s.status === 'live').length,
      },
      timestamp: new Date().toISOString(),
    });
  });

  // ================= CONTACT FORM =================
  api.post('/contact', (req, res) => {
    const name = sanitizeText(req.body?.name, 120);
    const email = sanitizeText(req.body?.email, 160);
    const subject = sanitizeText(req.body?.subject, 200);
    const message = sanitizeText(req.body?.message, 2000);
    if (!name || !email || !email.includes('@') || !message) {
      res.status(400).json({ error: 'Valid name, email, and message are required' });
      return;
    }
    const store = loadStore();
    store.contactMessages.unshift({
      id: crypto.randomUUID(),
      name,
      email,
      subject: subject || 'General Inquiry',
      message,
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.status(201).json({ ok: true, message: 'Message received' });
  });

  // ================= AUTHENTICATION & BOOTSTRAP =================
  api.get('/auth/bootstrap-status', (_req, res) => {
    const store = loadStore();
    const hasAdmin = store.users.some(
      (u) => u.role === UserRole.SuperAdmin || u.role === UserRole.Admin
    );
    res.json({
      hasAdmin,
      requiresAdminClaim: !hasAdmin && !process.env.ADMIN_BOOTSTRAP_PASSCODE,
      recommendedUsername: !hasAdmin ? 'mohammadsepahvand' : undefined,
      recommendedEmail: !hasAdmin ? 'mohammadsepahvand.it@gmail.com' : undefined,
      freeTrialHours: store.systemSettings.rateConfig?.freeTrialHours ?? 24,
      userCount: store.users.length,
    });
  });

  api.post('/auth/claim-admin', (req, res) => {
    const store = loadStore();
    const hasAdmin = store.users.some(
      (u) => u.role === UserRole.SuperAdmin || u.role === UserRole.Admin
    );
    if (hasAdmin) {
      res.status(409).json({ error: 'Super Admin already configured' });
      return;
    }

    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const username = sanitizeText(req.body?.username, 64).toLowerCase();
    const fullName = sanitizeText(req.body?.fullName, 120);
    const phone = sanitizeText(req.body?.phone, 24);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

    if (process.env.ADMIN_BOOTSTRAP_PASSCODE && passcode !== process.env.ADMIN_BOOTSTRAP_PASSCODE) {
      res.status(403).json({ error: 'Invalid admin bootstrap passcode' });
      return;
    }

    const secPolicy = store.systemSettings.securityPolicy;
    const pwCheck = validatePasswordStrength(password, secPolicy?.minPasswordLength ?? 8, secPolicy?.requireStrongPassword ?? true);
    if (!email || !email.includes('@') || !username || !pwCheck.valid) {
      res.status(400).json({ error: pwCheck.reason || 'Valid email, username, and strong password required' });
      return;
    }

    const now = new Date().toISOString();
    const adminUser: StoredUser = {
      id: crypto.randomUUID(),
      email,
      phone,
      username,
      fullName: fullName || (username === 'mohammadsepahvand' ? 'محمد سپهوند (مدیریت اصلی)' : username),
      role: UserRole.SuperAdmin,
      isPrimaryAdmin: true,
      emailVerified: true,
      phoneVerified: Boolean(phone),
      twoFactorEnabled: false,
      preferredLanguage: 'fa',
      currencyDisplay: 'toman',
      referralCode: `KASIT-${username.slice(0, 6).toUpperCase()}`,
      trialStartedAt: now,
      trialEndsAt: null,
      consentAcceptedAt: now,
      planId: 'plan-enterprise',
      passwordHash: hashPassword(password),
      createdAt: now,
    };

    const rawToken = generateToken();
    const sessionId = crypto.randomUUID();
    store.users.push(adminUser);
    store.walletBalances[adminUser.id] = 0;
    store.sessions.push({
      id: sessionId,
      userId: adminUser.id,
      tokenHash: hashSessionToken(rawToken),
      deviceName: sanitizeText(req.headers['user-agent'] || 'Web Browser', 120),
      ipAddress: req.ip || '0.0.0.0',
      userAgent: sanitizeText(req.headers['user-agent'] || '', 240),
      createdAt: now,
      lastActiveAt: now,
    });
    saveStore(store);
    recordAudit(adminUser.id, adminUser.fullName, 'PRIMARY_ADMIN_CLAIMED', 'user', adminUser.id, req.ip || '0.0.0.0');

    res.status(201).json({ token: rawToken, user: toPublicUser(adminUser) });
  });

  api.post('/auth/register', (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 24);
    const username = sanitizeText(req.body?.username, 64).toLowerCase();
    const fullName = sanitizeText(req.body?.fullName, 120);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const consentAccepted = Boolean(req.body?.consentAccepted);
    const rawReferral = sanitizeText(req.body?.referralCode, 40).toUpperCase();

    const store = loadStore();
    const secPolicy = store.systemSettings.securityPolicy;
    const pwCheck = validatePasswordStrength(password, secPolicy?.minPasswordLength ?? 8, secPolicy?.requireStrongPassword ?? true);

    if ((!email && !phone) || !username) {
      res.status(400).json({ error: 'Email or phone and username are required' });
      return;
    }
    if (!pwCheck.valid) {
      res.status(400).json({ error: pwCheck.reason || 'Password does not meet security policy' });
      return;
    }
    if (!consentAccepted) {
      res.status(400).json({ error: 'Terms and privacy consent is required' });
      return;
    }

    if (
      store.users.some(
        (u) =>
          (email && u.email === email) ||
          (phone && u.phone === phone) ||
          u.username === username
      )
    ) {
      res.status(409).json({ error: 'Account with this email, phone, or username already exists' });
      return;
    }

    const matchedReferrer = rawReferral
      ? store.users.find((u) => u.referralCode && u.referralCode.toUpperCase() === rawReferral)
      : undefined;

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const signupIp = normalizeClientIp(req.ip || '0.0.0.0');
    const rateCfg = store.systemSettings.rateConfig;
    const trialEnabled = rateCfg?.freeTrialEnabled ?? true;
    const trialHours = Math.max(1, rateCfg?.freeTrialHours ?? 24);
    const activationMode = rateCfg?.trialActivationMode ?? 'auto_on_register';
    const maxPerIp = rateCfg?.maxTrialsPerIp ?? 3;
    const sameIpTrialCount = store.users.filter(
      (u) => !u.isPrimaryAdmin && u.signupIp === signupIp && u.trialStatus !== 'blocked_duplicate_ip'
    ).length;
    const ipLimitExceeded = trialEnabled && maxPerIp > 0 && sameIpTrialCount >= maxPerIp;

    let initialTrialStatus: TrialActivationStatus = 'active';
    let trialActivatedAt: string | null = null;
    let trialEndsAt: string | null = null;

    if (!trialEnabled) {
      initialTrialStatus = 'expired';
      trialEndsAt = new Date(nowMs - 1000).toISOString();
    } else if (ipLimitExceeded) {
      initialTrialStatus = 'blocked_duplicate_ip';
      trialEndsAt = new Date(nowMs - 1000).toISOString();
    } else if (activationMode === 'after_verification') {
      initialTrialStatus = 'pending_verification';
    } else if (activationMode === 'on_first_stream') {
      initialTrialStatus = 'ready_to_claim';
    } else if (activationMode === 'manual_admin_approval') {
      initialTrialStatus = 'pending_approval';
    } else {
      initialTrialStatus = 'active';
      trialActivatedAt = now;
      trialEndsAt = new Date(nowMs + trialHours * 3600 * 1000).toISOString();
    }

    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      email,
      phone,
      username,
      fullName: fullName || username,
      role: UserRole.NormalUser,
      emailVerified: false,
      phoneVerified: false,
      twoFactorEnabled: false,
      preferredLanguage: 'fa',
      currencyDisplay: 'toman',
      referralCode: `KASIT-${username.slice(0, 6).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      referredByCode: matchedReferrer ? matchedReferrer.referralCode : null,
      referralBonusEarnedRial: 0,
      hourlyCreditsSeconds: 0,
      trialStatus: initialTrialStatus,
      trialActivatedAt,
      trialStartedAt: now,
      trialEndsAt,
      signupIp,
      firstStreamStartedAt: null,
      consentAcceptedAt: now,
      planId: 'plan-free',
      passwordHash: hashPassword(password),
      createdAt: now,
    };

    const rawToken = generateToken();
    const sessionId = crypto.randomUUID();
    store.users.push(newUser);
    store.walletBalances[newUser.id] = 0;
    store.sessions.push({
      id: sessionId,
      userId: newUser.id,
      tokenHash: hashSessionToken(rawToken),
      deviceName: sanitizeText(req.headers['user-agent'] || 'Web Browser', 120),
      ipAddress: signupIp,
      userAgent: sanitizeText(req.headers['user-agent'] || '', 240),
      createdAt: now,
      lastActiveAt: now,
    });

    if (initialTrialStatus === 'active' && trialEndsAt) {
      recordTrialEvent(store, newUser, 'auto_activated', trialHours, 'System Auto', 'فعال‌سازی خودکار هنگام ثبت‌نام', signupIp);
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: newUser.id,
        title: `خوش آمدید — ${trialHours} ساعت استفاده رایگان فعال شد`,
        body: `دوره رایگان ${trialHours} ساعته (۱ روز کامل) از هم‌اکنون تا ${new Date(trialEndsAt).toLocaleString('fa-IR')} برای شما فعال است.`,
        eventType: 'account_created',
        read: false,
        createdAt: now,
      });
    } else if (initialTrialStatus === 'pending_verification') {
      recordTrialEvent(store, newUser, 'pending_verification', 0, 'System Policy', 'در انتظار تأیید ایمیل یا موبایل', signupIp);
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: newUser.id,
        title: 'حساب ساخته شد — ایمیل/موبایل خود را تأیید کنید',
        body: `پس از تأیید ایمیل یا موبایل، اعتبار ${trialHours} ساعته رایگان (۱ روز کامل) فوراً فعال خواهد شد.`,
        eventType: 'account_created',
        read: false,
        createdAt: now,
      });
    } else if (initialTrialStatus === 'ready_to_claim') {
      recordTrialEvent(store, newUser, 'ready_to_claim', 0, 'System Policy', 'آماده فعال‌سازی با دکمه یا اولین پخش', signupIp);
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: newUser.id,
        title: `اعتبار ${trialHours} ساعته رایگان آماده فعال‌سازی است`,
        body: `زمان‌سنج اعتبار ۱ روزه شما هنگام زدن دکمه فعال‌سازی در داشبورد یا شروع اولین پخش زنده آغاز می‌شود.`,
        eventType: 'account_created',
        read: false,
        createdAt: now,
      });
    } else if (initialTrialStatus === 'pending_approval') {
      recordTrialEvent(store, newUser, 'pending_approval', 0, 'System Policy', 'ارسال‌شده به صف تأیید مدیریت', signupIp);
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: newUser.id,
        title: 'درخواست اعتبار ۱ روزه در صف بررسی مدیریت ثبت شد',
        body: `پس از تأیید مدیر سیستم، اعتبار ${trialHours} ساعته رایگان حساب شما فعال می‌گردد.`,
        eventType: 'account_created',
        read: false,
        createdAt: now,
      });
    } else if (initialTrialStatus === 'blocked_duplicate_ip') {
      recordTrialEvent(
        store,
        newUser,
        'blocked_duplicate_ip',
        0,
        'Anti-Abuse Guard',
        `محدودیت سقف ${maxPerIp} اعتبار از IP تکراری (${signupIp})`,
        signupIp
      );
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: newUser.id,
        title: 'نیاز به بررسی اعتبار رایگان',
        body: 'به دلیل ثبت حساب‌های متعدد از این نشانی، فعال‌سازی خودکار اعتبار ۱ روزه متوقف شد و نیازمند بررسی پشتیبانی است.',
        eventType: 'trial_blocked',
        read: false,
        createdAt: now,
      });
    }

    saveStore(store);

    res.status(201).json({ token: rawToken, user: toPublicUser(newUser) });
  });

  api.post('/auth/login', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const otpCode = sanitizeText(req.body?.otpCode, 10);
    const ip = req.ip || '0.0.0.0';
    const rateKey = `${ip}:${identifier}`;

    const store = loadStore();
    const secPolicy = store.systemSettings.securityPolicy;
    const maxAttempts = secPolicy?.maxLoginAttempts ?? 5;
    const lockoutMs = (secPolicy?.lockoutMinutes ?? 15) * 60 * 1000;

    const attempt = loginAttempts.get(rateKey);
    if (attempt && attempt.lockedUntil > Date.now()) {
      res.status(429).json({
        error: 'Too many failed attempts. Account/IP temporarily locked for security.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const user = store.users.find(
      (u) =>
        (u.email && u.email === identifier) ||
        (u.phone && u.phone === identifier) ||
        u.username === identifier
    );

    if (!user || !verifyPassword(password, user.passwordHash)) {
      const nextCount = (attempt?.count || 0) + 1;
      const lockedUntil = nextCount >= maxAttempts ? Date.now() + lockoutMs : 0;
      loginAttempts.set(rateKey, {
        count: nextCount,
        lockedUntil,
        lastAttemptAt: new Date().toISOString(),
      });
      if (user) {
        store.loginHistory.unshift({
          id: crypto.randomUUID(),
          userId: user.id,
          ipAddress: ip,
          userAgent: sanitizeText(req.headers['user-agent'] || '', 200),
          status: 'failed',
          createdAt: new Date().toISOString(),
        });
        if (lockedUntil > 0) {
          recordAudit(user.id, user.fullName, 'LOGIN_LOCKOUT_TRIGGERED', 'auth', rateKey, ip);
        } else {
          saveStore(store);
        }
      }
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    if (user.isSuspended) {
      res.status(403).json({
        error: 'This account has been suspended. Contact support.',
        code: 'ACCOUNT_SUSPENDED',
      });
      return;
    }

    const isStaff = [UserRole.SuperAdmin, UserRole.Admin, UserRole.Support, UserRole.Moderator].includes(user.role);
    const requireOtp = user.twoFactorEnabled || (secPolicy?.enforceTwoFactorForStaff && isStaff && !user.isPrimaryAdmin);

    if (requireOtp && !otpCode) {
      const code = String(crypto.randomInt(100000, 999999));
      otpChallenges.set(user.id, {
        code,
        target: user.email || user.phone,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      res.status(202).json({
        requiresTwoFactor: true,
        message: 'Two-factor verification code generated',
        previewChannel: user.email ? 'email' : 'sms',
        deliveryConfigured: store.systemSettings.smtpConfigured || store.systemSettings.smsConfigured,
      });
      return;
    }

    if (requireOtp && otpCode) {
      const challenge = otpChallenges.get(user.id);
      if (!challenge || challenge.expiresAt < Date.now() || challenge.code !== otpCode) {
        res.status(401).json({ error: 'Invalid or expired verification code' });
        return;
      }
      otpChallenges.delete(user.id);
    }

    loginAttempts.delete(rateKey);
    const now = new Date().toISOString();
    const rawToken = generateToken();
    const sessionId = crypto.randomUUID();

    // Enforce maxConcurrentSessions security policy
    const maxSessions = secPolicy?.maxConcurrentSessions ?? 5;
    const existingSessions = store.sessions.filter((s) => s.userId === user.id);
    if (existingSessions.length >= maxSessions) {
      existingSessions.sort((a, b) => new Date(a.lastActiveAt).getTime() - new Date(b.lastActiveAt).getTime());
      const removeIds = new Set(existingSessions.slice(0, existingSessions.length - maxSessions + 1).map((s) => s.id));
      store.sessions = store.sessions.filter((s) => !removeIds.has(s.id));
    }

    store.sessions.push({
      id: sessionId,
      userId: user.id,
      tokenHash: hashSessionToken(rawToken),
      deviceName: sanitizeText(req.headers['user-agent'] || 'Web Browser', 120),
      ipAddress: ip,
      userAgent: sanitizeText(req.headers['user-agent'] || '', 240),
      createdAt: now,
      lastActiveAt: now,
    });
    store.loginHistory.unshift({
      id: crypto.randomUUID(),
      userId: user.id,
      ipAddress: ip,
      userAgent: sanitizeText(req.headers['user-agent'] || '', 200),
      status: 'success',
      createdAt: now,
    });
    saveStore(store);

    res.json({ token: rawToken, user: toPublicUser(user) });
  });

  api.post('/auth/send-otp', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const channel = req.body?.channel === 'phone' ? 'phone' : 'email';
    const target = channel === 'phone' ? user.phone : user.email;
    if (!target) {
      res.status(400).json({ error: `No ${channel} configured on this profile` });
      return;
    }
    const code = String(crypto.randomInt(100000, 999999));
    otpChallenges.set(`${user.id}:${channel}`, {
      code,
      target,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    const store = loadStore();
    const deliveryConfigured =
      channel === 'email' ? store.systemSettings.smtpConfigured : store.systemSettings.smsConfigured;
    res.json({
      ok: true,
      channel,
      deliveryConfigured,
      expiresInSeconds: 600,
      // Expose preview code ONLY when external SMTP/SMS provider is unconfigured in local dev
      devPreviewCode: !deliveryConfigured && !isProduction ? code : undefined,
    });
  });

  api.post('/auth/verify-otp', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const channel = req.body?.channel === 'phone' ? 'phone' : 'email';
    const code = sanitizeText(req.body?.code, 10);
    const challenge = otpChallenges.get(`${user.id}:${channel}`);
    if (!challenge || challenge.expiresAt < Date.now() || challenge.code !== code) {
      res.status(400).json({ error: 'Invalid or expired verification code' });
      return;
    }
    otpChallenges.delete(`${user.id}:${channel}`);
    const store = loadStore();
    const dbUser = store.users.find((u) => u.id === user.id)!;
    if (channel === 'email') dbUser.emailVerified = true;
    if (channel === 'phone') dbUser.phoneVerified = true;
    if (dbUser.trialStatus === 'pending_verification') {
      const trialHours = Math.max(1, store.systemSettings.rateConfig?.freeTrialHours ?? 24);
      activateUserTrialWindow(
        dbUser,
        store,
        'verified_and_activated',
        dbUser.fullName || dbUser.username,
        trialHours,
        `تأیید ${channel === 'email' ? 'ایمیل' : 'موبایل'} و فعال‌سازی خودکار`
      );
    }
    saveStore(store);
    res.json({ ok: true, user: toPublicUser(dbUser) });
  });

  api.post('/auth/forgot-password', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const store = loadStore();
    const user = store.users.find((u) => u.email === identifier || u.phone === identifier);
    if (user) {
      const code = String(crypto.randomInt(100000, 999999));
      otpChallenges.set(`reset:${user.id}`, {
        code,
        target: identifier,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });
    }
    // Always respond identically to avoid account enumeration
    res.json({
      ok: true,
      message: 'If an account matches, recovery instructions have been prepared.',
    });
  });

  api.post('/auth/reset-password', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const code = sanitizeText(req.body?.code, 10);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }
    const store = loadStore();
    const user = store.users.find((u) => u.email === identifier || u.phone === identifier);
    if (!user) {
      res.status(400).json({ error: 'Invalid recovery request' });
      return;
    }
    const challenge = otpChallenges.get(`reset:${user.id}`);
    if (!challenge || challenge.expiresAt < Date.now() || challenge.code !== code) {
      res.status(400).json({ error: 'Invalid or expired reset code' });
      return;
    }
    otpChallenges.delete(`reset:${user.id}`);
    user.passwordHash = hashPassword(newPassword);
    store.sessions = store.sessions.filter((s) => s.userId !== user.id);
    saveStore(store);
    res.json({ ok: true });
  });

  api.post('/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.sessions = store.sessions.filter((s) => s.id !== req.sessionId);
    saveStore(store);
    res.json({ ok: true });
  });

  api.post('/auth/logout-all', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.sessions = store.sessions.filter((s) => s.userId !== req.user!.id);
    saveStore(store);
    res.json({ ok: true });
  });

  api.get('/auth/sessions', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const sessions = store.sessions
      .filter((s) => s.userId === req.user!.id)
      .map(({ tokenHash: _th, userId: _uid, ...rest }) => ({
        ...rest,
        isCurrent: rest.id === req.sessionId,
      }));
    const history = store.loginHistory.filter((h) => h.userId === req.user!.id).slice(0, 30);
    res.json({ sessions, history });
  });

  api.delete('/auth/sessions/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.sessions = store.sessions.filter(
      (s) => !(s.id === req.params.id && s.userId === req.user!.id)
    );
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= PROFILE & PRIVACY =================
  api.get('/profile', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: toPublicUser(req.user!) });
  });

  api.patch('/profile', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const user = store.users.find((u) => u.id === req.user!.id)!;
    if (typeof req.body?.fullName === 'string') {
      user.fullName = sanitizeText(req.body.fullName, 120) || user.fullName;
    }
    if (typeof req.body?.phone === 'string') {
      user.phone = sanitizeText(req.body.phone, 24);
    }
    if (req.body?.preferredLanguage && ['fa', 'en', 'ar'].includes(req.body.preferredLanguage)) {
      user.preferredLanguage = req.body.preferredLanguage;
    }
    if (req.body?.currencyDisplay && ['toman', 'rial', 'usd'].includes(req.body.currencyDisplay)) {
      user.currencyDisplay = req.body.currencyDisplay;
    }
    if (typeof req.body?.twoFactorEnabled === 'boolean') {
      user.twoFactorEnabled = req.body.twoFactorEnabled;
    }
    if (req.body?.broadcastDefaults && typeof req.body.broadcastDefaults === 'object') {
      const bd = req.body.broadcastDefaults;
      user.broadcastDefaults = {
        resolution: ['480p', '720p', '1080p', '1440p', '2160p'].includes(bd.resolution)
          ? bd.resolution
          : '1080p',
        fps: [24, 25, 30, 50, 60].includes(Number(bd.fps)) ? (Number(bd.fps) as 24 | 25 | 30 | 50 | 60) : 30,
        videoBitrateKbps: Math.max(400, Math.min(25000, Number(bd.videoBitrateKbps) || 4500)),
        aspectRatio: ['16:9', '9:16', '1:1'].includes(bd.aspectRatio) ? bd.aspectRatio : '16:9',
        recordByDefault: Boolean(bd.recordByDefault),
        retentionDays: Math.max(1, Math.min(365, Number(bd.retentionDays) || 30)),
      };
    }
    if (req.body?.notificationPrefs && typeof req.body.notificationPrefs === 'object') {
      const np = req.body.notificationPrefs;
      user.notificationPrefs = {
        emailAlerts: Boolean(np.emailAlerts),
        smsAlerts: Boolean(np.smsAlerts),
        streamDropAlert: Boolean(np.streamDropAlert),
        billingAlert: Boolean(np.billingAlert),
      };
    }
    saveStore(store);
    res.json({ user: toPublicUser(user) });
  });

  api.post('/trial/activate', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const dbUser = store.users.find((u) => u.id === req.user!.id);
    if (!dbUser) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    const trialHours = Math.max(1, store.systemSettings.rateConfig?.freeTrialHours ?? 24);
    const currentStatus = computeTrialStatus(dbUser, trialHours);

    if (currentStatus === 'active' || currentStatus === 'exempt' || currentStatus === 'converted') {
      res.json({ user: toPublicUser(dbUser), alreadyActive: true });
      return;
    }
    if (currentStatus === 'pending_verification' && !dbUser.emailVerified && !dbUser.phoneVerified) {
      res.status(400).json({
        error: 'لطفاً ابتدا ایمیل یا شماره موبایل خود را تأیید کنید تا اعتبار ۱ روزه فعال شود.',
        code: 'VERIFICATION_REQUIRED',
      });
      return;
    }
    if (currentStatus === 'pending_approval') {
      res.status(202).json({
        pendingApproval: true,
        message: 'درخواست فعال‌سازی اعتبار ۱ روزه شما در صف تأیید مدیریت قرار دارد.',
        user: toPublicUser(dbUser),
      });
      return;
    }
    if (currentStatus === 'revoked' || currentStatus === 'blocked_duplicate_ip' || currentStatus === 'expired') {
      res.status(403).json({
        error: 'امکان فعال‌سازی مجدد خودکار اعتبار رایگان وجود ندارد؛ لطفاً با پشتیبانی یا ارتقای پلن اقدام کنید.',
        code: 'TRIAL_NOT_ELIGIBLE',
      });
      return;
    }

    activateUserTrialWindow(
      dbUser,
      store,
      'self_activated',
      dbUser.fullName || dbUser.username,
      trialHours,
      'فعال‌سازی دستی توسط کاربر از داشبورد'
    );
    saveStore(store);
    res.json({ user: toPublicUser(dbUser), activated: true });
  });

  api.post('/profile/change-password', requireAuth, (req: AuthedRequest, res) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!verifyPassword(currentPassword, req.user!.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }
    const store = loadStore();
    const secPolicy = store.systemSettings.securityPolicy;
    const pwCheck = validatePasswordStrength(newPassword, secPolicy?.minPasswordLength ?? 8, secPolicy?.requireStrongPassword ?? true);
    if (!pwCheck.valid) {
      res.status(400).json({ error: pwCheck.reason || 'New password does not meet security policy' });
      return;
    }
    const user = store.users.find((u) => u.id === req.user!.id)!;
    user.passwordHash = hashPassword(newPassword);
    saveStore(store);
    res.json({ ok: true });
  });

  api.get('/profile/export', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const uid = req.user!.id;
    const data = {
      exportedAt: new Date().toISOString(),
      user: toPublicUser(req.user!),
      platformAccounts: store.platformAccounts
        .filter((a) => a.userId === uid)
        .map(({ encryptedStreamKey: _enc, ...safe }) => safe),
      streams: store.streams.filter((s) => s.userId === uid),
      recordings: store.recordings.filter((r) => r.userId === uid),
      schedules: store.schedules.filter((s) => s.userId === uid),
      walletTransactions: store.walletTransactions.filter((w) => w.userId === uid),
    };
    res.json(data);
  });

  api.delete('/profile', requireAuth, (req: AuthedRequest, res) => {
    if (req.user!.isPrimaryAdmin) {
      res.status(403).json({ error: 'Primary Super Admin account cannot be self-deleted', code: 'PROTECTED_PRIMARY_ADMIN' });
      return;
    }
    const store = loadStore();
    const uid = req.user!.id;
    store.users = store.users.filter((u) => u.id !== uid);
    store.sessions = store.sessions.filter((s) => s.userId !== uid);
    store.platformAccounts = store.platformAccounts.filter((a) => a.userId !== uid);
    store.streams = store.streams.filter((s) => s.userId !== uid);
    store.scenes = store.scenes.filter((s) => s.userId !== uid);
    store.recordings = store.recordings.filter((r) => r.userId !== uid);
    store.schedules = store.schedules.filter((s) => s.userId !== uid);
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= PLATFORMS CATALOG =================
  api.get('/platforms', (_req, res) => {
    const store = loadStore();
    res.json({ platforms: store.platforms });
  });

  api.get('/platforms/:slug', (req, res) => {
    const store = loadStore();
    const platform = store.platforms.find((p) => p.slug === req.params.slug);
    if (!platform) {
      res.status(404).json({ error: 'Platform not found' });
      return;
    }
    res.json({ platform });
  });

  // ================= PLATFORM ACCOUNTS (ENCRYPTED KEYS + SSRF) =================
  api.get('/platform-accounts', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const accounts = store.platformAccounts
      .filter((a) => a.userId === req.user!.id)
      .map(({ encryptedStreamKey: _enc, ...safe }) => safe);
    res.json({ accounts });
  });

  api.post('/platform-accounts', requireAuth, async (req: AuthedRequest, res) => {
    const platformSlug = sanitizeText(req.body?.platformSlug, 80);
    const accountLabel = sanitizeText(req.body?.accountLabel, 100);
    const protocol = (['RTMP', 'RTMPS', 'SRT'].includes(req.body?.protocol)
      ? req.body.protocol
      : 'RTMP') as 'RTMP' | 'RTMPS' | 'SRT';
    const rawServerUrl = sanitizeText(req.body?.serverUrl, 500);
    const streamKey = typeof req.body?.streamKey === 'string' ? req.body.streamKey.trim() : '';

    const store = loadStore();
    const access = hasActiveBroadcastAccess(req.user!, store);
    if (!access.allowed) {
      res.status(402).json({ error: access.reason, code: 'TRIAL_EXPIRED' });
      return;
    }
    const platform = store.platforms.find((p) => p.slug === platformSlug);
    if (!platform) {
      res.status(400).json({ error: 'Unknown platform slug' });
      return;
    }

    const effectiveUrl = rawServerUrl || platform.defaultServerUrl || '';
    if (!effectiveUrl) {
      res.status(400).json({ error: 'Server URL is required for this platform' });
      return;
    }

    // Strict SSRF check
    const ssrfCheck = await validateStreamEndpointUrl(effectiveUrl, ['rtmp:', 'rtmps:', 'srt:']);
    if (!ssrfCheck.valid) {
      res.status(400).json({ error: ssrfCheck.reason || 'Blocked server URL', code: 'SSRF_BLOCKED' });
      return;
    }

    if (!streamKey || streamKey.length < 4) {
      res.status(400).json({ error: 'Valid stream key is required' });
      return;
    }

    const now = new Date().toISOString();
    const accountId = crypto.randomUUID();
    const record = {
      id: accountId,
      userId: req.user!.id,
      platformSlug,
      accountLabel: accountLabel || `${platform.nameEn} Channel`,
      protocol,
      serverUrl: ssrfCheck.normalizedUrl || effectiveUrl,
      maskedStreamKey: maskStreamKey(streamKey),
      encryptedStreamKey: encryptSecret(streamKey),
      hasKey: true,
      isEnabled: true,
      oauthConnected: false,
      connectionStatus: 'ready' as const,
      lastError: null,
      retryCount: 0,
      lastConnectedAt: null,
      createdAt: now,
    };

    store.platformAccounts.push(record);
    saveStore(store);

    const { encryptedStreamKey: _enc, ...safe } = record;
    res.status(201).json({ account: safe });
  });

  api.patch('/platform-accounts/:id', requireAuth, async (req: AuthedRequest, res) => {
    const store = loadStore();
    const idx = store.platformAccounts.findIndex(
      (a) => a.id === req.params.id && a.userId === req.user!.id
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Destination account not found' });
      return;
    }
    const acc = store.platformAccounts[idx];
    if (typeof req.body?.accountLabel === 'string') {
      acc.accountLabel = sanitizeText(req.body.accountLabel, 100) || acc.accountLabel;
    }
    if (typeof req.body?.isEnabled === 'boolean') {
      acc.isEnabled = req.body.isEnabled;
    }
    if (req.body?.protocol && ['RTMP', 'RTMPS', 'SRT'].includes(req.body.protocol)) {
      acc.protocol = req.body.protocol;
    }
    if (typeof req.body?.serverUrl === 'string' && req.body.serverUrl.trim()) {
      const ssrfCheck = await validateStreamEndpointUrl(req.body.serverUrl, ['rtmp:', 'rtmps:', 'srt:']);
      if (!ssrfCheck.valid) {
        res.status(400).json({ error: ssrfCheck.reason || 'Blocked URL', code: 'SSRF_BLOCKED' });
        return;
      }
      acc.serverUrl = ssrfCheck.normalizedUrl || req.body.serverUrl.trim();
    }
    if (typeof req.body?.streamKey === 'string' && req.body.streamKey.trim().length >= 4) {
      const cleanKey = req.body.streamKey.trim();
      acc.encryptedStreamKey = encryptSecret(cleanKey);
      acc.maskedStreamKey = maskStreamKey(cleanKey);
      acc.hasKey = true;
    }
    saveStore(store);
    const { encryptedStreamKey: _enc, ...safe } = acc;
    res.json({ account: safe });
  });

  api.post('/platform-accounts/:id/reveal-key', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const acc = store.platformAccounts.find(
      (a) => a.id === req.params.id && a.userId === req.user!.id
    );
    if (!acc) {
      res.status(404).json({ error: 'Destination account not found' });
      return;
    }
    const streamKey = decryptSecret(acc.encryptedStreamKey);
    res.json({ streamKey });
  });

  api.post('/platform-accounts/:id/rotate-key', requireAuth, (req: AuthedRequest, res) => {
    const newStreamKey = typeof req.body?.streamKey === 'string' ? req.body.streamKey.trim() : '';
    if (newStreamKey.length < 4) {
      res.status(400).json({ error: 'New stream key (min 4 chars) is required' });
      return;
    }
    const store = loadStore();
    const acc = store.platformAccounts.find(
      (a) => a.id === req.params.id && a.userId === req.user!.id
    );
    if (!acc) {
      res.status(404).json({ error: 'Destination account not found' });
      return;
    }
    acc.encryptedStreamKey = encryptSecret(newStreamKey);
    acc.maskedStreamKey = maskStreamKey(newStreamKey);
    acc.hasKey = true;
    acc.lastRotatedAt = new Date().toISOString();
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'DESTINATION_KEY_ROTATED', 'platformAccount', acc.id, req.ip || '0.0.0.0');
    const { encryptedStreamKey: _enc, ...safe } = acc;
    res.json({ account: safe });
  });

  api.delete('/platform-accounts/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.platformAccounts = store.platformAccounts.filter(
      (a) => !(a.id === req.params.id && a.userId === req.user!.id)
    );
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= SCOPED DEVELOPER API KEYS =================
  api.get('/security/api-keys', requireAuth, (req: AuthedRequest, res) => {
    if (req.apiKeyScopes) {
      res.status(403).json({ error: 'Manage API keys from an interactive browser session' });
      return;
    }
    const store = loadStore();
    const keys = store.apiKeys
      .filter((k) => k.userId === req.user!.id)
      .map(({ keyHash: _kh, userId: _uid, ...safe }) => safe);
    res.json({ apiKeys: keys });
  });

  api.post('/security/api-keys', requireAuth, (req: AuthedRequest, res) => {
    if (req.apiKeyScopes) {
      res.status(403).json({ error: 'Manage API keys from an interactive browser session' });
      return;
    }
    const label = sanitizeText(req.body?.label, 80);
    if (!label) {
      res.status(400).json({ error: 'API key label is required' });
      return;
    }
    const validScopes: ApiKeyScope[] = ['streams:read', 'streams:write', 'analytics:read', 'chat:write'];
    const requestedScopes: ApiKeyScope[] = Array.isArray(req.body?.scopes)
      ? req.body.scopes.filter((s: unknown): s is ApiKeyScope => validScopes.includes(s as ApiKeyScope))
      : ['streams:read'];
    if (requestedScopes.length === 0) {
      res.status(400).json({ error: 'Select at least one permission scope' });
      return;
    }
    const allowedIps = Array.isArray(req.body?.allowedIps)
      ? req.body.allowedIps.map((ip: unknown) => normalizeClientIp(sanitizeText(ip, 45))).filter(Boolean)
      : typeof req.body?.allowedIps === 'string'
      ? req.body.allowedIps.split(/[\s,]+/).map((ip: string) => normalizeClientIp(sanitizeText(ip, 45))).filter(Boolean)
      : [];
    const expiresDays = Number(req.body?.expiresDays || 0);
    const expiresAt = expiresDays > 0 ? new Date(Date.now() + expiresDays * 86400000).toISOString() : null;

    const rawPlainKey = `ks_api_${generateToken(18)}`;
    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      keyHash: hashSessionToken(rawPlainKey),
      label,
      prefix: rawPlainKey.slice(0, 14),
      scopes: requestedScopes,
      allowedIps,
      expiresAt,
      lastUsedAt: null,
      revoked: false,
      createdAt: now,
    };
    const store = loadStore();
    store.apiKeys.unshift(record);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'API_KEY_CREATED', 'apiKey', record.id, req.ip || '0.0.0.0');
    const { keyHash: _kh, userId: _uid, ...safe } = record;
    res.status(201).json({ apiKey: safe, plainKeyOnce: rawPlainKey });
  });

  api.delete('/security/api-keys/:id', requireAuth, (req: AuthedRequest, res) => {
    if (req.apiKeyScopes) {
      res.status(403).json({ error: 'Manage API keys from an interactive browser session' });
      return;
    }
    const store = loadStore();
    const key = store.apiKeys.find((k) => k.id === req.params.id && k.userId === req.user!.id);
    if (!key) {
      res.status(404).json({ error: 'API key not found' });
      return;
    }
    key.revoked = true;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'API_KEY_REVOKED', 'apiKey', key.id, req.ip || '0.0.0.0');
    res.json({ ok: true });
  });

  // ================= STREAMS & MULTISTREAM RELAY ENGINE =================
  api.get('/streams', requireAuth, requireScope('streams:read'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const streams = store.streams.filter((s) => s.userId === req.user!.id);
    res.json({ streams });
  });

  api.post('/streams', requireAuth, requireScope('streams:write'), (req: AuthedRequest, res) => {
    const title = sanitizeText(req.body?.title, 160);
    const description = sanitizeText(req.body?.description, 1000);
    const ingestType = ['obs_rtmp', 'web_studio', 'mobile_webrtc', 'prerecorded'].includes(
      req.body?.ingestType
    )
      ? req.body.ingestType
      : 'obs_rtmp';

    if (!title) {
      res.status(400).json({ error: 'Stream title is required' });
      return;
    }

    const store = loadStore();
    const access = hasActiveBroadcastAccess(req.user!, store, { allowAutoActivateReadyTrial: true });
    if (!access.allowed) {
      res.status(402).json({ error: access.reason, code: access.code || 'TRIAL_EXPIRED' });
      return;
    }
    const destinationIds: string[] = Array.isArray(req.body?.destinationIds)
      ? req.body.destinationIds
      : [];
    const freeHours = store.systemSettings.rateConfig?.freeTrialHours ?? 24;
    const trialStatus = computeTrialStatus(req.user!, freeHours);
    const maxTrialDests = store.systemSettings.rateConfig?.trialMaxDestinations ?? 2;
    if (
      req.user!.planId === 'plan-free' &&
      (trialStatus === 'active' || trialStatus === 'ready_to_claim') &&
      destinationIds.length > maxTrialDests
    ) {
      res.status(400).json({
        error: `در دوره تست رایگان حداکثر ${maxTrialDests} مقصد هم‌زمان مجاز است.`,
        code: 'TRIAL_DEST_LIMIT',
      });
      return;
    }

    const userAccounts = store.platformAccounts.filter((a) => a.userId === req.user!.id);
    const bindings: StreamDestinationBinding[] = destinationIds
      .map((aid) => userAccounts.find((a) => a.id === aid))
      .filter((a): a is NonNullable<typeof a> => Boolean(a))
      .map((a) => ({
        id: crypto.randomUUID(),
        platformAccountId: a.id,
        platformSlug: a.platformSlug,
        accountLabel: a.accountLabel,
        enabled: a.isEnabled,
        status: 'idle',
        actualBitrateKbps: null,
        droppedFrames: null,
        uptimeSeconds: 0,
        retryAttempts: 0,
        circuitBreakerOpen: false,
        lastError: null,
      }));

    const rawIngestKey = `ks_${generateToken(12)}`;
    const now = new Date().toISOString();
    const healthyNode = store.mediaNodes.find((n) => n.status === 'healthy') || store.mediaNodes[0];

    const newStream: LiveStreamSession = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      title,
      description,
      ingestType,
      ingestUrl: 'rtmp://ingest.kasitstream.local/live',
      maskedIngestKey: maskStreamKey(rawIngestKey),
      status: 'offline',
      startedAt: null,
      endedAt: null,
      totalDurationSeconds: 0,
      recordEnabled: Boolean(req.body?.recordEnabled),
      recordFormat: req.body?.recordFormat === 'mkv' ? 'mkv' : 'mp4',
      failoverEnabled: Boolean(req.body?.failoverEnabled),
      failoverSlateTitle: sanitizeText(req.body?.failoverSlateTitle, 140) || 'در حال بازیابی موقت ارتباط',
      failoverSlateSubtitle: sanitizeText(req.body?.failoverSlateSubtitle, 200) || 'لطفاً منتظر بمانید، پخش تا لحظاتی دیگر ادامه می‌یابد',
      isFailoverActive: false,
      countdownTargetAt: typeof req.body?.countdownTargetAt === 'string' ? sanitizeText(req.body.countdownTargetAt, 64) : null,
      qualityProfile: {
        resolution: req.body?.qualityProfile?.resolution || '1080p',
        fps: Number(req.body?.qualityProfile?.fps || 30) as 24 | 25 | 30 | 50 | 60,
        videoBitrateKbps: Number(req.body?.qualityProfile?.videoBitrateKbps || 4500),
        audioBitrateKbps: Number(req.body?.qualityProfile?.audioBitrateKbps || 128),
        keyframeIntervalSec: Number(req.body?.qualityProfile?.keyframeIntervalSec || 2),
        sampleRateHz: req.body?.qualityProfile?.sampleRateHz === 44100 ? 44100 : 48000,
        audioChannels: req.body?.qualityProfile?.audioChannels === 1 ? 1 : 2,
        videoCodec: req.body?.qualityProfile?.videoCodec || 'H.264',
        audioCodec: req.body?.qualityProfile?.audioCodec || 'AAC',
        hwAccel: req.body?.qualityProfile?.hwAccel || 'none',
        aspectRatio: req.body?.qualityProfile?.aspectRatio || '16:9',
        cropMode: req.body?.qualityProfile?.cropMode || 'scale',
        adaptiveBitrate: Boolean(req.body?.qualityProfile?.adaptiveBitrate),
      },
      destinations: bindings,
      assignedNodeId: healthyNode ? healthyNode.id : null,
      createdAt: now,
    };

    store.streams.unshift(newStream);
    saveStore(store);

    res.status(201).json({ stream: newStream, ingestKeyOnce: rawIngestKey });
  });

  const canOperateStream = (user: StoredUser, stream: LiveStreamSession, store: ReturnType<typeof loadStore>) => {
    if (stream.userId === user.id) return true;
    if ([UserRole.SuperAdmin, UserRole.Admin].includes(user.role)) return true;
    if ((stream.assignedOperatorIds || []).includes(user.id)) return true;
    return store.teamMembers.some(
      (m) =>
        m.email === user.email &&
        m.status !== 'suspended' &&
        (m.ownerUserId === stream.userId) &&
        ((m.assignedStreamIds || []).includes(stream.id) ||
          [UserRole.OrganizationOwner, UserRole.TeamManager].includes(m.role))
    );
  };

  api.post('/streams/:id/start', requireAuth, requireScope('streams:write'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && canOperateStream(req.user!, s, store));
    if (!stream) {
      res.status(404).json({ error: 'Stream not found or insufficient permission' });
      return;
    }
    const ownerUser = store.users.find((u) => u.id === stream.userId) || req.user!;
    const access = hasActiveBroadcastAccess(ownerUser, store, { allowAutoActivateReadyTrial: true });
    if (!access.allowed) {
      res.status(402).json({ error: access.reason, code: access.code || 'TRIAL_EXPIRED' });
      return;
    }
    const freeHours = store.systemSettings.rateConfig?.freeTrialHours ?? 24;
    const ownerTrialStatus = computeTrialStatus(ownerUser, freeHours);
    if (ownerTrialStatus === 'ready_to_claim') {
      activateUserTrialWindow(
        ownerUser,
        store,
        'first_stream_activated',
        ownerUser.fullName || ownerUser.username,
        freeHours,
        `شروع خودکار اعتبار ۱ روزه با اولین پخش: ${stream.title}`
      );
    }
    const now = new Date().toISOString();
    if (!ownerUser.firstStreamStartedAt) {
      ownerUser.firstStreamStartedAt = now;
    }
    stream.status = 'live';
    stream.startedAt = now;
    stream.endedAt = null;
    for (const dest of stream.destinations) {
      if (dest.enabled) {
        dest.status = 'streaming';
        dest.actualBitrateKbps = stream.qualityProfile.videoBitrateKbps;
        dest.droppedFrames = 0;
        dest.lastError = null;
      }
    }
    const node = store.mediaNodes.find((n) => n.id === stream.assignedNodeId);
    if (node) {
      node.activeStreams = store.streams.filter((s) => s.status === 'live' && s.assignedNodeId === node.id).length;
    }
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: stream.userId,
      title: `پخش زنده شروع شد: ${stream.title}`,
      body: `خروجی برای ${stream.destinations.filter((d) => d.enabled).length} مقصد فعال آماده ارسال است.`,
      eventType: 'stream_started',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    broadcastUser(stream.userId, 'stream:updated', stream);
    res.json({ stream });
  });

  api.post('/streams/:id/stop', requireAuth, requireScope('streams:write'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && canOperateStream(req.user!, s, store));
    if (!stream) {
      res.status(404).json({ error: 'Stream not found or insufficient permission' });
      return;
    }
    const now = new Date().toISOString();
    const elapsed = stream.startedAt
      ? Math.max(1, Math.floor((Date.now() - new Date(stream.startedAt).getTime()) / 1000))
      : 0;
    stream.status = 'offline';
    stream.endedAt = now;
    stream.isFailoverActive = false;
    stream.totalDurationSeconds += elapsed;
    for (const dest of stream.destinations) {
      dest.status = 'stopped';
      dest.uptimeSeconds += elapsed;
      dest.actualBitrateKbps = null;
    }
    if (stream.recordEnabled && elapsed > 0) {
      store.recordings.unshift({
        id: crypto.randomUUID(),
        userId: stream.userId,
        streamId: stream.id,
        title: `${stream.title} (${new Date().toLocaleDateString('fa-IR')})`,
        format: stream.recordFormat,
        resolution: stream.qualityProfile.resolution,
        durationSeconds: elapsed,
        sizeBytes: Math.round(((stream.qualityProfile.videoBitrateKbps + stream.qualityProfile.audioBitrateKbps) * 1000 / 8) * elapsed),
        retentionDays: store.systemSettings.defaultRetentionDays,
        status: 'ready',
        createdAt: now,
      });
    }
    const owner = store.users.find((u) => u.id === stream.userId);
    deductHourlyCreditsOnStop(owner, elapsed, store);
    const report = elapsed > 0 ? createPostStreamReport(stream, elapsed, store) : null;
    const node = store.mediaNodes.find((n) => n.id === stream.assignedNodeId);
    if (node) {
      node.activeStreams = store.streams.filter((s) => s.status === 'live' && s.assignedNodeId === node.id).length;
    }
    saveStore(store);
    broadcastUser(stream.userId, 'stream:updated', stream);
    if (report) {
      broadcastUser(stream.userId, 'report:created', report);
    }
    res.json({ stream, report, hourlyCreditsSeconds: owner?.hourlyCreditsSeconds ?? 0 });
  });

  api.post('/streams/:id/failover', requireAuth, requireScope('streams:write'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && canOperateStream(req.user!, s, store));
    if (!stream) {
      res.status(404).json({ error: 'Stream not found or insufficient permission' });
      return;
    }
    const active = Boolean(req.body?.active);
    stream.isFailoverActive = active;
    if (active) {
      stream.failoverEnabled = true;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      stream.failoverSlateTitle = sanitizeText(req.body.title, 140);
    }
    if (typeof req.body?.subtitle === 'string' && req.body.subtitle.trim()) {
      stream.failoverSlateSubtitle = sanitizeText(req.body.subtitle, 200);
    }
    saveStore(store);
    broadcastUser(stream.userId, 'stream:updated', stream);
    res.json({ stream });
  });

  api.post('/streams/:id/destinations/:destId/toggle', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && canOperateStream(req.user!, s, store));
    if (!stream) {
      res.status(404).json({ error: 'Stream not found or insufficient permission' });
      return;
    }
    const dest = stream.destinations.find((d) => d.id === req.params.destId);
    if (!dest) {
      res.status(404).json({ error: 'Destination binding not found' });
      return;
    }
    dest.enabled = !dest.enabled;
    if (stream.status === 'live') {
      dest.status = dest.enabled ? 'streaming' : 'stopped';
      dest.actualBitrateKbps = dest.enabled ? stream.qualityProfile.videoBitrateKbps : null;
    } else {
      dest.status = 'idle';
    }
    saveStore(store);
    broadcastUser(stream.userId, 'stream:updated', stream);
    res.json({ stream });
  });

  api.post('/streams/:id/destinations', requireAuth, (req: AuthedRequest, res) => {
    const platformAccountId = sanitizeText(req.body?.platformAccountId, 80);
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    const acc = store.platformAccounts.find(
      (a) => a.id === platformAccountId && a.userId === req.user!.id
    );
    if (!stream || !acc) {
      res.status(404).json({ error: 'Stream or destination account not found' });
      return;
    }
    if (!stream.destinations.some((d) => d.platformAccountId === acc.id)) {
      stream.destinations.push({
        id: crypto.randomUUID(),
        platformAccountId: acc.id,
        platformSlug: acc.platformSlug,
        accountLabel: acc.accountLabel,
        enabled: true,
        status: stream.status === 'live' ? 'streaming' : 'idle',
        actualBitrateKbps: stream.status === 'live' ? stream.qualityProfile.videoBitrateKbps : null,
        droppedFrames: stream.status === 'live' ? 0 : null,
        uptimeSeconds: 0,
        retryAttempts: 0,
        circuitBreakerOpen: false,
        lastError: null,
      });
      saveStore(store);
      broadcastUser(req.user!.id, 'stream:updated', stream);
    }
    res.json({ stream });
  });

  api.delete('/streams/:id/destinations/:destId', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    stream.destinations = stream.destinations.filter((d) => d.id !== req.params.destId);
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    res.json({ stream });
  });

  api.patch('/streams/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      stream.title = sanitizeText(req.body.title, 160);
    }
    if (typeof req.body?.description === 'string') {
      stream.description = sanitizeText(req.body.description, 1000);
    }
    if (typeof req.body?.recordEnabled === 'boolean') {
      stream.recordEnabled = req.body.recordEnabled;
    }
    if (typeof req.body?.failoverEnabled === 'boolean') {
      stream.failoverEnabled = req.body.failoverEnabled;
    }
    if (typeof req.body?.failoverSlateTitle === 'string') {
      stream.failoverSlateTitle = sanitizeText(req.body.failoverSlateTitle, 140);
    }
    if (typeof req.body?.failoverSlateSubtitle === 'string') {
      stream.failoverSlateSubtitle = sanitizeText(req.body.failoverSlateSubtitle, 200);
    }
    if (req.body?.countdownTargetAt === null || typeof req.body?.countdownTargetAt === 'string') {
      stream.countdownTargetAt = req.body.countdownTargetAt ? sanitizeText(req.body.countdownTargetAt, 64) : null;
    }
    if (req.body?.qualityProfile && typeof req.body.qualityProfile === 'object') {
      stream.qualityProfile = {
        ...stream.qualityProfile,
        ...req.body.qualityProfile,
      };
    }
    if (Array.isArray(req.body?.assignedOperatorIds)) {
      stream.assignedOperatorIds = req.body.assignedOperatorIds.map((id: unknown) =>
        sanitizeText(id, 80)
      );
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    res.json({ stream });
  });

  api.post('/streams/:id/rotate-ingest-key', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    const rawIngestKey = `ks_${generateToken(12)}`;
    stream.maskedIngestKey = maskStreamKey(rawIngestKey);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'INGEST_KEY_ROTATED', 'stream', stream.id, req.ip || '0.0.0.0');
    res.json({ stream, ingestKeyOnce: rawIngestKey });
  });

  api.delete('/streams/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.streams = store.streams.filter((s) => !(s.id === req.params.id && s.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= OPERATOR DECK ENDPOINTS =================
  api.get('/operator/streams', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const uid = req.user!.id;
    const userEmail = req.user!.email;
    const isAdminOrOwner = [
      UserRole.SuperAdmin,
      UserRole.Admin,
      UserRole.OrganizationOwner,
      UserRole.TeamManager,
    ].includes(req.user!.role);

    const assignedTeamRecords = store.teamMembers.filter(
      (m) => m.email === userEmail && m.status !== 'suspended'
    );
    const assignedStreamIds = new Set(assignedTeamRecords.flatMap((m) => m.assignedStreamIds || []));

    const streams = store.streams.filter(
      (s) =>
        s.userId === uid ||
        assignedStreamIds.has(s.id) ||
        (s.assignedOperatorIds || []).includes(uid) ||
        isAdminOrOwner
    );
    res.json({ streams, nodes: store.mediaNodes });
  });

  // ================= SCENES & STUDIO GUESTS =================
  api.get('/studio/scenes', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ scenes: store.scenes.filter((s) => s.userId === req.user!.id) });
  });

  api.post('/studio/scenes', requireAuth, (req: AuthedRequest, res) => {
    const name = sanitizeText(req.body?.name, 100);
    if (!name) {
      res.status(400).json({ error: 'Scene name is required' });
      return;
    }
    const store = loadStore();
    const scene = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      name,
      layout: (['solo', 'pip', 'split', 'screen_main'].includes(req.body?.layout)
        ? req.body.layout
        : 'solo') as 'solo' | 'pip' | 'split' | 'screen_main',
      aspectRatio: (['16:9', '9:16', '1:1'].includes(req.body?.aspectRatio)
        ? req.body.aspectRatio
        : '16:9') as '16:9' | '9:16' | '1:1',
      lowerThirdTitle: sanitizeText(req.body?.lowerThirdTitle, 120),
      lowerThirdSubtitle: sanitizeText(req.body?.lowerThirdSubtitle, 160),
      tickerText: sanitizeText(req.body?.tickerText, 300),
      showWatermark: Boolean(req.body?.showWatermark),
      virtualBgMode: (['none', 'blur', 'slate_studio'].includes(req.body?.virtualBgMode)
        ? req.body.virtualBgMode
        : 'none') as 'none' | 'blur' | 'slate_studio',
      createdAt: new Date().toISOString(),
    };
    store.scenes.push(scene);
    saveStore(store);
    res.status(201).json({ scene });
  });

  api.delete('/studio/scenes/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.scenes = store.scenes.filter((s) => !(s.id === req.params.id && s.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
  });

  api.get('/studio/guests', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ guests: store.guestInvites.filter((g) => g.userId === req.user!.id) });
  });

  api.post('/studio/guests', requireAuth, (req: AuthedRequest, res) => {
    const guestName = sanitizeText(req.body?.guestName, 100);
    if (!guestName) {
      res.status(400).json({ error: 'Guest name is required' });
      return;
    }
    const store = loadStore();
    const guest = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      roomCode: generateToken(6),
      guestName,
      status: 'waiting' as const,
      micMuted: false,
      camEnabled: true,
      createdAt: new Date().toISOString(),
    };
    store.guestInvites.unshift(guest);
    saveStore(store);
    broadcastUser(req.user!.id, 'studio:guest_updated', guest);
    res.status(201).json({ guest });
  });

  api.patch('/studio/guests/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const guest = store.guestInvites.find((g) => g.id === req.params.id && g.userId === req.user!.id);
    if (!guest) {
      res.status(404).json({ error: 'Guest not found' });
      return;
    }
    if (['waiting', 'admitted', 'muted', 'removed'].includes(req.body?.status)) {
      guest.status = req.body.status;
    }
    if (typeof req.body?.micMuted === 'boolean') guest.micMuted = req.body.micMuted;
    if (typeof req.body?.camEnabled === 'boolean') guest.camEnabled = req.body.camEnabled;
    saveStore(store);
    broadcastUser(req.user!.id, 'studio:guest_updated', guest);
    res.json({ guest });
  });

  // ================= RECORDINGS, FILES & SCHEDULES =================
  api.get('/recordings', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({
      recordings: store.recordings.filter((r) => r.userId === req.user!.id),
      files: store.mediaFiles.filter((f) => f.userId === req.user!.id),
    });
  });

  api.post('/recordings/:id/signed-url', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const rec = store.recordings.find((r) => r.id === req.params.id && r.userId === req.user!.id);
    if (!rec) {
      res.status(404).json({ error: 'Recording not found' });
      return;
    }
    const token = createSignedDownloadToken(rec.id, req.user!.id, 300);
    res.json({
      signedUrl: `/api/v1/recordings/${rec.id}/download?token=${encodeURIComponent(token)}`,
      expiresInSeconds: 300,
    });
  });

  api.get('/recordings/:id/download', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const verified = verifySignedDownloadToken(token, req.params.id);
    if (!verified.valid) {
      res.status(403).json({ error: 'Expired or invalid signed download token' });
      return;
    }
    const store = loadStore();
    const rec = store.recordings.find((r) => r.id === req.params.id && r.userId === verified.userId);
    if (!rec) {
      res.status(404).json({ error: 'Recording not found' });
      return;
    }
    res.setHeader('Content-Disposition', `attachment; filename="${rec.id}-metadata.json"`);
    res.json({
      id: rec.id,
      title: rec.title,
      format: rec.format,
      resolution: rec.resolution,
      durationSeconds: rec.durationSeconds,
      note: 'Server-side S3/MinIO object payload manifest verified via signed URL.',
    });
  });

  api.patch('/recordings/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const rec = store.recordings.find((r) => r.id === req.params.id && r.userId === req.user!.id);
    if (!rec) {
      res.status(404).json({ error: 'Recording not found' });
      return;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      rec.title = sanitizeText(req.body.title, 160);
    }
    if (typeof req.body?.clipNotes === 'string') {
      rec.clipNotes = sanitizeText(req.body.clipNotes, 2000);
    }
    saveStore(store);
    res.json({ recording: rec });
  });

  api.delete('/recordings/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.recordings = store.recordings.filter((r) => !(r.id === req.params.id && r.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
  });

  api.post('/uploads', requireAuth, (req: AuthedRequest, res) => {
    const filename = sanitizeText(req.body?.filename, 180);
    const mimeType = sanitizeText(req.body?.mimeType, 80) || 'video/mp4';
    const sizeBytes = Number(req.body?.sizeBytes || 0);
    if (!filename || sizeBytes <= 0) {
      res.status(400).json({ error: 'Valid filename and sizeBytes required' });
      return;
    }
    const store = loadStore();
    const file = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      filename,
      mimeType,
      sizeBytes,
      durationSeconds: Number(req.body?.durationSeconds || 0),
      uploadStatus: 'completed' as const,
      uploadedBytes: sizeBytes,
      createdAt: new Date().toISOString(),
    };
    store.mediaFiles.unshift(file);
    saveStore(store);
    res.status(201).json({ file });
  });

  api.delete('/uploads/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.mediaFiles = store.mediaFiles.filter((f) => !(f.id === req.params.id && f.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
  });

  api.get('/schedules', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ schedules: store.schedules.filter((s) => s.userId === req.user!.id) });
  });

  api.post('/schedules', requireAuth, (req: AuthedRequest, res) => {
    const title = sanitizeText(req.body?.title, 160);
    const startAt = sanitizeText(req.body?.startAt, 64);
    const endAt = sanitizeText(req.body?.endAt, 64);
    const type = ['live_studio', 'obs_rtmp', 'prerecorded_playlist'].includes(req.body?.type)
      ? req.body.type
      : 'live_studio';
    const prerecordedNoticeAccepted = Boolean(req.body?.prerecordedNoticeAccepted);

    if (!title || !startAt || !endAt) {
      res.status(400).json({ error: 'Title, start time, and end time are required' });
      return;
    }
    if (type === 'prerecorded_playlist' && !prerecordedNoticeAccepted) {
      res.status(400).json({
        error: 'You must confirm compliance with destination rules for pre-recorded playlists',
      });
      return;
    }
    const store = loadStore();
    const schedule = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      title,
      type,
      startAt,
      endAt,
      destinationIds: Array.isArray(req.body?.destinationIds) ? req.body.destinationIds : [],
      mediaFileIds: Array.isArray(req.body?.mediaFileIds) ? req.body.mediaFileIds : [],
      loopPlaylist: Boolean(req.body?.loopPlaylist),
      prerecordedNoticeAccepted,
      status: 'scheduled' as const,
      createdAt: new Date().toISOString(),
    };
    store.schedules.unshift(schedule);
    saveStore(store);
    res.status(201).json({ schedule });
  });

  api.patch('/schedules/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const sched = store.schedules.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!sched) {
      res.status(404).json({ error: 'Schedule not found' });
      return;
    }
    if (['scheduled', 'running', 'completed', 'cancelled'].includes(req.body?.status)) {
      sched.status = req.body.status;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      sched.title = sanitizeText(req.body.title, 160);
    }
    saveStore(store);
    res.json({ schedule: sched });
  });

  api.delete('/schedules/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.schedules = store.schedules.filter((s) => !(s.id === req.params.id && s.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= 24/7 LOOP PLAYLIST CHANNELS =================
  api.get('/playlists', requireAuth, requireScope('streams:read'), (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ playlists: store.playlists.filter((p) => p.userId === req.user!.id) });
  });

  api.post('/playlists', requireAuth, requireScope('streams:write'), (req: AuthedRequest, res) => {
    const title = sanitizeText(req.body?.title, 140);
    const mediaFileIds: string[] = Array.isArray(req.body?.mediaFileIds)
      ? req.body.mediaFileIds.map((id: unknown) => sanitizeText(id, 80)).filter(Boolean)
      : [];
    const destinationIds: string[] = Array.isArray(req.body?.destinationIds)
      ? req.body.destinationIds.map((id: unknown) => sanitizeText(id, 80)).filter(Boolean)
      : [];
    if (!title || mediaFileIds.length === 0) {
      res.status(400).json({ error: 'Channel title and at least one uploaded video file are required' });
      return;
    }
    const store = loadStore();
    const access = hasActiveBroadcastAccess(req.user!, store);
    if (!access.allowed) {
      res.status(402).json({ error: access.reason, code: 'TRIAL_EXPIRED' });
      return;
    }
    const playlist: PlaylistLoopChannel = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      title,
      mediaFileIds,
      destinationIds,
      loopForever: req.body?.loopForever !== false,
      status: 'idle',
      currentIndex: 0,
      startedAt: null,
      totalPlayedSeconds: 0,
      createdAt: new Date().toISOString(),
    };
    store.playlists.unshift(playlist);
    saveStore(store);
    broadcastUser(req.user!.id, 'playlist:updated', playlist);
    res.status(201).json({ playlist });
  });

  api.post('/playlists/:id/control', requireAuth, requireScope('streams:write'), (req: AuthedRequest, res) => {
    const action = sanitizeText(req.body?.action, 20);
    if (!['start', 'pause', 'next', 'stop'].includes(action)) {
      res.status(400).json({ error: 'Action must be start, pause, next, or stop' });
      return;
    }
    const store = loadStore();
    const playlist = store.playlists.find((p) => p.id === req.params.id && p.userId === req.user!.id);
    if (!playlist) {
      res.status(404).json({ error: 'Playlist channel not found' });
      return;
    }
    const nowMs = Date.now();
    if (action === 'start') {
      const access = hasActiveBroadcastAccess(req.user!, store);
      if (!access.allowed) {
        res.status(402).json({ error: access.reason, code: 'TRIAL_EXPIRED' });
        return;
      }
      playlist.status = 'broadcasting';
      playlist.startedAt = new Date(nowMs).toISOString();
    } else if (action === 'pause') {
      if (playlist.status === 'broadcasting' && playlist.startedAt) {
        playlist.totalPlayedSeconds += Math.max(0, Math.floor((nowMs - new Date(playlist.startedAt).getTime()) / 1000));
        playlist.startedAt = null;
      }
      playlist.status = 'paused';
    } else if (action === 'next') {
      playlist.currentIndex = playlist.mediaFileIds.length > 0 ? (playlist.currentIndex + 1) % playlist.mediaFileIds.length : 0;
    } else if (action === 'stop') {
      const elapsed = playlist.status === 'broadcasting' && playlist.startedAt
        ? Math.max(0, Math.floor((nowMs - new Date(playlist.startedAt).getTime()) / 1000))
        : 0;
      playlist.totalPlayedSeconds += elapsed;
      deductHourlyCreditsOnStop(req.user!, elapsed, store);
      playlist.startedAt = null;
      playlist.status = 'idle';
      playlist.currentIndex = 0;
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'playlist:updated', playlist);
    res.json({ playlist });
  });

  api.delete('/playlists/:id', requireAuth, requireScope('streams:write'), (req: AuthedRequest, res) => {
    const store = loadStore();
    store.playlists = store.playlists.filter((p) => !(p.id === req.params.id && p.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= POST-STREAM ANALYTICS REPORTS =================
  api.get('/reports', requireAuth, requireScope('analytics:read'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const isAdmin = [UserRole.SuperAdmin, UserRole.Admin].includes(req.user!.role);
    const reports = isAdmin && req.query.scope === 'all'
      ? store.postStreamReports
      : store.postStreamReports.filter((r) => r.userId === req.user!.id);
    res.json({ reports });
  });

  // ================= UNIFIED CHAT & QUICK MACROS =================
  api.get('/chat', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const userStreamIds = new Set(
      store.streams.filter((s) => s.userId === req.user!.id).map((s) => s.id)
    );
    const messages = store.chatMessages.filter(
      (m) => m.streamId === 'studio-local' || userStreamIds.has(m.streamId)
    );
    const bannedWords = store.bannedWords[req.user!.id] || [];
    const macros = store.chatMacros[req.user!.id] || [];
    res.json({ messages, bannedWords, macros });
  });

  api.post('/chat', requireAuth, requireScope('chat:write'), (req: AuthedRequest, res) => {
    const text = sanitizeText(req.body?.message, 500);
    const streamId = sanitizeText(req.body?.streamId, 80) || 'studio-local';
    const platformSlug = sanitizeText(req.body?.platformSlug, 40) || 'kasit-studio';
    if (!text) {
      res.status(400).json({ error: 'Message cannot be empty' });
      return;
    }
    const store = loadStore();
    const banned = store.bannedWords[req.user!.id] || [];
    const lower = text.toLowerCase();
    const isSpam =
      banned.some((w) => lower.includes(w.toLowerCase())) ||
      /(https?:\/\/|t\.me\/|bit\.ly)/i.test(text);

    const detectedLang = /[\u0600-\u06FF]/.test(text)
      ? /[پچژگکی]/.test(text)
        ? 'fa'
        : 'ar'
      : 'en';

    const msg = {
      id: crypto.randomUUID(),
      streamId,
      platformSlug,
      senderName: req.user!.fullName || req.user!.username,
      message: text,
      detectedLang: detectedLang as 'fa' | 'en' | 'ar',
      sentiment: (isSpam ? 'negative' : 'neutral') as 'positive' | 'neutral' | 'negative',
      isSpam,
      isPinned: false,
      createdAt: new Date().toISOString(),
    };
    store.chatMessages.push(msg);
    if (store.chatMessages.length > 500) store.chatMessages.shift();
    saveStore(store);
    broadcastUser(req.user!.id, 'chat:message', msg);
    res.status(201).json({ message: msg });
  });

  api.post('/chat/:id/pin', requireAuth, requireScope('chat:write'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const msg = store.chatMessages.find((m) => m.id === req.params.id);
    if (!msg) {
      res.status(404).json({ error: 'Chat message not found' });
      return;
    }
    for (const m of store.chatMessages) {
      if (m.streamId === msg.streamId) m.isPinned = m.id === msg.id ? !m.isPinned : false;
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'chat:pinned', msg);
    res.json({ message: msg });
  });

  api.post('/chat/banned-words', requireAuth, (req: AuthedRequest, res) => {
    const words = Array.isArray(req.body?.words)
      ? req.body.words.map((w: unknown) => sanitizeText(w, 40)).filter(Boolean)
      : [];
    const store = loadStore();
    store.bannedWords[req.user!.id] = words;
    saveStore(store);
    res.json({ bannedWords: words });
  });

  api.post('/chat/macros', requireAuth, (req: AuthedRequest, res) => {
    const macros = Array.isArray(req.body?.macros)
      ? req.body.macros.map((m: unknown) => sanitizeText(m, 200)).filter(Boolean).slice(0, 12)
      : [];
    const store = loadStore();
    store.chatMacros[req.user!.id] = macros;
    saveStore(store);
    res.json({ macros });
  });

  // ================= MODERATOR CONSOLE =================
  const moderatorAccess = requireRoles([
    UserRole.SuperAdmin,
    UserRole.Admin,
    UserRole.Moderator,
    UserRole.OrganizationOwner,
    UserRole.TeamManager,
  ]);

  api.get('/moderation/queue', requireAuth, moderatorAccess, (req: AuthedRequest, res) => {
    const store = loadStore();
    const isGlobalStaff = [UserRole.SuperAdmin, UserRole.Admin, UserRole.Moderator].includes(
      req.user!.role
    );
    const ownedStreamIds = new Set(
      store.streams.filter((s) => s.userId === req.user!.id).map((s) => s.id)
    );
    const messages = isGlobalStaff
      ? store.chatMessages
      : store.chatMessages.filter((m) => m.streamId === 'studio-local' || ownedStreamIds.has(m.streamId));
    const bannedWords = store.bannedWords[req.user!.id] || [];
    res.json({ messages, bannedWords });
  });

  api.patch('/moderation/messages/:id', requireAuth, moderatorAccess, (req: AuthedRequest, res) => {
    const store = loadStore();
    const msg = store.chatMessages.find((m) => m.id === req.params.id);
    if (!msg) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (typeof req.body?.isHidden === 'boolean') msg.isHidden = req.body.isHidden;
    if (typeof req.body?.isSpam === 'boolean') msg.isSpam = req.body.isSpam;
    if (typeof req.body?.isPinned === 'boolean') msg.isPinned = req.body.isPinned;
    saveStore(store);
    recordAudit(
      req.user!.id,
      req.user!.fullName,
      'CHAT_MODERATED',
      'chatMessage',
      msg.id,
      req.ip || '0.0.0.0'
    );
    res.json({ message: msg });
  });

  api.delete('/moderation/messages/:id', requireAuth, moderatorAccess, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.chatMessages = store.chatMessages.filter((m) => m.id !== req.params.id);
    saveStore(store);
    recordAudit(
      req.user!.id,
      req.user!.fullName,
      'CHAT_MESSAGE_DELETED',
      'chatMessage',
      req.params.id,
      req.ip || '0.0.0.0'
    );
    res.json({ ok: true });
  });

  // ================= KASIT AI ENGINE & LIVE TRANSLATION =================
  api.post('/ai/assist', requireAuth, async (req: AuthedRequest, res) => {
    const store = loadStore();
    if (!store.systemSettings.aiEnabledGlobal) {
      res.status(403).json({ error: 'Kasit AI Engine is disabled by administrator' });
      return;
    }
    const task = sanitizeText(req.body?.task, 60);
    const inputText = sanitizeText(req.body?.input, 2000);
    const targetLang = ['fa', 'en', 'ar'].includes(req.body?.targetLang) ? req.body.targetLang : 'fa';

    if (!inputText) {
      res.status(400).json({ error: 'Input content is required' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const prompt = `Task: ${task}. Language: ${targetLang}. Input: "${inputText}". Respond concisely and cleanly in plain structured text without markdown bloat.`;
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });
      res.json({
        engine: 'gemini-4-hydrogen',
        result: response.text || '',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini API request failed';
      res.status(502).json({ error: message });
    }
  });

  api.get('/live-translate/voices', requireAuth, async (_req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    try {
      const { voices = [] } = await liveAi.voices.list({
        type: ['prebuilt'],
        page_size: 100,
      });
      res.json({
        voices: voices.map((v) => ({
          id: v.id,
          displayName: v.display_name || v.id,
          description: v.description || '',
          gender: v.gender || '',
          languageCode: v.language_code || '',
          accent: v.accent || '',
        })),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch preset voices from Gemini Live API';
      res.status(502).json({ error: message });
    }
  });

  api.get('/live-translate/sessions', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const sessions = store.liveTranslationSessions
      .filter((s) => s.userId === req.user!.id)
      .slice(0, 50);
    res.json({ sessions });
  });

  api.post('/live-translate/sessions', requireAuth, (req: AuthedRequest, res) => {
    const targetLanguageCode = sanitizeText(req.body?.targetLanguageCode, 20);
    if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})?$/.test(targetLanguageCode)) {
      res.status(400).json({ error: 'Invalid targetLanguageCode (expected BCP-47 code like fa, en, ar, es)' });
      return;
    }
    const voiceName = req.body?.voiceName ? sanitizeText(req.body.voiceName, 80) : undefined;
    const echoTargetLanguage = Boolean(req.body?.echoTargetLanguage);
    const durationSeconds = Math.max(0, Math.min(86400, Math.floor(Number(req.body?.durationSeconds || 0))));
    const rawTurns = Array.isArray(req.body?.turns) ? (req.body.turns as Array<Record<string, unknown>>) : [];
    const turns = rawTurns
      .slice(0, 200)
      .map((item) => ({
        id: sanitizeText(String(item?.id || crypto.randomUUID()), 64),
        role: (item?.role === 'input' ? 'input' : 'output') as 'input' | 'output',
        text: sanitizeText(String(item?.text || ''), 4000),
        timestamp: sanitizeText(String(item?.timestamp || new Date().toISOString()), 64),
      }))
      .filter((t) => t.text.length > 0);

    if (turns.length === 0) {
      res.status(400).json({ error: 'At least one transcript entry is required to save a session' });
      return;
    }

    const store = loadStore();
    const record = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      targetLanguageCode,
      voiceName,
      echoTargetLanguage,
      durationSeconds,
      turns,
      createdAt: new Date().toISOString(),
    };
    store.liveTranslationSessions.unshift(record);
    if (store.liveTranslationSessions.length > 300) {
      store.liveTranslationSessions.length = 300;
    }
    saveStore(store);
    recordAudit(
      req.user!.id,
      req.user!.fullName,
      'LIVE_TRANSLATE_SESSION_SAVED',
      'live_translation',
      record.id,
      req.ip || '0.0.0.0'
    );
    res.status(201).json({ session: record });
  });

  api.delete('/live-translate/sessions/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const idx = store.liveTranslationSessions.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Translation session not found' });
      return;
    }
    const target = store.liveTranslationSessions[idx];
    if (
      target.userId !== req.user!.id &&
      req.user!.role !== UserRole.SuperAdmin &&
      req.user!.role !== UserRole.Admin
    ) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    store.liveTranslationSessions.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= SUBSCRIPTIONS, WALLET, TEAMS, SUPPORT, NOTIFICATIONS =================
  api.get('/subscriptions/plans', (_req, res) => {
    const store = loadStore();
    res.json({
      plans: store.plans,
      hourlyPackages: store.hourlyPackages.filter((p) => p.isActive),
      rateConfig: store.systemSettings.rateConfig,
    });
  });

  api.get('/hourly-packages', (_req, res) => {
    const store = loadStore();
    res.json({
      packages: store.hourlyPackages.filter((p) => p.isActive),
      rateConfig: store.systemSettings.rateConfig,
    });
  });

  api.post('/hourly-packages/:id/buy', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const pack = store.hourlyPackages.find((p) => p.id === req.params.id && p.isActive);
    if (!pack) {
      res.status(404).json({ error: 'Hourly package not found or inactive' });
      return;
    }
    const dbUser = store.users.find((u) => u.id === req.user!.id)!;
    const subtotal = pack.priceRial;
    const promoCheck = resolvePromoCode(store, subtotal, req.body?.promoCode);
    if (promoCheck.error) {
      res.status(400).json({ error: promoCheck.error });
      return;
    }
    const afterDiscount = Math.max(0, subtotal - promoCheck.discountRial);
    const taxPercent = store.systemSettings.rateConfig?.taxPercent ?? 9;
    const taxRial = Math.round(afterDiscount * (taxPercent / 100));
    const totalPrice = afterDiscount + taxRial;
    const balance = store.walletBalances[dbUser.id] || 0;

    if (totalPrice > 0 && balance < totalPrice) {
      res.status(400).json({
        error: 'Insufficient wallet balance for this hourly package (including tax).',
        code: 'INSUFFICIENT_BALANCE',
      });
      return;
    }

    const now = new Date().toISOString();
    if (totalPrice > 0) {
      store.walletBalances[dbUser.id] = balance - totalPrice;
      store.walletTransactions.unshift({
        id: crypto.randomUUID(),
        userId: dbUser.id,
        type: 'debit',
        amountRial: totalPrice,
        description: `خرید بسته ساعتی ${pack.nameFa} (${pack.hours} ساعت)`,
        gateway: 'wallet',
        status: 'completed',
        createdAt: now,
      });
    }
    if (promoCheck.promo) {
      promoCheck.promo.usedCount += 1;
    }
    applyReferralBonus(store, dbUser, totalPrice);

    dbUser.hourlyCreditsSeconds = (dbUser.hourlyCreditsSeconds || 0) + pack.hours * 3600;
    if (dbUser.trialStatus !== 'converted') {
      dbUser.trialStatus = 'converted';
      recordTrialEvent(store, dbUser, 'converted_to_paid', 0, dbUser.fullName || dbUser.username, `خرید بسته ساعتی ${pack.nameFa}`);
    }
    const invoice = {
      id: crypto.randomUUID(),
      userId: dbUser.id,
      invoiceNumber: `INV-H-${Date.now().toString().slice(-6)}`,
      planId: pack.id,
      planName: pack.nameFa,
      subtotalRial: subtotal,
      discountRial: promoCheck.discountRial,
      taxRial,
      totalRial: totalPrice,
      status: 'paid' as const,
      issuedAt: now,
    };
    store.invoices.unshift(invoice);
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: dbUser.id,
      title: `بسته ${pack.hours} ساعته فعال شد`,
      body: `اعتبار زمانی حساب شما به میزان ${pack.hours} ساعت افزایش یافت و فاکتور ${invoice.invoiceNumber} صادر شد.`,
      eventType: 'hourly_pack_purchased',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    res.json({ user: toPublicUser(dbUser), invoice, balanceRial: store.walletBalances[dbUser.id] || 0 });
  });

  api.get('/wallet', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const balanceRial = store.walletBalances[req.user!.id] || 0;
    const transactions = store.walletTransactions.filter((t) => t.userId === req.user!.id);
    res.json({
      balanceRial,
      transactions,
      gateways: store.systemSettings.paymentGateways,
      rateConfig: store.systemSettings.rateConfig,
    });
  });

  api.get('/invoices', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ invoices: store.invoices.filter((i) => i.userId === req.user!.id) });
  });

  api.post('/subscriptions/change-plan', requireAuth, (req: AuthedRequest, res) => {
    const planId = sanitizeText(req.body?.planId, 80);
    const store = loadStore();
    const plan = store.plans.find((p) => p.id === planId);
    if (!plan) {
      res.status(404).json({ error: 'Subscription plan not found' });
      return;
    }
    const dbUser = store.users.find((u) => u.id === req.user!.id)!;
    const balance = store.walletBalances[dbUser.id] || 0;
    const taxPercent = store.systemSettings.rateConfig?.taxPercent ?? 9;
    const subtotal = plan.priceMonthlyRial;
    const promoCheck = subtotal > 0
      ? resolvePromoCode(store, subtotal, req.body?.promoCode)
      : { discountRial: 0, promo: null };
    if (promoCheck.error) {
      res.status(400).json({ error: promoCheck.error });
      return;
    }
    const taxable = Math.max(0, subtotal - promoCheck.discountRial);
    const taxRial = Math.round(taxable * (taxPercent / 100));
    const totalPrice = taxable + taxRial;

    const alreadyUsedTrial = Boolean(dbUser.trialEndsAt);
    const canActivateTrial = plan.trialDays > 0 && !alreadyUsedTrial;

    if (totalPrice > 0 && balance < totalPrice && !canActivateTrial) {
      res.status(400).json({
        error: 'Insufficient wallet balance for this plan (including tax). Charge wallet or contact admin.',
        code: 'INSUFFICIENT_BALANCE',
      });
      return;
    }

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const useWallet = subtotal > 0 && balance >= totalPrice;
    const billedSubtotal = useWallet ? subtotal : 0;
    const billedDiscount = useWallet ? promoCheck.discountRial : 0;
    const billedTax = useWallet ? taxRial : 0;
    const billedTotal = useWallet ? totalPrice : 0;

    if (useWallet) {
      store.walletBalances[dbUser.id] = balance - billedTotal;
      store.walletTransactions.unshift({
        id: crypto.randomUUID(),
        userId: dbUser.id,
        type: 'debit',
        amountRial: billedTotal,
        description: `فعالسازی اشتراک ${plan.nameFa} (با احتساب ${taxPercent}٪ مالیات)`,
        gateway: 'wallet',
        status: 'completed',
        createdAt: now,
      });
      if (promoCheck.promo) {
        promoCheck.promo.usedCount += 1;
      }
      applyReferralBonus(store, dbUser, billedTotal);
      dbUser.subscriptionEndsAt = new Date(nowMs + 30 * 86400000).toISOString();
      if (dbUser.trialStatus !== 'converted') {
        dbUser.trialStatus = 'converted';
        recordTrialEvent(store, dbUser, 'converted_to_paid', 0, dbUser.fullName || dbUser.username, `ارتقا به پلن ${plan.nameFa}`);
      }
    } else if (canActivateTrial) {
      dbUser.trialStartedAt = now;
      dbUser.trialActivatedAt = now;
      dbUser.trialStatus = 'active';
      dbUser.trialEndsAt = new Date(nowMs + plan.trialDays * 86400000).toISOString();
      recordTrialEvent(store, dbUser, 'self_activated', plan.trialDays * 24, dbUser.fullName || dbUser.username, `شروع آزمایشی پلن ${plan.nameFa}`);
    }

    const invoice = {
      id: crypto.randomUUID(),
      userId: dbUser.id,
      invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
      planId: plan.id,
      planName: plan.nameFa,
      subtotalRial: billedSubtotal,
      discountRial: billedDiscount,
      taxRial: billedTax,
      totalRial: billedTotal,
      status: 'paid' as const,
      issuedAt: now,
    };
    store.invoices.unshift(invoice);
    dbUser.planId = plan.id;
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: dbUser.id,
      title: `اشتراک شما به ${plan.nameFa} تغییر یافت`,
      body: useWallet
        ? `مبلغ پلن از کیف پول کسر شد و فاکتور ${invoice.invoiceNumber} صادر گردید.`
        : `پلن ${plan.nameFa} (${plan.trialDays || 1} روز دوره رایگان) فعال شد.`,
      eventType: 'plan_changed',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    res.json({ user: toPublicUser(dbUser), invoice, balanceRial: store.walletBalances[dbUser.id] || 0 });
  });

  api.post('/payments/checkout', requireAuth, (req: AuthedRequest, res) => {
    const gateway = sanitizeText(req.body?.gateway, 32);
    const store = loadStore();
    const gw = store.systemSettings.paymentGateways;
    const isConfigured =
      (gateway === 'zarinpal' && gw.zarinpalConfigured) ||
      (gateway === 'zibal' && gw.zibalConfigured) ||
      (gateway === 'idpay' && gw.idpayConfigured) ||
      (gateway === 'stripe' && gw.stripeConfigured);

    if (!isConfigured) {
      res.status(400).json({
        error: 'Payment gateway credentials are not configured on the server.',
        code: 'GATEWAY_NOT_CONFIGURED',
      });
      return;
    }
    // When gateway env keys are present, return verified adapter handoff descriptor
    res.json({
      ok: true,
      gateway,
      idempotencyKey: crypto.randomUUID(),
    });
  });

  api.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ notifications: store.notifications.filter((n) => n.userId === req.user!.id) });
  });

  api.post('/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const n = store.notifications.find((item) => item.id === req.params.id && item.userId === req.user!.id);
    if (n) {
      n.read = true;
      saveStore(store);
    }
    res.json({ ok: true });
  });

  api.get('/support/tickets', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const isStaff = [UserRole.SuperAdmin, UserRole.Admin, UserRole.Support].includes(req.user!.role);
    const tickets = isStaff
      ? store.supportTickets
      : store.supportTickets.filter((t) => t.userId === req.user!.id);
    res.json({ tickets });
  });

  api.post('/support/tickets', requireAuth, (req: AuthedRequest, res) => {
    const subject = sanitizeText(req.body?.subject, 160);
    const body = sanitizeText(req.body?.body, 2000);
    const category = ['technical', 'billing', 'platform', 'security'].includes(req.body?.category)
      ? req.body.category
      : 'technical';
    const priority = ['low', 'medium', 'high', 'urgent'].includes(req.body?.priority)
      ? req.body.priority
      : 'medium';

    if (!subject || !body) {
      res.status(400).json({ error: 'Subject and message body are required' });
      return;
    }
    const now = new Date().toISOString();
    const store = loadStore();
    const ticket = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      subject,
      category,
      priority,
      status: 'open' as const,
      messages: [
        {
          id: crypto.randomUUID(),
          senderRole: 'user' as const,
          senderName: req.user!.fullName || req.user!.username,
          body,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    store.supportTickets.unshift(ticket);
    saveStore(store);
    res.status(201).json({ ticket });
  });

  api.post('/support/tickets/:id/reply', requireAuth, (req: AuthedRequest, res) => {
    const body = sanitizeText(req.body?.body, 2000);
    if (!body) {
      res.status(400).json({ error: 'Reply cannot be empty' });
      return;
    }
    const store = loadStore();
    const isStaff = [UserRole.SuperAdmin, UserRole.Admin, UserRole.Support].includes(req.user!.role);
    const ticket = store.supportTickets.find(
      (t) => t.id === req.params.id && (isStaff || t.userId === req.user!.id)
    );
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    const now = new Date().toISOString();
    ticket.messages.push({
      id: crypto.randomUUID(),
      senderRole: isStaff ? 'support' : 'user',
      senderName: req.user!.fullName || req.user!.username,
      body,
      createdAt: now,
    });
    ticket.status = isStaff ? 'in_progress' : ticket.status;
    ticket.updatedAt = now;
    saveStore(store);
    res.json({ ticket });
  });

  api.get('/support/desk', requireAuth, requireRoles([UserRole.SuperAdmin, UserRole.Admin, UserRole.Support]), (_req, res) => {
    const store = loadStore();
    res.json({
      tickets: store.supportTickets.map((t) => {
        const owner = store.users.find((u) => u.id === t.userId);
        return {
          ...t,
          userEmail: owner?.email || '',
        };
      }),
      contactMessages: store.contactMessages,
      userSummaries: store.users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        planId: u.planId,
        isSuspended: Boolean(u.isSuspended),
        streamsCount: store.streams.filter((s) => s.userId === u.id).length,
      })),
    });
  });

  api.patch('/support/tickets/:id', requireAuth, requireRoles([UserRole.SuperAdmin, UserRole.Admin, UserRole.Support]), (req: AuthedRequest, res) => {
    const store = loadStore();
    const ticket = store.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    if (['open', 'in_progress', 'resolved', 'closed'].includes(req.body?.status)) {
      ticket.status = req.body.status;
    }
    if (['low', 'medium', 'high', 'urgent'].includes(req.body?.priority)) {
      ticket.priority = req.body.priority;
    }
    if (typeof req.body?.assignedTo === 'string') {
      ticket.assignedTo = sanitizeText(req.body.assignedTo, 80);
    }
    ticket.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ ticket });
  });

  api.get('/teams', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ members: store.teamMembers.filter((m) => m.ownerUserId === req.user!.id) });
  });

  api.post('/teams', requireAuth, (req: AuthedRequest, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const name = sanitizeText(req.body?.name, 100);
    const role = Object.values(UserRole).includes(req.body?.role)
      ? (req.body.role as UserRole)
      : UserRole.StreamOperator;
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid member email required' });
      return;
    }
    const store = loadStore();
    const member = {
      id: crypto.randomUUID(),
      ownerUserId: req.user!.id,
      email,
      name: name || email.split('@')[0],
      role,
      status: 'invited' as const,
      assignedStreamIds: Array.isArray(req.body?.assignedStreamIds) ? req.body.assignedStreamIds : [],
      createdAt: new Date().toISOString(),
    };
    store.teamMembers.push(member);
    saveStore(store);
    res.status(201).json({ member });
  });

  api.patch('/teams/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const member = store.teamMembers.find(
      (m) => m.id === req.params.id && m.ownerUserId === req.user!.id
    );
    if (!member) {
      res.status(404).json({ error: 'Team member not found' });
      return;
    }
    if (req.body?.role && Object.values(UserRole).includes(req.body.role)) {
      member.role = req.body.role;
    }
    if (['active', 'invited', 'suspended'].includes(req.body?.status)) {
      member.status = req.body.status;
    }
    if (Array.isArray(req.body?.assignedStreamIds)) {
      member.assignedStreamIds = req.body.assignedStreamIds.map((id: unknown) => sanitizeText(id, 80));
    }
    saveStore(store);
    res.json({ member });
  });

  api.delete('/teams/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.teamMembers = store.teamMembers.filter(
      (m) => !(m.id === req.params.id && m.ownerUserId === req.user!.id)
    );
    saveStore(store);
    res.json({ ok: true });
  });

  api.get('/org/overview', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const uid = req.user!.id;
    const plan = store.plans.find((p) => p.id === req.user!.planId) || store.plans[0];
    const members = store.teamMembers.filter((m) => m.ownerUserId === uid);
    const streams = store.streams.filter((s) => s.userId === uid);
    const accounts = store.platformAccounts.filter((a) => a.userId === uid).length;
    const invoices = store.invoices.filter((i) => i.userId === uid);
    res.json({
      plan,
      members,
      streamsCount: streams.length,
      liveStreamsCount: streams.filter((s) => s.status === 'live').length,
      destinationsCount: accounts,
      invoices,
    });
  });

  api.get('/viewer/report', requireAuth, requireScope('analytics:read'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const isGlobal = [
      UserRole.SuperAdmin,
      UserRole.Admin,
      UserRole.OrganizationOwner,
      UserRole.TeamManager,
      UserRole.Viewer,
    ].includes(req.user!.role);

    const visibleStreams = isGlobal
      ? store.streams
      : store.streams.filter((s) => s.userId === req.user!.id);

    res.json({
      streams: visibleStreams.map((s) => ({
        id: s.id,
        title: s.title,
        status: s.status,
        ingestType: s.ingestType,
        resolution: s.qualityProfile.resolution,
        fps: s.qualityProfile.fps,
        videoBitrateKbps: s.qualityProfile.videoBitrateKbps,
        totalDurationSeconds: s.totalDurationSeconds,
        destinationsCount: s.destinations.length,
        activeDestinationsCount: s.destinations.filter((d) => d.enabled).length,
        startedAt: s.startedAt,
      })),
      nodes: store.mediaNodes,
      generatedAt: new Date().toISOString(),
    });
  });

  // ================= ADMIN CONSOLE (STRICTLY NO USER STREAM KEY EXPOSURE) =================
  const adminOnly = requireRoles([UserRole.SuperAdmin, UserRole.Admin]);

  api.get('/admin/overview', requireAuth, adminOnly, (_req: AuthedRequest, res) => {
    const store = loadStore();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMemPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);
    const load1m = os.loadavg()[0];
    const cpuCount = os.cpus().length || 1;
    const cpuPercent = Math.min(100, Math.round((load1m / cpuCount) * 100));

    const freeHoursDefault = store.systemSettings.rateConfig?.freeTrialHours ?? 24;
    const ipCounts = new Map<string, number>();
    for (const usr of store.users) {
      if (usr.signupIp && !usr.isPrimaryAdmin) {
        ipCounts.set(usr.signupIp, (ipCounts.get(usr.signupIp) || 0) + 1);
      }
    }

    const userStats = store.users.map((u) => {
      const uStreams = store.streams.filter((s) => s.userId === u.id);
      const uDest = store.platformAccounts.filter((a) => a.userId === u.id).length;
      const uStorage = store.recordings.filter((r) => r.userId === u.id).reduce((sum, r) => sum + r.sizeBytes, 0);
      const uSessions = store.sessions.filter((s) => s.userId === u.id).length;
      const effectiveTrialStatus = computeTrialStatus(u, freeHoursDefault);
      const totalStreamSec = uStreams.reduce((sum, st) => sum + st.totalDurationSeconds, 0);
      return {
        ...toPublicUser(u),
        effectiveTrialStatus,
        sameIpAccountsCount: u.signupIp ? ipCounts.get(u.signupIp) || 1 : 1,
        trialStreamedMinutes: Math.round(totalStreamSec / 60),
        walletBalanceRial: store.walletBalances[u.id] || 0,
        streamsCount: uStreams.length,
        liveStreamsCount: uStreams.filter((s) => s.status === 'live').length,
        destinationsCount: uDest,
        storageBytes: uStorage,
        activeSessionsCount: uSessions,
      };
    });

    const eligibleTrialUsers = userStats.filter((u) => u.effectiveTrialStatus !== 'exempt');
    const nowMs = Date.now();
    const activeNow = eligibleTrialUsers.filter((u) => u.effectiveTrialStatus === 'active').length;
    const expiringSoonCount = eligibleTrialUsers.filter(
      (u) =>
        u.effectiveTrialStatus === 'active' &&
        u.trialEndsAt &&
        new Date(u.trialEndsAt).getTime() - nowMs > 0 &&
        new Date(u.trialEndsAt).getTime() - nowMs < 6 * 3600000
    ).length;
    const pendingVerificationCount = eligibleTrialUsers.filter((u) => u.effectiveTrialStatus === 'pending_verification').length;
    const readyToClaimCount = eligibleTrialUsers.filter((u) => u.effectiveTrialStatus === 'ready_to_claim').length;
    const pendingApprovalCount = eligibleTrialUsers.filter((u) => u.effectiveTrialStatus === 'pending_approval').length;
    const expiredCount = eligibleTrialUsers.filter((u) => u.effectiveTrialStatus === 'expired').length;
    const convertedCount = eligibleTrialUsers.filter((u) => u.effectiveTrialStatus === 'converted').length;
    const revokedOrBlockedCount = eligibleTrialUsers.filter(
      (u) => u.effectiveTrialStatus === 'revoked' || u.effectiveTrialStatus === 'blocked_duplicate_ip'
    ).length;
    const duplicateIpClusters = Array.from(ipCounts.entries()).filter(([, c]) => c > 1).length;
    const trialSummary = {
      totalEligible: eligibleTrialUsers.length,
      activeNow,
      expiringSoonCount,
      pendingVerificationCount,
      readyToClaimCount,
      pendingApprovalCount,
      expiredCount,
      convertedCount,
      revokedOrBlockedCount,
      conversionRatePercent:
        eligibleTrialUsers.length > 0 ? Math.round((convertedCount / eligibleTrialUsers.length) * 100) : 0,
      totalTrialMinutesStreamed: eligibleTrialUsers.reduce((sum, u) => sum + u.trialStreamedMinutes, 0),
      duplicateIpClusters,
    };

    const allStreams = store.streams.map((s) => {
      const owner = store.users.find((u) => u.id === s.userId);
      return {
        id: s.id,
        title: s.title,
        ownerId: s.userId,
        ownerName: owner?.fullName || owner?.username || s.userId,
        ownerEmail: owner?.email || '',
        status: s.status,
        ingestType: s.ingestType,
        maskedIngestKey: s.maskedIngestKey,
        resolution: s.qualityProfile.resolution,
        fps: s.qualityProfile.fps,
        videoBitrateKbps: s.qualityProfile.videoBitrateKbps,
        totalDurationSeconds: s.totalDurationSeconds,
        destinationsCount: s.destinations.length,
        activeDestinationsCount: s.destinations.filter((d) => d.enabled).length,
        assignedNodeId: s.assignedNodeId,
        startedAt: s.startedAt,
      };
    });

    const activeLockouts: Array<{ key: string; count: number; lockedUntil: string; lastAttemptAt: string }> = [];
    for (const [key, val] of loginAttempts.entries()) {
      if (val.lockedUntil > Date.now() || val.count > 0) {
        activeLockouts.push({
          key,
          count: val.count,
          lockedUntil: val.lockedUntil > 0 ? new Date(val.lockedUntil).toISOString() : '',
          lastAttemptAt: val.lastAttemptAt,
        });
      }
    }

    const totalRevenueRial = store.invoices.reduce((sum, i) => sum + i.totalRial, 0);
    const totalWalletBalanceRial = Object.values(store.walletBalances).reduce((sum, v) => sum + v, 0);

    res.json({
      users: userStats,
      trialSummary,
      trialEvents: store.trialEvents.slice(0, 120),
      plans: store.plans,
      hourlyPackages: store.hourlyPackages,
      promoCodes: store.promoCodes,
      platformsCount: store.platforms.length,
      streamsSummary: {
        total: store.streams.length,
        live: store.streams.filter((s) => s.status === 'live').length,
      },
      allStreams,
      allPlaylists: store.playlists.map((p) => {
        const owner = store.users.find((u) => u.id === p.userId);
        return {
          ...p,
          ownerName: owner?.fullName || owner?.username || p.userId,
        };
      }),
      recentReports: store.postStreamReports.slice(0, 50),
      allTickets: store.supportTickets.slice(0, 60),
      recentInvoices: store.invoices.slice(0, 40),
      recentTransactions: store.walletTransactions.slice(0, 40),
      financialTotals: {
        totalRevenueRial,
        totalWalletBalanceRial,
        invoicesCount: store.invoices.length,
        totalDestinationsCount: store.platformAccounts.length,
        totalRecordingsBytes: store.recordings.reduce((sum, r) => sum + r.sizeBytes, 0),
      },
      securityStats: {
        activeSessionsTotal: store.sessions.length,
        wsConnectedCount: wsClients.size,
        twoFactorUsersCount: store.users.filter((u) => u.twoFactorEnabled).length,
        scopedApiKeysCount: store.apiKeys.filter((k) => !k.revoked).length,
        activeLockouts,
        failedLoginsRecent: store.loginHistory
          .filter((h) => h.status === 'failed')
          .slice(0, 30)
          .map((h) => {
            const u = store.users.find((usr) => usr.id === h.userId);
            return { ...h, email: u?.email || u?.username || h.userId };
          }),
      },
      mediaNodes: store.mediaNodes,
      hostMetrics: {
        cpuPercent,
        ramPercent: usedMemPercent,
        totalMemMb: Math.round(totalMem / 1024 / 1024),
        freeMemMb: Math.round(freeMem / 1024 / 1024),
        uptimeSeconds: Math.floor(process.uptime()),
      },
      systemSettings: store.systemSettings,
      auditLogs: store.auditLogs.slice(0, 120),
      contactMessages: store.contactMessages.slice(0, 50),
    });
  });

  api.patch('/admin/users/:id/role', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const role = req.body?.role as UserRole;
    if (!Object.values(UserRole).includes(role)) {
      res.status(400).json({ error: 'Invalid role' });
      return;
    }
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (target.isPrimaryAdmin && target.id !== req.user!.id) {
      res.status(403).json({ error: 'Primary Super Admin role cannot be modified', code: 'PROTECTED_PRIMARY_ADMIN' });
      return;
    }
    if (target.isPrimaryAdmin && role !== UserRole.SuperAdmin) {
      res.status(403).json({ error: 'Primary Super Admin must remain super_admin', code: 'PROTECTED_PRIMARY_ADMIN' });
      return;
    }
    target.role = role;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `ROLE_CHANGED_TO_${role}`, 'user', target.id, req.ip || '0.0.0.0');
    res.json({ user: toPublicUser(target) });
  });

  api.patch('/admin/users/:id/status', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (typeof req.body?.isSuspended === 'boolean') {
      if (target.isPrimaryAdmin || target.id === req.user!.id) {
        res.status(403).json({ error: 'Cannot suspend Primary Admin or yourself', code: 'PROTECTED_PRIMARY_ADMIN' });
        return;
      }
      target.isSuspended = req.body.isSuspended;
      if (target.isSuspended) {
        store.sessions = store.sessions.filter((s) => s.userId !== target.id);
      }
    }
    if (typeof req.body?.planId === 'string' && store.plans.some((p) => p.id === req.body.planId)) {
      target.planId = req.body.planId;
      if (req.body.planId !== 'plan-free') {
        target.subscriptionEndsAt = new Date(Date.now() + 30 * 86400000).toISOString();
        target.trialStatus = 'converted';
      }
    }
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'USER_STATUS_UPDATED', 'user', target.id, req.ip || '0.0.0.0');
    res.json({ user: toPublicUser(target) });
  });

  api.post('/admin/users/:id/trial', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const action = sanitizeText(req.body?.action, 32);
    const extendHours = Number(req.body?.extendHours ?? 24);
    const note = sanitizeText(req.body?.note, 200);
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const now = new Date().toISOString();
    const defaultHours = Math.max(1, store.systemSettings.rateConfig?.freeTrialHours ?? 24);

    if (action === 'revoke') {
      target.trialStatus = 'revoked';
      target.trialEndsAt = new Date(Date.now() - 1000).toISOString();
      recordTrialEvent(store, target, 'admin_revoked', 0, req.user!.fullName, note || 'لغو توسط مدیریت');
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: target.id,
        title: 'اعتبار رایگان حساب مسدود/لغو شد',
        body: note || 'اعتبار آزمایشی حساب شما توسط مدیر سیستم غیرفعال شد.',
        eventType: 'trial_revoked',
        read: false,
        createdAt: now,
      });
    } else if (action === 'reset') {
      activateUserTrialWindow(
        target,
        store,
        'admin_reset',
        req.user!.fullName,
        extendHours > 0 ? extendHours : defaultHours,
        note || 'بازنشانی دوره رایگان توسط مدیریت'
      );
    } else if (action === 'activate') {
      activateUserTrialWindow(
        target,
        store,
        'admin_activated',
        req.user!.fullName,
        extendHours > 0 ? extendHours : defaultHours,
        note || 'تایید و فعال‌سازی توسط مدیریت'
      );
    } else if (action === 'expire' || (!action && extendHours <= 0)) {
      target.trialStatus = 'expired';
      target.trialEndsAt = new Date(Date.now() - 1000).toISOString();
      recordTrialEvent(store, target, 'expired', 0, req.user!.fullName, note || 'اتمام دستی دوره رایگان');
    } else {
      const addH = Math.max(1, extendHours || 24);
      const base =
        target.trialEndsAt && new Date(target.trialEndsAt).getTime() > Date.now()
          ? new Date(target.trialEndsAt).getTime()
          : Date.now();
      target.trialStatus = 'active';
      target.trialActivatedAt = target.trialActivatedAt || now;
      target.trialEndsAt = new Date(base + addH * 3600000).toISOString();
      recordTrialEvent(store, target, 'admin_extended', addH, req.user!.fullName, note || `تمدید ${addH} ساعته`);
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: target.id,
        title: `اعتبار رایگان شما ${addH} ساعت تمدید شد`,
        body: `اعتبار رایگان حساب تا ${new Date(target.trialEndsAt).toLocaleString('fa-IR')} افزایش یافت.`,
        eventType: 'trial_extended',
        read: false,
        createdAt: now,
      });
    }

    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `TRIAL_${(action || 'ADJUST').toUpperCase()}_${extendHours}H`, 'user', target.id, req.ip || '0.0.0.0');
    res.json({ user: toPublicUser(target) });
  });

  api.post('/admin/trials/bulk-action', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const bulkAction = sanitizeText(req.body?.action, 40);
    const store = loadStore();
    const hours = Math.max(1, Number(req.body?.hours ?? store.systemSettings.rateConfig?.freeTrialHours ?? 24));
    let affected = 0;

    if (bulkAction === 'approve_pending') {
      for (const usr of store.users) {
        if (!usr.isPrimaryAdmin && (usr.trialStatus === 'pending_approval' || usr.trialStatus === 'ready_to_claim')) {
          activateUserTrialWindow(usr, store, 'admin_activated', req.user!.fullName, hours, 'تأیید و فعال‌سازی دسته‌جمعی');
          affected += 1;
        }
      }
    } else if (bulkAction === 'sync_expired') {
      for (const usr of store.users) {
        if (
          !usr.isPrimaryAdmin &&
          usr.trialStatus === 'active' &&
          usr.trialEndsAt &&
          Date.now() >= new Date(usr.trialEndsAt).getTime()
        ) {
          usr.trialStatus = 'expired';
          recordTrialEvent(store, usr, 'expired', 0, req.user!.fullName, 'به‌روزرسانی وضعیت انقضا');
          affected += 1;
        }
      }
    }

    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `TRIAL_BULK_${bulkAction.toUpperCase()}_${affected}`, 'system', 'trials', req.ip || '0.0.0.0');
    res.json({ affected });
  });

  api.post('/admin/users/:id/revoke-sessions', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const before = store.sessions.length;
    store.sessions = store.sessions.filter(
      (s) => !(s.userId === target.id && s.id !== req.sessionId)
    );
    const revoked = before - store.sessions.length;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `SESSIONS_REVOKED_${revoked}`, 'user', target.id, req.ip || '0.0.0.0');
    res.json({ revoked });
  });

  api.post('/admin/streams/:id/force-stop', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    const now = new Date().toISOString();
    const elapsed = stream.startedAt
      ? Math.max(1, Math.floor((Date.now() - new Date(stream.startedAt).getTime()) / 1000))
      : 0;
    stream.status = 'offline';
    stream.endedAt = now;
    stream.isFailoverActive = false;
    stream.totalDurationSeconds += elapsed;
    for (const d of stream.destinations) {
      d.status = 'stopped';
      d.actualBitrateKbps = null;
    }
    const owner = store.users.find((u) => u.id === stream.userId);
    deductHourlyCreditsOnStop(owner, elapsed, store);
    const report = elapsed > 0 ? createPostStreamReport(stream, elapsed, store) : null;
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: stream.userId,
      title: `توقف پخش توسط مدیریت: ${stream.title}`,
      body: 'این پخش توسط مدیر ارشد سیستم متوقف شد.',
      eventType: 'admin_force_stop',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    broadcastUser(stream.userId, 'stream:updated', stream);
    if (report) {
      broadcastUser(stream.userId, 'report:created', report);
    }
    recordAudit(req.user!.id, req.user!.fullName, 'ADMIN_FORCE_STOP_STREAM', 'stream', stream.id, req.ip || '0.0.0.0');
    res.json({ stream, report });
  });

  api.post('/admin/security/clear-lockouts', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const key = typeof req.body?.key === 'string' ? req.body.key : 'all';
    if (key === 'all') {
      loginAttempts.clear();
    } else {
      loginAttempts.delete(key);
    }
    recordAudit(req.user!.id, req.user!.fullName, `LOCKOUT_CLEARED_${key}`, 'security', 'auth', req.ip || '0.0.0.0');
    res.json({ ok: true });
  });

  api.post('/admin/users/:id/wallet-credit', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const amountRial = Math.round(Number(req.body?.amountRial || 0));
    const description = sanitizeText(req.body?.description, 200) || 'تعدیل اعتبار کیف پول توسط مدیر';
    if (!amountRial || amountRial === 0) {
      res.status(400).json({ error: 'Non-zero integer Rial amount required' });
      return;
    }
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const current = store.walletBalances[target.id] || 0;
    store.walletBalances[target.id] = Math.max(0, current + amountRial);
    store.walletTransactions.unshift({
      id: crypto.randomUUID(),
      userId: target.id,
      type: amountRial > 0 ? 'credit' : 'debit',
      amountRial: Math.abs(amountRial),
      description,
      gateway: 'admin_adjustment',
      status: 'completed',
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `WALLET_ADJUST_${amountRial}`, 'user', target.id, req.ip || '0.0.0.0');
    res.json({ balanceRial: store.walletBalances[target.id] });
  });

  api.post('/admin/nodes', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const name = sanitizeText(req.body?.name, 100);
    const region = ['ir-thr', 'ir-mhd', 'eu-fra', 'eu-lon', 'me-dxb'].includes(req.body?.region)
      ? req.body.region
      : 'ir-thr';
    const role = ['ingest', 'relay', 'transcode', 'hybrid'].includes(req.body?.role)
      ? req.body.role
      : 'hybrid';
    const maxStreams = Math.max(10, Number(req.body?.maxStreams || 250));
    if (!name) {
      res.status(400).json({ error: 'Node name required' });
      return;
    }
    const store = loadStore();
    const node = {
      id: `node-${region}-${Date.now().toString().slice(-4)}`,
      name,
      region,
      role,
      status: 'healthy' as const,
      cpuPercent: null,
      ramPercent: null,
      gpuPercent: null,
      bandwidthMbps: null,
      activeStreams: 0,
      maxStreams,
      lastHeartbeatAt: new Date().toISOString(),
    };
    store.mediaNodes.push(node);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'NODE_ADDED', 'node', node.id, req.ip || '0.0.0.0');
    res.status(201).json({ node });
  });

  api.patch('/admin/nodes/:id', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    const node = store.mediaNodes.find((n) => n.id === req.params.id);
    if (!node) {
      res.status(404).json({ error: 'Node not found' });
      return;
    }
    if (['healthy', 'degraded', 'offline'].includes(req.body?.status)) {
      node.status = req.body.status;
    }
    if (typeof req.body?.maxStreams === 'number') {
      node.maxStreams = Math.max(1, req.body.maxStreams);
    }
    node.lastHeartbeatAt = new Date().toISOString();
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `NODE_STATUS_${node.status}`, 'node', node.id, req.ip || '0.0.0.0');
    res.json({ node });
  });

  api.post('/admin/plans', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const nameFa = sanitizeText(req.body?.nameFa, 80);
    const nameEn = sanitizeText(req.body?.nameEn, 80) || nameFa;
    if (!nameFa) {
      res.status(400).json({ error: 'Plan Persian name required' });
      return;
    }
    const store = loadStore();
    const newPlan = {
      id: `plan-${Date.now().toString(36)}`,
      code: 'custom' as const,
      nameFa,
      nameEn,
      nameAr: nameEn,
      audienceFa: sanitizeText(req.body?.audienceFa, 120) || 'پلن تعرفه تعریف‌شده توسط مدیر اصلی',
      audienceEn: 'Admin-defined tier',
      audienceAr: 'باقة مخصصة',
      priceMonthlyRial: Math.max(0, Math.round(Number(req.body?.priceMonthlyRial || 0))),
      maxDestinations: Math.max(1, Math.round(Number(req.body?.maxDestinations || 5))),
      maxConcurrentStreams: Math.max(1, Math.round(Number(req.body?.maxConcurrentStreams || 2))),
      maxResolution: '1080p',
      maxBitrateKbps: Math.max(1000, Math.round(Number(req.body?.maxBitrateKbps || 8000))),
      maxMonthlyHours: Math.max(1, Math.round(Number(req.body?.maxMonthlyHours || 100))),
      maxTrafficGb: Math.max(10, Math.round(Number(req.body?.maxTrafficGb || 250))),
      storageGb: Math.max(1, Math.round(Number(req.body?.storageGb || 50))),
      recordingEnabled: req.body?.recordingEnabled !== false,
      aiEnabled: req.body?.aiEnabled !== false,
      teamMembersLimit: Math.max(1, Math.round(Number(req.body?.teamMembersLimit || 5))),
      trialDays: Math.max(0, Math.round(Number(req.body?.trialDays ?? 1))),
    };
    store.plans.push(newPlan);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PLAN_CREATED', 'plan', newPlan.id, req.ip || '0.0.0.0');
    res.status(201).json({ plan: newPlan });
  });

  api.patch('/admin/plans/:id', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    const plan = store.plans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Plan not found' });
      return;
    }
    if (typeof req.body?.nameFa === 'string' && req.body.nameFa.trim()) {
      plan.nameFa = sanitizeText(req.body.nameFa, 80);
    }
    if (typeof req.body?.priceMonthlyRial === 'number') {
      plan.priceMonthlyRial = Math.max(0, Math.round(req.body.priceMonthlyRial));
    }
    if (typeof req.body?.maxDestinations === 'number') {
      plan.maxDestinations = Math.max(1, Math.round(req.body.maxDestinations));
    }
    if (typeof req.body?.maxMonthlyHours === 'number') {
      plan.maxMonthlyHours = Math.max(1, Math.round(req.body.maxMonthlyHours));
    }
    if (typeof req.body?.storageGb === 'number') {
      plan.storageGb = Math.max(1, Math.round(req.body.storageGb));
    }
    if (typeof req.body?.trialDays === 'number') {
      plan.trialDays = Math.max(0, Math.min(90, Math.round(req.body.trialDays)));
    }
    if (typeof req.body?.maxTrafficGb === 'number') {
      plan.maxTrafficGb = Math.max(1, Math.round(req.body.maxTrafficGb));
    }
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PLAN_RATE_UPDATED', 'plan', plan.id, req.ip || '0.0.0.0');
    res.json({ plan });
  });

  api.delete('/admin/plans/:id', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    if (req.params.id === 'plan-free') {
      res.status(400).json({ error: 'Base free plan cannot be deleted' });
      return;
    }
    const store = loadStore();
    store.plans = store.plans.filter((p) => p.id !== req.params.id);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PLAN_DELETED', 'plan', req.params.id, req.ip || '0.0.0.0');
    res.json({ ok: true });
  });

  api.post('/admin/platforms', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const slug = sanitizeText(req.body?.slug, 60).toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const nameFa = sanitizeText(req.body?.nameFa, 80);
    const nameEn = sanitizeText(req.body?.nameEn, 80);
    const website = sanitizeText(req.body?.website, 200);
    if (!slug || !nameFa || !nameEn) {
      res.status(400).json({ error: 'Slug, Persian name, and English name are required' });
      return;
    }
    const store = loadStore();
    if (store.platforms.some((p) => p.slug === slug)) {
      res.status(409).json({ error: 'Platform slug already exists' });
      return;
    }
    const newPlatform: PlatformSpec = {
      id: `plat-${slug}`,
      slug,
      nameFa,
      nameEn,
      nameAr: sanitizeText(req.body?.nameAr, 80) || nameEn,
      category: ['international', 'iranian', 'infrastructure'].includes(req.body?.category)
        ? req.body.category
        : 'iranian',
      website: website || 'https://kasit.ai',
      liveDashboardUrl: sanitizeText(req.body?.liveDashboardUrl, 200) || website || 'https://kasit.ai',
      defaultServerUrl: sanitizeText(req.body?.defaultServerUrl, 300) || null,
      protocols: ['RTMP'],
      verificationStatus: req.body?.verificationStatus === 'verified' ? 'verified' : 'needs_review',
      maxResolution: '1080p',
      maxFps: 60,
      maxBitrateKbps: Number(req.body?.maxBitrateKbps || 8000),
      supportedAspectRatios: ['16:9'],
      oauthAvailable: false,
      brandColor: sanitizeText(req.body?.brandColor, 16) || '#22C6A3',
      keyGuideFa: [sanitizeText(req.body?.keyGuideFa, 300) || 'اطلاعات ورود استریم را از پنل سرویس مقصد دریافت کنید.'],
      keyGuideEn: [sanitizeText(req.body?.keyGuideEn, 300) || 'Retrieve ingest credentials from the platform dashboard.'],
      keyGuideAr: ['احصل على بيانات البث من لوحة المنصة.'],
    };
    store.platforms.push(newPlatform);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PLATFORM_ADDED', 'platform', slug, req.ip || '0.0.0.0');
    res.status(201).json({ platform: newPlatform });
  });

  api.patch('/admin/platforms/:slug', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    const plat = store.platforms.find((p) => p.slug === req.params.slug);
    if (!plat) {
      res.status(404).json({ error: 'Platform not found' });
      return;
    }
    if (['verified', 'per_channel_url', 'needs_review'].includes(req.body?.verificationStatus)) {
      plat.verificationStatus = req.body.verificationStatus;
    }
    if (typeof req.body?.defaultServerUrl === 'string') {
      plat.defaultServerUrl = sanitizeText(req.body.defaultServerUrl, 300) || null;
    }
    if (typeof req.body?.maxBitrateKbps === 'number') {
      plat.maxBitrateKbps = Math.max(500, req.body.maxBitrateKbps);
    }
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PLATFORM_UPDATED', 'platform', plat.slug, req.ip || '0.0.0.0');
    res.json({ platform: plat });
  });

  api.delete('/admin/platforms/:slug', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.platforms = store.platforms.filter((p) => p.slug !== req.params.slug);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PLATFORM_DELETED', 'platform', req.params.slug, req.ip || '0.0.0.0');
    res.json({ ok: true });
  });

  // ================= ADMIN HOURLY PACKAGES & PROMO CODES =================
  api.post('/admin/hourly-packages', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const nameFa = sanitizeText(req.body?.nameFa, 80);
    const nameEn = sanitizeText(req.body?.nameEn, 80) || nameFa;
    const hours = Math.max(1, Math.round(Number(req.body?.hours || 10)));
    const priceRial = Math.max(0, Math.round(Number(req.body?.priceRial || 0)));
    if (!nameFa) {
      res.status(400).json({ error: 'Package Persian name required' });
      return;
    }
    const store = loadStore();
    const pack = {
      id: `pack-${Date.now().toString(36)}`,
      nameFa,
      nameEn,
      hours,
      priceRial,
      isActive: req.body?.isActive !== false,
    };
    store.hourlyPackages.push(pack);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'HOURLY_PACK_CREATED', 'hourlyPackage', pack.id, req.ip || '0.0.0.0');
    res.status(201).json({ package: pack });
  });

  api.patch('/admin/hourly-packages/:id', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    const pack = store.hourlyPackages.find((p) => p.id === req.params.id);
    if (!pack) {
      res.status(404).json({ error: 'Hourly package not found' });
      return;
    }
    if (typeof req.body?.nameFa === 'string' && req.body.nameFa.trim()) pack.nameFa = sanitizeText(req.body.nameFa, 80);
    if (typeof req.body?.hours === 'number') pack.hours = Math.max(1, Math.round(req.body.hours));
    if (typeof req.body?.priceRial === 'number') pack.priceRial = Math.max(0, Math.round(req.body.priceRial));
    if (typeof req.body?.isActive === 'boolean') pack.isActive = req.body.isActive;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'HOURLY_PACK_UPDATED', 'hourlyPackage', pack.id, req.ip || '0.0.0.0');
    res.json({ package: pack });
  });

  api.delete('/admin/hourly-packages/:id', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.hourlyPackages = store.hourlyPackages.filter((p) => p.id !== req.params.id);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'HOURLY_PACK_DELETED', 'hourlyPackage', req.params.id, req.ip || '0.0.0.0');
    res.json({ ok: true });
  });

  api.get('/admin/promo-codes', requireAuth, adminOnly, (_req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ promoCodes: store.promoCodes });
  });

  api.post('/admin/promo-codes', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const code = sanitizeText(req.body?.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const discountPercent = Math.max(1, Math.min(100, Math.round(Number(req.body?.discountPercent || 10))));
    const maxUses = Math.max(1, Math.round(Number(req.body?.maxUses || 100)));
    const expiresAt = typeof req.body?.expiresAt === 'string' && req.body.expiresAt.trim()
      ? sanitizeText(req.body.expiresAt, 64)
      : null;
    if (!code || code.length < 3) {
      res.status(400).json({ error: 'Valid promo code (min 3 alphanumeric chars) required' });
      return;
    }
    const store = loadStore();
    if (store.promoCodes.some((p) => p.code.toUpperCase() === code)) {
      res.status(409).json({ error: 'Promo code already exists' });
      return;
    }
    const promo: PromoCodeItem = {
      id: crypto.randomUUID(),
      code,
      discountPercent,
      maxUses,
      usedCount: 0,
      expiresAt,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    store.promoCodes.unshift(promo);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `PROMO_CREATED_${code}`, 'promoCode', promo.id, req.ip || '0.0.0.0');
    res.status(201).json({ promoCode: promo });
  });

  api.patch('/admin/promo-codes/:id', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    const promo = store.promoCodes.find((p) => p.id === req.params.id);
    if (!promo) {
      res.status(404).json({ error: 'Promo code not found' });
      return;
    }
    if (typeof req.body?.isActive === 'boolean') promo.isActive = req.body.isActive;
    if (typeof req.body?.maxUses === 'number') promo.maxUses = Math.max(1, Math.round(req.body.maxUses));
    if (typeof req.body?.discountPercent === 'number') promo.discountPercent = Math.max(1, Math.min(100, Math.round(req.body.discountPercent)));
    saveStore(store);
    res.json({ promoCode: promo });
  });

  api.delete('/admin/promo-codes/:id', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.promoCodes = store.promoCodes.filter((p) => p.id !== req.params.id);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PROMO_DELETED', 'promoCode', req.params.id, req.ip || '0.0.0.0');
    res.json({ ok: true });
  });

  api.patch('/admin/settings', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    if (typeof req.body?.maintenanceMode === 'boolean') {
      store.systemSettings.maintenanceMode = req.body.maintenanceMode;
    }
    if (typeof req.body?.aiEnabledGlobal === 'boolean') {
      store.systemSettings.aiEnabledGlobal = req.body.aiEnabledGlobal;
    }
    if (typeof req.body?.defaultRetentionDays === 'number') {
      store.systemSettings.defaultRetentionDays = Math.max(1, Math.min(365, req.body.defaultRetentionDays));
    }
    if (req.body?.aiModels && typeof req.body.aiModels === 'object') {
      store.systemSettings.aiModels = {
        ...store.systemSettings.aiModels,
        ...req.body.aiModels,
      };
    }
    if (req.body?.rateConfig && typeof req.body.rateConfig === 'object') {
      const rc = req.body.rateConfig;
      const validModes = ['auto_on_register', 'after_verification', 'on_first_stream', 'manual_admin_approval'];
      store.systemSettings.rateConfig = {
        freeTrialEnabled:
          typeof rc.freeTrialEnabled === 'boolean'
            ? rc.freeTrialEnabled
            : store.systemSettings.rateConfig.freeTrialEnabled ?? true,
        freeTrialHours: Math.max(0, Math.min(720, Math.round(Number(rc.freeTrialHours ?? store.systemSettings.rateConfig.freeTrialHours)))),
        trialActivationMode: validModes.includes(rc.trialActivationMode)
          ? rc.trialActivationMode
          : store.systemSettings.rateConfig.trialActivationMode ?? 'auto_on_register',
        maxTrialsPerIp: Math.max(0, Math.min(50, Math.round(Number(rc.maxTrialsPerIp ?? store.systemSettings.rateConfig.maxTrialsPerIp ?? 3)))),
        trialMaxDestinations: Math.max(1, Math.min(20, Math.round(Number(rc.trialMaxDestinations ?? store.systemSettings.rateConfig.trialMaxDestinations ?? 2)))),
        usdToRialRate: Math.max(10000, Math.round(Number(rc.usdToRialRate ?? store.systemSettings.rateConfig.usdToRialRate))),
        taxPercent: Math.max(0, Math.min(30, Number(rc.taxPercent ?? store.systemSettings.rateConfig.taxPercent))),
        extraTrafficPerGbRial: Math.max(0, Math.round(Number(rc.extraTrafficPerGbRial ?? store.systemSettings.rateConfig.extraTrafficPerGbRial))),
        extraStoragePerGbRial: Math.max(0, Math.round(Number(rc.extraStoragePerGbRial ?? store.systemSettings.rateConfig.extraStoragePerGbRial))),
        extraDestinationPriceRial: Math.max(0, Math.round(Number(rc.extraDestinationPriceRial ?? store.systemSettings.rateConfig.extraDestinationPriceRial))),
        aiMinuteRateRial: Math.max(0, Math.round(Number(rc.aiMinuteRateRial ?? store.systemSettings.rateConfig.aiMinuteRateRial))),
        hourlyRateRial: Math.max(0, Math.round(Number(rc.hourlyRateRial ?? store.systemSettings.rateConfig.hourlyRateRial ?? 350000))),
        referralBonusPercent: Math.max(0, Math.min(50, Math.round(Number(rc.referralBonusPercent ?? store.systemSettings.rateConfig.referralBonusPercent ?? 10)))),
      };
    }
    if (req.body?.securityPolicy && typeof req.body.securityPolicy === 'object') {
      const sp = req.body.securityPolicy;
      store.systemSettings.securityPolicy = {
        minPasswordLength: Math.max(8, Math.min(32, Math.round(Number(sp.minPasswordLength ?? store.systemSettings.securityPolicy.minPasswordLength)))),
        requireStrongPassword: typeof sp.requireStrongPassword === 'boolean' ? sp.requireStrongPassword : store.systemSettings.securityPolicy.requireStrongPassword,
        maxLoginAttempts: Math.max(2, Math.min(20, Math.round(Number(sp.maxLoginAttempts ?? store.systemSettings.securityPolicy.maxLoginAttempts)))),
        lockoutMinutes: Math.max(1, Math.min(1440, Math.round(Number(sp.lockoutMinutes ?? store.systemSettings.securityPolicy.lockoutMinutes)))),
        apiRateLimitPerMin: Math.max(30, Math.min(5000, Math.round(Number(sp.apiRateLimitPerMin ?? store.systemSettings.securityPolicy.apiRateLimitPerMin)))),
        maxConcurrentSessions: Math.max(1, Math.min(50, Math.round(Number(sp.maxConcurrentSessions ?? store.systemSettings.securityPolicy.maxConcurrentSessions)))),
        sessionIdleTimeoutMinutes: Math.max(5, Math.min(1440, Math.round(Number(sp.sessionIdleTimeoutMinutes ?? store.systemSettings.securityPolicy.sessionIdleTimeoutMinutes)))),
        enforceTwoFactorForStaff: typeof sp.enforceTwoFactorForStaff === 'boolean' ? sp.enforceTwoFactorForStaff : store.systemSettings.securityPolicy.enforceTwoFactorForStaff,
        strictSsrfGuard: true,
      };
    }
    if (req.body?.whiteLabel && typeof req.body.whiteLabel === 'object') {
      const wl = req.body.whiteLabel;
      store.systemSettings.whiteLabel = {
        enabled: typeof wl.enabled === 'boolean' ? wl.enabled : store.systemSettings.whiteLabel.enabled,
        brandNameFa: sanitizeText(wl.brandNameFa, 80) || store.systemSettings.whiteLabel.brandNameFa,
        brandNameEn: sanitizeText(wl.brandNameEn, 80) || store.systemSettings.whiteLabel.brandNameEn,
        customDomain: sanitizeText(wl.customDomain, 160),
        supportEmail: sanitizeText(wl.supportEmail, 160) || store.systemSettings.whiteLabel.supportEmail,
        primaryColor: sanitizeText(wl.primaryColor, 16) || store.systemSettings.whiteLabel.primaryColor,
        hidePoweredBy: typeof wl.hidePoweredBy === 'boolean' ? wl.hidePoweredBy : store.systemSettings.whiteLabel.hidePoweredBy,
      };
    }
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'ADMIN_SETTINGS_OR_POLICY_UPDATED', 'system', 'global', req.ip || '0.0.0.0');
    res.json({ systemSettings: store.systemSettings });
  });

  api.get('/admin/backup', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const store = loadStore();
    // Redact ALL encrypted stream keys and password hashes from admin backup export
    const sanitized = {
      exportedAt: new Date().toISOString(),
      users: store.users.map(toPublicUser),
      platforms: store.platforms,
      plans: store.plans,
      streamsCount: store.streams.length,
      systemSettings: store.systemSettings,
    };
    recordAudit(req.user!.id, req.user!.fullName, 'BACKUP_EXPORTED', 'system', 'backup', req.ip || '0.0.0.0');
    res.json(sanitized);
  });

  app.use('/api/v1', api);

  const server = http.createServer(app);

  // ================= WEBSOCKET REAL-TIME SERVERS =================
  const wss = new WebSocketServer({ noServer: true });
  const liveTranslateWss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      } else if (reqUrl.pathname === '/ws/live-translate') {
        liveTranslateWss.handleUpgrade(request, socket, head, (ws) => {
          liveTranslateWss.emit('connection', ws, request);
        });
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const meta: WsClientMeta = { ws, rooms: new Set() };
    wsClients.add(meta);

    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        if (data.type === 'auth' && typeof data.token === 'string') {
          const store = loadStore();
          const session = store.sessions.find((s) => s.tokenHash === hashSessionToken(data.token));
          if (session) {
            meta.userId = session.userId;
            meta.rooms.add(`user:${session.userId}`);
            ws.send(JSON.stringify({ event: 'auth:ok', ts: new Date().toISOString() }));
          }
        } else if (data.type === 'join_room' && typeof data.room === 'string' && meta.userId) {
          meta.rooms.add(data.room);
        } else if (data.type === 'ping') {
          ws.send(JSON.stringify({ event: 'pong', ts: new Date().toISOString() }));
        }
      } catch {
        // Ignore malformed messages
      }
    });

    ws.on('close', () => {
      wsClients.delete(meta);
    });
  });

  // Real-time Gemini Live Speech-to-Speech Translation WebSocket Bridge (v1beta / gemini-4-live-translate)
  liveTranslateWss.on('connection', (clientWs) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;
    let isConnecting = false;
    let readySent = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const closeUpstream = () => {
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore close errors
        }
        liveSession = null;
      }
      readySent = false;
    };

    clientWs.on('message', async (raw) => {
      try {
        const data = JSON.parse(raw.toString()) as Record<string, unknown>;

        if (data.type === 'start') {
          if (isConnecting) return;
          closeUpstream();

          const token = typeof data.token === 'string' ? data.token : '';
          const store = loadStore();
          const session = token
            ? store.sessions.find((s) => s.tokenHash === hashSessionToken(token))
            : undefined;
          const user = session ? store.users.find((u) => u.id === session.userId) : undefined;

          if (!user) {
            sendJson({
              type: 'error',
              code: 'UNAUTHORIZED',
              message: 'Valid authenticated session is required for live translation.',
            });
            return;
          }
          if (user.isSuspended) {
            sendJson({
              type: 'error',
              code: 'SUSPENDED',
              message: 'Your account is suspended.',
            });
            return;
          }
          if (!store.systemSettings.aiEnabledGlobal || !store.systemSettings.aiModels?.multilingualTranslate) {
            sendJson({
              type: 'error',
              code: 'DISABLED',
              message: 'Real-time translation is currently disabled by administrator.',
            });
            return;
          }

          const access = hasActiveBroadcastAccess(user, store);
          if (!access.allowed) {
            sendJson({
              type: 'error',
              code: access.code || 'TRIAL_EXPIRED',
              message: access.reason || 'Active plan or trial is required.',
            });
            return;
          }

          if (!process.env.GEMINI_API_KEY) {
            sendJson({
              type: 'error',
              code: 'API_KEY_MISSING',
              message: 'Gemini API key is not configured on the server (Settings > Secrets).',
            });
            return;
          }

          const rawLang = typeof data.targetLanguageCode === 'string' ? data.targetLanguageCode.trim() : 'en';
          const targetLanguageCode = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})?$/.test(rawLang) ? rawLang : 'en';
          const echoTargetLanguage = Boolean(data.echoTargetLanguage);
          const rawVoice = typeof data.voiceName === 'string' ? sanitizeText(data.voiceName, 80) : '';
          // Preset voices only (custom voice_ / voicekey_ are rejected by gemini-4-live-translate)
          const cleanVoiceName =
            rawVoice && !rawVoice.startsWith('voice_') && !rawVoice.startsWith('voicekey_')
              ? rawVoice
              : '';

          isConnecting = true;
          try {
            const connected = await liveAi.live.connect({
              model: 'gemini-4-live-translate',
              config: {
                responseModalities: [Modality.AUDIO],
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                translationConfig: {
                  targetLanguageCode,
                  echoTargetLanguage,
                },
                ...(cleanVoiceName
                  ? {
                      speechConfig: {
                        voiceConfig: {
                          prebuiltVoiceConfig: { voiceName: cleanVoiceName },
                        },
                      },
                    }
                  : {}),
              },
              callbacks: {
                onopen: () => {
                  if (!readySent) {
                    readySent = true;
                    sendJson({
                      type: 'ready',
                      model: 'gemini-4-live-translate',
                      targetLanguageCode,
                      echoTargetLanguage,
                      voiceName: cleanVoiceName || null,
                    });
                  }
                },
                onmessage: (message: LiveServerMessage) => {
                  const content = message.serverContent;
                  if (content?.inputTranscription?.text) {
                    sendJson({
                      type: 'inputTranscript',
                      text: content.inputTranscription.text,
                    });
                  }
                  if (content?.outputTranscription?.text) {
                    sendJson({
                      type: 'outputTranscript',
                      text: content.outputTranscription.text,
                    });
                  }
                  for (const part of content?.modelTurn?.parts ?? []) {
                    if (part.inlineData?.data) {
                      sendJson({
                        type: 'audio',
                        audio: part.inlineData.data,
                      });
                    }
                  }
                  if (content?.interrupted) {
                    sendJson({ type: 'interrupted' });
                  }
                  if (content?.turnComplete) {
                    sendJson({ type: 'turnComplete' });
                  }
                },
                onerror: (err) => {
                  sendJson({
                    type: 'error',
                    message: err instanceof Error ? err.message : 'Gemini Live translation connection error',
                  });
                },
                onclose: () => {
                  liveSession = null;
                  readySent = false;
                  if (!isClosing) {
                    sendJson({ type: 'closed' });
                  }
                },
              },
            });

            if (isClosing) {
              connected.close();
              return;
            }
            liveSession = connected;
            if (!readySent) {
              readySent = true;
              sendJson({
                type: 'ready',
                model: 'gemini-4-live-translate',
                targetLanguageCode,
                echoTargetLanguage,
                voiceName: cleanVoiceName || null,
              });
            }
          } catch (err) {
            sendJson({
              type: 'error',
              message: err instanceof Error ? err.message : 'Failed to start Gemini Live translation session',
            });
          } finally {
            isConnecting = false;
          }
          return;
        }

        if (data.type === 'stop') {
          closeUpstream();
          sendJson({ type: 'closed' });
          return;
        }

        if (typeof data.audio === 'string' && data.audio.length > 0 && liveSession) {
          liveSession.sendRealtimeInput({
            audio: { data: data.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      } catch {
        // Ignore malformed JSON frames
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      closeUpstream();
    });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Kasit Stream server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Kasit Stream server:', err);
  process.exit(1);
});
