import React, { useMemo } from 'react';
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import Card from '../ui/Card';
import { groupByCategory, groupByMonth, groupByPaymentMode, groupByNature, getAnalyticsSummary, formatCurrency } from '../../utils/helpers';
import { getCategoryConfig } from '../../utils/categoryIcons';
import InsightsAlerts from './InsightsAlerts';
import './AnalyticsContainer.css';
import { BarChart as BarChartIcon, TrendingUp, TrendingDown, PiggyBank, Scale } from 'lucide-react';

const PALETTE = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#F97316'];

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const item = payload[0];
    return (
      <div 
        style={{ 
          backgroundColor: 'var(--bg-card)', 
          padding: '10px 14px', 
          border: '1px solid var(--border-color)', 
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-card-hover)',
          backdropFilter: 'blur(12px)'
        }}
      >
        <p style={{ margin: 0, fontSize: '0.775rem', color: 'var(--text-secondary)' }}>{item.name}</p>
        <p style={{ margin: '2px 0 0 0', fontWeight: 700, fontSize: '1rem', fontVariantNumeric: 'tabular-nums' }}>
          {formatCurrency(item.value)}
        </p>
      </div>
    );
  }
  return null;
};

const AnalyticsContainer = ({ transactions }) => {
  // Memoized data
  const categoryData = useMemo(() => groupByCategory(transactions), [transactions]);
  const monthlyData = useMemo(() => groupByMonth(transactions), [transactions]);
  const paymentData = useMemo(() => groupByPaymentMode(transactions), [transactions]);
  const natureData = useMemo(() => groupByNature(transactions), [transactions]);
  const summary = useMemo(() => getAnalyticsSummary(transactions), [transactions]);

  const netSavings = summary.income - summary.expense;
  const savingsRate = summary.income > 0 ? ((netSavings / summary.income) * 100).toFixed(1) : '0';

  if (!transactions || transactions.length === 0) {
    return (
      <Card className="empty-analytics" style={{ textAlign: 'center', padding: '40px 20px', border: '1px dashed var(--border-color)' }}>
        <div style={{ width: '56px', height: '56px', background: 'var(--bg-glass)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', color: 'var(--primary)' }}>
          <BarChartIcon size={28} />
        </div>
        <h3 style={{ margin: '0 0 6px 0', fontSize: '1.1rem' }}>No Transactions in Timeframe</h3>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Adjust your timeframe filter or record transactions to generate intelligence reports.
        </p>
      </Card>
    );
  }

  return (
    <div className="analytics-container">
      {/* KPI Overview Cards */}
      <div className="summary-cards-row">
        <Card className="summary-card">
          <div className="summary-icon-box success">
            <TrendingUp size={22} />
          </div>
          <div className="summary-info">
            <p className="summary-label">Total Inflow</p>
            <h3 className="summary-val text-success">+{formatCurrency(summary.income)}</h3>
          </div>
        </Card>

        <Card className="summary-card">
          <div className="summary-icon-box danger">
            <TrendingDown size={22} />
          </div>
          <div className="summary-info">
            <p className="summary-label">Total Outflow</p>
            <h3 className="summary-val text-danger">-{formatCurrency(summary.expense)}</h3>
          </div>
        </Card>

        <Card className="summary-card">
          <div className="summary-icon-box primary">
            <Scale size={22} />
          </div>
          <div className="summary-info">
            <p className="summary-label">Net Liquidity</p>
            <h3 className={`summary-val ${netSavings >= 0 ? 'text-success' : 'text-danger'}`}>
              {netSavings >= 0 ? '+' : ''}{formatCurrency(netSavings)}
            </h3>
          </div>
        </Card>

        <Card className="summary-card">
          <div className="summary-icon-box warning">
            <PiggyBank size={22} />
          </div>
          <div className="summary-info">
            <p className="summary-label">Savings Rate</p>
            <h3 className="summary-val">{savingsRate}%</h3>
          </div>
        </Card>
      </div>

      {/* Row 1: Smart Insights & Monthly Trends */}
      <div className="analytics-grid top-row">
        <div className="chart-wrapper">
          <InsightsAlerts transactions={transactions} />
        </div>
        
        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Monthly Cash Flow Pacing</h3>
              <p className="chart-sub">Inflow (Credits) vs Outflow (Debits)</p>
            </div>
          </div>
          <div className="chart-inner large" style={{ padding: '16px', height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis 
                  dataKey="name" 
                  stroke="var(--text-secondary)" 
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis 
                  stroke="var(--text-secondary)" 
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${val >= 1000 ? `${(val/1000).toFixed(0)}k` : val}`} 
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="top" 
                  height={32}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '0.775rem' }}
                />
                <Bar dataKey="Credit" fill="var(--success)" radius={[5, 5, 0, 0]} name="Inflow" />
                <Bar dataKey="Debit" fill="var(--danger)" radius={[5, 5, 0, 0]} name="Outflow" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Row 2: Category Breakdown + Payment Channels */}
      <div className="analytics-grid top-row">
        {/* Category Allocation Donut Chart */}
        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Expense Category Breakdown</h3>
              <p className="chart-sub">Share of wallet per category</p>
            </div>
          </div>
          <div className="chart-inner" style={{ padding: '16px', height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {categoryData.map((entry) => {
                    const cfg = getCategoryConfig(entry.name);
                    return <Cell key={entry.name} fill={cfg.color} stroke="var(--bg-card)" strokeWidth={2} />;
                  })}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="bottom" 
                  height={36}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '0.75rem' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Payment Channels & Digital Nature */}
        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Payment Instruments (Outflows)</h3>
              <p className="chart-sub">UPI, Cash, Cards, and Net Banking</p>
            </div>
          </div>
          <div className="chart-inner" style={{ padding: '16px', height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {paymentData.map((entry, index) => (
                    <Cell key={entry.name} fill={PALETTE[index % PALETTE.length]} stroke="var(--bg-card)" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="bottom" 
                  height={36}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '0.75rem' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Row 3: Online vs Offline Channels */}
      {natureData.length > 0 && (
        <Card className="chart-wrapper full-width" noPadding style={{ marginTop: 'var(--spacing-md)' }}>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Channel Nature Allocation</h3>
              <p className="chart-sub">Digital (UPI, Net Banking, Online Cards) vs Physical (Cash, POS)</p>
            </div>
          </div>
          <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {natureData.map(item => {
              const totalNature = natureData.reduce((s, n) => s + n.value, 0);
              const pct = totalNature > 0 ? ((item.value / totalNature) * 100).toFixed(1) : 0;
              const isOnline = item.name === 'Online';

              return (
                <div key={item.name} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.825rem' }}>
                    <span style={{ fontWeight: 600 }}>{item.name} Transactions</span>
                    <span style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>
                      {formatCurrency(item.value)} ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: '8px', background: 'var(--bg-hover)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div 
                      style={{ 
                        width: `${pct}%`, 
                        height: '100%', 
                        background: isOnline ? '#3b82f6' : '#f59e0b',
                        borderRadius: '999px' 
                      }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
};

export default AnalyticsContainer;
