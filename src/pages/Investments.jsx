import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Plus,
  Edit2,
  Trash2,
  ArrowLeftRight,
  Info,
  PieChart as PieIcon,
  Archive,
  ArchiveRestore,
  Target,
  Building2,
  Search,
  Coins,
  CalendarClock
} from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import { formatMoney } from '../utils/money';
import { formatDate } from '../utils/helpers';
import {
  INVESTMENT_CATEGORIES,
  INVESTMENT_TX_TYPES,
  isFixedUnitInvestment,
  getInvestmentCategoryLabel
} from '../utils/financeEngine';
import {
  InvestmentFormModal,
  InvestmentTradeModal,
  InvestmentGoalModal,
  PlatformModal
} from '../components/Investments/InvestmentModals';
import InvestmentAnalyticsTab from '../components/Investments/InvestmentAnalyticsTab';

const ALLOC_COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#0EA5E9', '#EC4899', '#8B5CF6', '#14B8A6', '#F97316'];

const Investments = () => {
  const {
    portfolioSummary,
    accountSummary,
    investmentGoals,
    investmentPlatforms,
    settings,
    saveInvestment,
    deleteInvestment,
    saveInvestmentGoal,
    deleteInvestmentGoal,
    saveInvestmentPlatform,
    deleteInvestmentPlatform,
    saveReminder,
    recordInvestmentTrade
  } = useFinance();
  const { addToast } = useToast();
  const curr = settings?.currency || '₹';

  const {
    holdings,
    activeCount,
    archivedCount,
    totalInvested,
    totalCurrentValue,
    totalUnrealizedPnL,
    totalRealizedPnL,
    totalPnL,
    totalInvestmentIncome,
    totalDividendIncome,
    totalInterestIncome,
    monthlyContributions,
    overallReturnPct,
    holdingsWithPriceCount,
    allocation,
    platformAllocation
  } = portfolioSummary;

  const [mainTab, setMainTab] = useState('overview'); // overview | holdings | transactions | analytics | goals | platforms
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active'); // active | archived | all
  const [sortBy, setSortBy] = useState('value_desc'); // value_desc | pnl_desc | name_asc | date_desc

  const [txTypeFilter, setTxTypeFilter] = useState('all');
  const [txHoldingFilter, setTxHoldingFilter] = useState('all');

  const [invModalOpen, setInvModalOpen] = useState(false);
  const [editingHolding, setEditingHolding] = useState(null);
  const [tradeHolding, setTradeHolding] = useState(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);

  const [platformModalOpen, setPlatformModalOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState(null);

  // Filtered & sorted holdings
  const filteredHoldings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = holdings.filter((h) => {
      if (statusFilter === 'active' && h.archived) return false;
      if (statusFilter === 'archived' && !h.archived) return false;
      if (catFilter !== 'all' && h.category !== catFilter) return false;
      if (platformFilter !== 'all' && (h.platform || 'Other Platforms') !== platformFilter) return false;
      if (q) {
        const hay = `${h.name} ${h.symbol || ''} ${h.platform || ''} ${h.institution || ''} ${h.fundCategory || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'pnl_desc') return b.totalPnL - a.totalPnL;
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'date_desc') return new Date(b.investmentDate || 0) - new Date(a.investmentDate || 0);
      return b.currentValue - a.currentValue;
    });
  }, [holdings, searchTerm, catFilter, platformFilter, statusFilter, sortBy]);

  // Unified transaction history across all holdings
  const allInvestmentTrades = useMemo(() => {
    const rows = [];
    holdings.forEach((h) => {
      (h.trades || []).forEach((tr) => {
        rows.push({
          ...tr,
          holdingId: h.id,
          holdingName: h.name,
          category: h.category,
          platform: h.platform || 'Other Platforms'
        });
      });
    });
    return rows
      .filter((r) => (txTypeFilter === 'all' ? true : r.action === txTypeFilter))
      .filter((r) => (txHoldingFilter === 'all' ? true : r.holdingId === txHoldingFilter))
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [holdings, txTypeFilter, txHoldingFilter]);

  const handleSaveHolding = async (payload) => {
    const saved = await saveInvestment(payload);
    addToast(payload.id ? 'Investment updated!' : 'Investment added to portfolio!', 'success');
    return saved;
  };

  const handleToggleArchive = async (h) => {
    try {
      const nextArchived = !h.archived;
      await saveInvestment({
        ...h,
        archived: nextArchived,
        status: nextArchived ? 'archived' : 'active'
      });
      addToast(nextArchived ? `${h.name} archived.` : `${h.name} restored.`, 'info');
    } catch (err) {
      addToast(err?.message || 'Could not update holding.', 'error');
    }
  };

  const handleTradeSubmit = async (args) => {
    await recordInvestmentTrade(args);
    addToast('Investment transaction recorded!', 'success');
  };

  return (
    <div className="module-page animation-fade-in">
      {/* Main Header & Navigation Tabs */}
      <div className="module-toolbar" data-tour="investments-overview">
        <div className="module-toolbar-left">
          <h2>Investment Portfolio</h2>
          <p>{activeCount} active holding(s){archivedCount > 0 ? ` · ${archivedCount} archived` : ''} · Manual valuation mode</p>
        </div>
        <div className="module-toolbar-actions">
          <Button onClick={() => { setEditingHolding(null); setInvModalOpen(true); }}>
            <Plus size={15} /> Add Investment
          </Button>
        </div>
      </div>

      <div className="module-tabs" style={{ width: 'fit-content', maxWidth: '100%' }}>
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'holdings', label: `My Holdings (${activeCount})` },
          { key: 'transactions', label: `Transactions (${allInvestmentTrades.length})` },
          { key: 'analytics', label: 'Analytics' },
          { key: 'goals', label: `Goals (${investmentGoals.length})` },
          { key: 'platforms', label: 'Platforms' }
        ].map((t) => (
          <button key={t.key} type="button" className={`module-tab ${mainTab === t.key ? 'active' : ''}`} onClick={() => setMainTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {mainTab === 'overview' && (
        <>
          <div className="module-kpi-grid">
            <div className="module-kpi-card">
              <div className="kpi-icon-box primary"><TrendingUp size={21} /></div>
              <div className="kpi-meta">
                <span className="kpi-label">Total Invested Capital</span>
                <span className="kpi-value">{formatMoney(totalInvested, curr, { mode: 'always' })}</span>
                <span className="kpi-sub">Monthly contrib: {formatMoney(monthlyContributions, curr)}</span>
              </div>
            </div>
            <div className="module-kpi-card">
              <div className="kpi-icon-box info"><PieIcon size={21} /></div>
              <div className="kpi-meta">
                <span className="kpi-label">Current Portfolio Value</span>
                <span className="kpi-value">{formatMoney(totalCurrentValue, curr, { mode: 'always' })}</span>
                <span className="kpi-sub">{holdingsWithPriceCount} of {activeCount} manually priced</span>
              </div>
            </div>
            <div className="module-kpi-card">
              <div className={`kpi-icon-box ${totalPnL >= 0 ? 'success' : 'danger'}`}><TrendingUp size={21} /></div>
              <div className="kpi-meta">
                <span className="kpi-label">Total Returns ({overallReturnPct >= 0 ? '+' : ''}{overallReturnPct}%)</span>
                <span className={`kpi-value ${totalPnL >= 0 ? 'text-success' : 'text-danger'}`}>
                  {formatMoney(totalPnL, curr, { mode: 'always', signed: true })}
                </span>
                <span className="kpi-sub">
                  Unrealized: {formatMoney(totalUnrealizedPnL, curr, { signed: true })} · Realized: {formatMoney(totalRealizedPnL, curr, { signed: true })}
                </span>
              </div>
            </div>
            <div className="module-kpi-card">
              <div className="kpi-icon-box success"><Coins size={21} /></div>
              <div className="kpi-meta">
                <span className="kpi-label">Dividend &amp; Interest Income</span>
                <span className="kpi-value text-success">{formatMoney(totalInvestmentIncome, curr, { mode: 'always' })}</span>
                <span className="kpi-sub">
                  Div: {formatMoney(totalDividendIncome, curr)} · Int: {formatMoney(totalInterestIncome, curr)}
                </span>
              </div>
            </div>
          </div>

          <div className="module-notice">
            <Info size={16} color="var(--info)" />
            <span>
              <strong>Manual Market Price &amp; NAV Architecture:</strong> All valuations are user-entered (<code>priceSource: &quot;manual&quot;</code>) with no fabricated live quotes. Investment purchases update holdings and bank balances without inflating consumption expenses or reducing net worth by the principal.
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: '1rem' }}>
            <div className="entity-card">
              <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Investment Allocation</h3>
              {allocation.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>Add your first investment to visualize asset allocation.</p>
              ) : (
                <>
                  <div style={{ height: '240px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={allocation} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={50} outerRadius={78} paddingAngle={3} isAnimationActive={false}>
                          {allocation.map((entry, idx) => (
                            <Cell key={entry.category} fill={ALLOC_COLORS[idx % ALLOC_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatMoney(val, curr, { mode: 'always' })} />
                        <Legend wrapperStyle={{ fontSize: '0.73rem' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  {allocation.map((a, idx) => (
                    <div key={a.category} className="entity-meta-row">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: ALLOC_COLORS[idx % ALLOC_COLORS.length] }} />
                        {a.label}
                      </span>
                      <strong>{formatMoney(a.value, curr)} ({a.pct}%)</strong>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="entity-card">
              <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Platform Summary (Labels Only)</h3>
              {platformAllocation.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>No investments tagged with platforms yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                  {platformAllocation.map((p, idx) => (
                    <div key={p.platform}>
                      <div className="entity-meta-row" style={{ marginBottom: '4px' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.platform}</span>
                        <span>{formatMoney(p.value, curr)} ({p.pct}%)</span>
                      </div>
                      <div className="util-bar-track">
                        <div className="util-bar-fill" style={{ width: `${p.pct}%`, background: ALLOC_COLORS[idx % ALLOC_COLORS.length] }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* MY HOLDINGS TAB */}
      {mainTab === 'holdings' && (
        <>
          <div className="module-filter-row">
            <div style={{ position: 'relative', flex: '1 1 200px', minWidth: '180px' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
              <input className="module-input" style={{ width: '100%', paddingLeft: '30px' }} placeholder="Search name, ticker, platform..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <select className="module-select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="all">All Asset Types</option>
              {INVESTMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <select className="module-select" value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)}>
              <option value="all">All Platforms</option>
              {investmentPlatforms.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
            <select className="module-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="active">Active Only</option>
              <option value="archived">Archived</option>
              <option value="all">All Statuses</option>
            </select>
            <select className="module-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="value_desc">Sort: Highest Value</option>
              <option value="pnl_desc">Sort: Highest Return</option>
              <option value="date_desc">Sort: Most Recent</option>
              <option value="name_asc">Sort: Name (A-Z)</option>
            </select>
          </div>

          <div className="module-table-card">
            <div className="module-table-header">
              <h3>Holdings ({filteredHoldings.length})</h3>
            </div>
            <div className="module-table-scroll">
              <table className="module-table">
                <thead>
                  <tr>
                    <th>Investment</th>
                    <th>Platform</th>
                    <th>Invested</th>
                    <th>Current Value</th>
                    <th style={{ textAlign: 'right' }}>P&amp;L / Return</th>
                    <th>Date / Valuation</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHoldings.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-secondary)' }}>
                        No holdings match your filters. Click <strong>Add Investment</strong> to create one.
                      </td>
                    </tr>
                  ) : filteredHoldings.map((h) => {
                    const isFixed = isFixedUnitInvestment(h.category);
                    return (
                      <tr key={h.id}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{h.name}</div>
                          <div style={{ fontSize: '0.71rem', color: 'var(--text-secondary)' }}>
                            {getInvestmentCategoryLabel(h.category)}
                            {h.symbol ? ` · ${h.symbol}` : ''}
                            {h.exchange ? ` (${h.exchange})` : ''}
                            {!isFixed ? ` · ${h.quantity} ${h.unitLabel || 'units'}` : ''}
                            {h.investmentType === 'sip' && h.sipAmount ? ` · SIP ${formatMoney(h.sipAmount, curr)}` : ''}
                            {h.interestRate ? ` · ${h.interestRate}%` : ''}
                          </div>
                        </td>
                        <td><span className="status-pill neutral">{h.platform || 'Other'}</span></td>
                        <td className="num-cell">{formatMoney(h.investedAmount, curr, { mode: 'always' })}</td>
                        <td className="num-cell">
                          <div>{formatMoney(h.currentValue, curr, { mode: 'always' })}</div>
                          {!h.hasMarketPrice && (
                            <button type="button" className="status-pill warning" style={{ border: 'none', cursor: 'pointer', marginTop: '2px' }} onClick={() => setTradeHolding(h)}>
                              Update Price
                            </button>
                          )}
                        </td>
                        <td className={`num-cell ${h.totalPnL >= 0 ? 'text-success' : 'text-danger'}`}>
                          {h.hasMarketPrice || h.realizedPnL !== 0 ? (
                            <>
                              <div>{formatMoney(h.totalPnL, curr, { mode: 'always', signed: true })}</div>
                              {h.returnPct !== null && (
                                <div style={{ fontSize: '0.7rem', fontWeight: 500 }}>{h.returnPct >= 0 ? '+' : ''}{h.returnPct}%</div>
                              )}
                            </>
                          ) : (
                            <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>—</span>
                          )}
                        </td>
                        <td style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                          <div>{formatDate(h.investmentDate)}</div>
                          {h.lastValuationDate && <div>Val: {formatDate(h.lastValuationDate)}</div>}
                          {h.maturityDate && <div><CalendarClock size={10} /> Mat: {formatDate(h.maturityDate)}</div>}
                        </td>
                        <td>
                          <span className={`status-pill ${h.archived ? 'neutral' : h.maturityStatus === 'matured' ? 'info' : h.status === 'closed' ? 'warning' : 'success'}`}>
                            {h.archived ? 'Archived' : h.maturityStatus === 'matured' ? 'Matured' : h.status === 'closed' ? 'Closed' : 'Active'}
                          </span>
                        </td>
                        <td>
                          <div className="entity-actions">
                            <button className="mini-icon-btn" title="Record Trade / Valuation / Dividend" onClick={() => setTradeHolding(h)}><ArrowLeftRight size={14} /></button>
                            <button className="mini-icon-btn" title="Edit Holding" onClick={() => { setEditingHolding(h); setInvModalOpen(true); }}><Edit2 size={14} /></button>
                            <button className="mini-icon-btn" title={h.archived ? 'Restore' : 'Archive'} onClick={() => handleToggleArchive(h)}>
                              {h.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                            </button>
                            <button className="mini-icon-btn danger" title="Delete" onClick={() => deleteInvestment(h.id)}><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TRANSACTIONS TAB */}
      {mainTab === 'transactions' && (
        <>
          <div className="module-filter-row">
            <select className="module-select" value={txTypeFilter} onChange={(e) => setTxTypeFilter(e.target.value)}>
              <option value="all">All Action Types</option>
              {INVESTMENT_TX_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <select className="module-select" value={txHoldingFilter} onChange={(e) => setTxHoldingFilter(e.target.value)}>
              <option value="all">All Holdings</option>
              {holdings.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </div>
          <div className="module-table-card">
            <div className="module-table-header"><h3>Investment Transaction History ({allInvestmentTrades.length})</h3></div>
            <div className="module-table-scroll">
              <table className="module-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Holding</th>
                    <th>Action</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {allInvestmentTrades.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>No investment transactions recorded yet. Use the trade button on any holding in My Holdings.</td></tr>
                  ) : allInvestmentTrades.map((tr, idx) => {
                    const typeMeta = INVESTMENT_TX_TYPES.find((t) => t.value === tr.action);
                    const isInflow = typeMeta?.direction === 'inflow';
                    return (
                      <tr key={`${tr.holdingId}-${tr.id || idx}`}>
                        <td>{formatDate(tr.date)}</td>
                        <td style={{ fontWeight: 600 }}>{tr.holdingName}</td>
                        <td><span className={`status-pill ${isInflow ? 'success' : tr.action === 'valuation_adjustment' ? 'info' : 'primary'}`}>{typeMeta?.label || tr.action}</span></td>
                        <td>{tr.qty || '—'}</td>
                        <td>{tr.price ? formatMoney(tr.price, curr, { mode: 'always' }) : '—'}</td>
                        <td className={`num-cell ${isInflow ? 'text-success' : ''}`}>{formatMoney(tr.total, curr, { mode: 'always' })}</td>
                        <td style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{tr.notes || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ANALYTICS TAB */}
      {mainTab === 'analytics' && (
        <InvestmentAnalyticsTab portfolioSummary={portfolioSummary} curr={curr} />
      )}

      {/* GOALS TAB */}
      {mainTab === 'goals' && (
        <>
          <div className="module-toolbar">
            <div className="module-toolbar-left">
              <h3 style={{ margin: 0 }}>Investment Goals</h3>
              <p>Track progress toward retirement, home purchase, education &amp; more</p>
            </div>
            <Button onClick={() => { setEditingGoal(null); setGoalModalOpen(true); }}><Plus size={15} /> Create Goal</Button>
          </div>
          {investmentGoals.length === 0 ? (
            <div className="module-empty">
              <div className="module-empty-icon"><Target size={24} /></div>
              <h3>No Investment Goals Yet</h3>
              <p>Create optional goals and link holdings to track real-time progress.</p>
            </div>
          ) : (
            <div className="entity-grid">
              {investmentGoals.map((goal) => {
                const linkedIds = new Set(goal.linkedInvestmentIds || []);
                const linkedHoldings = holdings.filter((h) => !h.archived && (linkedIds.has(h.id) || h.goalId === goal.id));
                const currentVal = linkedHoldings.reduce((s, h) => s + Number(h.currentValue || 0), 0);
                const pct = goal.targetAmount > 0 ? Math.min(100, Number(((currentVal / goal.targetAmount) * 100).toFixed(1))) : 0;
                return (
                  <div key={goal.id} className="entity-card">
                    <div className="entity-card-top">
                      <div className="entity-card-title-row">
                        <div className="entity-avatar" style={{ background: goal.color || '#4F46E5' }}><Target size={18} /></div>
                        <div className="entity-title-meta">
                          <h4 className="entity-name">{goal.name}</h4>
                          <p className="entity-sub">{goal.category || 'Goal'}{goal.targetDate ? ` · Target ${formatDate(goal.targetDate)}` : ''}</p>
                        </div>
                      </div>
                      <div className="entity-actions">
                        <button className="mini-icon-btn" onClick={() => { setEditingGoal(goal); setGoalModalOpen(true); }}><Edit2 size={14} /></button>
                        <button className="mini-icon-btn danger" onClick={() => deleteInvestmentGoal(goal.id)}><Trash2 size={14} /></button>
                      </div>
                    </div>
                    <div className="entity-meta-row">
                      <span>{formatMoney(currentVal, curr)} of {formatMoney(goal.targetAmount, curr)}</span>
                      <strong>{pct}%</strong>
                    </div>
                    <div className="util-bar-track">
                      <div className="util-bar-fill" style={{ width: `${pct}%`, background: goal.color || '#4F46E5' }} />
                    </div>
                    <div className="entity-sub">{linkedHoldings.length} linked holding(s)</div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* PLATFORMS TAB */}
      {mainTab === 'platforms' && (
        <>
          <div className="module-notice">
            <Info size={15} color="var(--info)" />
            <span>Platforms (Zerodha, Groww, Upstox, etc.) are <strong>organizational labels only</strong> — they do not hold separate financial balances or affect net worth.</span>
          </div>
          <div className="module-toolbar">
            <div className="module-toolbar-left">
              <h3 style={{ margin: 0 }}>Manage Investment Platforms</h3>
            </div>
            <Button onClick={() => { setEditingPlatform(null); setPlatformModalOpen(true); }}><Plus size={15} /> Add Platform</Button>
          </div>
          <div className="entity-grid">
            {investmentPlatforms.map((plat) => {
              const linkedHoldings = holdings.filter((h) => !h.archived && h.platform === plat.name);
              const totalVal = linkedHoldings.reduce((s, h) => s + Number(h.currentValue || 0), 0);
              return (
                <div key={plat.id} className="entity-card">
                  <div className="entity-card-top">
                    <div className="entity-card-title-row">
                      <div className="entity-avatar" style={{ background: plat.color || '#4F46E5' }}><Building2 size={18} /></div>
                      <div className="entity-title-meta">
                        <h4 className="entity-name">{plat.name}</h4>
                        <p className="entity-sub">{plat.type || 'Platform'} · {linkedHoldings.length} holding(s)</p>
                      </div>
                    </div>
                    {!plat.isDefault && (
                      <div className="entity-actions">
                        <button className="mini-icon-btn" onClick={() => { setEditingPlatform(plat); setPlatformModalOpen(true); }}><Edit2 size={14} /></button>
                        <button className="mini-icon-btn danger" onClick={() => deleteInvestmentPlatform(plat.id)}><Trash2 size={14} /></button>
                      </div>
                    )}
                  </div>
                  <div className="entity-meta-row">
                    <span>Total Tracked Value</span>
                    <strong>{formatMoney(totalVal, curr, { mode: 'always' })}</strong>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* MODALS */}
      <InvestmentFormModal
        isOpen={invModalOpen}
        onClose={() => setInvModalOpen(false)}
        initialHolding={editingHolding}
        platforms={investmentPlatforms}
        goals={investmentGoals}
        curr={curr}
        onSave={handleSaveHolding}
        onCreateSipReminder={async (rem) => {
          await saveReminder(rem);
          addToast('Recurring SIP reminder created!', 'info');
        }}
      />

      <InvestmentTradeModal
        isOpen={Boolean(tradeHolding)}
        onClose={() => setTradeHolding(null)}
        holding={tradeHolding}
        accounts={accountSummary.accounts}
        curr={curr}
        onSubmit={handleTradeSubmit}
      />

      <InvestmentGoalModal
        isOpen={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        initialGoal={editingGoal}
        holdings={holdings}
        curr={curr}
        onSave={async (goal) => {
          await saveInvestmentGoal(goal);
          addToast(goal.id ? 'Goal updated!' : 'Goal created!', 'success');
        }}
      />

      <PlatformModal
        isOpen={platformModalOpen}
        onClose={() => setPlatformModalOpen(false)}
        initialPlatform={editingPlatform}
        onSave={async (plat) => {
          await saveInvestmentPlatform(plat);
          addToast(plat.id ? 'Platform updated!' : 'Platform added!', 'success');
        }}
      />
    </div>
  );
};

export default Investments;
