import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ReceiptText,
  Landmark,
  Smartphone,
  CreditCard,
  BellRing,
  Gift,
  TrendingUp,
  BarChart3,
  Settings as SettingsIcon,
  ShieldCheck,
  MoreHorizontal,
  X
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useAuth } from '../../context/AuthContext';
import { BrandLogoMark } from '../ui/BrandLogo';
import { acquireScrollLock } from '../../utils/scrollLock';
import './Sidebar.css';

const Sidebar = () => {
  const { receivablesSummary, reminderStats } = useFinance();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const release = acquireScrollLock();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      release();
    };
  }, [mobileMenuOpen]);

  const pendingDebtCount = receivablesSummary?.list?.length || 0;
  const dueReminderCount = reminderStats?.actionCount || 0;

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/transactions', label: 'Transactions', icon: ReceiptText, badge: pendingDebtCount > 0 ? pendingDebtCount : null, badgeType: 'warning' },
    { to: '/accounts', label: 'Accounts', icon: Landmark },
    { to: '/payment-methods', label: 'Payment Methods', icon: Smartphone },
    { to: '/credit-cards', label: 'Credit Cards', icon: CreditCard },
    { to: '/bills', label: 'Bills & Reminders', icon: BellRing, badge: dueReminderCount > 0 ? dueReminderCount : null, badgeType: 'danger' },
    { to: '/gift-cards', label: 'Gift Cards', icon: Gift },
    { to: '/investments', label: 'Investments', icon: TrendingUp },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: SettingsIcon }
  ];

  const mobilePrimary = navItems.slice(0, 3); // Overview, Transactions, Accounts
  const mobileSecondary = navItems.slice(3);

  return (
    <>
      <aside className="sidebar" data-tour="sidebar">
        <div className="sidebar-logo">
          <BrandLogoMark size={36} />
          <div className="logo-text-group">
            <h2>Zyra</h2>
            <span className="logo-pill">FINANCE</span>
          </div>
        </div>

        <nav className="sidebar-nav desktop-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge && (
                  <span className={`nav-badge ${item.badgeType || 'warning'}`}>{item.badge}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Mobile Bottom Bar */}
        <nav className="mobile-bottom-nav" data-tour="mobile-nav">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) => (isActive ? 'mobile-nav-link active' : 'mobile-nav-link')}
              >
                <Icon size={18} />
                <span>{item.label === 'Transactions' ? 'Ledger' : item.label}</span>
                {item.badge && <span className="mobile-nav-dot"></span>}
              </NavLink>
            );
          })}
          <NavLink
            to="/credit-cards"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => (isActive ? 'mobile-nav-link active' : 'mobile-nav-link')}
          >
            <CreditCard size={18} />
            <span>Cards</span>
          </NavLink>
          <button
            type="button"
            className={`mobile-nav-link mobile-more-btn ${mobileMenuOpen ? 'active' : ''}`}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close module menu' : 'Open more modules'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={18} /> : <MoreHorizontal size={18} />}
            <span>More</span>
            {dueReminderCount > 0 && !mobileMenuOpen && <span className="mobile-nav-dot danger"></span>}
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="storage-status-card">
            <div className="storage-status-icon">
              <ShieldCheck size={16} />
            </div>
            <div className="storage-status-text">
              <span className="storage-title">{user ? 'Encrypted Ledger' : 'Sandbox Session'}</span>
              <span className="storage-sub">{user ? (user.displayName || user.email) : 'Explore Freely'}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Up More Sheet */}
      {mobileMenuOpen && (
        <div className="mobile-sheet-backdrop" onClick={() => setMobileMenuOpen(false)}>
          <div className="mobile-sheet animation-slide-down" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-sheet-header">
              <span>All Modules</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">
                <X size={18} />
              </button>
            </div>
            <div className="mobile-sheet-grid">
              {mobileSecondary.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) => (isActive ? 'mobile-sheet-item active' : 'mobile-sheet-item')}
                  >
                    <Icon size={20} />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className={`nav-badge ${item.badgeType || 'danger'}`}>{item.badge}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
