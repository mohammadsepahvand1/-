import React from 'react';
import { useApp } from '../../context/AppContext';

export const PrivacyPage: React.FC = () => {
  const { lang } = useApp();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? 'سیاست حفظ حریم خصوصی' : 'Privacy Policy'}
      </h1>
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          {lang === 'fa'
            ? '۱. کلیدهای استریم و توکن‌های دسترسی به‌صورت کاملاً محرمانه نگهداری شده و در هیچ گزارش عمومی یا لاگ مانیتورینگ ذخیره نمی‌شوند.'
            : '1. Stream keys and tokens are stored confidentially and never written to public reports or logs.'}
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
      </div>
    </div>
  );
};

export default PrivacyPage;
