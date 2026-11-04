import React, { useState, useMemo } from 'react';
import Card from '../components/ui/Card';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import TransactionForm from '../components/Transactions/TransactionForm';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate } from '../utils/helpers';
import { CategoryIcon } from '../utils/categoryIcons';
import { exportToCSV } from '../utils/exportUtils';
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  Wallet, 
  Target, 
  Globe, 
  Store, 
  Plus, 
  TrendingUp, 
  Download,
  Users,
  CheckCircle2,
  CalendarDays,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import './Dashboard.css';

const Dashboard = () => {
  const { 
    transactions, 
    getBalance, 
    getIncomeExpense, 
    getMonthlyDebits, 
    loading, 
    settings, 
    addTransaction,
    settleDebtTransaction,
    loadDemoData 
  } = useFinance();
  const { user } = useAuth();
  const { addToast } = useToast();

  const handleLoadStarterPortfolio = async () => {
    try {
      await loadDemoData();
      addToast('Starter executive portfolio initialized! You can explore all charts and transactions.', 'success');
    } catch (err) {
      console.error(err);
      addToast('Failed to initialize starter portfolio.', 'error');
    }
  };

  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState(null);
  const [settleData, setSettleData] = useState({ paymentMode: 'UPI', transactionNature: 'Online' });

  // Quick Add Transaction Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalType, setAddModalType] = useState('Debit');

  const currSymbol = settings?.currency || '₹';
  const balance = getBalance();
  const { income, expense } = getIncomeExpense();
  const monthlyDebits = getMonthlyDebits();
  const budget = settings?.monthlyBudget || 0;

  const budgetUsedPct = budget > 0 ? Math.min((monthlyDebits / budget) * 100, 100).toFixed(1) : 0;
  const isBudgetExceeded = budget > 0 && monthlyDebits > budget;
  const isBudgetWarning = budget > 0 && budgetUsedPct >= 80 && !isBudgetExceeded;

  const now = new Date();
  const currentDay = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemaining = daysInMonth - currentDay;
  const dailyAvg = currentDay > 0 ? (monthlyDebits / currentDay).toFixed(0) : 0;
  const projectedTotal = Number(dailyAvg) * daysInMonth;

  // Recent transactions
  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);

  // Online vs Offline activity calculations
  const { onlineStats, offlineStats, onlinePct, offlinePct } = useMemo(() => {
    let onInc = 0, onExp = 0, offInc = 0, offExp = 0;

    transactions.forEach(tx => {
      const amt = Number(tx.amount) || 0;
      if (tx.transactionNature === 'Online') {
        if (tx.type === 'Credit') onInc += amt;
        else onExp += amt;
      } else if (tx.transactionNature === 'Offline') {
        if (tx.type === 'Credit') offInc += amt;
        else offExp += amt;
      } else if (tx.transactionNature === 'Mixed' && tx.mixedSplit) {
        const onAmt = Number(tx.mixedSplit.online) || 0;
        const offAmt = Number(tx.mixedSplit.offline) || 0;
        if (tx.type === 'Credit') { onInc += onAmt; offInc += offAmt; }
        else { onExp += onAmt; offExp += offAmt; }
      }
    });

    const totalExp = onExp + offExp;
    const onPct = totalExp > 0 ? Math.round((onExp / totalExp) * 100) : 50;
    const offPct = totalExp > 0 ? 100 - onPct : 50;

    return {
      onlineStats: { income: onInc, expense: onExp, balance: onInc - onExp },
      offlineStats: { income: offInc, expense: offExp, balance: offInc - offExp },
      onlinePct: onPct,
      offlinePct: offPct
    };
  }, [transactions]);

  // Pending Debts (Owed to the user)
  const pendingDebts = useMemo(() => {
    const list = [];
    transactions.forEach(tx => {
      if (tx.type === 'Debit' && tx.split?.enabled && Array.isArray(tx.split.owes)) {
        tx.split.owes.forEach((owe, index) => {
          if (!owe.settled && Number(owe.amount) > 0) {
            list.push({
              id: `${tx.id}-${index}`,
              transactionId: tx.id,
              transactionNumber: tx.transactionNumber,
              oweIndex: index,
              name: owe.name,
              amount: Number(owe.amount),
              date: tx.date,
              description: tx.description
            });
          }
        });
      }
    });
    return list;
  }, [transactions]);

  const totalPendingDebt = useMemo(() => {
    return pendingDebts.reduce((sum, d) => sum + d.amount, 0);
  }, [pendingDebts]);

  const handleOpenAddModal = (type = 'Debit') => {
    setAddModalType(type);
    setIsAddModalOpen(true);
  };

  const handleSaveTransaction = (payload) => {
    addTransaction(payload);
    setIsAddModalOpen(false);
  };

  const handleSettleDebtClick = (debt) => {
    setSelectedDebt(debt);
    setSettleModalOpen(true);
  };

  const confirmSettleDebt = () => {
    if (!selectedDebt) return;
    settleDebtTransaction({
      ...selectedDebt,
      customPaymentMode: settleData.paymentMode,
      customTransactionNature: settleData.transactionNature
    });
    setSettleModalOpen(false);
    setSelectedDebt(null);
  };

  if (loading) {
    return (
      <div className="dashboard-container animation-fade-in">
        <div className="stats-grid">
          <Card className="stat-card"><div className="skeleton-block" style={{ height: '70px', width: '100%' }}></div></Card>
          <Card className="stat-card"><div className="skeleton-block" style={{ height: '70px', width: '100%' }}></div></Card>
          <Card className="stat-card"><div className="skeleton-block" style={{ height: '70px', width: '100%' }}></div></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container animation-fade-in">
      {/* First-Time Welcome & Onboarding Card */}
      {transactions.length === 0 && (
        <div className="onboarding-hero-card">
          <div className="onboarding-badge">
            <Sparkles size={14} />
            <span>Executive Workspace Initialized</span>
          </div>
          <h2 className="onboarding-title">
            Welcome to Zyra{user?.displayName ? `, ${user.displayName}` : ''}!
          </h2>
          <p className="onboarding-subtitle">
            Your private financial ledger is ready. Choose how you'd like to get started:
          </p>

          <div className="onboarding-steps-grid">
            <div className="onboarding-step-card primary-highlight" onClick={handleLoadStarterPortfolio}>
              <div className="step-num-badge">1</div>
              <div className="step-info">
                <h4>Initialize Starter Portfolio</h4>
                <p>Instantly populate with sample salary, investment dividends, and bill splits to experience all charts.</p>
              </div>
              <button type="button" className="step-action-btn primary">
                <RefreshCw size={14} />
                <span>Load Starter Portfolio</span>
              </button>
            </div>

            <div className="onboarding-step-card" onClick={() => handleOpenAddModal('Credit')}>
              <div className="step-num-badge">2</div>
              <div className="step-info">
                <h4>Record Balance or Salary</h4>
                <p>Deposit your current bank balance or monthly salary.</p>
              </div>
              <button type="button" className="step-action-btn success">
                <Plus size={14} />
                <span>Add Income</span>
              </button>
            </div>

            <div className="onboarding-step-card" onClick={() => handleOpenAddModal('Debit')}>
              <div className="step-num-badge">3</div>
              <div className="step-info">
                <h4>Log Daily Expenses</h4>
                <p>Track food, travel, dining, or split expenses with colleagues.</p>
              </div>
              <button type="button" className="step-action-btn outline">
                <Plus size={14} />
                <span>Add Expense</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Action Toolbar */}
      <div className="quick-actions-bar">
        <div className="actions-left">
          <button 
            className="quick-action-btn primary"
            onClick={() => handleOpenAddModal('Debit')}
          >
            <Plus size={16} />
            <span>Add Expense</span>
          </button>
          <button 
            className="quick-action-btn success"
            onClick={() => handleOpenAddModal('Credit')}
          >
            <Plus size={16} />
            <span>Add Income</span>
          </button>
        </div>
        <div className="actions-right">
          {pendingDebts.length > 0 && (
            <div className="pending-badge-banner">
              <Users size={15} />
              <span>{pendingDebts.length} to collect ({formatCurrency(totalPendingDebt, currSymbol)})</span>
            </div>
          )}
          <button 
            className="quick-action-btn outline"
            onClick={() => exportToCSV(transactions)}
            title="Export CSV"
          >
            <Download size={15} />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* KPI Hero Cards Grid */}
      <div className="stats-grid">
        <Card className="stat-card balance-card">
          <div className="stat-card-header">
            <div className="stat-icon-wrapper balance">
              <Wallet size={20} />
            </div>
            <span className="stat-tag neutral">Net Liquidity</span>
          </div>
          <div className="stat-card-body">
            <p className="stat-label">Total Balance</p>
            <h2 className="stat-value">{formatCurrency(balance, currSymbol)}</h2>
          </div>
          <div className="stat-card-footer">
            <span className={`stat-delta ${balance >= 0 ? 'positive' : 'negative'}`}>
              <TrendingUp size={13} />
              {balance >= 0 ? 'Healthy Reserve' : 'Deficit Alert'}
            </span>
          </div>
        </Card>

        <Card className="stat-card income-card">
          <div className="stat-card-header">
            <div className="stat-icon-wrapper income">
              <ArrowDownRight size={20} />
            </div>
            <span className="stat-tag success">Inflow</span>
          </div>
          <div className="stat-card-body">
            <p className="stat-label">Total Income</p>
            <h2 className="stat-value text-success">{formatCurrency(income, currSymbol)}</h2>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">All historical credits</span>
          </div>
        </Card>

        <Card className="stat-card expense-card">
          <div className="stat-card-header">
            <div className="stat-icon-wrapper expense">
              <ArrowUpRight size={20} />
            </div>
            <span className="stat-tag danger">Outflow</span>
          </div>
          <div className="stat-card-body">
            <p className="stat-label">Total Expenses</p>
            <h2 className="stat-value text-danger">{formatCurrency(expense, currSymbol)}</h2>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">
              {income > 0 ? `${((expense / income) * 100).toFixed(0)}% of income spent` : 'Tracked expenses'}
            </span>
          </div>
        </Card>

        {/* Digital vs Physical Payment Ratio */}
        <Card className="stat-card nature-card">
          <div className="stat-card-header">
            <div className="stat-icon-wrapper nature">
              <Globe size={20} />
            </div>
            <span className="stat-tag info">Channels</span>
          </div>
          <div className="stat-card-body">
            <p className="stat-label">Digital vs Cash Spending</p>
            <div className="ratio-bar-wrapper">
              <div className="ratio-bar-track">
                <div className="ratio-fill online" style={{ width: `${onlinePct}%` }} title={`Online: ${onlinePct}%`}></div>
                <div className="ratio-fill offline" style={{ width: `${offlinePct}%` }} title={`Offline: ${offlinePct}%`}></div>
              </div>
              <div className="ratio-legend">
                <span className="legend-item"><span className="dot online"></span> Online ({onlinePct}%)</span>
                <span className="legend-item"><span className="dot offline"></span> Cash/POS ({offlinePct}%)</span>
              </div>
            </div>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Online: {formatCurrency(onlineStats.expense, currSymbol)} • Offline: {formatCurrency(offlineStats.expense, currSymbol)}</span>
          </div>
        </Card>
      </div>

      {/* Monthly Budget Health Card */}
      {budget > 0 && (
        <Card className="budget-card-container">
          <div className="budget-card-header">
            <div className="budget-title-group">
              <div className="budget-icon-circle">
                <Target size={18} />
              </div>
              <div>
                <h3 className="budget-title">Monthly Budget Pacing</h3>
                <p className="budget-subtitle">
                  {daysRemaining} day{daysRemaining !== 1 ? 's' : ''} remaining in current billing cycle
                </p>
              </div>
            </div>
            <span className={`budget-status-pill ${isBudgetExceeded ? 'danger' : isBudgetWarning ? 'warning' : 'safe'}`}>
              {isBudgetExceeded ? 'Limit Exceeded' : isBudgetWarning ? 'Approaching Limit' : 'On Track'}
            </span>
          </div>

          <div className="budget-stats-row">
            <div className="budget-stat-item">
              <span className="b-label">Spent This Month</span>
              <span className="b-val">{formatCurrency(monthlyDebits, currSymbol)}</span>
            </div>
            <div className="budget-stat-item">
              <span className="b-label">Monthly Limit</span>
              <span className="b-val">{formatCurrency(budget, currSymbol)}</span>
            </div>
            <div className="budget-stat-item">
              <span className="b-label">Remaining Safe</span>
              <span className="b-val">{formatCurrency(Math.max(budget - monthlyDebits, 0), currSymbol)}</span>
            </div>
            <div className="budget-stat-item">
              <span className="b-label">Daily Avg Burn</span>
              <span className="b-val">{formatCurrency(dailyAvg, currSymbol)}/day</span>
            </div>
          </div>

          <div className="budget-progress-track">
            <div 
              className={`budget-progress-fill ${isBudgetExceeded ? 'danger' : isBudgetWarning ? 'warning' : 'safe'}`}
              style={{ width: `${budgetUsedPct}%` }}
            ></div>
          </div>

          <div className="budget-footer-row">
            <span className="budget-pct-text">{budgetUsedPct}% consumed</span>
            <span className="budget-projected-text">
              Projected month-end spend: <strong>{formatCurrency(projectedTotal.toFixed(0), currSymbol)}</strong>
            </span>
          </div>
        </Card>
      )}

      {/* Main Content Split: Recent Transactions + Pending Splits */}
      <div className="dashboard-content-grid">
        {/* Recent Transactions Section */}
        <Card className="dashboard-section-card" noPadding>
          <div className="section-card-header">
            <div>
              <h3>Recent Transactions</h3>
              <p className="section-subtitle">Latest incoming and outgoing operations</p>
            </div>
          </div>

          {recentTransactions.length > 0 ? (
            <div className="dashboard-tx-list">
              {recentTransactions.map(tx => (
                <div key={tx.id} className="dashboard-tx-row">
                  <div className="tx-left">
                    <CategoryIcon category={tx.category} size={18} />
                    <div className="tx-meta-info">
                      <p className="tx-desc-title">{tx.description || tx.category}</p>
                      <div className="tx-sub-badges">
                        <span className="tx-category-badge">{tx.category}</span>
                        <span className="tx-date-text">{formatDate(tx.date)}</span>
                        {tx.paymentMode && (
                          <span className="tx-mode-badge">{tx.paymentMode}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="tx-right">
                    <span className={`tx-amt-display ${tx.type === 'Credit' ? 'positive' : 'negative'}`}>
                      {tx.type === 'Credit' ? '+' : '-'}{formatCurrency(tx.amount, currSymbol)}
                    </span>
                    {tx.transactionNumber && (
                      <span className="tx-ref-pill">{tx.transactionNumber}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-dashboard-state">
              <Wallet size={36} className="empty-icon" />
              <h4>No Transactions Yet</h4>
              <p>Add your first income or expense to populate your dashboard.</p>
              <Button onClick={() => handleOpenAddModal('Debit')}>
                <Plus size={16} /> Add First Transaction
              </Button>
            </div>
          )}
        </Card>

        {/* To Receive (Splits & Lending) Section */}
        <Card className="dashboard-section-card" noPadding>
          <div className="section-card-header">
            <div>
              <h3>To Receive (Splits & Debts)</h3>
              <p className="section-subtitle">Outstanding money owed to you</p>
            </div>
            {pendingDebts.length > 0 && (
              <span className="pending-counter-pill">{pendingDebts.length} Due</span>
            )}
          </div>

          {pendingDebts.length > 0 ? (
            <div className="dashboard-debts-list">
              {pendingDebts.map(debt => (
                <div key={debt.id} className="debt-item-card">
                  <div className="debt-item-top">
                    <div className="debt-avatar">
                      {debt.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="debt-details">
                      <h4 className="debt-person-name">{debt.name}</h4>
                      <p className="debt-context">For: {debt.description}</p>
                      <span className="debt-date">Lent: {formatDate(debt.date)}</span>
                    </div>
                    <div className="debt-amount-col">
                      <span className="debt-due-amount">{formatCurrency(debt.amount, currSymbol)}</span>
                      <button 
                        className="btn-mark-received"
                        onClick={() => handleSettleDebtClick(debt)}
                      >
                        <CheckCircle2 size={13} />
                        <span>Received</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-dashboard-state">
              <CheckCircle2 size={36} color="var(--success)" className="empty-icon" />
              <h4>All Settled Up</h4>
              <p>You have no pending split expenses or outstanding debts to collect.</p>
            </div>
          )}
        </Card>
      </div>

      {/* Settle Debt Modal */}
      <Modal 
        isOpen={settleModalOpen} 
        onClose={() => setSettleModalOpen(false)} 
        title="Mark Debt as Received"
      >
        {selectedDebt && (
          <div className="settle-modal-content">
            <div className="settle-summary-box">
              <p className="settle-summary-text">
                Receiving <strong>{formatCurrency(selectedDebt.amount, currSymbol)}</strong> from <strong>{selectedDebt.name}</strong> for:
              </p>
              <p className="settle-summary-desc">{selectedDebt.description}</p>
            </div>

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="input-label">Payment Mode Received</label>
              <select 
                className="input-field" 
                value={settleData.paymentMode}
                onChange={(e) => {
                  const mode = e.target.value;
                  let nature = settleData.transactionNature;
                  if (mode === 'Cash') nature = 'Offline';
                  else if (['UPI', 'Card', 'Net Banking'].includes(mode)) nature = 'Online';
                  setSettleData({ ...settleData, paymentMode: mode, transactionNature: nature });
                }}
              >
                <option value="UPI">UPI (Google Pay, PhonePe, Paytm)</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Net Banking">Net Banking</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label className="input-label">Transaction Nature</label>
              <select 
                className="input-field" 
                value={settleData.transactionNature}
                onChange={(e) => setSettleData({ ...settleData, transactionNature: e.target.value })}
                disabled={settleData.paymentMode === 'Cash'}
              >
                <option value="Online">Online</option>
                <option value="Offline">Offline</option>
              </select>
            </div>

            <div className="settle-modal-actions">
              <Button variant="secondary" onClick={() => setSettleModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={confirmSettleDebt}>
                Confirm Payment Received
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Quick Add Transaction Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={addModalType === 'Credit' ? "Add New Income" : "Add New Expense"}
      >
        <TransactionForm
          key={`${addModalType}-${isAddModalOpen}`}
          initialData={{ type: addModalType }}
          onSave={handleSaveTransaction}
          onCancel={() => setIsAddModalOpen(false)}
          onTypeChange={(newType) => setAddModalType(newType)}
        />
      </Modal>
    </div>
  );
};

export default Dashboard;
