import fs from 'node:fs';
import path from 'node:path';
import { PLATFORMS_SEED } from '../src/data/platforms';
import { SUBSCRIPTION_PLANS_SEED } from '../src/data/plans';
import {
  AuditLogEntry,
  LiveStreamSession,
  LoginHistoryEntry,
  MediaNodeInfo,
  PlatformAccount,
  PlatformSpec,
  RecordingItem,
  ScheduledBroadcast,
  StudioScene,
  SubscriptionPlan,
  SupportTicket,
  SystemSettings,
  UnifiedChatMessage,
  UserAccount,
  UserSessionInfo,
  WalletTransaction,
} from '../src/types/kasit';

export interface StoredUser extends UserAccount {
  passwordHash: string;
}

export interface StoredPlatformAccount extends PlatformAccount {
  encryptedStreamKey: string;
}

export interface StoredSession extends UserSessionInfo {
  userId: string;
  tokenHash: string;
}

export interface StoredNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  eventType: string;
  read: boolean;
  createdAt: string;
}

export interface StoredMediaFile {
  id: string;
  userId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  uploadStatus: 'uploading' | 'completed';
  uploadedBytes: number;
  createdAt: string;
}

export interface StoredTeamMember {
  id: string;
  ownerUserId: string;
  email: string;
  name: string;
  role: string;
  status: 'active' | 'invited';
  createdAt: string;
}

export interface StoredGuestInvite {
  id: string;
  userId: string;
  roomCode: string;
  guestName: string;
  status: 'waiting' | 'admitted' | 'muted' | 'removed';
  micMuted: boolean;
  camEnabled: boolean;
  createdAt: string;
}

export interface StoredContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface KasitStore {
  users: StoredUser[];
  sessions: StoredSession[];
  loginHistory: Array<LoginHistoryEntry & { userId: string }>;
  platforms: PlatformSpec[];
  plans: SubscriptionPlan[];
  platformAccounts: StoredPlatformAccount[];
  streams: LiveStreamSession[];
  scenes: StudioScene[];
  recordings: RecordingItem[];
  mediaFiles: StoredMediaFile[];
  schedules: ScheduledBroadcast[];
  chatMessages: UnifiedChatMessage[];
  bannedWords: Record<string, string[]>;
  walletBalances: Record<string, number>;
  walletTransactions: WalletTransaction[];
  notifications: StoredNotification[];
  supportTickets: SupportTicket[];
  teamMembers: StoredTeamMember[];
  guestInvites: StoredGuestInvite[];
  mediaNodes: MediaNodeInfo[];
  auditLogs: AuditLogEntry[];
  contactMessages: StoredContactMessage[];
  systemSettings: SystemSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'kasit-store.json');

function createCleanInitialStore(): KasitStore {
  const now = new Date().toISOString();
  return {
    // Strictly empty of mock users, fake keys, fake payments, or fake streams
    users: [],
    sessions: [],
    loginHistory: [],
    platforms: PLATFORMS_SEED,
    plans: SUBSCRIPTION_PLANS_SEED,
    platformAccounts: [],
    streams: [],
    scenes: [],
    recordings: [],
    mediaFiles: [],
    schedules: [],
    chatMessages: [],
    bannedWords: {},
    walletBalances: {},
    walletTransactions: [],
    notifications: [],
    supportTickets: [],
    teamMembers: [],
    guestInvites: [],
    mediaNodes: [
      {
        id: 'node-ir-thr-01',
        name: 'Tehran Ingest & Relay 01',
        region: 'ir-thr',
        role: 'hybrid',
        status: 'healthy',
        cpuPercent: null,
        ramPercent: null,
        gpuPercent: null,
        bandwidthMbps: null,
        activeStreams: 0,
        maxStreams: 250,
        lastHeartbeatAt: now,
      },
      {
        id: 'node-eu-fra-01',
        name: 'Frankfurt Global Relay 01',
        region: 'eu-fra',
        role: 'relay',
        status: 'healthy',
        cpuPercent: null,
        ramPercent: null,
        gpuPercent: null,
        bandwidthMbps: null,
        activeStreams: 0,
        maxStreams: 500,
        lastHeartbeatAt: now,
      },
    ],
    auditLogs: [],
    contactMessages: [],
    systemSettings: {
      siteTitleFa: 'کاسیت استریم',
      siteTitleEn: 'Kasit Stream',
      maintenanceMode: false,
      aiEnabledGlobal: true,
      aiModels: {
        fasterWhisper: true,
        vosk: true,
        sileroVad: true,
        rnnoise: true,
        multilingualTranslate: true,
      },
      paymentGateways: {
        zarinpalConfigured: Boolean(process.env.ZARINPAL_MERCHANT_ID),
        zibalConfigured: Boolean(process.env.ZIBAL_MERCHANT),
        idpayConfigured: Boolean(process.env.IDPAY_API_KEY),
        stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      },
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
      smsConfigured: Boolean(process.env.SMS_PROVIDER_KEY),
      defaultRetentionDays: 30,
    },
  };
}

let cachedStore: KasitStore | null = null;

export function loadStore(): KasitStore {
  if (cachedStore) return cachedStore;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    cachedStore = createCleanInitialStore();
    saveStore(cachedStore);
    return cachedStore;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as KasitStore;
    const seedSlugs = new Set(PLATFORMS_SEED.map((p) => p.slug));
    const removedNonLiveSlugs = new Set(['tamasha', 'namasha', 'virasty']);
    const customPlatforms = (parsed.platforms || []).filter(
      (p) => !seedSlugs.has(p.slug) && !removedNonLiveSlugs.has(p.slug)
    );
    parsed.platforms = [...PLATFORMS_SEED, ...customPlatforms];
    // Sync environment gateway flags cleanly without overwriting custom platform additions
    parsed.systemSettings.paymentGateways = {
      zarinpalConfigured: Boolean(process.env.ZARINPAL_MERCHANT_ID),
      zibalConfigured: Boolean(process.env.ZIBAL_MERCHANT),
      idpayConfigured: Boolean(process.env.IDPAY_API_KEY),
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    };
    parsed.systemSettings.smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    parsed.systemSettings.smsConfigured = Boolean(process.env.SMS_PROVIDER_KEY);
    cachedStore = parsed;
    return cachedStore;
  } catch {
    cachedStore = createCleanInitialStore();
    saveStore(cachedStore);
    return cachedStore;
  }
}

export function saveStore(store: KasitStore): void {
  cachedStore = store;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}
