import React, { Suspense } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { ArrowRight, ShieldCheck, AlertTriangle, Compass } from 'lucide-react';
import './Layout.css';

const AppLayout = () => {
  const { user } = useAuth();
  const { syncError } = useFinance();
  const { restartTour } = useOnboarding();
  const navigate = useNavigate();

  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        {!user && (
          <div className="trial-mode-top-banner">
            <div className="trial-banner-inner">
              <div className="trial-banner-left">
                <span className="trial-badge">
                  <span className="trial-pulse-dot"></span>
                  Interactive Sandbox
                </span>
                <span className="trial-description">
                  Simulated Portfolio & Visual Analytics · Free Trial Session
                </span>
              </div>
              <div className="trial-banner-actions">
                <span className="trial-security-hint">
                  <ShieldCheck size={13} color="#10b981" />
                  <span>No credit card required</span>
                </span>
                <button
                  type="button"
                  className="btn-trial-action"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 12px',
                    borderRadius: '9999px',
                    background: 'transparent',
                    color: 'var(--primary)',
                    border: '1px solid rgba(79, 70, 229, 0.35)',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                  onClick={restartTour}
                >
                  <Compass size={13} />
                  <span>Take a Tour</span>
                </button>
                <button 
                  className="btn-trial-action primary"
                  onClick={() => navigate('/register')}
                >
                  <span>Open Free Private Ledger</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        )}

        {user && syncError && (
          <div className="trial-mode-top-banner" style={{ background: 'var(--danger-subtle)', borderBottomColor: 'rgba(239, 68, 68, 0.35)' }}>
            <div className="trial-banner-inner">
              <div className="trial-banner-left" style={{ color: 'var(--danger)' }}>
                <AlertTriangle size={15} />
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                  Sync issue: {syncError}
                </span>
              </div>
            </div>
          </div>
        )}

        <Header />

        <div className="page-content">
          <Suspense fallback={<div className="page-loader"><div className="spinner"></div></div>}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
};

export default AppLayout;
