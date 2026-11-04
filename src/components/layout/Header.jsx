import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Moon, 
  Sun, 
  Bell, 
  User as UserIcon, 
  Settings, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowRight,
  Sparkles,
  Calendar,
  LogOut,
  Cloud,
  CloudOff,
  LogIn,
  ShieldCheck
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/helpers';
import AuthModal from '../Auth/AuthModal';
import './Header.css';

const PAGE_METADATA = {
  '/dashboard': {
    title: 'Dashboard Overview',
    subtitle: 'Real-time overview of your balances, cash flow, and debts.'
  },
  '/transactions': {
    title: 'Transaction Ledger',
    subtitle: 'Track, categorize, and filter all income and expenses.'
  },
  '/analytics': {
    title: 'Financial Intelligence',
    subtitle: 'Deep visual analytics, category breakdown, and spending pacing.'
  },
  '/settings': {
    title: 'System Preferences',
    subtitle: 'Configure currency, monthly budgets, and data management.'
  }
};

const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { transactions, settings, getMonthlyDebits } = useFinance();
  const { user, logout } = useAuth();

  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem('theme') === 'dark' || document.body.getAttribute('data-theme') === 'dark';
  });

  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const profileDropdownRef = useRef(null);
  const notifRef = useRef(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setShowProfileDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.body.setAttribute('data-theme', 'dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.body.removeAttribute('data-theme');
      localStorage.setItem('theme', 'light');
    }
  };

  // Compute active notifications
  const notifications = useMemo(() => {
    const items = [];
    const currSymbol = settings?.currency || '₹';
    const budget = settings?.monthlyBudget || 0;
    const monthlyDebits = getMonthlyDebits();

    // 1. Budget Alerts
    if (budget > 0) {
      if (monthlyDebits > budget) {
        items.push({
          id: 'budget-exceeded',
          type: 'danger',
          title: 'Budget Exceeded',
          message: `You have spent ${formatCurrency(monthlyDebits, currSymbol)}, exceeding your ${formatCurrency(budget, currSymbol)} limit!`,
          action: () => navigate('/settings')
        });
      } else if (monthlyDebits >= budget * 0.8) {
        items.push({
          id: 'budget-warning',
          type: 'warning',
          title: 'Budget Near Limit',
          message: `You've used ${((monthlyDebits / budget) * 100).toFixed(0)}% of your monthly limit.`,
          action: () => navigate('/dashboard')
        });
      }
    }

    // 2. Pending Debts to Collect
    let totalPendingAmount = 0;
    let pendingCount = 0;
    transactions.forEach(tx => {
      if (tx.type === 'Debit' && tx.split?.enabled && Array.isArray(tx.split.owes)) {
        tx.split.owes.forEach(owe => {
          if (!owe.settled && Number(owe.amount) > 0) {
            totalPendingAmount += Number(owe.amount);
            pendingCount += 1;
          }
        });
      }
    });

    if (pendingCount > 0) {
      items.push({
        id: 'pending-debts',
        type: 'info',
        title: `${pendingCount} Pending Split${pendingCount > 1 ? 's' : ''}`,
        message: `You are owed a total of ${formatCurrency(totalPendingAmount, currSymbol)} by friends.`,
        action: () => navigate('/dashboard')
      });
    }

    return items;
  }, [transactions, settings, getMonthlyDebits, navigate]);

  const activeMeta = PAGE_METADATA[location.pathname] || {
    title: 'FinFlow Manager',
    subtitle: 'Intelligent personal finance & wealth management'
  };

  const formattedToday = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  }, []);

  return (
    <header className="app-header">
      <div className="header-title">
        <div className="header-title-row">
          <h1>{activeMeta.title}</h1>
          <div className="header-date-badge">
            <Calendar size={13} />
            <span>{formattedToday}</span>
          </div>
        </div>
        <p className="header-subtitle">{activeMeta.subtitle}</p>
      </div>

      <div className="header-actions">
        {/* Theme Toggle */}
        <button
          className="icon-btn"
          onClick={toggleTheme}
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun size={18} className="theme-icon" /> : <Moon size={18} className="theme-icon" />}
        </button>

        {/* Notifications Dropdown */}
        <div className="header-dropdown-container" ref={notifRef}>
          <button 
            className={`icon-btn ${showNotifications ? 'active' : ''}`}
            onClick={() => setShowNotifications(prev => !prev)}
            title="Notifications & Alerts"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {notifications.length > 0 && <span className="notification-badge">{notifications.length}</span>}
          </button>

          {showNotifications && (
            <div className="notifications-popover animation-slide-down">
              <div className="notif-header">
                <h4>Notifications</h4>
                <span className="notif-count-pill">{notifications.length} Active</span>
              </div>
              <div className="notif-list">
                {notifications.length > 0 ? (
                  notifications.map(item => (
                    <div 
                      key={item.id} 
                      className={`notif-item type-${item.type}`}
                      onClick={() => {
                        setShowNotifications(false);
                        item.action();
                      }}
                    >
                      <div className="notif-icon-col">
                        {item.type === 'danger' || item.type === 'warning' ? (
                          <AlertTriangle size={16} />
                        ) : (
                          <Sparkles size={16} />
                        )}
                      </div>
                      <div className="notif-body">
                        <h5>{item.title}</h5>
                        <p>{item.message}</p>
                      </div>
                      <ArrowRight size={14} className="notif-arrow" />
                    </div>
                  ))
                ) : (
                  <div className="notif-empty">
                    <CheckCircle2 size={24} color="var(--success)" />
                    <p>All caught up! No active warnings.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="header-dropdown-container" ref={profileDropdownRef}>
          <div 
            className="user-profile-chip" 
            onClick={() => setShowProfileDropdown(prev => !prev)}
          >
            <div className={`avatar-chip ${user ? 'signed-in' : ''}`}>
              {user?.photoURL ? (
                <img src={user.photoURL} alt="" className="avatar-img" referrerPolicy="no-referrer" />
              ) : (
                <UserIcon size={16} />
              )}
            </div>
            <div className="user-profile-info">
              <span className="user-chip-name">
                {user ? (user.displayName || user.email?.split('@')[0] || 'User') : 'Zyra User'}
              </span>
              <span className="user-chip-status">
                {user ? (
                  <><ShieldCheck size={11} className="status-cloud" /> Encrypted Ledger</>
                ) : (
                  <><Sparkles size={11} /> Sandbox Session</>
                )}
              </span>
            </div>
          </div>

          {showProfileDropdown && (
            <div className="profile-dropdown animation-slide-down">
              <div className="profile-dropdown-header">
                <p className="profile-name">
                  {user ? (user.displayName || user.email) : 'Zyra Finance'}
                </p>
                <p className="profile-sub">
                  {user ? 'Private Ledger Active' : 'Sandbox Session · Simulated Ledger'}
                </p>
              </div>
              <div className="profile-dropdown-divider"></div>
              
              {!user && (
                <button 
                  className="dropdown-menu-item signin-item" 
                  onClick={() => { setShowProfileDropdown(false); setShowAuthModal(true); }}
                >
                  <LogIn size={15} /> <span>Open Account / Sign In</span>
                </button>
              )}
              
              <button 
                className="dropdown-menu-item" 
                onClick={() => { setShowProfileDropdown(false); navigate('/settings'); }}
              >
                <Settings size={15} /> <span>Settings & Budgets</span>
              </button>
              
              {user && (
                <button 
                  className="dropdown-menu-item logout-item" 
                  onClick={() => { setShowProfileDropdown(false); logout(); }}
                >
                  <LogOut size={15} /> <span>Sign Out</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </header>
  );
};

export default Header;
