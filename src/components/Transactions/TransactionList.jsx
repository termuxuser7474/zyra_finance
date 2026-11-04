import React, { useState, useMemo } from 'react';
import { Search, Filter, Trash2, Edit2, ChevronDown, ChevronUp, X, Eye } from 'lucide-react';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { formatCurrency, formatDate, formatTime, sortByRecent } from '../../utils/helpers';
import { CategoryIcon } from '../../utils/categoryIcons';
import './TransactionList.css';

const CATEGORIES = ['All', 'Food', 'Travel', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Salary', 'Investment', 'Other'];
const PAYMENT_MODES = ['All', 'Cash', 'UPI', 'Credit Card', 'Debit Card', 'Net Banking'];

const TransactionList = ({ transactions, onDelete, onEdit }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [quickFilter, setQuickFilter] = useState('all'); // all | debit | credit | split | lent

  const [filters, setFilters] = useState({
    category: 'All',
    paymentMode: 'All',
    startDate: '',
    endDate: ''
  });

  // Inspection Modal for viewing full receipt
  const [inspectTx, setInspectTx] = useState(null);

  const filteredTransactions = useMemo(() => {
    const list = transactions.filter(tx => {
      // Search
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = 
        (tx.description || '').toLowerCase().includes(searchLower) ||
        (tx.category || '').toLowerCase().includes(searchLower) ||
        (tx.transactionNumber || '').toLowerCase().includes(searchLower);
      
      if (!matchesSearch) return false;

      // Quick Filter Pills
      if (quickFilter === 'debit' && tx.type !== 'Debit') return false;
      if (quickFilter === 'credit' && tx.type !== 'Credit') return false;
      if (quickFilter === 'split' && (!tx.split?.enabled || tx.split?.isFullDebt)) return false;
      if (quickFilter === 'lent' && (!tx.split?.enabled || !tx.split?.isFullDebt)) return false;

      // Category Filter
      if (filters.category !== 'All' && tx.category !== filters.category) return false;
      
      // Payment Mode
      if (filters.paymentMode !== 'All' && tx.paymentMode !== filters.paymentMode) return false;

      // Date Range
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
  }, [transactions, searchTerm, quickFilter, filters]);

  // Aggregate stats for filtered items
  const summaryStats = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    filteredTransactions.forEach(tx => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'Credit') inflow += amt;
      else outflow += amt;
    });
    return {
      count: filteredTransactions.length,
      inflow,
      outflow,
      net: inflow - outflow
    };
  }, [filteredTransactions]);

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const clearFilters = () => {
    setFilters({
      category: 'All',
      paymentMode: 'All',
      startDate: '',
      endDate: ''
    });
    setSearchTerm('');
    setQuickFilter('all');
  };

  const hasActiveFilters = searchTerm || quickFilter !== 'all' || filters.category !== 'All' || filters.paymentMode !== 'All' || filters.startDate || filters.endDate;

  return (
    <div className="transaction-list-container">
      {/* Top Filter & Search Card */}
      <Card className="filter-card">
        <div className="search-bar-row">
          <div className="search-input-wrapper">
            <Search className="search-icon" size={17} />
            <input 
              type="text" 
              className="search-input" 
              placeholder="Search description, category, or TX ref..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="clear-search-btn" onClick={() => setSearchTerm('')}>
                <X size={15} />
              </button>
            )}
          </div>
          <Button 
            variant="secondary" 
            onClick={() => setShowFilters(!showFilters)}
            className="toggle-filters-btn"
          >
            <Filter size={16} />
            <span>More Filters</span>
            {showFilters ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </Button>
        </div>

        {/* Quick Filter Chips */}
        <div className="quick-filter-chips">
          <button 
            className={`chip-btn ${quickFilter === 'all' ? 'active' : ''}`}
            onClick={() => setQuickFilter('all')}
          >
            All ({transactions.length})
          </button>
          <button 
            className={`chip-btn ${quickFilter === 'debit' ? 'active' : ''}`}
            onClick={() => setQuickFilter('debit')}
          >
            Expenses Only
          </button>
          <button 
            className={`chip-btn ${quickFilter === 'credit' ? 'active' : ''}`}
            onClick={() => setQuickFilter('credit')}
          >
            Income Only
          </button>
          <button 
            className={`chip-btn ${quickFilter === 'split' ? 'active' : ''}`}
            onClick={() => setQuickFilter('split')}
          >
            Split Bills
          </button>
          <button 
            className={`chip-btn ${quickFilter === 'lent' ? 'active' : ''}`}
            onClick={() => setQuickFilter('lent')}
          >
            Lent Money
          </button>
          {hasActiveFilters && (
            <button className="chip-btn clear" onClick={clearFilters}>
              Reset All
            </button>
          )}
        </div>

        {showFilters && (
          <div className="advanced-filters animation-slide-down">
            <div className="filter-grid">
              <Input 
                label="Category" type="select" 
                value={filters.category} onChange={e => handleFilterChange('category', e.target.value)}
                options={CATEGORIES.map(c => ({label: c, value: c}))}
              />
              <Input 
                label="Payment Mode" type="select" 
                value={filters.paymentMode} onChange={e => handleFilterChange('paymentMode', e.target.value)}
                options={PAYMENT_MODES.map(c => ({label: c, value: c}))}
              />
              <div className="date-range">
                <Input 
                  label="Start Date" type="date" 
                  value={filters.startDate} onChange={e => handleFilterChange('startDate', e.target.value)}
                />
                <Input 
                  label="End Date" type="date" 
                  value={filters.endDate} onChange={e => handleFilterChange('endDate', e.target.value)}
                />
              </div>
            </div>
            <div className="filter-actions">
              <Button variant="secondary" onClick={clearFilters}>Reset Filters</Button>
            </div>
          </div>
        )}
      </Card>

      {/* Filtered Ledger Summary Bar */}
      <div className="ledger-summary-strip">
        <div className="summary-strip-item">
          <span className="strip-label">Showing</span>
          <span className="strip-val">{summaryStats.count} records</span>
        </div>
        <div className="summary-strip-item">
          <span className="strip-label">Inflow</span>
          <span className="strip-val text-success">+{formatCurrency(summaryStats.inflow)}</span>
        </div>
        <div className="summary-strip-item">
          <span className="strip-label">Outflow</span>
          <span className="strip-val text-danger">-{formatCurrency(summaryStats.outflow)}</span>
        </div>
        <div className="summary-strip-item">
          <span className="strip-label">Net</span>
          <span className={`strip-val ${summaryStats.net >= 0 ? 'text-success' : 'text-danger'}`}>
            {summaryStats.net >= 0 ? '+' : ''}{formatCurrency(summaryStats.net)}
          </span>
        </div>
      </div>

      {/* Transaction Records List */}
      <div className="list-content">
        {filteredTransactions.length > 0 ? (
          <div className="tx-cards">
            {filteredTransactions.map(tx => (
              <Card key={tx.id} className="tx-card" noPadding>
                <div className="tx-card-inner">
                  <div className="tx-main-info" onClick={() => setInspectTx(tx)} style={{ cursor: 'pointer' }}>
                    <CategoryIcon category={tx.category} size={20} />
                    <div className="tx-text-group">
                      <div className="tx-top-line">
                        <h4 className="tx-desc">{tx.description || tx.category}</h4>
                        {tx.transactionNumber && (
                          <span className="tx-code-pill">{tx.transactionNumber}</span>
                        )}
                      </div>
                      <div className="tx-meta">
                        <span className="tx-badge">{tx.category}</span>
                        <span className="tx-dot">•</span>
                        <span>{formatDate(tx.date)}</span>
                        {tx.paymentMode && (
                          <>
                            <span className="tx-dot">•</span>
                            <span>{tx.paymentMode}</span>
                          </>
                        )}
                        {tx.appUsed && tx.appUsed !== 'None' && (
                          <span className="tx-app-tag">({tx.appUsed})</span>
                        )}
                      </div>
                      
                      {tx.split?.enabled && (
                        <div className="tx-split-pill">
                          {tx.split.isFullDebt 
                            ? `Full Debt • Lent to ${tx.split.owes[0]?.name || 'Someone'}` 
                            : `Split Bill • ${tx.split.totalPeople} people`}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="tx-actions-section">
                    <div className={`tx-amt ${tx.type === 'Credit' ? 'positive' : 'negative'}`}>
                      {tx.type === 'Credit' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </div>
                    <div className="tx-action-btns">
                      <button 
                        className="icon-btn-small" 
                        onClick={() => setInspectTx(tx)} 
                        title="View Details"
                      >
                        <Eye size={15} />
                      </button>
                      <button 
                        className="icon-btn-small" 
                        onClick={() => onEdit(tx)} 
                        title="Edit"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button 
                        className="icon-btn-small danger" 
                        onClick={() => onDelete(tx.id)} 
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">No transactions found</p>
            <p>Start recording your expenses and income to populate the ledger.</p>
          </div>
        ) : (
          <div className="empty-state">
            <p className="empty-title">No matching records found</p>
            <p>Try clearing filters or searching with different keywords.</p>
            <Button variant="secondary" onClick={clearFilters}>Reset All Filters</Button>
          </div>
        )}
      </div>

      {/* Full Transaction Inspection Receipt Modal */}
      <Modal
        isOpen={Boolean(inspectTx)}
        onClose={() => setInspectTx(null)}
        title="Transaction Details"
      >
        {inspectTx && (
          <div className="receipt-view">
            <div className="receipt-header">
              <CategoryIcon category={inspectTx.category} size={28} />
              <div className="receipt-amount-block">
                <h2 className={`receipt-amount ${inspectTx.type === 'Credit' ? 'positive' : 'negative'}`}>
                  {inspectTx.type === 'Credit' ? '+' : '-'}{formatCurrency(inspectTx.amount)}
                </h2>
                <span className="receipt-type-tag">{inspectTx.type === 'Credit' ? 'Credit / Income' : 'Debit / Expense'}</span>
              </div>
            </div>

            <div className="receipt-grid">
              <div className="receipt-item">
                <span className="r-label">Description</span>
                <span className="r-value">{inspectTx.description || inspectTx.category}</span>
              </div>
              <div className="receipt-item">
                <span className="r-label">Reference ID</span>
                <span className="r-value code">{inspectTx.transactionNumber || inspectTx.id}</span>
              </div>
              <div className="receipt-item">
                <span className="r-label">Date & Time</span>
                <span className="r-value">{formatDate(inspectTx.date)} {formatTime(inspectTx.date)}</span>
              </div>
              <div className="receipt-item">
                <span className="r-label">Category</span>
                <span className="r-value">{inspectTx.category} {inspectTx.subCategory ? `(${inspectTx.subCategory})` : ''}</span>
              </div>
              <div className="receipt-item">
                <span className="r-label">Payment Mode</span>
                <span className="r-value">{inspectTx.paymentMode} {inspectTx.appUsed && inspectTx.appUsed !== 'None' ? `• ${inspectTx.appUsed}` : ''}</span>
              </div>
              <div className="receipt-item">
                <span className="r-label">Channel Nature</span>
                <span className="r-value">{inspectTx.transactionNature}</span>
              </div>
              <div className="receipt-item">
                <span className="r-label">Beneficiary / For Whom</span>
                <span className="r-value">{inspectTx.forWhom || 'Self'}</span>
              </div>

              {inspectTx.split?.enabled && (
                <div className="receipt-item full-span">
                  <span className="r-label">Split / Debt Breakdown</span>
                  <div className="receipt-splits-box">
                    <p className="splits-summary">
                      {inspectTx.split.isFullDebt ? 'Full Debt (Lending)' : `Split bill among ${inspectTx.split.totalPeople} people`}
                    </p>
                    {Array.isArray(inspectTx.split.owes) && inspectTx.split.owes.map((owe, i) => (
                      <div key={i} className="split-owe-row">
                        <span>{owe.name}</span>
                        <span>{formatCurrency(owe.amount)} {owe.settled ? '✅ Paid' : '⏳ Pending'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="receipt-actions">
              <Button variant="secondary" onClick={() => setInspectTx(null)}>
                Close
              </Button>
              <Button 
                variant="primary" 
                onClick={() => {
                  const txToEdit = inspectTx;
                  setInspectTx(null);
                  onEdit(txToEdit);
                }}
              >
                Edit Transaction
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default TransactionList;
