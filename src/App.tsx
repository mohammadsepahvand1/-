import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { PublicLayout } from './components/PublicLayout';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { ToastContainer } from './components/ToastContainer';
import { OfflineIndicator } from './components/PWAInstall';
import { hasRoleAccess } from './data/roles';
import { UserRole } from './types/kasit';

// Public standalone pages
import { HomePage } from './pages/public/HomePage';
import { FeaturesPage } from './pages/public/FeaturesPage';
import { PlatformsDirectoryPage } from './pages/public/PlatformsDirectoryPage';
import { PlatformDetailPage } from './pages/public/PlatformDetailPage';
import { PricingPage } from './pages/public/PricingPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { FaqPage } from './pages/public/FaqPage';
import { TermsPage } from './pages/public/TermsPage';
import { PrivacyPage } from './pages/public/PrivacyPage';
import { LearnCenterPage } from './pages/public/LearnCenterPage';
import { ApiDocsPage } from './pages/public/ApiDocsPage';
import { ServiceStatusPage } from './pages/public/ServiceStatusPage';
import { ErrorStatePage } from './pages/public/ErrorStatePage';

// Auth standalone pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyAccountPage } from './pages/auth/VerifyAccountPage';

// Core workspace standalone pages
import { DashboardPage } from './pages/workspace/DashboardPage';
import { WebStudioPage } from './pages/workspace/WebStudioPage';
import { CreateStreamPage } from './pages/workspace/CreateStreamPage';
import { StreamsManagementPage } from './pages/workspace/StreamsManagementPage';
import { DestinationsPage } from './pages/workspace/DestinationsPage';
import { CustomRtmpPage } from './pages/workspace/CustomRtmpPage';
import { StreamKeysVaultPage } from './pages/workspace/StreamKeysVaultPage';
import { ScenesManagerPage } from './pages/workspace/ScenesManagerPage';
import { RecordingsPage } from './pages/workspace/RecordingsPage';
import { MediaFilesPage } from './pages/workspace/MediaFilesPage';
import { BroadcastArchivePage } from './pages/workspace/BroadcastArchivePage';
import { SchedulesPage } from './pages/workspace/SchedulesPage';
import { BroadcastCalendarPage } from './pages/workspace/BroadcastCalendarPage';
import { UnifiedChatPage } from './pages/workspace/UnifiedChatPage';
import { KasitAIPage } from './pages/workspace/KasitAIPage';
import { LiveTranslationPage } from './pages/workspace/LiveTranslationPage';
import { GuestsManagementPage } from './pages/workspace/GuestsManagementPage';
import { TeamsManagementPage } from './pages/workspace/TeamsManagementPage';
import { AnalyticsAndCapacityPage } from './pages/workspace/AnalyticsAndCapacityPage';
import { SubscriptionPage } from './pages/workspace/SubscriptionPage';
import { WalletPage } from './pages/workspace/WalletPage';
import { InvoicesPage } from './pages/workspace/InvoicesPage';
import { TransactionsPage } from './pages/workspace/TransactionsPage';
import { NotificationsPage } from './pages/workspace/NotificationsPage';
import { SupportTicketsPage } from './pages/workspace/SupportTicketsPage';
import { ProfilePage } from './pages/workspace/ProfilePage';
import { BroadcastSettingsPage } from './pages/workspace/BroadcastSettingsPage';
import { SecurityPage } from './pages/workspace/SecurityPage';

// Dedicated RBAC role console standalone pages
import { AdminPage } from './pages/workspace/AdminPage';
import { SupportDeskPage } from './pages/workspace/SupportDeskPage';
import { ModerationConsolePage } from './pages/workspace/ModerationConsolePage';
import { OrgAndTeamConsolePage } from './pages/workspace/OrgAndTeamConsolePage';
import { OperatorControlRoomPage } from './pages/workspace/OperatorControlRoomPage';
import { EditorDeskPage } from './pages/workspace/EditorDeskPage';
import { ViewerConsolePage } from './pages/workspace/ViewerConsolePage';
import { RolesDirectoryPage } from './pages/workspace/RolesDirectoryPage';

const AppRouter: React.FC = () => {
  const { route, user } = useApp();
  const cleanPath = route === '/' ? '/' : route.replace(/\/+$/, '');

  if (cleanPath === '/') {
    return (
      <PublicLayout>
        <HomePage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/features') {
    return (
      <PublicLayout>
        <FeaturesPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/platforms') {
    return (
      <PublicLayout>
        <PlatformsDirectoryPage />
      </PublicLayout>
    );
  }
  if (cleanPath.startsWith('/platforms/')) {
    const slug = decodeURIComponent(cleanPath.slice('/platforms/'.length));
    return (
      <PublicLayout>
        <PlatformDetailPage slug={slug} />
      </PublicLayout>
    );
  }
  if (cleanPath === '/pricing') {
    return (
      <PublicLayout>
        <PricingPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/about') {
    return (
      <PublicLayout>
        <AboutPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/contact') {
    return (
      <PublicLayout>
        <ContactPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/faq') {
    return (
      <PublicLayout>
        <FaqPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/terms') {
    return (
      <PublicLayout>
        <TermsPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/privacy') {
    return (
      <PublicLayout>
        <PrivacyPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/learn') {
    return (
      <PublicLayout>
        <LearnCenterPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/api-docs') {
    return (
      <PublicLayout>
        <ApiDocsPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/status') {
    return (
      <PublicLayout>
        <ServiceStatusPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/login') {
    return (
      <PublicLayout>
        <LoginPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/register') {
    return (
      <PublicLayout>
        <RegisterPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/forgot-password') {
    return (
      <PublicLayout>
        <ForgotPasswordPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/reset-password') {
    return (
      <PublicLayout>
        <ResetPasswordPage />
      </PublicLayout>
    );
  }
  if (cleanPath === '/verify-account') {
    return (
      <PublicLayout>
        <VerifyAccountPage />
      </PublicLayout>
    );
  }
  if (
    cleanPath === '/403' ||
    cleanPath === '/404' ||
    cleanPath === '/429' ||
    cleanPath === '/500' ||
    cleanPath === '/maintenance'
  ) {
    return (
      <PublicLayout>
        <ErrorStatePage code={cleanPath.slice(1) as '403' | '404' | '429' | '500' | 'maintenance'} />
      </PublicLayout>
    );
  }

  if (cleanPath === '/app/studio' && !user) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <WebStudioPage />
        </div>
      </PublicLayout>
    );
  }

  if (cleanPath.startsWith('/app')) {
    if (!user) {
      return (
        <PublicLayout>
          <LoginPage />
        </PublicLayout>
      );
    }

    const guard = (allowed: UserRole[], page: React.ReactNode) =>
      hasRoleAccess(user.role, allowed) ? page : <ErrorStatePage code="403" />;

    let content: React.ReactNode = <DashboardPage />;
    if (cleanPath === '/app/dashboard') content = <DashboardPage />;
    else if (cleanPath === '/app/studio') content = <WebStudioPage />;
    else if (cleanPath === '/app/streams/new') content = <CreateStreamPage />;
    else if (cleanPath === '/app/streams') content = <StreamsManagementPage />;
    else if (cleanPath === '/app/destinations') content = <DestinationsPage />;
    else if (cleanPath === '/app/keys') content = <StreamKeysVaultPage />;
    else if (cleanPath === '/app/custom-rtmp') content = <CustomRtmpPage />;
    else if (cleanPath === '/app/scenes') content = <ScenesManagerPage />;
    else if (cleanPath === '/app/recordings') content = <RecordingsPage />;
    else if (cleanPath === '/app/files') content = <MediaFilesPage />;
    else if (cleanPath === '/app/archive') content = <BroadcastArchivePage />;
    else if (cleanPath === '/app/schedules') content = <SchedulesPage />;
    else if (cleanPath === '/app/calendar') content = <BroadcastCalendarPage />;
    else if (cleanPath === '/app/chat') content = <UnifiedChatPage />;
    else if (cleanPath === '/app/live-translate') content = <LiveTranslationPage />;
    else if (cleanPath === '/app/ai') content = <KasitAIPage />;
    else if (cleanPath === '/app/guests') content = <GuestsManagementPage />;
    else if (cleanPath === '/app/teams') content = <TeamsManagementPage />;
    else if (cleanPath === '/app/analytics') content = <AnalyticsAndCapacityPage />;
    else if (cleanPath === '/app/subscription') content = <SubscriptionPage />;
    else if (cleanPath === '/app/wallet') content = <WalletPage />;
    else if (cleanPath === '/app/invoices') content = <InvoicesPage />;
    else if (cleanPath === '/app/transactions') content = <TransactionsPage />;
    else if (cleanPath === '/app/notifications') content = <NotificationsPage />;
    else if (cleanPath === '/app/support') content = <SupportTicketsPage />;
    else if (cleanPath === '/app/profile') content = <ProfilePage />;
    else if (cleanPath === '/app/settings') content = <BroadcastSettingsPage />;
    else if (cleanPath === '/app/security') content = <SecurityPage />;
    else if (cleanPath === '/app/admin') {
      content = guard([UserRole.SuperAdmin, UserRole.Admin], <AdminPage />);
    } else if (cleanPath === '/app/support-desk') {
      content = guard([UserRole.SuperAdmin, UserRole.Admin, UserRole.Support], <SupportDeskPage />);
    } else if (cleanPath === '/app/moderation') {
      content = guard(
        [
          UserRole.SuperAdmin,
          UserRole.Admin,
          UserRole.Moderator,
          UserRole.OrganizationOwner,
          UserRole.TeamManager,
        ],
        <ModerationConsolePage />
      );
    } else if (cleanPath === '/app/org-console') {
      content = guard(
        [UserRole.SuperAdmin, UserRole.Admin, UserRole.OrganizationOwner, UserRole.TeamManager],
        <OrgAndTeamConsolePage />
      );
    } else if (cleanPath === '/app/operator') {
      content = guard(
        [
          UserRole.SuperAdmin,
          UserRole.Admin,
          UserRole.OrganizationOwner,
          UserRole.TeamManager,
          UserRole.StreamOperator,
          UserRole.NormalUser,
        ],
        <OperatorControlRoomPage />
      );
    } else if (cleanPath === '/app/editor-desk') {
      content = guard(
        [
          UserRole.SuperAdmin,
          UserRole.Admin,
          UserRole.OrganizationOwner,
          UserRole.TeamManager,
          UserRole.Editor,
          UserRole.NormalUser,
        ],
        <EditorDeskPage />
      );
    } else if (cleanPath === '/app/viewer-console') {
      content = <ViewerConsolePage />;
    } else if (cleanPath === '/app/roles') {
      content = <RolesDirectoryPage />;
    } else {
      content = <ErrorStatePage code="404" />;
    }

    return <WorkspaceLayout>{content}</WorkspaceLayout>;
  }

  return (
    <PublicLayout>
      <ErrorStatePage code="404" />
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
