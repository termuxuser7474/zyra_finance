import React, { Suspense } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAuth } from '../../context/AuthContext';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import './Layout.css';

const AppLayout = () => {
  const { user } = useAuth();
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
