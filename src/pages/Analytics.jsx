import React, { useState, useMemo } from 'react';
import { useFinance } from '../context/FinanceContext';
import AnalyticsContainer from '../components/Analytics/AnalyticsContainer';
import { classifyTransaction } from '../utils/financeEngine';

const CATEGORIES = ['All', 'Food', 'Travel', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Salary', 'Freelance', 'Business', 'Investment', 'Gift', 'Other'];

const Analytics = () => {
  const { transactions, accounts, creditCards, giftCards, loading } = useFinance();
  const [timeframe, setTimeframe] = useState('all'); // 'month' | 'quarter' | 'all'
  const [accountFilter, setAccountFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [paymentModeFilter, setPaymentModeFilter] = useState('All');

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    return transactions.filter((t) => {
      const d = new Date(t.date);
      if (timeframe === 'month') {
        if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return false;
      } else if (timeframe === 'quarter') {
        const ninetyDaysAgo = new Date(now.getTime() - 90 * 86400000);
        if (d < ninetyDaysAgo) return false;
      }

      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (paymentModeFilter !== 'All') {
        const info = classifyTransaction(t);
        if (paymentModeFilter === 'Gift Card' && info.paymentInstrument !== 'gift_card') return false;
        else if (paymentModeFilter === 'BNPL' && info.paymentInstrument !== 'bnpl') return false;
        else if (paymentModeFilter !== 'Gift Card' && paymentModeFilter !== 'BNPL' && t.paymentMode !== paymentModeFilter) return false;
      }

      if (accountFilter !== 'All') {
        const [kind, id] = accountFilter.split(':');
        if (kind === 'acc' && t.accountId !== id && t.fromAccountId !== id && t.toAccountId !== id) return false;
        if (kind === 'card' && t.creditCardId !== id) return false;
        if (kind === 'gc' && t.giftCardId !== id) return false;
      }

      return true;
    });
  }, [transactions, timeframe, accountFilter, categoryFilter, paymentModeFilter]);

  return (
    <div className="module-page animation-fade-in">
      <div className="module-toolbar" data-tour="analytics-overview">
        <div className="module-toolbar-left">
          <h2>Financial Intelligence</h2>
          <p>Double-count-safe analytics across accounts, cash, cards, UPI apps &amp; investments</p>
        </div>

        <div className="module-tabs">
          <button className={`module-tab ${timeframe === 'month' ? 'active' : ''}`} onClick={() => setTimeframe('month')}>This Month</button>
          <button className={`module-tab ${timeframe === 'quarter' ? 'active' : ''}`} onClick={() => setTimeframe('quarter')}>Last 90 Days</button>
          <button className={`module-tab ${timeframe === 'all' ? 'active' : ''}`} onClick={() => setTimeframe('all')}>All Time</button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="module-filter-row">
        <select className="module-select" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
          <option value="All">All Accounts &amp; Cards</option>
          {accounts.map((a) => <option key={a.id} value={`acc:${a.id}`}>{a.name}</option>)}
          {creditCards.map((c) => <option key={c.id} value={`card:${c.id}`}>{c.cardName} (Card)</option>)}
          {giftCards.map((g) => <option key={g.id} value={`gc:${g.id}`}>{g.name} (Gift Card)</option>)}
        </select>

        <select className="module-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>)}
        </select>

        <select className="module-select" value={paymentModeFilter} onChange={(e) => setPaymentModeFilter(e.target.value)}>
          {['All', 'UPI', 'Credit Card', 'Cash', 'Net Banking', 'Debit Card', 'Gift Card', 'BNPL'].map((m) => (
            <option key={m} value={m}>{m === 'All' ? 'All Payment Methods' : m}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="analytics-grid top-row">
          <div className="skeleton-block" style={{ height: '320px' }}></div>
          <div className="skeleton-block" style={{ height: '320px' }}></div>
        </div>
      ) : (
        <AnalyticsContainer transactions={filteredTransactions} />
      )}
    </div>
  );
};

export default Analytics;
