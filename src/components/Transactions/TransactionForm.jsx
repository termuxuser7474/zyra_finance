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
  Wallet,
  TrendingUp,
  History,
  CheckCircle2,
  AlertCircle,
  Info
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { validateMoney, splitEvenly, fromMinor, toMinor, formatMoney } from '../../utils/money';
import {
  DEFAULT_CASH_ACCOUNT_ID,
  INVESTMENT_EXPENSE_SUBCATEGORIES,
  isFixedUnitInvestment,
  getMixedAllocation,
  isRecordOnlyTransaction
} from '../../utils/financeEngine';
import './TransactionForm.css';

const EXPENSE_CATEGORIES = [
  { value: 'Food', label: 'Food & Dining' },
  { value: 'Travel', label: 'Travel & Transport' },
  { value: 'Shopping', label: 'Shopping' },
  { value: 'Bills', label: 'Bills & Utilities' },
  { value: 'Health', label: 'Health & Medical' },
  { value: 'Entertainment', label: 'Entertainment' },
  { value: 'Investment', label: 'Investment' },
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
const DIGITAL_METHODS = ['UPI', 'Net Banking', 'Debit Card', 'Direct Transfer'];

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

  return shares.slice(1).map((share, i) => ({
    name: existingOwes[i]?.name || `Person ${i + 1}`,
    amount: share,
    settled: existingOwes[i]?.settled || false
  }));
};

const toLocalDateTimeInput = (value) => {
  if (!value) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }
  let d;
  if (typeof value === 'object' && typeof value.toDate === 'function') {
    d = value.toDate();
  } else if (typeof value === 'object' && typeof value.seconds === 'number') {
    d = new Date(value.seconds * 1000);
  } else {
    d = new Date(value);
  }
  if (Number.isNaN(d.getTime())) return toLocalDateTimeInput(null);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const TransactionForm = ({ onSave, onCancel, initialData = null, onTypeChange }) => {
  const {
    settings,
    accountSummary,
    creditCardSummary,
    giftCardSummary,
    paymentApps,
    investments,
    investmentPlatforms,
    investmentGoals
  } = useFinance();
  const currSymbol = settings?.currency || '₹';

  const bankAccounts = accountSummary?.bankAccounts || [];
  const cashAccounts = accountSummary?.cashAccounts || [];
  const allAccounts = accountSummary?.accounts || [];
  const activeCards = (creditCardSummary?.cards || []).filter((c) => c.active !== false);
  const activeGiftCards = (giftCardSummary?.giftCards || []).filter((g) => g.status !== 'expired');
  const activeApps = (paymentApps || []).filter((p) => p.active !== false);
  const activeInvestments = useMemo(
    () => (investments || []).filter((h) => !h.archived && h.status !== 'archived'),
    [investments]
  );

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
    const rawKind = initialData?.txKind;
    const txKind = rawKind === 'investment_buy' || rawKind === 'investment_fee'
      ? 'expense'
      : (rawKind || (type === 'Credit' ? 'income' : 'expense'));
    const instrument = inferInitialInstrument();
    const isEditing = Boolean(initialData?.id);
    const existingMixed = getMixedAllocation(initialData);
    const initialBalanceImpact = isRecordOnlyTransaction(initialData) ? 'record_only' : 'affect_balance';
    const hasLinkedInv = Boolean(initialData?.linkedInvestmentId || initialData?.investmentId);

    return {
      amount: initialData?.amount !== undefined ? String(initialData.amount) : '',
      type,
      txKind,
      paymentInstrument: instrument,
      accountId: isEditing
        ? (initialData?.accountId || initialData?.fromAccountId || (instrument === 'cash' ? DEFAULT_CASH_ACCOUNT_ID : ''))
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
      category: initialData?.category || (rawKind === 'investment_buy' ? 'Investment' : (type === 'Credit' ? 'Salary' : 'Food')),
      subCategory: initialData?.subCategory || '',
      paymentMode: initialData?.paymentMode || (type === 'Credit' ? 'Net Banking' : 'UPI'),
      appUsed: initialData?.appUsed || 'None',
      transactionNature: initialData?.transactionNature || (instrument === 'cash' ? 'Offline' : 'Online'),
      mixedSplit: {
        cashAmount: existingMixed ? String(existingMixed.cashAmount) : '',
        cashAccountId: existingMixed?.cashAccountId || cashAccounts[0]?.id || DEFAULT_CASH_ACCOUNT_ID,
        digitalAmount: existingMixed ? String(existingMixed.digitalAmount) : '',
        digitalAccountId: existingMixed?.digitalAccountId || bankAccounts[0]?.id || '',
        digitalPaymentAppId: existingMixed?.digitalPaymentAppId || '',
        digitalAppUsed: existingMixed?.digitalAppUsed || '',
        digitalPaymentMode: existingMixed?.digitalPaymentMode || 'UPI'
      },
      // Balance Impact (Historical / Record Only Mode)
      balanceImpact: initialBalanceImpact,
      // Investment linkage
      investmentSubCategory: initialData?.investmentSubCategory || initialData?.subCategory || 'stock',
      investmentLinkMode: hasLinkedInv ? 'existing' : (isEditing ? 'none' : 'new'),
      linkedInvestmentId: initialData?.linkedInvestmentId || initialData?.investmentId || '',
      newInvestmentName: initialData?.newInvestmentName || '',
      investmentPlatform: initialData?.investmentPlatform || investmentPlatforms[0]?.name || 'Other Platforms',
      investmentQty: initialData?.investmentQty !== undefined && initialData?.investmentQty !== null ? String(initialData.investmentQty) : '1',
      investmentPrice: initialData?.investmentPrice !== undefined && initialData?.investmentPrice !== null ? String(initialData.investmentPrice) : '',
      investmentFees: initialData?.investmentFees !== undefined && initialData?.investmentFees !== null ? String(initialData.investmentFees) : '',
      investmentGoalId: initialData?.investmentGoalId || '',
      affectHolding: initialData?.affectHolding !== false,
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
  const isInvestmentExpense = isExpense && formData.category === 'Investment';
  const isRecordOnly = formData.balanceImpact === 'record_only';
  const isMixed = !isTransfer && formData.transactionNature === 'Mixed';
  const isFixedSubCat = isFixedUnitInvestment(formData.investmentSubCategory);

  const selectedCard = useMemo(
    () => activeCards.find((c) => c.id === formData.creditCardId),
    [activeCards, formData.creditCardId]
  );
  const selectedGiftCard = useMemo(
    () => activeGiftCards.find((g) => g.id === formData.giftCardId),
    [activeGiftCards, formData.giftCardId]
  );

  // Live Mixed Allocation Calculator
  const mixedSummary = useMemo(() => {
    const totalMinor = toMinor(formData.amount);
    const cashRaw = formData.mixedSplit.cashAmount;
    const digitalRaw = formData.mixedSplit.digitalAmount;
    const cashMinor = cashRaw === '' ? 0 : toMinor(cashRaw);
    const digitalMinor = digitalRaw === '' ? 0 : toMinor(digitalRaw);
    const allocatedMinor = cashMinor + digitalMinor;
    const remainingMinor = totalMinor - allocatedMinor;
    const isExact = totalMinor > 0 && remainingMinor === 0 && cashMinor >= 0 && digitalMinor >= 0;
    return {
      total: fromMinor(totalMinor),
      cash: fromMinor(cashMinor),
      digital: fromMinor(digitalMinor),
      allocated: fromMinor(allocatedMinor),
      remaining: fromMinor(remainingMinor),
      isExact,
      hasNegative: cashMinor < 0 || digitalMinor < 0
    };
  }, [formData.amount, formData.mixedSplit.cashAmount, formData.mixedSplit.digitalAmount]);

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
        transactionNature: 'Online',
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
        next.transactionNature = prev.transactionNature === 'Mixed' ? 'Mixed' : 'Offline';
        next.paymentAppId = '';
        next.appUsed = 'None';
      } else if (instrument === 'bank') {
        next.accountId = prev.accountId && prev.accountId !== DEFAULT_CASH_ACCOUNT_ID ? prev.accountId : (bankAccounts[0]?.id || '');
        next.paymentMode = isIncome ? 'Net Banking' : 'UPI';
        next.transactionNature = prev.transactionNature === 'Mixed' ? 'Mixed' : 'Online';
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

  const handleNatureChange = (nature) => {
    setErrorMsg('');
    setFormData((prev) => {
      const next = { ...prev, transactionNature: nature };
      if (nature === 'Mixed') {
        const curDigitalAcc = prev.mixedSplit.digitalAccountId || (prev.accountId && prev.accountId !== DEFAULT_CASH_ACCOUNT_ID ? prev.accountId : (bankAccounts[0]?.id || ''));
        const curCashAcc = prev.mixedSplit.cashAccountId || cashAccounts[0]?.id || DEFAULT_CASH_ACCOUNT_ID;
        next.mixedSplit = {
          ...prev.mixedSplit,
          cashAccountId: curCashAcc,
          digitalAccountId: curDigitalAcc,
          digitalPaymentMode: prev.mixedSplit.digitalPaymentMode || (prev.paymentMode && prev.paymentMode !== 'Cash' ? prev.paymentMode : 'UPI')
        };
      }
      return next;
    });
  };

  // Smart auto-calculate remaining Mixed portion when one field is edited
  const handleMixedAmountChange = (field, rawValue) => {
    setErrorMsg('');
    setFormData((prev) => {
      const totalMinor = toMinor(prev.amount);
      const updated = { ...prev.mixedSplit, [field]: rawValue };

      if (totalMinor > 0 && rawValue !== '') {
        const parsed = validateMoney(rawValue, { allowZero: true, allowNegative: false, label: 'Portion' });
        if (parsed.valid && parsed.minor <= totalMinor) {
          const remainder = fromMinor(totalMinor - parsed.minor);
          const otherField = field === 'cashAmount' ? 'digitalAmount' : 'cashAmount';
          updated[otherField] = String(remainder);
        }
      } else if (rawValue === '') {
        const otherField = field === 'cashAmount' ? 'digitalAmount' : 'cashAmount';
        updated[otherField] = '';
      }

      return { ...prev, mixedSplit: updated };
    });
  };

  const handleMixedDigitalAppChange = (appId) => {
    const app = activeApps.find((a) => a.id === appId);
    setFormData((prev) => ({
      ...prev,
      mixedSplit: {
        ...prev.mixedSplit,
        digitalPaymentAppId: appId,
        digitalAppUsed: app ? app.appName : '',
        digitalAccountId: app?.linkedAccountId || prev.mixedSplit.digitalAccountId,
        digitalPaymentMode: app ? 'UPI' : prev.mixedSplit.digitalPaymentMode
      }
    }));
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
      if (field === 'category' && value === 'Investment' && isExpense) {
        next.split = { ...next.split, enabled: false };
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
        [field]: value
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

    const parsedDate = new Date(formData.date);
    if (Number.isNaN(parsedDate.getTime())) {
      setErrorMsg('Please select a valid transaction date.');
      return;
    }

    // Strict Mixed Payment Validation
    let validatedMixedSplit = null;
    if (isMixed) {
      const cashRaw = formData.mixedSplit.cashAmount;
      const digitalRaw = formData.mixedSplit.digitalAmount;

      if (String(cashRaw).trim() === '' || String(digitalRaw).trim() === '') {
        setErrorMsg('Enter both Cash and Digital / UPI amounts for a Mixed payment.');
        return;
      }

      const cashCheck = validateMoney(cashRaw, { allowZero: true, allowNegative: false, label: 'Cash portion' });
      if (!cashCheck.valid) {
        setErrorMsg(cashCheck.error);
        return;
      }
      const digitalCheck = validateMoney(digitalRaw, { allowZero: true, allowNegative: false, label: 'Digital / UPI portion' });
      if (!digitalCheck.valid) {
        setErrorMsg(digitalCheck.error);
        return;
      }
      if (cashCheck.minor + digitalCheck.minor !== amtCheck.minor) {
        setErrorMsg(
          `Cash (${formatMoney(cashCheck.value, currSymbol, { mode: 'always' })}) + Digital/UPI (${formatMoney(digitalCheck.value, currSymbol, { mode: 'always' })}) must equal ${formatMoney(amtCheck.value, currSymbol, { mode: 'always' })}.`
        );
        return;
      }

      validatedMixedSplit = {
        online: digitalCheck.value,
        offline: cashCheck.value,
        cashAmount: cashCheck.value,
        digitalAmount: digitalCheck.value,
        cashAccountId: formData.mixedSplit.cashAccountId || DEFAULT_CASH_ACCOUNT_ID,
        digitalAccountId: formData.mixedSplit.digitalAccountId || '',
        digitalPaymentAppId: formData.mixedSplit.digitalPaymentAppId || '',
        digitalAppUsed: formData.mixedSplit.digitalAppUsed || '',
        digitalPaymentMode: formData.mixedSplit.digitalPaymentMode || 'UPI'
      };
    }

    // Investment validation
    if (isInvestmentExpense && formData.affectHolding) {
      if (formData.investmentLinkMode === 'existing' && !formData.linkedInvestmentId) {
        setErrorMsg('Please select an existing investment holding to link, or choose "Create New" / "Don\'t link".');
        return;
      }
      if (formData.investmentLinkMode === 'new' && !formData.newInvestmentName.trim()) {
        setErrorMsg('Please enter a name for the new investment holding.');
        return;
      }
      if (!isFixedSubCat && formData.investmentLinkMode !== 'none') {
        const qty = Number(formData.investmentQty);
        if (!Number.isFinite(qty) || qty <= 0) {
          setErrorMsg('Investment quantity / units must be greater than zero.');
          return;
        }
      }
    }

    if (isExpense && !isInvestmentExpense && formData.split.enabled) {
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

    if (isExpense && !isMixed && formData.paymentInstrument === 'credit_card' && !formData.creditCardId) {
      setErrorMsg('Please select a credit card or add one in the Credit Cards module.');
      return;
    }

    if (isExpense && !isMixed && formData.paymentInstrument === 'gift_card') {
      if (!formData.giftCardId) {
        setErrorMsg('Please select a gift card.');
        return;
      }
      if (!isRecordOnly) {
        const isEditingSameCard = initialData?.giftCardId === formData.giftCardId && initialData?.id && !isRecordOnlyTransaction(initialData);
        const available = (selectedGiftCard?.remainingBalance || 0) + (isEditingSameCard ? Number(initialData.amount) : 0);
        if (toMinor(amtCheck.value) > toMinor(available)) {
          setErrorMsg(`Insufficient gift card balance. Available: ${formatMoney(available, currSymbol, { mode: 'always' })}`);
          return;
        }
      }
    }

    const finalTxKind = isTransfer
      ? 'transfer'
      : isIncome
        ? 'income'
        : isInvestmentExpense
          ? 'investment_buy'
          : formData.paymentInstrument === 'gift_card'
            ? 'gift_card_spend'
            : 'expense';

    const fromAcc = allAccounts.find((a) => a.id === formData.fromAccountId);
    const toAcc = allAccounts.find((a) => a.id === formData.toAccountId);
    const subCatLabel = INVESTMENT_EXPENSE_SUBCATEGORIES.find((s) => s.value === formData.investmentSubCategory)?.label || 'Other Investments';

    const defaultDesc = isTransfer
      ? `Transfer: ${fromAcc?.name || 'Account'} → ${toAcc?.name || 'Account'}`
      : isInvestmentExpense
        ? `${formData.newInvestmentName.trim() || activeInvestments.find((h) => h.id === formData.linkedInvestmentId)?.name || subCatLabel} Investment`
        : `${formData.category} ${isIncome ? 'Income' : 'Expense'}`;

    const effectiveAccountId = isMixed
      ? (validatedMixedSplit?.digitalAccountId || '')
      : (!isTransfer && (formData.paymentInstrument === 'bank' || formData.paymentInstrument === 'cash'))
        ? (formData.paymentInstrument === 'cash' ? DEFAULT_CASH_ACCOUNT_ID : (formData.accountId || ''))
        : '';

    const payload = {
      id: initialData?.id || uuidv4(),
      transactionNumber: initialData?.transactionNumber || `${isTransfer ? 'TR' : isInvestmentExpense ? 'IV' : formData.paymentInstrument === 'gift_card' ? 'GC' : 'TX'}-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
      createdAt: initialData?.createdAt ?? Date.now(),
      amount: amtCheck.value,
      type: isIncome ? 'Credit' : 'Debit',
      txKind: finalTxKind,
      paymentInstrument: isMixed ? 'bank' : formData.paymentInstrument,
      category: formData.category,
      subCategory: isInvestmentExpense
        ? formData.investmentSubCategory
        : (formData.subCategory || (isTransfer ? 'Internal Transfer' : '')),
      date: parsedDate.toISOString(),
      includeTime: formData.includeTime,
      paymentMode: isMixed ? 'Mixed' : formData.paymentMode,
      appUsed: isMixed ? (validatedMixedSplit?.digitalAppUsed || 'None') : (formData.appUsed || 'None'),
      paymentAppId: isMixed
        ? (validatedMixedSplit?.digitalPaymentAppId || '')
        : (formData.paymentInstrument === 'bank' ? (formData.paymentAppId || '') : ''),
      transactionNature: formData.paymentInstrument === 'cash' && formData.transactionNature === 'Online'
        ? 'Offline'
        : formData.transactionNature,
      mixedSplit: validatedMixedSplit,
      balanceImpact: formData.balanceImpact,
      isHistorical: isRecordOnly,
      affectBalance: !isRecordOnly,
      // Investment linkage metadata
      investmentSubCategory: isInvestmentExpense ? formData.investmentSubCategory : '',
      investmentAction: isInvestmentExpense ? (formData.investmentLinkMode === 'existing' ? 'additional' : 'buy') : '',
      linkedInvestmentId: (isInvestmentExpense && formData.affectHolding && formData.investmentLinkMode === 'existing') ? formData.linkedInvestmentId : '',
      investmentId: (isInvestmentExpense && formData.affectHolding && formData.investmentLinkMode === 'existing') ? formData.linkedInvestmentId : '',
      createNewInvestment: Boolean(isInvestmentExpense && formData.affectHolding && formData.investmentLinkMode === 'new'),
      newInvestmentName: (isInvestmentExpense && formData.investmentLinkMode === 'new') ? formData.newInvestmentName.trim() : '',
      investmentPlatform: isInvestmentExpense ? formData.investmentPlatform : '',
      investmentQty: isInvestmentExpense ? (isFixedSubCat ? 1 : Number(formData.investmentQty) || 1) : null,
      investmentPrice: isInvestmentExpense && formData.investmentPrice ? fromMinor(toMinor(formData.investmentPrice)) : null,
      investmentFees: isInvestmentExpense && formData.investmentFees ? fromMinor(toMinor(formData.investmentFees)) : 0,
      investmentGoalId: isInvestmentExpense ? (formData.investmentGoalId || '') : '',
      affectHolding: isInvestmentExpense ? Boolean(formData.affectHolding && formData.investmentLinkMode !== 'none') : false,
      description: formData.description.trim() || defaultDesc,
      forWhom: formData.forWhom,
      merchant: formData.merchant.trim() || '',
      dueDate: formData.dueDate || '',
      bnplProvider: formData.paymentInstrument === 'bnpl' ? (formData.bnplProvider.trim() || 'BNPL') : '',
      bnplSettled: formData.paymentInstrument === 'bnpl' ? Boolean(formData.bnplSettled) : false,
      accountId: effectiveAccountId,
      fromAccountId: isTransfer ? formData.fromAccountId : (isInvestmentExpense && !isMixed ? effectiveAccountId : ''),
      toAccountId: isTransfer ? formData.toAccountId : '',
      creditCardId: (isExpense && !isMixed && formData.paymentInstrument === 'credit_card') ? formData.creditCardId : '',
      giftCardId: (isExpense && !isMixed && formData.paymentInstrument === 'gift_card') ? formData.giftCardId : '',
      split: (isExpense && !isInvestmentExpense && formData.split.enabled)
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

  const availableNatures = formData.paymentInstrument === 'cash'
    ? NATURES.filter((n) => n !== 'Online')
    : NATURES;
  const effectiveNature = formData.paymentInstrument === 'cash' && formData.transactionNature === 'Online'
    ? 'Offline'
    : formData.transactionNature;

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
        <div className="module-form-error" role="alert">{errorMsg}</div>
      )}

      {/* Core Category & Date */}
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
          <label className="tx-label">Date &amp; Time</label>
          <input
            type={formData.includeTime ? 'datetime-local' : 'date'}
            className="tx-input"
            value={formData.includeTime ? formData.date : formData.date.slice(0, 10)}
            onChange={(e) => handleChange('date', formData.includeTime ? e.target.value : `${e.target.value}T12:00`)}
            required
          />
        </div>
      </div>

      {/* Contextual Investment Section */}
      {isInvestmentExpense && (
        <div className="tx-invest-box">
          <div className="tx-invest-header">
            <TrendingUp size={15} color="var(--primary)" />
            <span>Investment Allocation</span>
            <span className="status-pill primary" style={{ marginLeft: 'auto' }}>Not counted as consumption</span>
          </div>

          <div className="tx-grid-2">
            <div className="tx-field-group">
              <label className="tx-label">Investment Subcategory</label>
              <select
                className="tx-input"
                value={formData.investmentSubCategory}
                onChange={(e) => handleChange('investmentSubCategory', e.target.value)}
              >
                {INVESTMENT_EXPENSE_SUBCATEGORIES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            <div className="tx-field-group">
              <label className="tx-label">Platform (Label Only)</label>
              <select
                className="tx-input"
                value={formData.investmentPlatform}
                onChange={(e) => handleChange('investmentPlatform', e.target.value)}
              >
                {investmentPlatforms.map((p) => (
                  <option key={p.id} value={p.name}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="tx-split-toggle" style={{ marginTop: '6px' }}>
            <input
              type="checkbox"
              checked={formData.affectHolding}
              onChange={(e) => handleChange('affectHolding', e.target.checked)}
            />
            <span>Update Investment Holdings Portfolio</span>
          </label>
          {isRecordOnly && (
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block', marginTop: '2px' }}>
              Historical investment: uncheck above if this holding is already added in your Investments tab to avoid duplicates.
            </span>
          )}

          {formData.affectHolding && (
            <>
              <div className="tx-instrument-chips" style={{ marginTop: '8px' }}>
                <button
                  type="button"
                  className={`module-tab ${formData.investmentLinkMode === 'new' ? 'active' : ''}`}
                  onClick={() => handleChange('investmentLinkMode', 'new')}
                >
                  Create New Holding
                </button>
                <button
                  type="button"
                  className={`module-tab ${formData.investmentLinkMode === 'existing' ? 'active' : ''}`}
                  onClick={() => handleChange('investmentLinkMode', 'existing')}
                >
                  Link Existing Holding
                </button>
                <button
                  type="button"
                  className={`module-tab ${formData.investmentLinkMode === 'none' ? 'active' : ''}`}
                  onClick={() => handleChange('investmentLinkMode', 'none')}
                >
                  Record Only (No Holding)
                </button>
              </div>

              {formData.investmentLinkMode === 'new' && (
                <div className="tx-grid-2" style={{ marginTop: '8px' }}>
                  <div className="tx-field-group" style={{ gridColumn: '1 / -1' }}>
                    <label className="tx-label">Investment Name *</label>
                    <input
                      type="text"
                      className="tx-input"
                      placeholder="e.g. HDFC Mid-Cap Fund, TCS, Sovereign Gold Bond"
                      value={formData.newInvestmentName}
                      onChange={(e) => handleChange('newInvestmentName', e.target.value)}
                    />
                  </div>
                  {investmentGoals.length > 0 && (
                    <div className="tx-field-group" style={{ gridColumn: '1 / -1' }}>
                      <label className="tx-label">Link to Goal (Optional)</label>
                      <select
                        className="tx-input"
                        value={formData.investmentGoalId}
                        onChange={(e) => handleChange('investmentGoalId', e.target.value)}
                      >
                        <option value="">No goal linked</option>
                        {investmentGoals.map((g) => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {formData.investmentLinkMode === 'existing' && (
                <div className="tx-field-group" style={{ marginTop: '8px' }}>
                  <label className="tx-label">Select Existing Holding *</label>
                  <select
                    className="tx-input"
                    value={formData.linkedInvestmentId}
                    onChange={(e) => handleChange('linkedInvestmentId', e.target.value)}
                  >
                    <option value="">Choose an investment...</option>
                    {activeInvestments.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}{h.symbol ? ` (${h.symbol})` : ''} — {h.platform || 'Other'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {formData.investmentLinkMode !== 'none' && !isFixedSubCat && (
                <div className="tx-grid-2" style={{ marginTop: '8px' }}>
                  <div className="tx-field-group">
                    <label className="tx-label">Quantity / Units</label>
                    <input
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      className="tx-input"
                      value={formData.investmentQty}
                      onChange={(e) => handleChange('investmentQty', e.target.value)}
                    />
                  </div>
                  <div className="tx-field-group">
                    <label className="tx-label">Unit Price / NAV (Optional)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Auto from total"
                      className="tx-input"
                      value={formData.investmentPrice}
                      onChange={(e) => handleChange('investmentPrice', e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="tx-field-group" style={{ marginTop: '6px' }}>
                <label className="tx-label">Brokerage / Fees (Optional, {currSymbol})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  className="tx-input"
                  value={formData.investmentFees}
                  onChange={(e) => handleChange('investmentFees', e.target.value)}
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* Channel Nature & For Whom */}
      {!isTransfer && (
        <div className="tx-grid-2">
          <div className="tx-field-group">
            <label className="tx-label">Channel Nature</label>
            <select
              className="tx-input"
              value={effectiveNature}
              onChange={(e) => handleNatureChange(e.target.value)}
            >
              {availableNatures.map((n) => <option key={n} value={n}>{n}</option>)}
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

      {/* MIXED PAYMENT ALLOCATION SECTION */}
      {isMixed ? (
        <div className="tx-mixed-box">
          <div className="tx-mixed-header">
            <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>Mixed Payment Split</span>
            <span className={`status-pill ${mixedSummary.isExact ? 'success' : mixedSummary.hasNegative ? 'danger' : 'warning'}`}>
              {mixedSummary.isExact ? (
                <><CheckCircle2 size={11} /> Exact Match</>
              ) : (
                <><AlertCircle size={11} /> Remaining: {formatMoney(mixedSummary.remaining, currSymbol, { mode: 'always' })}</>
              )}
            </span>
          </div>

          <div className="tx-mixed-summary-bar">
            <span>Total: <strong>{formatMoney(mixedSummary.total, currSymbol, { mode: 'always' })}</strong></span>
            <span>Allocated: <strong>{formatMoney(mixedSummary.allocated, currSymbol, { mode: 'always' })}</strong></span>
            <span className={mixedSummary.isExact ? 'text-success' : 'text-danger'}>
              Remaining: <strong>{formatMoney(mixedSummary.remaining, currSymbol, { mode: 'always' })}</strong>
            </span>
          </div>

          {/* Cash Portion */}
          <div className="tx-mixed-portion">
            <div className="tx-mixed-portion-title">
              <Wallet size={14} color="var(--success)" /> Cash Portion
            </div>
            <div className="tx-grid-2">
              <div className="tx-field-group">
                <label className="tx-label">Cash Amount ({currSymbol})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="0.00"
                  className="tx-input"
                  value={formData.mixedSplit.cashAmount}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) => handleMixedAmountChange('cashAmount', e.target.value)}
                />
              </div>
              <div className="tx-field-group">
                <label className="tx-label">Cash Wallet</label>
                <select
                  className="tx-input"
                  value={formData.mixedSplit.cashAccountId}
                  onChange={(e) => setFormData((prev) => ({
                    ...prev,
                    mixedSplit: { ...prev.mixedSplit, cashAccountId: e.target.value }
                  }))}
                >
                  {cashAccounts.length > 0 ? (
                    cashAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatMoney(acc.currentBalance, currSymbol)})
                      </option>
                    ))
                  ) : (
                    <option value={DEFAULT_CASH_ACCOUNT_ID}>Cash Wallet</option>
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Digital / UPI Portion */}
          <div className="tx-mixed-portion">
            <div className="tx-mixed-portion-title">
              <Landmark size={14} color="var(--primary)" /> Digital / UPI Portion
            </div>
            <div className="tx-grid-2">
              <div className="tx-field-group">
                <label className="tx-label">Digital / UPI Amount ({currSymbol})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="0.00"
                  className="tx-input"
                  value={formData.mixedSplit.digitalAmount}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) => handleMixedAmountChange('digitalAmount', e.target.value)}
                />
              </div>
              <div className="tx-field-group">
                <label className="tx-label">Bank Account</label>
                <select
                  className="tx-input"
                  value={formData.mixedSplit.digitalAccountId}
                  onChange={(e) => setFormData((prev) => ({
                    ...prev,
                    mixedSplit: { ...prev.mixedSplit, digitalAccountId: e.target.value }
                  }))}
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
                <label className="tx-label">Payment App (Optional)</label>
                <select
                  className="tx-input"
                  value={formData.mixedSplit.digitalPaymentAppId}
                  onChange={(e) => handleMixedDigitalAppChange(e.target.value)}
                >
                  <option value="">Direct Bank / Other</option>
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
              <div className="tx-field-group">
                <label className="tx-label">Payment Method</label>
                <select
                  className="tx-input"
                  value={formData.mixedSplit.digitalPaymentMode}
                  onChange={(e) => setFormData((prev) => ({
                    ...prev,
                    mixedSplit: { ...prev.mixedSplit, digitalPaymentMode: e.target.value }
                  }))}
                >
                  {DIGITAL_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          {isRecordOnly && (
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              Record Only mode preserves this Cash/UPI split for analytics without deducting either account.
            </span>
          )}
        </div>
      ) : (
        <>
          {/* Single Payment Instrument Selector */}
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
                    {!isInvestmentExpense && (
                      <>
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
              {selectedCard && !isRecordOnly && (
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
              {selectedGiftCard && !isRecordOnly && (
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
        </>
      )}

      {/* Description */}
      <div className="tx-field-group">
        <label className="tx-label">Description / Notes</label>
        <input
          type="text"
          className="tx-input"
          placeholder={isTransfer ? 'e.g. Monthly reserve or ATM cash withdrawal' : isInvestmentExpense ? 'e.g. Monthly SIP installment or stock purchase' : 'e.g. Groceries, Client retainer, Flight ticket'}
          value={formData.description}
          onChange={(e) => handleChange('description', e.target.value)}
        />
      </div>

      {/* Split Bill / IOU Section */}
      {isExpense && !isInvestmentExpense && (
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

      {/* Balance Impact Mode (Affect Balance vs Historical Record Only) */}
      <div className={`tx-impact-box ${isRecordOnly ? 'historical' : ''}`}>
        <div className="tx-impact-header">
          <span className="tx-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', margin: 0 }}>
            <History size={13} /> Balance Impact
          </span>
        </div>
        <div className="tx-impact-toggle">
          <button
            type="button"
            className={`tx-impact-btn ${!isRecordOnly ? 'active' : ''}`}
            onClick={() => handleChange('balanceImpact', 'affect_balance')}
          >
            Affect Account Balance
          </button>
          <button
            type="button"
            className={`tx-impact-btn ${isRecordOnly ? 'active historical' : ''}`}
            onClick={() => handleChange('balanceImpact', 'record_only')}
          >
            Record Only (Historical)
          </button>
        </div>
        <p className="tx-impact-help">
          <Info size={12} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            {isRecordOnly
              ? 'Saves this entry to history and historical analytics WITHOUT changing your current account balance. Use this when the amount is already reflected in your account.'
              : 'Normal mode: income increases and expenses/investments deduct from the selected account balance.'}
          </span>
        </p>
      </div>

      {/* Sticky Actions */}
      <div className="tx-form-actions">
        <button type="button" className="tx-btn-cancel" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className={`tx-btn-submit ${isIncome ? 'credit' : isTransfer || isInvestmentExpense ? 'transfer' : 'debit'}`}
        >
          {submitting
            ? 'Saving...'
            : initialData?.id
              ? 'Save Changes'
              : isRecordOnly
                ? 'Save Record Only'
                : isTransfer
                  ? 'Record Transfer'
                  : isInvestmentExpense
                    ? 'Save Investment'
                    : isIncome
                      ? 'Save Income'
                      : 'Save Expense'}
        </button>
      </div>
    </form>
  );
};

export default TransactionForm;
