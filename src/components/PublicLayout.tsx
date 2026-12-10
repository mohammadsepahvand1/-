import React, { useState } from 'react';
import { Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CurrencyDisplay, LanguageCode } from '../types/kasit';
import { PWAInstallButton } from './PWAInstall';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, setLang, t, theme, toggleTheme, currency, setCurrency, route, navigate, user, branding } =
    useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const displayBrandFa = branding.enabled && branding.brandNameFa ? branding.brandNameFa : t.brandName;
  const displayBrandEn = branding.enabled && branding.brandNameEn ? branding.brandNameEn : t.brandEn;
  const displayBrand = lang === 'en' ? displayBrandEn : displayBrandFa;

  const navItems = [
    { path: '/features', label: t.nav.features },
    { path: '/platforms', label: t.nav.platforms },
    { path: '/pricing', label: t.nav.pricing },
    { path: '/app/studio', label: t.nav.studio },
    { path: '/learn', label: t.nav.docs },
  ];

  const handleLink = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#EEF4FF]">
      {/* Strict 3-Zone Top Navigation Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-[#23334E] bg-[#F8FAFC]/95 dark:bg-[#0B1220]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-[#EEF4FF] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#22C6A3]"
          >
            {displayBrand}
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {navItems.map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleLink(item.path)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'border-[#0D9488] dark:border-[#22C6A3] text-slate-950 dark:text-white'
                      : 'border-transparent hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleLink(user ? '/app/dashboard' : '/login')}
              className="px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              {user ? t.nav.dashboard : t.nav.login}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-[#23334E] text-slate-700 dark:text-slate-200"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] px-4 py-4 space-y-3">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleLink(item.path)}
                  className="text-start px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-[#EEF4FF] hover:bg-slate-100 dark:hover:bg-[#0B1220]"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-[#23334E] flex flex-wrap items-center gap-2">
              {(['fa', 'en', 'ar'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                    lang === code
                      ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                      : 'border border-slate-200 dark:border-[#23334E] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
              <button
                type="button"
                onClick={toggleTheme}
                className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-[#23334E] text-xs font-medium flex items-center gap-1.5"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? t.common.themeLight : t.common.themeDark}</span>
              </button>
              <PWAInstallButton compact />
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet, Organized Multi-Column Footer */}
      <footer className="border-t border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#0F1829]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            <div className="space-y-3">
              <div className="text-base font-bold text-slate-900 dark:text-[#EEF4FF]">
                {displayBrandFa} · {displayBrandEn}
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t.slogan}. {branding.hidePoweredBy ? displayBrandEn : t.developer} — v1.0.0
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5 bg-slate-50 dark:bg-[#0B1220]">
                  <Globe className="w-3.5 h-3.5 mx-1.5 text-slate-500" />
                  {(['fa', 'en', 'ar'] as LanguageCode[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`px-2 py-1 text-xs font-medium rounded-md transition-colors ${
                        lang === code
                          ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {code === 'fa' ? 'فارسی' : code === 'ar' ? 'العربية' : 'EN'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#22C6A3]"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-slate-600" />
                  )}
                  <span>{theme === 'dark' ? t.common.themeLight : t.common.themeDark}</span>
                </button>
                <PWAInstallButton />
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-[#EEF4FF] mb-3">
                {lang === 'fa' ? 'پلتفرم و محصول' : lang === 'ar' ? 'المنصة والمنتج' : 'Platform'}
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <button type="button" onClick={() => navigate('/features')} className="hover:text-[#22C6A3]">
                    {t.nav.features}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/platforms')} className="hover:text-[#22C6A3]">
                    {t.nav.platforms}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/pricing')} className="hover:text-[#22C6A3]">
                    {t.nav.pricing}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/app/studio')} className="hover:text-[#22C6A3]">
                    {t.nav.studio}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/status')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'وضعیت سرویس‌ها' : 'Service Status'}
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-[#EEF4FF] mb-3">
                {lang === 'fa' ? 'آموزش و توسعه‌دهندگان' : lang === 'ar' ? 'التوثيق والمطورون' : 'Resources'}
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <button type="button" onClick={() => navigate('/learn')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'مرکز آموزش (OBS / FFmpeg)' : 'Training & OBS Guide'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/api-docs')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'مستندات REST API v1' : 'REST API v1 Docs'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/faq')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'سؤالات متداول' : 'FAQ'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/about')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'درباره Kasit AI' : 'About Kasit AI'}
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-[#EEF4FF] mb-3">
                {lang === 'fa' ? 'قوانین و واحد مالی' : lang === 'ar' ? 'القانونية والعملة' : 'Legal & Currency'}
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <button type="button" onClick={() => navigate('/contact')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'تماس با ما' : 'Contact Us'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/terms')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'قوانین و مقررات' : 'Terms of Service'}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/privacy')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'حریم خصوصی' : 'Privacy Policy'}
                  </button>
                </li>
                <li className="pt-2">
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5">
                    {(['toman', 'rial', 'usd'] as CurrencyDisplay[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCurrency(c)}
                        className={`px-2 py-1 text-[11px] font-medium rounded-md ${
                          currency === c
                            ? 'bg-slate-900 dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                            : 'text-slate-500'
                        }`}
                      >
                        {c === 'toman' ? 'تومان' : c === 'rial' ? 'ریال' : 'USD'}
                      </button>
                    ))}
                  </div>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200 dark:border-[#23334E] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span>
              © 2026 {branding.hidePoweredBy ? displayBrandEn : `Kasit AI — ${displayBrandEn}`} (v1.0.0)
            </span>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => navigate('/403')} className="hover:underline">403</button>
              <button type="button" onClick={() => navigate('/404')} className="hover:underline">404</button>
              <button type="button" onClick={() => navigate('/429')} className="hover:underline">429</button>
              <button type="button" onClick={() => navigate('/500')} className="hover:underline">500</button>
              <button type="button" onClick={() => navigate('/maintenance')} className="hover:underline">
                {lang === 'fa' ? 'صفحه تعمیرات' : 'Maintenance'}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
