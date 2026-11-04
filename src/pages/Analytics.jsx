import React, { useState, useMemo } from 'react';
import { useFinance } from '../context/FinanceContext';
import AnalyticsContainer from '../components/Analytics/AnalyticsContainer';
import { Calendar } from 'lucide-react';

const Analytics = () => {
  const { transactions, loading } = useFinance();
  const [timeframe, setTimeframe] = useState('all'); // 'month' | 'quarter' | 'all'

  const filteredTransactions = useMemo(() => {
    if (timeframe === 'all') return transactions;

    const now = new Date();
    if (timeframe === 'month') {
      const curMonth = now.getMonth();
      const curYear = now.getFullYear();
      return transactions.filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === curMonth && d.getFullYear() === curYear;
      });
    }

    if (timeframe === 'quarter') {
      // Last 90 days
      const ninetyDaysAgo = new Date(now.getTime() - (90 * 86400000));
      return transactions.filter(t => new Date(t.date) >= ninetyDaysAgo);
    }

    return transactions;
  }, [transactions, timeframe]);

  return (
    <div className="analytics-page animation-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
      {/* Header Toolbar */}
      <div 
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: 'var(--spacing-md)',
          padding: '12px 18px',
          background: 'var(--bg-card)',
          backdropFilter: 'blur(var(--glass-blur))',
          WebkitBackdropFilter: 'blur(var(--glass-blur))',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-card)'
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>Financial Intelligence</h2>
          <p style={{ margin: '2px 0 0 0', fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
            Cash flow breakdowns, spending ratios, and category allocation
          </p>
        </div>

        {/* Timeframe Filter Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-hover)', padding: '3px', borderRadius: 'var(--radius-full)', border: '1px solid var(--border-subtle)' }}>
          <button
            onClick={() => setTimeframe('month')}
            style={{
              border: 'none',
              background: timeframe === 'month' ? 'var(--primary)' : 'transparent',
              color: timeframe === 'month' ? '#fff' : 'var(--text-secondary)',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            This Month
          </button>
          <button
            onClick={() => setTimeframe('quarter')}
            style={{
              border: 'none',
              background: timeframe === 'quarter' ? 'var(--primary)' : 'transparent',
              color: timeframe === 'quarter' ? '#fff' : 'var(--text-secondary)',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            Last 90 Days
          </button>
          <button
            onClick={() => setTimeframe('all')}
            style={{
              border: 'none',
              background: timeframe === 'all' ? 'var(--primary)' : 'transparent',
              color: timeframe === 'all' ? '#fff' : 'var(--text-secondary)',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            All Time
          </button>
        </div>
      </div>
      
      {loading ? (
        <div className="analytics-grid top-row" style={{ marginTop: 'var(--spacing-lg)' }}>
           <div className="skeleton-block" style={{ height: '350px' }}></div>
           <div className="skeleton-block" style={{ height: '350px' }}></div>
        </div>
      ) : (
        <AnalyticsContainer transactions={filteredTransactions} />
      )}
    </div>
  );
};

export default Analytics;
