import { CurrencyDisplay, LanguageCode } from '../types/kasit';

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
    const safeRate = usdToRialRate > 0 ? usdToRialRate : 700000;
    const usd = Math.max(1, Math.round(amountRial / safeRate));
    const formatted = new Intl.NumberFormat('en-US').format(usd);
    return `$${formatted}`;
  }
  const formatted = new Intl.NumberFormat(locale).format(amountRial);
  return lang === 'fa' ? `${formatted} ریال` : lang === 'ar' ? `${formatted} ريال` : `${formatted} IRR`;
}

export function formatTrialRemaining(expiresAt: string | null | undefined, lang: LanguageCode): string {
  if (!expiresAt) return '';
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return lang === 'fa' ? 'پایان‌یافته' : lang === 'ar' ? 'منتهية' : 'Expired';
  }
  const totalMinutes = Math.max(1, Math.floor(diffMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (lang === 'fa') {
    return hours > 0 ? `${hours} ساعت و ${mins} دقیقه` : `${mins} دقیقه`;
  }
  if (lang === 'ar') {
    return hours > 0 ? `${hours} س و ${mins} د` : `${mins} دقيقة`;
  }
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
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
