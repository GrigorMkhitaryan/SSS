import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import { useState, useEffect } from 'react';
import ErrorBoundary from './components/ErrorBoundary';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import PasswordChangeModal from './components/PasswordChangeModal';
import PublicSearch from './components/PublicSearch';
import FloorMapViewer from './components/FloorMapViewer';

function App() {
  function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();

    if (!user) {
      return <Navigate to="/login" replace />;
    }

    return <>{children}</>;
  }

  function AppContent() {
    const { user, refreshUser } = useAuth();
    const [showPasswordChangeModal, setShowPasswordChangeModal] = useState(false);

    useEffect(() => {
      if (user?.requiresPasswordChange) {
        setShowPasswordChangeModal(true);
      } else {
        setShowPasswordChangeModal(false);
      }
    }, [user]);

    const handlePasswordChangeSuccess = async () => {
      setShowPasswordChangeModal(false);
      await refreshUser();
    };

    return (
      <Routes>
        <Route path="/" element={<PublicSearch />} />
        <Route path="/map" element={<FloorMapViewer />} />
        <Route path="/login" element={user ? <Navigate to="/app" replace /> : <Login />} />
        <Route
          path="/app/*"
          element={
            <ProtectedRoute>
              <DataProvider>
                <Dashboard />
                <PasswordChangeModal
                  isOpen={showPasswordChangeModal}
                  onClose={() => {}}
                  onSuccess={handlePasswordChangeSuccess}
                  userEmail={user?.email || ''}
                />
              </DataProvider>
            </ProtectedRoute>
          }
        />
      </Routes>
    );
  }

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;