import React from 'react';
import { useApp } from '../../context/AppContext';

export const PrivacyPage: React.FC = () => {
  const { lang } = useApp();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? 'سیاست حفظ حریم خصوصی' : 'Privacy Policy'}
      </h1>
      <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          {lang === 'fa'
            ? '۱. کلیدهای استریم و توکن‌های دسترسی با استاندارد AES-256-GCM رمزگذاری شده و در هیچ لاگ عمومی یا گزارش مانیتورینگ ذخیره نمی‌شوند.'
            : '1. Stream keys and tokens are encrypted at rest with AES-256-GCM and never written to telemetry logs.'}
        </p>
        <p>
          {lang === 'fa'
            ? '۲. درخواست مجوز دوربین و میکروفون در استودیوی مرورگر تنها در لحظه انتخاب کاربر و با رضایت صریح انجام می‌شود.'
            : '2. Browser camera and microphone permissions are requested only upon explicit user action inside Web Studio.'}
        </p>
        <p>
          {lang === 'fa'
            ? '۳. کاربر در هر زمان می‌تواند از بخش پروفایل نسخه خروجی اطلاعات شخصی خود را دریافت کرده یا حساب کاربری خود را به‌طور کامل حذف کند.'
            : '3. Users may export their personal data or permanently delete their account from Profile settings at any time.'}
        </p>
        <p>
          {lang === 'fa'
            ? '۴. کلیدهای توسعه‌دهندگان (X-API-Key) به‌صورت Hash یک‌طرفه ذخیره شده و قابلیت محدودسازی IP و لغو فوری دارند.'
            : '4. Developer API keys (X-API-Key) are hashed with SHA-256 before storage and support IP allowlists and instant revocation.'}
        </p>
      </div>
    </div>
  );
};
