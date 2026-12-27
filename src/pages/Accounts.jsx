import React, { useState, useMemo } from 'react';
import {
  Landmark,
  Wallet,
  Plus,
  ArrowLeftRight,
  Edit2,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
  Banknote
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { formatMoney, validateMoney, maskNumber } from '../utils/money';
import { formatDate } from '../utils/helpers';
import {
  ACCOUNT_TYPES,
  ACCOUNT_COLORS,
  DEFAULT_CASH_ACCOUNT_ID,
  classifyTransaction
} from '../utils/financeEngine';

const BANK_TYPES = ACCOUNT_TYPES.filter((t) => t.value !== 'cash');

const EMPTY_ACCOUNT = {
  id: '',
  bankName: '',
  name: '',
  holderName: '',
  accountNumberRaw: '',
  accountNumberMasked: '',
  ifscCode: '',
  accountType: 'savings',
  openingBalance: '0',
  color: '#4F46E5',
  active: true
};

const Accounts = () => {
  const {
    accountSummary,
    transactions,
    settings,
    saveAccount,
    deleteAccount,
    recordTransfer,
    addTransaction
  } = useFinance();
  const { addToast } = useToast();
  const curr = settings?.currency || '₹';

  const [tab, setTab] = useState('banks'); // 'banks' | 'cash' | 'transfers'
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accForm, setAccForm] = useState(EMPTY_ACCOUNT);
  const [accError, setAccError] = useState('');
  const [savingAcc, setSavingAcc] = useState(false);
  const [savingTr, setSavingTr] = useState(false);
  const [savingCash, setSavingCash] = useState(false);

  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [trForm, setTrForm] = useState({
    fromAccountId: '',
    toAccountId: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    description: ''
  });
  const [trError, setTrError] = useState('');

  const [cashTxModalOpen, setCashTxModalOpen] = useState(false);
  const [cashTxForm, setCashTxForm] = useState({
    mode: 'expense', // 'income' | 'expense'
    amount: '',
    category: 'Food',
    description: '',
    date: new Date().toISOString().slice(0, 10)
  });

  const [confirmDeleteAcc, setConfirmDeleteAcc] = useState(null);

  const { accounts, bankAccounts, cashAccounts, totalBankBalance, totalCashBalance } = accountSummary;
  const cashWallet = cashAccounts[0] || null;

  const cashTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        const info = classifyTransaction(tx);
        if (info.isTransfer) {
          return tx.fromAccountId === DEFAULT_CASH_ACCOUNT_ID || tx.toAccountId === DEFAULT_CASH_ACCOUNT_ID;
        }
        return tx.accountId === DEFAULT_CASH_ACCOUNT_ID || info.paymentInstrument === 'cash' || tx.paymentMode === 'Cash';
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [transactions]);

  const transferTransactions = useMemo(() => {
    return transactions
      .filter((tx) => classifyTransaction(tx).isTransfer)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [transactions]);

  const openAddAccount = (presetType = 'savings') => {
    setAccError('');
    if (presetType === 'cash') {
      setAccForm({
        ...EMPTY_ACCOUNT,
        id: DEFAULT_CASH_ACCOUNT_ID,
        bankName: 'Physical Wallet',
        name: 'Cash Wallet',
        holderName: 'Self',
        accountType: 'cash',
        color: '#10B981',
        openingBalance: cashWallet ? String(cashWallet.openingBalance) : '0'
      });
    } else {
      setAccForm({ ...EMPTY_ACCOUNT, accountType: presetType });
    }
    setAccountModalOpen(true);
  };

  const openEditAccount = (acc) => {
    setAccError('');
    setAccForm({
      ...EMPTY_ACCOUNT,
      ...acc,
      accountNumberRaw: '',
      openingBalance: String(acc.openingBalance ?? 0)
    });
    setAccountModalOpen(true);
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (savingAcc) return;
    setAccError('');

    if (!accForm.name.trim()) {
      setAccError('Account display name is required.');
      return;
    }
    if (accForm.accountType !== 'cash' && !accForm.bankName.trim()) {
      setAccError('Bank name is required.');
      return;
    }

    const balCheck = validateMoney(accForm.openingBalance, { allowZero: true, allowNegative: false, label: 'Opening balance' });
    if (!balCheck.valid) {
      setAccError(balCheck.error);
      return;
    }

    const masked = accForm.accountNumberRaw.trim()
      ? maskNumber(accForm.accountNumberRaw.trim(), 4)
      : accForm.accountNumberMasked;

    const payload = {
      id: accForm.id || undefined,
      bankName: accForm.accountType === 'cash' ? 'Physical Wallet' : accForm.bankName.trim(),
      name: accForm.name.trim(),
      holderName: accForm.holderName.trim(),
      accountNumberMasked: masked,
      ifscCode: accForm.accountType === 'cash' ? '' : accForm.ifscCode.trim().toUpperCase(),
      accountType: accForm.accountType,
      openingBalance: balCheck.value,
      color: accForm.color,
      active: Boolean(accForm.active),
      isCash: accForm.accountType === 'cash'
    };

    setSavingAcc(true);
    try {
      await saveAccount(payload);
      addToast(accForm.id ? 'Account updated!' : 'Account added successfully!', 'success');
      setAccountModalOpen(false);
    } catch (err) {
      setAccError(err?.message || 'Failed to save account.');
    } finally {
      setSavingAcc(false);
    }
  };

  const openTransferModal = (defaultFrom = '', defaultTo = '') => {
    setTrError('');
    const from = defaultFrom || accounts[0]?.id || '';
    const to = defaultTo || accounts.find((a) => a.id !== from)?.id || '';
    setTrForm({
      fromAccountId: from,
      toAccountId: to,
      amount: '',
      date: new Date().toISOString().slice(0, 10),
      description: ''
    });
    setTransferModalOpen(true);
  };

  const handleSaveTransfer = async (e) => {
    e.preventDefault();
    if (savingTr) return;
    setTrError('');

    const amtCheck = validateMoney(trForm.amount, { label: 'Transfer amount' });
    if (!amtCheck.valid) {
      setTrError(amtCheck.error);
      return;
    }
    if (!trForm.fromAccountId || !trForm.toAccountId) {
      setTrError('Select both source and destination accounts.');
      return;
    }
    if (trForm.fromAccountId === trForm.toAccountId) {
      setTrError('Source and destination accounts cannot be the same.');
      return;
    }

    setSavingTr(true);
    try {
      await recordTransfer({
        ...trForm,
        amount: amtCheck.value
      });
      addToast('Internal transfer recorded (excluded from income/expense).', 'success');
      setTransferModalOpen(false);
    } catch (err) {
      setTrError(err?.message || 'Transfer failed.');
    } finally {
      setSavingTr(false);
    }
  };

  const handleSaveCashTx = async (e) => {
    e.preventDefault();
    if (savingCash) return;
    const amtCheck = validateMoney(cashTxForm.amount, { label: 'Cash amount' });
    if (!amtCheck.valid) {
      addToast(amtCheck.error, 'error');
      return;
    }

    setSavingCash(true);
    try {
      // Ensure Cash Wallet exists
      if (!cashWallet) {
        await saveAccount({
          id: DEFAULT_CASH_ACCOUNT_ID,
          bankName: 'Physical Wallet',
          name: 'Cash Wallet',
          holderName: 'Self',
          accountType: 'cash',
          openingBalance: 0,
          color: '#10B981',
          active: true,
          isCash: true
        });
      }

      await addTransaction({
        amount: amtCheck.value,
        type: cashTxForm.mode === 'income' ? 'Credit' : 'Debit',
        txKind: cashTxForm.mode === 'income' ? 'income' : 'expense',
        paymentInstrument: 'cash',
        accountId: DEFAULT_CASH_ACCOUNT_ID,
        category: cashTxForm.mode === 'income' ? 'Other' : cashTxForm.category,
        date: new Date(`${cashTxForm.date}T12:00`).toISOString(),
        paymentMode: 'Cash',
        transactionNature: 'Offline',
        description: cashTxForm.description.trim() || `Cash ${cashTxForm.mode === 'income' ? 'Inflow' : 'Expense'}`,
        forWhom: 'Self',
        split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
      });

      addToast(`Cash ${cashTxForm.mode} recorded!`, 'success');
      setCashTxModalOpen(false);
      setCashTxForm({ mode: 'expense', amount: '', category: 'Food', description: '', date: new Date().toISOString().slice(0, 10) });
    } catch (err) {
      addToast(err?.message || 'Failed to record cash entry.', 'error');
    } finally {
      setSavingCash(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDeleteAcc) return;
    await deleteAccount(confirmDeleteAcc.id);
    addToast('Account removed.', 'info');
    setConfirmDeleteAcc(null);
  };

  return (
    <div className="module-page animation-fade-in">
      {/* KPI Summary */}
      <div className="module-kpi-grid">
        <div className="module-kpi-card">
          <div className="kpi-icon-box primary"><Landmark size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Total Bank Balances</span>
            <span className="kpi-value">{formatMoney(totalBankBalance, curr)}</span>
            <span className="kpi-sub">{bankAccounts.filter((a) => a.active !== false).length} active bank account{bankAccounts.length === 1 ? '' : 's'}</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box success"><Wallet size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Available Cash Wallet</span>
            <span className="kpi-value">{formatMoney(totalCashBalance, curr)}</span>
            <span className="kpi-sub">Independent physical cash account</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box info"><Banknote size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Total Liquid Funds</span>
            <span className="kpi-value">{formatMoney(totalBankBalance + totalCashBalance, curr)}</span>
            <span className="kpi-sub">Banks + Cash combined</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box warning"><ArrowLeftRight size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Internal Transfers</span>
            <span className="kpi-value">{transferTransactions.length}</span>
            <span className="kpi-sub">Excluded from income/expense totals</span>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="module-toolbar" data-tour="accounts-overview">
        <div className="module-tabs">
          <button className={`module-tab ${tab === 'banks' ? 'active' : ''}`} onClick={() => setTab('banks')}>
            <Landmark size={14} /> Bank Accounts ({bankAccounts.length})
          </button>
          <button className={`module-tab ${tab === 'cash' ? 'active' : ''}`} onClick={() => setTab('cash')}>
            <Wallet size={14} /> Cash Wallet
          </button>
          <button className={`module-tab ${tab === 'transfers' ? 'active' : ''}`} onClick={() => setTab('transfers')}>
            <ArrowLeftRight size={14} /> Transfers ({transferTransactions.length})
          </button>
        </div>

        <div className="module-toolbar-actions">
          <Button variant="secondary" onClick={() => openTransferModal()} disabled={accounts.length < 2}>
            <ArrowLeftRight size={15} />
            <span>Transfer</span>
          </Button>
          <Button onClick={() => openAddAccount(tab === 'cash' ? 'cash' : 'savings')}>
            <Plus size={15} />
            <span>{tab === 'cash' ? (cashWallet ? 'Edit Cash Wallet' : 'Setup Cash Wallet') : 'Add Account'}</span>
          </Button>
        </div>
      </div>

      <div className="module-notice">
        <ShieldCheck size={16} color="var(--info)" />
        <span>
          <strong>Privacy & Accuracy:</strong> Only masked last-4 digits are stored — never banking passwords or PINs. Internal transfers, ATM withdrawals, and cash deposits adjust account balances without inflating income or expenses.
        </span>
      </div>

      {/* BANK ACCOUNTS TAB */}
      {tab === 'banks' && (
        bankAccounts.length === 0 ? (
          <div className="module-empty">
            <div className="module-empty-icon"><Landmark size={26} /></div>
            <h3>No Bank Accounts Added Yet</h3>
            <p>Add your savings, salary, or current accounts to track exact balances and link UPI payment apps.</p>
            <Button onClick={() => openAddAccount('savings')}><Plus size={15} /> Add First Bank Account</Button>
          </div>
        ) : (
          <div className="entity-grid">
            {bankAccounts.map((acc) => {
              const typeLabel = BANK_TYPES.find((t) => t.value === acc.accountType)?.label || acc.accountType;
              return (
                <div key={acc.id} className={`entity-card ${acc.active === false ? 'inactive' : ''}`}>
                  <div className="entity-card-top">
                    <div className="entity-card-title-row">
                      <div className="entity-avatar" style={{ background: acc.color || '#4F46E5' }}>
                        <Landmark size={18} />
                      </div>
                      <div className="entity-title-meta">
                        <h3 className="entity-name">{acc.name}</h3>
                        <p className="entity-sub">
                          {acc.bankName} {acc.accountNumberMasked ? `· ${acc.accountNumberMasked}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="entity-actions">
                      <button className="mini-icon-btn" onClick={() => openEditAccount(acc)} title="Edit account"><Edit2 size={14} /></button>
                      <button className="mini-icon-btn danger" onClick={() => setConfirmDeleteAcc(acc)} title="Delete account"><Trash2 size={14} /></button>
                    </div>
                  </div>

                  <div className="entity-balance-block">
                    <span className="entity-balance-label">Current Balance</span>
                    <span className={`entity-balance-val ${acc.currentBalance < 0 ? 'text-danger' : ''}`}>
                      {formatMoney(acc.currentBalance, curr, { mode: 'always' })}
                    </span>
                  </div>

                  <div className="entity-meta-row">
                    <span>Type</span>
                    <strong>{typeLabel}</strong>
                  </div>
                  <div className="entity-meta-row">
                    <span>Opening Balance</span>
                    <strong>{formatMoney(acc.openingBalance, curr)}</strong>
                  </div>
                  <div className="entity-meta-row">
                    <span>Total Inflow / Outflow</span>
                    <span>
                      <strong className="text-success">+{formatMoney(acc.totalInflow, curr)}</strong>
                      {' / '}
                      <strong className="text-danger">-{formatMoney(acc.totalOutflow, curr)}</strong>
                    </span>
                  </div>
                  {acc.ifscCode && (
                    <div className="entity-meta-row">
                      <span>IFSC Code</span>
                      <strong>{acc.ifscCode}</strong>
                    </div>
                  )}

                  <div className="entity-card-footer">
                    <span className={`status-pill ${acc.active === false ? 'neutral' : 'success'}`}>
                      <CheckCircle2 size={11} /> {acc.active === false ? 'Inactive' : 'Active'}
                    </span>
                    <button
                      type="button"
                      className="module-tab"
                      style={{ padding: '4px 10px', fontSize: '0.73rem' }}
                      onClick={() => openTransferModal(acc.id, '')}
                      disabled={accounts.length < 2}
                    >
                      <ArrowLeftRight size={12} /> Transfer
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* CASH WALLET TAB */}
      {tab === 'cash' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="entity-card" style={{ borderColor: 'rgba(16, 185, 129, 0.35)' }}>
            <div className="entity-card-top">
              <div className="entity-card-title-row">
                <div className="entity-avatar" style={{ background: '#10B981' }}><Wallet size={20} /></div>
                <div className="entity-title-meta">
                  <h3 className="entity-name">{cashWallet ? cashWallet.name : 'Cash Wallet (Not Initialized)'}</h3>
                  <p className="entity-sub">Independent physical cash tracking</p>
                </div>
              </div>
              <div className="module-toolbar-actions">
                <Button variant="secondary" onClick={() => openAddAccount('cash')}>
                  <Edit2 size={14} /> {cashWallet ? 'Edit Opening Cash' : 'Set Opening Cash'}
                </Button>
                <Button variant="secondary" onClick={() => openTransferModal('', DEFAULT_CASH_ACCOUNT_ID)} disabled={bankAccounts.length === 0}>
                  <ArrowDownLeft size={14} /> Withdraw from Bank
                </Button>
                <Button variant="secondary" onClick={() => openTransferModal(DEFAULT_CASH_ACCOUNT_ID, '')} disabled={bankAccounts.length === 0}>
                  <ArrowUpRight size={14} /> Deposit to Bank
                </Button>
              </div>
            </div>

            <div className="module-kpi-grid" style={{ marginTop: '0.5rem' }}>
              <div className="entity-balance-block">
                <span className="entity-balance-label">Available Cash</span>
                <span className="entity-balance-val text-success">{formatMoney(cashWallet?.currentBalance || 0, curr, { mode: 'always' })}</span>
              </div>
              <div className="entity-balance-block">
                <span className="entity-balance-label">Opening Cash</span>
                <span className="entity-balance-val">{formatMoney(cashWallet?.openingBalance || 0, curr, { mode: 'always' })}</span>
              </div>
              <div className="entity-balance-block">
                <span className="entity-balance-label">Total Cash Inflow</span>
                <span className="entity-balance-val text-success">+{formatMoney(cashWallet?.totalInflow || 0, curr)}</span>
              </div>
              <div className="entity-balance-block">
                <span className="entity-balance-label">Total Cash Outflow</span>
                <span className="entity-balance-val text-danger">-{formatMoney(cashWallet?.totalOutflow || 0, curr)}</span>
              </div>
            </div>

            <div className="entity-card-footer">
              <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                Quick-log direct cash income or spending:
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Button variant="secondary" onClick={() => { setCashTxForm((p) => ({ ...p, mode: 'income' })); setCashTxModalOpen(true); }}>
                  <Plus size={14} /> Cash Income
                </Button>
                <Button onClick={() => { setCashTxForm((p) => ({ ...p, mode: 'expense' })); setCashTxModalOpen(true); }}>
                  <Plus size={14} /> Cash Expense
                </Button>
              </div>
            </div>
          </div>

          <div className="module-table-card">
            <div className="module-table-header">
              <h3>Cash Transaction History ({cashTransactions.length})</h3>
            </div>
            <div className="module-table-scroll">
              <table className="module-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Type</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {cashTransactions.length === 0 ? (
                    <tr><td colSpan={4} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>No cash transactions yet.</td></tr>
                  ) : cashTransactions.map((tx) => {
                    const info = classifyTransaction(tx);
                    const isCashIn = info.isTransfer ? tx.toAccountId === DEFAULT_CASH_ACCOUNT_ID : info.isIncome;
                    return (
                      <tr key={tx.id}>
                        <td>{formatDate(tx.date)}</td>
                        <td>{tx.description}</td>
                        <td>
                          <span className={`status-pill ${info.isTransfer ? 'primary' : isCashIn ? 'success' : 'danger'}`}>
                            {info.isTransfer ? (isCashIn ? 'ATM Withdrawal' : 'Bank Deposit') : (isCashIn ? 'Cash In' : 'Cash Out')}
                          </span>
                        </td>
                        <td className={`num-cell ${isCashIn ? 'text-success' : 'text-danger'}`}>
                          {isCashIn ? '+' : '-'}{formatMoney(tx.amount, curr, { mode: 'always' })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TRANSFERS TAB */}
      {tab === 'transfers' && (
        <div className="module-table-card">
          <div className="module-table-header">
            <h3>Internal Account Transfers</h3>
            <span className="status-pill primary">Not counted as income or expense</span>
          </div>
          <div className="module-table-scroll">
            <table className="module-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>From → To</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {transferTransactions.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>No internal transfers recorded yet.</td></tr>
                ) : transferTransactions.map((tx) => {
                  const fromAcc = accounts.find((a) => a.id === tx.fromAccountId);
                  const toAcc = accounts.find((a) => a.id === tx.toAccountId);
                  return (
                    <tr key={tx.id}>
                      <td>{formatDate(tx.date)}</td>
                      <td><strong>{fromAcc?.name || 'Deleted'}</strong> → <strong>{toAcc?.name || 'Deleted'}</strong></td>
                      <td><span className="status-pill info">{tx.subCategory || 'Transfer'}</span></td>
                      <td>{tx.description}</td>
                      <td className="num-cell text-primary">{formatMoney(tx.amount, curr, { mode: 'always' })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Account Modal */}
      <Modal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title={accForm.id ? 'Edit Account' : accForm.accountType === 'cash' ? 'Setup Cash Wallet' : 'Add Bank Account'}
      >
        <form onSubmit={handleSaveAccount} className="module-form">
          {accError && <div className="module-form-error">{accError}</div>}
          <div className="module-form-grid">
            {accForm.accountType !== 'cash' && (
              <>
                <div className="module-form-field">
                  <label>Bank Name *</label>
                  <input
                    className="module-input"
                    placeholder="e.g. HDFC Bank, SBI, ICICI"
                    value={accForm.bankName}
                    onChange={(e) => setAccForm((p) => ({ ...p, bankName: e.target.value }))}
                    required
                  />
                </div>
                <div className="module-form-field">
                  <label>Account Type</label>
                  <select
                    className="module-select"
                    value={accForm.accountType}
                    onChange={(e) => setAccForm((p) => ({ ...p, accountType: e.target.value }))}
                  >
                    {BANK_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
              </>
            )}

            <div className="module-form-field">
              <label>Display Name *</label>
              <input
                className="module-input"
                placeholder={accForm.accountType === 'cash' ? 'Cash Wallet' : 'e.g. HDFC Salary Account'}
                value={accForm.name}
                onChange={(e) => setAccForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>

            <div className="module-form-field">
              <label>Opening Balance ({curr})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="module-input"
                value={accForm.openingBalance}
                onChange={(e) => setAccForm((p) => ({ ...p, openingBalance: e.target.value }))}
                required
              />
            </div>

            {accForm.accountType !== 'cash' && (
              <>
                <div className="module-form-field">
                  <label>Account Holder Name</label>
                  <input
                    className="module-input"
                    placeholder="e.g. Rahul Sharma"
                    value={accForm.holderName}
                    onChange={(e) => setAccForm((p) => ({ ...p, holderName: e.target.value }))}
                  />
                </div>
                <div className="module-form-field">
                  <label>Last 4 Digits (masked only)</label>
                  <input
                    className="module-input"
                    placeholder={accForm.accountNumberMasked || 'e.g. 4821'}
                    maxLength={18}
                    value={accForm.accountNumberRaw}
                    onChange={(e) => setAccForm((p) => ({ ...p, accountNumberRaw: e.target.value }))}
                  />
                </div>
                <div className="module-form-field">
                  <label>IFSC Code (Optional)</label>
                  <input
                    className="module-input"
                    placeholder="e.g. HDFC0001234"
                    value={accForm.ifscCode}
                    onChange={(e) => setAccForm((p) => ({ ...p, ifscCode: e.target.value }))}
                  />
                </div>
                <div className="module-form-field">
                  <label>Status</label>
                  <select
                    className="module-select"
                    value={accForm.active ? 'active' : 'inactive'}
                    onChange={(e) => setAccForm((p) => ({ ...p, active: e.target.value === 'active' }))}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </>
            )}

            <div className="module-form-field full">
              <label>Accent Color</label>
              <div className="swatch-row">
                {ACCOUNT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`swatch-btn ${accForm.color === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => setAccForm((p) => ({ ...p, color: c }))}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setAccountModalOpen(false)} disabled={savingAcc}>Cancel</Button>
            <Button type="submit" disabled={savingAcc}>{savingAcc ? 'Saving...' : 'Save Account'}</Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        isOpen={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Internal Transfer / Cash Withdrawal / Deposit"
      >
        <form onSubmit={handleSaveTransfer} className="module-form">
          {trError && <div className="module-form-error">{trError}</div>}
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>From Account *</label>
              <select
                className="module-select"
                value={trForm.fromAccountId}
                onChange={(e) => setTrForm((p) => ({ ...p, fromAccountId: e.target.value }))}
              >
                <option value="">Select source...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({formatMoney(a.currentBalance, curr)})</option>
                ))}
              </select>
            </div>
            <div className="module-form-field">
              <label>To Account *</label>
              <select
                className="module-select"
                value={trForm.toAccountId}
                onChange={(e) => setTrForm((p) => ({ ...p, toAccountId: e.target.value }))}
              >
                <option value="">Select destination...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({formatMoney(a.currentBalance, curr)})</option>
                ))}
              </select>
            </div>
            <div className="module-form-field">
              <label>Amount ({curr}) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="module-input"
                placeholder="0.00"
                value={trForm.amount}
                onChange={(e) => setTrForm((p) => ({ ...p, amount: e.target.value }))}
                required
              />
            </div>
            <div className="module-form-field">
              <label>Date</label>
              <input
                type="date"
                className="module-input"
                value={trForm.date}
                onChange={(e) => setTrForm((p) => ({ ...p, date: e.target.value }))}
                required
              />
            </div>
            <div className="module-form-field full">
              <label>Notes</label>
              <input
                className="module-input"
                placeholder="e.g. ATM withdrawal, monthly savings move"
                value={trForm.description}
                onChange={(e) => setTrForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setTransferModalOpen(false)} disabled={savingTr}>Cancel</Button>
            <Button type="submit" disabled={savingTr}>{savingTr ? 'Recording...' : 'Record Transfer'}</Button>
          </div>
        </form>
      </Modal>

      {/* Quick Cash Income / Expense Modal */}
      <Modal
        isOpen={cashTxModalOpen}
        onClose={() => setCashTxModalOpen(false)}
        title={cashTxForm.mode === 'income' ? 'Log Cash Income' : 'Log Cash Expense'}
      >
        <form onSubmit={handleSaveCashTx} className="module-form">
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>Amount ({curr}) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="module-input"
                value={cashTxForm.amount}
                onChange={(e) => setCashTxForm((p) => ({ ...p, amount: e.target.value }))}
                required
              />
            </div>
            <div className="module-form-field">
              <label>Date</label>
              <input
                type="date"
                className="module-input"
                value={cashTxForm.date}
                onChange={(e) => setCashTxForm((p) => ({ ...p, date: e.target.value }))}
                required
              />
            </div>
            {cashTxForm.mode === 'expense' && (
              <div className="module-form-field full">
                <label>Category</label>
                <select
                  className="module-select"
                  value={cashTxForm.category}
                  onChange={(e) => setCashTxForm((p) => ({ ...p, category: e.target.value }))}
                >
                  {['Food', 'Travel', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Other'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="module-form-field full">
              <label>Description</label>
              <input
                className="module-input"
                placeholder="e.g. Groceries, auto fare, cash gift"
                value={cashTxForm.description}
                onChange={(e) => setCashTxForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setCashTxModalOpen(false)} disabled={savingCash}>Cancel</Button>
            <Button type="submit" disabled={savingCash}>{savingCash ? 'Saving...' : 'Save Cash Entry'}</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Account Confirm Modal */}
      <Modal
        isOpen={Boolean(confirmDeleteAcc)}
        onClose={() => setConfirmDeleteAcc(null)}
        title="Delete Account"
      >
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Delete <strong>{confirmDeleteAcc?.name}</strong>? Historical transactions will remain preserved in your ledger.
        </p>
        <div className="module-form-actions">
          <Button variant="secondary" onClick={() => setConfirmDeleteAcc(null)}>Cancel</Button>
          <Button variant="danger" onClick={handleDeleteConfirm}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
};

export default Accounts;

