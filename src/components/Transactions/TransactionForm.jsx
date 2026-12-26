import React, { useState, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowLeftRight,
  Users,
  Clock,
  Landmark,
  CreditCard,
  Gift,
  Wallet
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { validateMoney, splitEvenly, fromMinor, toMinor, formatMoney } from '../../utils/money';
import { DEFAULT_CASH_ACCOUNT_ID } from '../../utils/financeEngine';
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

const FOR_WHOM = ['Self', 'Friend', 'Family', 'Other'];
const NATURES = ['Online', 'Offline', 'Mixed'];

const recalculateOwes = (amount, totalPeople, isFullDebt, existingOwes = []) => {
  const numAmount = fromMinor(toMinor(amount));
  if (numAmount <= 0) return existingOwes;

  if (isFullDebt) {
    return [{
      name: existingOwes[0]?.name || '',
      amount: numAmount,
      settled: existingOwes[0]?.settled || false
    }];
  }

  const peopleCount = Math.max(2, Number(totalPeople) || 2);
  const shares = splitEvenly(numAmount, peopleCount);

  // Assign user's share as index 0, remaining shares to friends
  return shares.slice(1).map((share, i) => ({
    name: existingOwes[i]?.name || `Person ${i + 1}`,
    amount: share,
    settled: existingOwes[i]?.settled || false
  }));
};

const toLocalDateTimeInput = (value) => {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return toLocalDateTimeInput(null);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const TransactionForm = ({ onSave, onCancel, initialData = null, onTypeChange }) => {
  const { settings, accountSummary, creditCardSummary, giftCardSummary, paymentApps } = useFinance();
  const currSymbol = settings?.currency || '₹';

  const bankAccounts = accountSummary?.bankAccounts || [];
  const allAccounts = accountSummary?.accounts || [];
  const activeCards = (creditCardSummary?.cards || []).filter((c) => c.active !== false);
  const activeGiftCards = (giftCardSummary?.giftCards || []).filter((g) => g.status !== 'expired');
  const activeApps = (paymentApps || []).filter((p) => p.active !== false);

  const inferInitialInstrument = () => {
    if (initialData?.paymentInstrument) return initialData.paymentInstrument;
    if (initialData?.giftCardId) return 'gift_card';
    if (initialData?.creditCardId || initialData?.paymentMode === 'Credit Card') return 'credit_card';
    if (initialData?.paymentMode === 'Cash' || initialData?.accountId === DEFAULT_CASH_ACCOUNT_ID) return 'cash';
    if (initialData?.paymentMode === 'BNPL') return 'bnpl';
    return 'bank';
  };

  const [formData, setFormData] = useState(() => {
    const type = initialData?.type || 'Debit';
    const txKind = initialData?.txKind || (type === 'Credit' ? 'income' : 'expense');
    const instrument = inferInitialInstrument();
    const isEditing = Boolean(initialData?.id);
    return {
      amount: initialData?.amount !== undefined ? String(initialData.amount) : '',
      type,
      txKind,
      paymentInstrument: instrument,
      // When editing a legacy/unassigned transaction, preserve empty accountId instead of auto-assigning
      accountId: isEditing
        ? (initialData?.accountId || (instrument === 'cash' ? DEFAULT_CASH_ACCOUNT_ID : ''))
        : (initialData?.accountId || (instrument === 'cash' ? DEFAULT_CASH_ACCOUNT_ID : (bankAccounts[0]?.id || ''))),
      fromAccountId: initialData?.fromAccountId || bankAccounts[0]?.id || '',
      toAccountId: initialData?.toAccountId || allAccounts.find((a) => a.id !== bankAccounts[0]?.id)?.id || DEFAULT_CASH_ACCOUNT_ID,
      paymentAppId: initialData?.paymentAppId || '',
      creditCardId: initialData?.creditCardId || activeCards[0]?.id || '',
      giftCardId: initialData?.giftCardId || activeGiftCards[0]?.id || '',
      merchant: initialData?.merchant || '',
      dueDate: initialData?.dueDate || '',
      bnplProvider: initialData?.bnplProvider || '',
      bnplSettled: Boolean(initialData?.bnplSettled),
      date: toLocalDateTimeInput(initialData?.date),
      includeTime: Boolean(initialData?.includeTime),
      category: initialData?.category || (type === 'Credit' ? 'Salary' : 'Food'),
      subCategory: initialData?.subCategory || '',
      paymentMode: initialData?.paymentMode || (type === 'Credit' ? 'Net Banking' : 'UPI'),
      appUsed: initialData?.appUsed || 'None',
      transactionNature: initialData?.transactionNature || (instrument === 'cash' ? 'Offline' : 'Online'),
      mixedSplit: initialData?.mixedSplit || { online: '', offline: '' },
      description: initialData?.description || '',
      forWhom: initialData?.forWhom || 'Self',
      split: initialData?.split || {
        enabled: false,
        isFullDebt: false,
        totalPeople: 2,
        paidBy: 'You',
        owes: []
      }
    };
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isTransfer = formData.txKind === 'transfer';
  const isIncome = formData.txKind === 'income';
  const isExpense = !isTransfer && !isIncome;

  const selectedCard = useMemo(
    () => activeCards.find((c) => c.id === formData.creditCardId),
    [activeCards, formData.creditCardId]
  );
  const selectedGiftCard = useMemo(
    () => activeGiftCards.find((g) => g.id === formData.giftCardId),
    [activeGiftCards, formData.giftCardId]
  );

  const handleModeSwitch = (mode) => {
    setErrorMsg('');
    if (mode === 'income') {
      const nextInstrument = formData.paymentInstrument === 'cash' ? 'cash' : 'bank';
      setFormData((prev) => ({
        ...prev,
        type: 'Credit',
        txKind: 'income',
        paymentInstrument: nextInstrument,
        category: INCOME_CATEGORIES.some((c) => c.value === prev.category) ? prev.category : 'Salary',
        paymentMode: nextInstrument === 'cash' ? 'Cash' : 'Net Banking',
        split: { ...prev.split, enabled: false }
      }));
      if (onTypeChange) onTypeChange('Credit');
    } else if (mode === 'expense') {
      setFormData((prev) => ({
        ...prev,
        type: 'Debit',
        txKind: 'expense',
        category: EXPENSE_CATEGORIES.some((c) => c.value === prev.category) ? prev.category : 'Food'
      }));
      if (onTypeChange) onTypeChange('Debit');
    } else if (mode === 'transfer') {
      setFormData((prev) => ({
        ...prev,
        type: 'Debit',
        txKind: 'transfer',
        category: 'Other',
        subCategory: 'Internal Transfer',
        split: { ...prev.split, enabled: false }
      }));
    }
  };

  const handleInstrumentChange = (instrument) => {
    setErrorMsg('');
    setFormData((prev) => {
      const next = { ...prev, paymentInstrument: instrument };
      if (instrument === 'cash') {
        next.accountId = DEFAULT_CASH_ACCOUNT_ID;
        next.paymentMode = 'Cash';
        next.transactionNature = 'Offline';
        next.paymentAppId = '';
        next.appUsed = 'None';
      } else if (instrument === 'bank') {
        next.accountId = prev.accountId && prev.accountId !== DEFAULT_CASH_ACCOUNT_ID ? prev.accountId : (bankAccounts[0]?.id || '');
        next.paymentMode = isIncome ? 'Net Banking' : 'UPI';
        next.transactionNature = 'Online';
      } else if (instrument === 'credit_card') {
        next.paymentMode = 'Credit Card';
        next.transactionNature = 'Online';
        next.paymentAppId = '';
        next.appUsed = 'None';
        if (!prev.creditCardId && activeCards[0]) next.creditCardId = activeCards[0].id;
      } else if (instrument === 'gift_card') {
        next.paymentMode = 'Gift Card';
        next.transactionNature = 'Online';
        next.paymentAppId = '';
        if (!prev.giftCardId && activeGiftCards[0]) next.giftCardId = activeGiftCards[0].id;
      } else if (instrument === 'bnpl') {
        next.paymentMode = 'BNPL';
        next.transactionNature = 'Online';
        next.paymentAppId = '';
      }
      return next;
    });
  };

  const handlePaymentAppChange = (appId) => {
    const app = activeApps.find((a) => a.id === appId);
    setFormData((prev) => ({
      ...prev,
      paymentAppId: appId,
      appUsed: app ? app.appName : 'None',
      paymentMode: app ? 'UPI' : prev.paymentMode,
      accountId: app?.linkedAccountId || prev.accountId
    }));
  };

  const handleChange = (field, value) => {
    setErrorMsg('');
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'amount' && next.split.enabled) {
        next.split = {
          ...next.split,
          owes: recalculateOwes(value, next.split.totalPeople, next.split.isFullDebt, next.split.owes)
        };
      }
      return next;
    });
  };

  const handleSplitToggle = (enabled) => {
    setFormData((prev) => ({
      ...prev,
      split: {
        ...prev.split,
        enabled,
        owes: enabled ? recalculateOwes(prev.amount, prev.split.totalPeople, prev.split.isFullDebt, prev.split.owes) : []
      }
    }));
  };

  const handleOweChange = (index, field, value) => {
    setFormData((prev) => {
      const newOwes = [...prev.split.owes];
      newOwes[index] = {
        ...newOwes[index],
        [field]: field === 'amount' ? value : value
      };
      return { ...prev, split: { ...prev.split, owes: newOwes } };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const amtCheck = validateMoney(formData.amount, { label: 'Amount' });
    if (!amtCheck.valid) {
      setErrorMsg(amtCheck.error);
      return;
    }

    if (!isTransfer && formData.transactionNature === 'Mixed') {
      const onlineMinor = toMinor(formData.mixedSplit.online);
      const offlineMinor = toMinor(formData.mixedSplit.offline);
      if (onlineMinor < 0 || offlineMinor < 0) {
        setErrorMsg('Mixed split portions cannot be negative.');
        return;
      }
      if (onlineMinor + offlineMinor !== amtCheck.minor) {
        setErrorMsg(`Online + Offline portions must equal ${formatMoney(amtCheck.value, currSymbol, { mode: 'always' })}.`);
        return;
      }
    }

    if (isExpense && formData.split.enabled) {
      for (const owe of formData.split.owes) {
        if (toMinor(owe.amount) < 0) {
          setErrorMsg('Split borrower shares cannot be negative.');
          return;
        }
      }
    }

    if (isTransfer) {
      if (!formData.fromAccountId || !formData.toAccountId) {
        setErrorMsg('Please select both source and destination accounts.');
        return;
      }
      if (formData.fromAccountId === formData.toAccountId) {
        setErrorMsg('Source and destination accounts must be different.');
        return;
      }
    }

    if (isExpense && formData.paymentInstrument === 'credit_card' && !formData.creditCardId) {
      setErrorMsg('Please select a credit card or add one in the Credit Cards module.');
      return;
    }

    if (isExpense && formData.paymentInstrument === 'gift_card') {
      if (!formData.giftCardId) {
        setErrorMsg('Please select a gift card.');
        return;
      }
      const isEditingSameCard = initialData?.giftCardId === formData.giftCardId && initialData?.id;
      const available = (selectedGiftCard?.remainingBalance || 0) + (isEditingSameCard ? Number(initialData.amount) : 0);
      if (toMinor(amtCheck.value) > toMinor(available)) {
        setErrorMsg(`Insufficient gift card balance. Available: ${formatMoney(available, currSymbol, { mode: 'always' })}`);
        return;
      }
    }

    const finalTxKind = isTransfer
      ? 'transfer'
      : isIncome
        ? 'income'
        : formData.paymentInstrument === 'gift_card'
          ? 'gift_card_spend'
          : 'expense';

    const fromAcc = allAccounts.find((a) => a.id === formData.fromAccountId);
    const toAcc = allAccounts.find((a) => a.id === formData.toAccountId);

    const payload = {
      id: initialData?.id || uuidv4(),
      transactionNumber: initialData?.transactionNumber || `${isTransfer ? 'TR' : formData.paymentInstrument === 'gift_card' ? 'GC' : 'TX'}-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
      createdAt: initialData?.createdAt || Date.now(),
      amount: amtCheck.value,
      type: isIncome ? 'Credit' : 'Debit',
      txKind: finalTxKind,
      paymentInstrument: formData.paymentInstrument,
      category: formData.category,
      subCategory: formData.subCategory || (isTransfer ? 'Internal Transfer' : ''),
      date: new Date(formData.date).toISOString(),
      includeTime: formData.includeTime,
      paymentMode: formData.paymentMode,
      appUsed: formData.appUsed || 'None',
      paymentAppId: formData.paymentInstrument === 'bank' ? (formData.paymentAppId || '') : '',
      transactionNature: formData.transactionNature,
      mixedSplit: formData.transactionNature === 'Mixed'
        ? {
            online: fromMinor(toMinor(formData.mixedSplit.online)),
            offline: fromMinor(toMinor(formData.mixedSplit.offline))
          }
        : undefined,
      description: formData.description.trim() || (
        isTransfer
          ? `Transfer: ${fromAcc?.name || 'Account'} → ${toAcc?.name || 'Account'}`
          : `${formData.category} ${isIncome ? 'Income' : 'Expense'}`
      ),
      forWhom: formData.forWhom,
      merchant: formData.merchant.trim() || '',
      dueDate: formData.dueDate || '',
      bnplProvider: formData.paymentInstrument === 'bnpl' ? (formData.bnplProvider.trim() || 'BNPL') : '',
      bnplSettled: formData.paymentInstrument === 'bnpl' ? Boolean(formData.bnplSettled) : false,
      accountId: (!isTransfer && (formData.paymentInstrument === 'bank' || formData.paymentInstrument === 'cash'))
        ? (formData.paymentInstrument === 'cash' ? DEFAULT_CASH_ACCOUNT_ID : (formData.accountId || ''))
        : '',
      fromAccountId: isTransfer ? formData.fromAccountId : '',
      toAccountId: isTransfer ? formData.toAccountId : '',
      creditCardId: (isExpense && formData.paymentInstrument === 'credit_card') ? formData.creditCardId : '',
      giftCardId: (isExpense && formData.paymentInstrument === 'gift_card') ? formData.giftCardId : '',
      split: (isExpense && formData.split.enabled)
        ? {
            ...formData.split,
            owes: formData.split.owes.map((o) => ({
              ...o,
              amount: fromMinor(toMinor(o.amount))
            }))
          }
        : { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    };

    setSubmitting(true);
    try {
      await onSave(payload);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <form onSubmit={handleSubmit} className="tx-modern-form">
      {/* Segmented Mode Toggle */}
      <div className="tx-type-switcher" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <button
          type="button"
          className={`type-switch-btn ${isExpense ? 'active debit' : ''}`}
          onClick={() => handleModeSwitch('expense')}
        >
          <ArrowUpRight size={15} />
          <span>Expense</span>
        </button>
        <button
          type="button"
          className={`type-switch-btn ${isIncome ? 'active credit' : ''}`}
          onClick={() => handleModeSwitch('income')}
        >
          <ArrowDownRight size={15} />
          <span>Income</span>
        </button>
        <button
          type="button"
          className={`type-switch-btn ${isTransfer ? 'active' : ''}`}
          style={isTransfer ? { background: 'var(--primary)', color: '#fff' } : undefined}
          onClick={() => handleModeSwitch('transfer')}
        >
          <ArrowLeftRight size={15} />
          <span>Transfer</span>
        </button>
      </div>

      {/* Hero Decimal Amount Input */}
      <div className="tx-hero-amount-wrap">
        <span className="tx-currency-prefix">{currSymbol}</span>
        <input
          type="number"
          step="0.01"
          min="0.01"
          inputMode="decimal"
          enterKeyHint="next"
          placeholder="0.00"
          className="tx-hero-amount-input"
          value={formData.amount}
          onChange={(e) => handleChange('amount', e.target.value)}
          onWheel={(e) => e.currentTarget.blur()}
          autoFocus={typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches}
        />
      </div>

      {errorMsg && (
        <div className="module-form-error">{errorMsg}</div>
      )}

      {/* Payment Instrument Selector (Income/Expense) */}
      {!isTransfer && (
        <div className="tx-field-group">
          <label className="tx-label">{isIncome ? 'Received Into' : 'Paid Using'}</label>
          <div className="tx-instrument-chips">
            <button
              type="button"
              className={`module-tab ${formData.paymentInstrument === 'bank' ? 'active' : ''}`}
              onClick={() => handleInstrumentChange('bank')}
            >
              <Landmark size={13} /> Bank / UPI
            </button>
            <button
              type="button"
              className={`module-tab ${formData.paymentInstrument === 'cash' ? 'active' : ''}`}
              onClick={() => handleInstrumentChange('cash')}
            >
              <Wallet size={13} /> Cash
            </button>
            {isExpense && (
              <>
                <button
                  type="button"
                  className={`module-tab ${formData.paymentInstrument === 'credit_card' ? 'active' : ''}`}
                  onClick={() => handleInstrumentChange('credit_card')}
                >
                  <CreditCard size={13} /> Credit Card
                </button>
                <button
                  type="button"
                  className={`module-tab ${formData.paymentInstrument === 'gift_card' ? 'active' : ''}`}
                  onClick={() => handleInstrumentChange('gift_card')}
                >
                  <Gift size={13} /> Gift Card
                </button>
                <button
                  type="button"
                  className={`module-tab ${formData.paymentInstrument === 'bnpl' ? 'active' : ''}`}
                  onClick={() => handleInstrumentChange('bnpl')}
                >
                  <Clock size={13} /> BNPL
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Contextual Account / Card / Gift Card Selection */}
      {isTransfer ? (
        <div className="tx-grid-2">
          <div className="tx-field-group">
            <label className="tx-label">From Account</label>
            <select
              className="tx-input"
              value={formData.fromAccountId}
              onChange={(e) => handleChange('fromAccountId', e.target.value)}
            >
              <option value="">Select source...</option>
              {allAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatMoney(acc.currentBalance, currSymbol)})
                </option>
              ))}
            </select>
          </div>
          <div className="tx-field-group">
            <label className="tx-label">To Account</label>
            <select
              className="tx-input"
              value={formData.toAccountId}
              onChange={(e) => handleChange('toAccountId', e.target.value)}
            >
              <option value="">Select destination...</option>
              {allAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatMoney(acc.currentBalance, currSymbol)})
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : formData.paymentInstrument === 'bank' ? (
        <div className="tx-grid-2">
          <div className="tx-field-group">
            <label className="tx-label">{isIncome ? 'Destination Bank Account' : 'Source Bank Account'}</label>
            <select
              className="tx-input"
              value={formData.accountId}
              onChange={(e) => handleChange('accountId', e.target.value)}
            >
              <option value="">Unassigned</option>
              {bankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatMoney(acc.currentBalance, currSymbol)})
                </option>
              ))}
            </select>
          </div>
          <div className="tx-field-group">
            <label className="tx-label">UPI / Payment App (Optional)</label>
            <select
              className="tx-input"
              value={formData.paymentAppId}
              onChange={(e) => handlePaymentAppChange(e.target.value)}
            >
              <option value="">Direct Bank / Card</option>
              {activeApps.map((app) => {
                const linked = bankAccounts.find((a) => a.id === app.linkedAccountId);
                return (
                  <option key={app.id} value={app.id}>
                    {app.appName}{linked ? ` → ${linked.name}` : ''}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      ) : formData.paymentInstrument === 'credit_card' ? (
        <div className="tx-grid-2">
          <div className="tx-field-group">
            <label className="tx-label">Credit Card</label>
            <select
              className="tx-input"
              value={formData.creditCardId}
              onChange={(e) => handleChange('creditCardId', e.target.value)}
            >
              <option value="">Select card...</option>
              {activeCards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.issuer} {c.cardName} (Avail: {formatMoney(c.availableLimit, currSymbol)})
                </option>
              ))}
            </select>
          </div>
          <div className="tx-field-group">
            <label className="tx-label">Merchant (Optional)</label>
            <input
              type="text"
              className="tx-input"
              placeholder="e.g. Amazon India"
              value={formData.merchant}
              onChange={(e) => handleChange('merchant', e.target.value)}
            />
          </div>
          {selectedCard && (
            <div style={{ gridColumn: '1 / -1', fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
              Adds to card outstanding balance (won&apos;t deduct bank balance until you pay the card bill).
            </div>
          )}
        </div>
      ) : formData.paymentInstrument === 'gift_card' ? (
        <div className="tx-field-group">
          <label className="tx-label">Gift Card</label>
          <select
            className="tx-input"
            value={formData.giftCardId}
            onChange={(e) => handleChange('giftCardId', e.target.value)}
          >
            <option value="">Select gift card...</option>
            {activeGiftCards.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.brand}) · Bal: {formatMoney(g.remainingBalance, currSymbol, { mode: 'always' })}
              </option>
            ))}
          </select>
          {selectedGiftCard && (
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              Available voucher balance: {formatMoney(selectedGiftCard.remainingBalance, currSymbol, { mode: 'always' })} (won&apos;t deduct bank accounts).
            </span>
          )}
        </div>
      ) : formData.paymentInstrument === 'bnpl' ? (
        <div className="tx-grid-2">
          <div className="tx-field-group">
            <label className="tx-label">BNPL Provider</label>
            <input
              type="text"
              className="tx-input"
              placeholder="e.g. Simpl, LazyPay, Amazon Pay Later"
              value={formData.bnplProvider}
              onChange={(e) => handleChange('bnplProvider', e.target.value)}
            />
          </div>
          <div className="tx-field-group">
            <label className="tx-label">Repayment Due Date</label>
            <input
              type="date"
              className="tx-input"
              value={formData.dueDate}
              onChange={(e) => handleChange('dueDate', e.target.value)}
            />
          </div>
        </div>
      ) : null}

      {/* Core Metadata */}
      <div className="tx-grid-2">
        {!isTransfer && (
          <div className="tx-field-group">
            <label className="tx-label">Category</label>
            <select
              className="tx-input"
              value={formData.category}
              onChange={(e) => handleChange('category', e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
        )}
        <div className="tx-field-group" style={isTransfer ? { gridColumn: '1 / -1' } : undefined}>
          <label className="tx-label">Date & Time</label>
          <input
            type={formData.includeTime ? 'datetime-local' : 'date'}
            className="tx-input"
            value={formData.includeTime ? formData.date : formData.date.slice(0, 10)}
            onChange={(e) => handleChange('date', formData.includeTime ? e.target.value : `${e.target.value}T12:00`)}
            required
          />
        </div>
      </div>

      {/* Description */}
      <div className="tx-field-group">
        <label className="tx-label">Description / Notes</label>
        <input
          type="text"
          className="tx-input"
          placeholder={isTransfer ? 'e.g. Monthly reserve or ATM cash withdrawal' : 'e.g. Groceries, Client retainer, Flight ticket'}
          value={formData.description}
          onChange={(e) => handleChange('description', e.target.value)}
        />
      </div>

      {/* Mode & Channel */}
      {!isTransfer && (
        <div className="tx-grid-2">
          <div className="tx-field-group">
            <label className="tx-label">Channel Nature</label>
            <select
              className="tx-input"
              value={formData.transactionNature}
              onChange={(e) => handleChange('transactionNature', e.target.value)}
            >
              {NATURES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="tx-field-group">
            <label className="tx-label">For Whom</label>
            <select
              className="tx-input"
              value={formData.forWhom}
              onChange={(e) => handleChange('forWhom', e.target.value)}
            >
              {FOR_WHOM.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
        </div>
      )}

      {formData.transactionNature === 'Mixed' && !isTransfer && (
        <div className="tx-grid-2">
          <div className="tx-field-group">
            <label className="tx-label">Online Portion ({currSymbol})</label>
            <input
              type="number"
              step="0.01"
              className="tx-input"
              value={formData.mixedSplit.online}
              onChange={(e) => handleChange('mixedSplit', { ...formData.mixedSplit, online: e.target.value })}
            />
          </div>
          <div className="tx-field-group">
            <label className="tx-label">Offline Portion ({currSymbol})</label>
            <input
              type="number"
              step="0.01"
              className="tx-input"
              value={formData.mixedSplit.offline}
              onChange={(e) => handleChange('mixedSplit', { ...formData.mixedSplit, offline: e.target.value })}
            />
          </div>
        </div>
      )}

      {/* Split Bill / IOU Section */}
      {isExpense && (
        <div className="tx-split-box">
          <label className="tx-split-toggle">
            <input
              type="checkbox"
              checked={formData.split.enabled}
              onChange={(e) => handleSplitToggle(e.target.checked)}
            />
            <Users size={15} />
            <span>Split bill or record lent money (IOU)</span>
          </label>

          {formData.split.enabled && (
            <div className="tx-split-body">
              <div className="tx-grid-2">
                <div className="tx-field-group">
                  <label className="tx-label">Split Mode</label>
                  <select
                    className="tx-input"
                    value={formData.split.isFullDebt ? 'full' : 'split'}
                    onChange={(e) => {
                      const isFull = e.target.value === 'full';
                      setFormData((prev) => ({
                        ...prev,
                        split: {
                          ...prev.split,
                          isFullDebt: isFull,
                          owes: recalculateOwes(prev.amount, prev.split.totalPeople, isFull, prev.split.owes)
                        }
                      }));
                    }}
                  >
                    <option value="split">Split Evenly</option>
                    <option value="full">Paid Full for Friend (IOU)</option>
                  </select>
                </div>
                {!formData.split.isFullDebt && (
                  <div className="tx-field-group">
                    <label className="tx-label">Total People</label>
                    <input
                      type="number"
                      min="2"
                      max="20"
                      inputMode="numeric"
                      className="tx-input"
                      value={formData.split.totalPeople}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => {
                        const count = Math.max(2, Number(e.target.value) || 2);
                        setFormData((prev) => ({
                          ...prev,
                          split: {
                            ...prev.split,
                            totalPeople: count,
                            owes: recalculateOwes(prev.amount, count, false, prev.split.owes)
                          }
                        }));
                      }}
                    />
                  </div>
                )}
              </div>

              {formData.split.owes.map((owe, i) => (
                <div key={i} className="tx-grid-2" style={{ marginTop: '8px' }}>
                  <input
                    type="text"
                    className="tx-input"
                    placeholder="Borrower name"
                    value={owe.name}
                    onChange={(e) => handleOweChange(i, 'name', e.target.value)}
                  />
                  <input
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    className="tx-input"
                    placeholder="Share amount"
                    value={owe.amount}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => handleOweChange(i, 'amount', e.target.value)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="tx-form-actions">
        <button type="button" className="tx-btn-cancel" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" disabled={submitting} className={`tx-btn-submit ${isIncome ? 'credit' : isTransfer ? 'transfer' : 'debit'}`}>
          {submitting
            ? 'Saving...'
            : initialData?.id
              ? 'Save Changes'
              : isTransfer
                ? 'Record Transfer'
                : isIncome
                  ? 'Save Income'
                  : 'Save Expense'}
        </button>
      </div>
    </form>
  );
};

export default TransactionForm;
