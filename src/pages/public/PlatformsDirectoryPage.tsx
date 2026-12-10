import React, { useEffect, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORMS_SEED } from '../../data/platforms';
import { PlatformMark } from '../../components/PlatformMark';
import { PlatformCategory, PlatformSpec } from '../../types/kasit';

export const PlatformsDirectoryPage: React.FC = () => {
  const { lang, t, navigate } = useApp();
  const [platforms, setPlatforms] = useState<PlatformSpec[]>(PLATFORMS_SEED);
  const [category, setCategory] = useState<'all' | PlatformCategory>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    fetch('/api/v1/platforms')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.platforms)) setPlatforms(d.platforms);
      })
      .catch(() => {});
  }, []);

  const filtered = platforms.filter((p) => {
    const matchesCat = category === 'all' || p.category === category;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.nameFa.toLowerCase().includes(q) ||
      p.nameEn.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
            {lang === 'fa' ? 'دایرکتوری کامل پلتفرم‌ها و سرورهای استریم' : 'Supported Streaming Platforms & Servers'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'fa'
              ? 'پلتفرم‌های خارجی، سرویس‌های ایرانی تأییدشده، موارد «نیازمند بررسی» بدون جعل آدرس، و سرورهای اختصاصی RTMP/RTMPS/SRT.'
              : 'Global social networks, Iranian streaming services, unverified slots explicitly marked Needs Review, and custom RTMP/RTMPS/SRT infrastructure.'}
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.common.search}
            className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-sm focus:outline-none focus:border-[#22C6A3]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141F32] border border-slate-200 dark:border-[#23334E] w-fit">
        {(
          [
            { id: 'all', fa: `همه (${platforms.length})`, en: `All (${platforms.length})` },
            { id: 'iranian', fa: 'پلتفرم‌های ایرانی', en: 'Iranian Platforms' },
            { id: 'international', fa: 'پلتفرم‌های خارجی', en: 'International' },
            { id: 'infrastructure', fa: 'زیرساخت و RTMP/SRT', en: 'Infrastructure & SRT' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              category === tab.id
                ? 'bg-white dark:bg-[#0B1220] text-slate-900 dark:text-[#22C6A3] shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'fa' ? tab.fa : tab.en}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((plat) => (
          <div
            key={plat.id}
            className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <PlatformMark slug={plat.slug} size="lg" />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-slate-900 dark:text-[#EEF4FF] truncate">
                  {lang === 'fa' ? plat.nameFa : lang === 'ar' ? plat.nameAr : plat.nameEn}
                </h2>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {plat.nameEn} · <span className="font-mono">{plat.protocols.join(', ')}</span>
                </div>
                <div className="mt-2 text-xs">
                  <span
                    className={
                      plat.verificationStatus === 'needs_review'
                        ? 'text-amber-600 dark:text-[#F59E0B] font-medium'
                        : 'text-[#0D9488] dark:text-[#22C6A3] font-medium'
                    }
                  >
                    {plat.verificationStatus === 'needs_review'
                      ? t.common.needsReview
                      : plat.verificationStatus === 'verified'
                      ? t.common.verified
                      : t.common.perChannel}
                  </span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {plat.maxResolution} / {plat.maxFps}fps
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] flex items-center justify-between text-xs">
              <a
                href={`/platforms/${plat.slug}`}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    navigate(`/platforms/${plat.slug}`);
                  }
                }}
                className="font-semibold text-[#0D9488] dark:text-[#22C6A3] hover:underline"
              >
                {lang === 'fa' ? 'راهنمای دریافت کلید و اتصال' : 'Key Guide & Specs'}
              </a>
              <a
                href={plat.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                <span>{lang === 'fa' ? 'وب‌سایت' : 'Site'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PlatformsDirectoryPage;
