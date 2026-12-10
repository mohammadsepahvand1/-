import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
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
  LiveStreamSession,
  PlatformSpec,
  StreamDestinationBinding,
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

function toPublicUser(u: StoredUser) {
  const { passwordHash: _ph, ...safe } = u;
  return safe;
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

function broadcastUser(userId: string, event: string, payload: unknown) {
  broadcastRoom(`user:${userId}`, event, payload);
}

async function startServer() {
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
      requiresAdminClaim: !hasAdmin && !process.env.ADMIN_BOOTSTRAP_PASSCODE,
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
    recordAudit(adminUser.id, adminUser.fullName, 'ADMIN_CLAIMED', 'user', adminUser.id, req.ip || '0.0.0.0');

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

    const now = new Date().toISOString();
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
      ipAddress: req.ip || '0.0.0.0',
      userAgent: sanitizeText(req.headers['user-agent'] || '', 240),
      createdAt: now,
      lastActiveAt: now,
    });
    store.notifications.unshift({
      id: crypto.randomUUID(),
      userId: newUser.id,
      title: 'خوش آمدید به کاسیت استریم',
      body: 'حساب کاربری شما با موفقیت ایجاد شد. برای امنیت بیشتر تأیید ایمیل/موبایل را تکمیل کنید.',
      eventType: 'account_created',
      read: false,
      createdAt: now,
    });
    saveStore(store);

    res.status(201).json({ token: rawToken, user: toPublicUser(newUser) });
  });

  api.post('/auth/login', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const otpCode = sanitizeText(req.body?.otpCode, 10);
    const ip = req.ip || '0.0.0.0';
    const rateKey = `${ip}:${identifier}`;

    const attempt = loginAttempts.get(rateKey);
    if (attempt && attempt.lockedUntil > Date.now()) {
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
      loginAttempts.set(rateKey, {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? Date.now() + 5 * 60 * 1000 : 0,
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
        saveStore(store);
      }
      res.status(401).json({ error: 'Invalid credentials' });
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
    const now = new Date().toISOString();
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
      userId: req.user!.id,
      title: `پخش زنده شروع شد: ${stream.title}`,
      body: `خروجی برای ${stream.destinations.filter((d) => d.enabled).length} مقصد فعال آماده ارسال است.`,
      eventType: 'stream_started',
      read: false,
      createdAt: now,
    });
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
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
    for (const dest of stream.destinations) {
      dest.status = 'stopped';
      dest.uptimeSeconds += elapsed;
      dest.actualBitrateKbps = null;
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
    const node = store.mediaNodes.find((n) => n.id === stream.assignedNodeId);
    if (node) {
      node.activeStreams = store.streams.filter((s) => s.status === 'live' && s.assignedNodeId === node.id).length;
    }
    saveStore(store);
    broadcastUser(req.user!.id, 'stream:updated', stream);
    res.json({ stream });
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
    } else {
      dest.status = 'idle';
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
    res.json({ guest });
  });

  api.delete('/studio/guests/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    store.guestInvites = store.guestInvites.filter(
      (g) => !(g.id === req.params.id && g.userId === req.user!.id)
    );
    saveStore(store);
    res.json({ ok: true });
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
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const prompt = `Task: ${task}. Language: ${targetLang}. Input: "${inputText}". Respond concisely and cleanly in JSON or plain structured text without markdown bloat.`;
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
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
    res.json({ plans: store.plans });
  });

  api.get('/wallet', requireAuth, (req: AuthedRequest, res) => {
    const store = loadStore();
    const balanceRial = store.walletBalances[req.user!.id] || 0;
    const transactions = store.walletTransactions.filter((t) => t.userId === req.user!.id);
    res.json({
      balanceRial,
      transactions,
      gateways: store.systemSettings.paymentGateways,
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

  api.post('/subscriptions/change', requireAuth, (req: AuthedRequest, res) => {
    const planId = sanitizeText(req.body?.planId, 60);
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
    const balance = store.walletBalances[dbUser.id] || 0;
    if (plan.priceMonthlyRial > 0 && balance < plan.priceMonthlyRial) {
      res.status(400).json({
        error: 'Insufficient wallet balance for this plan. Please top up your wallet first.',
        code: 'INSUFFICIENT_BALANCE',
      });
      return;
    }
    const now = new Date().toISOString();
    if (plan.priceMonthlyRial > 0) {
      store.walletBalances[dbUser.id] = balance - plan.priceMonthlyRial;
      store.walletTransactions.unshift({
        id: crypto.randomUUID(),
        userId: dbUser.id,
        type: 'debit',
        amountRial: plan.priceMonthlyRial,
        description: `Subscription activation: ${plan.nameEn}`,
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
    res.json({ user: toPublicUser(dbUser), balanceRial: store.walletBalances[dbUser.id] });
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

  api.get('/admin/overview', requireAuth, adminOnly, (_req: AuthedRequest, res) => {
    const store = loadStore();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMemPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);
    const load1m = os.loadavg()[0];
    const cpuCount = os.cpus().length || 1;
    const cpuPercent = Math.min(100, Math.round((load1m / cpuCount) * 100));

    res.json({
      users: store.users.map(toPublicUser),
      plans: store.plans,
      platformsCount: store.platforms.length,
      streamsSummary: {
        total: store.streams.length,
        live: store.streams.filter((s) => s.status === 'live').length,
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
      auditLogs: store.auditLogs.slice(0, 100),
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
    target.role = role;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `ROLE_CHANGED_TO_${role}`, 'user', target.id, req.ip || '0.0.0.0');
    res.json({ user: toPublicUser(target) });
  });

  api.patch('/admin/users/:id/plan', requireAuth, adminOnly, (req: AuthedRequest, res) => {
    const planId = sanitizeText(req.body?.planId, 60);
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    const plan = store.plans.find((p) => p.id === planId);
    if (!target || !plan) {
      res.status(404).json({ error: 'User or plan not found' });
      return;
    }
    target.planId = plan.id;
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, `PLAN_CHANGED_TO_${plan.code}`, 'user', target.id, req.ip || '0.0.0.0');
    res.json({ user: toPublicUser(target) });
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
    saveStore(store);
    recordAudit(req.user!.id, req.user!.fullName, 'SETTINGS_UPDATED', 'system', 'global', req.ip || '0.0.0.0');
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
