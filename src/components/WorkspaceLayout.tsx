import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  Bell,
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronRight,
  Cpu,
  CreditCard,
  Eye,
  FileText,
  Film,
  FolderOpen,
  Globe,
  HardDrive,
  Headphones,
  HelpCircle,
  Key,
  Languages,
  Layers,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radio,
  Receipt,
  Scissors,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sun,
  User,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_DESCRIPTORS, hasRoleAccess } from '../data/roles';
import { LanguageCode, UserRole } from '../types/kasit';
import { PWAInstallButton } from './PWAInstall';

export const WorkspaceLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    lang,
    setLang,
    t,
    theme,
    toggleTheme,
    route,
    navigate,
    user,
    logout,
    wsConnected,
    branding,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const displayBrand = branding.enabled
    ? lang === 'en'
      ? branding.brandNameEn || t.brandEn
      : branding.brandNameFa || t.brandName
    : t.brandName;

  const activeRole = user?.role || UserRole.NormalUser;
  const roleDesc = ROLE_DESCRIPTORS[activeRole] || ROLE_DESCRIPTORS[UserRole.NormalUser];
  const roleTitle =
    lang === 'fa' ? roleDesc.titleFa : lang === 'ar' ? roleDesc.titleAr : roleDesc.titleEn;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCollapsed(false);
        setTimeout(() => searchInputRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const roleConsoles = [
    {
      path: '/app/admin',
      label: t.sidebar.admin,
      icon: ShieldCheck,
      allowed: [UserRole.SuperAdmin, UserRole.Admin],
    },
    {
      path: '/app/support-desk',
      label: t.sidebar.supportDesk,
      icon: Headphones,
      allowed: [UserRole.SuperAdmin, UserRole.Admin, UserRole.Support],
    },
    {
      path: '/app/moderation',
      label: t.sidebar.moderation,
      icon: ShieldAlert,
      allowed: [
        UserRole.SuperAdmin,
        UserRole.Admin,
        UserRole.Moderator,
        UserRole.OrganizationOwner,
        UserRole.TeamManager,
      ],
    },
    {
      path: '/app/org-console',
      label: t.sidebar.orgConsole,
      icon: Briefcase,
      allowed: [
        UserRole.SuperAdmin,
        UserRole.Admin,
        UserRole.OrganizationOwner,
        UserRole.TeamManager,
      ],
    },
    {
      path: '/app/operator',
      label: t.sidebar.operator,
      icon: Sliders,
      allowed: [
        UserRole.SuperAdmin,
        UserRole.Admin,
        UserRole.OrganizationOwner,
        UserRole.TeamManager,
        UserRole.StreamOperator,
        UserRole.NormalUser,
      ],
    },
    {
      path: '/app/editor-desk',
      label: t.sidebar.editorDesk,
      icon: Scissors,
      allowed: [
        UserRole.SuperAdmin,
        UserRole.Admin,
        UserRole.OrganizationOwner,
        UserRole.TeamManager,
        UserRole.Editor,
        UserRole.NormalUser,
      ],
    },
    {
      path: '/app/viewer-console',
      label: t.sidebar.viewerConsole,
      icon: Eye,
      allowed: Object.values(UserRole),
    },
    {
      path: '/app/roles',
      label: t.sidebar.roleDirectory,
      icon: UserCheck,
      allowed: Object.values(UserRole),
    },
  ].filter((item) => hasRoleAccess(activeRole, item.allowed));

  const groups = useMemo(
    () => [
      {
        id: 'roles',
        titleFa: 'پنل‌های تخصصی نقش‌ها',
        titleEn: 'Role Consoles',
        items: roleConsoles,
      },
      {
        id: 'broadcast',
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
        id: 'destinations',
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
        id: 'media',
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
        id: 'collab',
        titleFa: 'تعامل، تیم و هوش مصنوعی',
        titleEn: 'Collaboration & AI',
        items: [
          { path: '/app/chat', label: t.sidebar.chat, icon: MessageSquare },
          { path: '/app/live-translate', label: t.sidebar.liveTranslate, icon: Languages },
          { path: '/app/ai', label: t.sidebar.ai, icon: Cpu },
          { path: '/app/guests', label: t.sidebar.guests, icon: UserPlus },
          { path: '/app/teams', label: t.sidebar.teams, icon: Users },
          { path: '/app/analytics', label: t.sidebar.analytics, icon: Activity },
        ],
      },
      {
        id: 'account',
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
    ],
    [roleConsoles, t.sidebar]
  );

  const normalizedQuery = navSearch.trim().toLowerCase();
  const visibleGroups = useMemo(() => {
    if (!normalizedQuery) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            item.label.toLowerCase().includes(normalizedQuery) ||
            item.path.toLowerCase().includes(normalizedQuery)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, normalizedQuery]);

  const activeGroup = groups.find((g) => g.items.some((i) => i.path === route));
  const currentLabel =
    groups.flatMap((g) => g.items).find((i) => i.path === route)?.label || t.sidebar.dashboard;

  const go = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderSidebar = (isCompactRail: boolean) => (
    <div className="flex flex-col h-full bg-white dark:bg-[#0F1829]">
      {/* Studio Brand Bar */}
      <div
        className={`h-14 border-b border-slate-200 dark:border-[#23334E] flex items-center shrink-0 ${
          isCompactRail ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!isCompactRail && (
          <button
            type="button"
            onClick={() => go('/')}
            className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-[#EEF4FF] whitespace-nowrap truncate"
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0D9488] dark:bg-[#22C6A3] shrink-0" />
            <span className="truncate">{displayBrand}</span>
          </button>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#141F32] hover:text-slate-900 dark:hover:text-white transition-colors"
            title={
              isCompactRail
                ? lang === 'fa'
                  ? 'باز کردن نوار کناری'
                  : 'Expand navigation'
                : lang === 'fa'
                ? 'جمع‌کردن نوار کناری'
                : 'Collapse navigation'
            }
          >
            {isCompactRail ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#141F32]"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Studio Search Bar (AI Studio Apps style) */}
      {!isCompactRail && (
        <div className="px-3 pt-3 pb-2 border-b border-slate-100 dark:border-[#1B2840]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder={lang === 'fa' ? 'فیلتر سریع صفحات... (Ctrl+K)' : 'Quick jump... (Ctrl+K)'}
              className="w-full ps-8 pe-7 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-[#0D9488] dark:focus:border-[#22C6A3]"
            />
            {navSearch && (
              <button
                type="button"
                onClick={() => setNavSearch('')}
                className="absolute top-1/2 -translate-y-1/2 end-2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ×
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation Tree */}
      <div className={`flex-1 overflow-y-auto py-3 space-y-4 ${isCompactRail ? 'px-2' : 'px-3'}`}>
        {!isCompactRail && roleDesc.homePanelPath !== '/app/dashboard' && (
          <button
            type="button"
            onClick={() => go(roleDesc.homePanelPath)}
            className="w-full px-3 py-2 rounded-lg bg-[#0D9488]/10 dark:bg-[#22C6A3]/10 border border-[#0D9488]/25 dark:border-[#22C6A3]/25 text-start space-y-0.5 hover:border-[#0D9488] dark:hover:border-[#22C6A3] transition-colors"
          >
            <div className="text-[11px] font-semibold text-[#0D9488] dark:text-[#22C6A3]">
              {lang === 'fa' ? 'کنسول اختصاصی نقش شما' : 'My Role Console'}
            </div>
            <div className="text-xs font-bold text-slate-900 dark:text-[#EEF4FF] truncate">
              {roleTitle}
            </div>
          </button>
        )}

        {visibleGroups.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-500">
            {lang === 'fa' ? 'صفحه‌ای یافت نشد.' : 'No matching view.'}
          </div>
        ) : (
          visibleGroups.map((grp) => {
            const isGroupCollapsed = Boolean(collapsedGroups[grp.id]) && !normalizedQuery;
            return (
              <div key={grp.id}>
                {!isCompactRail && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(grp.id)}
                    className="w-full flex items-center justify-between px-2 mb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    <span className="truncate">{lang === 'fa' ? grp.titleFa : grp.titleEn}</span>
                    {isGroupCollapsed ? (
                      <ChevronRight className="w-3 h-3 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3 h-3 shrink-0" />
                    )}
                  </button>
                )}

                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {grp.items.map((item) => {
                      const Icon = item.icon;
                      const active = route === item.path;
                      return (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => go(item.path)}
                          title={isCompactRail ? item.label : undefined}
                          className={`w-full flex items-center ${
                            isCompactRail ? 'justify-center px-0 py-2' : 'gap-2.5 px-2.5 py-1.5'
                          } rounded-lg text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#0D9488]/12 dark:bg-[#22C6A3]/15 text-[#0D9488] dark:text-[#22C6A3] font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#141F32]'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {!isCompactRail && <span className="truncate">{item.label}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom User & Logout Bar */}
      <div className={`p-3 border-t border-slate-200 dark:border-[#23334E] space-y-2 shrink-0`}>
        {!isCompactRail && (
          <div className="px-2 py-1 text-xs">
            <div className="font-semibold truncate text-slate-900 dark:text-[#EEF4FF]">
              {user?.fullName || user?.username}
            </div>
            <div className="text-[11px] text-[#0D9488] dark:text-[#22C6A3] truncate">{roleTitle}</div>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          title={isCompactRail ? t.sidebar.logout : undefined}
          className={`w-full flex items-center ${
            isCompactRail ? 'justify-center px-0 py-2' : 'gap-2 px-2.5 py-1.5'
          } rounded-lg text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCompactRail && <span>{t.sidebar.logout}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#EEF4FF]">
      {/* Desktop Studio Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-e border-slate-200 dark:border-[#23334E] transition-[width] duration-150 ${
          collapsed ? 'w-[64px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[270px] border-e border-slate-200 dark:border-[#23334E] h-full">
            {renderSidebar(false)}
          </div>
          <button
            type="button"
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-label="Close overlay"
          />
        </div>
      )}

      {/* Main Studio Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-[#23334E] bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs sm:text-sm font-semibold truncate flex items-center gap-1.5">
              <span className="text-slate-400 font-normal hidden sm:inline">{displayBrand}</span>
              {activeGroup && (
                <>
                  <span className="text-slate-400 hidden sm:inline">/</span>
                  <span className="text-slate-500 dark:text-slate-400 font-normal hidden md:inline">
                    {lang === 'fa' ? activeGroup.titleFa : activeGroup.titleEn}
                  </span>
                </>
              )}
              <span className="text-slate-400 hidden sm:inline">/</span>
              <span className="text-slate-900 dark:text-[#EEF4FF] truncate">{currentLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center text-[11px] font-medium text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#23334E] whitespace-nowrap">
              {roleTitle}
            </span>

            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono px-2 py-1 rounded-md border whitespace-nowrap ${
                wsConnected
                  ? 'border-[#22C55E]/40 text-[#16A34A] dark:text-[#22C55E]'
                  : 'border-slate-200 dark:border-[#23334E] text-slate-500 dark:text-slate-400'
              }`}
            >
              <span>{wsConnected ? 'WS Live' : 'Sync'}</span>
            </span>

            <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 dark:border-[#23334E] p-0.5">
              <Globe className="w-3.5 h-3.5 mx-1 text-slate-400" />
              {(['fa', 'en', 'ar'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${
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
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#141F32]"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => navigate('/app/streams/new')}
              className="px-3 py-1.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              + {t.sidebar.createStream}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
