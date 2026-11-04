import React, { useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  ReceiptText, 
  BarChart3, 
  Settings as SettingsIcon,
  ShieldCheck,
  Zap,
  Cloud,
  CloudOff
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useAuth } from '../../context/AuthContext';
import './Sidebar.css';

const Sidebar = () => {
  const { transactions } = useFinance();
  const { user } = useAuth();

  const pendingSplitsCount = useMemo(() => {
    let count = 0;
    transactions.forEach(tx => {
      if (tx.type === 'Debit' && tx.split?.enabled && Array.isArray(tx.split.owes)) {
        tx.split.owes.forEach(owe => {
          if (!owe.settled && Number(owe.amount) > 0) count++;
        });
      }
    });
    return count;
  }, [transactions]);

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-badge">
          <Zap size={20} className="logo-icon-svg" />
        </div>
        <div className="logo-text-group">
          <h2>Zyra</h2>
          <span className="logo-pill">PRO</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <NavLink 
          to="/dashboard" 
          className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}
        >
          <LayoutDashboard size={19} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink 
          to="/transactions" 
          className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}
        >
          <ReceiptText size={19} />
          <span>Transactions</span>
          {pendingSplitsCount > 0 && (
            <span className="nav-badge" title={`${pendingSplitsCount} pending splits to collect`}>
              {pendingSplitsCount}
            </span>
          )}
        </NavLink>

        <NavLink 
          to="/analytics" 
          className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}
        >
          <BarChart3 size={19} />
          <span>Analytics</span>
        </NavLink>

        <NavLink 
          to="/settings" 
          className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}
        >
          <SettingsIcon size={19} />
          <span>Settings</span>
        </NavLink>
      </nav>

      <div className="sidebar-footer">
        <div className="storage-status-card">
          <div className="storage-status-icon">
            {user ? <Cloud size={16} /> : <ShieldCheck size={16} />}
          </div>
          <div className="storage-status-text">
            <span className="storage-title">{user ? 'Cloud Synced' : 'Local Storage'}</span>
            <span className="storage-sub">{user ? user.email : 'Offline Mode'}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
