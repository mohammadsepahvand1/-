import React, { useState } from 'react';
import { CheckCircle2, Search, Shield } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ROLE_DESCRIPTORS } from '../../data/roles';
import { UserRole } from '../../types/kasit';

export const RolesDirectoryPage: React.FC = () => {
  const { lang, user, navigate } = useApp();
  const [search, setSearch] = useState('');
  const isSuperOrAdmin = user?.role === UserRole.SuperAdmin || user?.role === UserRole.Admin;

  const roles = Object.values(ROLE_DESCRIPTORS).filter((desc) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      desc.role.toLowerCase().includes(q) ||
      desc.titleFa.toLowerCase().includes(q) ||
      desc.titleEn.toLowerCase().includes(q) ||
      desc.summaryFa.toLowerCase().includes(q) ||
      desc.summaryEn.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'نقش‌ها و پنل‌های اختصاصی هر شخص (۱۰ نقش RBAC)' : '10 RBAC Roles & Dedicated Consoles'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'در کاسیت استریم هر شخص متناسب با نقش خود پنل اختصاصی، امکانات دقیق و محدوده دسترسی ایمن دارد.'
              : 'Every user persona in Kasit Stream receives a dedicated workspace console and least-privilege access.'}
          </p>
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'fa' ? 'جست‌وجوی نقش یا قابلیت...' : 'Filter roles or capabilities...'}
            className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {roles.map((desc) => {
          const isCurrent = user?.role === desc.role;
          const canOpen = isCurrent || isSuperOrAdmin || desc.role === UserRole.NormalUser;
          return (
            <div
              key={desc.role}
              className={`rounded-xl border p-5 space-y-3 transition ${
                isCurrent
                  ? 'border-[#22C6A3] bg-[#22C6A3]/5'
                  : 'border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-base font-bold">
                    {lang === 'fa' ? desc.titleFa : lang === 'ar' ? desc.titleAr : desc.titleEn}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {desc.role} · {desc.homePanelPath}
                  </div>
                </div>
                {isCurrent && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] dark:text-[#22C6A3] shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{lang === 'fa' ? 'نقش فعلی شما' : 'Active Role'}</span>
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'fa' ? desc.summaryFa : lang === 'ar' ? desc.summaryAr : desc.summaryEn}
              </p>

              <ul className="space-y-1 text-xs text-slate-500">
                {(lang === 'fa' ? desc.capabilitiesFa : desc.capabilitiesEn).map((c) => (
                  <li key={c} className="flex items-start gap-2">
                    <span className="text-[#22C6A3]">•</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={!canOpen}
                  onClick={() => navigate(desc.homePanelPath)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-semibold hover:border-[#22C6A3] disabled:opacity-40"
                >
                  {canOpen
                    ? lang === 'fa'
                      ? 'ورود به پنل این نقش'
                      : 'Open Role Console'
                    : lang === 'fa'
                    ? 'نیازمند تخصیص نقش از سوی مدیر'
                    : 'Requires Role Assignment'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
