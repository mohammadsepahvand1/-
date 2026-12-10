import { CurrencyDisplay, LanguageCode, TrialActivationMode, TrialActivationStatus } from '../types/kasit';

export function formatMoney(
  amountRial: number,
  display: CurrencyDisplay,
  lang: LanguageCode,
  usdToRialRate = 700000
): string {
  if (amountRial === 0) {
    return lang === 'fa' ? 'رایگان' : lang === 'ar' ? 'مجاني' : 'Free';
  }
  const locale = lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar-EG' : 'en-US';
  if (display === 'toman') {
    const toman = Math.round(amountRial / 10);
    const formatted = new Intl.NumberFormat(locale).format(toman);
    return lang === 'fa' ? `${formatted} تومان` : lang === 'ar' ? `${formatted} تومان` : `${formatted} Toman`;
  }
  if (display === 'usd') {
    const rate = usdToRialRate > 0 ? usdToRialRate : 700000;
    const usd = (amountRial / rate).toFixed(amountRial < rate ? 2 : 0);
    const formatted = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(usd));
    return `$${formatted}`;
  }
  const formatted = new Intl.NumberFormat(locale).format(amountRial);
  return lang === 'fa' ? `${formatted} ریال` : lang === 'ar' ? `${formatted} ريال` : `${formatted} IRR`;
}

export function getTrialStatusLabel(status: TrialActivationStatus | undefined, lang: LanguageCode): string {
  switch (status) {
    case 'active':
      return lang === 'fa' ? 'فعال (در حال استفاده)' : 'Active';
    case 'pending_verification':
      return lang === 'fa' ? 'در انتظار تأیید ایمیل/موبایل' : 'Pending Verification';
    case 'ready_to_claim':
      return lang === 'fa' ? 'آماده فعال‌سازی' : 'Ready to Activate';
    case 'pending_approval':
      return lang === 'fa' ? 'در صف تایید مدیریت' : 'Pending Admin Approval';
    case 'expired':
      return lang === 'fa' ? 'منقضی‌شده' : 'Expired';
    case 'converted':
      return lang === 'fa' ? 'تبدیل‌شده به اشتراک' : 'Converted to Paid';
    case 'revoked':
      return lang === 'fa' ? 'لغوشده توسط مدیر' : 'Revoked';
    case 'blocked_duplicate_ip':
      return lang === 'fa' ? 'مسدود (تعدد IP)' : 'Blocked (Duplicate IP)';
    case 'exempt':
      return lang === 'fa' ? 'معاف / دسترسی مدیریتی' : 'Staff Exempt';
    default:
      return lang === 'fa' ? 'نامشخص' : 'Unknown';
  }
}

export function getTrialModeLabel(mode: TrialActivationMode | undefined, lang: LanguageCode): string {
  switch (mode) {
    case 'auto_on_register':
      return lang === 'fa' ? 'شروع خودکار لحظه ثبت‌نام' : 'Auto on Signup';
    case 'after_verification':
      return lang === 'fa' ? 'پس از تأیید ایمیل یا موبایل' : 'After Email/Phone OTP';
    case 'on_first_stream':
      return lang === 'fa' ? 'با کلیک کاربر یا اولین پخش' : 'On Claim or First Stream';
    case 'manual_admin_approval':
      return lang === 'fa' ? 'تأیید دستی مدیر سیستم' : 'Manual Admin Approval';
    default:
      return lang === 'fa' ? 'شروع خودکار لحظه ثبت‌نام' : 'Auto on Signup';
  }
}

export function formatRemainingTrial(
  trialEndsAt: string | null | undefined,
  lang: LanguageCode,
  trialStatus?: TrialActivationStatus
): {
  active: boolean;
  expired: boolean;
  label: string;
} {
  if (trialStatus === 'exempt') {
    return { active: true, expired: false, label: lang === 'fa' ? 'دسترسی کامل سازمانی / مدیریتی' : 'Unlimited Staff Access' };
  }
  if (trialStatus === 'converted') {
    return { active: true, expired: false, label: lang === 'fa' ? 'ارتقایافته به پلن پولی / بسته ساعتی' : 'Upgraded to Paid Plan' };
  }
  if (trialStatus === 'pending_verification') {
    return {
      active: false,
      expired: false,
      label: lang === 'fa' ? 'در انتظار تأیید ایمیل یا موبایل برای فعال‌سازی ۱ روزه' : 'Verify email or phone to activate 1-day trial',
    };
  }
  if (trialStatus === 'ready_to_claim') {
    return {
      active: false,
      expired: false,
      label: lang === 'fa' ? 'اعتبار ۱ روزه آماده فعال‌سازی است' : '1-day free trial ready to activate',
    };
  }
  if (trialStatus === 'pending_approval') {
    return {
      active: false,
      expired: false,
      label: lang === 'fa' ? 'در صف بررسی و تایید مدیر سیستم' : 'Awaiting admin activation approval',
    };
  }
  if (trialStatus === 'revoked' || trialStatus === 'blocked_duplicate_ip') {
    return {
      active: false,
      expired: true,
      label: getTrialStatusLabel(trialStatus, lang),
    };
  }
  if (!trialEndsAt) {
    return { active: false, expired: false, label: lang === 'fa' ? 'نامحدود' : 'Unlimited' };
  }
  const diffMs = new Date(trialEndsAt).getTime() - Date.now();
  if (diffMs <= 0) {
    return {
      active: false,
      expired: true,
      label: lang === 'fa' ? 'دوره ۱ روزه رایگان به پایان رسیده است' : '1-day free trial expired',
    };
  }
  const hours = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return {
    active: true,
    expired: false,
    label:
      lang === 'fa'
        ? `${hours} ساعت و ${mins} دقیقه از دوره رایگان باقی مانده`
        : `${hours}h ${mins}m left in 1-day trial`,
  };
}

export function formatNumber(value: number, lang: LanguageCode): string {
  const locale = lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.NumberFormat(locale).format(value);
}

export function formatDateTime(iso: string | null, lang: LanguageCode): string {
  if (!iso) {
    return lang === 'fa' ? 'در دسترس نیست' : lang === 'ar' ? 'غير متاح' : 'Unavailable';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return lang === 'fa' ? 'نامشخص' : lang === 'ar' ? 'غير معروف' : 'Unknown';
  }
  if (lang === 'fa') {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
  if (lang === 'ar') {
    return new Intl.DateTimeFormat('ar-SA', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatBytes(bytes: number, lang: LanguageCode): string {
  if (bytes <= 0) return lang === 'fa' ? '۰ بایت' : '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1);
  return `${val} ${units[i]}`;
}

export function calculateCapacity(concurrentStreams: number, inputBitrateKbps: number, avgDestinations: number) {
  const inboundMbps = (concurrentStreams * inputBitrateKbps) / 1000;
  const outboundMbps = inboundMbps * avgDestinations;
  return {
    inboundMbps: Number(inboundMbps.toFixed(2)),
    outboundMbps: Number(outboundMbps.toFixed(2)),
    totalMbps: Number((inboundMbps + outboundMbps).toFixed(2)),
  };
}
