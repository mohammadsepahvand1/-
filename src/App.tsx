import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { PublicLayout } from './components/PublicLayout';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { ToastContainer } from './components/ToastContainer';
import { OfflineIndicator } from './components/PWAInstall';
import { HomePage } from './pages/public/HomePage';
import {
  AboutPage,
  ApiDocsPage,
  ContactPage,
  ErrorStatePage,
  FaqPage,
  FeaturesPage,
  LearnCenterPage,
  LegalPage,
  PlatformDetailPage,
  PlatformsDirectoryPage,
  PricingPage,
  ServiceStatusPage,
} from './pages/public/PublicPages';
import {
  ForgotResetPasswordPage,
  LoginPage,
  RegisterPage,
  VerifyAccountPage,
} from './pages/auth/AuthPages';
import { DashboardPage } from './pages/workspace/DashboardPage';
import { WebStudioPage } from './pages/workspace/WebStudioPage';
import {
  CreateStreamPage,
  DestinationsAndKeysPage,
  StreamsManagementPage,
} from './pages/workspace/StreamsPages';
import {
  RecordingsAndFilesPage,
  ScenesManagerPage,
  SchedulesAndCalendarPage,
} from './pages/workspace/MediaAndSchedulePages';
import {
  AnalyticsAndCapacityPage,
  KasitAIPage,
  TeamsAndGuestsPage,
  UnifiedChatPage,
} from './pages/workspace/CollaborationAndAIPages';
import {
  BillingWorkspacePage,
  NotificationsAndSupportPage,
  ProfileAndSecurityPage,
} from './pages/workspace/BillingAndAccountPages';
import { AdminPage } from './pages/workspace/AdminPage';

const AppRouter: React.FC = () => {
  const { route, user } = useApp();
  const cleanPath = route === '/' ? '/' : route.replace(/\/+$/, '');

  // Public & Auth Routes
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
        <LegalPage mode="terms" />
      </PublicLayout>
    );
  }
  if (cleanPath === '/privacy') {
    return (
      <PublicLayout>
        <LegalPage mode="privacy" />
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
        <ForgotResetPasswordPage mode="forgot" />
      </PublicLayout>
    );
  }
  if (cleanPath === '/reset-password') {
    return (
      <PublicLayout>
        <ForgotResetPasswordPage mode="reset" />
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
  if (cleanPath === '/403' || cleanPath === '/404' || cleanPath === '/429' || cleanPath === '/500' || cleanPath === '/maintenance') {
    return (
      <PublicLayout>
        <ErrorStatePage code={cleanPath.slice(1) as '403' | '404' | '429' | '500' | 'maintenance'} />
      </PublicLayout>
    );
  }

  // Allow direct preview of Browser Web Studio even before login, or full workspace when signed in
  if (cleanPath === '/app/studio' && !user) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <WebStudioPage />
        </div>
      </PublicLayout>
    );
  }

  // Protected Workspace Routes
  if (cleanPath.startsWith('/app')) {
    if (!user) {
      return (
        <PublicLayout>
          <LoginPage />
        </PublicLayout>
      );
    }

    let content: React.ReactNode = <DashboardPage />;
    if (cleanPath === '/app/dashboard') content = <DashboardPage />;
    else if (cleanPath === '/app/studio') content = <WebStudioPage />;
    else if (cleanPath === '/app/streams/new') content = <CreateStreamPage />;
    else if (cleanPath === '/app/streams') content = <StreamsManagementPage />;
    else if (cleanPath === '/app/destinations' || cleanPath === '/app/keys') {
      content = <DestinationsAndKeysPage />;
    } else if (cleanPath === '/app/custom-rtmp') {
      content = <DestinationsAndKeysPage initialCustomOnly />;
    } else if (cleanPath === '/app/scenes') {
      content = <ScenesManagerPage />;
    } else if (cleanPath === '/app/recordings') {
      content = <RecordingsAndFilesPage tab="recordings" />;
    } else if (cleanPath === '/app/files') {
      content = <RecordingsAndFilesPage tab="files" />;
    } else if (cleanPath === '/app/archive') {
      content = <RecordingsAndFilesPage tab="archive" />;
    } else if (cleanPath === '/app/schedules' || cleanPath === '/app/calendar') {
      content = <SchedulesAndCalendarPage />;
    } else if (cleanPath === '/app/chat') {
      content = <UnifiedChatPage />;
    } else if (cleanPath === '/app/ai') {
      content = <KasitAIPage />;
    } else if (cleanPath === '/app/guests') {
      content = <TeamsAndGuestsPage mode="guests" />;
    } else if (cleanPath === '/app/teams') {
      content = <TeamsAndGuestsPage mode="teams" />;
    } else if (cleanPath === '/app/analytics') {
      content = <AnalyticsAndCapacityPage />;
    } else if (cleanPath === '/app/subscription') {
      content = <BillingWorkspacePage tab="subscription" />;
    } else if (cleanPath === '/app/wallet') {
      content = <BillingWorkspacePage tab="wallet" />;
    } else if (cleanPath === '/app/invoices') {
      content = <BillingWorkspacePage tab="invoices" />;
    } else if (cleanPath === '/app/transactions') {
      content = <BillingWorkspacePage tab="transactions" />;
    } else if (cleanPath === '/app/notifications') {
      content = <NotificationsAndSupportPage mode="notifications" />;
    } else if (cleanPath === '/app/support') {
      content = <NotificationsAndSupportPage mode="support" />;
    } else if (cleanPath === '/app/profile') {
      content = <ProfileAndSecurityPage tab="profile" />;
    } else if (cleanPath === '/app/settings') {
      content = <ProfileAndSecurityPage tab="settings" />;
    } else if (cleanPath === '/app/security') {
      content = <ProfileAndSecurityPage tab="security" />;
    } else if (cleanPath === '/app/admin') {
      content = <AdminPage />;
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
