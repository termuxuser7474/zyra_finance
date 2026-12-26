import React, { useState } from 'react';
import {
  TrendingUp,
  Plus,
  Edit2,
  Trash2,
  ArrowLeftRight,
  Info,
  PieChart as PieIcon
} from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { formatMoney, validateMoney } from '../utils/money';
import { INVESTMENT_CATEGORIES } from '../utils/financeEngine';

const ALLOC_COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#0EA5E9', '#EC4899', '#8B5CF6'];

const EMPTY_INV = {
  id: '',
  name: '',
  symbol: '',
  exchange: 'NSE',
  category: 'stock',
  quantity: '1',
  avgPurchasePrice: '',
  investedAmount: '',
  currentPrice: '',
  interestRate: '',
  maturityDate: '',
  investmentDate: new Date().toISOString().slice(0, 10),
  realizedPnL: '0',
  notes: ''
};

const Investments = () => {
  const {
    portfolioSummary,
    accountSummary,
    settings,
    saveInvestment,
    deleteInvestment,
    recordInvestmentTrade
  } = useFinance();
  const { addToast } = useToast();
  const curr = settings?.currency || '₹';

  const {
    holdings,
    totalInvested,
    totalCurrentValue,
    totalUnrealizedPnL,
    totalRealizedPnL,
    totalPnL,
    overallReturnPct,
    holdingsWithPriceCount,
    allocation
  } = portfolioSummary;

  const [catFilter, setCatFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_INV);
  const [error, setError] = useState('');
  const [savingInv, setSavingInv] = useState(false);
  const [trading, setTrading] = useState(false);

  const [tradeHolding, setTradeHolding] = useState(null);
  const [tradeForm, setTradeForm] = useState({
    action: 'buy',
    quantity: '',
    pricePerUnit: '',
    accountId: '',
    date: new Date().toISOString().slice(0, 10),
    notes: ''
  });
  const [tradeError, setTradeError] = useState('');

  const isFixedForm = form.category === 'fd' || form.category === 'other';
  const filteredHoldings = catFilter === 'all' ? holdings : holdings.filter((h) => h.category === catFilter);

  const openAdd = () => {
    setError('');
    setForm(EMPTY_INV);
    setModalOpen(true);
  };

  const openEdit = (h) => {
    setError('');
    setForm({
      ...EMPTY_INV,
      ...h,
      quantity: String(h.quantity ?? 1),
      avgPurchasePrice: String(h.avgPurchasePrice ?? ''),
      investedAmount: String(h.investedAmount ?? ''),
      currentPrice: h.hasMarketPrice && h.currentPrice !== null && h.currentPrice !== undefined ? String(h.currentPrice) : '',
      interestRate: h.interestRate ? String(h.interestRate) : '',
      realizedPnL: String(h.realizedPnL ?? 0)
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (savingInv) return;
    setError('');
    if (!form.name.trim()) {
      setError('Investment name is required.');
      return;
    }

    let payload;
    if (isFixedForm) {
      const invCheck = validateMoney(form.investedAmount, { allowZero: false, label: 'Invested principal' });
      if (!invCheck.valid) {
        setError(invCheck.error);
        return;
      }
      const curVal = form.currentPrice !== ''
        ? validateMoney(form.currentPrice, { allowZero: true, label: 'Current value' })
        : { valid: true, value: null };
      if (!curVal.valid) {
        setError(curVal.error);
        return;
      }

      payload = {
        id: form.id || undefined,
        name: form.name.trim(),
        symbol: '',
        exchange: '',
        category: form.category,
        quantity: 1,
        investedAmount: invCheck.value,
        avgPurchasePrice: invCheck.value,
        purchasePrice: invCheck.value,
        currentPrice: curVal.value,
        interestRate: form.interestRate ? Number(form.interestRate) : null,
        maturityDate: form.maturityDate || '',
        priceSource: 'manual',
        investmentDate: form.investmentDate,
        realizedPnL: Number(form.realizedPnL) || 0,
        notes: form.notes.trim()
      };
    } else {
      const qty = Number(form.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        setError('Quantity / units must be greater than zero.');
        return;
      }
      const priceCheck = validateMoney(form.avgPurchasePrice, { allowZero: false, label: 'Average purchase price' });
      if (!priceCheck.valid) {
        setError(priceCheck.error);
        return;
      }
      const curCheck = form.currentPrice !== ''
        ? validateMoney(form.currentPrice, { allowZero: true, label: 'Current price' })
        : { valid: true, value: null };
      if (!curCheck.valid) {
        setError(curCheck.error);
        return;
      }

      payload = {
        id: form.id || undefined,
        name: form.name.trim(),
        symbol: form.symbol.trim().toUpperCase(),
        exchange: form.exchange.trim().toUpperCase(),
        category: form.category,
        quantity: qty,
        avgPurchasePrice: priceCheck.value,
        purchasePrice: priceCheck.value,
        currentPrice: curCheck.value,
        priceSource: 'manual',
        investmentDate: form.investmentDate,
        realizedPnL: Number(form.realizedPnL) || 0,
        notes: form.notes.trim()
      };
    }

    setSavingInv(true);
    try {
      await saveInvestment(payload);
      addToast(form.id ? 'Investment updated.' : 'Investment added to portfolio!', 'success');
      setModalOpen(false);
    } catch (err) {
      setError(err?.message || 'Failed to save investment.');
    } finally {
      setSavingInv(false);
    }
  };

  const openTrade = (h, action = 'buy') => {
    setTradeError('');
    setTradeHolding(h);
    setTradeForm({
      action,
      quantity: '',
      pricePerUnit: h.hasMarketPrice && h.currentPrice ? String(h.currentPrice) : String(h.avgPurchasePrice || ''),
      accountId: accountSummary?.bankAccounts?.[0]?.id || '',
      date: new Date().toISOString().slice(0, 10),
      notes: ''
    });
  };

  const handleTradeSubmit = async (e) => {
    e.preventDefault();
    if (trading) return;
    setTradeError('');
    setTrading(true);
    try {
      await recordInvestmentTrade({
        investment: tradeHolding,
        action: tradeForm.action,
        quantity: Number(tradeForm.quantity),
        pricePerUnit: Number(tradeForm.pricePerUnit),
        accountId: tradeForm.accountId || '',
        date: tradeForm.date,
        notes: tradeForm.notes
      });
      addToast(
        tradeForm.action === 'buy'
          ? 'Buy order logged (principal not counted as consumption expense).'
          : 'Sale logged and realized P&L updated!',
        'success'
      );
      setTradeHolding(null);
    } catch (err) {
      setTradeError(err?.message || 'Trade failed.');
    } finally {
      setTrading(false);
    }
  };

  return (
    <div className="module-page animation-fade-in">
      {/* KPIs */}
      <div className="module-kpi-grid">
        <div className="module-kpi-card">
          <div className="kpi-icon-box primary"><TrendingUp size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Total Invested</span>
            <span className="kpi-value">{formatMoney(totalInvested, curr, { mode: 'always' })}</span>
            <span className="kpi-sub">{holdings.length} holding(s)</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box info"><PieIcon size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Current Portfolio Value</span>
            <span className="kpi-value">{formatMoney(totalCurrentValue, curr, { mode: 'always' })}</span>
            <span className="kpi-sub">{holdingsWithPriceCount} of {holdings.length} manually priced</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className={`kpi-icon-box ${totalPnL >= 0 ? 'success' : 'danger'}`}><TrendingUp size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Total P&amp;L</span>
            <span className={`kpi-value ${totalPnL >= 0 ? 'text-success' : 'text-danger'}`}>
              {formatMoney(totalPnL, curr, { mode: 'always', signed: true })}
            </span>
            <span className="kpi-sub">
              Unrealized: {formatMoney(totalUnrealizedPnL, curr, { signed: true })} · Realized: {formatMoney(totalRealizedPnL, curr, { signed: true })}
            </span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className={`kpi-icon-box ${overallReturnPct >= 0 ? 'success' : 'danger'}`}><TrendingUp size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Overall Returns</span>
            <span className={`kpi-value ${overallReturnPct >= 0 ? 'text-success' : 'text-danger'}`}>
              {overallReturnPct >= 0 ? '+' : ''}{overallReturnPct}%
            </span>
            <span className="kpi-sub">Based on manual prices only</span>
          </div>
        </div>
      </div>

      {/* Honest Price Notice */}
      <div className="module-notice">
        <Info size={16} color="var(--info)" />
        <span>
          <strong>Manual Price Mode (No Fabricated Live Quotes):</strong> Prices and NAVs are user-entered so your returns are always accurate and trustworthy. Each holding tracks <code>priceSource: &quot;manual&quot;</code>, ready to connect a live market-data API later. Investment buys/sells update bank balances without counting principal as ordinary expenses or salary.
        </span>
      </div>

      {/* Toolbar */}
      <div className="module-toolbar">
        <div className="module-tabs">
          <button className={`module-tab ${catFilter === 'all' ? 'active' : ''}`} onClick={() => setCatFilter('all')}>All ({holdings.length})</button>
          {INVESTMENT_CATEGORIES.map((c) => {
            const cnt = holdings.filter((h) => h.category === c.value).length;
            return (
              <button key={c.value} className={`module-tab ${catFilter === c.value ? 'active' : ''}`} onClick={() => setCatFilter(c.value)}>
                {c.label} {cnt > 0 ? `(${cnt})` : ''}
              </button>
            );
          })}
        </div>
        <Button onClick={openAdd}><Plus size={15} /> Add Investment</Button>
      </div>

      {/* Holdings Table + Allocation Chart */}
      <div style={{ display: 'grid', gridTemplateColumns: holdings.length > 0 ? '1fr 320px' : '1fr', gap: '1rem', alignItems: 'start' }} className="investments-split">
        <div className="module-table-card">
          <div className="module-table-header">
            <h3>Holdings ({filteredHoldings.length})</h3>
          </div>
          <div className="module-table-scroll">
            <table className="module-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Qty</th>
                  <th>Avg Cost</th>
                  <th>Current Price</th>
                  <th style={{ textAlign: 'right' }}>Invested</th>
                  <th style={{ textAlign: 'right' }}>Value</th>
                  <th style={{ textAlign: 'right' }}>P&amp;L</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredHoldings.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-secondary)' }}>
                      No investments in this category yet. Click <strong>Add Investment</strong> to begin tracking.
                    </td>
                  </tr>
                ) : filteredHoldings.map((h) => {
                  const catLabel = INVESTMENT_CATEGORIES.find((c) => c.value === h.category)?.label || h.category;
                  const isFixed = h.category === 'fd' || h.category === 'other';
                  return (
                    <tr key={h.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{h.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          {catLabel}{h.symbol ? ` · ${h.symbol}` : ''}{h.exchange ? ` (${h.exchange})` : ''}
                        </div>
                      </td>
                      <td>{isFixed ? '—' : h.quantity}</td>
                      <td>{isFixed ? '—' : formatMoney(h.avgPurchasePrice, curr, { mode: 'always' })}</td>
                      <td>
                        {h.hasMarketPrice ? (
                          <span style={{ fontWeight: 600 }}>{formatMoney(h.currentPrice, curr, { mode: 'always' })}</span>
                        ) : (
                          <button
                            type="button"
                            className="status-pill warning"
                            style={{ border: 'none', cursor: 'pointer' }}
                            onClick={() => openEdit(h)}
                          >
                            Set Price
                          </button>
                        )}
                      </td>
                      <td className="num-cell">{formatMoney(h.investedAmount, curr, { mode: 'always' })}</td>
                      <td className="num-cell">{formatMoney(h.currentValue, curr, { mode: 'always' })}</td>
                      <td className={`num-cell ${h.totalPnL >= 0 ? 'text-success' : 'text-danger'}`}>
                        {h.hasMarketPrice || h.realizedPnL !== 0 ? (
                          <div>
                            <div>{formatMoney(h.totalPnL, curr, { mode: 'always', signed: true })}</div>
                            {h.returnPct !== null && (
                              <div style={{ fontSize: '0.7rem', fontWeight: 500 }}>
                                {h.returnPct >= 0 ? '+' : ''}{h.returnPct}%
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>—</span>
                        )}
                      </td>
                      <td>
                        <div className="entity-actions">
                          <button className="mini-icon-btn" title="Buy / Sell" onClick={() => openTrade(h, 'buy')}><ArrowLeftRight size={14} /></button>
                          <button className="mini-icon-btn" title="Edit / Update Price" onClick={() => openEdit(h)}><Edit2 size={14} /></button>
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

        {holdings.length > 0 && (
          <div className="entity-card">
            <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Portfolio Allocation</h3>
            <div style={{ height: '240px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={allocation} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={50} outerRadius={78} paddingAngle={3}>
                    {allocation.map((entry, idx) => (
                      <Cell key={entry.category} fill={ALLOC_COLORS[idx % ALLOC_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatMoney(val, curr, { mode: 'always' })} />
                  <Legend wrapperStyle={{ fontSize: '0.74rem' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            {allocation.map((a, idx) => (
              <div key={a.category} className="entity-meta-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: ALLOC_COLORS[idx % ALLOC_COLORS.length] }} />
                  {a.label}
                </span>
                <strong>{a.pct}%</strong>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Investment Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Investment / Update Price' : 'Add Investment Holding'}>
        <form onSubmit={handleSave} className="module-form">
          {error && <div className="module-form-error">{error}</div>}
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>Category</label>
              <select className="module-select" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}>
                {INVESTMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="module-form-field">
              <label>Name *</label>
              <input className="module-input" placeholder="e.g. TCS, Nifty 50 Index Fund" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>

            {!isFixedForm ? (
              <>
                <div className="module-form-field">
                  <label>Symbol / Ticker</label>
                  <input className="module-input" placeholder="e.g. TCS, RELIANCE" value={form.symbol} onChange={(e) => setForm((p) => ({ ...p, symbol: e.target.value }))} />
                </div>
                <div className="module-form-field">
                  <label>Exchange / Source</label>
                  <input className="module-input" placeholder="e.g. NSE, BSE, AMFI" value={form.exchange} onChange={(e) => setForm((p) => ({ ...p, exchange: e.target.value }))} />
                </div>
                <div className="module-form-field">
                  <label>Quantity / Units / Grams *</label>
                  <input type="number" step="0.0001" min="0.0001" className="module-input" value={form.quantity} onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))} required />
                </div>
                <div className="module-form-field">
                  <label>Avg Purchase Price ({curr}) *</label>
                  <input type="number" step="0.01" min="0.01" className="module-input" value={form.avgPurchasePrice} onChange={(e) => setForm((p) => ({ ...p, avgPurchasePrice: e.target.value }))} required />
                </div>
                <div className="module-form-field">
                  <label>Current Price (Manual, {curr})</label>
                  <input type="number" step="0.01" min="0" className="module-input" placeholder="Leave blank if unset" value={form.currentPrice} onChange={(e) => setForm((p) => ({ ...p, currentPrice: e.target.value }))} />
                </div>
              </>
            ) : (
              <>
                <div className="module-form-field">
                  <label>Principal Invested ({curr}) *</label>
                  <input type="number" step="0.01" min="0.01" className="module-input" value={form.investedAmount} onChange={(e) => setForm((p) => ({ ...p, investedAmount: e.target.value }))} required />
                </div>
                <div className="module-form-field">
                  <label>Current Value (Manual, {curr})</label>
                  <input type="number" step="0.01" min="0" className="module-input" placeholder="Optional accrued value" value={form.currentPrice} onChange={(e) => setForm((p) => ({ ...p, currentPrice: e.target.value }))} />
                </div>
                <div className="module-form-field">
                  <label>Interest Rate % (Optional)</label>
                  <input type="number" step="0.01" min="0" className="module-input" value={form.interestRate} onChange={(e) => setForm((p) => ({ ...p, interestRate: e.target.value }))} />
                </div>
                <div className="module-form-field">
                  <label>Maturity Date (Optional)</label>
                  <input type="date" className="module-input" value={form.maturityDate} onChange={(e) => setForm((p) => ({ ...p, maturityDate: e.target.value }))} />
                </div>
              </>
            )}

            <div className="module-form-field">
              <label>Investment Date</label>
              <input type="date" className="module-input" value={form.investmentDate} onChange={(e) => setForm((p) => ({ ...p, investmentDate: e.target.value }))} />
            </div>
            <div className="module-form-field full">
              <label>Notes</label>
              <textarea className="module-textarea" value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)} disabled={savingInv}>Cancel</Button>
            <Button type="submit" disabled={savingInv}>{savingInv ? 'Saving...' : 'Save Investment'}</Button>
          </div>
        </form>
      </Modal>

      {/* Buy / Sell Trade Modal */}
      <Modal isOpen={Boolean(tradeHolding)} onClose={() => setTradeHolding(null)} title={`Buy / Sell — ${tradeHolding?.name || ''}`}>
        <form onSubmit={handleTradeSubmit} className="module-form">
          {tradeError && <div className="module-form-error">{tradeError}</div>}
          <div className="module-tabs" style={{ width: 'fit-content' }}>
            <button type="button" className={`module-tab ${tradeForm.action === 'buy' ? 'active' : ''}`} onClick={() => setTradeForm((p) => ({ ...p, action: 'buy' }))}>Buy More</button>
            <button type="button" className={`module-tab ${tradeForm.action === 'sell' ? 'active' : ''}`} onClick={() => setTradeForm((p) => ({ ...p, action: 'sell' }))}>Sell / Redeem</button>
          </div>
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>Quantity / Units *</label>
              <input type="number" step="0.0001" min="0.0001" className="module-input" value={tradeForm.quantity} onChange={(e) => setTradeForm((p) => ({ ...p, quantity: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Price per Unit ({curr}) *</label>
              <input type="number" step="0.01" min="0.01" className="module-input" value={tradeForm.pricePerUnit} onChange={(e) => setTradeForm((p) => ({ ...p, pricePerUnit: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>{tradeForm.action === 'buy' ? 'Debit From Account (Optional)' : 'Credit To Account (Optional)'}</label>
              <select className="module-select" value={tradeForm.accountId} onChange={(e) => setTradeForm((p) => ({ ...p, accountId: e.target.value }))}>
                <option value="">Don&apos;t link bank account</option>
                {accountSummary.accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({formatMoney(a.currentBalance, curr)})</option>
                ))}
              </select>
            </div>
            <div className="module-form-field">
              <label>Trade Date</label>
              <input type="date" className="module-input" value={tradeForm.date} onChange={(e) => setTradeForm((p) => ({ ...p, date: e.target.value }))} required />
            </div>
            <div className="module-form-field full">
              <label>Notes</label>
              <input className="module-input" value={tradeForm.notes} onChange={(e) => setTradeForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setTradeHolding(null)} disabled={trading}>Cancel</Button>
            <Button type="submit" disabled={trading}>{trading ? 'Processing...' : (tradeForm.action === 'buy' ? 'Record Buy' : 'Record Sale')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Investments;

