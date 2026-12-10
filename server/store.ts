import fs from 'node:fs';
import path from 'node:path';
import { PLATFORMS_SEED } from '../src/data/platforms';
import { SUBSCRIPTION_PLANS_SEED } from '../src/data/plans';
import {
  AdminAlertIncident,
  AdminAlertRule,
  AuditLogEntry,
  ChannelTipEntry,
  FailedLoginAttempt,
  HighlightClip,
  LiveStreamSession,
  LoginHistoryEntry,
  MediaNodeInfo,
  PaygUsageRecord,
  PayoutRequest,
  PlatformAccount,
  PlatformSpec,
  PromoCode,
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
  failedLogins: FailedLoginAttempt[];
  contactMessages: StoredContactMessage[];
  highlights: HighlightClip[];
  paygUsageRecords: PaygUsageRecord[];
  channelTips: ChannelTipEntry[];
  payoutRequests: PayoutRequest[];
  promoCodes: PromoCode[];
  alertRules: AdminAlertRule[];
  alertIncidents: AdminAlertIncident[];
  systemSettings: SystemSettings;
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const STORE_PATH = path.join(DATA_DIR, 'kasit-store.json');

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
    failedLogins: [],
    contactMessages: [],
    highlights: [],
    paygUsageRecords: [],
    channelTips: [],
    payoutRequests: [],
    promoCodes: [],
    alertRules: [
      {
        id: 'rule-disk-80',
        nameFa: 'هشدار پر شدن دیسک ذخیره‌سازی',
        nameEn: 'Storage Volume High Watermark',
        metric: 'disk_usage_percent',
        threshold: 80,
        enabled: true,
        autoAction: 'notify_only',
        lastTriggeredAt: null,
        triggerCount: 0,
      },
      {
        id: 'rule-ram-90',
        nameFa: 'مصرف بحرانی حافظه RAM سرور',
        nameEn: 'Host RAM Critical Threshold',
        metric: 'host_ram_percent',
        threshold: 90,
        enabled: true,
        autoAction: 'notify_only',
        lastTriggeredAt: null,
        triggerCount: 0,
      },
      {
        id: 'rule-failed-logins',
        nameFa: 'افزایش ناگهانی ورود ناموفق (۱۵ دقیقه)',
        nameEn: 'Failed Login Spike (15m Window)',
        metric: 'failed_logins_15m',
        threshold: 10,
        enabled: true,
        autoAction: 'lock_top_ip',
        lastTriggeredAt: null,
        triggerCount: 0,
      },
      {
        id: 'rule-nodes-offline',
        nameFa: 'از دسترس خارج شدن گره رسانه',
        nameEn: 'Media Node Offline Alert',
        metric: 'offline_media_nodes',
        threshold: 1,
        enabled: true,
        autoAction: 'notify_only',
        lastTriggeredAt: null,
        triggerCount: 0,
      },
    ],
    alertIncidents: [],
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
      freeTrialHours: 24,
      defaultTrialPlanId: 'plan-pro',
      usdToRialRate: 700000,
      paygRates: {
        enabled: true,
        rialPerStreamHour: 150000,
        rialPerExtraDestinationHour: 50000,
        rialPerGbTraffic: 40000,
      },
      financeConfig: {
        minPayoutRial: 500000,
        settlementNoteFa: 'تسویه حساب‌های بانکی پس از بررسی مدیریت طی ۲۴ ساعت کاری واریز می‌شود.',
        settlementNoteEn: 'Bank settlements are processed within 24 business hours upon admin approval.',
      },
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
    // Sync environment gateway flags cleanly without overwriting custom platform additions
    parsed.systemSettings.paymentGateways = {
      zarinpalConfigured: Boolean(process.env.ZARINPAL_MERCHANT_ID),
      zibalConfigured: Boolean(process.env.ZIBAL_MERCHANT),
      idpayConfigured: Boolean(process.env.IDPAY_API_KEY),
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    };
    parsed.systemSettings.smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    parsed.systemSettings.smsConfigured = Boolean(process.env.SMS_PROVIDER_KEY);
    if (!Array.isArray(parsed.failedLogins)) {
      parsed.failedLogins = [];
    }
    if (typeof parsed.systemSettings.freeTrialHours !== 'number') {
      parsed.systemSettings.freeTrialHours = 24;
    }
    if (!parsed.systemSettings.defaultTrialPlanId) {
      parsed.systemSettings.defaultTrialPlanId = 'plan-pro';
    }
    if (typeof parsed.systemSettings.usdToRialRate !== 'number') {
      parsed.systemSettings.usdToRialRate = 700000;
    }
    if (!parsed.systemSettings.paygRates) {
      parsed.systemSettings.paygRates = {
        enabled: true,
        rialPerStreamHour: 150000,
        rialPerExtraDestinationHour: 50000,
        rialPerGbTraffic: 40000,
      };
    }
    if (!Array.isArray(parsed.highlights)) parsed.highlights = [];
    if (!Array.isArray(parsed.paygUsageRecords)) parsed.paygUsageRecords = [];
    if (!Array.isArray(parsed.channelTips)) parsed.channelTips = [];
    if (!Array.isArray(parsed.payoutRequests)) parsed.payoutRequests = [];
    if (!Array.isArray(parsed.promoCodes)) parsed.promoCodes = [];
    if (!parsed.systemSettings.financeConfig) {
      parsed.systemSettings.financeConfig = {
        minPayoutRial: 500000,
        settlementNoteFa: 'تسویه حساب‌های بانکی پس از بررسی مدیریت طی ۲۴ ساعت کاری واریز می‌شود.',
        settlementNoteEn: 'Bank settlements are processed within 24 business hours upon admin approval.',
      };
    }
    if (!Array.isArray(parsed.alertRules) || parsed.alertRules.length === 0) {
      parsed.alertRules = createCleanInitialStore().alertRules;
    }
    if (!Array.isArray(parsed.alertIncidents)) parsed.alertIncidents = [];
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
