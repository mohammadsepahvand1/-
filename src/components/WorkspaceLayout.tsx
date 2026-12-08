import React, { useState } from 'react';
import {
  Activity,
  Archive,
  Bell,
  Calendar,
  Cpu,
  CreditCard,
  FileText,
  Film,
  FolderOpen,
  Globe,
  HardDrive,
  HelpCircle,
  Key,
  Layers,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Radio,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LanguageCode, UserRole } from '../types/kasit';
import { PWAInstallButton } from './PWAInstall';

export const WorkspaceLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, setLang, t, theme, toggleTheme, route, navigate, user, logout, wsConnected } =
    useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin =
    user?.role === UserRole.SuperAdmin || user?.role === UserRole.Admin;

  const groups = [
    {
      titleFa: 'پخش و استودیو',
      titleEn: 'Broadcast & Studio',
      items: [
        { path: '/app/dashboard', label: t.sidebar.dashboard, icon: LayoutDashboard },
        { path: '/app/studio', label: t.sidebar.studio, icon: Video },
        { path: '/app/streams/new', label: t.sidebar.createStream, icon: Plus },
        { path: '/app/streams', label: t.sidebar.streams, icon: Radio },
      ],
    },
    {
      titleFa: 'مقصدها و اتصال',
      titleEn: 'Destinations & Keys',
      items: [
        { path: '/app/destinations', label: t.sidebar.destinations, icon: Link2 },
        { path: '/app/keys', label: t.sidebar.keys, icon: Key },
        { path: '/app/custom-rtmp', label: t.sidebar.customRtmp, icon: HardDrive },
        { path: '/app/scenes', label: t.sidebar.scenes, icon: Layers },
      ],
    },
    {
      titleFa: 'رسانه و زمان‌بندی',
      titleEn: 'Media & Schedules',
      items: [
        { path: '/app/recordings', label: t.sidebar.recordings, icon: Film },
        { path: '/app/files', label: t.sidebar.files, icon: FolderOpen },
        { path: '/app/archive', label: t.sidebar.archive, icon: Archive },
        { path: '/app/schedules', label: t.sidebar.schedules, icon: Calendar },
        { path: '/app/calendar', label: t.sidebar.calendar, icon: Calendar },
      ],
    },
    {
      titleFa: 'تعامل، تیم و هوش مصنوعی',
      titleEn: 'Collaboration & AI',
      items: [
        { path: '/app/chat', label: t.sidebar.chat, icon: MessageSquare },
        { path: '/app/ai', label: t.sidebar.ai, icon: Cpu },
        { path: '/app/guests', label: t.sidebar.guests, icon: UserPlus },
        { path: '/app/teams', label: t.sidebar.teams, icon: Users },
        { path: '/app/analytics', label: t.sidebar.analytics, icon: Activity },
      ],
    },
    {
      titleFa: 'مالی، پشتیبانی و حساب',
      titleEn: 'Billing & Account',
      items: [
        { path: '/app/subscription', label: t.sidebar.subscription, icon: CreditCard },
        { path: '/app/wallet', label: t.sidebar.wallet, icon: Wallet },
        { path: '/app/invoices', label: t.sidebar.invoices, icon: FileText },
        { path: '/app/transactions', label: t.sidebar.transactions, icon: Receipt },
        { path: '/app/notifications', label: t.sidebar.notifications, icon: Bell },
        { path: '/app/support', label: t.sidebar.support, icon: HelpCircle },
        { path: '/app/profile', label: t.sidebar.profile, icon: User },
        { path: '/app/settings', label: t.sidebar.settings, icon: Settings },
        { path: '/app/security', label: t.sidebar.security, icon: Shield },
      ],
    },
  ];

  const allItems = groups.flatMap((g) => g.items);
  const currentLabel =
    route === '/app/admin'
      ? t.sidebar.admin
      : allItems.find((i) => i.path === route)?.label || t.sidebar.dashboard;

  const go = (path: string) => {
    setSidebarOpen(false);
    navigate(path);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 border-b border-slate-200 dark:border-[#23334E] flex items-center justify-between">
        <button
          type="button"
          onClick={() => go('/')}
          className="text-base font-bold text-slate-900 dark:text-[#EEF4FF] whitespace-nowrap"
        >
          {t.brandName}
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 text-slate-500"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((grp) => (
          <div key={grp.titleEn}>
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {lang === 'fa' ? grp.titleFa : grp.titleEn}
            </div>
            <div className="space-y-0.5">
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = route === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => go(item.path)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#0D9488]/15 dark:bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3]'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#141F32]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {isAdmin && (
          <div className="pt-2 border-t border-slate-200 dark:border-[#23334E]">
            <button
              type="button"
              onClick={() => go('/app/admin')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold ${
                route === '/app/admin'
                  ? 'bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8]'
                  : 'text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#38BDF8]/10'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{t.sidebar.admin}</span>
            </button>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-[#23334E] space-y-2">
        <div className="px-2 py-1 text-xs">
          <div className="font-semibold truncate text-slate-900 dark:text-[#EEF4FF]">
            {user?.fullName || user?.username}
          </div>
          <div className="text-[11px] text-slate-500 font-mono truncate">{user?.role}</div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10"
        >
          <LogOut className="w-4 h-4" />
          <span>{t.sidebar.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#EEF4FF]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 border-e border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#0F1829]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] bg-white dark:bg-[#0F1829] border-e border-slate-200 dark:border-[#23334E] h-full">
            {sidebarContent}
          </div>
          <button
            type="button"
            className="flex-1 bg-black/50"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close overlay"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-[#23334E] bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-[#23334E]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-semibold truncate">
              <span className="text-slate-400 font-normal">{t.brandName} / </span>
              <span>{currentLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 px-2 py-1 rounded-md border border-slate-200 dark:border-[#23334E]">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  wsConnected ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
                }`}
              />
              <span>{wsConnected ? 'WS' : 'Sync'}</span>
            </span>

            <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5">
              <Globe className="w-3.5 h-3.5 mx-1 text-slate-400" />
              {(['fa', 'en', 'ar'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                    lang === code
                      ? 'bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B]'
                      : 'text-slate-500'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-[#23334E] text-slate-600 dark:text-slate-300"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => navigate('/app/streams/new')}
              className="px-3.5 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              + {t.sidebar.createStream}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
