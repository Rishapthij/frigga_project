import React, { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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

function App() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar menuOpen={menuOpen} onMenuToggle={() => setMenuOpen(!menuOpen)} />
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />

      <main id="main-content" className="main-content" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/student" element={<StudentDashboard />} />
          <Route path="/staff" element={<StaffDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/equipment" element={<Equipment />} />
          <Route path="/equipment/:id/history" element={<EquipmentHistory />} />
          <Route path="/report-issue" element={<ReportIssue />} />
          <Route path="*" element={(
            <PlaceholderPage
              title="Page not found"
              action={{ to: '/login', label: 'Back to sign-in' }}
            >
              Check the address or use the navigation to find a LabFix page.
            </PlaceholderPage>
          )} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
