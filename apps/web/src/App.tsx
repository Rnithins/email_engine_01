import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/app-shell';
import { NotificationCenter } from './components/notification-center';
import { useRealtime } from './hooks/useRealtime';
import { useAuthStore } from './store/auth-store';
import { AnalyticsPage } from './pages/analytics-page';
import { AuditLogsPage } from './pages/audit-logs-page';
import { ContactDetailPage } from './pages/contact-detail-page';
import { DashboardPage } from './pages/dashboard-page';
import { DlqPage } from './pages/dlq-page';
import { EmailCampaignPage } from './pages/email-campaign-page';
import { FailedJobsPage } from './pages/failed-jobs-page';
import { ImportsPage } from './pages/imports-page';
import { JobsPage } from './pages/jobs-page';
import { LoginPage } from './pages/login-page';
import { RegisterPage } from './pages/register-page';
import { SegmentsPage } from './pages/segments-page';
import { SettingsPage } from './pages/settings-page';
import { SuppressionPage } from './pages/suppression-page';
import { TagsPage } from './pages/tags-page';
import { ContactsPage } from './pages/contacts-page';
import { UploadPage } from './pages/upload-page';

function ProtectedRoutes() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const location = useLocation();
  useRealtime();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/upload" element={<UploadPage />} />
        <Route path="/imports" element={<ImportsPage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/contacts/:id" element={<ContactDetailPage />} />
        <Route path="/segments" element={<SegmentsPage />} />
        <Route path="/tags" element={<TagsPage />} />
        <Route path="/suppression" element={<SuppressionPage />} />
        <Route path="/email" element={<EmailCampaignPage />} />
        <Route path="/audit" element={<AuditLogsPage />} />
        <Route path="/failed-jobs" element={<FailedJobsPage />} />
        <Route path="/dlq" element={<DlqPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  const hydrate = useAuthStore((state) => state.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
      <NotificationCenter />
    </>
  );
}
