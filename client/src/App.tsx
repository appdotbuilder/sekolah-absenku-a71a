import React, { useState } from 'react';
import './App.css';
import { AuthProvider, useAuth } from './components/AuthProvider';
import { LoginPage } from './components/LoginPage';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();
  const [currentPath, setCurrentPath] = useState('dashboard');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-school-pattern flex items-center justify-center">
        <div className="text-center text-white">
          <div className="loading-spinner mx-auto mb-4 w-12 h-12 border-4"></div>
          <p className="text-lg">Memuat aplikasi...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <Layout currentPath={currentPath} setCurrentPath={setCurrentPath}>
      <Dashboard currentPath={currentPath} setCurrentPath={setCurrentPath} />
    </Layout>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;