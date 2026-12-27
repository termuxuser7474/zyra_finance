import React from 'react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line
} from 'recharts';
import { Info } from 'lucide-react';
import { formatMoney } from '../../utils/money';
import { formatDate } from '../../utils/helpers';

const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#0EA5E9', '#EC4899', '#8B5CF6', '#14B8A6', '#F97316'];

const InvestmentAnalyticsTab = ({ portfolioSummary, curr }) => {
  const {
    allocation,
    platformAllocation,
    monthlyTrend,
    performanceHistory,
    totalInvested,
    totalCurrentValue,
    totalRealizedPnL,
    totalUnrealizedPnL,
    dividendHistory,
    interestHistory,
    contributionHistory
  } = portfolioSummary;

  const investedVsCurrent = [
    { name: 'Portfolio', Invested: totalInvested, Current: totalCurrentValue }
  ];

  const realizedVsUnrealized = [
    { name: 'Returns', Realized: totalRealizedPnL, Unrealized: totalUnrealizedPnL }
  ];

  const incomeHistory = [
    ...dividendHistory.map((d) => ({ ...d, kind: 'Dividend' })),
    ...interestHistory.map((i) => ({ ...i, kind: 'Interest' }))
  ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="module-notice">
        <Info size={15} color="var(--info)" />
        <span>
          <strong>Data Integrity:</strong> Performance charts reflect only actual manual valuation records and recorded transactions. Historical market prices are never fabricated.
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: '1rem' }}>
        {/* Asset Allocation */}
        <div className="entity-card">
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Asset Allocation</h3>
          {allocation.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>No active holdings yet.</p>
          ) : (
            <div style={{ height: '250px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={allocation} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={52} outerRadius={80} paddingAngle={3} isAnimationActive={false}>
                    {allocation.map((entry, idx) => (
                      <Cell key={entry.category} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatMoney(val, curr, { mode: 'always' })} />
                  <Legend wrapperStyle={{ fontSize: '0.73rem' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Platform-wise Allocation */}
        <div className="entity-card">
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Platform Allocation</h3>
          {platformAllocation.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>No active holdings yet.</p>
          ) : (
            <div style={{ height: '250px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={platformAllocation} dataKey="value" nameKey="platform" cx="50%" cy="50%" innerRadius={52} outerRadius={80} paddingAngle={3} isAnimationActive={false}>
                    {platformAllocation.map((entry, idx) => (
                      <Cell key={entry.platform} fill={COLORS[(idx + 2) % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatMoney(val, curr, { mode: 'always' })} />
                  <Legend wrapperStyle={{ fontSize: '0.73rem' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Invested vs Current */}
        <div className="entity-card">
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Invested Capital vs Current Value</h3>
          <div style={{ height: '220px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={investedVsCurrent}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis dataKey="name" fontSize={11} stroke="var(--text-secondary)" />
                <YAxis fontSize={11} stroke="var(--text-secondary)" />
                <Tooltip formatter={(val) => formatMoney(val, curr, { mode: 'always' })} />
                <Legend wrapperStyle={{ fontSize: '0.74rem' }} />
                <Bar dataKey="Invested" fill="#6366F1" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Current" fill="#10B981" radius={[5, 5, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Realized vs Unrealized Returns */}
        <div className="entity-card">
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Realized vs Unrealized Returns</h3>
          <div style={{ height: '220px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={realizedVsUnrealized}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis dataKey="name" fontSize={11} stroke="var(--text-secondary)" />
                <YAxis fontSize={11} stroke="var(--text-secondary)" />
                <Tooltip formatter={(val) => formatMoney(val, curr, { mode: 'always', signed: true })} />
                <Legend wrapperStyle={{ fontSize: '0.74rem' }} />
                <Bar dataKey="Realized" fill="#0EA5E9" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Unrealized" fill="#F59E0B" radius={[5, 5, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Investment Trend */}
        <div className="entity-card">
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Monthly Investment Trend</h3>
          {monthlyTrend.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>No dated contributions recorded yet.</p>
          ) : (
            <div style={{ height: '220px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" fontSize={11} stroke="var(--text-secondary)" />
                  <YAxis fontSize={11} stroke="var(--text-secondary)" />
                  <Tooltip formatter={(val) => formatMoney(val, curr, { mode: 'always' })} />
                  <Bar dataKey="invested" name="Contributions" fill="#4F46E5" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Portfolio Performance (Genuine Valuation History Only) */}
        <div className="entity-card">
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Recorded Valuation Performance</h3>
          {performanceHistory.length < 2 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', margin: '12px 0' }}>
              Update market prices/NAVs over time ({performanceHistory.length} valuation snapshot recorded). At least 2 manual valuation updates are required to plot performance without fabricating historical prices.
            </p>
          ) : (
            <div style={{ height: '220px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={performanceHistory}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="date" fontSize={11} stroke="var(--text-secondary)" />
                  <YAxis fontSize={11} stroke="var(--text-secondary)" />
                  <Tooltip formatter={(val) => formatMoney(val, curr, { mode: 'always' })} />
                  <Legend wrapperStyle={{ fontSize: '0.74rem' }} />
                  <Line type="monotone" dataKey="value" name="Valuation" stroke="#10B981" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
                  <Line type="monotone" dataKey="invested" name="Invested" stroke="#6366F1" strokeWidth={2} strokeDasharray="4 4" isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Dividend / Interest History + Contribution History */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: '1rem' }}>
        <div className="module-table-card">
          <div className="module-table-header"><h3>Dividend &amp; Interest History</h3></div>
          <div className="module-table-scroll">
            <table className="module-table">
              <thead><tr><th>Date</th><th>Investment</th><th>Type</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
              <tbody>
                {incomeHistory.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '20px' }}>No dividend or interest records yet.</td></tr>
                ) : incomeHistory.map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td>{formatDate(item.date)}</td>
                    <td>{item.investmentName}</td>
                    <td><span className="status-pill success">{item.kind}</span></td>
                    <td className="num-cell text-success">+{formatMoney(item.total, curr, { mode: 'always' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="module-table-card">
          <div className="module-table-header"><h3>Contribution History</h3></div>
          <div className="module-table-scroll">
            <table className="module-table">
              <thead><tr><th>Date</th><th>Investment</th><th>Platform</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
              <tbody>
                {contributionHistory.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '20px' }}>No contribution logs yet.</td></tr>
                ) : contributionHistory.slice(0, 20).map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td>{formatDate(item.date)}</td>
                    <td>{item.investmentName}</td>
                    <td>{item.platform}</td>
                    <td className="num-cell">{formatMoney(item.total, curr, { mode: 'always' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvestmentAnalyticsTab;

