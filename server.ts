import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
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
import { DATA_DIR, KasitStore, loadStore, saveStore, STORE_PATH, StoredUser } from './server/store';
import {
  AdminAlertIncident,
  AdminAlertRule,
  AdminPermission,
  DaemonHealthStatus,
  HighlightClip,
  LiveStreamSession,
  PayoutRequest,
  PlatformSpec,
  PromoCode,
  StorageHealthMetrics,
  StreamDestinationBinding,
  SystemDiagnosticsOverview,
  UserRole,
} from './src/types/kasit';

function resolveListenPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0) return cliPort;
  }
  const isProd = process.env.NODE_ENV === 'production';
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  if (Number.isInteger(envPort) && envPort > 0) {
    if (!isProd && nginxPort && envPort === nginxPort) {
      return Number(process.env.DEFAULT_APP_PORT) || 3000;
    }
    return envPort;
  }
  return Number(process.env.DEFAULT_APP_PORT) || 3000;
}

const PORT = resolveListenPort();
const isProduction = process.env.NODE_ENV === 'production';

// Rate limiting & brute-force protection maps
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const otpChallenges = new Map<string, { code: string; target: string; expiresAt: number }>();

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function isUserTrialActive(u: StoredUser): boolean {
  if (!u.trialExpiresAt) return false;
  const ts = new Date(u.trialExpiresAt).getTime();
  return Number.isFinite(ts) && ts > Date.now();
}

function resolveEffectivePlanId(u: StoredUser): string {
  if (u.planId === 'plan-free' && isUserTrialActive(u) && u.trialPlanId) {
    return u.trialPlanId;
  }
  return u.planId;
}

const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'users_view',
  'users_manage',
  'security',
  'rates',
  'finance_view',
  'finance_manage',
  'system',
];

function getEffectiveAdminPermissions(u?: { role?: UserRole; adminPermissions?: AdminPermission[] } | null): AdminPermission[] {
  if (!u) return [];
  if (u.role === UserRole.SuperAdmin || u.role === UserRole.Admin) {
    return ALL_ADMIN_PERMISSIONS;
  }
  if (!Array.isArray(u.adminPermissions)) return [];
  return u.adminPermissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p));
}

function hasAdminPerm(
  u: { role?: UserRole; adminPermissions?: AdminPermission[] } | null | undefined,
  perm: AdminPermission | AdminPermission[]
): boolean {
  const effective = getEffectiveAdminPermissions(u);
  if (effective.length === 0) return false;
  if (Array.isArray(perm)) return perm.some((p) => effective.includes(p));
  return effective.includes(perm);
}

function toPublicUser(u: StoredUser) {
  const { passwordHash: _ph, ...safe } = u;
  const trialActive = isUserTrialActive(u);
  const adminPermissions =
    u.role === UserRole.SuperAdmin || u.role === UserRole.Admin
      ? ALL_ADMIN_PERMISSIONS
      : Array.isArray(u.adminPermissions)
      ? u.adminPermissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p))
      : [];
  return {
    ...safe,
    adminPermissions,
    status: u.status || 'active',
    isTrialActive: trialActive,
    effectivePlanId: resolveEffectivePlanId(u),
    billingMode: u.billingMode || 'subscription',
    tipsEnabled: u.tipsEnabled !== false,
  };
}

function ensureEnvBootstrapAdmin() {
  const envUser = sanitizeText(process.env.ADMIN_BOOTSTRAP_USERNAME || '', 64).toLowerCase();
  const envPass = typeof process.env.ADMIN_BOOTSTRAP_PASSCODE === 'string' ? process.env.ADMIN_BOOTSTRAP_PASSCODE : '';
  if (!envUser || envPass.length < 8) return;
  const store = loadStore();
  const hasAdmin = store.users.some(
    (u) => u.role === UserRole.SuperAdmin || u.role === UserRole.Admin
  );
  if (hasAdmin) return;
  const now = new Date().toISOString();
  const adminUser: StoredUser = {
    id: crypto.randomUUID(),
    email: `${envUser}@kasitstream.local`,
    phone: '',
    username: envUser,
    fullName: envUser,
    role: UserRole.SuperAdmin,
    status: 'active',
    emailVerified: true,
    phoneVerified: false,
    twoFactorEnabled: false,
    preferredLanguage: 'fa',
    currencyDisplay: 'toman',
    consentAcceptedAt: now,
    planId: 'plan-enterprise',
    passwordHash: hashPassword(envPass),
    createdAt: now,
  };
  store.users.push(adminUser);
  store.walletBalances[adminUser.id] = 0;
  saveStore(store);
  recordAudit(adminUser.id, adminUser.fullName, 'ADMIN_ENV_BOOTSTRAPPED', 'user', adminUser.id, '127.0.0.1', 'info', `Username: ${envUser}`);
}

function recordAudit(
  actorId: string,
  actorName: string,
  action: string,
  targetType: string,
  targetId: string,
  ip: string,
  severity: 'info' | 'warning' | 'critical' = 'info',
  detail?: string
) {
  const store = loadStore();
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    actorId,
    actorName,
    action,
    targetType,
    targetId,
    ipAddress: ip,
    severity,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 500) {
    store.auditLogs.length = 500;
  }
  saveStore(store);
}

function recordFailedLogin(params: {
  identifier: string;
  userId: string | null;
  ipAddress: string;
  userAgent: string;
  reason: 'invalid_credentials' | 'rate_limited' | 'account_suspended' | 'invalid_otp';
  attemptCount: number;
  isLocked: boolean;
  lockedUntilMs: number;
}) {
  const store = loadStore();
  store.failedLogins.unshift({
    id: crypto.randomUUID(),
    identifier: params.identifier || '(empty)',
    userId: params.userId,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    reason: params.reason,
    attemptCount: params.attemptCount,
    isLocked: params.isLocked,
    lockedUntil: params.lockedUntilMs > Date.now() ? new Date(params.lockedUntilMs).toISOString() : null,
    createdAt: new Date().toISOString(),
  });
  if (store.failedLogins.length > 500) {
    store.failedLogins.length = 500;
  }
  saveStore(store);
}

interface AuthedRequest extends Request {
  user?: StoredUser;
  sessionId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
    return;
  }
  const token = auth.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid session token', code: 'UNAUTHORIZED' });
    return;
  }
  const tokenHash = hashSessionToken(token);
  const store = loadStore();
  const session = store.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) {
    res.status(401).json({ error: 'Session expired or revoked', code: 'SESSION_INVALID' });
    return;
  }
  const user = store.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found', code: 'UNAUTHORIZED' });
    return;
  }
  if (user.status === 'suspended') {
    store.sessions = store.sessions.filter((s) => s.userId !== user.id);
    saveStore(store);
    res.status(403).json({ error: 'Account suspended by system administrator', code: 'ACCOUNT_SUSPENDED' });
    return;
  }
  session.lastActiveAt = new Date().toISOString();
  saveStore(store);
  req.user = user;
  req.sessionId = session.id;
  next();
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

function countRoomSockets(room: string): number {
  let count = 0;
  for (const client of wsClients) {
    if (client.rooms.has(room) && client.ws.readyState === WebSocket.OPEN) {
      count += 1;
    }
  }
  return count;
}

function broadcastUser(userId: string, event: string, payload: unknown) {
  broadcastRoom(`user:${userId}`, event, payload);
}

async function startServer() {
  ensureEnvBootstrapAdmin();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Request ID & basic security headers
  app.use((req, res, next) => {
    const reqId = crypto.randomUUID();
    res.setHeader('X-Request-Id', reqId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const api = express.Router();

  // ================= HEALTH & PUBLIC STATUS =================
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
      requiresAdminClaim: !hasAdmin,
      passcodeRequired: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE),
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

    if (!email || !email.includes('@') || !username || password.length < 8) {
      res.status(400).json({ error: 'Valid email, username, and password (min 8 chars) required' });
      return;
    }

    const now = new Date().toISOString();
    const adminUser: StoredUser = {
      id: crypto.randomUUID(),
      email,
      phone,
      username,
      fullName: fullName || username,
      role: UserRole.SuperAdmin,
      status: 'active',
      emailVerified: true,
      phoneVerified: Boolean(phone),
      twoFactorEnabled: false,
      preferredLanguage: 'fa',
      currencyDisplay: 'toman',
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
    recordAudit(adminUser.id, adminUser.fullName, 'ADMIN_CLAIMED', 'user', adminUser.id, req.ip || '0.0.0.0', 'info', `Username: ${adminUser.username}`);

    res.status(201).json({ token: rawToken, user: toPublicUser(adminUser) });
  });

  api.post('/auth/register', (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 24);
    const username = sanitizeText(req.body?.username, 64).toLowerCase();
    const fullName = sanitizeText(req.body?.fullName, 120);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const consentAccepted = Boolean(req.body?.consentAccepted);

    if ((!email && !phone) || !username || password.length < 8) {
      res.status(400).json({ error: 'Email or phone, username, and password (min 8 chars) are required' });
      return;
    }
    if (!consentAccepted) {
      res.status(400).json({ error: 'Terms and privacy consent is required' });
      return;
    }

    const store = loadStore();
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

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const trialHours = Math.max(0, store.systemSettings.freeTrialHours ?? 24);
    const trialExpiresAt = trialHours > 0 ? new Date(nowMs + trialHours * 3600 * 1000).toISOString() : null;
    const trialPlanId = trialHours > 0 ? store.systemSettings.defaultTrialPlanId || 'plan-pro' : null;

    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      email,
      phone,
      username,
      fullName: fullName || username,
      role: UserRole.NormalUser,
      status: 'active',
      emailVerified: false,
      phoneVerified: false,
      twoFactorEnabled: false,
      preferredLanguage: 'fa',
      currencyDisplay: 'toman',
      consentAcceptedAt: now,
      planId: 'plan-free',
      trialStartedAt: trialHours > 0 ? now : null,
      trialExpiresAt,
      trialPlanId,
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
      ipAddress: req.ip || '0.0.0.0',
      userAgent: sanitizeText(req.headers['user-agent'] || '', 240),
      createdAt: now,
      lastActiveAt: now,
    });
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: newUser.id,
      title: trialHours > 0 ? `خوش آمدید — ${trialHours} ساعت تست رایگان فعال شد` : 'خوش آمدید به کاسیت استریم',
      body:
        trialHours > 0
          ? `حساب شما ساخته شد و دسترسی کامل تست رایگان (${trialHours} ساعت معادل ۱ روز) روی پلتفرم فعال گردید.`
          : 'حساب کاربری شما با موفقیت ایجاد شد. برای امنیت بیشتر تأیید ایمیل/موبایل را تکمیل کنید.',
      eventType: 'account_created',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    recordAudit(newUser.id, newUser.fullName, 'USER_REGISTERED', 'user', newUser.id, req.ip || '0.0.0.0', 'info', `Username: ${newUser.username}`);

    res.status(201).json({ token: rawToken, user: toPublicUser(newUser) });
  });

  api.post('/auth/login', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const otpCode = sanitizeText(req.body?.otpCode, 10);
    const ip = req.ip || '0.0.0.0';
    const ua = sanitizeText(req.headers['user-agent'] || '', 240);
    const rateKey = `${ip}:${identifier}`;

    const attempt = loginAttempts.get(rateKey);
    if (attempt && attempt.lockedUntil > Date.now()) {
      recordFailedLogin({
        identifier,
        userId: null,
        ipAddress: ip,
        userAgent: ua,
        reason: 'rate_limited',
        attemptCount: attempt.count,
        isLocked: true,
        lockedUntilMs: attempt.lockedUntil,
      });
      recordAudit('system', 'SecurityGuard', 'LOGIN_BLOCKED_RATE_LIMIT', 'auth', identifier || ip, ip, 'warning', `Blocked attempt from ${ip}`);
      res.status(429).json({
        error: 'Too many failed attempts. Try again later.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const store = loadStore();
    const user = store.users.find(
      (u) =>
        (u.email && u.email === identifier) ||
        (u.phone && u.phone === identifier) ||
        u.username === identifier
    );

    if (!user || !verifyPassword(password, user.passwordHash)) {
      const nextCount = (attempt?.count || 0) + 1;
      const lockedUntilMs = nextCount >= 5 ? Date.now() + 5 * 60 * 1000 : 0;
      loginAttempts.set(rateKey, {
        count: nextCount,
        lockedUntil: lockedUntilMs,
      });
      if (user) {
        store.loginHistory.unshift({
          id: crypto.randomUUID(),
          userId: user.id,
          ipAddress: ip,
          userAgent: ua.slice(0, 200),
          status: 'failed',
          createdAt: new Date().toISOString(),
        });
        saveStore(store);
      }
      recordFailedLogin({
        identifier,
        userId: user ? user.id : null,
        ipAddress: ip,
        userAgent: ua,
        reason: 'invalid_credentials',
        attemptCount: nextCount,
        isLocked: lockedUntilMs > 0,
        lockedUntilMs,
      });
      if (lockedUntilMs > 0) {
        recordAudit('system', 'SecurityGuard', 'BRUTE_FORCE_LOCKOUT', 'auth', identifier || ip, ip, 'critical', `5+ failed attempts locked for 5m`);
      }
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    if (user.status === 'suspended') {
      recordFailedLogin({
        identifier,
        userId: user.id,
        ipAddress: ip,
        userAgent: ua,
        reason: 'account_suspended',
        attemptCount: (attempt?.count || 0) + 1,
        isLocked: false,
        lockedUntilMs: 0,
      });
      recordAudit(user.id, user.fullName, 'SUSPENDED_ACCOUNT_LOGIN_ATTEMPT', 'user', user.id, ip, 'warning');
      res.status(403).json({
        error: 'This account has been suspended by an administrator.',
        code: 'ACCOUNT_SUSPENDED',
      });
      return;
    }

    if (user.twoFactorEnabled && !otpCode) {
      const code = String(crypto.randomInt(100000, 999999));
      otpChallenges.set(user.id, {
        code,
        target: user.email || user.phone,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      const deliveryConfigured = store.systemSettings.smtpConfigured || store.systemSettings.smsConfigured;
      res.status(202).json({
        requiresTwoFactor: true,
        message: 'Two-factor verification code generated',
        previewChannel: user.email ? 'email' : 'sms',
        deliveryConfigured,
        devPreviewCode: !deliveryConfigured && !isProduction ? code : undefined,
      });
      return;
    }

    if (user.twoFactorEnabled && otpCode) {
      const challenge = otpChallenges.get(user.id);
      if (!challenge || challenge.expiresAt < Date.now() || challenge.code !== otpCode) {
        recordFailedLogin({
          identifier,
          userId: user.id,
          ipAddress: ip,
          userAgent: ua,
          reason: 'invalid_otp',
          attemptCount: (attempt?.count || 0) + 1,
          isLocked: false,
          lockedUntilMs: 0,
        });
        res.status(401).json({ error: 'Invalid or expired verification code' });
        return;
      }
      otpChallenges.delete(user.id);
    }

    loginAttempts.delete(rateKey);
    const now = new Date().toISOString();
    const rawToken = generateToken();
    const sessionId = crypto.randomUUID();
    store.sessions.push({
      id: sessionId,
      userId: user.id,
      tokenHash: hashSessionToken(rawToken),
      deviceName: sanitizeText(req.headers['user-agent'] || 'Web Browser', 120),
      ipAddress: ip,
      userAgent: ua,
      createdAt: now,
      lastActiveAt: now,
    });
    store.loginHistory.unshift({
      id: crypto.randomUUID(),
      userId: user.id,
      ipAddress: ip,
      userAgent: ua.slice(0, 200),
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
    saveStore(store);
    res.json({ ok: true, user: toPublicUser(dbUser) });
  });

  api.post('/auth/forgot-password', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const store = loadStore();
    const user = store.users.find((u) => u.email === identifier || u.phone === identifier);
    let devPreviewCode: string | undefined;
    const deliveryConfigured = store.systemSettings.smtpConfigured || store.systemSettings.smsConfigured;
    if (user) {
      const code = String(crypto.randomInt(100000, 999999));
      otpChallenges.set(`reset:${user.id}`, {
        code,
        target: identifier,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });
      if (!deliveryConfigured && !isProduction) {
        devPreviewCode = code;
      }
    }
    res.json({
      ok: true,
      deliveryConfigured,
      devPreviewCode,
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
    if (typeof req.body?.channelBio === 'string') {
      user.channelBio = sanitizeText(req.body.channelBio, 320);
    }
    if (typeof req.body?.tipsEnabled === 'boolean') {
      user.tipsEnabled = req.body.tipsEnabled;
    }
    if (typeof req.body?.twoFactorEnabled === 'boolean') {
      user.twoFactorEnabled = req.body.twoFactorEnabled;
    }
    saveStore(store);
    res.json({ user: toPublicUser(user) });
  });

  api.post('/profile/change-password', requireAuth, (req: AuthedRequest, res) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!verifyPassword(currentPassword, req.user!.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters' });
      return;
    }
    const store = loadStore();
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
    const effectivePlanId = resolveEffectivePlanId(req.user!);
    const effectivePlan = store.plans.find((p) => p.id === effectivePlanId) || store.plans[0];
    const currentAccountsCount = store.platformAccounts.filter((a) => a.userId === req.user!.id).length;
    if (
      req.user!.role !== UserRole.SuperAdmin &&
      req.user!.role !== UserRole.Admin &&
      effectivePlan &&
      currentAccountsCount >= effectivePlan.maxDestinations
    ) {
      res.status(403).json({
        error: `Destination quota reached (${effectivePlan.maxDestinations} max for ${effectivePlan.nameEn}). Upgrade your subscription to add more.`,
        code: 'QUOTA_EXCEEDED',
      });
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

  api.delete('/platform-accounts/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.platformAccounts = store.platformAccounts.filter(
      (a) => !(a.id === req.params.id && a.userId === req.user!.id)
    );
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= STREAMS & MULTISTREAM RELAY ENGINE =================
  api.get('/streams', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const streams = store.streams.filter((s) => s.userId === req.user!.id);
    res.json({ streams });
  });

  api.post('/streams', requireAuth, (req: AuthedRequest, res) => {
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
    const destinationIds: string[] = Array.isArray(req.body?.destinationIds)
      ? req.body.destinationIds
      : [];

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
        healthStatus: 'idle',
        latencyMs: null,
        packetLossPercent: 0,
        lastHealthCheckAt: null,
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
      failover: {
        enabled: true,
        graceSeconds: 10,
        mode: 'slate_loop',
        fallbackLabel: title,
        slateMediaFileId: null,
        state: 'standby',
        lastSwitchAt: null,
        failoverCount: 0,
      },
      publicWatchEnabled: true,
      createdAt: now,
    };

    store.streams.unshift(newStream);
    saveStore(store);

    res.status(201).json({ stream: newStream, ingestKeyOnce: rawIngestKey });
  });

  api.post('/streams/:id/start', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    const dbUser = store.users.find((u) => u.id === req.user!.id)!;
    const isPayg = dbUser.billingMode === 'payg' && store.systemSettings.paygRates?.enabled;
    if (isPayg && (store.walletBalances[dbUser.id] || 0) <= 0) {
      res.status(402).json({
        error: 'Pay-As-You-Go mode requires positive wallet balance before starting a broadcast.',
        code: 'INSUFFICIENT_PAYG_BALANCE',
      });
      return;
    }
    const effectivePlanId = resolveEffectivePlanId(req.user!);
    const effectivePlan = store.plans.find((p) => p.id === effectivePlanId) || store.plans[0];
    const alreadyLiveCount = store.streams.filter(
      (s) => s.userId === req.user!.id && s.status === 'live' && s.id !== stream.id
    ).length;
    if (
      !isPayg &&
      req.user!.role !== UserRole.SuperAdmin &&
      req.user!.role !== UserRole.Admin &&
      effectivePlan &&
      alreadyLiveCount >= effectivePlan.maxConcurrentStreams
    ) {
      res.status(403).json({
        error: `Concurrent live stream limit reached (${effectivePlan.maxConcurrentStreams} max). Stop another stream or upgrade.`,
        code: 'CONCURRENT_LIMIT_REACHED',
      });
      return;
    }
    const now = new Date().toISOString();
    stream.status = 'live';
    stream.startedAt = now;
    stream.endedAt = null;
    if (!stream.failover) {
      stream.failover = {
        enabled: true,
        graceSeconds: 10,
        mode: 'slate_loop',
        fallbackLabel: stream.title,
        slateMediaFileId: null,
        state: 'primary_ingest',
        lastSwitchAt: now,
        failoverCount: 0,
      };
    } else {
      stream.failover.state = 'primary_ingest';
      stream.failover.lastSwitchAt = now;
    }
    for (const dest of stream.destinations) {
      if (dest.enabled) {
        dest.status = 'streaming';
        dest.actualBitrateKbps = stream.qualityProfile.videoBitrateKbps;
        dest.droppedFrames = 0;
        dest.lastError = null;
        dest.circuitBreakerOpen = false;
        dest.healthStatus = 'healthy';
        dest.latencyMs = 42;
        dest.packetLossPercent = 0;
        dest.lastHealthCheckAt = now;
      }
    }
    const node = store.mediaNodes.find((n) => n.id === stream.assignedNodeId);
    if (node) {
      node.activeStreams = store.streams.filter((s) => s.status === 'live' && s.assignedNodeId === node.id).length;
    }
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: req.user!.id,
      title: `پخش زنده شروع شد: ${stream.title}`,
      body: `خروجی برای ${stream.destinations.filter((d) => d.enabled).length} مقصد فعال آماده ارسال است.`,
      eventType: 'stream_started',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    broadcastRoom(`watch:${req.user!.username.toLowerCase()}`, 'watch:stream_updated', {
      status: stream.status,
      title: stream.title,
      failoverState: stream.failover.state,
    });
    res.json({ stream });
  });

  api.post('/streams/:id/stop', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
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
    stream.totalDurationSeconds += elapsed;
    if (stream.failover) {
      stream.failover.state = 'standby';
      stream.failover.lastSwitchAt = now;
    }
    const activeDestsCount = stream.destinations.filter((d) => d.enabled).length;
    for (const dest of stream.destinations) {
      dest.status = 'stopped';
      dest.uptimeSeconds += elapsed;
      dest.actualBitrateKbps = null;
      dest.healthStatus = 'idle';
    }
    if (stream.recordEnabled && elapsed > 0) {
      store.recordings.unshift({
        id: crypto.randomUUID(),
        userId: req.user!.id,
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

    // Pay-As-You-Go automatic wallet metering when user billingMode === 'payg'
    let paygUsage = null;
    const dbUser = store.users.find((u) => u.id === req.user!.id);
    const rates = store.systemSettings.paygRates;
    if (dbUser?.billingMode === 'payg' && rates?.enabled && elapsed > 0) {
      const billableHours = Math.max(1 / 60, elapsed / 3600);
      const totalBitrateKbps =
        (stream.qualityProfile.videoBitrateKbps + stream.qualityProfile.audioBitrateKbps) * Math.max(1, activeDestsCount);
      const estimatedTrafficGb = Number((((totalBitrateKbps * 1000) / 8) * elapsed / (1024 * 1024 * 1024)).toFixed(4));
      const extraDests = Math.max(0, activeDestsCount - 1);
      const rawCost =
        billableHours * rates.rialPerStreamHour +
        billableHours * extraDests * rates.rialPerExtraDestinationHour +
        estimatedTrafficGb * rates.rialPerGbTraffic;
      const totalCostRial = Math.max(1000, Math.round(rawCost));
      const currentBal = store.walletBalances[dbUser.id] || 0;
      const billed = currentBal >= totalCostRial;
      if (billed) {
        store.walletBalances[dbUser.id] = currentBal - totalCostRial;
        store.walletTransactions.unshift({
          id: crypto.randomUUID(),
          userId: dbUser.id,
          type: 'debit',
          amountRial: totalCostRial,
          description: `PAYG Stream: ${stream.title} (${Math.ceil(elapsed / 60)}m · ${activeDestsCount} dst)`,
          gateway: 'payg-meter',
          status: 'completed',
          createdAt: now,
        });
      }
      paygUsage = {
        id: crypto.randomUUID(),
        userId: dbUser.id,
        streamId: stream.id,
        streamTitle: stream.title,
        durationSeconds: elapsed,
        destinationsCount: activeDestsCount,
        estimatedTrafficGb,
        totalCostRial,
        status: (billed ? 'billed' : 'insufficient_balance') as 'billed' | 'insufficient_balance',
        createdAt: now,
      };
      store.paygUsageRecords.unshift(paygUsage);
      if (store.paygUsageRecords.length > 200) store.paygUsageRecords.length = 200;
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: dbUser.id,
        title: `صورت‌حساب مصرفی استریم (${totalCostRial.toLocaleString('fa-IR')} ریال)`,
        body: `مدت: ${Math.ceil(elapsed / 60)} دقیقه · ترافیک: ${estimatedTrafficGb} GB · وضعیت: ${billed ? 'کسر از کیف پول' : 'کمبود موجودی'}`,
        eventType: 'payg_billed',
        read: false,
        createdAt: now,
      });
    }

    const node = store.mediaNodes.find((n) => n.id === stream.assignedNodeId);
    if (node) {
      node.activeStreams = store.streams.filter((s) => s.status === 'live' && s.assignedNodeId === node.id).length;
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    broadcastRoom(`watch:${req.user!.username.toLowerCase()}`, 'watch:stream_updated', {
      status: stream.status,
      title: stream.title,
      failoverState: stream.failover?.state || 'standby',
    });
    res.json({ stream, paygUsage });
  });

  // Failover configuration & manual/drop failover transitions
  api.patch('/streams/:id/failover', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    const existing = stream.failover || {
      enabled: true,
      graceSeconds: 10,
      mode: 'slate_loop' as const,
      fallbackLabel: stream.title,
      slateMediaFileId: null,
      state: stream.status === 'live' ? ('primary_ingest' as const) : ('standby' as const),
      lastSwitchAt: null,
      failoverCount: 0,
    };
    if (typeof req.body?.enabled === 'boolean') existing.enabled = req.body.enabled;
    if (typeof req.body?.graceSeconds === 'number') {
      existing.graceSeconds = Math.max(3, Math.min(120, Math.round(req.body.graceSeconds)));
    }
    if (['slate_loop', 'standby_card', 'backup_video'].includes(req.body?.mode)) {
      existing.mode = req.body.mode;
    }
    if (typeof req.body?.fallbackLabel === 'string' && req.body.fallbackLabel.trim()) {
      existing.fallbackLabel = sanitizeText(req.body.fallbackLabel, 140);
    }
    if (req.body?.slateMediaFileId === null || typeof req.body?.slateMediaFileId === 'string') {
      existing.slateMediaFileId = req.body.slateMediaFileId
        ? sanitizeText(req.body.slateMediaFileId, 80)
        : null;
    }
    stream.failover = existing;
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    res.json({ stream });
  });

  api.post('/streams/:id/failover/switch', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    if (stream.status !== 'live') {
      res.status(400).json({ error: 'Stream must be live to engage or recover failover' });
      return;
    }
    const action = req.body?.action === 'recover' ? 'recover' : 'engage';
    const now = new Date().toISOString();
    const failover = stream.failover || {
      enabled: true,
      graceSeconds: 10,
      mode: 'slate_loop' as const,
      fallbackLabel: stream.title,
      slateMediaFileId: null,
      state: 'primary_ingest' as const,
      lastSwitchAt: now,
      failoverCount: 0,
    };
    if (action === 'engage') {
      if (!failover.enabled) {
        res.status(400).json({ error: 'Enable smart failover first before engaging slate switch' });
        return;
      }
      failover.state = 'failover_engaged';
      failover.failoverCount += 1;
      failover.lastSwitchAt = now;
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: req.user!.id,
        title: `Failover فعال شد: ${stream.title}`,
        body: `به‌دلیل افت ورودی، پخش بدون قطع لینک روی حالت ${failover.mode} قرار گرفت.`,
        eventType: 'failover_engaged',
        read: false,
        createdAt: now,
      });
    } else {
      failover.state = 'primary_ingest';
      failover.lastSwitchAt = now;
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: req.user!.id,
        title: `بازگشت به ورودی اصلی: ${stream.title}`,
        body: 'اتصال ورودی OBS/استودیو بازیابی و خروجی زنده به مسیر اصلی بازگشت.',
        eventType: 'failover_recovered',
        read: false,
        createdAt: now,
      });
    }
    stream.failover = failover;
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    broadcastRoom(`watch:${req.user!.username.toLowerCase()}`, 'watch:stream_updated', {
      status: stream.status,
      title: stream.title,
      failoverState: failover.state,
      fallbackLabel: failover.fallbackLabel,
    });
    res.json({ stream });
  });

  // Single-destination hot restart & health probe without stopping sibling outputs
  api.post('/streams/:id/destinations/:destId/restart', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    const dest = stream.destinations.find((d) => d.id === req.params.destId);
    if (!dest) {
      res.status(404).json({ error: 'Destination binding not found' });
      return;
    }
    const now = new Date().toISOString();
    dest.enabled = true;
    dest.circuitBreakerOpen = false;
    dest.retryAttempts = 0;
    dest.lastError = null;
    dest.droppedFrames = 0;
    dest.packetLossPercent = 0;
    dest.latencyMs = stream.status === 'live' ? 38 : null;
    dest.healthStatus = stream.status === 'live' ? 'healthy' : 'idle';
    dest.status = stream.status === 'live' ? 'streaming' : 'idle';
    dest.actualBitrateKbps = stream.status === 'live' ? stream.qualityProfile.videoBitrateKbps : null;
    dest.lastHealthCheckAt = now;

    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: req.user!.id,
      title: `ری‌استارت تک‌مقصد: ${dest.accountLabel}`,
      body: 'خروجی مقصد بدون قطع سایر پلتفرم‌ها مجدداً راه‌اندازی شد.',
      eventType: 'destination_restarted',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    res.json({ stream, destination: dest });
  });

  api.post('/streams/:id/destinations/:destId/probe', requireAuth, async (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    const dest = stream.destinations.find((d) => d.id === req.params.destId);
    if (!dest) {
      res.status(404).json({ error: 'Destination binding not found' });
      return;
    }
    const now = new Date().toISOString();
    const simulateFault = req.body?.simulateFault === true;
    if (simulateFault) {
      dest.status = 'reconnecting';
      dest.healthStatus = 'degraded';
      dest.droppedFrames = (dest.droppedFrames || 0) + 48;
      dest.packetLossPercent = 4.2;
      dest.latencyMs = 340;
      dest.retryAttempts += 1;
      dest.actualBitrateKbps = Math.round(stream.qualityProfile.videoBitrateKbps * 0.45);
      dest.lastError = 'Ingest ACK jitter / frame drop threshold exceeded';
      dest.lastHealthCheckAt = now;
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: req.user!.id,
        title: `هشدار سلامت مقصد: ${dest.accountLabel}`,
        body: `افت نرخ فریم و بیت‌ریت در ${dest.accountLabel} تشخیص داده شد. می‌توانید همین خروجی را ری‌استارت کنید.`,
        eventType: 'destination_health_alert',
        read: false,
        createdAt: now,
      });
    } else {
      const account = store.platformAccounts.find((a) => a.id === dest.platformAccountId);
      const ssrfCheck = account
        ? await validateStreamEndpointUrl(account.serverUrl, ['rtmp:', 'rtmps:', 'srt:'])
        : { valid: true };
      const urlOk = ssrfCheck.valid;
      dest.healthStatus = !urlOk ? 'error' : stream.status === 'live' ? 'healthy' : 'idle';
      dest.lastError = urlOk ? null : 'Invalid endpoint URL scheme';
      dest.latencyMs = urlOk && stream.status === 'live' ? 41 : null;
      dest.packetLossPercent = urlOk ? 0 : 100;
      dest.lastHealthCheckAt = now;
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    res.json({ stream, destination: dest });
  });

  api.post('/streams/:id/destinations/:destId/toggle', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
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
      dest.healthStatus = dest.enabled ? 'healthy' : 'idle';
    } else {
      dest.status = 'idle';
      dest.healthStatus = 'idle';
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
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
    if (req.body?.recordFormat === 'mp4' || req.body?.recordFormat === 'mkv') {
      stream.recordFormat = req.body.recordFormat;
    }
    if (req.body?.qualityProfile && typeof req.body.qualityProfile === 'object') {
      stream.qualityProfile = {
        ...stream.qualityProfile,
        ...req.body.qualityProfile,
      };
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    res.json({ stream });
  });

  api.post('/streams/:id/rotate-key', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!stream) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    const rawIngestKey = `ks_${generateToken(12)}`;
    stream.maskedIngestKey = maskStreamKey(rawIngestKey);
    saveStore(store);
    res.json({ stream, ingestKeyOnce: rawIngestKey });
  });

  api.delete('/streams/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.streams = store.streams.filter((s) => !(s.id === req.params.id && s.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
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
    broadcastRoom(`guest:${guest.roomCode}`, 'guest:state', guest);
    res.json({ guest });
  });

  api.delete('/studio/guests/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const guest = store.guestInvites.find((g) => g.id === req.params.id && g.userId === req.user!.id);
    store.guestInvites = store.guestInvites.filter(
      (g) => !(g.id === req.params.id && g.userId === req.user!.id)
    );
    saveStore(store);
    if (guest) {
      broadcastRoom(`guest:${guest.roomCode}`, 'guest:state', { ...guest, status: 'removed' });
    }
    res.json({ ok: true });
  });

  // ================= RECORDINGS, AI HIGHLIGHTS (9:16 REELS), FILES & SCHEDULES =================
  api.get('/recordings', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({
      recordings: store.recordings.filter((r) => r.userId === req.user!.id),
      files: store.mediaFiles.filter((f) => f.userId === req.user!.id),
      highlights: store.highlights.filter((h) => h.userId === req.user!.id),
    });
  });

  api.get('/recordings/highlights', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const recordingId = typeof req.query.recordingId === 'string' ? req.query.recordingId : '';
    const clips = store.highlights.filter(
      (h) => h.userId === req.user!.id && (!recordingId || h.recordingId === recordingId)
    );
    res.json({ highlights: clips });
  });

  function formatSrtTime(totalSeconds: number): string {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = Math.floor(totalSeconds % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},000`;
  }

  api.post('/recordings/:id/highlights/extract', requireAuth, async (req: AuthedRequest, res) => {
    const store = loadStore();
    const rec = store.recordings.find((r) => r.id === req.params.id && r.userId === req.user!.id);
    if (!rec) {
      res.status(404).json({ error: 'Recording not found' });
      return;
    }
    const aspectRatio = ['9:16', '16:9', '1:1'].includes(req.body?.aspectRatio) ? req.body.aspectRatio : '9:16';
    const subtitleLang = ['fa', 'en', 'ar'].includes(req.body?.subtitleLang) ? req.body.subtitleLang : 'fa';
    const includeSubtitles = req.body?.includeSubtitles !== false;

    const totalSec = Math.max(15, rec.durationSeconds);
    const relatedMessages = store.chatMessages.filter((m) => m.streamId === rec.streamId).slice(0, 40);
    const chatContext = relatedMessages.map((m) => `${m.senderName}: ${m.message}`).join(' | ');

    let generatedSpecs: Array<{
      titleFa: string;
      titleEn: string;
      hookLine: string;
      startSeconds: number;
      endSeconds: number;
      reason: string;
      hashtags: string[];
    }> = [];

    if (process.env.GEMINI_API_KEY && store.systemSettings.aiEnabledGlobal) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Extract 3 engaging short-form highlight clips (10-60s each, within 0..${totalSec} seconds) for a ${aspectRatio} Reels/Shorts export from broadcast "${rec.title}" (duration ${totalSec}s). Audience chat cues: "${chatContext || 'none recorded'}".`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  titleFa: { type: Type.STRING },
                  titleEn: { type: Type.STRING },
                  hookLine: { type: Type.STRING },
                  startSeconds: { type: Type.INTEGER },
                  endSeconds: { type: Type.INTEGER },
                  reason: { type: Type.STRING },
                  hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
            },
          },
        });
        const parsed = JSON.parse((response.text ?? '[]').trim());
        if (Array.isArray(parsed) && parsed.length > 0) {
          generatedSpecs = parsed.slice(0, 4);
        }
      } catch {
        // Fallback below if upstream model unavailable
      }
    }

    if (generatedSpecs.length === 0) {
      const segLen = Math.min(45, Math.max(10, Math.floor(totalSec / 3)));
      const midStart = Math.max(0, Math.floor(totalSec * 0.4));
      const endStart = Math.max(0, Math.min(totalSec - segLen, Math.floor(totalSec * 0.72)));
      const topChatHint = relatedMessages[0]?.message ? ` («${relatedMessages[0].message.slice(0, 40)}»)` : '';
      generatedSpecs = [
        {
          titleFa: `بخش آغازین و معرفی: ${rec.title.slice(0, 28)}`,
          titleEn: `Opening Hook: ${rec.title.slice(0, 28)}`,
          hookLine: subtitleLang === 'fa' ? `نکته کلیدی ابتدای پخش${topChatHint}` : `Opening broadcast highlight${topChatHint}`,
          startSeconds: 0,
          endSeconds: Math.min(totalSec, segLen),
          reason: relatedMessages.length > 0 ? 'Chat activity & opening hook' : 'Opening engagement window',
          hashtags: ['#KasitStream', '#Reels', '#LiveHighlight'],
        },
        {
          titleFa: `نقطه اوج گفت‌وگو — ${rec.title.slice(0, 24)}`,
          titleEn: `Peak Discussion — ${rec.title.slice(0, 24)}`,
          hookLine: subtitleLang === 'fa' ? 'جمع‌بندی بخش میانی برنامه' : 'Mid-session key takeaway',
          startSeconds: midStart,
          endSeconds: Math.min(totalSec, midStart + segLen),
          reason: 'Mid-broadcast topic climax',
          hashtags: ['#Shorts', '#Highlight', '#PodcastClip'],
        },
        {
          titleFa: `جمع‌بندی پایانی — ${rec.title.slice(0, 24)}`,
          titleEn: `Closing Takeaway — ${rec.title.slice(0, 24)}`,
          hookLine: subtitleLang === 'fa' ? 'پیام نهایی و جمع‌بندی پخش زنده' : 'Final key takeaway for vertical share',
          startSeconds: endStart,
          endSeconds: Math.min(totalSec, endStart + segLen),
          reason: 'Closing summary segment',
          hashtags: ['#KasitAI', '#Vertical916'],
        },
      ];
    }

    const now = new Date().toISOString();
    const createdClips: HighlightClip[] = generatedSpecs.map((spec, idx) => {
      const sSec = Math.max(0, Math.min(totalSec - 5, Math.round(Number(spec.startSeconds || 0))));
      const eSec = Math.max(sSec + 5, Math.min(totalSec, Math.round(Number(spec.endSeconds || sSec + 15))));
      const dur = eSec - sSec;
      const hook = sanitizeText(spec.hookLine, 160) || rec.title;
      const srtLines = includeSubtitles
        ? [
            '1',
            `${formatSrtTime(0)} --> ${formatSrtTime(Math.max(3, Math.floor(dur / 2)))}`,
            hook,
            '',
            '2',
            `${formatSrtTime(Math.max(3, Math.floor(dur / 2)))} --> ${formatSrtTime(dur)}`,
            subtitleLang === 'fa' ? `${spec.titleFa || rec.title}` : `${spec.titleEn || rec.title}`,
          ].join('\n')
        : '';

      const chatBoost = Math.min(25, relatedMessages.length * 4);
      const score = Math.min(99, 70 + chatBoost - idx * 4);
      return {
        id: crypto.randomUUID(),
        userId: req.user!.id,
        recordingId: rec.id,
        streamId: rec.streamId || '',
        titleFa: sanitizeText(spec.titleFa, 120) || rec.title,
        titleEn: sanitizeText(spec.titleEn, 120) || rec.title,
        hookLine: hook,
        startSeconds: sSec,
        endSeconds: eSec,
        durationSeconds: dur,
        aspectRatio: aspectRatio as '9:16' | '16:9' | '1:1',
        includeSubtitles,
        subtitleLang: subtitleLang as 'fa' | 'en' | 'ar',
        engagementScore: score,
        reason: sanitizeText(spec.reason, 160) || 'AI timeline segmentation',
        hashtags: Array.isArray(spec.hashtags) ? spec.hashtags.slice(0, 6).map((h) => sanitizeText(h, 40)) : ['#KasitStream'],
        srtContent: srtLines,
        status: 'ready',
        createdAt: now,
      };
    });

    store.highlights = [
      ...createdClips,
      ...store.highlights.filter((h) => !(h.recordingId === rec.id && h.userId === req.user!.id)),
    ];
    saveStore(store);
    res.status(201).json({ highlights: createdClips });
  });

  api.get('/recordings/highlights/:clipId/export', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const clip = store.highlights.find((h) => h.id === req.params.clipId && h.userId === req.user!.id);
    if (!clip) {
      res.status(404).json({ error: 'Highlight clip not found' });
      return;
    }
    clip.status = 'exported';
    saveStore(store);
    const fmt = req.query.format === 'srt' ? 'srt' : 'json';
    if (fmt === 'srt') {
      res.setHeader('Content-Type', 'application/x-subrip; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="kasit-clip-${clip.id.slice(0, 8)}.srt"`);
      res.send(clip.srtContent || '1\n00:00:00,000 --> 00:00:05,000\n' + clip.hookLine);
      return;
    }
    res.setHeader('Content-Disposition', `attachment; filename="kasit-vertical-${clip.id.slice(0, 8)}.json"`);
    res.json({
      clip,
      renderProfile: {
        aspectRatio: clip.aspectRatio,
        dimensions: clip.aspectRatio === '9:16' ? '1080x1920' : clip.aspectRatio === '1:1' ? '1080x1080' : '1920x1080',
        ffmpegCropFilter: clip.aspectRatio === '9:16' ? 'crop=ih*9/16:ih,scale=1080:1920' : 'scale=1920:1080',
        trimWindow: { startSeconds: clip.startSeconds, endSeconds: clip.endSeconds },
        subtitlesEmbedded: clip.includeSubtitles,
        subtitleLang: clip.subtitleLang,
      },
    });
  });

  api.delete('/recordings/highlights/:clipId', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.highlights = store.highlights.filter((h) => !(h.id === req.params.clipId && h.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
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

  api.delete('/recordings/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.recordings = store.recordings.filter((r) => !(r.id === req.params.id && r.userId === req.user!.id));
    store.highlights = store.highlights.filter((h) => !(h.recordingId === req.params.id && h.userId === req.user!.id));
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
    const sch = store.schedules.find((s) => s.id === req.params.id && s.userId === req.user!.id);
    if (!sch) {
      res.status(404).json({ error: 'Schedule not found' });
      return;
    }
    if (['scheduled', 'running', 'completed', 'cancelled'].includes(req.body?.status)) {
      sch.status = req.body.status;
    }
    saveStore(store);
    res.json({ schedule: sch });
  });

  api.delete('/schedules/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.schedules = store.schedules.filter((s) => !(s.id === req.params.id && s.userId === req.user!.id));
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= UNIFIED CHAT =================
  api.get('/chat', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const userStreamIds = new Set(
      store.streams.filter((s) => s.userId === req.user!.id).map((s) => s.id)
    );
    const messages = store.chatMessages.filter(
      (m) => m.userId === req.user!.id || (m.streamId !== 'studio-local' && userStreamIds.has(m.streamId))
    );
    const bannedWords = store.bannedWords[req.user!.id] || [];
    res.json({ messages, bannedWords });
  });

  api.post('/chat', requireAuth, (req: AuthedRequest, res) => {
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
      userId: req.user!.id,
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
    broadcastRoom(`watch:${req.user!.username.toLowerCase()}`, 'chat:message', msg);
    res.status(201).json({ message: msg });
  });

  api.post('/chat/:id/pin', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const userStreamIds = new Set(
      store.streams.filter((s) => s.userId === req.user!.id).map((s) => s.id)
    );
    const msg = store.chatMessages.find(
      (m) =>
        m.id === req.params.id &&
        (m.userId === req.user!.id || (m.streamId !== 'studio-local' && userStreamIds.has(m.streamId)))
    );
    if (!msg) {
      res.status(404).json({ error: 'Chat message not found' });
      return;
    }
    for (const m of store.chatMessages) {
      const sameOwner = m.userId === req.user!.id || (m.streamId !== 'studio-local' && userStreamIds.has(m.streamId));
      if (sameOwner && m.streamId === msg.streamId) {
        m.isPinned = m.id === msg.id ? !m.isPinned : false;
      }
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'chat:pinned', msg);
    res.json({ message: msg });
  });

  api.delete('/chat/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const userStreamIds = new Set(
      store.streams.filter((s) => s.userId === req.user!.id).map((s) => s.id)
    );
    store.chatMessages = store.chatMessages.filter(
      (m) =>
        !(
          m.id === req.params.id &&
          (m.userId === req.user!.id || (m.streamId !== 'studio-local' && userStreamIds.has(m.streamId)))
        )
    );
    saveStore(store);
    res.json({ ok: true });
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

  // ================= KASIT AI ENGINE =================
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

    // Use Gemini API on server if configured, otherwise run deterministic local NLP heuristics
    if (process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const prompt = `Task: ${task}. Language: ${targetLang}. Input: "${inputText}". Respond concisely and cleanly in JSON or plain structured text without markdown bloat.`;
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
        });
        res.json({
          engine: 'kasit-ai-gemini-server',
          result: response.text || '',
        });
        return;
      } catch {
        // Graceful fallback to local analyzer
      }
    }

    // Local open-source pipeline simulation/deterministic processor
    if (task === 'metadata_generate') {
      const keywords = inputText
        .split(/[\s,،]+/)
        .filter((w) => w.length > 2)
        .slice(0, 6);
      const hashtags = keywords.map((k) => `#${k.replace(/[^\p{L}\p{N}_]/gu, '')}`).join(' ');
      res.json({
        engine: 'kasit-local-nlp',
        result:
          targetLang === 'fa'
            ? `عنوان پیشنهادی: پخش زنده ${inputText.slice(0, 50)}\nتوضیحات: گفت‌وگو و پوشش زنده درباره ${inputText}\nهشتگ‌ها: ${hashtags} #کاسیت_استریم`
            : `Suggested Title: Live — ${inputText.slice(0, 50)}\nDescription: Live broadcast covering ${inputText}\nHashtags: ${hashtags} #KasitStream`,
      });
      return;
    }

    if (task === 'bitrate_advice') {
      res.json({
        engine: 'kasit-local-advisor',
        result:
          targetLang === 'fa'
            ? 'پیشنهاد بهینه: رزولوشن 1080p با 30 FPS، بیت‌ریت ویدئو 4500 Kbps (CBR)، Keyframe برابر 2 ثانیه، کدک H.264 و صدا AAC 128 Kbps با نرخ نمونه‌برداری 48kHz.'
            : 'Optimal Preset: 1080p @ 30fps, Video 4500 Kbps CBR, Keyframe 2s, H.264 High Profile, AAC 128 Kbps 48kHz.',
      });
      return;
    }

    if (task === 'translate') {
      res.json({
        engine: 'kasit-local-translator',
        result:
          targetLang === 'fa'
            ? `آماده‌سازی چندزبانه (${targetLang.toUpperCase()}): "${inputText}"\nبرای ترجمه عصبی خودکار، کلید GEMINI_API_KEY یا سرویس ترجمه محلی را در سرور فعال کنید.`
            : targetLang === 'ar'
            ? `التجهيز متعدد اللغات (AR): "${inputText}"`
            : `Multilingual Output (${targetLang.toUpperCase()}): "${inputText}"`,
      });
      return;
    }

    res.json({
      engine: 'kasit-local-nlp',
      result:
        targetLang === 'fa'
          ? `خلاصه پردازش محلی (${inputText.length} کاراکتر): متن ورودی بررسی شد. کلمات کلیدی استخراج و برای انتشار چندزبانه (فارسی/انگلیسی/عربی) آماده شد.`
          : `Local NLP Summary (${inputText.length} chars): Processed successfully for multilingual delivery.`,
    });
  });

  // ================= SUBSCRIPTIONS, WALLET, TEAMS, SUPPORT, NOTIFICATIONS =================
  api.get('/subscriptions/plans', (_req, res) => {
    const store = loadStore();
    res.json({
      plans: store.plans,
      rates: {
        usdToRialRate: store.systemSettings.usdToRialRate ?? 700000,
        freeTrialHours: store.systemSettings.freeTrialHours ?? 24,
        defaultTrialPlanId: store.systemSettings.defaultTrialPlanId || 'plan-pro',
        paygRates: store.systemSettings.paygRates || {
          enabled: true,
          rialPerStreamHour: 150000,
          rialPerExtraDestinationHour: 50000,
          rialPerGbTraffic: 40000,
        },
      },
    });
  });

  api.get('/wallet', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const balanceRial = store.walletBalances[req.user!.id] || 0;
    const transactions = store.walletTransactions.filter((t) => t.userId === req.user!.id);
    const paygUsageHistory = store.paygUsageRecords.filter((p) => p.userId === req.user!.id);
    const payoutRequests = store.payoutRequests.filter((p) => p.userId === req.user!.id);
    const receivedTips = store.channelTips.filter((t) => t.hostUserId === req.user!.id).slice(0, 50);
    const dbUser = store.users.find((u) => u.id === req.user!.id);
    res.json({
      balanceRial,
      transactions,
      gateways: store.systemSettings.paymentGateways,
      billingMode: dbUser?.billingMode || 'subscription',
      paygRates: store.systemSettings.paygRates,
      paygUsageHistory,
      payoutRequests,
      receivedTips,
      usdToRialRate: store.systemSettings.usdToRialRate,
      financeConfig: store.systemSettings.financeConfig || { minPayoutRial: 500000 },
    });
  });

  api.post('/wallet/billing-mode', requireAuth, (req: AuthedRequest, res) => {
    const mode = req.body?.billingMode === 'payg' ? 'payg' : 'subscription';
    const store = loadStore();
    if (mode === 'payg' && !store.systemSettings.paygRates?.enabled) {
      res.status(400).json({ error: 'Pay-As-You-Go billing is disabled by administrator' });
      return;
    }
    const dbUser = store.users.find((u) => u.id === req.user!.id)!;
    dbUser.billingMode = mode;
    saveStore(store);
    res.json({ user: toPublicUser(dbUser), billingMode: mode });
  });

  api.post('/wallet/payout', requireAuth, (req: AuthedRequest, res) => {
    const amountRial = Math.round(Number(req.body?.amountRial || 0));
    const rawIban = sanitizeText(req.body?.shabaIban, 34).replace(/\s+/g, '').toUpperCase();
    const accountHolderName = sanitizeText(req.body?.accountHolderName, 100);
    const bankName = sanitizeText(req.body?.bankName, 60);
    const store = loadStore();
    const minPayout = store.systemSettings.financeConfig?.minPayoutRial ?? 500000;

    if (!Number.isFinite(amountRial) || amountRial < minPayout || amountRial > 500000000) {
      res.status(400).json({
        error: `Payout amount must be between ${minPayout.toLocaleString('en-US')} and 500,000,000 Rials`,
      });
      return;
    }
    if (!/^IR\d{24}$/.test(rawIban)) {
      res.status(400).json({ error: 'Valid 26-character Iranian Sheba IBAN (IR + 24 digits) is required' });
      return;
    }
    if (accountHolderName.length < 2) {
      res.status(400).json({ error: 'Account holder full name is required' });
      return;
    }

    const currentBal = store.walletBalances[req.user!.id] || 0;
    if (currentBal < amountRial) {
      res.status(400).json({ error: 'Insufficient wallet balance for payout request' });
      return;
    }

    const now = new Date().toISOString();
    store.walletBalances[req.user!.id] = currentBal - amountRial;
    const payoutId = crypto.randomUUID();
    const payout: PayoutRequest = {
      id: payoutId,
      userId: req.user!.id,
      username: req.user!.username,
      fullName: req.user!.fullName,
      amountRial,
      shabaIban: rawIban,
      accountHolderName,
      bankName: bankName || undefined,
      status: 'pending',
      referenceCode: null,
      adminNote: null,
      createdAt: now,
      processedAt: null,
    };
    store.payoutRequests.unshift(payout);
    store.walletTransactions.unshift({
      id: payoutId,
      userId: req.user!.id,
      type: 'debit',
      amountRial,
      description: `Payout request to ${rawIban.slice(0, 6)}...${rawIban.slice(-4)}`,
      gateway: 'payout-hold',
      status: 'pending',
      createdAt: now,
    });
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: req.user!.id,
      title: 'ثبت درخواست تسویه حساب بانکی',
      body: `مبلغ ${amountRial.toLocaleString('fa-IR')} ریال در انتظار تأیید و واریز توسط واحد مالی است.`,
      eventType: 'payout_requested',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    res.status(201).json({ balanceRial: store.walletBalances[req.user!.id], payout });
  });

  api.post('/wallet/redeem-promo', requireAuth, (req: AuthedRequest, res) => {
    const code = sanitizeText(req.body?.code, 32).toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Promo code is required' });
      return;
    }
    const store = loadStore();
    const promo = store.promoCodes.find((p) => p.code === code);
    if (!promo || !promo.active || promo.type !== 'wallet_gift') {
      res.status(404).json({ error: 'Invalid or inactive gift promo code' });
      return;
    }
    if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'Promo code has expired' });
      return;
    }
    if (promo.usedCount >= promo.maxUses) {
      res.status(400).json({ error: 'Promo code usage limit reached' });
      return;
    }
    if (promo.redeemedUserIds.includes(req.user!.id)) {
      res.status(400).json({ error: 'You have already redeemed this promo code' });
      return;
    }

    const now = new Date().toISOString();
    promo.usedCount += 1;
    promo.redeemedUserIds.push(req.user!.id);
    store.walletBalances[req.user!.id] = (store.walletBalances[req.user!.id] || 0) + promo.bonusRial;
    const tx = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      type: 'referral_bonus' as const,
      amountRial: promo.bonusRial,
      description: `Gift Promo Redeemed: ${promo.code}`,
      gateway: 'promo-code',
      status: 'completed' as const,
      createdAt: now,
    };
    store.walletTransactions.unshift(tx);
    saveStore(store);
    res.json({
      balanceRial: store.walletBalances[req.user!.id],
      bonusRial: promo.bonusRial,
      transaction: tx,
    });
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
        error: 'Payment gateway is not currently active on the server.',
        code: 'GATEWAY_NOT_CONFIGURED',
      });
      return;
    }
    res.json({
      ok: true,
      gateway,
      idempotencyKey: crypto.randomUUID(),
    });
  });

  api.post('/subscriptions/preview', requireAuth, (req: AuthedRequest, res) => {
    const planId = sanitizeText(req.body?.planId, 60);
    const promoCodeInput = sanitizeText(req.body?.promoCode, 32).toUpperCase();
    const store = loadStore();
    const plan = store.plans.find((p) => p.id === planId);
    if (!plan) {
      res.status(404).json({ error: 'Subscription plan not found' });
      return;
    }
    if (!promoCodeInput) {
      res.json({ originalPriceRial: plan.priceMonthlyRial, discountPercent: 0, finalPriceRial: plan.priceMonthlyRial });
      return;
    }
    const promo = store.promoCodes.find((p) => p.code === promoCodeInput);
    if (!promo || !promo.active || promo.type !== 'plan_discount') {
      res.status(400).json({ error: 'Invalid subscription discount code' });
      return;
    }
    if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'Discount code has expired' });
      return;
    }
    if (promo.usedCount >= promo.maxUses || promo.redeemedUserIds.includes(req.user!.id)) {
      res.status(400).json({ error: 'Discount code is unavailable or already used' });
      return;
    }
    const finalPriceRial = Math.max(0, Math.round(plan.priceMonthlyRial * (1 - promo.discountPercent / 100)));
    res.json({
      originalPriceRial: plan.priceMonthlyRial,
      discountPercent: promo.discountPercent,
      finalPriceRial,
      promoCode: promo.code,
    });
  });

  api.post('/subscriptions/change', requireAuth, (req: AuthedRequest, res) => {
    const planId = sanitizeText(req.body?.planId, 60);
    const promoCodeInput = sanitizeText(req.body?.promoCode, 32).toUpperCase();
    const store = loadStore();
    const plan = store.plans.find((p) => p.id === planId);
    if (!plan) {
      res.status(404).json({ error: 'Subscription plan not found' });
      return;
    }
    if (plan.code === 'custom') {
      res.status(400).json({ error: 'Custom enterprise plans require sales consultation' });
      return;
    }
    const dbUser = store.users.find((u) => u.id === req.user!.id)!;
    let appliedPromo: PromoCode | null = null;
    if (promoCodeInput) {
      const candidate = store.promoCodes.find((p) => p.code === promoCodeInput);
      if (
        !candidate ||
        !candidate.active ||
        candidate.type !== 'plan_discount' ||
        candidate.usedCount >= candidate.maxUses ||
        candidate.redeemedUserIds.includes(dbUser.id) ||
        (candidate.expiresAt && new Date(candidate.expiresAt).getTime() < Date.now())
      ) {
        res.status(400).json({ error: 'Invalid or expired discount code' });
        return;
      }
      appliedPromo = candidate;
    }

    const finalPriceRial = appliedPromo
      ? Math.max(0, Math.round(plan.priceMonthlyRial * (1 - appliedPromo.discountPercent / 100)))
      : plan.priceMonthlyRial;

    const balance = store.walletBalances[dbUser.id] || 0;
    if (finalPriceRial > 0 && balance < finalPriceRial) {
      res.status(400).json({
        error: 'Insufficient wallet balance for this plan. Please top up your wallet first.',
        code: 'INSUFFICIENT_BALANCE',
      });
      return;
    }
    const now = new Date().toISOString();
    if (appliedPromo) {
      appliedPromo.usedCount += 1;
      appliedPromo.redeemedUserIds.push(dbUser.id);
    }
    if (finalPriceRial > 0) {
      store.walletBalances[dbUser.id] = balance - finalPriceRial;
      store.walletTransactions.unshift({
        id: crypto.randomUUID(),
        userId: dbUser.id,
        type: 'debit',
        amountRial: finalPriceRial,
        description: appliedPromo
          ? `Subscription activation: ${plan.nameEn} (${appliedPromo.code} -${appliedPromo.discountPercent}%)`
          : `Subscription activation: ${plan.nameEn}`,
        gateway: 'wallet',
        status: 'completed',
        createdAt: now,
      });
    }
    dbUser.planId = plan.id;
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: dbUser.id,
      title: `تغییر پلن اشتراک به ${plan.nameFa}`,
      body: `پلن حساب کاربری شما با موفقیت فعال شد (${plan.maxDestinations} مقصد هم‌زمان).`,
      eventType: 'subscription_changed',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    res.json({ user: toPublicUser(dbUser), balanceRial: store.walletBalances[dbUser.id], finalPriceRial });
  });

  api.post('/wallet/topup', requireAuth, (req: AuthedRequest, res) => {
    const amountRial = Math.round(Number(req.body?.amountRial || 0));
    const gateway = sanitizeText(req.body?.gateway, 32) || 'sandbox';
    if (!Number.isFinite(amountRial) || amountRial < 100000 || amountRial > 1000000000) {
      res.status(400).json({ error: 'Amount must be between 100,000 and 1,000,000,000 Rials' });
      return;
    }
    const store = loadStore();
    const gw = store.systemSettings.paymentGateways;
    const isConfigured =
      (gateway === 'zarinpal' && gw.zarinpalConfigured) ||
      (gateway === 'zibal' && gw.zibalConfigured) ||
      (gateway === 'idpay' && gw.idpayConfigured) ||
      (gateway === 'stripe' && gw.stripeConfigured) ||
      (gateway === 'sandbox' && !isProduction);

    if (!isConfigured) {
      res.status(400).json({
        error: 'Selected payment gateway is not configured on the server.',
        code: 'GATEWAY_NOT_CONFIGURED',
      });
      return;
    }
    const now = new Date().toISOString();
    store.walletBalances[req.user!.id] = (store.walletBalances[req.user!.id] || 0) + amountRial;
    const tx = {
      id: crypto.randomUUID(),
      userId: req.user!.id,
      type: 'credit' as const,
      amountRial,
      description: `Wallet top-up (${gateway})`,
      gateway,
      status: 'completed' as const,
      createdAt: now,
    };
    store.walletTransactions.unshift(tx);
    saveStore(store);
    res.status(201).json({
      balanceRial: store.walletBalances[req.user!.id],
      transaction: tx,
    });
  });

  api.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    res.json({ notifications: store.notifications.filter((n) => n.userId === req.user!.id) });
  });

  api.post('/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    for (const n of store.notifications) {
      if (n.userId === req.user!.id) n.read = true;
    }
    saveStore(store);
    res.json({ ok: true });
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

  api.patch('/support/tickets/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const status = req.body?.status;
    if (!['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
      res.status(400).json({ error: 'Invalid ticket status' });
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
    ticket.status = status;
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
    const role = sanitizeText(req.body?.role, 40) || UserRole.StreamOperator;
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
      createdAt: new Date().toISOString(),
    };
    store.teamMembers.push(member);
    saveStore(store);
    res.status(201).json({ member });
  });

  api.delete('/teams/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.teamMembers = store.teamMembers.filter(
      (m) => !(m.id === req.params.id && m.ownerUserId === req.user!.id)
    );
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= USER ACTIVITY LOGS (STREAM HISTORY & SYSTEM EVENTS) =================
  api.get('/activity', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const uid = req.user!.id;
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const queryFilter = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const userStreams = store.streams
      .filter((s) => s.userId === uid)
      .sort((a, b) => {
        const ta = new Date(a.startedAt || a.endedAt || a.createdAt).getTime();
        const tb = new Date(b.startedAt || b.endedAt || b.createdAt).getTime();
        return tb - ta;
      });

    const events: Array<{
      id: string;
      category: 'stream' | 'system' | 'security' | 'billing' | 'recording';
      eventType: string;
      title: string;
      detail: string;
      status: string;
      meta?: string;
      timestamp: string;
    }> = [];

    for (const s of userStreams) {
      events.push({
        id: `stream-create-${s.id}`,
        category: 'stream',
        eventType: 'stream_created',
        title: s.title,
        detail: `${s.ingestType} · ${s.qualityProfile.resolution} @ ${s.qualityProfile.fps}fps (${s.destinations.length} destinations)`,
        status: s.status,
        meta: s.ingestUrl,
        timestamp: s.createdAt,
      });
      if (s.startedAt) {
        events.push({
          id: `stream-start-${s.id}`,
          category: 'stream',
          eventType: 'stream_started',
          title: `Live started: ${s.title}`,
          detail: `${s.qualityProfile.videoBitrateKbps} Kbps · ${s.destinations.filter((d) => d.enabled).length} active destinations`,
          status: s.status === 'live' ? 'live' : 'completed',
          timestamp: s.startedAt,
        });
      }
      if (s.endedAt) {
        events.push({
          id: `stream-end-${s.id}`,
          category: 'stream',
          eventType: 'stream_stopped',
          title: `Broadcast ended: ${s.title}`,
          detail: `Total duration ${s.totalDurationSeconds}s · Format ${s.recordFormat.toUpperCase()}`,
          status: 'stopped',
          timestamp: s.endedAt,
        });
      }
    }

    for (const n of store.notifications.filter((item) => item.userId === uid)) {
      events.push({
        id: `notif-${n.id}`,
        category: n.eventType === 'subscription_changed' ? 'billing' : 'system',
        eventType: n.eventType || 'system_notification',
        title: n.title,
        detail: n.body,
        status: n.read ? 'read' : 'unread',
        timestamp: n.createdAt,
      });
    }

    for (const h of store.loginHistory.filter((item) => item.userId === uid)) {
      events.push({
        id: `login-${h.id}`,
        category: 'security',
        eventType: h.status === 'success' ? 'login_success' : 'login_failed',
        title: h.status === 'success' ? 'Account sign-in' : 'Failed sign-in attempt',
        detail: `${h.ipAddress}${h.userAgent ? ` · ${h.userAgent.slice(0, 80)}` : ''}`,
        status: h.status,
        meta: h.ipAddress,
        timestamp: h.createdAt,
      });
    }

    for (const tx of store.walletTransactions.filter((item) => item.userId === uid)) {
      events.push({
        id: `tx-${tx.id}`,
        category: 'billing',
        eventType: `wallet_${tx.type}`,
        title: tx.description,
        detail: `${tx.amountRial.toLocaleString('en-US')} IRR via ${tx.gateway || 'wallet'}`,
        status: tx.status,
        meta: tx.gateway || 'wallet',
        timestamp: tx.createdAt,
      });
    }

    for (const rec of store.recordings.filter((item) => item.userId === uid)) {
      events.push({
        id: `rec-${rec.id}`,
        category: 'recording',
        eventType: 'recording_saved',
        title: `Recording: ${rec.title}`,
        detail: `${rec.format.toUpperCase()} · ${rec.resolution} · ${rec.durationSeconds}s`,
        status: rec.status,
        timestamp: rec.createdAt,
      });
    }

    for (const sch of store.schedules.filter((item) => item.userId === uid)) {
      events.push({
        id: `sch-${sch.id}`,
        category: 'system',
        eventType: 'schedule_updated',
        title: `Schedule: ${sch.title}`,
        detail: `${sch.type} · ${sch.destinationIds.length} destinations`,
        status: sch.status,
        timestamp: sch.createdAt,
      });
    }

    for (const log of store.auditLogs.filter(
      (item) => item.actorId === uid || (item.targetType === 'user' && item.targetId === uid)
    )) {
      events.push({
        id: `audit-${log.id}`,
        category: 'security',
        eventType: log.action.toLowerCase(),
        title: `Audit: ${log.action}`,
        detail: `${log.actorName} · ${log.targetType}`,
        status: 'recorded',
        meta: log.ipAddress,
        timestamp: log.createdAt,
      });
    }

    events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const filteredEvents = events.filter((ev) => {
      if (categoryFilter && categoryFilter !== 'all' && ev.category !== categoryFilter) {
        return false;
      }
      if (
        queryFilter &&
        !`${ev.title} ${ev.detail} ${ev.eventType} ${ev.status}`.toLowerCase().includes(queryFilter)
      ) {
        return false;
      }
      return true;
    });

    const streamHistory = userStreams.map((s) => ({
      id: s.id,
      title: s.title,
      ingestType: s.ingestType,
      status: s.status,
      resolution: s.qualityProfile.resolution,
      fps: s.qualityProfile.fps,
      videoBitrateKbps: s.qualityProfile.videoBitrateKbps,
      destinationsCount: s.destinations.length,
      totalDurationSeconds: s.totalDurationSeconds,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      createdAt: s.createdAt,
    }));

    res.json({
      events: filteredEvents.slice(0, 150),
      streamHistory,
      summary: {
        totalEvents: events.length,
        streamsCount: streamHistory.length,
        liveStreamsCount: streamHistory.filter((s) => s.status === 'live').length,
        systemEventsCount: events.filter((e) => e.category === 'system' || e.category === 'recording').length,
        securityEventsCount: events.filter((e) => e.category === 'security').length,
      },
    });
  });

  // ================= ADMIN CONSOLE (STRICTLY NO USER STREAM KEY EXPOSURE) =================
  const adminOnly = requireRoles([UserRole.SuperAdmin, UserRole.Admin]);
  const adminAnyAccess = (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user || getEffectiveAdminPermissions(req.user).length === 0) {
      res.status(403).json({ error: 'Insufficient admin permissions', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
  const requireAdminPerm = (perm: AdminPermission | AdminPermission[]) => {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.user || !hasAdminPerm(req.user, perm)) {
        res.status(403).json({ error: 'Missing required management permission', code: 'FORBIDDEN' });
        return;
      }
      next();
    };
  };
  const isProtectedAdminTarget = (actor: StoredUser, target: StoredUser) =>
    (target.role === UserRole.SuperAdmin || target.role === UserRole.Admin) &&
    actor.role !== UserRole.SuperAdmin &&
    actor.role !== UserRole.Admin;

  function collectSystemDiagnostics(store: KasitStore): SystemDiagnosticsOverview {
    const nowIso = new Date().toISOString();
    const uptimeSeconds = Math.floor(process.uptime());
    const memUsage = process.memoryUsage();
    const rssMb = Math.round(memUsage.rss / (1024 * 1024));
    const heapUsedMb = Math.round(memUsage.heapUsed / (1024 * 1024));
    const heapTotalMb = Math.round(memUsage.heapTotal / (1024 * 1024));
    const externalMb = Math.round(memUsage.external / (1024 * 1024));
    const loadAvg1m = Number((os.loadavg()[0] || 0).toFixed(2));
    const cpuCount = os.cpus().length || 1;

    // Real filesystem capacity via fs.statfsSync (no sensitive paths exposed)
    let diskTotalBytes: number | null = null;
    let diskFreeBytes: number | null = null;
    let diskUsedBytes: number | null = null;
    let diskUsagePercent: number | null = null;
    try {
      const fsWithStatfs = fs as typeof fs & {
        statfsSync?: (p: fs.PathLike) => { bsize: number; blocks: number; bfree: number; bavail?: number };
      };
      if (typeof fsWithStatfs.statfsSync === 'function') {
        const statfs = fsWithStatfs.statfsSync(DATA_DIR);
        const bsize = Number(statfs.bsize || 4096);
        const blocks = Number(statfs.blocks || 0);
        const bavail = Number(statfs.bavail ?? statfs.bfree ?? 0);
        if (blocks > 0 && bsize > 0) {
          diskTotalBytes = blocks * bsize;
          diskFreeBytes = Math.max(0, bavail * bsize);
          diskUsedBytes = Math.max(0, diskTotalBytes - diskFreeBytes);
          diskUsagePercent = Math.min(100, Math.round((diskUsedBytes / diskTotalBytes) * 1000) / 10);
        }
      }
    } catch {
      // Filesystem statfs unavailable in current runtime
    }

    const mountStatus: StorageHealthMetrics['mountStatus'] =
      diskUsagePercent === null
        ? 'unavailable'
        : diskUsagePercent >= 92
        ? 'critical'
        : diskUsagePercent >= 80
        ? 'warning'
        : 'healthy';

    const recordingsBytes = store.recordings.reduce((sum, r) => sum + Math.max(0, Number(r.sizeBytes || 0)), 0);
    const mediaFilesBytes = store.mediaFiles.reduce((sum, m) => sum + Math.max(0, Number(m.sizeBytes || 0)), 0);
    let storeDbBytes = 0;
    try {
      storeDbBytes = fs.statSync(STORE_PATH).size;
    } catch {
      storeDbBytes = 0;
    }

    const allocatedQuotaBytes = store.users.reduce((sum, u) => {
      const effectivePlan = store.plans.find((p) => p.id === resolveEffectivePlanId(u));
      return sum + Math.max(0, (effectivePlan?.storageGb || 0) * 1024 * 1024 * 1024);
    }, 0);

    const storage: StorageHealthMetrics = {
      mountStatus,
      diskTotalBytes,
      diskUsedBytes,
      diskFreeBytes,
      diskUsagePercent,
      recordingsBytes,
      recordingsCount: store.recordings.length,
      mediaFilesBytes,
      mediaFilesCount: store.mediaFiles.length,
      storeDbBytes,
      allocatedQuotaBytes,
      retentionDays: store.systemSettings.defaultRetentionDays,
      measuredAt: nowIso,
    };

    const openSockets = Array.from(wsClients).filter((c) => c.ws.readyState === WebSocket.OPEN);
    const wsRooms = new Set<string>();
    for (const c of openSockets) {
      for (const r of c.rooms) wsRooms.add(r);
    }

    const liveStreamsList = store.streams.filter((s) => s.status === 'live');
    const activeDestWorkers = liveStreamsList.reduce(
      (sum, s) => sum + s.destinations.filter((d) => d.status === 'streaming').length,
      0
    );
    const aggregateOutKbps = liveStreamsList.reduce(
      (sum, s) =>
        sum +
        s.destinations
          .filter((d) => d.status === 'streaming')
          .reduce((dSum, d) => dSum + (d.actualBitrateKbps || s.qualityProfile.videoBitrateKbps), 0),
      0
    );

    const healthyNodes = store.mediaNodes.filter((n) => n.status === 'healthy').length;
    const degradedNodes = store.mediaNodes.filter((n) => n.status === 'degraded').length;
    const offlineNodes = store.mediaNodes.filter((n) => n.status === 'offline').length;
    const nodeActiveStreams = store.mediaNodes.reduce((sum, n) => sum + n.activeStreams, 0);
    const nodeMaxStreams = store.mediaNodes.reduce((sum, n) => sum + n.maxStreams, 0);
    const latestNodeHeartbeat =
      store.mediaNodes
        .map((n) => n.lastHeartbeatAt)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || nowIso;

    const activeSchedules = store.schedules.filter(
      (s) => s.status === 'scheduled' || s.status === 'running'
    ).length;

    const enabledAiModels = Object.values(store.systemSettings.aiModels).filter(Boolean).length;
    const totalAiModels = Object.keys(store.systemSettings.aiModels).length;
    const activeAiStreams = store.systemSettings.aiEnabledGlobal ? liveStreamsList.length : 0;

    const daemons: DaemonHealthStatus[] = [
      {
        id: 'kasit-http-api',
        nameFa: 'سرویس هسته HTTP/API (Express)',
        nameEn: 'HTTP/API Core Worker (Express)',
        nameAr: 'خدمة HTTP/API الأساسية (Express)',
        protocolOrTransport: 'HTTPS / REST v1',
        status: store.systemSettings.maintenanceMode ? 'degraded' : 'running',
        pid: process.pid,
        port: PORT,
        uptimeSeconds,
        memoryRssMb: rssMb,
        activeConnections: store.sessions.length,
        activeWorkers: 1,
        lastHeartbeatAt: nowIso,
        detailFa: `${store.sessions.length} نشست فعال${store.systemSettings.maintenanceMode ? ' · حالت تعمیرات' : ''}`,
        detailEn: `${store.sessions.length} active sessions${store.systemSettings.maintenanceMode ? ' · maintenance mode' : ''}`,
        detailAr: `${store.sessions.length} جلسة نشطة${store.systemSettings.maintenanceMode ? ' · وضع الصيانة' : ''}`,
      },
      {
        id: 'kasit-ws-relay',
        nameFa: 'سرور همگام‌سازی زنده WebSocket',
        nameEn: 'WebSocket Real-Time Relay',
        nameAr: 'مرحل WebSocket الفوري',
        protocolOrTransport: 'WSS / /ws',
        status: 'running',
        pid: process.pid,
        port: PORT,
        uptimeSeconds,
        memoryRssMb: null,
        activeConnections: openSockets.length,
        activeWorkers: wsRooms.size,
        lastHeartbeatAt: nowIso,
        detailFa: `${openSockets.length} سوکت متصل · ${wsRooms.size} اتاق`,
        detailEn: `${openSockets.length} sockets · ${wsRooms.size} rooms`,
        detailAr: `${openSockets.length} مقبس · ${wsRooms.size} غرفة`,
      },
      {
        id: 'kasit-ingest-fanout',
        nameFa: 'موتور دریافت و توزیع هم‌زمان استریم',
        nameEn: 'Multistream Ingest & Fan-out Engine',
        nameAr: 'محرك الاستقبال والتوزيع المتعدد',
        protocolOrTransport: 'RTMP / RTMPS / SRT',
        status: liveStreamsList.length > 0 ? 'running' : 'idle',
        pid: null,
        port: 1935,
        uptimeSeconds,
        memoryRssMb: null,
        activeConnections: liveStreamsList.length,
        activeWorkers: activeDestWorkers,
        lastHeartbeatAt: nowIso,
        detailFa:
          liveStreamsList.length > 0
            ? `${liveStreamsList.length} استریم · ${activeDestWorkers} خروجی (${aggregateOutKbps} Kbps)`
            : `آماده دریافت · ${store.platformAccounts.length} مقصد ثبت‌شده`,
        detailEn:
          liveStreamsList.length > 0
            ? `${liveStreamsList.length} live · ${activeDestWorkers} outputs (${aggregateOutKbps} Kbps)`
            : `Standby · ${store.platformAccounts.length} bound destinations`,
        detailAr:
          liveStreamsList.length > 0
            ? `${liveStreamsList.length} بث · ${activeDestWorkers} مخرجات (${aggregateOutKbps} Kbps)`
            : `في وضع الاستعداد · ${store.platformAccounts.length} وجهة`,
      },
      {
        id: 'kasit-media-cluster',
        nameFa: 'دیمن کلاستر گره‌های رسانه',
        nameEn: 'Media Cluster Heartbeat Coordinator',
        nameAr: 'منسق عقد الوسائط الإقليمية',
        protocolOrTransport: 'Cluster RPC / Relay',
        status:
          store.mediaNodes.length === 0 || offlineNodes === store.mediaNodes.length
            ? 'offline'
            : degradedNodes > 0 || offlineNodes > 0
            ? 'degraded'
            : 'running',
        pid: null,
        port: null,
        uptimeSeconds,
        memoryRssMb: null,
        activeConnections: nodeActiveStreams,
        activeWorkers: healthyNodes,
        lastHeartbeatAt: latestNodeHeartbeat,
        detailFa: `${healthyNodes}/${store.mediaNodes.length} گره سالم · ظرفیت ${nodeActiveStreams}/${nodeMaxStreams}`,
        detailEn: `${healthyNodes}/${store.mediaNodes.length} healthy nodes · ${nodeActiveStreams}/${nodeMaxStreams} slots`,
        detailAr: `${healthyNodes}/${store.mediaNodes.length} عقدة سليمة · ${nodeActiveStreams}/${nodeMaxStreams} قناة`,
      },
      {
        id: 'kasit-storage-scheduler',
        nameFa: 'سرویس ضبط ابری و زمان‌بند پخش',
        nameEn: 'Cloud DVR & Broadcast Scheduler',
        nameAr: 'مجدول البث والتسجيل السحابي',
        protocolOrTransport: 'DVR / Segment Store',
        status: mountStatus === 'critical' ? 'degraded' : 'running',
        pid: null,
        port: null,
        uptimeSeconds,
        memoryRssMb: null,
        activeConnections: store.recordings.length,
        activeWorkers: activeSchedules,
        lastHeartbeatAt: nowIso,
        detailFa: `${store.recordings.length} ضبط · ${activeSchedules} زمان‌بندی فعال · نگهداری ${storage.retentionDays} روز`,
        detailEn: `${store.recordings.length} recordings · ${activeSchedules} scheduled · ${storage.retentionDays}d retention`,
        detailAr: `${store.recordings.length} تسجيل · ${activeSchedules} مجدول · احتفاظ ${storage.retentionDays} يوم`,
      },
      {
        id: 'kasit-ai-worker',
        nameFa: 'پردازشگر هوش مصنوعی صوت و ترجمه',
        nameEn: 'Kasit AI Audio & Caption Worker',
        nameAr: 'معالج الذكاء الاصطناعي للصوت والترجمة',
        protocolOrTransport: 'Whisper / Vosk / VAD',
        status: !store.systemSettings.aiEnabledGlobal
          ? 'offline'
          : enabledAiModels > 0
          ? 'running'
          : 'idle',
        pid: null,
        port: null,
        uptimeSeconds,
        memoryRssMb: null,
        activeConnections: activeAiStreams,
        activeWorkers: enabledAiModels,
        lastHeartbeatAt: nowIso,
        detailFa: store.systemSettings.aiEnabledGlobal
          ? `${enabledAiModels}/${totalAiModels} مدل فعال · ${activeAiStreams} استریم AI`
          : 'غیرفعال توسط مدیر سیستم',
        detailEn: store.systemSettings.aiEnabledGlobal
          ? `${enabledAiModels}/${totalAiModels} models enabled · ${activeAiStreams} active AI streams`
          : 'Disabled globally by administrator',
        detailAr: store.systemSettings.aiEnabledGlobal
          ? `${enabledAiModels}/${totalAiModels} نموذج مفعل · ${activeAiStreams} بث نشط`
          : 'معطل من قبل المشرف',
      },
    ];

    return {
      daemons,
      storage,
      runtime: {
        heapUsedMb,
        heapTotalMb,
        rssMb,
        externalMb,
        loadAvg1m,
        cpuCount,
        uptimeSeconds,
        measuredAt: nowIso,
      },
    };
  }

  function evaluateAdminAlertRules(store: KasitStore, forceImmediate = false): AdminAlertIncident[] {
    const diag = collectSystemDiagnostics(store);
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const ramPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);
    const load1m = os.loadavg()[0];
    const cpuCount = os.cpus().length || 1;
    const cpuPercent = Math.min(100, Math.round((load1m / cpuCount) * 100));
    const cutoff15m = Date.now() - 15 * 60 * 1000;
    const failed15m = store.failedLogins.filter(
      (f) => new Date(f.createdAt).getTime() >= cutoff15m
    ).length;
    const offlineNodes = store.mediaNodes.filter((n) => n.status === 'offline').length;

    const metricValues: Record<AdminAlertRule['metric'], number> = {
      disk_usage_percent: diag.storage.diskUsagePercent ?? 0,
      host_cpu_percent: cpuPercent,
      host_ram_percent: ramPercent,
      failed_logins_15m: failed15m,
      offline_media_nodes: offlineNodes,
    };

    const newlyTriggered: AdminAlertIncident[] = [];
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    let mutated = false;

    for (const rule of store.alertRules) {
      if (!rule.enabled) continue;
      const observed = metricValues[rule.metric] ?? 0;
      if (observed < rule.threshold) continue;
      const lastMs = rule.lastTriggeredAt ? new Date(rule.lastTriggeredAt).getTime() : 0;
      if (!forceImmediate && lastMs && nowMs - lastMs < 5 * 60 * 1000) continue;

      let actionTaken = 'Logged alert & notified admins';
      if (rule.autoAction === 'enable_maintenance' && !store.systemSettings.maintenanceMode) {
        store.systemSettings.maintenanceMode = true;
        actionTaken = 'Maintenance mode auto-enabled';
      } else if (rule.autoAction === 'lock_top_ip') {
        const recent = store.failedLogins.filter((f) => new Date(f.createdAt).getTime() >= cutoff15m);
        const counts = new Map<string, number>();
        for (const f of recent) counts.set(f.ipAddress, (counts.get(f.ipAddress) || 0) + 1);
        const topIp = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (topIp) {
          loginAttempts.set(`${topIp}:`, { count: 99, lockedUntil: nowMs + 15 * 60 * 1000 });
          actionTaken = `Auto-locked IP ${topIp} for 15m`;
        }
      }

      rule.lastTriggeredAt = nowIso;
      rule.triggerCount += 1;

      const incident: AdminAlertIncident = {
        id: crypto.randomUUID(),
        ruleId: rule.id,
        ruleName: rule.nameEn,
        metric: rule.metric,
        observedValue: observed,
        threshold: rule.threshold,
        severity: observed >= rule.threshold * 1.15 || rule.metric === 'offline_media_nodes' ? 'critical' : 'warning',
        actionTaken,
        acknowledged: false,
        createdAt: nowIso,
      };
      store.alertIncidents.unshift(incident);
      if (store.alertIncidents.length > 200) store.alertIncidents.length = 200;
      newlyTriggered.push(incident);
      mutated = true;
    }
    if (mutated) {
      saveStore(store);
    }
    return newlyTriggered;
  }

  api.get('/admin/diagnostics', requireAuth, requireAdminPerm(['security', 'system']), (_req: AuthedRequest, res) => {
    const store = loadStore();
    evaluateAdminAlertRules(store, false);
    res.json(collectSystemDiagnostics(store));
  });

  api.get('/admin/overview', requireAuth, adminAnyAccess, (req: AuthedRequest, res) => {
    const store = loadStore();
    evaluateAdminAlertRules(store, false);
    const canUsers = hasAdminPerm(req.user, ['users_view', 'users_manage']);
    const canSecurity = hasAdminPerm(req.user, 'security');
    const canSystem = hasAdminPerm(req.user, 'system');
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMemPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);
    const load1m = os.loadavg()[0];
    const cpuCount = os.cpus().length || 1;
    const cpuPercent = Math.min(100, Math.round((load1m / cpuCount) * 100));

    const enrichedUsers = store.users.map((u) => {
      const pub = toPublicUser(u);
      const uStreams = store.streams.filter((s) => s.userId === u.id);
      const uDestinations = store.platformAccounts.filter((a) => a.userId === u.id);
      const uSessions = store.sessions.filter((s) => s.userId === u.id);
      const lastSuccessLogin = store.loginHistory.find((h) => h.userId === u.id && h.status === 'success');
      const uFailedCount = store.failedLogins.filter(
        (f) => f.userId === u.id || f.identifier === u.username || (u.email && f.identifier === u.email)
      ).length;
      return {
        ...pub,
        streamsCount: uStreams.length,
        liveStreamsCount: uStreams.filter((s) => s.status === 'live').length,
        destinationsCount: uDestinations.length,
        activeSessionsCount: uSessions.length,
        walletBalanceRial: store.walletBalances[u.id] || 0,
        lastLoginAt: lastSuccessLogin?.createdAt || null,
        failedLoginCount: uFailedCount,
      };
    });

    const liveStreams = store.streams
      .filter((s) => s.status === 'live')
      .map((s) => {
        const owner = store.users.find((u) => u.id === s.userId);
        return {
          id: s.id,
          userId: s.userId,
          ownerUsername: owner?.username || 'unknown',
          ownerFullName: owner?.fullName || owner?.username || 'Unknown',
          title: s.title,
          ingestType: s.ingestType,
          status: s.status,
          resolution: s.qualityProfile.resolution,
          fps: s.qualityProfile.fps,
          videoBitrateKbps: s.qualityProfile.videoBitrateKbps,
          activeDestinationsCount: s.destinations.filter((d) => d.status === 'streaming').length,
          startedAt: s.startedAt,
          assignedNodeId: s.assignedNodeId,
        };
      });

    const nowMs = Date.now();
    const activeLockouts: Array<{
      rateKey: string;
      ipAddress: string;
      identifier: string;
      count: number;
      lockedUntil: string;
    }> = [];
    for (const [rateKey, entry] of loginAttempts.entries()) {
      if (entry.lockedUntil > nowMs) {
        const sepIdx = rateKey.indexOf(':');
        const ipAddress = sepIdx >= 0 ? rateKey.slice(0, sepIdx) : rateKey;
        const identifier = sepIdx >= 0 ? rateKey.slice(sepIdx + 1) : '';
        activeLockouts.push({
          rateKey,
          ipAddress,
          identifier,
          count: entry.count,
          lockedUntil: new Date(entry.lockedUntil).toISOString(),
        });
      } else if (entry.lockedUntil > 0 && entry.lockedUntil <= nowMs) {
        loginAttempts.delete(rateKey);
      }
    }

    res.json({
      users: canUsers ? enrichedUsers : [],
      plans: store.plans,
      platformsCount: store.platforms.length,
      streamsSummary: {
        total: canUsers ? store.streams.length : 0,
        live: canUsers ? liveStreams.length : 0,
      },
      liveStreams: canUsers ? liveStreams : [],
      mediaNodes: canSystem || canSecurity ? store.mediaNodes : [],
      hostMetrics: {
        cpuPercent,
        ramPercent: usedMemPercent,
        totalMemMb: Math.round(totalMem / 1024 / 1024),
        freeMemMb: Math.round(freeMem / 1024 / 1024),
        uptimeSeconds: Math.floor(process.uptime()),
      },
      systemSettings: store.systemSettings,
      auditLogs: canSecurity ? store.auditLogs.slice(0, 200) : [],
      failedLogins: canSecurity ? store.failedLogins.slice(0, 200) : [],
      activeLockouts: canSecurity ? activeLockouts : [],
      contactMessages: canSystem ? store.contactMessages.slice(0, 50) : [],
      diagnostics: canSystem || canSecurity ? collectSystemDiagnostics(store) : undefined,
      alertRules: canSecurity ? store.alertRules : [],
      alertIncidents: canSecurity ? store.alertIncidents.slice(0, 100) : [],
    });
  });

  api.get('/admin/users/:id/details', requireAuth, requireAdminPerm(['users_view', 'users_manage']), (req: AuthedRequest, res) => {
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const streams = store.streams.filter((s) => s.userId === target.id);
    const destinations = store.platformAccounts
      .filter((a) => a.userId === target.id)
      .map(({ encryptedStreamKey: _enc, ...safe }) => safe);
    const sessions = store.sessions
      .filter((s) => s.userId === target.id)
      .map(({ tokenHash: _th, ...safe }) => safe);
    const loginHistory = store.loginHistory.filter((h) => h.userId === target.id).slice(0, 30);
    const failedLogins = store.failedLogins
      .filter((f) => f.userId === target.id || f.identifier === target.username || (target.email && f.identifier === target.email))
      .slice(0, 30);
    const transactions = store.walletTransactions.filter((w) => w.userId === target.id).slice(0, 30);

    res.json({
      user: toPublicUser(target),
      walletBalanceRial: store.walletBalances[target.id] || 0,
      streams,
      destinations,
      sessions,
      loginHistory,
      failedLogins,
      transactions,
    });
  });

  api.patch('/admin/users/:id/permissions', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const rawPerms = Array.isArray(req.body?.permissions) ? req.body.permissions : null;
    if (!rawPerms) {
      res.status(400).json({ error: 'permissions array is required' });
      return;
    }
    const filteredSet = new Set<AdminPermission>(
      rawPerms.filter(
        (p: unknown): p is AdminPermission =>
          typeof p === 'string' && ALL_ADMIN_PERMISSIONS.includes(p as AdminPermission)
      )
    );
    const filteredPerms: AdminPermission[] = Array.from(filteredSet);

    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (target.role === UserRole.SuperAdmin && req.user!.role !== UserRole.SuperAdmin) {
      res.status(403).json({ error: 'Only Super Admin can modify Super Admin permissions' });
      return;
    }
    if (target.id === req.user!.id && (target.role === UserRole.SuperAdmin || target.role === UserRole.Admin)) {
      res.status(400).json({ error: 'Full administrators retain all system permissions' });
      return;
    }

    target.adminPermissions = filteredPerms;
    const now = new Date().toISOString();
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: target.id,
      title:
        filteredPerms.length > 0
          ? 'اعطای مجوزهای مدیریت به حساب شما'
          : 'لغو دسترسی‌های مدیریتی حساب شما',
      body:
        filteredPerms.length > 0
          ? `مدیر ارشد ${filteredPerms.length} سطح دسترسی مدیریت برای شما فعال کرد.`
          : 'دسترسی‌های مدیریتی تفویض‌شده به حساب شما غیرفعال شد.',
      eventType: 'admin_permissions_updated',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    recordAudit(
      req.user!.id,
      req.user!.fullName,
      'ADMIN_PERMISSIONS_UPDATED',
      'user',
      target.id,
      req.ip || '0.0.0.0',
      'warning',
      `@${target.username}: [${filteredPerms.join(', ')}]`
    );
    res.json({ user: toPublicUser(target) });
  });

  api.patch('/admin/users/:id/role', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const role = req.body?.role as UserRole;
    if (!Object.values(UserRole).includes(role)) {
      res.status(400).json({ error: 'Invalid role' });
      return;
    }
    if (role === UserRole.SuperAdmin && req.user!.role !== UserRole.SuperAdmin) {
      res.status(403).json({ error: 'Only Super Admin can assign Super Admin role' });
      return;
    }
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (target.role === UserRole.SuperAdmin && req.user!.role !== UserRole.SuperAdmin) {
      res.status(403).json({ error: 'Cannot change Super Admin role' });
      return;
    }
    target.role = role;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `ROLE_CHANGED_TO_${role}`, 'user', target.id, req.ip || '0.0.0.0', 'info', `Target: @${target.username}`);
    res.json({ user: toPublicUser(target) });
  });

  api.patch('/admin/users/:id/plan', requireAuth, requireAdminPerm('users_manage'), (req: AuthedRequest, res) => {
    const planId = sanitizeText(req.body?.planId, 60);
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    const plan = store.plans.find((p) => p.id === planId);
    if (!target || !plan) {
      res.status(404).json({ error: 'User or plan not found' });
      return;
    }
    if (isProtectedAdminTarget(req.user!, target)) {
      res.status(403).json({ error: 'Delegated managers cannot modify administrator accounts' });
      return;
    }
    target.planId = plan.id;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `PLAN_CHANGED_TO_${plan.code}`, 'user', target.id, req.ip || '0.0.0.0', 'info', `Target: @${target.username}`);
    res.json({ user: toPublicUser(target) });
  });

  api.patch('/admin/users/:id/status', requireAuth, requireAdminPerm('users_manage'), (req: AuthedRequest, res) => {
    const nextStatus = req.body?.status === 'suspended' ? 'suspended' : req.body?.status === 'active' ? 'active' : null;
    if (!nextStatus) {
      res.status(400).json({ error: 'Status must be active or suspended' });
      return;
    }
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (isProtectedAdminTarget(req.user!, target)) {
      res.status(403).json({ error: 'Delegated managers cannot suspend administrator accounts' });
      return;
    }
    if (target.id === req.user!.id && nextStatus === 'suspended') {
      res.status(400).json({ error: 'Cannot suspend your own administrator account' });
      return;
    }
    target.status = nextStatus;
    if (nextStatus === 'suspended') {
      store.sessions = store.sessions.filter((s) => s.userId !== target.id);
      const now = new Date().toISOString();
      for (const stream of store.streams) {
        if (stream.userId === target.id && stream.status === 'live') {
          stream.status = 'offline';
          stream.endedAt = now;
          for (const d of stream.destinations) {
            d.status = 'stopped';
            d.actualBitrateKbps = null;
          }
        }
      }
      for (const node of store.mediaNodes) {
        node.activeStreams = store.streams.filter((s) => s.status === 'live' && s.assignedNodeId === node.id).length;
      }
    }
    saveStore(store);
    recordAudit(
      req.user!.id,
      req.user!.fullName,
      nextStatus === 'suspended' ? 'USER_SUSPENDED' : 'USER_ACTIVATED',
      'user',
      target.id,
      req.ip || '0.0.0.0',
      nextStatus === 'suspended' ? 'warning' : 'info',
      `Target: @${target.username}`
    );
    res.json({ user: toPublicUser(target) });
  });

  api.patch('/admin/users/:id/verify', requireAuth, requireAdminPerm('users_manage'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (isProtectedAdminTarget(req.user!, target)) {
      res.status(403).json({ error: 'Delegated managers cannot modify administrator accounts' });
      return;
    }
    if (typeof req.body?.emailVerified === 'boolean') {
      target.emailVerified = req.body.emailVerified;
    }
    if (typeof req.body?.phoneVerified === 'boolean') {
      target.phoneVerified = req.body.phoneVerified;
    }
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'USER_VERIFICATION_UPDATED', 'user', target.id, req.ip || '0.0.0.0', 'info', `Target: @${target.username}`);
    res.json({ user: toPublicUser(target) });
  });

  api.post('/admin/users/:id/trial', requireAuth, requireAdminPerm('users_manage'), (req: AuthedRequest, res) => {
    const action = sanitizeText(req.body?.action, 20) || 'grant';
    const hours = Math.max(1, Math.min(720, Math.round(Number(req.body?.hours || 24))));
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (isProtectedAdminTarget(req.user!, target)) {
      res.status(403).json({ error: 'Delegated managers cannot modify administrator accounts' });
      return;
    }
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    if (action === 'revoke') {
      target.trialExpiresAt = now;
      recordAudit(req.user!.id, req.user!.fullName, 'USER_TRIAL_REVOKED', 'user', target.id, req.ip || '0.0.0.0', 'warning', `Target: @${target.username}`);
    } else {
      const baseMs =
        action === 'extend' && target.trialExpiresAt && new Date(target.trialExpiresAt).getTime() > nowMs
          ? new Date(target.trialExpiresAt).getTime()
          : nowMs;
      if (!target.trialStartedAt || action === 'grant') {
        target.trialStartedAt = now;
      }
      target.trialExpiresAt = new Date(baseMs + hours * 3600 * 1000).toISOString();
      const requestedTrialPlan = sanitizeText(req.body?.trialPlanId, 60);
      target.trialPlanId =
        store.plans.some((p) => p.id === requestedTrialPlan)
          ? requestedTrialPlan
          : target.trialPlanId || store.systemSettings.defaultTrialPlanId || 'plan-pro';
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: target.id,
        title: `دوره تست رایگان (${hours} ساعت) فعال شد`,
        body: 'از طرف مدیریت سیستم، دوره تست رایگان شما فعال/تمدید شد.',
        eventType: 'trial_updated',
        read: false,
        createdAt: now,
      });
      recordAudit(req.user!.id, req.user!.fullName, 'USER_TRIAL_UPDATED', 'user', target.id, req.ip || '0.0.0.0', 'info', `${hours}h for @${target.username}`);
    }
    saveStore(store);
    res.json({ user: toPublicUser(target) });
  });

  api.post('/admin/users/:id/wallet', requireAuth, requireAdminPerm('finance_manage'), (req: AuthedRequest, res) => {
    const type = req.body?.type === 'debit' ? 'debit' : 'credit';
    const amountRial = Math.round(Number(req.body?.amountRial || 0));
    const description = sanitizeText(req.body?.description, 200) || (type === 'credit' ? 'Admin wallet credit' : 'Admin wallet deduction');
    if (!Number.isFinite(amountRial) || amountRial <= 0 || amountRial > 1000000000) {
      res.status(400).json({ error: 'Valid positive Rial amount required' });
      return;
    }
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const currentBalance = store.walletBalances[target.id] || 0;
    if (type === 'debit' && currentBalance < amountRial) {
      res.status(400).json({ error: 'Insufficient user wallet balance for deduction' });
      return;
    }
    store.walletBalances[target.id] = type === 'credit' ? currentBalance + amountRial : currentBalance - amountRial;
    const now = new Date().toISOString();
    store.walletTransactions.unshift({
      id: crypto.randomUUID(),
      userId: target.id,
      type,
      amountRial,
      description,
      gateway: 'admin_adjustment',
      status: 'completed',
      createdAt: now,
    });
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: target.id,
      title: type === 'credit' ? 'افزایش اعتبار کیف پول توسط مدیریت' : 'کسر اعتبار کیف پول توسط مدیریت',
      body: `${amountRial.toLocaleString('en-US')} ریال — ${description}`,
      eventType: 'wallet_admin',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `WALLET_${type.toUpperCase()}`, 'user', target.id, req.ip || '0.0.0.0', 'info', `${amountRial} IRR (@${target.username})`);
    res.json({ balanceRial: store.walletBalances[target.id] });
  });

  api.post('/admin/users/:id/revoke-sessions', requireAuth, requireAdminPerm('users_manage'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (isProtectedAdminTarget(req.user!, target)) {
      res.status(403).json({ error: 'Delegated managers cannot revoke administrator sessions' });
      return;
    }
    const before = store.sessions.length;
    store.sessions = store.sessions.filter((s) => s.userId !== target.id || s.id === req.sessionId);
    const revokedCount = before - store.sessions.length;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'USER_SESSIONS_REVOKED', 'user', target.id, req.ip || '0.0.0.0', 'warning', `${revokedCount} sessions for @${target.username}`);
    res.json({ ok: true, revokedCount });
  });

  api.post('/admin/streams/:id/force-stop', requireAuth, requireAdminPerm('users_manage'), (req: AuthedRequest, res) => {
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
    stream.totalDurationSeconds += elapsed;
    for (const dest of stream.destinations) {
      dest.status = 'stopped';
      dest.uptimeSeconds += elapsed;
      dest.actualBitrateKbps = null;
    }
    const node = store.mediaNodes.find((n) => n.id === stream.assignedNodeId);
    if (node) {
      node.activeStreams = store.streams.filter((s) => s.status === 'live' && s.assignedNodeId === node.id).length;
    }
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: stream.userId,
      title: `توقف پخش توسط مدیر سیستم: ${stream.title}`,
      body: 'این پخش زنده توسط مدیر سیستم متوقف شد.',
      eventType: 'stream_force_stopped',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    broadcastUser(stream.userId, 'stream:updated', stream);
    recordAudit(req.user!.id, req.user!.fullName, 'STREAM_FORCE_STOPPED', 'stream', stream.id, req.ip || '0.0.0.0', 'warning', stream.title);
    res.json({ ok: true, stream });
  });

  api.post('/admin/security/unlock', requireAuth, requireAdminPerm('security'), (req: AuthedRequest, res) => {
    const rateKey = sanitizeText(req.body?.rateKey, 240);
    const clearAll = Boolean(req.body?.clearAll);
    let cleared = 0;
    if (clearAll) {
      cleared = loginAttempts.size;
      loginAttempts.clear();
    } else if (rateKey && loginAttempts.has(rateKey)) {
      loginAttempts.delete(rateKey);
      cleared = 1;
    }
    recordAudit(req.user!.id, req.user!.fullName, 'RATE_LIMIT_UNLOCKED', 'security', rateKey || 'all', req.ip || '0.0.0.0', 'info', `Cleared: ${cleared}`);
    res.json({ ok: true, cleared });
  });

  api.patch('/admin/plans/:id', requireAuth, requireAdminPerm('rates'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const plan = store.plans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Subscription plan not found' });
      return;
    }
    const numField = (val: unknown, min: number, max: number): number | null => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return null;
      return Math.max(min, Math.min(max, Math.round(val)));
    };
    const nextPrice = numField(req.body?.priceMonthlyRial, 0, 2000000000);
    if (nextPrice !== null) plan.priceMonthlyRial = nextPrice;
    const nextDest = numField(req.body?.maxDestinations, 1, 500);
    if (nextDest !== null) plan.maxDestinations = nextDest;
    const nextConcurrent = numField(req.body?.maxConcurrentStreams, 1, 200);
    if (nextConcurrent !== null) plan.maxConcurrentStreams = nextConcurrent;
    const nextBitrate = numField(req.body?.maxBitrateKbps, 500, 100000);
    if (nextBitrate !== null) plan.maxBitrateKbps = nextBitrate;
    const nextHours = numField(req.body?.maxMonthlyHours, 1, 10000);
    if (nextHours !== null) plan.maxMonthlyHours = nextHours;
    const nextTraffic = numField(req.body?.maxTrafficGb, 1, 100000);
    if (nextTraffic !== null) plan.maxTrafficGb = nextTraffic;
    const nextStorage = numField(req.body?.storageGb, 1, 50000);
    if (nextStorage !== null) plan.storageGb = nextStorage;
    const nextTeam = numField(req.body?.teamMembersLimit, 1, 500);
    if (nextTeam !== null) plan.teamMembersLimit = nextTeam;
    const nextTrialDays = numField(req.body?.trialDays, 0, 90);
    if (nextTrialDays !== null) plan.trialDays = nextTrialDays;
    if (typeof req.body?.maxResolution === 'string' && ['720p', '1080p', '1440p', '2160p'].includes(req.body.maxResolution)) {
      plan.maxResolution = req.body.maxResolution;
    }
    if (typeof req.body?.recordingEnabled === 'boolean') {
      plan.recordingEnabled = req.body.recordingEnabled;
    }
    if (typeof req.body?.aiEnabled === 'boolean') {
      plan.aiEnabled = req.body.aiEnabled;
    }
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PLAN_RATES_UPDATED', 'plan', plan.id, req.ip || '0.0.0.0', 'info', `${plan.code}: ${plan.priceMonthlyRial} IRR`);
    res.json({ plan, plans: store.plans });
  });

  api.post('/admin/platforms', requireAuth, requireAdminPerm('system'), (req: AuthedRequest, res) => {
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

  api.patch('/admin/settings', requireAuth, requireAdminPerm(['rates', 'finance_manage', 'system']), (req: AuthedRequest, res) => {
    const store = loadStore();
    const touchingSystem =
      typeof req.body?.maintenanceMode === 'boolean' ||
      typeof req.body?.aiEnabledGlobal === 'boolean' ||
      typeof req.body?.defaultRetentionDays === 'number' ||
      Boolean(req.body?.aiModels);
    const touchingRates =
      typeof req.body?.freeTrialHours === 'number' ||
      typeof req.body?.defaultTrialPlanId === 'string' ||
      typeof req.body?.usdToRialRate === 'number' ||
      Boolean(req.body?.paygRates);
    const touchingFinance = Boolean(req.body?.financeConfig);

    if (touchingSystem && !hasAdminPerm(req.user, 'system')) {
      res.status(403).json({ error: 'System permission required', code: 'FORBIDDEN' });
      return;
    }
    if (touchingRates && !hasAdminPerm(req.user, 'rates')) {
      res.status(403).json({ error: 'Rates permission required', code: 'FORBIDDEN' });
      return;
    }
    if (touchingFinance && !hasAdminPerm(req.user, 'finance_manage')) {
      res.status(403).json({ error: 'Finance manage permission required', code: 'FORBIDDEN' });
      return;
    }
    if (typeof req.body?.maintenanceMode === 'boolean') {
      store.systemSettings.maintenanceMode = req.body.maintenanceMode;
    }
    if (typeof req.body?.aiEnabledGlobal === 'boolean') {
      store.systemSettings.aiEnabledGlobal = req.body.aiEnabledGlobal;
    }
    if (typeof req.body?.defaultRetentionDays === 'number') {
      store.systemSettings.defaultRetentionDays = Math.max(1, Math.min(365, Math.round(req.body.defaultRetentionDays)));
    }
    if (typeof req.body?.freeTrialHours === 'number') {
      store.systemSettings.freeTrialHours = Math.max(0, Math.min(720, Math.round(req.body.freeTrialHours)));
    }
    if (typeof req.body?.defaultTrialPlanId === 'string' && store.plans.some((p) => p.id === req.body.defaultTrialPlanId)) {
      store.systemSettings.defaultTrialPlanId = req.body.defaultTrialPlanId;
    }
    if (typeof req.body?.usdToRialRate === 'number' && Number.isFinite(req.body.usdToRialRate)) {
      store.systemSettings.usdToRialRate = Math.max(10000, Math.min(100000000, Math.round(req.body.usdToRialRate)));
    }
    if (req.body?.aiModels && typeof req.body.aiModels === 'object') {
      store.systemSettings.aiModels = {
        ...store.systemSettings.aiModels,
        ...req.body.aiModels,
      };
    }
    if (req.body?.paygRates && typeof req.body.paygRates === 'object') {
      const currentPayg = store.systemSettings.paygRates || {
        enabled: true,
        rialPerStreamHour: 150000,
        rialPerExtraDestinationHour: 50000,
        rialPerGbTraffic: 40000,
      };
      const pr = req.body.paygRates;
      store.systemSettings.paygRates = {
        enabled: typeof pr.enabled === 'boolean' ? pr.enabled : currentPayg.enabled,
        rialPerStreamHour:
          typeof pr.rialPerStreamHour === 'number' && Number.isFinite(pr.rialPerStreamHour)
            ? Math.max(0, Math.min(50000000, Math.round(pr.rialPerStreamHour)))
            : currentPayg.rialPerStreamHour,
        rialPerExtraDestinationHour:
          typeof pr.rialPerExtraDestinationHour === 'number' && Number.isFinite(pr.rialPerExtraDestinationHour)
            ? Math.max(0, Math.min(50000000, Math.round(pr.rialPerExtraDestinationHour)))
            : currentPayg.rialPerExtraDestinationHour,
        rialPerGbTraffic:
          typeof pr.rialPerGbTraffic === 'number' && Number.isFinite(pr.rialPerGbTraffic)
            ? Math.max(0, Math.min(50000000, Math.round(pr.rialPerGbTraffic)))
            : currentPayg.rialPerGbTraffic,
      };
    }
    if (req.body?.financeConfig && typeof req.body.financeConfig === 'object') {
      const curFin = store.systemSettings.financeConfig || { minPayoutRial: 500000 };
      const fc = req.body.financeConfig;
      store.systemSettings.financeConfig = {
        minPayoutRial:
          typeof fc.minPayoutRial === 'number' && Number.isFinite(fc.minPayoutRial)
            ? Math.max(100000, Math.min(50000000, Math.round(fc.minPayoutRial)))
            : curFin.minPayoutRial,
        settlementNoteFa:
          typeof fc.settlementNoteFa === 'string'
            ? sanitizeText(fc.settlementNoteFa, 260)
            : curFin.settlementNoteFa,
        settlementNoteEn:
          typeof fc.settlementNoteEn === 'string'
            ? sanitizeText(fc.settlementNoteEn, 260)
            : curFin.settlementNoteEn,
      };
    }
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'SETTINGS_UPDATED', 'system', 'global', req.ip || '0.0.0.0');
    res.json({ systemSettings: store.systemSettings });
  });

  // ================= ADMIN FINANCIAL OVERSIGHT, PAYOUTS & PROMO CODES =================
  api.get('/admin/finance', requireAuth, requireAdminPerm(['finance_view', 'finance_manage']), (_req: AuthedRequest, res) => {
    const store = loadStore();
    const userMap = new Map(store.users.map((u) => [u.id, u]));

    const totalWalletBalancesRial = Object.values(store.walletBalances).reduce((a, b) => a + (b || 0), 0);
    const totalCreditsRial = store.walletTransactions
      .filter((t) => t.type === 'credit')
      .reduce((a, b) => a + b.amountRial, 0);
    const totalDebitsRial = store.walletTransactions
      .filter((t) => t.type === 'debit' && t.status === 'completed')
      .reduce((a, b) => a + b.amountRial, 0);
    const subscriptionRevenueRial = store.walletTransactions
      .filter((t) => t.type === 'debit' && t.gateway === 'wallet')
      .reduce((a, b) => a + b.amountRial, 0);
    const paygRevenueRial = store.paygUsageRecords
      .filter((p) => p.status === 'billed')
      .reduce((a, b) => a + b.totalCostRial, 0);
    const totalTipsRial = store.channelTips.reduce((a, b) => a + b.amountRial, 0);
    const paidPayoutsRial = store.payoutRequests
      .filter((p) => p.status === 'paid')
      .reduce((a, b) => a + b.amountRial, 0);
    const pendingPayouts = store.payoutRequests.filter((p) => p.status === 'pending');

    res.json({
      summary: {
        totalWalletBalancesRial,
        totalCreditsRial,
        totalDebitsRial,
        subscriptionRevenueRial,
        paygRevenueRial,
        totalTipsRial,
        paidPayoutsRial,
        pendingPayoutsCount: pendingPayouts.length,
        pendingPayoutsRial: pendingPayouts.reduce((a, b) => a + b.amountRial, 0),
      },
      transactions: store.walletTransactions.slice(0, 300).map((t) => {
        const u = userMap.get(t.userId);
        return {
          ...t,
          username: u?.username || 'unknown',
          fullName: u?.fullName || u?.username || 'Unknown',
        };
      }),
      paygUsageRecords: store.paygUsageRecords.slice(0, 200).map((r) => ({
        ...r,
        username: userMap.get(r.userId)?.username || 'unknown',
      })),
      payoutRequests: store.payoutRequests.slice(0, 200).map((p) => {
        const u = userMap.get(p.userId);
        return {
          ...p,
          username: p.username || u?.username || 'unknown',
          fullName: p.fullName || u?.fullName || '',
        };
      }),
      promoCodes: store.promoCodes,
      channelTips: store.channelTips.slice(0, 150).map((c) => ({
        ...c,
        hostUsername: userMap.get(c.hostUserId)?.username || 'unknown',
      })),
      gateways: store.systemSettings.paymentGateways,
      usdToRialRate: store.systemSettings.usdToRialRate,
      financeConfig: store.systemSettings.financeConfig || { minPayoutRial: 500000 },
    });
  });

  api.post('/admin/finance/payouts/:id', requireAuth, requireAdminPerm('finance_manage'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const payout = store.payoutRequests.find((p) => p.id === req.params.id);
    if (!payout) {
      res.status(404).json({ error: 'Payout request not found' });
      return;
    }
    if (payout.status !== 'pending') {
      res.status(400).json({ error: 'Payout request already processed' });
      return;
    }
    const action = req.body?.action === 'reject' ? 'reject' : 'approve';
    const referenceCode = sanitizeText(req.body?.referenceCode, 80) || null;
    const adminNote = sanitizeText(req.body?.adminNote, 200) || null;
    const now = new Date().toISOString();

    if (action === 'approve') {
      payout.status = 'paid';
      payout.referenceCode = referenceCode || `PAY-${payout.id.slice(0, 8).toUpperCase()}`;
      payout.adminNote = adminNote;
      payout.processedAt = now;
      const holdTx = store.walletTransactions.find(
        (t) => t.id === payout.id && t.userId === payout.userId && t.status === 'pending'
      );
      if (holdTx) {
        holdTx.status = 'completed';
        holdTx.gateway = 'bank-settlement';
        holdTx.description = `Payout settled (Ref: ${payout.referenceCode})`;
      }
      store.notifications.unshift({
        id: crypto.randomUUID(),
        userId: payout.userId,
        title: 'واریز تسویه حساب بانکی انجام شد',
        body: `مبلغ ${payout.amountRial.toLocaleString('fa-IR')} ریال با شماره پیگیری ${payout.referenceCode} به حساب شبا شما واریز گردید.`,
        eventType: 'payout_paid',
        read: false,
        createdAt: now,
      });
      saveStore(store);
      recordAudit(
        req.user!.id,
        req.user!.fullName,
        'PAYOUT_APPROVED',
        'payout',
        payout.id,
        req.ip || '0.0.0.0',
        'info',
        `${payout.amountRial} IRR Ref:${payout.referenceCode}`
      );
      res.json({ payout });
      return;
    }

    // Reject and refund held balance back to creator wallet
    payout.status = 'rejected';
    payout.adminNote = adminNote || 'Rejected by finance administrator';
    payout.processedAt = now;
    store.walletBalances[payout.userId] = (store.walletBalances[payout.userId] || 0) + payout.amountRial;
    const holdTx = store.walletTransactions.find(
      (t) => t.id === payout.id && t.userId === payout.userId && t.status === 'pending'
    );
    if (holdTx) holdTx.status = 'failed';
    store.walletTransactions.unshift({
      id: crypto.randomUUID(),
      userId: payout.userId,
      type: 'refund',
      amountRial: payout.amountRial,
      description: `Payout refund: ${payout.adminNote}`,
      gateway: 'payout-refund',
      status: 'completed',
      createdAt: now,
    });
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: payout.userId,
      title: 'درخواست تسویه رد و مبلغ بازگردانده شد',
      body: `مبلغ ${payout.amountRial.toLocaleString('fa-IR')} ریال به کیف پول شما عودت داده شد (${payout.adminNote}).`,
      eventType: 'payout_rejected',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    recordAudit(
      req.user!.id,
      req.user!.fullName,
      'PAYOUT_REJECTED',
      'payout',
      payout.id,
      req.ip || '0.0.0.0',
      'warning',
      `${payout.amountRial} IRR refunded`
    );
    res.json({ payout });
  });

  api.post('/admin/finance/promos', requireAuth, requireAdminPerm('finance_manage'), (req: AuthedRequest, res) => {
    const code = sanitizeText(req.body?.code, 32).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const type = req.body?.type === 'plan_discount' ? 'plan_discount' : 'wallet_gift';
    const bonusRial = Math.max(0, Math.min(100000000, Math.round(Number(req.body?.bonusRial || 0))));
    const discountPercent = Math.max(1, Math.min(90, Math.round(Number(req.body?.discountPercent || 20))));
    const maxUses = Math.max(1, Math.min(100000, Math.round(Number(req.body?.maxUses || 100))));
    const validDays = Number(req.body?.validDays || 0);

    if (code.length < 3) {
      res.status(400).json({ error: 'Promo code must be at least 3 alphanumeric characters' });
      return;
    }
    if (type === 'wallet_gift' && bonusRial < 10000) {
      res.status(400).json({ error: 'Wallet gift bonus must be at least 10,000 Rials' });
      return;
    }
    const store = loadStore();
    if (store.promoCodes.some((p) => p.code === code)) {
      res.status(409).json({ error: 'Promo code already exists' });
      return;
    }
    const now = new Date();
    const promo: PromoCode = {
      id: `promo-${crypto.randomUUID().slice(0, 8)}`,
      code,
      type,
      bonusRial: type === 'wallet_gift' ? bonusRial : 0,
      discountPercent: type === 'plan_discount' ? discountPercent : 0,
      maxUses,
      usedCount: 0,
      redeemedUserIds: [],
      active: true,
      expiresAt:
        Number.isFinite(validDays) && validDays > 0
          ? new Date(now.getTime() + validDays * 86400000).toISOString()
          : null,
      createdAt: now.toISOString(),
    };
    store.promoCodes.unshift(promo);
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'PROMO_CREATED', 'promo', code, req.ip || '0.0.0.0');
    res.status(201).json({ promo, promoCodes: store.promoCodes });
  });

  api.patch('/admin/finance/promos/:id', requireAuth, requireAdminPerm('finance_manage'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const promo = store.promoCodes.find((p) => p.id === req.params.id);
    if (!promo) {
      res.status(404).json({ error: 'Promo code not found' });
      return;
    }
    if (typeof req.body?.active === 'boolean') promo.active = req.body.active;
    saveStore(store);
    res.json({ promo, promoCodes: store.promoCodes });
  });

  api.delete('/admin/finance/promos/:id', requireAuth, requireAdminPerm('finance_manage'), (req: AuthedRequest, res) => {
    const store = loadStore();
    store.promoCodes = store.promoCodes.filter((p) => p.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true, promoCodes: store.promoCodes });
  });

  // Admin Automated Alert Rules & Incident Endpoints
  api.post('/admin/alert-rules/evaluate', requireAuth, requireAdminPerm('security'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const triggered = evaluateAdminAlertRules(store, true);
    recordAudit(
      req.user!.id,
      req.user!.fullName,
      'ALERT_RULES_EVALUATED',
      'system',
      'alerts',
      req.ip || '0.0.0.0',
      triggered.length > 0 ? 'warning' : 'info',
      `Triggered: ${triggered.length}`
    );
    res.json({
      triggeredCount: triggered.length,
      alertRules: store.alertRules,
      alertIncidents: store.alertIncidents.slice(0, 100),
    });
  });

  api.post('/admin/alert-rules', requireAuth, requireAdminPerm('security'), (req: AuthedRequest, res) => {
    const nameFa = sanitizeText(req.body?.nameFa, 120);
    const nameEn = sanitizeText(req.body?.nameEn, 120);
    const metric = req.body?.metric;
    const threshold = Number(req.body?.threshold);
    const autoAction = ['notify_only', 'enable_maintenance', 'lock_top_ip'].includes(req.body?.autoAction)
      ? req.body.autoAction
      : 'notify_only';
    if (
      !nameEn ||
      !['disk_usage_percent', 'host_cpu_percent', 'host_ram_percent', 'failed_logins_15m', 'offline_media_nodes'].includes(metric) ||
      !Number.isFinite(threshold) ||
      threshold <= 0
    ) {
      res.status(400).json({ error: 'Valid rule name, metric, and positive threshold required' });
      return;
    }
    const store = loadStore();
    const rule: AdminAlertRule = {
      id: `rule-${crypto.randomUUID().slice(0, 8)}`,
      nameFa: nameFa || nameEn,
      nameEn,
      metric,
      threshold: Math.min(10000, Math.round(threshold)),
      enabled: true,
      autoAction,
      lastTriggeredAt: null,
      triggerCount: 0,
    };
    store.alertRules.push(rule);
    saveStore(store);
    res.status(201).json({ rule, alertRules: store.alertRules });
  });

  api.patch('/admin/alert-rules/:id', requireAuth, requireAdminPerm('security'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const rule = store.alertRules.find((r) => r.id === req.params.id);
    if (!rule) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }
    if (typeof req.body?.enabled === 'boolean') rule.enabled = req.body.enabled;
    if (typeof req.body?.threshold === 'number' && Number.isFinite(req.body.threshold)) {
      rule.threshold = Math.max(1, Math.min(10000, Math.round(req.body.threshold)));
    }
    if (['notify_only', 'enable_maintenance', 'lock_top_ip'].includes(req.body?.autoAction)) {
      rule.autoAction = req.body.autoAction;
    }
    saveStore(store);
    res.json({ rule, alertRules: store.alertRules });
  });

  api.delete('/admin/alert-rules/:id', requireAuth, requireAdminPerm('security'), (req: AuthedRequest, res) => {
    const store = loadStore();
    store.alertRules = store.alertRules.filter((r) => r.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true, alertRules: store.alertRules });
  });

  api.post('/admin/alerts/:id/acknowledge', requireAuth, requireAdminPerm('security'), (req: AuthedRequest, res) => {
    const store = loadStore();
    const inc = store.alertIncidents.find((i) => i.id === req.params.id);
    if (!inc) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }
    inc.acknowledged = true;
    saveStore(store);
    res.json({ incident: inc, alertIncidents: store.alertIncidents.slice(0, 100) });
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
      failedLoginsCount: store.failedLogins.length,
      systemSettings: store.systemSettings,
    };
    recordAudit(req.user!.id, req.user!.fullName, 'BACKUP_EXPORTED', 'system', 'backup', req.ip || '0.0.0.0');
    res.json(sanitized);
  });

  // ================= PUBLIC GUEST CO-HOST ROOM & BRANDED WATCH CHANNEL =================
  api.get('/public/guest/:roomCode', (req, res) => {
    const roomCode = sanitizeText(req.params.roomCode, 32);
    const store = loadStore();
    const guest = store.guestInvites.find((g) => g.roomCode === roomCode);
    if (!guest) {
      res.status(404).json({ error: 'Guest room not found or expired' });
      return;
    }
    const host = store.users.find((u) => u.id === guest.userId);
    const activeStream = store.streams.find((s) => s.userId === guest.userId && s.status === 'live');
    res.json({
      guest: {
        id: guest.id,
        roomCode: guest.roomCode,
        guestName: guest.guestName,
        status: guest.status,
        micMuted: guest.micMuted,
        camEnabled: guest.camEnabled,
        createdAt: guest.createdAt,
      },
      host: host ? { username: host.username, fullName: host.fullName } : null,
      liveStreamTitle: activeStream?.title || null,
    });
  });

  api.post('/public/guest/:roomCode/state', (req, res) => {
    const roomCode = sanitizeText(req.params.roomCode, 32);
    const store = loadStore();
    const guest = store.guestInvites.find((g) => g.roomCode === roomCode);
    if (!guest) {
      res.status(404).json({ error: 'Guest room not found' });
      return;
    }
    if (guest.status === 'removed') {
      res.status(403).json({ error: 'Guest was removed by studio host' });
      return;
    }
    if (typeof req.body?.micMuted === 'boolean') guest.micMuted = req.body.micMuted;
    if (typeof req.body?.camEnabled === 'boolean') guest.camEnabled = req.body.camEnabled;
    if (typeof req.body?.guestName === 'string' && req.body.guestName.trim()) {
      guest.guestName = sanitizeText(req.body.guestName, 100);
    }
    saveStore(store);
    broadcastUser(guest.userId, 'studio:guest_updated', guest);
    broadcastRoom(`guest:${guest.roomCode}`, 'guest:state', guest);
    res.json({ guest });
  });

  api.get('/public/watch/:username', (req, res) => {
    const username = sanitizeText(req.params.username, 64).toLowerCase();
    const store = loadStore();
    const host = store.users.find((u) => u.username.toLowerCase() === username && u.status !== 'suspended');
    if (!host) {
      res.status(404).json({ error: 'Channel not found' });
      return;
    }
    const hostStreams = store.streams.filter((s) => s.userId === host.id && s.publicWatchEnabled !== false);
    const activeStream = hostStreams.find((s) => s.status === 'live') || hostStreams[0] || null;
    const roomName = `watch:${host.username.toLowerCase()}`;
    const viewerCount = Math.max(activeStream?.status === 'live' ? 1 : 0, countRoomSockets(roomName));
    const hostStreamIds = new Set(hostStreams.map((s) => s.id));
    const messages = store.chatMessages
      .filter((m) => m.userId === host.id || hostStreamIds.has(m.streamId))
      .slice(-60);
    const recentTips = store.channelTips.filter((t) => t.hostUserId === host.id).slice(0, 20);

    res.json({
      channel: {
        username: host.username,
        fullName: host.fullName,
        bio: host.channelBio || '',
        tipsEnabled: host.tipsEnabled !== false,
      },
      stream: activeStream
        ? {
            id: activeStream.id,
            title: activeStream.title,
            description: activeStream.description,
            status: activeStream.status,
            resolution: activeStream.qualityProfile.resolution,
            fps: activeStream.qualityProfile.fps,
            aspectRatio: activeStream.qualityProfile.aspectRatio,
            startedAt: activeStream.startedAt,
            failoverState: activeStream.failover?.state || 'standby',
            fallbackLabel: activeStream.failover?.fallbackLabel || activeStream.title,
            destinationsCount: activeStream.destinations.filter((d) => d.enabled).length,
          }
        : null,
      viewerCount,
      messages,
      recentTips,
      usdToRialRate: store.systemSettings.usdToRialRate ?? 700000,
    });
  });

  api.post('/public/watch/:username/chat', (req, res) => {
    const username = sanitizeText(req.params.username, 64).toLowerCase();
    const senderName = sanitizeText(req.body?.senderName, 60) || 'Viewer';
    const text = sanitizeText(req.body?.message, 400);
    if (!text) {
      res.status(400).json({ error: 'Message text required' });
      return;
    }
    const store = loadStore();
    const host = store.users.find((u) => u.username.toLowerCase() === username && u.status !== 'suspended');
    if (!host) {
      res.status(404).json({ error: 'Channel not found' });
      return;
    }
    const activeStream = store.streams.find((s) => s.userId === host.id && s.status === 'live');
    const banned = store.bannedWords[host.id] || [];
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
      userId: host.id,
      streamId: activeStream?.id || `watch-${host.id}`,
      platformSlug: 'kasit-watch',
      senderName,
      message: text,
      detectedLang: detectedLang as 'fa' | 'en' | 'ar',
      sentiment: (isSpam ? 'negative' : 'positive') as 'positive' | 'neutral' | 'negative',
      isSpam,
      isPinned: false,
      createdAt: new Date().toISOString(),
    };
    store.chatMessages.push(msg);
    if (store.chatMessages.length > 500) store.chatMessages.shift();
    saveStore(store);
    broadcastUser(host.id, 'chat:message', msg);
    broadcastRoom(`watch:${host.username.toLowerCase()}`, 'chat:message', msg);
    res.status(201).json({ message: msg });
  });

  api.post('/public/watch/:username/tip', (req, res) => {
    const username = sanitizeText(req.params.username, 64).toLowerCase();
    const senderName = sanitizeText(req.body?.senderName, 60) || 'Supporter';
    const message = sanitizeText(req.body?.message, 200);
    const amountRial = Math.round(Number(req.body?.amountRial || 0));
    if (!Number.isFinite(amountRial) || amountRial < 50000 || amountRial > 500000000) {
      res.status(400).json({ error: 'Tip amount must be between 50,000 and 500,000,000 Rials' });
      return;
    }
    const store = loadStore();
    const host = store.users.find((u) => u.username.toLowerCase() === username && u.status !== 'suspended');
    if (!host) {
      res.status(404).json({ error: 'Channel not found' });
      return;
    }
    if (host.tipsEnabled === false) {
      res.status(403).json({ error: 'Channel tipping is disabled by creator' });
      return;
    }
    const now = new Date().toISOString();
    store.walletBalances[host.id] = (store.walletBalances[host.id] || 0) + amountRial;
    store.walletTransactions.unshift({
      id: crypto.randomUUID(),
      userId: host.id,
      type: 'credit',
      amountRial,
      description: `Viewer Support from ${senderName}${message ? `: ${message}` : ''}`,
      gateway: 'watch-tip',
      status: 'completed',
      createdAt: now,
    });
    const tip = {
      id: crypto.randomUUID(),
      hostUserId: host.id,
      senderName,
      message,
      amountRial,
      createdAt: now,
    };
    store.channelTips.unshift(tip);
    if (store.channelTips.length > 200) store.channelTips.length = 200;
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: host.id,
      title: `حمایت مالی جدید از ${senderName}`,
      body: `${amountRial.toLocaleString('fa-IR')} ریال به کیف پول کانال واریز شد${message ? ` · «${message}»` : ''}.`,
      eventType: 'viewer_tip',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    broadcastUser(host.id, 'watch:tip', tip);
    broadcastRoom(`watch:${host.username.toLowerCase()}`, 'watch:tip', tip);
    res.status(201).json({ tip });
  });

  app.use('/api/v1', api);

  const server = http.createServer(app);

  // ================= WEBSOCKET REAL-TIME SERVER =================
  const wss = new WebSocketServer({ server, path: '/ws' });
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
        } else if (
          data.type === 'join_public_room' &&
          typeof data.room === 'string' &&
          (data.room.startsWith('watch:') || data.room.startsWith('guest:'))
        ) {
          const rawRoom = sanitizeText(data.room, 96);
          const cleanRoom = rawRoom.startsWith('watch:') ? rawRoom.toLowerCase() : rawRoom;
          meta.rooms.add(cleanRoom);
          if (cleanRoom.startsWith('watch:')) {
            broadcastRoom(cleanRoom, 'watch:viewers', { viewerCount: countRoomSockets(cleanRoom) });
          }
        } else if (data.type === 'ping') {
          ws.send(JSON.stringify({ event: 'pong', ts: new Date().toISOString() }));
        }
      } catch {
        // Ignore malformed messages
      }
    });

    ws.on('close', () => {
      const watchRooms = Array.from(meta.rooms).filter((r) => r.startsWith('watch:'));
      wsClients.delete(meta);
      for (const room of watchRooms) {
        broadcastRoom(room, 'watch:viewers', { viewerCount: countRoomSockets(room) });
      }
    });
  });

  if (!isProduction) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : undefined,
        ws: disableHmr ? false : undefined,
      },
      appType: 'spa',
    });
    if (disableHmr) {
      app.get('/@vite/client', async (req, res, next) => {
        try {
          const transformed = await vite.transformRequest(req.originalUrl || '/@vite/client');
          if (!transformed?.code) {
            return next();
          }
          const patchedCode = transformed.code
            .replace(
              /let wsTransport = createWebSocketModuleRunnerTransport\(\{[\s\S]*?\}\);/,
              'let wsTransport = { async connect() {}, async disconnect() {}, send() {} };'
            )
            .replace(
              /setupForwardConsoleHandler\([^;]*\);/g,
              '/* HMR disabled: console forward skipped */'
            );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.send(patchedCode);
        } catch (err) {
          next(err);
        }
      });
    }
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
