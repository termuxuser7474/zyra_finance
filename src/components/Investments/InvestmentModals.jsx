import React, { useState, useEffect } from 'react';
import { BellRing } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { validateMoney, formatMoney, fromMinor, toMinor } from '../../utils/money';
import {
  INVESTMENT_CATEGORIES,
  INVESTMENT_TX_TYPES,
  COMPOUNDING_FREQUENCIES,
  SIP_FREQUENCIES,
  ASSET_MEASUREMENT_UNITS,
  GOAL_PRESETS,
  ACCOUNT_COLORS,
  isFixedUnitInvestment,
  calculateMaturityEstimate,
  computeNextSipDate
} from '../../utils/financeEngine';

const EMPTY_INV_FORM = {
  id: '',
  name: '',
  symbol: '',
  exchange: 'NSE',
  category: 'stock',
  platform: 'Zerodha',
  quantity: '1',
  unitLabel: 'shares',
  avgPurchasePrice: '',
  investedAmount: '',
  brokerage: '',
  currentPrice: '',
  lastValuationDate: '',
  // Mutual Fund / SIP
  investmentType: 'lump_sum',
  fundCategory: '',
  sipAmount: '',
  sipFrequency: 'monthly',
  sipDate: '5',
  createSipReminder: false,
  // FD / RD
  institution: '',
  interestRate: '',
  startDate: new Date().toISOString().slice(0, 10),
  maturityDate: '',
  compoundingFrequency: 'quarterly',
  monthlyDeposit: '',
  // Common
  investmentDate: new Date().toISOString().slice(0, 10),
  goalId: '',
  realizedPnL: '0',
  status: 'active',
  archived: false,
  notes: ''
};

export const InvestmentFormModal = ({
  isOpen,
  onClose,
  initialHolding,
  platforms,
  goals,
  curr,
  onSave,
  onCreateSipReminder
}) => {
  const [form, setForm] = useState(EMPTY_INV_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialHolding) {
      setForm({
        ...EMPTY_INV_FORM,
        ...initialHolding,
        quantity: String(initialHolding.quantity ?? 1),
        avgPurchasePrice: String(initialHolding.avgPurchasePrice ?? initialHolding.purchaseNav ?? ''),
        investedAmount: String(initialHolding.investedAmount ?? initialHolding.principalAmount ?? ''),
        brokerage: initialHolding.brokerage ? String(initialHolding.brokerage) : '',
        currentPrice: initialHolding.hasMarketPrice && initialHolding.currentPrice !== null && initialHolding.currentPrice !== undefined
          ? String(initialHolding.currentPrice)
          : '',
        interestRate: initialHolding.interestRate ? String(initialHolding.interestRate) : '',
        sipAmount: initialHolding.sipAmount ? String(initialHolding.sipAmount) : '',
        sipDate: initialHolding.sipDate ? String(initialHolding.sipDate) : '5',
        monthlyDeposit: initialHolding.monthlyDeposit ? String(initialHolding.monthlyDeposit) : '',
        startDate: initialHolding.startDate || initialHolding.investmentDate || new Date().toISOString().slice(0, 10),
        realizedPnL: String(initialHolding.realizedPnL ?? 0),
        createSipReminder: false
      });
    } else {
      setForm({
        ...EMPTY_INV_FORM,
        platform: platforms[0]?.name || 'Other Platforms'
      });
    }
  }, [isOpen, initialHolding, platforms]);

  const isStockLike = form.category === 'stock' || form.category === 'etf';
  const isMfLike = form.category === 'mutual_fund' || form.category === 'sip';
  const isFdLike = form.category === 'fd' || form.category === 'rd';
  const isFixed = isFixedUnitInvestment(form.category);

  const estimatedMaturity = isFdLike && form.interestRate && form.maturityDate
    ? calculateMaturityEstimate({
        category: form.category,
        principal: form.investedAmount || 0,
        monthlyDeposit: form.monthlyDeposit || 0,
        annualRate: form.interestRate,
        startDate: form.startDate || form.investmentDate,
        maturityDate: form.maturityDate,
        compoundingFrequency: form.compoundingFrequency
      })
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    if (!form.name.trim()) {
      setError('Investment name is required.');
      return;
    }

    let payload;
    const baseMeta = {
      id: form.id || undefined,
      name: form.name.trim(),
      category: form.category,
      subCategory: form.category,
      platform: form.platform || 'Other Platforms',
      goalId: form.goalId || '',
      priceSource: 'manual',
      investmentDate: form.investmentDate,
      lastValuationDate: form.currentPrice !== '' ? (form.lastValuationDate || new Date().toISOString().slice(0, 10)) : (form.lastValuationDate || ''),
      realizedPnL: Number(form.realizedPnL) || 0,
      status: form.archived ? 'archived' : (form.status || 'active'),
      archived: Boolean(form.archived),
      notes: form.notes.trim()
    };

    if (isFixed) {
      const invCheck = validateMoney(form.investedAmount, { allowZero: false, label: 'Principal / invested amount' });
      if (!invCheck.valid) {
        setError(invCheck.error);
        return;
      }
      const curCheck = form.currentPrice !== ''
        ? validateMoney(form.currentPrice, { allowZero: true, label: 'Current valuation' })
        : { valid: true, value: null };
      if (!curCheck.valid) {
        setError(curCheck.error);
        return;
      }
      payload = {
        ...baseMeta,
        symbol: '',
        exchange: '',
        institution: form.institution.trim(),
        quantity: 1,
        investedAmount: invCheck.value,
        principalAmount: invCheck.value,
        avgPurchasePrice: invCheck.value,
        purchasePrice: invCheck.value,
        currentPrice: curCheck.value,
        interestRate: form.interestRate ? Number(form.interestRate) : null,
        startDate: form.startDate || form.investmentDate,
        maturityDate: form.maturityDate || '',
        compoundingFrequency: isFdLike ? form.compoundingFrequency : '',
        monthlyDeposit: form.category === 'rd' && form.monthlyDeposit ? fromMinor(toMinor(form.monthlyDeposit)) : null,
        estimatedMaturityValue: estimatedMaturity,
        unitLabel: form.category === 'real_estate' ? form.unitLabel : ''
      };
    } else {
      const qty = Number(form.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        setError('Quantity / units must be greater than zero.');
        return;
      }
      const priceCheck = validateMoney(form.avgPurchasePrice, { allowZero: false, label: isMfLike ? 'Purchase NAV' : 'Average purchase price' });
      if (!priceCheck.valid) {
        setError(priceCheck.error);
        return;
      }
      const curCheck = form.currentPrice !== ''
        ? validateMoney(form.currentPrice, { allowZero: true, label: isMfLike ? 'Current NAV' : 'Current price' })
        : { valid: true, value: null };
      if (!curCheck.valid) {
        setError(curCheck.error);
        return;
      }
      const nextSipDate = isMfLike && (form.investmentType === 'sip' || form.category === 'sip')
        ? computeNextSipDate(form.sipDate, form.sipFrequency)
        : '';

      payload = {
        ...baseMeta,
        symbol: form.symbol.trim().toUpperCase(),
        exchange: isStockLike ? form.exchange.trim().toUpperCase() : (isMfLike ? 'AMFI' : form.exchange.trim()),
        quantity: qty,
        units: qty,
        unitLabel: form.unitLabel || (isStockLike ? 'shares' : isMfLike ? 'units' : 'grams'),
        avgPurchasePrice: priceCheck.value,
        purchasePrice: priceCheck.value,
        purchaseNav: isMfLike ? priceCheck.value : null,
        currentPrice: curCheck.value,
        currentNav: isMfLike ? curCheck.value : null,
        brokerage: form.brokerage ? fromMinor(toMinor(form.brokerage)) : 0,
        feesTotal: form.brokerage ? fromMinor(toMinor(form.brokerage)) : (initialHolding?.feesTotal || 0),
        investedAmount: fromMinor(Math.round(toMinor(priceCheck.value) * qty)),
        investmentType: isMfLike ? (form.category === 'sip' ? 'sip' : form.investmentType) : 'lump_sum',
        fundCategory: isMfLike ? form.fundCategory.trim() : '',
        sipAmount: isMfLike && form.sipAmount ? fromMinor(toMinor(form.sipAmount)) : null,
        sipFrequency: isMfLike ? form.sipFrequency : '',
        sipDate: isMfLike ? Number(form.sipDate) || 1 : null,
        nextSipDate
      };
    }

    setSaving(true);
    try {
      const saved = await onSave(payload);
      // Optional SIP reminder creation (does NOT auto-record investment transaction)
      if (isMfLike && form.createSipReminder && onCreateSipReminder && Number(form.sipAmount) > 0) {
        const nextDue = computeNextSipDate(form.sipDate, form.sipFrequency);
        await onCreateSipReminder({
          title: `SIP: ${payload.name}`,
          category: 'Custom Payment',
          amount: fromMinor(toMinor(form.sipAmount)),
          dueDate: nextDue,
          recurrence: form.sipFrequency || 'monthly',
          status: 'pending',
          investmentId: saved?.id || payload.id || '',
          isSipReminder: true,
          platform: payload.platform,
          description: 'Recurring SIP reminder (record manually once executed).'
        });
      }
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save investment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={form.id ? 'Edit Investment Holding' : 'Add Investment Holding'} maxWidth="640px">
      <form onSubmit={handleSubmit} className="module-form">
        {error && <div className="module-form-error" role="alert">{error}</div>}
        <div className="module-form-grid">
          <div className="module-form-field">
            <label>Asset Type *</label>
            <select className="module-select" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}>
              {INVESTMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div className="module-form-field">
            <label>{isStockLike ? 'Company / ETF Name *' : isMfLike ? 'Fund Name *' : 'Investment Name *'}</label>
            <input className="module-input" placeholder={isStockLike ? 'e.g. TCS, Nifty Bees' : isMfLike ? 'e.g. Parag Parikh Flexi Cap' : 'e.g. SBI 1-Year FD, Digital Gold'} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
          </div>

          <div className="module-form-field">
            <label>Platform (Label Only)</label>
            <select className="module-select" value={form.platform} onChange={(e) => setForm((p) => ({ ...p, platform: e.target.value }))}>
              {platforms.map((pl) => <option key={pl.id} value={pl.name}>{pl.name}</option>)}
            </select>
          </div>

          <div className="module-form-field">
            <label>Link Goal (Optional)</label>
            <select className="module-select" value={form.goalId} onChange={(e) => setForm((p) => ({ ...p, goalId: e.target.value }))}>
              <option value="">No goal linked</option>
              {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>

          {/* Stock / ETF Specific */}
          {isStockLike && (
            <>
              <div className="module-form-field">
                <label>Trading Symbol</label>
                <input className="module-input" placeholder="e.g. TCS, RELIANCE, NIFTYBEES" value={form.symbol} onChange={(e) => setForm((p) => ({ ...p, symbol: e.target.value }))} />
              </div>
              <div className="module-form-field">
                <label>Exchange</label>
                <input className="module-input" placeholder="e.g. NSE, BSE, NASDAQ" value={form.exchange} onChange={(e) => setForm((p) => ({ ...p, exchange: e.target.value }))} />
              </div>
              <div className="module-form-field">
                <label>Brokerage &amp; Charges ({curr})</label>
                <input type="number" step="0.01" min="0" className="module-input" value={form.brokerage} onChange={(e) => setForm((p) => ({ ...p, brokerage: e.target.value }))} />
              </div>
            </>
          )}

          {/* Mutual Fund / SIP Specific */}
          {isMfLike && (
            <>
              <div className="module-form-field">
                <label>Fund Category</label>
                <input className="module-input" placeholder="e.g. Flexi Cap, Index, ELSS" value={form.fundCategory} onChange={(e) => setForm((p) => ({ ...p, fundCategory: e.target.value }))} />
              </div>
              <div className="module-form-field">
                <label>Investment Type</label>
                <select className="module-select" value={form.category === 'sip' ? 'sip' : form.investmentType} onChange={(e) => setForm((p) => ({ ...p, investmentType: e.target.value }))}>
                  <option value="lump_sum">Lump Sum</option>
                  <option value="sip">SIP (Systematic)</option>
                </select>
              </div>
              {(form.investmentType === 'sip' || form.category === 'sip') && (
                <>
                  <div className="module-form-field">
                    <label>SIP Amount ({curr})</label>
                    <input type="number" step="0.01" min="0" className="module-input" value={form.sipAmount} onChange={(e) => setForm((p) => ({ ...p, sipAmount: e.target.value }))} />
                  </div>
                  <div className="module-form-field">
                    <label>SIP Frequency</label>
                    <select className="module-select" value={form.sipFrequency} onChange={(e) => setForm((p) => ({ ...p, sipFrequency: e.target.value }))}>
                      {SIP_FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                  </div>
                  <div className="module-form-field">
                    <label>SIP Day of Month (1-28)</label>
                    <input type="number" min="1" max="28" className="module-input" value={form.sipDate} onChange={(e) => setForm((p) => ({ ...p, sipDate: e.target.value }))} />
                  </div>
                  <div className="module-form-field" style={{ justifyContent: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: 'var(--text-primary)' }}>
                      <input type="checkbox" checked={form.createSipReminder} onChange={(e) => setForm((p) => ({ ...p, createSipReminder: e.target.checked }))} />
                      <BellRing size={14} color="var(--primary)" /> Create SIP reminder (no auto-debit)
                    </label>
                  </div>
                </>
              )}
            </>
          )}

          {/* Non-fixed vs Fixed Quantity / Valuation */}
          {!isFixed ? (
            <>
              <div className="module-form-field">
                <label>{isMfLike ? 'Units Purchased *' : 'Quantity *'}</label>
                <input type="number" step="0.0001" min="0.0001" className="module-input" value={form.quantity} onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))} required />
              </div>
              {!isStockLike && !isMfLike && (
                <div className="module-form-field">
                  <label>Measurement Unit</label>
                  <select className="module-select" value={form.unitLabel} onChange={(e) => setForm((p) => ({ ...p, unitLabel: e.target.value }))}>
                    {ASSET_MEASUREMENT_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              )}
              <div className="module-form-field">
                <label>{isMfLike ? `Purchase NAV (${curr}) *` : `Avg Purchase Price (${curr}) *`}</label>
                <input type="number" step="0.01" min="0.01" className="module-input" value={form.avgPurchasePrice} onChange={(e) => setForm((p) => ({ ...p, avgPurchasePrice: e.target.value }))} required />
              </div>
              <div className="module-form-field">
                <label>{isMfLike ? `Current NAV (${curr}, manual)` : `Current Price (${curr}, manual)`}</label>
                <input type="number" step="0.01" min="0" placeholder="Leave blank if unset" className="module-input" value={form.currentPrice} onChange={(e) => setForm((p) => ({ ...p, currentPrice: e.target.value }))} />
              </div>
            </>
          ) : (
            <>
              <div className="module-form-field">
                <label>Bank / Institution</label>
                <input className="module-input" placeholder="e.g. SBI, HDFC, Post Office" value={form.institution} onChange={(e) => setForm((p) => ({ ...p, institution: e.target.value }))} />
              </div>
              <div className="module-form-field">
                <label>Principal Amount ({curr}) *</label>
                <input type="number" step="0.01" min="0.01" className="module-input" value={form.investedAmount} onChange={(e) => setForm((p) => ({ ...p, investedAmount: e.target.value }))} required />
              </div>
              <div className="module-form-field">
                <label>Current Valuation ({curr}, manual)</label>
                <input type="number" step="0.01" min="0" placeholder="Optional accrued value" className="module-input" value={form.currentPrice} onChange={(e) => setForm((p) => ({ ...p, currentPrice: e.target.value }))} />
              </div>
              {isFdLike && (
                <>
                  {form.category === 'rd' && (
                    <div className="module-form-field">
                      <label>Monthly Deposit ({curr})</label>
                      <input type="number" step="0.01" min="0" className="module-input" value={form.monthlyDeposit} onChange={(e) => setForm((p) => ({ ...p, monthlyDeposit: e.target.value }))} />
                    </div>
                  )}
                  <div className="module-form-field">
                    <label>Interest Rate (% p.a.)</label>
                    <input type="number" step="0.01" min="0" className="module-input" value={form.interestRate} onChange={(e) => setForm((p) => ({ ...p, interestRate: e.target.value }))} />
                  </div>
                  <div className="module-form-field">
                    <label>Compounding Frequency</label>
                    <select className="module-select" value={form.compoundingFrequency} onChange={(e) => setForm((p) => ({ ...p, compoundingFrequency: e.target.value }))}>
                      {COMPOUNDING_FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                  </div>
                  <div className="module-form-field">
                    <label>Start Date</label>
                    <input type="date" className="module-input" value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} />
                  </div>
                  <div className="module-form-field">
                    <label>Maturity Date</label>
                    <input type="date" className="module-input" value={form.maturityDate} onChange={(e) => setForm((p) => ({ ...p, maturityDate: e.target.value }))} />
                  </div>
                  {estimatedMaturity !== null && (
                    <div className="module-form-field full">
                      <div className="module-notice" style={{ padding: '8px 12px' }}>
                        <span>Estimated Maturity Value: <strong>{formatMoney(estimatedMaturity, curr, { mode: 'always' })}</strong></span>
                      </div>
                    </div>
                  )}
                </>
              )}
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
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Investment'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export const InvestmentTradeModal = ({ isOpen, onClose, holding, accounts, curr, onSubmit }) => {
  const [form, setForm] = useState({
    action: 'buy',
    quantity: '',
    pricePerUnit: '',
    amount: '',
    fees: '',
    accountId: '',
    affectBalance: true,
    date: new Date().toISOString().slice(0, 10),
    notes: ''
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !holding) return;
    setError('');
    setForm({
      action: 'buy',
      quantity: isFixedUnitInvestment(holding.category) ? '1' : '',
      pricePerUnit: holding.hasMarketPrice && holding.currentPrice ? String(holding.currentPrice) : String(holding.avgPurchasePrice || ''),
      amount: '',
      fees: '',
      accountId: accounts[0]?.id || '',
      affectBalance: true,
      date: new Date().toISOString().slice(0, 10),
      notes: ''
    });
  }, [isOpen, holding, accounts]);

  if (!holding) return null;
  const isFixed = isFixedUnitInvestment(holding.category);
  const isCashIncomeOrFee = ['dividend', 'interest', 'fee'].includes(form.action);
  const isValuation = form.action === 'valuation_adjustment';
  const isFullWithdrawal = form.action === 'full_withdrawal';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await onSubmit({
        investment: holding,
        action: form.action,
        quantity: isFixed ? 1 : Number(form.quantity),
        pricePerUnit: form.pricePerUnit !== '' ? Number(form.pricePerUnit) : 0,
        amount: form.amount !== '' ? Number(form.amount) : null,
        fees: form.fees !== '' ? Number(form.fees) : 0,
        accountId: isValuation ? '' : form.accountId,
        affectBalance: isValuation ? false : (Boolean(form.accountId) && form.affectBalance),
        date: form.date,
        notes: form.notes
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to record investment transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Record Transaction — ${holding.name}`} maxWidth="560px">
      <form onSubmit={handleSubmit} className="module-form">
        {error && <div className="module-form-error" role="alert">{error}</div>}
        <div className="module-form-grid">
          <div className="module-form-field full">
            <label>Transaction Type</label>
            <select className="module-select" value={form.action} onChange={(e) => setForm((p) => ({ ...p, action: e.target.value }))}>
              {INVESTMENT_TX_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          {!isCashIncomeOrFee && !isValuation && !isFixed && !isFullWithdrawal && (
            <div className="module-form-field">
              <label>Quantity / Units *</label>
              <input type="number" step="0.0001" min="0.0001" className="module-input" value={form.quantity} onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))} required />
            </div>
          )}

          {!isCashIncomeOrFee && (
            <div className="module-form-field">
              <label>{isValuation ? (isFixed ? `New Valuation (${curr}) *` : `New Market Price / NAV (${curr}) *`) : (isFixed ? `Amount (${curr}) *` : `Price per Unit (${curr}) *`)}</label>
              <input type="number" step="0.01" min="0.01" className="module-input" value={form.pricePerUnit} onChange={(e) => setForm((p) => ({ ...p, pricePerUnit: e.target.value }))} required={!isFullWithdrawal && !form.amount} />
            </div>
          )}

          {(isCashIncomeOrFee || isFullWithdrawal) && (
            <div className="module-form-field">
              <label>Total Amount ({curr}) *</label>
              <input type="number" step="0.01" min="0.01" className="module-input" value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} required />
            </div>
          )}

          {!isValuation && !isCashIncomeOrFee && (
            <div className="module-form-field">
              <label>Fees / Brokerage ({curr})</label>
              <input type="number" step="0.01" min="0" className="module-input" value={form.fees} onChange={(e) => setForm((p) => ({ ...p, fees: e.target.value }))} />
            </div>
          )}

          {!isValuation && (
            <>
              <div className="module-form-field">
                <label>{['buy', 'additional', 'fee'].includes(form.action) ? 'Debit From Account' : 'Credit To Account'}</label>
                <select className="module-select" value={form.accountId} onChange={(e) => setForm((p) => ({ ...p, accountId: e.target.value }))}>
                  <option value="">No bank account (Record Only)</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({formatMoney(a.currentBalance, curr)})</option>
                  ))}
                </select>
              </div>
              {form.accountId && (
                <div className="module-form-field full">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: 'var(--text-primary)' }}>
                    <input type="checkbox" checked={form.affectBalance} onChange={(e) => setForm((p) => ({ ...p, affectBalance: e.target.checked }))} />
                    Affect selected account balance (uncheck for Historical / Record Only entry)
                  </label>
                </div>
              )}
            </>
          )}

          <div className="module-form-field">
            <label>Date *</label>
            <input type="date" className="module-input" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} required />
          </div>

          <div className="module-form-field full">
            <label>Notes</label>
            <input className="module-input" placeholder="Optional reference or rationale" value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />
          </div>
        </div>

        <div className="module-form-actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Record Entry'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export const InvestmentGoalModal = ({ isOpen, onClose, initialGoal, holdings, curr, onSave }) => {
  const [form, setForm] = useState({
    id: '',
    name: '',
    category: 'Wealth Creation',
    targetAmount: '',
    targetDate: '',
    linkedInvestmentIds: [],
    color: '#4F46E5',
    notes: ''
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialGoal) {
      setForm({
        ...initialGoal,
        targetAmount: String(initialGoal.targetAmount ?? ''),
        linkedInvestmentIds: Array.isArray(initialGoal.linkedInvestmentIds) ? initialGoal.linkedInvestmentIds : []
      });
    } else {
      setForm({
        id: '',
        name: '',
        category: 'Wealth Creation',
        targetAmount: '',
        targetDate: '',
        linkedInvestmentIds: [],
        color: '#4F46E5',
        notes: ''
      });
    }
  }, [isOpen, initialGoal]);

  const toggleHolding = (id) => {
    setForm((prev) => ({
      ...prev,
      linkedInvestmentIds: prev.linkedInvestmentIds.includes(id)
        ? prev.linkedInvestmentIds.filter((x) => x !== id)
        : [...prev.linkedInvestmentIds, id]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    if (!form.name.trim()) {
      setError('Goal name is required.');
      return;
    }
    const amtCheck = validateMoney(form.targetAmount, { label: 'Target amount' });
    if (!amtCheck.valid) {
      setError(amtCheck.error);
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: form.id || undefined,
        name: form.name.trim(),
        category: form.category,
        targetAmount: amtCheck.value,
        targetDate: form.targetDate || '',
        linkedInvestmentIds: form.linkedInvestmentIds,
        color: form.color,
        status: 'active',
        notes: form.notes.trim()
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save goal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={form.id ? 'Edit Investment Goal' : 'Create Investment Goal'}>
      <form onSubmit={handleSubmit} className="module-form">
        {error && <div className="module-form-error" role="alert">{error}</div>}
        <div className="module-form-grid">
          <div className="module-form-field">
            <label>Goal Name *</label>
            <input className="module-input" placeholder="e.g. Retirement Corpus, Home Down Payment" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
          </div>
          <div className="module-form-field">
            <label>Category</label>
            <select className="module-select" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}>
              {GOAL_PRESETS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="module-form-field">
            <label>Target Amount ({curr}) *</label>
            <input type="number" step="0.01" min="1" className="module-input" value={form.targetAmount} onChange={(e) => setForm((p) => ({ ...p, targetAmount: e.target.value }))} required />
          </div>
          <div className="module-form-field">
            <label>Target Date</label>
            <input type="date" className="module-input" value={form.targetDate} onChange={(e) => setForm((p) => ({ ...p, targetDate: e.target.value }))} />
          </div>
          <div className="module-form-field full">
            <label>Color</label>
            <div className="swatch-row">
              {ACCOUNT_COLORS.slice(0, 7).map((c) => (
                <button key={c} type="button" className={`swatch-btn ${form.color === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setForm((p) => ({ ...p, color: c }))} />
              ))}
            </div>
          </div>
          {holdings.length > 0 && (
            <div className="module-form-field full">
              <label>Link Investments ({form.linkedInvestmentIds.length} selected)</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '150px', overflowY: 'auto', padding: '8px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                {holdings.filter((h) => !h.archived).map((h) => (
                  <label key={h.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', cursor: 'pointer' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <input type="checkbox" checked={form.linkedInvestmentIds.includes(h.id)} onChange={() => toggleHolding(h.id)} />
                      {h.name}
                    </span>
                    <strong>{formatMoney(h.currentValue, curr)}</strong>
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="module-form-field full">
            <label>Notes</label>
            <textarea className="module-textarea" value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />
          </div>
        </div>
        <div className="module-form-actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Goal'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export const PlatformModal = ({ isOpen, onClose, initialPlatform, onSave }) => {
  const [form, setForm] = useState({ id: '', name: '', type: 'Broker', color: '#4F46E5', notes: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setForm(initialPlatform ? { ...initialPlatform } : { id: '', name: '', type: 'Broker', color: '#4F46E5', notes: '' });
  }, [isOpen, initialPlatform]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!form.name.trim()) {
      setError('Platform name is required.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: form.id || undefined,
        name: form.name.trim(),
        type: form.type,
        color: form.color,
        notes: (form.notes || '').trim(),
        active: true,
        isDefault: Boolean(form.isDefault)
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save platform.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={form.id ? 'Edit Platform' : 'Add Investment Platform'} maxWidth="460px">
      <form onSubmit={handleSubmit} className="module-form">
        {error && <div className="module-form-error" role="alert">{error}</div>}
        <div className="module-form-grid">
          <div className="module-form-field">
            <label>Platform Name *</label>
            <input className="module-input" placeholder="e.g. Kuvera, CoinDCX, HDFC Securities" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
          </div>
          <div className="module-form-field">
            <label>Type</label>
            <select className="module-select" value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}>
              <option value="Broker">Broker</option>
              <option value="Wealth App">Wealth App</option>
              <option value="Bank">Bank</option>
              <option value="Crypto Exchange">Crypto Exchange</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="module-form-field full">
            <label>Notes</label>
            <input className="module-input" placeholder="Optional label note" value={form.notes || ''} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />
          </div>
        </div>
        <div className="module-form-actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Platform'}</Button>
        </div>
      </form>
    </Modal>
  );
};

