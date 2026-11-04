import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import { FinanceProvider } from './context/FinanceContext';
import { AuthProvider } from './context/AuthContext';
import { useToast } from './context/ToastContext';
import './components/ui/Skeleton.css';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Settings = lazy(() => import('./pages/Settings'));

function App() {
  const { addToast } = useToast();

  useEffect(() => {
    const handleError = (e) => {
      console.error(e);
      let message = "An unexpected error occurred.";
      if (typeof e === 'string') message = e;
      else if (e.message) message = e.message;
      else if (e.reason && e.reason.message) message = e.reason.message;
      
      addToast(message, 'error');
    };

    window.addEventListener('unhandledrejection', handleError);
    window.addEventListener('error', handleError);

    return () => {
      window.removeEventListener('unhandledrejection', handleError);
      window.removeEventListener('error', handleError);
    };
  }, [addToast]);

  return (
    <AuthProvider>
      <FinanceProvider>
      <div className="app-container">
        <Sidebar />
        <main className="main-content">
          <Header />
          <div className="page-content">
            <Suspense fallback={<div className="page-loader"><div className="spinner"></div></div>}>
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </div>
        </main>
      </div>
      </FinanceProvider>
    </AuthProvider>
  );
}

export default App;
