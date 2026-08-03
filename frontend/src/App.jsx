import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/common/Toast';
import ProtectedRoute from './components/common/ProtectedRoute';
import AdminRoute from './components/common/AdminRoute';
import Sidebar from './components/common/Sidebar';
import Navbar from './components/common/Navbar';

// Auth pages
import Login       from './pages/Auth/Login';
import Signup      from './pages/Auth/Signup';
import OTPVerify   from './pages/Auth/OTPVerify';

// App pages
import Dashboard     from './pages/Dashboard/Dashboard';
import ResumeAnalyzer from './pages/Resume/ResumeAnalyzer';
import InterviewSetup from './pages/Interview/InterviewSetup';
import ActiveSession  from './pages/Interview/ActiveSession';
import CodingSession  from './pages/Interview/CodingSession';
import InterviewResults from './pages/Interview/InterviewResults';
import Analytics     from './pages/Analytics/Analytics';
import AdminPanel    from './pages/Admin/AdminPanel';

function AppLayout() {
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">
        <Navbar />
        <Outlet />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public auth routes */}
            <Route path="/login"      element={<Login />} />
            <Route path="/signup"     element={<Signup />} />
            <Route path="/verify-otp" element={<OTPVerify />} />

            {/* Protected app routes with shared layout */}
            <Route element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard"         element={<Dashboard />} />
              <Route path="/resume"            element={<ResumeAnalyzer />} />
              <Route path="/interview"         element={<InterviewSetup />} />
              <Route path="/interview/:id"         element={<ActiveSession />} />
              <Route path="/interview/:id/code"    element={<CodingSession />} />
              <Route path="/interview/:id/results" element={<InterviewResults />} />
              <Route path="/analytics"         element={<Analytics />} />
              <Route path="/admin"             element={
                <AdminRoute><AdminPanel /></AdminRoute>
              } />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
