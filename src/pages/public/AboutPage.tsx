import React from 'react';
import { useApp } from '../../context/AppContext';

export const AboutPage: React.FC = () => {
  const { lang } = useApp();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? 'درباره کاسیت استریم و Kasit AI' : 'About Kasit Stream & Kasit AI'}
      </h1>
      <div className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          {lang === 'fa'
            ? 'کاسیت استریم (Kasit Stream v1.0.0) محصول تخصصی شرکت Kasit AI با شعار «یک پخش، هزاران مخاطب» است که برای حذف پیچیدگی ارسال هم‌زمان ویدئوی زنده به پلتفرم‌های ایرانی و بین‌المللی طراحی شده است.'
            : 'Kasit Stream v1.0.0, developed by Kasit AI, enables creators and broadcasters to send a single live feed and relay it simultaneously across Iranian and international streaming platforms.'}
        </p>
        <h2 className="text-base font-bold text-slate-900 dark:text-[#EEF4FF] pt-2">
          {lang === 'fa' ? 'اهداف معماری ظرفیت و مقیاس‌پذیری' : 'Capacity Architecture Design Targets'}
        </h2>
        <p>
          {lang === 'fa'
            ? 'معماری چندلایه (Ingest، Relay، Transcoding، Recording، AI Workers، PostgreSQL + PgBouncer و Redis) برای سناریوهای ۱۰ هزار، ۱۰۰ هزار و ۱ میلیون کاربر ثبت‌نام‌شده و ۱۰۰ تا ۱۰۰۰ پخش‌کننده هم‌زمان در کلاستر چندسروری طراحی شده است. این اعداد اهداف طراحی معماری هستند و استقرار نهایی بر اساس آزمون فشار واقعی و سخت‌افزار سرور تنظیم می‌شود.'
            : 'Designed for horizontal multi-node scaling across 10k, 100k, and 1M registered users and 100–1,000 concurrent broadcasters (architectural design targets subject to hardware load testing).'}
        </p>
      </div>
    </div>
  );
};

export default AboutPage;
