import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { FinanceProvider } from './context/FinanceContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { OnboardingProvider } from './context/OnboardingContext';
import GuidedTour from './components/Onboarding/GuidedTour';
import { useToast } from './context/ToastContext';
import ErrorBoundary from './components/ui/ErrorBoundary';
import './components/ui/Skeleton.css';

const Landing = lazy(() => import('./pages/Landing'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Accounts = lazy(() => import('./pages/Accounts'));
const PaymentMethods = lazy(() => import('./pages/PaymentMethods'));
const CreditCards = lazy(() => import('./pages/CreditCards'));
const BillsReminders = lazy(() => import('./pages/BillsReminders'));
const GiftCards = lazy(() => import('./pages/GiftCards'));
const Investments = lazy(() => import('./pages/Investments'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Settings = lazy(() => import('./pages/Settings'));

const MainRoutes = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="page-loader" style={{ height: '100vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <Suspense fallback={<div className="page-loader"><div className="spinner"></div></div>}>
      <Routes>
        {/* Public Landing & Marketing */}
        <Route
          path="/"
          element={user ? <Navigate to="/dashboard" replace /> : <Landing />}
        />

        {/* Dedicated Auth Portal */}
        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />}
        />

        {/* Core App Shell */}
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="/payment-methods" element={<PaymentMethods />} />
          <Route path="/credit-cards" element={<CreditCards />} />
          <Route path="/bills" element={<BillsReminders />} />
          <Route path="/gift-cards" element={<GiftCards />} />
          <Route path="/investments" element={<Investments />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* Wildcard Fallback */}
        <Route
          path="*"
          element={<Navigate to={user ? '/dashboard' : '/'} replace />}
        />
      </Routes>
    </Suspense>
  );
};

function App() {
  const { addToast } = useToast();

  useEffect(() => {
    const handleUnhandledRejection = (e) => {
      console.error('Unhandled rejection:', e.reason);
      const message =
        typeof e.reason === 'string'
          ? e.reason
          : e.reason?.message || 'An unexpected async error occurred.';
      addToast(message, 'error');
    };

    const handleError = (e) => {
      // Ignore benign image/resource load errors without message
      if (!e?.message) return;
      console.error('Runtime error:', e.message);
      addToast(e.message, 'error');
    };

    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    window.addEventListener('error', handleError);

    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      window.removeEventListener('error', handleError);
    };
  }, [addToast]);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <FinanceProvider>
          <OnboardingProvider>
            <MainRoutes />
            <GuidedTour />
          </OnboardingProvider>
        </FinanceProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
