import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Card from '../components/ui/Card';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import TransactionForm from '../components/Transactions/TransactionForm';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { useOnboarding } from '../context/OnboardingContext';
import { formatCurrency, formatDate } from '../utils/helpers';
import { classifyTransaction, getTransactionSourceLabel } from '../utils/financeEngine';
import { CategoryIcon } from '../utils/categoryIcons';
import { exportToCSV } from '../utils/exportUtils';
import {
  Wallet,
  Landmark,
  CreditCard,
  TrendingUp,
  Gift,
  BellRing,
  Plus,
  Download,
  Users,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Clock,
  Scale,
  Target,
  Compass,
  Trash2,
  X
} from 'lucide-react';
import './Dashboard.css';

const Dashboard = () => {
  const navigate = useNavigate();
  const {
    transactions,
    accounts,
    creditCards,
    giftCards,
    paymentApps,
    accountSummary,
    creditCardSummary,
    bnplSummary,
    giftCardSummary,
    portfolioSummary,
    receivablesSummary,
    netWorthSummary,
    reminderStats,
    getMonthlyDebits,
    loading,
    settings,
    addTransaction,
    settleDebtTransaction,
    loadDemoData,
    clearAllData,
    dismissStarterBanner
  } = useFinance();
  const { addToast } = useToast();
  const { restartTour } = useOnboarding();

  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState(null);
  const [settlingDebt, setSettlingDebt] = useState(false);
  const [settleData, setSettleData] = useState({
    paymentMode: 'UPI',
    transactionNature: 'Online',
    accountId: ''
  });

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalType, setAddModalType] = useState('Debit');
  const [confirmEraseStarterOpen, setConfirmEraseStarterOpen] = useState(false);
  const [eraseConfirmText, setEraseConfirmText] = useState('');
  const [erasingStarter, setErasingStarter] = useState(false);
  const [confirmLoadDemoOpen, setConfirmLoadDemoOpen] = useState(false);
  const [loadingStarter, setLoadingStarter] = useState(false);

  const currSymbol = settings?.currency || '₹';
  const monthlyDebits = getMonthlyDebits();
  const budget = Number(settings?.monthlyBudget) || 0;
  const budgetUsedPct = budget > 0 ? Math.min((monthlyDebits / budget) * 100, 100).toFixed(1) : 0;
  const isBudgetExceeded = budget > 0 && monthlyDebits > budget;
  const isBudgetWarning = budget > 0 && Number(budgetUsedPct) >= 80 && !isBudgetExceeded;

  const totalDebt = creditCardSummary.totalOutstanding + bnplSummary.outstandingBnpl;
  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);
  const upcomingReminders = useMemo(
    () => reminderStats.items.filter((r) => r.urgency !== 'completed').slice(0, 4),
    [reminderStats]
  );

  const sourceCtx = useMemo(
    () => ({ accounts, creditCards, giftCards, paymentApps }),
    [accounts, creditCards, giftCards, paymentApps]
  );

  const handleLoadStarterPortfolio = async () => {
    if (loadingStarter) return;
    setLoadingStarter(true);
    try {
      await loadDemoData();
      setConfirmLoadDemoOpen(false);
      addToast('Starter portfolio initialized across accounts, cards, reminders & investments!', 'success');
    } catch (err) {
      console.error(err);
      addToast(err?.message || 'Failed to initialize starter portfolio.', 'error');
    } finally {
      setLoadingStarter(false);
    }
  };

  const handleOpenAddModal = (type = 'Debit') => {
    setAddModalType(type);
    setIsAddModalOpen(true);
  };

  const handleSaveTransaction = async (payload) => {
    try {
      await addTransaction(payload);
      setIsAddModalOpen(false);
      addToast('Transaction recorded!', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to save transaction.', 'error');
      throw err;
    }
  };

  const confirmSettleDebt = async () => {
    if (!selectedDebt || settlingDebt) return;
    setSettlingDebt(true);
    try {
      await settleDebtTransaction({
        ...selectedDebt,
        customPaymentMode: settleData.paymentMode,
        customTransactionNature: settleData.transactionNature,
        customAccountId: settleData.accountId
      });
      setSettleModalOpen(false);
      setSelectedDebt(null);
      addToast('Split receivable marked settled!', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to settle receivable.', 'error');
    } finally {
      setSettlingDebt(false);
    }
  };

  const realTxCount = useMemo(
    () => transactions.filter((t) => !String(t.id || '').startsWith('tx-demo-')).length,
    [transactions]
  );
  const hasDemoTx = useMemo(
    () => transactions.some((t) => String(t.id || '').startsWith('tx-demo-')),
    [transactions]
  );
  const allTxDemo = hasDemoTx && realTxCount === 0;

  const handleEraseStarterData = async () => {
    const needsTypedConfirm = realTxCount > 0;
    if (erasingStarter || (needsTypedConfirm && eraseConfirmText.trim().toUpperCase() !== 'DELETE')) return;
    setErasingStarter(true);
    try {
      await clearAllData();
      setConfirmEraseStarterOpen(false);
      setEraseConfirmText('');
      addToast('Starter portfolio erased. You are starting with a clean slate!', 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to erase starter portfolio.', 'error');
    } finally {
      setErasingStarter(false);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-container animation-fade-in">
        <div className="module-kpi-grid">
          <div className="skeleton-block" style={{ height: '90px' }}></div>
          <div className="skeleton-block" style={{ height: '90px' }}></div>
          <div className="skeleton-block" style={{ height: '90px' }}></div>
          <div className="skeleton-block" style={{ height: '90px' }}></div>
        </div>
      </div>
    );
  }

  const isEmptyAccount = transactions.length === 0 && accounts.length === 0 && creditCards.length === 0;
  const showStarterCleanupBanner =
    !isEmptyAccount &&
    !settings?.starterBannerDismissed &&
    (Boolean(settings?.starterPortfolioActive) || allTxDemo);

  return (
    <div className="module-page animation-fade-in">
      {/* Temporary Easy-Access Cleanup Banner (ONLY shown while Starter Portfolio is active) */}
      {showStarterCleanupBanner && (
        <div
          className="module-notice warning"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 260px' }}>
            <AlertTriangle size={17} color="var(--warning)" />
            <span>
              <strong>Starter Portfolio Loaded:</strong> Done exploring? Erase all sample records now to start fresh. Once removed or dismissed, this button disappears for safety.
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              onClick={() => {
                dismissStarterBanner();
                addToast('Banner dismissed. You can still reset data anytime from Settings.', 'info');
              }}
            >
              <X size={14} /> Keep &amp; Hide
            </Button>
            <Button variant="danger" onClick={() => { setEraseConfirmText(''); setConfirmEraseStarterOpen(true); }}>
              <Trash2 size={14} /> Erase Starter Data
            </Button>
          </div>
        </div>
      )}

      {/* First-Time Onboarding Card */}
      {isEmptyAccount && (
        <div className="onboarding-hero-card">
          <div className="onboarding-badge">
            <Sparkles size={14} />
            <span>Workspace Ready</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <h2 className="onboarding-title">
                Welcome to Zyra Finance
              </h2>
              <p className="onboarding-subtitle">
                Set up your accounts and start tracking your finances in a few steps.
              </p>
            </div>
            <Button variant="secondary" onClick={restartTour}>
              <Compass size={15} /> Start Guided Tour
            </Button>
          </div>

          <div className="onboarding-steps-grid">
            <div className="onboarding-step-card primary-highlight" onClick={() => setConfirmLoadDemoOpen(true)}>
              <div className="step-num-badge">1</div>
              <div className="step-info">
                <h4>Initialize Starter Portfolio</h4>
                <p>Explore bank accounts, UPI links, credit cards, gift cards, reminders &amp; sample ledger.</p>
              </div>
              <button type="button" className="step-action-btn primary">
                <RefreshCw size={14} />
                <span>Load Starter Portfolio</span>
              </button>
            </div>

            <div className="onboarding-step-card" onClick={() => navigate('/accounts')}>
              <div className="step-num-badge">2</div>
              <div className="step-info">
                <h4>Add Your Bank &amp; Cash Accounts</h4>
                <p>Set opening balances so every expense and transfer updates net worth automatically.</p>
              </div>
              <button type="button" className="step-action-btn success">
                <Landmark size={14} />
                <span>Setup Accounts</span>
              </button>
            </div>

            <div className="onboarding-step-card" onClick={() => handleOpenAddModal('Debit')}>
              <div className="step-num-badge">3</div>
              <div className="step-info">
                <h4>Log Income or Expenses</h4>
                <p>Record spending with exact decimals, split bills, credit cards, or gift cards.</p>
              </div>
              <button type="button" className="step-action-btn outline">
                <Plus size={14} />
                <span>Add Entry</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Action Toolbar */}
      <div className="module-toolbar">
        <div className="module-toolbar-actions">
          <span data-tour="add-expense-btn" style={{ display: 'inline-flex' }}>
            <Button onClick={() => handleOpenAddModal('Debit')}>
              <Plus size={15} /> Add Expense
            </Button>
          </span>
          <span data-tour="add-income-btn" style={{ display: 'inline-flex' }}>
            <Button variant="secondary" onClick={() => handleOpenAddModal('Credit')}>
              <Plus size={15} /> Add Income
            </Button>
          </span>
          <Button variant="secondary" onClick={() => navigate('/accounts')}>
            <Landmark size={15} /> Accounts
          </Button>
        </div>

        <div className="module-toolbar-actions">
          {receivablesSummary.list.length > 0 && (
            <span className="status-pill warning">
              <Users size={13} /> {receivablesSummary.list.length} receivable ({formatCurrency(receivablesSummary.totalReceivable, currSymbol)})
            </span>
          )}
          <Button variant="secondary" onClick={() => exportToCSV(transactions, sourceCtx)}>
            <Download size={15} /> CSV
          </Button>
        </div>
      </div>

      {/* Primary Net Worth & Balance KPIs */}
      <div className="module-kpi-grid" data-tour="dashboard-kpis">
        <div className="module-kpi-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/analytics')}>
          <div className="kpi-icon-box primary"><Scale size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Total Net Worth</span>
            <span className={`kpi-value ${netWorthSummary.netWorth < 0 ? 'text-danger' : 'text-primary'}`}>
              {formatCurrency(netWorthSummary.netWorth, currSymbol)}
            </span>
            <span className="kpi-sub">
              Assets {formatCurrency(netWorthSummary.totalAssets, currSymbol)} − Debt {formatCurrency(netWorthSummary.totalLiabilities, currSymbol)}
            </span>
          </div>
        </div>

        <div className="module-kpi-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/accounts')}>
          <div className="kpi-icon-box info"><Landmark size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Bank Balances</span>
            <span className="kpi-value">{formatCurrency(accountSummary.totalBankBalance, currSymbol)}</span>
            <span className="kpi-sub">{accountSummary.bankAccounts.length} bank account(s)</span>
          </div>
        </div>

        <div className="module-kpi-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/accounts')}>
          <div className="kpi-icon-box success"><Wallet size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Available Cash</span>
            <span className="kpi-value text-success">{formatCurrency(accountSummary.totalCashBalance, currSymbol)}</span>
            <span className="kpi-sub">Physical Cash Wallet</span>
          </div>
        </div>

        <div className="module-kpi-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/credit-cards')}>
          <div className="kpi-icon-box danger"><CreditCard size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Outstanding Credit</span>
            <span className="kpi-value text-danger">{formatCurrency(totalDebt, currSymbol)}</span>
            <span className="kpi-sub">{creditCardSummary.overallUtilization}% card utilization</span>
          </div>
        </div>
      </div>

      {/* Secondary Asset Strip (Investments, Gift Cards, Monthly Spend, Reminders) */}
      <div className="module-kpi-grid">
        <div className="module-kpi-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/investments')}>
          <div className="kpi-icon-box info"><TrendingUp size={20} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Investments</span>
            <span className="kpi-value">{formatCurrency(portfolioSummary.totalCurrentValue, currSymbol)}</span>
            <span className="kpi-sub">
              {portfolioSummary.holdingsWithPriceCount > 0
                ? `${portfolioSummary.overallReturnPct >= 0 ? '+' : ''}${portfolioSummary.overallReturnPct}% return (manual)`
                : 'Cost basis · update prices'}
            </span>
          </div>
        </div>

        <div className="module-kpi-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/gift-cards')}>
          <div className="kpi-icon-box primary"><Gift size={20} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Gift Card Balance</span>
            <span className="kpi-value">{formatCurrency(giftCardSummary.totalAvailable, currSymbol)}</span>
            <span className="kpi-sub">
              {giftCardSummary.expiringSoonCount > 0
                ? `${giftCardSummary.expiringSoonCount} expiring soon`
                : `${giftCardSummary.giftCards.length} registered card(s)`}
            </span>
          </div>
        </div>

        <div className="module-kpi-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/settings')}>
          <div className={`kpi-icon-box ${isBudgetExceeded ? 'danger' : isBudgetWarning ? 'warning' : 'success'}`}>
            <Target size={20} />
          </div>
          <div className="kpi-meta">
            <span className="kpi-label">This Month Spend</span>
            <span className="kpi-value">{formatCurrency(monthlyDebits, currSymbol)}</span>
            <span className="kpi-sub">
              {budget > 0 ? `${budgetUsedPct}% of ${formatCurrency(budget, currSymbol)} budget` : 'No monthly cap set'}
            </span>
          </div>
        </div>

        <div className="module-kpi-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/bills')}>
          <div className={`kpi-icon-box ${reminderStats.overdue.length > 0 ? 'danger' : reminderStats.dueSoon.length > 0 ? 'warning' : 'success'}`}>
            <BellRing size={20} />
          </div>
          <div className="kpi-meta">
            <span className="kpi-label">Upcoming Dues</span>
            <span className="kpi-value">{reminderStats.overdue.length + reminderStats.dueSoon.length}</span>
            <span className="kpi-sub">
              {reminderStats.overdue.length > 0 ? `${reminderStats.overdue.length} overdue` : 'Due within 7 days'}
            </span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="dashboard-content-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px, 100%), 1fr))', gap: '1rem' }}>
        {/* Account-Wise Balances */}
        <Card className="dashboard-card">
          <div className="entity-card-top" style={{ marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Account-Wise Balances</h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Live computed from your ledger</p>
            </div>
            <button type="button" className="module-tab" onClick={() => navigate('/accounts')}>
              Manage <ArrowRight size={12} />
            </button>
          </div>
          {accountSummary.accounts.length === 0 && accountSummary.unassignedCount === 0 ? (
            <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', margin: 0 }}>
              No accounts added yet. <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }} onClick={() => navigate('/accounts')}>Add a bank account or cash wallet →</span>
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {accountSummary.accounts.map((acc) => (
                <div key={acc.id} className="entity-meta-row" style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: acc.color || '#4F46E5' }} />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{acc.name}</span>
                  </span>
                  <strong>{formatCurrency(acc.currentBalance, currSymbol, { mode: 'always' })}</strong>
                </div>
              ))}
              {accountSummary.unassignedCount > 0 && (
                <div
                  className="entity-meta-row"
                  style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--warning-subtle)', border: '1px dashed rgba(245, 158, 11, 0.35)', cursor: 'pointer' }}
                  onClick={() => navigate('/transactions')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#F59E0B' }} />
                    <span>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Unassigned / Legacy Ledger</span>
                      <span style={{ display: 'block', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                        {accountSummary.unassignedCount} transaction(s) not yet linked to a bank account
                      </span>
                    </span>
                  </span>
                  <strong>{formatCurrency(accountSummary.unassignedBalance, currSymbol, { mode: 'always' })}</strong>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Upcoming Reminders & Credit Utilization */}
        <Card className="dashboard-card">
          <div className="entity-card-top" style={{ marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Pending Reminders</h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Upcoming bills &amp; recurring payments</p>
            </div>
            <button type="button" className="module-tab" onClick={() => navigate('/bills')}>
              View All <ArrowRight size={12} />
            </button>
          </div>
          {upcomingReminders.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              <CheckCircle2 size={18} color="var(--success)" /> All caught up — no pending reminders.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {upcomingReminders.map((rem) => (
                <div key={rem.id} className="entity-meta-row" style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.83rem' }}>{rem.title}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Due {formatDate(rem.dueDate)}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(rem.amount, currSymbol)}</div>
                    <span className={`status-pill ${rem.urgency === 'overdue' ? 'danger' : rem.urgency === 'due_soon' ? 'warning' : 'info'}`}>
                      {rem.urgency === 'overdue' ? <AlertTriangle size={10} /> : <Clock size={10} />}
                      {rem.urgency === 'overdue' ? 'Overdue' : rem.urgency === 'due_soon' ? 'Due Soon' : 'Upcoming'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom 2-Column: Recent Activity + Receivables */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px, 100%), 1fr))', gap: '1rem' }}>
        <Card className="dashboard-card">
          <div className="entity-card-top" style={{ marginBottom: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Recent Activity</h3>
            <button type="button" className="module-tab" onClick={() => navigate('/transactions')}>
              Full Ledger <ArrowRight size={12} />
            </button>
          </div>
          {recentTransactions.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0 }}>No transactions recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {recentTransactions.map((tx) => {
                const info = classifyTransaction(tx);
                const isNeutral = info.isTransfer || info.isCreditPayment || info.isGiftCardPurchase;
                const isInvBuy = info.txKind === 'investment_buy' || info.txKind === 'investment_fee';
                const isCredit = info.isIncome || info.txKind === 'investment_sell' || info.txKind === 'investment_withdrawal';
                return (
                  <div key={tx.id} className="entity-meta-row" style={{ padding: '7px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <CategoryIcon category={tx.category} size={15} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.83rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tx.description}</span>
                          {info.isRecordOnly && <span className="status-pill warning" style={{ fontSize: '0.6rem', padding: '1px 6px' }}>Record Only</span>}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                          {formatDate(tx.date)} · {getTransactionSourceLabel(tx, sourceCtx)}
                        </div>
                      </div>
                    </div>
                    <strong className={isNeutral || isInvBuy ? 'text-primary' : isCredit ? 'text-success' : 'text-danger'}>
                      {isNeutral ? '' : isCredit ? '+' : '-'}{formatCurrency(tx.amount, currSymbol)}
                    </strong>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div data-tour="split-bills" style={{ minWidth: 0 }}>
        <Card className="dashboard-card">
          <div className="entity-card-top" style={{ marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Pending Split Receivables</h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Money owed to you from group splits &amp; IOUs</p>
            </div>
          </div>
          {receivablesSummary.list.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              <CheckCircle2 size={18} color="var(--success)" /> Everyone is settled up!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {receivablesSummary.list.slice(0, 5).map((debt) => (
                <div key={debt.id} className="entity-meta-row" style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.83rem' }}>{debt.name}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{debt.description}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong>{formatCurrency(debt.amount, currSymbol)}</strong>
                    <button
                      type="button"
                      className="status-pill success"
                      style={{ border: 'none', cursor: 'pointer' }}
                      onClick={() => {
                        setSelectedDebt(debt);
                        setSettleData({
                          paymentMode: 'UPI',
                          transactionNature: 'Online',
                          accountId: accountSummary.bankAccounts[0]?.id || ''
                        });
                        setSettleModalOpen(true);
                      }}
                    >
                      Settle
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
        </div>
      </div>

      {/* Add Transaction Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={addModalType === 'Credit' ? 'Add New Income' : 'Add Expense / Transfer'}
        maxWidth="580px"
      >
        <TransactionForm
          key={`${addModalType}-${isAddModalOpen}`}
          initialData={{ type: addModalType }}
          onSave={handleSaveTransaction}
          onCancel={() => setIsAddModalOpen(false)}
          onTypeChange={(t) => setAddModalType(t)}
        />
      </Modal>

      {/* Settle Debt Modal */}
      <Modal isOpen={settleModalOpen} onClose={() => setSettleModalOpen(false)} title="Record Split Settlement">
        <div className="module-form">
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            Confirm receiving <strong>{formatCurrency(selectedDebt?.amount || 0, currSymbol, { mode: 'always' })}</strong> from <strong>{selectedDebt?.name}</strong>?
          </p>
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>Received Into Account</label>
              <select
                className="module-select"
                value={settleData.accountId}
                onChange={(e) => setSettleData((p) => ({ ...p, accountId: e.target.value }))}
              >
                <option value="">Unassigned</option>
                {accountSummary.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div className="module-form-field">
              <label>Payment Mode</label>
              <select
                className="module-select"
                value={settleData.paymentMode}
                onChange={(e) => setSettleData((p) => ({ ...p, paymentMode: e.target.value, transactionNature: e.target.value === 'Cash' ? 'Offline' : 'Online' }))}
              >
                <option value="UPI">UPI</option>
                <option value="Net Banking">Net Banking</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
          </div>
          <div className="module-form-actions">
            <Button variant="secondary" onClick={() => setSettleModalOpen(false)} disabled={settlingDebt}>Cancel</Button>
            <Button onClick={confirmSettleDebt} disabled={settlingDebt}>{settlingDebt ? 'Settling...' : 'Confirm Settlement'}</Button>
          </div>
        </div>
      </Modal>
      {/* Confirm Load Starter Portfolio Modal */}
      <Modal
        isOpen={confirmLoadDemoOpen}
        onClose={() => !loadingStarter && setConfirmLoadDemoOpen(false)}
        title="Load Starter Portfolio?"
      >
        <div className="module-form">
          <div className="module-notice warning">
            <AlertTriangle size={17} color="var(--warning)" />
            <span>
              <strong>Sample Data Notice:</strong> This will populate sample bank accounts, credit cards, gift cards, reminders, investments, and transactions so you can explore Zyra Finance.
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Once loaded, an <strong>Erase Starter Data</strong> bar will stay at the top so you can reset back to a clean slate before adding real entries.
            <br />
            After you start entering real transactions, avoid using <em>Erase All / Clear All</em> unless you export a backup first.
          </p>
          <div className="module-form-actions">
            <Button variant="secondary" onClick={() => setConfirmLoadDemoOpen(false)} disabled={loadingStarter}>
              Cancel
            </Button>
            <Button onClick={handleLoadStarterPortfolio} disabled={loadingStarter}>
              <RefreshCw size={14} /> {loadingStarter ? 'Loading...' : 'Yes, Load Starter Portfolio'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Erase Starter Portfolio Modal */}
      <Modal
        isOpen={confirmEraseStarterOpen}
        onClose={() => !erasingStarter && setConfirmEraseStarterOpen(false)}
        title={realTxCount > 0 ? 'Erase All Workspace Data?' : 'Erase Starter Portfolio?'}
      >
        <div className="module-form">
          {realTxCount > 0 ? (
            <>
              <div className="module-notice" style={{ background: 'var(--danger-subtle)', borderColor: 'rgba(239, 68, 68, 0.35)' }}>
                <AlertTriangle size={17} color="var(--danger)" />
                <span>
                  <strong>Warning — Real Data Detected:</strong> You have <strong>{realTxCount} non-demo transaction(s)</strong> alongside starter data. Erasing will permanently delete <strong>EVERY</strong> record ({transactions.length} transactions, {accounts.length} accounts, {creditCards.length} cards, and all investments/bills/reminders).
                </span>
              </div>
              <div className="module-form-field">
                <label>Type <strong>DELETE</strong> to confirm</label>
                <input
                  type="text"
                  className="module-input"
                  placeholder="DELETE"
                  value={eraseConfirmText}
                  onChange={(e) => setEraseConfirmText(e.target.value)}
                  autoComplete="off"
                />
              </div>
            </>
          ) : (
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Only starter/sample data is currently loaded ({transactions.length} sample transactions, {accounts.length} sample accounts).
              <br />
              <br />
              Erasing it gives you a completely clean workspace, and this banner will disappear afterward for safety.
            </p>
          )}
          <div className="module-form-actions">
            <Button variant="secondary" onClick={() => setConfirmEraseStarterOpen(false)} disabled={erasingStarter}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleEraseStarterData}
              disabled={erasingStarter || (realTxCount > 0 && eraseConfirmText.trim().toUpperCase() !== 'DELETE')}
            >
              <Trash2 size={14} /> {erasingStarter ? 'Erasing...' : (realTxCount > 0 ? 'Yes, Erase All Data' : 'Yes, Erase Starter Data')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Dashboard;
