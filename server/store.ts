import fs from 'node:fs';
import path from 'node:path';
import { PLATFORMS_SEED } from '../src/data/platforms';
import { SUBSCRIPTION_PLANS_SEED } from '../src/data/plans';
import {
  AuditLogEntry,
  HourlyPackageOffer,
  InvoiceItem,
  LiveStreamSession,
  LiveTranslationSessionRecord,
  LoginHistoryEntry,
  MediaNodeInfo,
  PlatformAccount,
  PlatformSpec,
  PlaylistLoopChannel,
  PostStreamReport,
  PromoCodeItem,
  RecordingItem,
  ScheduledBroadcast,
  ScopedApiKeyPublic,
  StudioScene,
  SubscriptionPlan,
  SupportTicket,
  SystemSettings,
  TeamMember,
  TrialActivationEvent,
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

export interface StoredApiKey extends ScopedApiKeyPublic {
  userId: string;
  keyHash: string;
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
  hourlyPackages: HourlyPackageOffer[];
  promoCodes: PromoCodeItem[];
  platformAccounts: StoredPlatformAccount[];
  streams: LiveStreamSession[];
  playlists: PlaylistLoopChannel[];
  postStreamReports: PostStreamReport[];
  scenes: StudioScene[];
  recordings: RecordingItem[];
  mediaFiles: StoredMediaFile[];
  schedules: ScheduledBroadcast[];
  chatMessages: UnifiedChatMessage[];
  chatMacros: Record<string, string[]>;
  bannedWords: Record<string, string[]>;
  walletBalances: Record<string, number>;
  walletTransactions: WalletTransaction[];
  invoices: InvoiceItem[];
  apiKeys: StoredApiKey[];
  notifications: StoredNotification[];
  supportTickets: SupportTicket[];
  teamMembers: TeamMember[];
  guestInvites: StoredGuestInvite[];
  mediaNodes: MediaNodeInfo[];
  auditLogs: AuditLogEntry[];
  trialEvents: TrialActivationEvent[];
  liveTranslationSessions: LiveTranslationSessionRecord[];
  contactMessages: StoredContactMessage[];
  systemSettings: SystemSettings;
}

const DEFAULT_HOURLY_PACKAGES: HourlyPackageOffer[] = [
  {
    id: 'pack-10h',
    nameFa: 'بسته ۱۰ ساعته پخش منعطف',
    nameEn: '10 Hours Pay-As-You-Go',
    hours: 10,
    priceRial: 3500000,
    isActive: true,
  },
  {
    id: 'pack-50h',
    nameFa: 'بسته ۵۰ ساعته حرفه‌ای',
    nameEn: '50 Hours Pro Pack',
    hours: 50,
    priceRial: 15000000,
    isActive: true,
  },
  {
    id: 'pack-100h',
    nameFa: 'بسته ۱۰۰ ساعته رویدادها',
    nameEn: '100 Hours Event Pack',
    hours: 100,
    priceRial: 27000000,
    isActive: true,
  },
];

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
    hourlyPackages: DEFAULT_HOURLY_PACKAGES,
    promoCodes: [],
    platformAccounts: [],
    streams: [],
    playlists: [],
    postStreamReports: [],
    scenes: [],
    recordings: [],
    mediaFiles: [],
    schedules: [],
    chatMessages: [],
    chatMacros: {},
    bannedWords: {},
    walletBalances: {},
    walletTransactions: [],
    invoices: [],
    apiKeys: [],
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
    trialEvents: [],
    liveTranslationSessions: [],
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
      rateConfig: {
        freeTrialEnabled: true,
        freeTrialHours: 24,
        trialActivationMode: 'auto_on_register',
        maxTrialsPerIp: 3,
        trialMaxDestinations: 2,
        usdToRialRate: 700000,
        taxPercent: 9,
        extraTrafficPerGbRial: 150000,
        extraStoragePerGbRial: 100000,
        extraDestinationPriceRial: 900000,
        aiMinuteRateRial: 50000,
        hourlyRateRial: 350000,
        referralBonusPercent: 10,
      },
      securityPolicy: {
        minPasswordLength: 8,
        requireStrongPassword: true,
        maxLoginAttempts: 5,
        lockoutMinutes: 15,
        apiRateLimitPerMin: 180,
        maxConcurrentSessions: 5,
        sessionIdleTimeoutMinutes: 120,
        enforceTwoFactorForStaff: false,
        strictSsrfGuard: true,
      },
      whiteLabel: {
        enabled: false,
        brandNameFa: 'کاسیت استریم',
        brandNameEn: 'Kasit Stream',
        customDomain: '',
        supportEmail: 'support@kasit.ir',
        primaryColor: '#22C6A3',
        hidePoweredBy: false,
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
    parsed.invoices = Array.isArray(parsed.invoices) ? parsed.invoices : [];
    parsed.hourlyPackages = Array.isArray(parsed.hourlyPackages) && parsed.hourlyPackages.length > 0
      ? parsed.hourlyPackages
      : DEFAULT_HOURLY_PACKAGES;
    parsed.promoCodes = Array.isArray(parsed.promoCodes) ? parsed.promoCodes : [];
    parsed.playlists = Array.isArray(parsed.playlists) ? parsed.playlists : [];
    parsed.postStreamReports = Array.isArray(parsed.postStreamReports) ? parsed.postStreamReports : [];
    parsed.apiKeys = Array.isArray(parsed.apiKeys) ? parsed.apiKeys : [];
    parsed.chatMacros = parsed.chatMacros && typeof parsed.chatMacros === 'object' ? parsed.chatMacros : {};
    parsed.teamMembers = Array.isArray(parsed.teamMembers)
      ? parsed.teamMembers.map((m) => ({
          ...m,
          assignedStreamIds: Array.isArray(m.assignedStreamIds) ? m.assignedStreamIds : [],
        }))
      : [];
    parsed.contactMessages = Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [];
    parsed.auditLogs = Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [];
    parsed.trialEvents = Array.isArray(parsed.trialEvents) ? parsed.trialEvents : [];
    parsed.liveTranslationSessions = Array.isArray(parsed.liveTranslationSessions)
      ? parsed.liveTranslationSessions
      : [];
    // Sync environment gateway flags cleanly without overwriting custom platform additions
    parsed.systemSettings.paymentGateways = {
      zarinpalConfigured: Boolean(process.env.ZARINPAL_MERCHANT_ID),
      zibalConfigured: Boolean(process.env.ZIBAL_MERCHANT),
      idpayConfigured: Boolean(process.env.IDPAY_API_KEY),
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    };
    parsed.systemSettings.smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    parsed.systemSettings.smsConfigured = Boolean(process.env.SMS_PROVIDER_KEY);
    parsed.systemSettings.rateConfig = {
      freeTrialEnabled: parsed.systemSettings.rateConfig?.freeTrialEnabled ?? true,
      freeTrialHours: parsed.systemSettings.rateConfig?.freeTrialHours ?? 24,
      trialActivationMode: parsed.systemSettings.rateConfig?.trialActivationMode ?? 'auto_on_register',
      maxTrialsPerIp: parsed.systemSettings.rateConfig?.maxTrialsPerIp ?? 3,
      trialMaxDestinations: parsed.systemSettings.rateConfig?.trialMaxDestinations ?? 2,
      usdToRialRate: parsed.systemSettings.rateConfig?.usdToRialRate ?? 700000,
      taxPercent: parsed.systemSettings.rateConfig?.taxPercent ?? 9,
      extraTrafficPerGbRial: parsed.systemSettings.rateConfig?.extraTrafficPerGbRial ?? 150000,
      extraStoragePerGbRial: parsed.systemSettings.rateConfig?.extraStoragePerGbRial ?? 100000,
      extraDestinationPriceRial: parsed.systemSettings.rateConfig?.extraDestinationPriceRial ?? 900000,
      aiMinuteRateRial: parsed.systemSettings.rateConfig?.aiMinuteRateRial ?? 50000,
      hourlyRateRial: parsed.systemSettings.rateConfig?.hourlyRateRial ?? 350000,
      referralBonusPercent: parsed.systemSettings.rateConfig?.referralBonusPercent ?? 10,
    };
    parsed.systemSettings.securityPolicy = {
      minPasswordLength: parsed.systemSettings.securityPolicy?.minPasswordLength ?? 8,
      requireStrongPassword: parsed.systemSettings.securityPolicy?.requireStrongPassword ?? true,
      maxLoginAttempts: parsed.systemSettings.securityPolicy?.maxLoginAttempts ?? 5,
      lockoutMinutes: parsed.systemSettings.securityPolicy?.lockoutMinutes ?? 15,
      apiRateLimitPerMin: parsed.systemSettings.securityPolicy?.apiRateLimitPerMin ?? 180,
      maxConcurrentSessions: parsed.systemSettings.securityPolicy?.maxConcurrentSessions ?? 5,
      sessionIdleTimeoutMinutes: parsed.systemSettings.securityPolicy?.sessionIdleTimeoutMinutes ?? 120,
      enforceTwoFactorForStaff: parsed.systemSettings.securityPolicy?.enforceTwoFactorForStaff ?? false,
      strictSsrfGuard: parsed.systemSettings.securityPolicy?.strictSsrfGuard ?? true,
    };
    parsed.systemSettings.whiteLabel = {
      enabled: parsed.systemSettings.whiteLabel?.enabled ?? false,
      brandNameFa: parsed.systemSettings.whiteLabel?.brandNameFa ?? 'کاسیت استریم',
      brandNameEn: parsed.systemSettings.whiteLabel?.brandNameEn ?? 'Kasit Stream',
      customDomain: parsed.systemSettings.whiteLabel?.customDomain ?? '',
      supportEmail: parsed.systemSettings.whiteLabel?.supportEmail ?? 'support@kasit.ir',
      primaryColor: parsed.systemSettings.whiteLabel?.primaryColor ?? '#22C6A3',
      hidePoweredBy: parsed.systemSettings.whiteLabel?.hidePoweredBy ?? false,
    };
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
