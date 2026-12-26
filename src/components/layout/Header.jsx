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
  LogIn,
  ShieldCheck,
  Clock,
  Gift,
  HelpCircle
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useAuth } from '../../context/AuthContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { formatCurrency } from '../../utils/helpers';
import AuthModal from '../Auth/AuthModal';
import './Header.css';

const PAGE_METADATA = {
  '/dashboard': {
    title: 'Financial Overview',
    subtitle: 'Consolidated net worth, bank accounts, cash, cards, investments & dues.'
  },
  '/transactions': {
    title: 'Transaction Ledger',
    subtitle: 'Track every income, expense, transfer, card charge, and split with exact decimals.'
  },
  '/accounts': {
    title: 'Accounts & Cash Wallet',
    subtitle: 'Manage bank accounts, cash wallet, balances, and internal transfers.'
  },
  '/payment-methods': {
    title: 'Payment Methods',
    subtitle: 'Link UPI & payment apps directly to their underlying bank accounts.'
  },
  '/credit-cards': {
    title: 'Credit Cards & Statements',
    subtitle: 'Track limits, credit utilization, repayments, and generate monthly statements.'
  },
  '/bills': {
    title: 'Bills & Reminders',
    subtitle: 'Upcoming dues, recurring payment reminders, and historical billing records.'
  },
  '/gift-cards': {
    title: 'Gift Cards',
    subtitle: 'Track voucher balances, spending history, and expiry dates.'
  },
  '/investments': {
    title: 'Investment Portfolio',
    subtitle: 'Track stocks, mutual funds, ETFs, FDs, and gold with manual price updates.'
  },
  '/analytics': {
    title: 'Financial Intelligence',
    subtitle: 'Account-wise spending, net worth trend, cash vs digital, and category breakdowns.'
  },
  '/settings': {
    title: 'System Preferences',
    subtitle: 'Configure currency, budgets, backups, and portfolio management.'
  }
};

const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { settings, updateSettings, getMonthlyDebits, receivablesSummary, reminderStats, giftCardSummary } = useFinance();
  const { user, logout } = useAuth();
  const { restartTour } = useOnboarding();

  const isDark = settings?.theme === 'dark' || document.body.getAttribute('data-theme') === 'dark';

  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const profileDropdownRef = useRef(null);
  const notifRef = useRef(null);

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
    const nextTheme = isDark ? 'light' : 'dark';
    localStorage.setItem('theme', nextTheme);
    if (nextTheme === 'dark') {
      document.body.setAttribute('data-theme', 'dark');
    } else {
      document.body.removeAttribute('data-theme');
    }
    updateSettings({ theme: nextTheme });
  };

  // In-app notifications (overdue reminders, due-soon reminders, budget, splits, expiring gift cards)
  const notifications = useMemo(() => {
    const items = [];
    const currSymbol = settings?.currency || '₹';
    const budget = Number(settings?.monthlyBudget) || 0;
    const monthlyDebits = getMonthlyDebits();

    if (reminderStats?.overdue?.length > 0) {
      items.push({
        id: 'rem-overdue',
        type: 'danger',
        icon: 'alert',
        title: `${reminderStats.overdue.length} Overdue Payment${reminderStats.overdue.length > 1 ? 's' : ''}`,
        message: reminderStats.overdue.map((r) => r.title).slice(0, 2).join(', '),
        action: () => navigate('/bills')
      });
    }

    if (reminderStats?.dueSoon?.length > 0) {
      items.push({
        id: 'rem-duesoon',
        type: 'warning',
        icon: 'clock',
        title: `${reminderStats.dueSoon.length} Payment${reminderStats.dueSoon.length > 1 ? 's' : ''} Due Soon`,
        message: `Next: ${reminderStats.dueSoon[0].title} (${formatCurrency(reminderStats.dueSoon[0].amount, currSymbol)})`,
        action: () => navigate('/bills')
      });
    }

    if (budget > 0) {
      if (monthlyDebits > budget) {
        items.push({
          id: 'budget-exceeded',
          type: 'danger',
          icon: 'alert',
          title: 'Monthly Budget Exceeded',
          message: `Spent ${formatCurrency(monthlyDebits, currSymbol)} vs ${formatCurrency(budget, currSymbol)} limit.`,
          action: () => navigate('/settings')
        });
      } else if (monthlyDebits >= budget * 0.8) {
        items.push({
          id: 'budget-warning',
          type: 'warning',
          icon: 'alert',
          title: 'Budget Near Limit',
          message: `${((monthlyDebits / budget) * 100).toFixed(0)}% of your monthly budget used.`,
          action: () => navigate('/dashboard')
        });
      }
    }

    if (giftCardSummary?.expiringSoonCount > 0) {
      items.push({
        id: 'gc-expiring',
        type: 'warning',
        icon: 'gift',
        title: `${giftCardSummary.expiringSoonCount} Gift Card${giftCardSummary.expiringSoonCount > 1 ? 's' : ''} Expiring Soon`,
        message: 'Check balances before expiry dates.',
        action: () => navigate('/gift-cards')
      });
    }

    if (receivablesSummary?.list?.length > 0) {
      items.push({
        id: 'pending-debts',
        type: 'info',
        icon: 'sparkle',
        title: `${receivablesSummary.list.length} Pending Split${receivablesSummary.list.length > 1 ? 's' : ''}`,
        message: `Total receivable: ${formatCurrency(receivablesSummary.totalReceivable, currSymbol)}.`,
        action: () => navigate('/dashboard')
      });
    }

    return items;
  }, [settings, getMonthlyDebits, receivablesSummary, reminderStats, giftCardSummary, navigate]);

  const activeMeta = PAGE_METADATA[location.pathname] || {
    title: 'Zyra Finance',
    subtitle: 'Personal finance & wealth management platform'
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
        <button
          type="button"
          className="icon-btn"
          onClick={restartTour}
          title="Help & Guided Tour"
          aria-label="Restart guided tour"
          data-tour="help-btn"
        >
          <HelpCircle size={18} />
        </button>

        <button
          className="icon-btn"
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun size={18} className="theme-icon" /> : <Moon size={18} className="theme-icon" />}
        </button>

        <div className="header-dropdown-container" ref={notifRef}>
          <button
            className={`icon-btn ${showNotifications ? 'active' : ''}`}
            onClick={() => setShowNotifications((prev) => !prev)}
            title="In-App Notifications & Reminders"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {notifications.length > 0 && <span className="notification-badge">{notifications.length}</span>}
          </button>

          {showNotifications && (
            <div className="notifications-popover animation-slide-down">
              <div className="notif-header">
                <h4>In-App Alerts</h4>
                <span className="notif-count-pill">{notifications.length} Active</span>
              </div>
              <div className="notif-list">
                {notifications.length > 0 ? (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      className={`notif-item type-${item.type}`}
                      onClick={() => {
                        setShowNotifications(false);
                        item.action();
                      }}
                    >
                      <div className="notif-icon-col">
                        {item.icon === 'clock' ? (
                          <Clock size={16} />
                        ) : item.icon === 'gift' ? (
                          <Gift size={16} />
                        ) : item.icon === 'alert' ? (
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
                    <p>All caught up! No active alerts.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="header-dropdown-container" ref={profileDropdownRef}>
          <div
            className="user-profile-chip"
            onClick={() => setShowProfileDropdown((prev) => !prev)}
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
