import React, { useState } from 'react';
import { Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Sidebar from './components/Sidebar.jsx';
import PlaceholderPage from './components/PlaceholderPage.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import StudentDashboard from './pages/StudentDashboard.jsx';
import StaffDashboard from './pages/StaffDashboard.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import Equipment from './pages/Equipment.jsx';
import EquipmentHistory from './pages/EquipmentHistory.jsx';
import ReportIssue from './pages/ReportIssue.jsx';
import IssueDetail from './pages/IssueDetail.jsx';
import Issues from './pages/Issues.jsx';
import { dashboards, useAuth } from './context/AuthContext.jsx';

function ProtectedRoute({ role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return (
      <PlaceholderPage
        title="Access denied"
        action={{ to: dashboards[user.role].path, label: 'Back to your dashboard' }}
      >
        Your account does not have access to this page.
      </PlaceholderPage>
    );
  }
  return <Outlet />;
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, checkingSession, sessionError, signOut, retrySession } = useAuth();
  const navigate = useNavigate();
  const home = user ? dashboards[user.role].path : '/login';

  function handleLogout() {
    signOut();
    setMenuOpen(false);
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar
        menuOpen={menuOpen}
        onMenuToggle={() => setMenuOpen((open) => !open)}
        user={user}
        onLogout={handleLogout}
      />
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} user={user} />

      <main id="main-content" className="main-content" tabIndex={-1}>
        {checkingSession ? (
          <p className="page-card" role="status">Checking your session…</p>
        ) : sessionError ? (
          <section className="page-card">
            <h1>Session unavailable</h1>
            <p role="alert">{sessionError}</p>
            <div className="auth-actions">
              <button type="button" className="auth-submit" onClick={retrySession}>Try again</button>
              <button type="button" className="logout-button" onClick={handleLogout}>Sign in again</button>
            </div>
          </section>
        ) : (
          <Routes>
            <Route path="/" element={<Navigate to={home} replace />} />
            <Route path="/login" element={user ? <Navigate to={home} replace /> : <Login />} />
            <Route path="/register" element={user ? <Navigate to={home} replace /> : <Register />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/equipment" element={<Equipment />} />
              <Route path="/equipment/:id/history" element={<EquipmentHistory />} />
              <Route path="/issues" element={<Issues />} />
              <Route path="/issues/:id" element={<IssueDetail />} />
            </Route>
            <Route element={<ProtectedRoute role="student" />}>
              <Route path="/student" element={<StudentDashboard />} />
              <Route path="/report-issue" element={<ReportIssue />} />
            </Route>
            <Route element={<ProtectedRoute role="staff" />}>
              <Route path="/staff" element={<StaffDashboard />} />
            </Route>
            <Route element={<ProtectedRoute role="admin" />}>
              <Route path="/admin" element={<AdminDashboard />} />
            </Route>
            <Route path="*" element={(
              <PlaceholderPage
                title="Page not found"
                action={{ to: home, label: user ? 'Back to your dashboard' : 'Back to sign-in' }}
              >
                Check the address or use the navigation to find a LabFix page.
              </PlaceholderPage>
            )} />
          </Routes>
        )}
      </main>
    </div>
  );
}

export default App;
