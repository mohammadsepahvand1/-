import React, { useState } from 'react';
import { Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CurrencyDisplay, LanguageCode } from '../types/kasit';
import { PWAInstallButton } from './PWAInstall';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, setLang, t, theme, toggleTheme, currency, setCurrency, route, navigate, user } =
    useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { path: '/features', label: t.nav.features },
    { path: '/platforms', label: t.nav.platforms },
    { path: '/pricing', label: t.nav.pricing },
    { path: '/app/studio', label: t.nav.studio },
    { path: '/learn', label: t.nav.docs },
  ];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      setMobileMenuOpen(false);
      return;
    }
    e.preventDefault();
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#EEF4FF]">
      {/* Strict 3-Zone Top Navigation Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-[#23334E] bg-[#F8FAFC]/95 dark:bg-[#0B1220]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-[#EEF4FF] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#22C6A3]"
          >
            {t.brandName}
          </a>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {navItems.map((item) => {
              const active = route === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'border-[#0D9488] dark:border-[#22C6A3] text-slate-950 dark:text-white'
                      : 'border-transparent hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={user ? '/app/dashboard' : '/login'}
              onClick={(e) => handleLinkClick(e, user ? '/app/dashboard' : '/login')}
              className="px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              {user ? t.nav.dashboard : t.nav.login}
            </a>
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
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className="text-start px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 dark:text-[#EEF4FF] hover:bg-slate-100 dark:hover:bg-[#0B1220]"
                >
                  {item.label}
                </a>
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
                {t.brandName} · {t.brandEn}
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t.slogan}. {t.developer} — v1.0.0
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
                  <a href="/features" onClick={(e) => handleLinkClick(e, '/features')} className="hover:text-[#22C6A3]">
                    {t.nav.features}
                  </a>
                </li>
                <li>
                  <a href="/platforms" onClick={(e) => handleLinkClick(e, '/platforms')} className="hover:text-[#22C6A3]">
                    {t.nav.platforms}
                  </a>
                </li>
                <li>
                  <a href="/pricing" onClick={(e) => handleLinkClick(e, '/pricing')} className="hover:text-[#22C6A3]">
                    {t.nav.pricing}
                  </a>
                </li>
                <li>
                  <a href="/app/studio" onClick={(e) => handleLinkClick(e, '/app/studio')} className="hover:text-[#22C6A3]">
                    {t.nav.studio}
                  </a>
                </li>
                <li>
                  <a href="/status" onClick={(e) => handleLinkClick(e, '/status')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'وضعیت سرویس‌ها' : 'Service Status'}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-[#EEF4FF] mb-3">
                {lang === 'fa' ? 'آموزش و توسعه‌دهندگان' : lang === 'ar' ? 'التوثيق والمطورون' : 'Resources'}
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <a href="/learn" onClick={(e) => handleLinkClick(e, '/learn')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'مرکز آموزش (OBS / FFmpeg)' : 'Training & OBS Guide'}
                  </a>
                </li>
                <li>
                  <a href="/api-docs" onClick={(e) => handleLinkClick(e, '/api-docs')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'مستندات REST API v1' : 'REST API v1 Docs'}
                  </a>
                </li>
                <li>
                  <a href="/faq" onClick={(e) => handleLinkClick(e, '/faq')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'سؤالات متداول' : 'FAQ'}
                  </a>
                </li>
                <li>
                  <a href="/about" onClick={(e) => handleLinkClick(e, '/about')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'درباره Kasit AI' : 'About Kasit AI'}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-[#EEF4FF] mb-3">
                {lang === 'fa' ? 'قوانین و واحد مالی' : lang === 'ar' ? 'القانونية والعملة' : 'Legal & Currency'}
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <a href="/contact" onClick={(e) => handleLinkClick(e, '/contact')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'تماس با ما' : 'Contact Us'}
                  </a>
                </li>
                <li>
                  <a href="/terms" onClick={(e) => handleLinkClick(e, '/terms')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'قوانین و مقررات' : 'Terms of Service'}
                  </a>
                </li>
                <li>
                  <a href="/privacy" onClick={(e) => handleLinkClick(e, '/privacy')} className="hover:text-[#22C6A3]">
                    {lang === 'fa' ? 'حریم خصوصی' : 'Privacy Policy'}
                  </a>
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
            <span>© 2026 Kasit AI — Kasit Stream (v1.0.0)</span>
            <div className="flex items-center gap-4">
              <a href="/403" onClick={(e) => handleLinkClick(e, '/403')} className="hover:underline">403</a>
              <a href="/404" onClick={(e) => handleLinkClick(e, '/404')} className="hover:underline">404</a>
              <a href="/429" onClick={(e) => handleLinkClick(e, '/429')} className="hover:underline">429</a>
              <a href="/500" onClick={(e) => handleLinkClick(e, '/500')} className="hover:underline">500</a>
              <a href="/maintenance" onClick={(e) => handleLinkClick(e, '/maintenance')} className="hover:underline">
                {lang === 'fa' ? 'صفحه تعمیرات' : 'Maintenance'}
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
