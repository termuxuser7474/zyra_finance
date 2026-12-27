import React, { useMemo } from 'react';
import {
  PieChart, Pie, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  AreaChart, Area
} from 'recharts';
import Card from '../ui/Card';
import Button from '../ui/Button';
import { useFinance } from '../../context/FinanceContext';
import {
  groupByCategory,
  groupByMonth,
  groupByPaymentMode,
  groupByNature,
  groupByAccount,
  groupByPaymentApp,
  groupInvestmentFlowsByMonth,
  getAnalyticsSummary,
  formatCurrency
} from '../../utils/helpers';
import { computeNetWorthTrend } from '../../utils/financeEngine';
import { getCategoryConfig } from '../../utils/categoryIcons';
import InsightsAlerts from './InsightsAlerts';
import './AnalyticsContainer.css';
import { BarChart as BarChartIcon, TrendingUp, TrendingDown, PiggyBank, Scale } from 'lucide-react';

const PALETTE = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#F97316'];

const formatAxisTick = (val, curr) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return `${curr}0`;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 100000) return `${sign}${curr}${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}${curr}${(abs / 1000).toFixed(0)}k`;
  return `${sign}${curr}${abs}`;
};

const CustomTooltip = ({ active, payload, currency = '₹' }) => {
  if (active && payload && payload.length) {
    const item = payload[0];
    return (
      <div
        style={{
          backgroundColor: 'var(--bg-modal)',
          padding: '10px 14px',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-card-hover)'
        }}
      >
        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{item.name || item.dataKey}</p>
        <p style={{ margin: '2px 0 0 0', fontWeight: 700, fontSize: '0.96rem', fontVariantNumeric: 'tabular-nums' }}>
          {formatCurrency(item.value, currency)}
        </p>
      </div>
    );
  }
  return null;
};

const ChartEmpty = ({ message }) => (
  <div className="chart-empty-state">{message}</div>
);

const AnalyticsContainer = ({ transactions, hasActiveFilters = false, onResetFilters }) => {
  const {
    transactions: allTransactions,
    accounts,
    accountSummary,
    creditCards,
    giftCards,
    paymentApps,
    bills,
    netWorthSummary,
    portfolioSummary,
    settings
  } = useFinance();
  const curr = settings?.currency || '₹';

  const categoryData = useMemo(() => {
    return groupByCategory(transactions).map((entry) => ({
      ...entry,
      fill: getCategoryConfig(entry.name).color,
      stroke: 'var(--bg-card)',
      strokeWidth: 2
    }));
  }, [transactions]);

  const monthlyData = useMemo(() => groupByMonth(transactions), [transactions]);

  const paymentData = useMemo(() => {
    return groupByPaymentMode(transactions).map((entry, index) => ({
      ...entry,
      fill: PALETTE[index % PALETTE.length],
      stroke: 'var(--bg-card)',
      strokeWidth: 2
    }));
  }, [transactions]);

  const natureData = useMemo(() => groupByNature(transactions), [transactions]);
  const accountSpendData = useMemo(
    () => groupByAccount(transactions, { accounts, creditCards, giftCards }),
    [transactions, accounts, creditCards, giftCards]
  );
  const appSpendData = useMemo(
    () => groupByPaymentApp(transactions, paymentApps),
    [transactions, paymentApps]
  );
  // Always compute 6-month net worth trend from the FULL ledger, never filtered subsets
  const netWorthTrend = useMemo(
    () => computeNetWorthTrend(netWorthSummary.netWorth, allTransactions, 6),
    [netWorthSummary.netWorth, allTransactions]
  );
  const balanceChartData = useMemo(() => {
    const items = accountSummary.accounts.map((a) => ({ name: a.name, Balance: a.currentBalance }));
    if (accountSummary.unassignedBalance !== 0) {
      items.push({ name: 'Unassigned', Balance: accountSummary.unassignedBalance });
    }
    return items;
  }, [accountSummary]);

  const billHistoryChart = useMemo(() => {
    const byMonth = {};
    bills.forEach((b) => {
      if (!b.billingMonth) return;
      byMonth[b.billingMonth] = (byMonth[b.billingMonth] || 0) + Number(b.amount || 0);
    });
    return Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, amount]) => ({ name: month, Bills: amount }));
  }, [bills]);

  const summary = useMemo(() => getAnalyticsSummary(transactions), [transactions]);
  const investmentFlowData = useMemo(() => groupInvestmentFlowsByMonth(transactions), [transactions]);
  const netSavings = summary.income - summary.expense;
  const savingsRate = summary.income > 0 ? ((netSavings / summary.income) * 100).toFixed(1) : '0';

  if (!transactions || transactions.length === 0) {
    return (
      <Card className="empty-analytics">
        <div className="empty-analytics-icon">
          <BarChartIcon size={28} />
        </div>
        <h3>{hasActiveFilters ? 'No Transactions Matching Filters' : 'No Analytics Data Yet'}</h3>
        <p>
          {hasActiveFilters
            ? 'Adjust your timeframe or account filter to generate reports.'
            : 'Add income or expense transactions to unlock charts and insights.'}
        </p>
        {hasActiveFilters && onResetFilters && (
          <Button variant="secondary" onClick={onResetFilters} style={{ marginTop: '14px' }}>
            Reset Filters
          </Button>
        )}
      </Card>
    );
  }

  return (
    <div className="analytics-container">
      {/* KPI Row */}
      <div className="summary-cards-row">
        <Card className="summary-card">
          <div className="summary-icon-box success"><TrendingUp size={22} /></div>
          <div className="summary-info">
            <p className="summary-label">True Inflow</p>
            <h3 className="summary-val text-success">+{formatCurrency(summary.income, curr)}</h3>
          </div>
        </Card>
        <Card className="summary-card">
          <div className="summary-icon-box danger"><TrendingDown size={22} /></div>
          <div className="summary-info">
            <p className="summary-label">True Outflow</p>
            <h3 className="summary-val text-danger">-{formatCurrency(summary.expense, curr)}</h3>
          </div>
        </Card>
        <Card className="summary-card">
          <div className="summary-icon-box primary"><Scale size={22} /></div>
          <div className="summary-info">
            <p className="summary-label">Net Cash Flow</p>
            <h3 className={`summary-val ${netSavings >= 0 ? 'text-success' : 'text-danger'}`}>
              {netSavings >= 0 ? '+' : ''}{formatCurrency(netSavings, curr)}
            </h3>
          </div>
        </Card>
        <Card className="summary-card">
          <div className="summary-icon-box warning"><PiggyBank size={22} /></div>
          <div className="summary-info">
            <p className="summary-label">Savings Rate</p>
            <h3 className="summary-val">{savingsRate}%</h3>
          </div>
        </Card>
        <Card className="summary-card">
          <div className="summary-icon-box primary"><TrendingUp size={22} /></div>
          <div className="summary-info">
            <p className="summary-label">Investment Outflows</p>
            <h3 className="summary-val text-primary">{formatCurrency(summary.invested, curr)}</h3>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
              Separate from expenses{summary.historicalExpense > 0 ? ` · Hist. Spend: ${formatCurrency(summary.historicalExpense, curr)}` : ''}
            </span>
          </div>
        </Card>
      </div>

      {/* Row 1: Net Worth Trend + Monthly Cash Flow */}
      <div className="analytics-grid top-row">
        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Net Worth Trend (6 Months)</h3>
              <p className="chart-sub">Reconstructed backward from recorded cash flows</p>
            </div>
          </div>
          <div className="chart-body">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
              <AreaChart data={netWorthTrend} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => formatAxisTick(v, curr)} />
                <Tooltip content={<CustomTooltip currency={curr} />} />
                <Area type="monotone" dataKey="netWorth" name="Net Worth" stroke="#4F46E5" strokeWidth={2.5} fill="url(#nwGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Income vs Expenses</h3>
              <p className="chart-sub">Excludes transfers, card settlements &amp; investments</p>
            </div>
          </div>
          <div className="chart-body">
            {monthlyData.length === 0 ? (
              <ChartEmpty message="No income or expense entries found for this filter." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => formatAxisTick(v, curr)} />
                  <Tooltip content={<CustomTooltip currency={curr} />} />
                  <Legend verticalAlign="top" height={30} iconType="circle" wrapperStyle={{ fontSize: '0.75rem' }} />
                  <Bar dataKey="Credit" fill="var(--success)" radius={[5, 5, 0, 0]} name="Income" />
                  <Bar dataKey="Debit" fill="var(--danger)" radius={[5, 5, 0, 0]} name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Row 2: Account-wise Spending + Bank Balances */}
      <div className="analytics-grid top-row">
        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Account &amp; Card Spending</h3>
              <p className="chart-sub">Where your expenses were paid from</p>
            </div>
          </div>
          <div className="chart-body">
            {accountSpendData.length === 0 ? (
              <ChartEmpty message="No expenses recorded for this filter." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                <BarChart data={accountSpendData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border-subtle)" />
                  <XAxis type="number" stroke="var(--text-secondary)" fontSize={11} tickFormatter={(v) => formatAxisTick(v, curr)} />
                  <YAxis type="category" dataKey="name" stroke="var(--text-secondary)" fontSize={11} width={110} />
                  <Tooltip content={<CustomTooltip currency={curr} />} />
                  <Bar dataKey="value" fill="#4F46E5" radius={[0, 5, 5, 0]} name="Spent" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Bank &amp; Cash Balances</h3>
              <p className="chart-sub">Current distribution of liquid funds</p>
            </div>
          </div>
          <div className="chart-body">
            {balanceChartData.length === 0 ? (
              <ChartEmpty message="Add bank accounts to visualize balance distribution." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                <BarChart data={balanceChartData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={10} tickLine={false} />
                  <YAxis stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => formatAxisTick(v, curr)} />
                  <Tooltip content={<CustomTooltip currency={curr} />} />
                  <Bar dataKey="Balance" fill="#10B981" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Row 3: Category Breakdown + Payment Method Distribution */}
      <div className="analytics-grid top-row">
        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Expense Category Breakdown</h3>
              <p className="chart-sub">Share of wallet per category</p>
            </div>
          </div>
          <div className="chart-body">
            {categoryData.length === 0 ? (
              <ChartEmpty message="No expense categories to display yet." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                <PieChart>
                  <Pie data={categoryData} cx="50%" cy="50%" innerRadius={62} outerRadius={88} paddingAngle={3} dataKey="value" nameKey="name" />
                  <Tooltip content={<CustomTooltip currency={curr} />} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '0.75rem' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Payment Method Distribution</h3>
              <p className="chart-sub">UPI, Credit Card, Cash, Gift Card &amp; BNPL</p>
            </div>
          </div>
          <div className="chart-body">
            {paymentData.length === 0 ? (
              <ChartEmpty message="No payment method breakdown available yet." />
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                <PieChart>
                  <Pie data={paymentData} cx="50%" cy="50%" innerRadius={58} outerRadius={84} paddingAngle={4} dataKey="value" nameKey="name" />
                  <Tooltip content={<CustomTooltip currency={curr} />} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '0.75rem' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Row 4: Smart Insights + UPI App Usage */}
      <div className="analytics-grid top-row">
        <div className="chart-wrapper">
          <InsightsAlerts transactions={transactions} />
        </div>

        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">UPI App Usage</h3>
              <p className="chart-sub">Spend volume routed via payment apps</p>
            </div>
          </div>
          <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {appSpendData.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>No UPI app expenses recorded yet.</p>
            ) : appSpendData.map((item) => {
              const total = appSpendData.reduce((s, x) => s + x.value, 0);
              const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : 0;
              return (
                <div key={item.name}>
                  <div className="entity-meta-row" style={{ marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.name}</span>
                    <span>{formatCurrency(item.value, curr)} ({pct}%)</span>
                  </div>
                  <div className="util-bar-track">
                    <div className="util-bar-fill" style={{ width: `${pct}%`, background: 'var(--primary)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Row 5: Investment Flows (Separate from Consumption) */}
      {investmentFlowData.length > 0 && (
        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Investment Outflows vs Redemptions &amp; Returns</h3>
              <p className="chart-sub">Tracked separately from ordinary consumption expenses</p>
            </div>
          </div>
          <div className="chart-body">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
              <BarChart data={investmentFlowData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => formatAxisTick(v, curr)} />
                <Tooltip content={<CustomTooltip currency={curr} />} />
                <Legend verticalAlign="top" height={30} iconType="circle" wrapperStyle={{ fontSize: '0.75rem' }} />
                <Bar dataKey="Invested" fill="#4F46E5" radius={[5, 5, 0, 0]} name="Invested" />
                <Bar dataKey="Redeemed" fill="#0EA5E9" radius={[5, 5, 0, 0]} name="Redeemed" />
                <Bar dataKey="Returns" fill="#10B981" radius={[5, 5, 0, 0]} name="Dividends / Interest" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Row 6: Online vs Offline + Bill History / Investment Allocation */}
      <div className="analytics-grid top-row">
        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">Cash / Offline vs Digital Spending</h3>
              <p className="chart-sub">Channel allocation across recorded expenses</p>
            </div>
          </div>
          <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {natureData.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>No online/offline spending tagged for this filter.</p>
            ) : natureData.map((item) => {
              const totalNature = natureData.reduce((s, n) => s + n.value, 0);
              const pct = totalNature > 0 ? ((item.value / totalNature) * 100).toFixed(1) : 0;
              return (
                <div key={item.name}>
                  <div className="entity-meta-row" style={{ marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.name}</span>
                    <span>{formatCurrency(item.value, curr)} ({pct}%)</span>
                  </div>
                  <div className="util-bar-track">
                    <div className="util-bar-fill" style={{ width: `${pct}%`, background: item.name === 'Online' ? '#3b82f6' : item.name === 'Offline' ? '#f59e0b' : '#64748b' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="chart-wrapper" noPadding>
          <div className="chart-header-padded">
            <div>
              <h3 className="chart-title">{billHistoryChart.length > 0 ? 'Monthly Bill History' : 'Investment Allocation'}</h3>
              <p className="chart-sub">
                {billHistoryChart.length > 0 ? 'Archived billing records by month' : 'Portfolio value by asset class'}
              </p>
            </div>
          </div>
          <div className="chart-body chart-body-sm">
            {billHistoryChart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                <BarChart data={billHistoryChart} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} />
                  <YAxis stroke="var(--text-secondary)" fontSize={11} tickFormatter={(v) => formatAxisTick(v, curr)} />
                  <Tooltip content={<CustomTooltip currency={curr} />} />
                  <Bar dataKey="Bills" fill="#8B5CF6" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : portfolioSummary.allocation.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                <BarChart data={portfolioSummary.allocation.map((a) => ({ name: a.label, Value: a.value }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={10} />
                  <YAxis stroke="var(--text-secondary)" fontSize={11} tickFormatter={(v) => formatAxisTick(v, curr)} />
                  <Tooltip content={<CustomTooltip currency={curr} />} />
                  <Bar dataKey="Value" fill="#0EA5E9" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmpty message="Add bills or investments to populate this chart." />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AnalyticsContainer;
