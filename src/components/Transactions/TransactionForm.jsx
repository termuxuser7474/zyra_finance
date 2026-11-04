import React, { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { 
  ArrowDownRight, 
  ArrowUpRight, 
  Users, 
  Clock
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import './TransactionForm.css';

const EXPENSE_CATEGORIES = [
  { value: 'Food', label: 'Food & Dining' },
  { value: 'Travel', label: 'Travel & Transport' },
  { value: 'Shopping', label: 'Shopping' },
  { value: 'Bills', label: 'Bills & Utilities' },
  { value: 'Health', label: 'Health & Medical' },
  { value: 'Entertainment', label: 'Entertainment' },
  { value: 'Other', label: 'Other Expense' }
];

const INCOME_CATEGORIES = [
  { value: 'Salary', label: 'Salary & Wages' },
  { value: 'Investment', label: 'Investments & Dividends' },
  { value: 'Freelance', label: 'Freelance & Projects' },
  { value: 'Business', label: 'Business Income' },
  { value: 'Gift', label: 'Gifts & Grants' },
  { value: 'Other', label: 'Other Income' }
];

const EXPENSE_PAYMENT_MODES = ['UPI', 'Credit Card', 'Debit Card', 'Cash', 'Net Banking', 'Mixed/Multiple'];
const INCOME_PAYMENT_MODES = ['Net Banking', 'UPI', 'Cash', 'Cheque', 'Direct Transfer', 'Other'];

const APPS = ['None', 'Google Pay', 'PhonePe', 'Paytm', 'Amazon Pay', 'Other', 'Mixed/Multiple'];
const NATURES = ['Online', 'Offline', 'Mixed'];
const FOR_WHOM = ['Self', 'Friend', 'Family', 'Other'];

const recalculateOwes = (amount, totalPeople, isFullDebt, existingOwes = []) => {
  const numAmount = Number(amount) || 0;
  if (numAmount <= 0) return existingOwes;

  if (isFullDebt) {
    return [{
      name: existingOwes[0]?.name || '',
      amount: numAmount,
      settled: existingOwes[0]?.settled || false
    }];
  }

  const peopleCount = Math.max(2, Number(totalPeople) || 2);
  const splitAmt = Number((numAmount / peopleCount).toFixed(2));

  return Array.from({ length: peopleCount - 1 }).map((_, i) => ({
    name: existingOwes[i]?.name || `Person ${i + 1}`,
    amount: splitAmt,
    settled: existingOwes[i]?.settled || false
  }));
};

const TransactionForm = ({ onSave, onCancel, initialData = null, onTypeChange }) => {
  const { settings } = useFinance();
  const currSymbol = settings?.currency || '₹';

  const [formData, setFormData] = useState(() => {
    if (initialData) {
      return {
        amount: initialData.amount || '',
        type: initialData.type || 'Debit',
        date: initialData.date ? new Date(initialData.date).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
        includeTime: initialData.includeTime !== false,
        category: initialData.category || (initialData.type === 'Credit' ? 'Salary' : 'Food'),
        subCategory: initialData.subCategory || '',
        paymentMode: initialData.paymentMode || (initialData.type === 'Credit' ? 'Net Banking' : 'UPI'),
        appUsed: initialData.appUsed || (initialData.type === 'Credit' ? 'None' : 'Google Pay'),
        transactionNature: initialData.transactionNature || 'Online',
        mixedSplit: initialData.mixedSplit || { online: '', offline: '' },
        description: initialData.description || '',
        forWhom: initialData.forWhom || 'Self',
        split: initialData.split || {
          enabled: false,
          isFullDebt: false,
          totalPeople: 2,
          paidBy: 'You',
          owes: []
        }
      };
    }
    return {
      amount: '',
      type: 'Debit',
      date: new Date().toISOString().slice(0, 16),
      includeTime: false,
      category: 'Food',
      subCategory: '',
      paymentMode: 'UPI',
      appUsed: 'Google Pay',
      transactionNature: 'Online',
      mixedSplit: { online: '', offline: '' },
      description: '',
      forWhom: 'Self',
      split: {
        enabled: false,
        isFullDebt: false,
        totalPeople: 2,
        paidBy: 'You',
        owes: []
      }
    };
  });

  const [errors, setErrors] = useState({});

  const activeCategories = formData.type === 'Credit' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const activePaymentModes = formData.type === 'Credit' ? INCOME_PAYMENT_MODES : EXPENSE_PAYMENT_MODES;

  const handleTypeSwitch = (newType) => {
    if (formData.type === newType) return;

    setFormData(prev => {
      const updated = { ...prev, type: newType };

      if (newType === 'Credit') {
        const isCurrentIncomeCat = INCOME_CATEGORIES.some(c => c.value === prev.category);
        if (!isCurrentIncomeCat) updated.category = 'Salary';

        if (prev.paymentMode === 'Credit Card' || prev.paymentMode === 'Debit Card') {
          updated.paymentMode = 'Net Banking';
        }
        updated.split = { ...prev.split, enabled: false };
      } else {
        const isCurrentExpenseCat = EXPENSE_CATEGORIES.some(c => c.value === prev.category);
        if (!isCurrentExpenseCat) updated.category = 'Food';
      }

      return updated;
    });

    onTypeChange?.(newType);
  };

  const handleChange = (field, value) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };

      if (field === 'amount' && prev.split.enabled) {
        updated.split = {
          ...prev.split,
          owes: recalculateOwes(value, prev.split.totalPeople, prev.split.isFullDebt, prev.split.owes)
        };
      }

      if (field === 'paymentMode' && value === 'Cash') {
        updated.transactionNature = 'Offline';
        updated.appUsed = 'None';
      }

      return updated;
    });

    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const handleSplitToggle = (enabled) => {
    setFormData(prev => {
      const owes = enabled 
        ? recalculateOwes(prev.amount, prev.split.totalPeople, prev.split.isFullDebt, prev.split.owes)
        : [];
      return {
        ...prev,
        split: { ...prev.split, enabled, owes }
      };
    });
  };

  const handleSplitModeChange = (isFullDebt) => {
    setFormData(prev => ({
      ...prev,
      split: {
        ...prev.split,
        isFullDebt,
        owes: recalculateOwes(prev.amount, prev.split.totalPeople, isFullDebt, prev.split.owes)
      }
    }));
  };

  const handleTotalPeopleChange = (val) => {
    const totalPeople = parseInt(val, 10) || 2;
    setFormData(prev => ({
      ...prev,
      split: {
        ...prev.split,
        totalPeople,
        owes: recalculateOwes(prev.amount, totalPeople, prev.split.isFullDebt, prev.split.owes)
      }
    }));
  };

  const handleOwesChange = (index, field, value) => {
    setFormData(prev => {
      const newOwes = [...prev.split.owes];
      newOwes[index] = { 
        ...newOwes[index], 
        [field]: field === 'amount' ? (Number(value) || 0) : value 
      };
      return {
        ...prev,
        split: { ...prev.split, owes: newOwes }
      };
    });
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.amount || Number(formData.amount) <= 0) {
      newErrors.amount = "Please enter a valid amount greater than 0";
    }
    if (!formData.description?.trim()) {
      newErrors.description = "Please provide a description or reference name";
    }
    
    if (formData.transactionNature === 'Mixed' && formData.paymentMode !== 'Cash') {
      const onlineAmt = Number(formData.mixedSplit.online) || 0;
      const offlineAmt = Number(formData.mixedSplit.offline) || 0;
      const total = Number(formData.amount) || 0;
      if (Math.abs((onlineAmt + offlineAmt) - total) > 0.05) {
        newErrors.mixedSplit = `Online (${onlineAmt}) & offline (${offlineAmt}) must sum to total amount (${total})`;
      }
    }
    
    if (formData.type === 'Debit' && formData.split.enabled) {
      if (!formData.split.isFullDebt && formData.split.totalPeople < 2) {
        newErrors.totalPeople = "Need at least 2 people to split";
      }
      if (formData.split.isFullDebt && !formData.split.owes[0]?.name?.trim()) {
        newErrors.splitName = "Please enter the name of the borrower";
      }
      
      const totalSplit = formData.split.owes.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
      const userShare = Number(formData.amount) - totalSplit;
      
      if (userShare < -0.05) {
        newErrors.splitAmounts = "Split amounts exceed the total transaction amount";
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      ...formData,
      id: initialData?.id || uuidv4(),
      transactionNumber: initialData?.transactionNumber || `TX-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
      amount: Number(formData.amount),
      date: new Date(formData.date).toISOString(),
      createdAt: initialData?.createdAt || Date.now()
    };
    
    if (payload.transactionNature === 'Mixed' && payload.paymentMode !== 'Cash') {
      payload.mixedSplit = {
        online: Number(payload.mixedSplit.online) || 0,
        offline: Number(payload.mixedSplit.offline) || 0
      };
    } else {
      delete payload.mixedSplit;
    }

    onSave(payload);
  };

  return (
    <form className="transaction-form" onSubmit={handleSubmit}>
      {initialData?.transactionNumber && (
        <div className="reference-badge-row">
          <span className="ref-title">Transaction ID:</span>
          <span className="ref-code">{initialData.transactionNumber}</span>
        </div>
      )}

      {/* Modern Segmented Tab Switcher */}
      <div className="form-type-tabs">
        <button 
          type="button" 
          className={`form-type-tab debit ${formData.type === 'Debit' ? 'active' : ''}`}
          onClick={() => handleTypeSwitch('Debit')}
        >
          <ArrowDownRight size={17} />
          <span>Add Expense</span>
        </button>
        <button 
          type="button" 
          className={`form-type-tab credit ${formData.type === 'Credit' ? 'active' : ''}`}
          onClick={() => handleTypeSwitch('Credit')}
        >
          <ArrowUpRight size={17} />
          <span>Add Income</span>
        </button>
      </div>

      {/* Hero Amount Input Card */}
      <div className={`amount-hero-card ${formData.type === 'Debit' ? 'debit' : 'credit'}`}>
        <div className="amount-label-row">
          <span className="amount-label">
            {formData.type === 'Debit' ? 'Expense Amount' : 'Income Amount'}
          </span>
          <span className={`amount-type-tag ${formData.type === 'Debit' ? 'debit' : 'credit'}`}>
            {formData.type === 'Debit' ? 'Outgoing' : 'Incoming'}
          </span>
        </div>
        <div className="amount-input-box">
          <span className="currency-symbol">{currSymbol}</span>
          <input
            type="number"
            step="any"
            autoFocus
            className="amount-number-input"
            placeholder="0.00"
            value={formData.amount}
            onChange={e => handleChange('amount', e.target.value)}
            onWheel={e => e.target.blur()}
          />
        </div>
        {errors.amount && <span className="field-error-msg center">{errors.amount}</span>}
      </div>

      {/* Form Fields Grid */}
      <div className="form-fields-grid">
        {/* Row 1: Date & Time + Category */}
        <div className="form-grid-row">
          <div className="form-col">
            <div className="col-label-bar">
              <label className="ui-label">
                Date {formData.includeTime ? '& Time' : ''}
              </label>
              <label className="time-checkbox-toggle">
                <input 
                  type="checkbox" 
                  checked={formData.includeTime} 
                  onChange={(e) => handleChange('includeTime', e.target.checked)}
                />
                <Clock size={12} />
                <span>Time</span>
              </label>
            </div>
            <input 
              type={formData.includeTime ? "datetime-local" : "date"} 
              className="ui-input"
              value={formData.includeTime ? formData.date.slice(0, 16) : formData.date.slice(0, 10)} 
              onChange={e => {
                let val = e.target.value;
                if (!formData.includeTime && val.length === 10) {
                  val = `${val}T00:00`;
                }
                handleChange('date', val);
              }} 
            />
          </div>

          <div className="form-col">
            <div className="col-label-bar">
              <label className="ui-label">Category</label>
            </div>
            <select 
              className="ui-input ui-select"
              value={formData.category} 
              onChange={e => handleChange('category', e.target.value)}
            >
              {activeCategories.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Sub-category + Payment Mode */}
        <div className="form-grid-row">
          <div className="form-col">
            <div className="col-label-bar">
              <label className="ui-label">
                Sub-category <span className="optional-tag">(Optional)</span>
              </label>
            </div>
            <input 
              type="text"
              className="ui-input"
              placeholder={formData.type === 'Debit' ? "e.g. Groceries, Dinner, Fuel" : "e.g. Performance Bonus, Dividends"}
              value={formData.subCategory} 
              onChange={e => handleChange('subCategory', e.target.value)}
            />
          </div>

          <div className="form-col">
            <div className="col-label-bar">
              <label className="ui-label">Payment Mode</label>
            </div>
            <select 
              className="ui-input ui-select"
              value={formData.paymentMode} 
              onChange={e => handleChange('paymentMode', e.target.value)}
            >
              {activePaymentModes.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 3: App Used + Transaction Nature */}
        <div className="form-grid-row">
          <div className="form-col">
            <div className="col-label-bar">
              <label className="ui-label">App / Service</label>
            </div>
            <select 
              className="ui-input ui-select"
              value={formData.appUsed} 
              onChange={e => handleChange('appUsed', e.target.value)}
              disabled={formData.paymentMode === 'Cash'}
            >
              {APPS.map(a => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          <div className="form-col">
            <div className="col-label-bar">
              <label className="ui-label">Transaction Nature</label>
            </div>
            <select 
              className="ui-input ui-select"
              value={formData.transactionNature} 
              onChange={e => handleChange('transactionNature', e.target.value)}
              disabled={formData.paymentMode === 'Cash'}
            >
              {NATURES.map(n => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Mixed Split Breakdown (if Mixed) */}
        {formData.transactionNature === 'Mixed' && formData.paymentMode !== 'Cash' && (
          <div className="mixed-split-card">
            <span className="mixed-split-title">Specify Online & Offline Shares</span>
            <div className="form-grid-row">
              <div className="form-col">
                <div className="col-label-bar">
                  <label className="ui-label">Online Amount ({currSymbol})</label>
                </div>
                <input 
                  type="number"
                  className="ui-input"
                  placeholder="0.00"
                  value={formData.mixedSplit.online}
                  onChange={e => handleChange('mixedSplit', { ...formData.mixedSplit, online: e.target.value })}
                />
              </div>
              <div className="form-col">
                <div className="col-label-bar">
                  <label className="ui-label">Offline Amount ({currSymbol})</label>
                </div>
                <input 
                  type="number"
                  className="ui-input"
                  placeholder="0.00"
                  value={formData.mixedSplit.offline}
                  onChange={e => handleChange('mixedSplit', { ...formData.mixedSplit, offline: e.target.value })}
                />
              </div>
            </div>
            {errors.mixedSplit && <span className="field-error-msg">{errors.mixedSplit}</span>}
          </div>
        )}

        {/* Row 4: Description */}
        <div className="form-col full-width">
          <div className="col-label-bar">
            <label className="ui-label">
              Description <span className="required-mark">*</span>
            </label>
          </div>
          <input 
            type="text"
            className={`ui-input ${errors.description ? 'has-error' : ''}`}
            placeholder={formData.type === 'Debit' ? "e.g. Dinner with team at Smoke House Deli" : "e.g. Monthly salary from TechCorp"}
            value={formData.description}
            onChange={e => handleChange('description', e.target.value)}
          />
          {errors.description && <span className="field-error-msg">{errors.description}</span>}
        </div>

        {/* Row 5: Expense For (Debit only) */}
        {formData.type === 'Debit' && (
          <div className="form-col full-width">
            <div className="col-label-bar">
              <label className="ui-label">Expense For</label>
            </div>
            <div className="for-whom-chips">
              {FOR_WHOM.map(person => (
                <button
                  key={person}
                  type="button"
                  className={`chip-btn ${formData.forWhom === person ? 'active' : ''}`}
                  onClick={() => handleChange('forWhom', person)}
                >
                  {person}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Split Bill Section (Debit only) */}
        {formData.type === 'Debit' && (
          <div className={`split-section-card ${formData.split.enabled ? 'expanded' : ''}`}>
            <div className="split-header-row">
              <div className="split-title-group">
                <div className="split-icon-badge">
                  <Users size={16} />
                </div>
                <div>
                  <h5 className="split-heading">Split Bill or Lend Money</h5>
                  <p className="split-desc">Track who owes you and keep balances clear</p>
                </div>
              </div>
              <label className="switch">
                <input 
                  type="checkbox" 
                  checked={formData.split.enabled}
                  onChange={e => handleSplitToggle(e.target.checked)}
                />
                <span className="slider round"></span>
              </label>
            </div>

            {formData.split.enabled && (
              <div className="split-expanded-content">
                <div className="split-pills-selector">
                  <button
                    type="button"
                    className={`split-pill ${!formData.split.isFullDebt ? 'active' : ''}`}
                    onClick={() => handleSplitModeChange(false)}
                  >
                    Split Evenly (Share Bill)
                  </button>
                  <button
                    type="button"
                    className={`split-pill ${formData.split.isFullDebt ? 'active' : ''}`}
                    onClick={() => handleSplitModeChange(true)}
                  >
                    Full Debt (Lent Total)
                  </button>
                </div>

                {!formData.split.isFullDebt ? (
                  <div className="split-fields">
                    <div className="form-grid-row">
                      <div className="form-col">
                        <div className="col-label-bar">
                          <label className="ui-label">Total People (Incl. You)</label>
                        </div>
                        <input
                          type="number"
                          min="2"
                          className="ui-input"
                          value={formData.split.totalPeople}
                          onChange={e => handleTotalPeopleChange(e.target.value)}
                        />
                        {errors.totalPeople && <span className="field-error-msg">{errors.totalPeople}</span>}
                      </div>
                      <div className="form-col">
                        <div className="col-label-bar">
                          <label className="ui-label">Paid By</label>
                        </div>
                        <input
                          type="text"
                          className="ui-input"
                          value={formData.split.paidBy}
                          onChange={e => setFormData(p => ({ ...p, split: { ...p.split, paidBy: e.target.value } }))}
                        />
                      </div>
                    </div>

                    <div className="borrowers-container">
                      <span className="borrowers-heading">Individual Borrower Shares</span>
                      <div className="borrowers-list">
                        {formData.split.owes.map((owe, idx) => (
                          <div key={idx} className="borrower-row">
                            <input 
                              type="text"
                              placeholder={`Friend ${idx + 1} Name`}
                              className="ui-input"
                              value={owe.name}
                              onChange={e => handleOwesChange(idx, 'name', e.target.value)}
                            />
                            <div className="borrower-amount-wrap">
                              <span className="curr-tag">{currSymbol}</span>
                              <input 
                                type="number"
                                placeholder="Amount"
                                className="ui-input"
                                value={owe.amount}
                                onChange={e => handleOwesChange(idx, 'amount', e.target.value)}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      {errors.splitAmounts && <span className="field-error-msg">{errors.splitAmounts}</span>}
                    </div>
                  </div>
                ) : (
                  <div className="split-fields">
                    <div className="form-grid-row">
                      <div className="form-col">
                        <div className="col-label-bar">
                          <label className="ui-label">Lent To (Person Name)</label>
                        </div>
                        <input 
                          type="text"
                          placeholder="e.g. Rahul Sharma"
                          className="ui-input"
                          value={formData.split.owes[0]?.name || ''}
                          onChange={e => handleOwesChange(0, 'name', e.target.value)}
                        />
                        {errors.splitName && <span className="field-error-msg">{errors.splitName}</span>}
                      </div>
                      <div className="form-col">
                        <div className="col-label-bar">
                          <label className="ui-label">Amount Lent ({currSymbol})</label>
                        </div>
                        <input 
                          type="number"
                          disabled
                          className="ui-input disabled"
                          value={formData.split.owes[0]?.amount || ''}
                        />
                        <small className="field-hint">Auto-linked to transaction amount</small>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Form Action Buttons Footer */}
      <div className="form-actions-footer">
        <button type="button" className="btn-cancel" onClick={onCancel}>
          Cancel
        </button>
        <button 
          type="submit" 
          className={`btn-submit ${formData.type === 'Debit' ? 'debit' : 'credit'}`}
        >
          {initialData?.id ? 'Update Transaction' : (formData.type === 'Debit' ? 'Save Expense' : 'Save Income')}
        </button>
      </div>
    </form>
  );
};

export default TransactionForm;
