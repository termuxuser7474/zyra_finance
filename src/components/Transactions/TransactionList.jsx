import React, { useState, useMemo } from 'react';
import { Search, Filter, Trash2, Edit2, ChevronDown, ChevronUp, X, Eye, ArrowLeftRight, CreditCard, Gift, Landmark, Wallet } from 'lucide-react';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { useFinance } from '../../context/FinanceContext';
import { formatCurrency, formatDate, formatTime, sortByRecent } from '../../utils/helpers';
import { classifyTransaction, getTransactionSourceLabel, getMixedAllocation, getInvestmentCategoryLabel } from '../../utils/financeEngine';
import { CategoryIcon } from '../../utils/categoryIcons';
import './TransactionList.css';

const CATEGORIES = ['All', 'Food', 'Travel', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Salary', 'Freelance', 'Business', 'Investment', 'Gift', 'Other'];
const PAYMENT_MODES = ['All', 'Cash', 'UPI', 'Credit Card', 'Debit Card', 'Net Banking', 'Gift Card', 'BNPL'];

const TransactionList = ({ transactions, onDelete, onEdit }) => {
  const { accounts, creditCards, giftCards, paymentApps, settings } = useFinance();
  const currSymbol = settings?.currency || '₹';

  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [quickFilter, setQuickFilter] = useState('all'); // all | debit | credit | transfer | card | gift_card | split

  const [filters, setFilters] = useState({
    category: 'All',
    paymentMode: 'All',
    accountFilter: 'All',
    startDate: '',
    endDate: ''
  });

  const [inspectTx, setInspectTx] = useState(null);

  const sourceCtx = useMemo(
    () => ({ accounts, creditCards, giftCards, paymentApps }),
    [accounts, creditCards, giftCards, paymentApps]
  );

  const filteredTransactions = useMemo(() => {
    const list = transactions.filter((tx) => {
      const info = classifyTransaction(tx);
      const sourceLabel = getTransactionSourceLabel(tx, sourceCtx).toLowerCase();
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        (tx.description || '').toLowerCase().includes(searchLower) ||
        (tx.category || '').toLowerCase().includes(searchLower) ||
        (tx.merchant || '').toLowerCase().includes(searchLower) ||
        (tx.transactionNumber || '').toLowerCase().includes(searchLower) ||
        sourceLabel.includes(searchLower);

      if (!matchesSearch) return false;

      if (quickFilter === 'debit' && !info.isExpense) return false;
      if (quickFilter === 'credit' && !info.isIncome) return false;
      if (quickFilter === 'transfer' && !info.isTransfer && !info.isCreditPayment) return false;
      if (quickFilter === 'investment' && !info.isInvestmentFlow && tx.category !== 'Investment') return false;
      if (quickFilter === 'historical' && !info.isRecordOnly) return false;
      if (quickFilter === 'card' && info.paymentInstrument !== 'credit_card' && !tx.creditCardId) return false;
      if (quickFilter === 'gift_card' && info.paymentInstrument !== 'gift_card' && !tx.giftCardId) return false;
      if (quickFilter === 'split' && !tx.split?.enabled) return false;

      if (filters.category !== 'All' && tx.category !== filters.category) return false;
      if (filters.paymentMode !== 'All' && tx.paymentMode !== filters.paymentMode) return false;

      if (filters.accountFilter !== 'All') {
        const [kind, id] = filters.accountFilter.split(':');
        if (kind === 'acc') {
          if (tx.accountId !== id && tx.fromAccountId !== id && tx.toAccountId !== id) return false;
        } else if (kind === 'card') {
          if (tx.creditCardId !== id) return false;
        } else if (kind === 'gc') {
          if (tx.giftCardId !== id) return false;
        } else if (kind === 'app') {
          if (tx.paymentAppId !== id) return false;
        }
      }

      if (filters.startDate) {
        if (new Date(tx.date) < new Date(filters.startDate)) return false;
      }
      if (filters.endDate) {
        const endDate = new Date(filters.endDate);
        endDate.setHours(23, 59, 59, 999);
        if (new Date(tx.date) > endDate) return false;
      }

      return true;
    });

    return sortByRecent(list);
  }, [transactions, searchTerm, quickFilter, filters, sourceCtx]);

  // Aggregate true stats for filtered items (excluding internal transfers, CC settlements, investment principal)
  const summaryStats = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    let invested = 0;
    filteredTransactions.forEach((tx) => {
      const info = classifyTransaction(tx);
      if (info.isIncome) inflow += Number(tx.amount) || 0;
      else if (info.isExpense) outflow += Number(tx.amount) || 0;
      else if (info.txKind === 'investment_buy' || info.txKind === 'investment_fee') invested += Number(tx.amount) || 0;
    });
    return {
      count: filteredTransactions.length,
      inflow,
      outflow,
      invested,
      net: inflow - outflow
    };
  }, [filteredTransactions]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const clearFilters = () => {
    setFilters({
      category: 'All',
      paymentMode: 'All',
      accountFilter: 'All',
      startDate: '',
      endDate: ''
    });
    setSearchTerm('');
    setQuickFilter('all');
  };

  const hasActiveFilters =
    searchTerm ||
    quickFilter !== 'all' ||
    filters.category !== 'All' ||
    filters.paymentMode !== 'All' ||
    filters.accountFilter !== 'All' ||
    filters.startDate ||
    filters.endDate;

  const renderSourceBadge = (tx) => {
    const info = classifyTransaction(tx);
    const label = getTransactionSourceLabel(tx, sourceCtx);
    let icon = <Landmark size={11} />;
    let cls = 'neutral';

    if (info.isTransfer) { icon = <ArrowLeftRight size={11} />; cls = 'primary'; }
    else if (info.isCreditPayment) { icon = <CreditCard size={11} />; cls = 'info'; }
    else if (info.paymentInstrument === 'credit_card') { icon = <CreditCard size={11} />; cls = 'warning'; }
    else if (info.paymentInstrument === 'gift_card') { icon = <Gift size={11} />; cls = 'primary'; }
    else if (info.paymentInstrument === 'cash') { icon = <Wallet size={11} />; cls = 'success'; }

    return (
      <span className={`status-pill ${cls}`} style={{ fontSize: '0.68rem', gap: '4px' }}>
        {icon}
        <span>{label}</span>
      </span>
    );
  };

  return (
    <div className="transaction-list-wrapper">
      {/* Toolbar */}
      <div className="list-toolbar-card">
        <div className="search-row">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Search description, merchant, account, or TX ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input-field"
            />
            {searchTerm && (
              <button className="search-clear-btn" onClick={() => setSearchTerm('')} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>

          <button
            className={`filter-toggle-btn ${showFilters ? 'active' : ''}`}
            onClick={() => setShowFilters((prev) => !prev)}
          >
            <Filter size={15} />
            <span>Filters</span>
            {showFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {hasActiveFilters && (
            <button className="clear-filters-btn" onClick={clearFilters}>
              <X size={13} /> Clear
            </button>
          )}
        </div>

        {/* Quick Filter Pills */}
        <div className="quick-filter-pills" style={{ flexWrap: 'wrap' }}>
          {[
            { key: 'all', label: 'All' },
            { key: 'debit', label: 'Expenses' },
            { key: 'credit', label: 'Income' },
            { key: 'investment', label: 'Investments' },
            { key: 'historical', label: 'Record Only' },
            { key: 'transfer', label: 'Transfers & Settlements' },
            { key: 'card', label: 'Credit Cards' },
            { key: 'gift_card', label: 'Gift Cards' },
            { key: 'split', label: 'Splits & IOUs' }
          ].map((p) => (
            <button
              key={p.key}
              className={`pill-btn ${quickFilter === p.key ? 'active' : ''}`}
              onClick={() => setQuickFilter(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="expanded-filters-grid animation-slide-down">
            <div className="module-form-field">
              <label>Account / Card / App</label>
              <select
                className="module-select"
                value={filters.accountFilter}
                onChange={(e) => handleFilterChange('accountFilter', e.target.value)}
              >
                <option value="All">All Sources</option>
                {accounts.length > 0 && (
                  <optgroup label="Bank & Cash Accounts">
                    {accounts.map((a) => (
                      <option key={a.id} value={`acc:${a.id}`}>{a.name}</option>
                    ))}
                  </optgroup>
                )}
                {creditCards.length > 0 && (
                  <optgroup label="Credit Cards">
                    {creditCards.map((c) => (
                      <option key={c.id} value={`card:${c.id}`}>{c.issuer} {c.cardName}</option>
                    ))}
                  </optgroup>
                )}
                {giftCards.length > 0 && (
                  <optgroup label="Gift Cards">
                    {giftCards.map((g) => (
                      <option key={g.id} value={`gc:${g.id}`}>{g.name}</option>
                    ))}
                  </optgroup>
                )}
                {paymentApps.length > 0 && (
                  <optgroup label="UPI / Payment Apps">
                    {paymentApps.map((p) => (
                      <option key={p.id} value={`app:${p.id}`}>{p.appName}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <Input
              label="Category"
              type="select"
              value={filters.category}
              onChange={(e) => handleFilterChange('category', e.target.value)}
              options={CATEGORIES.map((c) => ({ label: c, value: c }))}
            />
            <Input
              label="Payment Mode"
              type="select"
              value={filters.paymentMode}
              onChange={(e) => handleFilterChange('paymentMode', e.target.value)}
              options={PAYMENT_MODES.map((m) => ({ label: m, value: m }))}
            />
            <Input
              label="From Date"
              type="date"
              value={filters.startDate}
              onChange={(e) => handleFilterChange('startDate', e.target.value)}
            />
            <Input
              label="To Date"
              type="date"
              value={filters.endDate}
              onChange={(e) => handleFilterChange('endDate', e.target.value)}
            />
          </div>
        )}
      </div>

      {/* Filtered Summary Strip */}
      <div className="list-summary-strip">
        <span className="summary-count">{summaryStats.count} record{summaryStats.count !== 1 ? 's' : ''}</span>
        <div className="summary-metrics">
          <span className="metric-in">Inflow: +{formatCurrency(summaryStats.inflow, currSymbol)}</span>
          <span className="metric-out">Outflow: -{formatCurrency(summaryStats.outflow, currSymbol)}</span>
          {summaryStats.invested > 0 && (
            <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Invested: {formatCurrency(summaryStats.invested, currSymbol)}</span>
          )}
          <span className={`metric-net ${summaryStats.net >= 0 ? 'pos' : 'neg'}`}>
            Net: {summaryStats.net >= 0 ? '+' : ''}{formatCurrency(summaryStats.net, currSymbol)}
          </span>
        </div>
      </div>

      {/* Table / Rows */}
      <Card noPadding className="ledger-table-card">
        {filteredTransactions.length === 0 ? (
          <div className="empty-state-box">
            <p className="empty-title">No matching transactions found</p>
            <p className="empty-sub">Try clearing filters or record a new transaction.</p>
          </div>
        ) : (
          <div className="ledger-list-rows">
            {filteredTransactions.map((tx) => {
              const info = classifyTransaction(tx);
              const isCredit = info.isIncome || info.txKind === 'investment_sell' || info.txKind === 'investment_withdrawal';
              const isNeutral = info.isTransfer || info.isCreditPayment || info.isGiftCardPurchase;
              const isInvBuy = info.txKind === 'investment_buy' || info.txKind === 'investment_fee';

              return (
                <div key={tx.id} className="ledger-row">
                  <div className="ledger-row-main" onClick={() => setInspectTx(tx)}>
                    <CategoryIcon category={tx.category} size={18} />
                    <div className="ledger-meta-col">
                      <div className="ledger-title-line">
                        <span className="ledger-desc">{tx.description || tx.category}</span>
                        {info.isRecordOnly && <span className="status-pill warning">Record Only</span>}
                        {info.isTransfer && <span className="status-pill primary">Transfer</span>}
                        {info.isCreditPayment && <span className="status-pill info">Bill Settlement</span>}
                        {isInvBuy && <span className="status-pill primary">Investment</span>}
                        {(info.txKind === 'investment_sell' || info.txKind === 'investment_withdrawal') && <span className="status-pill success">Redemption</span>}
                        {info.txKind === 'investment_dividend' && <span className="status-pill success">Dividend</span>}
                        {info.txKind === 'investment_interest' && <span className="status-pill success">Interest</span>}
                        {info.isMixed && <span className="status-pill info">Mixed</span>}
                        {tx.split?.enabled && <span className="status-pill warning">Split</span>}
                      </div>
                      <div className="ledger-sub-line">
                        <span>{formatDate(tx.date)}</span>
                        <span>·</span>
                        <span>
                          {tx.category}
                          {(tx.investmentSubCategory || (tx.category === 'Investment' && tx.subCategory))
                            ? ` (${getInvestmentCategoryLabel(tx.investmentSubCategory || tx.subCategory)})`
                            : ''}
                        </span>
                        {tx.merchant && (
                          <>
                            <span>·</span>
                            <span>{tx.merchant}</span>
                          </>
                        )}
                        {renderSourceBadge(tx)}
                      </div>
                    </div>
                  </div>

                  <div className="ledger-right-col">
                    <span className={`ledger-amount ${isNeutral || isInvBuy ? 'text-primary' : isCredit ? 'text-success' : 'text-danger'}`}>
                      {isNeutral ? '' : isCredit ? '+' : '-'}{formatCurrency(tx.amount, currSymbol, { mode: 'auto' })}
                    </span>
                    <div className="ledger-row-actions">
                      <button className="mini-icon-btn" onClick={() => setInspectTx(tx)} title="View receipt">
                        <Eye size={14} />
                      </button>
                      <button className="mini-icon-btn" onClick={() => onEdit(tx)} title="Edit">
                        <Edit2 size={14} />
                      </button>
                      <button className="mini-icon-btn danger" onClick={() => onDelete(tx.id)} title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Receipt Inspection Modal */}
      <Modal
        isOpen={Boolean(inspectTx)}
        onClose={() => setInspectTx(null)}
        title="Transaction Receipt"
        maxWidth="480px"
      >
        {inspectTx && (() => {
          const info = classifyTransaction(inspectTx);
          const sourceLabel = getTransactionSourceLabel(inspectTx, sourceCtx);
          return (
            <div className="receipt-view">
              <div className="receipt-hero">
                <CategoryIcon category={inspectTx.category} size={22} />
                <div className="receipt-amount">
                  {info.isTransfer || info.isCreditPayment ? '' : info.isIncome ? '+' : '-'}
                  {formatCurrency(inspectTx.amount, currSymbol, { mode: 'always' })}
                </div>
                <div className="receipt-desc">{inspectTx.description}</div>
              </div>

              <div className="receipt-details-grid">
                <div><span className="r-label">Ref #</span><span className="r-val">{inspectTx.transactionNumber || inspectTx.id.slice(0, 8)}</span></div>
                <div><span className="r-label">Date</span><span className="r-val">{formatDate(inspectTx.date)} {inspectTx.includeTime ? formatTime(inspectTx.date) : ''}</span></div>
                <div><span className="r-label">Kind</span><span className="r-val" style={{ textTransform: 'capitalize' }}>{info.txKind.replace(/_/g, ' ')}</span></div>
                <div><span className="r-label">Balance Impact</span><span className="r-val">{info.isRecordOnly ? 'Record Only (Historical)' : 'Affects Account Balance'}</span></div>
                <div><span className="r-label">Category</span><span className="r-val">{inspectTx.category}{inspectTx.investmentSubCategory ? ` · ${getInvestmentCategoryLabel(inspectTx.investmentSubCategory)}` : ''}</span></div>
                <div><span className="r-label">Source / Account</span><span className="r-val">{sourceLabel}</span></div>
                <div><span className="r-label">Payment Mode</span><span className="r-val">{inspectTx.paymentMode || '—'}</span></div>
                <div><span className="r-label">Channel</span><span className="r-val">{inspectTx.transactionNature || '—'}</span></div>
                <div><span className="r-label">For Whom</span><span className="r-val">{inspectTx.forWhom || 'Self'}</span></div>
                {inspectTx.merchant && (
                  <div><span className="r-label">Merchant</span><span className="r-val">{inspectTx.merchant}</span></div>
                )}
                {inspectTx.dueDate && (
                  <div><span className="r-label">Due Date</span><span className="r-val">{formatDate(inspectTx.dueDate)}</span></div>
                )}
              </div>

              {info.isMixed && (() => {
                const alloc = getMixedAllocation(inspectTx);
                if (!alloc) return null;
                const cashAcc = accounts.find((a) => a.id === alloc.cashAccountId);
                const digAcc = accounts.find((a) => a.id === alloc.digitalAccountId);
                return (
                  <div className="receipt-split-box">
                    <h4>Mixed Payment Breakdown</h4>
                    <div className="entity-meta-row" style={{ marginTop: '4px' }}>
                      <span>Cash ({cashAcc?.name || 'Cash Wallet'})</span>
                      <strong>{formatCurrency(alloc.cashAmount, currSymbol, { mode: 'always' })}</strong>
                    </div>
                    <div className="entity-meta-row" style={{ marginTop: '4px' }}>
                      <span>{alloc.digitalPaymentMode || 'UPI'} ({digAcc?.name || 'Bank'}{alloc.digitalAppUsed ? ` · ${alloc.digitalAppUsed}` : ''})</span>
                      <strong>{formatCurrency(alloc.digitalAmount, currSymbol, { mode: 'always' })}</strong>
                    </div>
                  </div>
                );
              })()}

              {inspectTx.split?.enabled && inspectTx.split.owes?.length > 0 && (
                <div className="receipt-split-box">
                  <h4>Split Breakdown</h4>
                  {inspectTx.split.owes.map((o, idx) => (
                    <div key={idx} className="entity-meta-row" style={{ marginTop: '4px' }}>
                      <span>{o.name}</span>
                      <span>
                        <strong>{formatCurrency(o.amount, currSymbol, { mode: 'always' })}</strong>{' '}
                        <span className={`status-pill ${o.settled ? 'success' : 'warning'}`}>
                          {o.settled ? 'Settled' : 'Pending'}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="module-form-actions" style={{ marginTop: '12px' }}>
                <Button variant="secondary" onClick={() => { const tx = inspectTx; setInspectTx(null); onEdit(tx); }}>
                  Edit Transaction
                </Button>
                <Button onClick={() => setInspectTx(null)}>Close</Button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};

export default TransactionList;
