import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { AuthGuard } from './features/auth/AuthGuard';
import { LoginPage } from './features/auth/LoginPage';
import { OnboardingPage } from './features/auth/OnboardingPage';
import { LibraryHomePage } from './features/library/LibraryHomePage';
import { SubjectFolderPage } from './features/library/SubjectFolderPage';
import { UploadResourcePage } from './features/library/UploadResourcePage';
import { ResourceDetailPage } from './features/library/ResourceDetailPage';
import { TeammatesPage } from './features/teammates/TeammatesPage';
import { TeamDetailPage } from './features/teammates/TeamDetailPage';
import { DoubtsPage } from './features/doubts/DoubtsPage';
import { DoubtDetailPage } from './features/doubts/DoubtDetailPage';
import { MarketplacePage } from './features/marketplace/MarketplacePage';
import { ListingDetailPage } from './features/marketplace/ListingDetailPage';
import { WantedDetailPage } from './features/marketplace/WantedDetailPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { DashboardPage } from './pages/DashboardPage';
import { DsaPage } from './pages/DsaPage';
import { DevelopmentPage } from './pages/DevelopmentPage';
import { AiToolsPage } from './pages/AiToolsPage';
import { CsFundamentalsPage } from './pages/CsFundamentalsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { InternshipsPage } from './pages/InternshipsPage';
import { ActivityLogPage } from './pages/ActivityLogPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<AuthGuard requireOnboarded={false} />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
        </Route>

        <Route element={<AuthGuard requireOnboarded={true} />}>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/library" replace />} />
            <Route path="library" element={<LibraryHomePage />} />
            <Route path="library/subjects/:subjectId" element={<SubjectFolderPage />} />
            <Route path="library/upload" element={<UploadResourcePage />} />
            <Route path="library/resources/:resourceId" element={<ResourceDetailPage />} />
            <Route path="library/resources/:resourceId/edit" element={<UploadResourcePage />} />
            <Route path="library/placement-prep">
              <Route index element={<DashboardPage />} />
              <Route path="dsa" element={<DsaPage />} />
              <Route path="development" element={<DevelopmentPage />} />
              <Route path="ai-tools" element={<AiToolsPage />} />
              <Route path="cs-fundamentals" element={<CsFundamentalsPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="internships" element={<InternshipsPage />} />
              <Route path="activity" element={<ActivityLogPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Legacy PrepTracker path redirects */}
            <Route path="dsa" element={<Navigate to="/library/placement-prep/dsa" replace />} />
            <Route
              path="development"
              element={<Navigate to="/library/placement-prep/development" replace />}
            />
            <Route
              path="ai-tools"
              element={<Navigate to="/library/placement-prep/ai-tools" replace />}
            />
            <Route
              path="cs-fundamentals"
              element={<Navigate to="/library/placement-prep/cs-fundamentals" replace />}
            />
            <Route
              path="projects"
              element={<Navigate to="/library/placement-prep/projects" replace />}
            />
            <Route
              path="internships"
              element={<Navigate to="/library/placement-prep/internships" replace />}
            />
            <Route
              path="activity"
              element={<Navigate to="/library/placement-prep/activity" replace />}
            />
            <Route
              path="settings"
              element={<Navigate to="/library/placement-prep/settings" replace />}
            />
            <Route
              path="projects-internships"
              element={<Navigate to="/library/placement-prep/internships" replace />}
            />

            <Route path="teammates" element={<TeammatesPage />} />
            <Route path="teammates/:teamId" element={<TeamDetailPage />} />
            <Route path="doubts" element={<DoubtsPage />} />
            <Route path="doubts/:doubtId" element={<DoubtDetailPage />} />
            <Route path="marketplace" element={<MarketplacePage />} />
            <Route path="marketplace/listings/:listingId" element={<ListingDetailPage />} />
            <Route path="marketplace/wanted/:wantedId" element={<WantedDetailPage />} />
            <Route path="profile" element={<ProfilePage />} />

            <Route path="*" element={<Navigate to="/library" replace />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
