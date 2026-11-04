import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Zap, 
  ArrowRight, 
  ShieldCheck, 
  Cloud, 
  Users, 
  BarChart3, 
  CheckCircle2, 
  TrendingUp, 
  ArrowDownRight, 
  ArrowUpRight,
  Wallet,
  Sparkles,
  Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Landing.css';

const Landing = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleGetStarted = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/register');
    }
  };

  const handleExploreDemo = () => {
    navigate('/dashboard?mode=demo');
  };

  return (
    <div className="landing-page">
      {/* Sticky Top Navbar */}
      <nav className="landing-navbar">
        <div className="landing-nav-inner">
          <div className="landing-logo" onClick={() => navigate('/')}>
            <div className="landing-logo-badge">
              <Zap size={20} />
            </div>
            <span className="landing-logo-text">Zyra<span className="logo-accent">.</span></span>
          </div>

          <div className="landing-nav-links">
            <a href="#features" className="nav-item">Features</a>
            <a href="#split-bills" className="nav-item">Debt Splits</a>
            <a href="#security" className="nav-item">Security</a>
          </div>

          <div className="landing-nav-actions">
            {user ? (
              <button className="btn-landing-primary" onClick={() => navigate('/dashboard')}>
                <span>Go to Dashboard</span>
                <ArrowRight size={16} />
              </button>
            ) : (
              <>
                <button className="btn-landing-ghost" onClick={() => navigate('/login')}>
                  Sign In
                </button>
                <button className="btn-landing-primary" onClick={handleGetStarted}>
                  <span>Get Started</span>
                  <ArrowRight size={16} />
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="landing-hero-section">
        <div className="hero-content">
          <div className="hero-pill-badge animation-slide-down">
            <Sparkles size={14} className="badge-sparkle" />
            <span>Zyra Finance 2.0 · Production Ready</span>
          </div>

          <h1 className="hero-headline">
            Intelligent Wealth & Expense Tracking Engineered for <span className="gradient-text">Clarity</span>.
          </h1>

          <p className="hero-subheadline">
            Take complete control of personal cash flow, split bills with friends, manage category budgets, and sync across your devices in real-time with Google Cloud Firestore.
          </p>

          <div className="hero-cta-group">
            <button className="btn-hero-primary" onClick={handleGetStarted}>
              <span>Start Free with Cloud Sync</span>
              <ArrowRight size={18} />
            </button>
            <button className="btn-hero-secondary" onClick={handleExploreDemo}>
              <span>Explore Live Demo</span>
            </button>
          </div>

          <div className="hero-trust-badges">
            <div className="trust-item">
              <CheckCircle2 size={15} color="#10b981" />
              <span>Free & Open Access</span>
            </div>
            <div className="trust-item">
              <CheckCircle2 size={15} color="#10b981" />
              <span>Real-Time Cloud Firestore Sync</span>
            </div>
            <div className="trust-item">
              <CheckCircle2 size={15} color="#10b981" />
              <span>Isolated User Privacy</span>
            </div>
          </div>
        </div>

        {/* Live UI Mockup Preview */}
        <div className="hero-mockup-wrapper">
          <div className="mockup-glass-card">
            <div className="mockup-header-bar">
              <div className="window-dots">
                <span className="dot red"></span>
                <span className="dot yellow"></span>
                <span className="dot green"></span>
              </div>
              <span className="mockup-title">Zyra Dashboard · Real-Time Ledger</span>
              <span className="live-status-pill">● Live Sync</span>
            </div>

            <div className="mockup-kpi-row">
              <div className="mock-card">
                <div className="mock-icon-wrap balance">
                  <Wallet size={16} />
                </div>
                <div>
                  <span className="mock-label">Total Balance</span>
                  <h3 className="mock-val">₹71,800.00</h3>
                </div>
              </div>

              <div className="mock-card">
                <div className="mock-icon-wrap income">
                  <ArrowDownRight size={16} />
                </div>
                <div>
                  <span className="mock-label">Monthly Inflow</span>
                  <h3 className="mock-val text-success">+₹75,000.00</h3>
                </div>
              </div>

              <div className="mock-card">
                <div className="mock-icon-wrap expense">
                  <ArrowUpRight size={16} />
                </div>
                <div>
                  <span className="mock-label">Total Outflow</span>
                  <h3 className="mock-val text-danger">-₹3,200.00</h3>
                </div>
              </div>
            </div>

            <div className="mockup-preview-txs">
              <div className="mock-tx-row">
                <div className="mock-tx-meta">
                  <span className="mock-tx-cat">Salary & Wages</span>
                  <span className="mock-tx-desc">TechCorp Monthly Corporate Credit</span>
                </div>
                <span className="mock-tx-amount credit">+₹75,000.00</span>
              </div>
              <div className="mock-tx-row">
                <div className="mock-tx-meta">
                  <span className="mock-tx-cat">Food & Dining</span>
                  <span className="mock-tx-desc">Barbeque Nation Dinner (Split 3 ways)</span>
                </div>
                <span className="mock-tx-amount debit">-₹3,200.00</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="landing-features-section">
        <div className="section-header-block">
          <h2 className="section-title">Built for Modern Personal Finance</h2>
          <p className="section-desc">Everything you need to track spending, build wealth, and eliminate financial guesswork.</p>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon-box primary">
              <Cloud size={24} />
            </div>
            <h3>Multi-Device Cloud Sync</h3>
            <p>
              Your transactions and category budgets are synchronized in real-time using Google Cloud Firestore. Add an expense on your phone and see it instantly on your desktop.
            </p>
          </div>

          <div id="split-bills" className="feature-card">
            <div className="feature-icon-box success">
              <Users size={24} />
            </div>
            <h3>Smart Debt & Bill Splitting</h3>
            <p>
              Split group dinners or lend money to friends with integrated IOU tracking. Record settlements in one click when you receive payment.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-box warning">
              <BarChart3 size={24} />
            </div>
            <h3>Visual Financial Intelligence</h3>
            <p>
              Interactive spending charts, category breakdown graphs, and proactive budget warning alerts keep you ahead of your monthly targets.
            </p>
          </div>
        </div>
      </section>

      {/* Security Banner */}
      <section id="security" className="landing-security-section">
        <div className="security-card">
          <div className="security-icon-col">
            <ShieldCheck size={36} color="#10b981" />
          </div>
          <div className="security-text-col">
            <h3>Enterprise Privacy & Isolated Cloud Security</h3>
            <p>
              Every user’s financial ledger is strictly isolated by authenticated UID through production Cloud Firestore Security Rules. No third-party ad networks, no data selling, and zero invasive trackers.
            </p>
          </div>
          <div className="security-badge-col">
            <div className="sec-tag">
              <Lock size={14} />
              <span>256-bit Firestore Rules</span>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="landing-cta-banner">
        <div className="cta-banner-content">
          <h2>Ready to take command of your finances?</h2>
          <p>Join Zyra Finance today. Free forever with secure cloud synchronization.</p>
          <button className="btn-hero-primary" onClick={handleGetStarted}>
            <span>Create Your Free Account</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <span className="brand-title">Zyra Finance</span>
            <p className="brand-sub">Modern Personal Wealth & Expense Platform</p>
          </div>
          <div className="footer-copy">
            © {new Date().getFullYear()} Zyra Finance. Built with React, Vite & Firebase.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
