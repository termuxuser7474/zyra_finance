import React, { useState, useMemo } from 'react';
import { useFinance } from '../context/FinanceContext';
import AnalyticsContainer from '../components/Analytics/AnalyticsContainer';
import ErrorBoundary from '../components/ui/ErrorBoundary';
import { classifyTransaction, getTransactionDate, DEFAULT_CASH_ACCOUNT_ID } from '../utils/financeEngine';

const CATEGORIES = ['All', 'Food', 'Travel', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Salary', 'Freelance', 'Business', 'Investment', 'Gift', 'Other'];

const Analytics = () => {
  const { transactions, accounts, accountSummary, creditCards, giftCards, loading } = useFinance();
  const [timeframe, setTimeframe] = useState('all'); // 'month' | 'quarter' | 'all'
  const [accountFilter, setAccountFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [paymentModeFilter, setPaymentModeFilter] = useState('All');
  const [recordModeFilter, setRecordModeFilter] = useState('all'); // 'all' | 'live' | 'historical'

  const hasActiveFilters =
    timeframe !== 'all' ||
    accountFilter !== 'All' ||
    categoryFilter !== 'All' ||
    paymentModeFilter !== 'All' ||
    recordModeFilter !== 'all';

  const resetFilters = () => {
    setTimeframe('all');
    setAccountFilter('All');
    setCategoryFilter('All');
    setPaymentModeFilter('All');
    setRecordModeFilter('all');
  };

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 86400000);

    return transactions.filter((t) => {
      if (timeframe === 'month' || timeframe === 'quarter') {
        const d = getTransactionDate(t);
        if (!d) return false;
        if (timeframe === 'month') {
          if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return false;
        } else if (d < ninetyDaysAgo) {
          return false;
        }
      }

      if (recordModeFilter !== 'all') {
        const info = classifyTransaction(t);
        if (recordModeFilter === 'historical' && !info.isRecordOnly) return false;
        if (recordModeFilter === 'live' && info.isRecordOnly) return false;
      }

      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (paymentModeFilter !== 'All') {
        const info = classifyTransaction(t);
        if (paymentModeFilter === 'Gift Card' && info.paymentInstrument !== 'gift_card') return false;
        else if (paymentModeFilter === 'BNPL' && info.paymentInstrument !== 'bnpl') return false;
        else if (paymentModeFilter === 'Cash' && info.paymentInstrument !== 'cash' && t.paymentMode !== 'Cash') return false;
        else if (paymentModeFilter !== 'Gift Card' && paymentModeFilter !== 'BNPL' && paymentModeFilter !== 'Cash' && t.paymentMode !== paymentModeFilter) return false;
      }

      if (accountFilter !== 'All') {
        if (accountFilter === 'unassigned') {
          const accountIds = new Set(accounts.map((a) => a.id));
          const isLinkedAccount = t.accountId && accountIds.has(t.accountId);
          const isCashFallback = !t.accountId && t.paymentMode === 'Cash' && accountIds.has(DEFAULT_CASH_ACCOUNT_ID);
          if (isLinkedAccount || isCashFallback || t.creditCardId || t.giftCardId) return false;
        } else {
          const [kind, id] = accountFilter.split(':');
          if (kind === 'acc' && t.accountId !== id && t.fromAccountId !== id && t.toAccountId !== id) return false;
          if (kind === 'card' && t.creditCardId !== id) return false;
          if (kind === 'gc' && t.giftCardId !== id) return false;
        }
      }

      return true;
    });
  }, [transactions, accounts, timeframe, accountFilter, categoryFilter, paymentModeFilter, recordModeFilter]);

  return (
    <div className="module-page animation-fade-in">
      <div className="module-toolbar" data-tour="analytics-overview">
        <div className="module-toolbar-left">
          <h2>Financial Intelligence</h2>
          <p>Double-count-safe analytics across accounts, cash, cards, UPI apps &amp; investments</p>
        </div>

        <div className="module-tabs">
          <button type="button" className={`module-tab ${timeframe === 'month' ? 'active' : ''}`} onClick={() => setTimeframe('month')}>This Month</button>
          <button type="button" className={`module-tab ${timeframe === 'quarter' ? 'active' : ''}`} onClick={() => setTimeframe('quarter')}>Last 90 Days</button>
          <button type="button" className={`module-tab ${timeframe === 'all' ? 'active' : ''}`} onClick={() => setTimeframe('all')}>All Time</button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="module-filter-row">
        <select className="module-select" aria-label="Filter by account or card" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
          <option value="All">All Accounts &amp; Cards</option>
          {accounts.map((a) => <option key={a.id} value={`acc:${a.id}`}>{a.name}</option>)}
          {creditCards.map((c) => <option key={c.id} value={`card:${c.id}`}>{c.cardName} (Card)</option>)}
          {giftCards.map((g) => <option key={g.id} value={`gc:${g.id}`}>{g.name} (Gift Card)</option>)}
          {accountSummary.unassignedCount > 0 && (
            <option value="unassigned">Unassigned / Legacy Ledger</option>
          )}
        </select>

        <select className="module-select" aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>)}
        </select>

        <select className="module-select" aria-label="Filter by payment method" value={paymentModeFilter} onChange={(e) => setPaymentModeFilter(e.target.value)}>
          {['All', 'UPI', 'Credit Card', 'Cash', 'Net Banking', 'Debit Card', 'Gift Card', 'BNPL', 'Mixed'].map((m) => (
            <option key={m} value={m}>{m === 'All' ? 'All Payment Methods' : m}</option>
          ))}
        </select>

        <select className="module-select" aria-label="Filter by record mode" value={recordModeFilter} onChange={(e) => setRecordModeFilter(e.target.value)}>
          <option value="all">All Records (Live + Historical)</option>
          <option value="live">Affect Balance Only</option>
          <option value="historical">Historical / Record Only</option>
        </select>

        {hasActiveFilters && (
          <button type="button" className="module-tab" onClick={resetFilters}>
            Reset Filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="analytics-grid top-row">
          <div className="skeleton-block" style={{ height: '320px' }}></div>
          <div className="skeleton-block" style={{ height: '320px' }}></div>
        </div>
      ) : (
        <ErrorBoundary>
          <AnalyticsContainer
            transactions={filteredTransactions}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={resetFilters}
          />
        </ErrorBoundary>
      )}
    </div>
  );
};

export default Analytics;
