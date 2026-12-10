import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { PublicLayout } from './components/PublicLayout';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { ToastContainer } from './components/ToastContainer';
import { OfflineIndicator } from './components/PWAInstall';

// Public Pages (standalone code-split modules)
const HomePage = lazy(() => import('./pages/public/HomePage').then((m) => ({ default: m.HomePage })));
const FeaturesPage = lazy(() => import('./pages/public/FeaturesPage'));
const PlatformsDirectoryPage = lazy(() => import('./pages/public/PlatformsDirectoryPage'));
const PlatformDetailPage = lazy(() => import('./pages/public/PlatformDetailPage'));
const PricingPage = lazy(() => import('./pages/public/PricingPage'));
const AboutPage = lazy(() => import('./pages/public/AboutPage'));
const ContactPage = lazy(() => import('./pages/public/ContactPage'));
const FaqPage = lazy(() => import('./pages/public/FaqPage'));
const TermsPage = lazy(() => import('./pages/public/TermsPage'));
const PrivacyPage = lazy(() => import('./pages/public/PrivacyPage'));
const LearnCenterPage = lazy(() => import('./pages/public/LearnCenterPage'));
const ApiDocsPage = lazy(() => import('./pages/public/ApiDocsPage'));
const ServiceStatusPage = lazy(() => import('./pages/public/ServiceStatusPage'));
const ErrorStatePage = lazy(() => import('./pages/public/ErrorStatePage'));
const GuestJoinPage = lazy(() => import('./pages/public/GuestJoinPage'));
const PublicWatchPage = lazy(() => import('./pages/public/PublicWatchPage'));

// Auth Pages (standalone code-split modules)
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const VerifyAccountPage = lazy(() => import('./pages/auth/VerifyAccountPage'));
const AdminInitPage = lazy(() => import('./pages/auth/AdminInitPage'));

// Workspace Pages (standalone code-split modules)
const DashboardPage = lazy(() => import('./pages/workspace/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const WebStudioPage = lazy(() => import('./pages/workspace/WebStudioPage').then((m) => ({ default: m.WebStudioPage })));
const CreateStreamPage = lazy(() => import('./pages/workspace/CreateStreamPage'));
const StreamsManagementPage = lazy(() => import('./pages/workspace/StreamsManagementPage'));
const ActivityLogsPage = lazy(() => import('./pages/workspace/ActivityLogsPage').then((m) => ({ default: m.ActivityLogsPage })));
const DestinationsPage = lazy(() => import('./pages/workspace/DestinationsPage'));
const StreamKeysPage = lazy(() => import('./pages/workspace/StreamKeysPage'));
const CustomRtmpPage = lazy(() => import('./pages/workspace/CustomRtmpPage'));
const ScenesManagerPage = lazy(() => import('./pages/workspace/ScenesManagerPage'));
const RecordingsPage = lazy(() => import('./pages/workspace/RecordingsPage'));
const FilesPage = lazy(() => import('./pages/workspace/FilesPage'));
const ArchivePage = lazy(() => import('./pages/workspace/ArchivePage'));
const SchedulesPage = lazy(() => import('./pages/workspace/SchedulesPage'));
const CalendarPage = lazy(() => import('./pages/workspace/CalendarPage'));
const UnifiedChatPage = lazy(() => import('./pages/workspace/UnifiedChatPage'));
const KasitAIPage = lazy(() => import('./pages/workspace/KasitAIPage'));
const GuestsPage = lazy(() => import('./pages/workspace/GuestsPage'));
const TeamsPage = lazy(() => import('./pages/workspace/TeamsPage'));
const AnalyticsPage = lazy(() => import('./pages/workspace/AnalyticsPage'));
const SubscriptionPage = lazy(() => import('./pages/workspace/SubscriptionPage'));
const WalletPage = lazy(() => import('./pages/workspace/WalletPage'));
const InvoicesPage = lazy(() => import('./pages/workspace/InvoicesPage'));
const TransactionsPage = lazy(() => import('./pages/workspace/TransactionsPage'));
const NotificationsPage = lazy(() => import('./pages/workspace/NotificationsPage'));
const SupportPage = lazy(() => import('./pages/workspace/SupportPage'));
const ProfilePage = lazy(() => import('./pages/workspace/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/workspace/SettingsPage'));
const SecurityPage = lazy(() => import('./pages/workspace/SecurityPage'));
const AdminPage = lazy(() => import('./pages/workspace/AdminPage').then((m) => ({ default: m.AdminPage })));

const PageLoader: React.FC = () => (
  <div className="max-w-md mx-auto px-4 py-16 text-center text-xs text-slate-500">
    <div className="w-6 h-6 mx-auto mb-3 rounded-full border-2 border-[#22C6A3] border-t-transparent animate-spin" />
    <span>Loading...</span>
  </div>
);

const AppRouter: React.FC = () => {
  const { route, user, authReady, lang, navigate } = useApp();
  const cleanPath = route === '/' ? '/' : route.replace(/\/+$/, '');

  // Public & Auth Routes
  if (cleanPath === '/') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <HomePage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/features') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <FeaturesPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/platforms') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <PlatformsDirectoryPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath.startsWith('/platforms/')) {
    const slug = decodeURIComponent(cleanPath.slice('/platforms/'.length));
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <PlatformDetailPage slug={slug} />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/pricing') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <PricingPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/about') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <AboutPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/contact') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <ContactPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/faq') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <FaqPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/terms') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <TermsPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/privacy') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <PrivacyPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/learn') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <LearnCenterPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/api-docs') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <ApiDocsPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/status') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <ServiceStatusPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/login') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <LoginPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/register') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <RegisterPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/forgot-password') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <ForgotPasswordPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/reset-password') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <ResetPasswordPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/verify-account') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <VerifyAccountPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/admin-init') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <AdminInitPage />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath === '/403' || cleanPath === '/404' || cleanPath === '/429' || cleanPath === '/500' || cleanPath === '/maintenance') {
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <ErrorStatePage code={cleanPath.slice(1) as '403' | '404' | '429' | '500' | 'maintenance'} />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath.startsWith('/join/')) {
    const roomCode = decodeURIComponent(cleanPath.slice('/join/'.length)).split('/')[0];
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <GuestJoinPage roomCode={roomCode} />
        </Suspense>
      </PublicLayout>
    );
  }
  if (cleanPath.startsWith('/watch/')) {
    const channelUsername = decodeURIComponent(cleanPath.slice('/watch/'.length)).split('/')[0];
    return (
      <PublicLayout>
        <Suspense fallback={<PageLoader />}>
          <PublicWatchPage username={channelUsername} />
        </Suspense>
      </PublicLayout>
    );
  }

  // Personal Panel URL: /u/:username
  if (cleanPath.startsWith('/u/')) {
    const targetUsername = decodeURIComponent(cleanPath.slice(3)).split('/')[0];
    if (!authReady) {
      return (
        <PublicLayout>
          <div className="max-w-md mx-auto px-4 py-20 text-center text-sm text-slate-500">
            {lang === 'fa' ? 'در حال بارگذاری پنل اختصاصی...' : 'Loading personal workspace...'}
          </div>
        </PublicLayout>
      );
    }
    if (!user) {
      return (
        <PublicLayout>
          <Suspense fallback={<PageLoader />}>
            <LoginPage />
          </Suspense>
        </PublicLayout>
      );
    }
    if (user.username.toLowerCase() !== targetUsername.toLowerCase()) {
      return (
        <WorkspaceLayout>
          <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 text-center space-y-4">
            <h1 className="text-lg font-bold">
              {lang === 'fa' ? 'پنل اختصاصی کاربر دیگر' : 'Another User Workspace'}
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              {lang === 'fa'
                ? `هر کاربر فقط به پنل اختصاصی و داده‌های خود دسترسی دارد. شما با حساب @${user.username} وارد شده‌اید.`
                : `Each user has isolated access to their own panel. You are signed in as @${user.username}.`}
            </p>
            <button
              type="button"
              onClick={() => navigate(`/u/${user.username}`)}
              className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
            >
              {lang === 'fa' ? `ورود به پنل من (@${user.username})` : `Open My Panel (@${user.username})`}
            </button>
          </div>
        </WorkspaceLayout>
      );
    }
    return (
      <WorkspaceLayout>
        <Suspense fallback={<PageLoader />}>
          <DashboardPage />
        </Suspense>
      </WorkspaceLayout>
    );
  }

  // Allow direct preview of Browser Web Studio even before login, or full workspace when signed in
  if (cleanPath === '/app/studio' && authReady && !user) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <Suspense fallback={<PageLoader />}>
            <WebStudioPage />
          </Suspense>
        </div>
      </PublicLayout>
    );
  }

  // Protected Workspace Routes
  if (cleanPath === '/app' || cleanPath.startsWith('/app/')) {
    if (!authReady) {
      return (
        <PublicLayout>
          <div className="max-w-md mx-auto px-4 py-20 text-center text-sm text-slate-500">
            {lang === 'fa' ? 'در حال بازیابی نشست کاربری...' : 'Restoring workspace session...'}
          </div>
        </PublicLayout>
      );
    }
    if (!user) {
      return (
        <PublicLayout>
          <Suspense fallback={<PageLoader />}>
            <LoginPage />
          </Suspense>
        </PublicLayout>
      );
    }

    let content: React.ReactNode = <ErrorStatePage code="404" />;
    if (cleanPath === '/app' || cleanPath === '/app/dashboard') content = <DashboardPage />;
    else if (cleanPath === '/app/studio') content = <WebStudioPage />;
    else if (cleanPath === '/app/streams/new') content = <CreateStreamPage />;
    else if (cleanPath === '/app/streams') content = <StreamsManagementPage />;
    else if (cleanPath === '/app/activity') content = <ActivityLogsPage />;
    else if (cleanPath === '/app/destinations') content = <DestinationsPage />;
    else if (cleanPath === '/app/keys') content = <StreamKeysPage />;
    else if (cleanPath === '/app/custom-rtmp') content = <CustomRtmpPage />;
    else if (cleanPath === '/app/scenes') content = <ScenesManagerPage />;
    else if (cleanPath === '/app/recordings') content = <RecordingsPage />;
    else if (cleanPath === '/app/files') content = <FilesPage />;
    else if (cleanPath === '/app/archive') content = <ArchivePage />;
    else if (cleanPath === '/app/schedules') content = <SchedulesPage />;
    else if (cleanPath === '/app/calendar') content = <CalendarPage />;
    else if (cleanPath === '/app/chat') content = <UnifiedChatPage />;
    else if (cleanPath === '/app/ai') content = <KasitAIPage />;
    else if (cleanPath === '/app/guests') content = <GuestsPage />;
    else if (cleanPath === '/app/teams') content = <TeamsPage />;
    else if (cleanPath === '/app/analytics') content = <AnalyticsPage />;
    else if (cleanPath === '/app/subscription') content = <SubscriptionPage />;
    else if (cleanPath === '/app/wallet') content = <WalletPage />;
    else if (cleanPath === '/app/invoices') content = <InvoicesPage />;
    else if (cleanPath === '/app/transactions') content = <TransactionsPage />;
    else if (cleanPath === '/app/notifications') content = <NotificationsPage />;
    else if (cleanPath === '/app/support') content = <SupportPage />;
    else if (cleanPath === '/app/profile') content = <ProfilePage />;
    else if (cleanPath === '/app/settings') content = <SettingsPage />;
    else if (cleanPath === '/app/security') content = <SecurityPage />;
    else if (cleanPath === '/app/admin') content = <AdminPage />;

    return (
      <WorkspaceLayout>
        <Suspense fallback={<PageLoader />}>{content}</Suspense>
      </WorkspaceLayout>
    );
  }

  return (
    <PublicLayout>
      <Suspense fallback={<PageLoader />}>
        <ErrorStatePage code="404" />
      </Suspense>
    </PublicLayout>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
      <ToastContainer />
      <OfflineIndicator />
    </AppProvider>
  );
}
