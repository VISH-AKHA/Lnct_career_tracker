import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { DemoProvider } from './context/DemoContext';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppShell from './components/layout/AppShell';

// Public Pages
import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';
import ResetPasswordPage from './pages/public/ResetPasswordPage';

// Student & Shared Modules
import StudentDashboard from './pages/student/StudentDashboard';
import AcademicTrackerPage from './pages/student/AcademicTrackerPage';
import PortfolioPage from './pages/student/PortfolioPage';
import HistoricalPlacementsPage from './pages/student/HistoricalPlacementsPage';
import CompanyDatabasePage from './pages/student/CompanyDatabasePage';
import EligibilityCheckerPage from './pages/student/EligibilityCheckerPage';
import SkillGapAnalyzerPage from './pages/student/SkillGapAnalyzerPage';
import ProfilePage from './pages/student/ProfilePage';

// Admin / TPO Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import ManagePlacementsPage from './pages/admin/ManagePlacementsPage';
import ManageCompaniesPage from './pages/admin/ManageCompaniesPage';
import VerifyCertificatesPage from './pages/admin/VerifyCertificatesPage';
import StudentDirectoryPage from './pages/admin/StudentDirectoryPage';
import PlacementAnalyticsPage from './pages/admin/PlacementAnalyticsPage';

function DemoShellLayout() {
  return (
    <DemoProvider>
      <AppShell>
        <Outlet />
      </AppShell>
    </DemoProvider>
  );
}

function ProtectedShellLayout({ requireAdmin = false }) {
  return (
    <ProtectedRoute requireAdmin={requireAdmin}>
      <AppShell>
        <Outlet />
      </AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Isolated Demo Sandbox Routes (Synthetic Data Only) */}
          <Route path="/demo" element={<DemoShellLayout />}>
            <Route index element={<Navigate to="/demo/dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="academics" element={<AcademicTrackerPage />} />
            <Route path="portfolio" element={<PortfolioPage />} />
            <Route path="placements" element={<HistoricalPlacementsPage />} />
            <Route path="companies" element={<CompanyDatabasePage />} />
            <Route path="eligibility" element={<EligibilityCheckerPage />} />
            <Route path="skill-gap" element={<SkillGapAnalyzerPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="admin/placements" element={<ManagePlacementsPage />} />
          </Route>

          {/* Authenticated Student Routes */}
          <Route element={<ProtectedShellLayout />}>
            <Route path="/dashboard" element={<StudentDashboard />} />
            <Route path="/academics" element={<AcademicTrackerPage />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            <Route path="/placements" element={<HistoricalPlacementsPage />} />
            <Route path="/companies" element={<CompanyDatabasePage />} />
            <Route path="/eligibility" element={<EligibilityCheckerPage />} />
            <Route path="/skill-gap" element={<SkillGapAnalyzerPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          {/* Authenticated Admin / TPO Routes */}
          <Route path="/admin" element={<ProtectedShellLayout requireAdmin />}>
            <Route index element={<AdminDashboard />} />
            <Route path="placements" element={<ManagePlacementsPage />} />
            <Route path="analytics" element={<PlacementAnalyticsPage />} />
            <Route path="companies" element={<ManageCompaniesPage />} />
            <Route path="verifications" element={<VerifyCertificatesPage />} />
            <Route path="students" element={<StudentDirectoryPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

