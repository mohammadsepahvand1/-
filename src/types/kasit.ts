export type LanguageCode = 'fa' | 'en' | 'ar';
export type ThemeMode = 'dark' | 'light';
export type CurrencyDisplay = 'toman' | 'rial' | 'usd';

export enum UserRole {
  SuperAdmin = 'super_admin',
  Admin = 'admin',
  Support = 'support',
  Moderator = 'moderator',
  OrganizationOwner = 'organization_owner',
  TeamManager = 'team_manager',
  StreamOperator = 'stream_operator',
  Editor = 'editor',
  Viewer = 'viewer',
  NormalUser = 'normal_user',
}

export type PlatformCategory = 'international' | 'iranian' | 'infrastructure';
export type PlatformVerificationStatus = 'verified' | 'per_channel_url' | 'needs_review';
export type StreamProtocol = 'RTMP' | 'RTMPS' | 'SRT';
export type AspectRatioMode = '16:9' | '9:16' | '1:1';
export type VideoCodec = 'H.264' | 'H.265' | 'AV1';
export type AudioCodec = 'AAC' | 'Opus';
export type HardwareAccel = 'none' | 'nvenc' | 'qsv' | 'vaapi';

export interface PlatformSpec {
  id: string;
  slug: string;
  nameFa: string;
  nameEn: string;
  nameAr: string;
  category: PlatformCategory;
  website: string;
  liveDashboardUrl: string;
  defaultServerUrl: string | null;
  protocols: StreamProtocol[];
  verificationStatus: PlatformVerificationStatus;
  maxResolution: '720p' | '1080p' | '1440p' | '2160p';
  maxFps: 25 | 30 | 50 | 60;
  maxBitrateKbps: number;
  supportedAspectRatios: AspectRatioMode[];
  oauthAvailable: boolean;
  brandColor: string;
  keyGuideFa: string[];
  keyGuideEn: string[];
  keyGuideAr: string[];
  notesFa?: string;
  notesEn?: string;
  notesAr?: string;
}

export interface UserSessionInfo {
  id: string;
  deviceName: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  lastActiveAt: string;
  isCurrent?: boolean;
}

export interface LoginHistoryEntry {
  id: string;
  ipAddress: string;
  userAgent: string;
  status: 'success' | 'failed';
  createdAt: string;
}

export interface UserAccount {
  id: string;
  email: string;
  phone: string;
  username: string;
  fullName: string;
  role: UserRole;
  avatarUrl?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  twoFactorEnabled: boolean;
  preferredLanguage: LanguageCode;
  currencyDisplay: CurrencyDisplay;
  consentAcceptedAt: string;
  planId: string;
  createdAt: string;
}

export interface PlatformAccount {
  id: string;
  userId: string;
  platformSlug: string;
  accountLabel: string;
  protocol: StreamProtocol;
  serverUrl: string;
  maskedStreamKey: string;
  hasKey: boolean;
  isEnabled: boolean;
  oauthConnected: boolean;
  connectionStatus: 'idle' | 'ready' | 'live' | 'reconnecting' | 'error';
  lastError: string | null;
  retryCount: number;
  lastConnectedAt: string | null;
  createdAt: string;
}

export interface StreamQualityProfile {
  resolution: '240p' | '360p' | '480p' | '720p' | '1080p' | '1440p' | '2160p';
  fps: 24 | 25 | 30 | 50 | 60;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  keyframeIntervalSec: number;
  sampleRateHz: 44100 | 48000;
  audioChannels: 1 | 2;
  videoCodec: VideoCodec;
  audioCodec: AudioCodec;
  hwAccel: HardwareAccel;
  aspectRatio: AspectRatioMode;
  cropMode: 'scale' | 'crop' | 'pad';
  adaptiveBitrate: boolean;
}

export interface StreamDestinationBinding {
  id: string;
  platformAccountId: string;
  platformSlug: string;
  accountLabel: string;
  enabled: boolean;
  status: 'idle' | 'connecting' | 'streaming' | 'reconnecting' | 'stopped' | 'error';
  actualBitrateKbps: number | null;
  droppedFrames: number | null;
  uptimeSeconds: number;
  retryAttempts: number;
  circuitBreakerOpen: boolean;
  lastError: string | null;
  customProfile?: Partial<StreamQualityProfile>;
}

export interface LiveStreamSession {
  id: string;
  userId: string;
  title: string;
  description: string;
  ingestType: 'obs_rtmp' | 'web_studio' | 'mobile_webrtc' | 'prerecorded';
  ingestUrl: string;
  maskedIngestKey: string;
  status: 'offline' | 'starting' | 'live' | 'stopping' | 'error';
  startedAt: string | null;
  endedAt: string | null;
  totalDurationSeconds: number;
  recordEnabled: boolean;
  recordFormat: 'mp4' | 'mkv';
  qualityProfile: StreamQualityProfile;
  destinations: StreamDestinationBinding[];
  assignedNodeId: string | null;
  createdAt: string;
}

export interface StudioScene {
  id: string;
  userId: string;
  name: string;
  layout: 'solo' | 'pip' | 'split' | 'screen_main';
  aspectRatio: AspectRatioMode;
  lowerThirdTitle: string;
  lowerThirdSubtitle: string;
  tickerText: string;
  showWatermark: boolean;
  virtualBgMode: 'none' | 'blur' | 'slate_studio';
  createdAt: string;
}

export interface RecordingItem {
  id: string;
  userId: string;
  streamId: string | null;
  title: string;
  format: 'mp4' | 'mkv' | 'webm';
  resolution: string;
  durationSeconds: number;
  sizeBytes: number;
  retentionDays: number;
  status: 'ready' | 'processing' | 'incomplete';
  createdAt: string;
}

export interface ScheduledBroadcast {
  id: string;
  userId: string;
  title: string;
  type: 'live_studio' | 'obs_rtmp' | 'prerecorded_playlist';
  startAt: string;
  endAt: string;
  destinationIds: string[];
  loopPlaylist: boolean;
  prerecordedNoticeAccepted: boolean;
  status: 'scheduled' | 'running' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface UnifiedChatMessage {
  id: string;
  userId?: string;
  streamId: string;
  platformSlug: string;
  senderName: string;
  message: string;
  detectedLang: LanguageCode;
  translatedText?: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  isSpam: boolean;
  isPinned: boolean;
  createdAt: string;
}

export interface SubscriptionPlan {
  id: string;
  code: 'free' | 'basic' | 'pro' | 'business' | 'enterprise' | 'custom';
  nameFa: string;
  nameEn: string;
  nameAr: string;
  audienceFa: string;
  audienceEn: string;
  audienceAr: string;
  priceMonthlyRial: number;
  maxDestinations: number;
  maxConcurrentStreams: number;
  maxResolution: string;
  maxBitrateKbps: number;
  maxMonthlyHours: number;
  maxTrafficGb: number;
  storageGb: number;
  recordingEnabled: boolean;
  aiEnabled: boolean;
  teamMembersLimit: number;
  trialDays: number;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'credit' | 'debit' | 'refund' | 'referral_bonus';
  amountRial: number;
  description: string;
  gateway: string | null;
  status: 'completed' | 'pending' | 'failed';
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  subject: string;
  category: 'technical' | 'billing' | 'platform' | 'security';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  messages: Array<{
    id: string;
    senderRole: 'user' | 'support';
    senderName: string;
    body: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface MediaNodeInfo {
  id: string;
  name: string;
  region: 'ir-thr' | 'ir-mhd' | 'eu-fra' | 'eu-lon' | 'me-dxb';
  role: 'ingest' | 'relay' | 'transcode' | 'hybrid';
  status: 'healthy' | 'degraded' | 'offline';
  cpuPercent: number | null;
  ramPercent: number | null;
  gpuPercent: number | null;
  bandwidthMbps: number | null;
  activeStreams: number;
  maxStreams: number;
  lastHeartbeatAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  ipAddress: string;
  createdAt: string;
}

export interface SystemSettings {
  siteTitleFa: string;
  siteTitleEn: string;
  maintenanceMode: boolean;
  aiEnabledGlobal: boolean;
  aiModels: {
    fasterWhisper: boolean;
    vosk: boolean;
    sileroVad: boolean;
    rnnoise: boolean;
    multilingualTranslate: boolean;
  };
  paymentGateways: {
    zarinpalConfigured: boolean;
    zibalConfigured: boolean;
    idpayConfigured: boolean;
    stripeConfigured: boolean;
  };
  smtpConfigured: boolean;
  smsConfigured: boolean;
  defaultRetentionDays: number;
}

export type ActivityLogCategory = 'stream' | 'system' | 'security' | 'billing' | 'recording';

export interface ActivityLogEvent {
  id: string;
  category: ActivityLogCategory;
  eventType: string;
  title: string;
  detail: string;
  status: string;
  meta?: string;
  timestamp: string;
}

export interface ActivityStreamSummary {
  id: string;
  title: string;
  ingestType: LiveStreamSession['ingestType'];
  status: LiveStreamSession['status'];
  resolution: string;
  fps: number;
  videoBitrateKbps: number;
  destinationsCount: number;
  totalDurationSeconds: number;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}
