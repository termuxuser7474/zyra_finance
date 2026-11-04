import React, { Suspense } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAuth } from '../../context/AuthContext';
import { Sparkles, ArrowRight } from 'lucide-react';
import './Layout.css';

const AppLayout = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isDemo = !user && location.search.includes('mode=demo');

  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        {isDemo && (
          <div className="demo-mode-top-banner">
            <div className="demo-banner-inner">
              <div className="demo-banner-text">
                <Sparkles size={14} className="banner-sparkle" />
                <span>
                  <strong>Preview Mode:</strong> You are test-driving Zyra with local mock data.
                </span>
              </div>
              <button 
                className="btn-demo-signup"
                onClick={() => navigate('/register')}
              >
                <span>Save Real Data to Cloud</span>
                <ArrowRight size={13} />
              </button>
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
