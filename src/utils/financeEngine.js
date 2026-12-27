import { toMinor, fromMinor, safeMul, safeSub, safeAdd, safePct } from './money.js';

export const DEFAULT_CASH_ACCOUNT_ID = 'cash-wallet';

/**
 * Masks an account/card/gift-card display label with optional bank name.
 */
export const ACCOUNT_TYPES = [
  { value: 'savings', label: 'Savings Account' },
  { value: 'current', label: 'Current Account' },
  { value: 'salary', label: 'Salary Account' },
  { value: 'cash', label: 'Cash Wallet' },
  { value: 'other', label: 'Other Bank Account' }
];

export const ACCOUNT_COLORS = [
  '#4F46E5', '#0EA5E9', '#10B981', '#F59E0B',
  '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6', '#334155'
];

export const CARD_NETWORKS = ['Visa', 'Mastercard', 'RuPay', 'Amex', 'Diners', 'Other'];

export const INVESTMENT_CATEGORIES = [
  { value: 'stock', label: 'Stocks', expenseLabel: 'Stocks' },
  { value: 'mutual_fund', label: 'Mutual Funds', expenseLabel: 'Mutual Funds' },
  { value: 'sip', label: 'SIP', expenseLabel: 'SIP' },
  { value: 'etf', label: 'ETFs', expenseLabel: 'ETFs' },
  { value: 'fd', label: 'Fixed Deposits', expenseLabel: 'Fixed Deposits' },
  { value: 'rd', label: 'Recurring Deposits', expenseLabel: 'Recurring Deposits' },
  { value: 'gold', label: 'Gold', expenseLabel: 'Gold' },
  { value: 'digital_gold', label: 'Digital Gold', expenseLabel: 'Digital Gold' },
  { value: 'bond', label: 'Bonds', expenseLabel: 'Bonds' },
  { value: 'ppf', label: 'PPF', expenseLabel: 'PPF' },
  { value: 'nps', label: 'NPS', expenseLabel: 'NPS' },
  { value: 'crypto', label: 'Cryptocurrency', expenseLabel: 'Cryptocurrency' },
  { value: 'real_estate', label: 'Real Estate', expenseLabel: 'Real Estate' },
  { value: 'other', label: 'Other Investments', expenseLabel: 'Other Investments' }
];

export const INVESTMENT_EXPENSE_SUBCATEGORIES = INVESTMENT_CATEGORIES.map((c) => ({
  value: c.value,
  label: c.expenseLabel
}));

export const DEFAULT_INVESTMENT_PLATFORMS = [
  { id: 'plat-zerodha', name: 'Zerodha', type: 'Broker', color: '#387ED1', isDefault: true, active: true },
  { id: 'plat-groww', name: 'Groww', type: 'Broker', color: '#00D09C', isDefault: true, active: true },
  { id: 'plat-upstox', name: 'Upstox', type: 'Broker', color: '#5A298B', isDefault: true, active: true },
  { id: 'plat-angel-one', name: 'Angel One', type: 'Broker', color: '#FF6B00', isDefault: true, active: true },
  { id: 'plat-indmoney', name: 'INDmoney', type: 'Wealth App', color: '#0EA5E9', isDefault: true, active: true },
  { id: 'plat-bank', name: 'Bank Investments', type: 'Bank', color: '#1E293B', isDefault: true, active: true },
  { id: 'plat-other', name: 'Other Platforms', type: 'Other', color: '#64748B', isDefault: true, active: true }
];

export const INVESTMENT_TX_TYPES = [
  { value: 'buy', label: 'Buy', direction: 'outflow', affectsQty: 1 },
  { value: 'additional', label: 'Additional Investment', direction: 'outflow', affectsQty: 1 },
  { value: 'sell', label: 'Sell', direction: 'inflow', affectsQty: -1 },
  { value: 'partial_withdrawal', label: 'Partial Withdrawal', direction: 'inflow', affectsQty: -1 },
  { value: 'full_withdrawal', label: 'Full Withdrawal', direction: 'inflow', affectsQty: -1 },
  { value: 'dividend', label: 'Dividend Received', direction: 'inflow', affectsQty: 0 },
  { value: 'interest', label: 'Interest Received', direction: 'inflow', affectsQty: 0 },
  { value: 'fee', label: 'Fees & Charges', direction: 'outflow', affectsQty: 0 },
  { value: 'valuation_adjustment', label: 'Manual Valuation Adjustment', direction: 'none', affectsQty: 0 }
];

export const FIXED_UNIT_INVESTMENT_CATEGORIES = ['fd', 'rd', 'ppf', 'nps', 'real_estate', 'bond', 'other'];

export const isFixedUnitInvestment = (category) => FIXED_UNIT_INVESTMENT_CATEGORIES.includes(category);

export const COMPOUNDING_FREQUENCIES = [
  { value: 'monthly', label: 'Monthly', periodsPerYear: 12 },
  { value: 'quarterly', label: 'Quarterly', periodsPerYear: 4 },
  { value: 'half_yearly', label: 'Half-Yearly', periodsPerYear: 2 },
  { value: 'yearly', label: 'Yearly', periodsPerYear: 1 },
  { value: 'simple', label: 'Simple Interest', periodsPerYear: 0 }
];

export const SIP_FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' }
];

export const ASSET_MEASUREMENT_UNITS = ['grams', 'kg', 'oz', 'units', 'shares', 'coins', 'sq ft', 'acres', 'lots'];

export const GOAL_PRESETS = [
  'Retirement',
  'Emergency Fund',
  'Home Purchase',
  'Education',
  'Wealth Creation',
  'Vacation',
  'Vehicle'
];

export const normalizeInvestmentSubCategory = (raw) => {
  if (!raw) return 'other';
  const s = String(raw).trim().toLowerCase();
  const exact = INVESTMENT_CATEGORIES.find((c) => c.value === s || c.label.toLowerCase() === s);
  if (exact) return exact.value;
  if (s.includes('stock') || s.includes('equit')) return 'stock';
  if (s.includes('sip')) return 'sip';
  if (s.includes('mutual') || s.includes('mf')) return 'mutual_fund';
  if (s.includes('etf')) return 'etf';
  if (s.includes('recurring') || s === 'rd') return 'rd';
  if (s.includes('fixed') || s === 'fd') return 'fd';
  if (s.includes('digital gold')) return 'digital_gold';
  if (s.includes('gold')) return 'gold';
  if (s.includes('bond')) return 'bond';
  if (s.includes('ppf')) return 'ppf';
  if (s.includes('nps')) return 'nps';
  if (s.includes('crypto') || s.includes('bitcoin') || s.includes('btc')) return 'crypto';
  if (s.includes('real estate') || s.includes('property')) return 'real_estate';
  return 'other';
};

export const getInvestmentCategoryLabel = (category) => {
  const norm = normalizeInvestmentSubCategory(category);
  return INVESTMENT_CATEGORIES.find((c) => c.value === norm)?.label || category || 'Other Investments';
};

/**
 * Estimates FD or RD maturity value using standard compounding formula (no fabricated rates).
 */
export const calculateMaturityEstimate = ({
  category = 'fd',
  principal = 0,
  monthlyDeposit = 0,
  annualRate = 0,
  startDate = '',
  maturityDate = '',
  compoundingFrequency = 'quarterly'
}) => {
  const r = Number(annualRate) / 100;
  if (!Number.isFinite(r) || r <= 0) {
    return category === 'rd' ? fromMinor(toMinor(principal)) : fromMinor(toMinor(principal));
  }
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(maturityDate);
  if (!start || !end || end <= start) return fromMinor(toMinor(principal));

  const years = Math.max(0, (end.getTime() - start.getTime()) / (365.25 * 86400000));
  const freq = COMPOUNDING_FREQUENCIES.find((f) => f.value === compoundingFrequency)?.periodsPerYear ?? 4;

  if (category === 'rd' && Number(monthlyDeposit) > 0) {
    const months = Math.max(1, Math.round(years * 12));
    const P = Number(monthlyDeposit);
    const n = freq > 0 ? freq : 4;
    let total = 0;
    for (let m = 0; m < months; m += 1) {
      const t = (months - m) / 12;
      total += freq === 0 ? P * (1 + r * t) : P * Math.pow(1 + r / n, n * t);
    }
    return fromMinor(toMinor(total));
  }

  const P = Number(principal) || 0;
  if (P <= 0) return 0;
  const maturity = freq === 0 ? P * (1 + r * years) : P * Math.pow(1 + r / freq, freq * years);
  return fromMinor(toMinor(maturity));
};

/**
 * Computes next SIP reminder date strictly from user-configured frequency and day-of-month.
 */
export const computeNextSipDate = (sipDate, frequency = 'monthly', referenceDate = new Date()) => {
  const ref = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  if (frequency === 'weekly') {
    const next = new Date(ref);
    next.setDate(next.getDate() + 7);
    return toLocalDateString(next);
  }
  const day = Math.min(28, Math.max(1, Number(sipDate) || 1));
  if (frequency === 'quarterly') {
    const next = new Date(ref.getFullYear(), ref.getMonth() + 3, day);
    return toLocalDateString(next);
  }
  const candidate = new Date(ref.getFullYear(), ref.getMonth(), day);
  if (candidate <= ref) {
    candidate.setMonth(candidate.getMonth() + 1);
  }
  return toLocalDateString(candidate);
};

/**
 * Normalizes legacy & extended mixed payment allocation records into a consistent structure.
 */
export const getMixedAllocation = (tx) => {
  if (!tx || tx.transactionNature !== 'Mixed' || !tx.mixedSplit) return null;
  const ms = tx.mixedSplit;
  const cashMinor = toMinor(ms.cashAmount ?? ms.offline ?? 0);
  const digitalMinor = toMinor(ms.digitalAmount ?? ms.online ?? 0);
  return {
    cashAmount: fromMinor(cashMinor),
    cashMinor,
    cashAccountId: ms.cashAccountId || DEFAULT_CASH_ACCOUNT_ID,
    digitalAmount: fromMinor(digitalMinor),
    digitalMinor,
    digitalAccountId: ms.digitalAccountId || tx.accountId || '',
    digitalPaymentAppId: ms.digitalPaymentAppId || tx.paymentAppId || '',
    digitalAppUsed: ms.digitalAppUsed || (tx.appUsed && tx.appUsed !== 'None' ? tx.appUsed : ''),
    digitalPaymentMode: ms.digitalPaymentMode || (tx.paymentMode && tx.paymentMode !== 'Cash' && tx.paymentMode !== 'Mixed' ? tx.paymentMode : 'UPI')
  };
};

/**
 * Checks if a transaction is Record Only (Historical Entry) and must NOT affect account balances.
 */
export const isRecordOnlyTransaction = (tx) => {
  if (!tx) return false;
  if (tx.balanceImpact === 'record_only') return true;
  if (tx.affectBalance === false) return true;
  if (tx.isHistorical === true && tx.balanceImpact !== 'affect_balance' && tx.affectBalance !== true) return true;
  return false;
};

export const REMINDER_CATEGORIES = [
  'Credit Card Bill',
  'Electricity Bill',
  'Mobile Recharge',
  'Internet Subscription',
  'Loan EMI',
  'Rent',
  'Insurance',
  'Custom Payment'
];

export const PAYMENT_APP_PRESETS = [
  'Google Pay',
  'PhonePe',
  'Paytm',
  'Amazon Pay',
  'BHIM UPI',
  'CRED Pay',
  'Other UPI App'
];

/**
 * Classifies any transaction (including legacy transactions without `txKind` or `paymentInstrument`).
 * Ensures 100% backward compatibility with existing Firestore records.
 */
export const classifyTransaction = (tx) => {
  if (!tx) return { txKind: 'expense', paymentInstrument: 'other', isIncome: false, isExpense: false };

  const rawKind = tx.txKind;
  let txKind = rawKind;

  if (!txKind) {
    const typeNorm = String(tx.type || '').trim().toLowerCase();
    const catNorm = String(tx.category || '').trim().toLowerCase();
    if (typeNorm === 'credit' || typeNorm === 'income') {
      txKind = 'income';
    } else if (catNorm === 'investment') {
      txKind = 'investment_buy';
    } else {
      txKind = 'expense';
    }
  }

  let paymentInstrument = tx.paymentInstrument;
  if (!paymentInstrument) {
    if (txKind === 'gift_card_spend' || tx.giftCardId) paymentInstrument = 'gift_card';
    else if (tx.creditCardId || tx.paymentMode === 'Credit Card') paymentInstrument = 'credit_card';
    else if (tx.paymentMode === 'BNPL') paymentInstrument = 'bnpl';
    else if (tx.paymentMode === 'Cash' || tx.accountId === DEFAULT_CASH_ACCOUNT_ID) paymentInstrument = 'cash';
    else if (tx.accountId || ['UPI', 'Net Banking', 'Debit Card', 'Direct Transfer', 'Cheque'].includes(tx.paymentMode)) {
      paymentInstrument = 'bank';
    } else {
      paymentInstrument = 'other';
    }
  }

  const isIncome = txKind === 'income' || txKind === 'investment_dividend' || txKind === 'investment_interest';
  const isExpense = txKind === 'expense' || txKind === 'gift_card_spend';
  const isTransfer = txKind === 'transfer';
  const isCreditPayment = txKind === 'cc_payment';
  const isInvestmentContribution = txKind === 'investment_buy' || txKind === 'investment_fee';
  const isInvestmentRedemption = txKind === 'investment_sell' || txKind === 'investment_withdrawal';
  const isInvestmentIncome = txKind === 'investment_dividend' || txKind === 'investment_interest';
  const isInvestmentFlow = isInvestmentContribution || isInvestmentRedemption || isInvestmentIncome;
  const isGiftCardPurchase = txKind === 'gift_card_purchase';
  const isRecordOnly = isRecordOnlyTransaction(tx);
  const isMixed = tx.transactionNature === 'Mixed' && Boolean(tx.mixedSplit);

  return {
    txKind,
    paymentInstrument,
    isIncome,
    isExpense,
    isTransfer,
    isCreditPayment,
    isInvestmentContribution,
    isInvestmentRedemption,
    isInvestmentIncome,
    isInvestmentFlow,
    isGiftCardPurchase,
    isRecordOnly,
    isMixed
  };
};

/**
 * Computes true Income, Expense, and Net Cash Flow strictly excluding internal transfers,
 * credit card bill settlements, investment principal purchases/sales, and gift card funding.
 * Investment contributions/redemptions/dividends/interest are reported separately.
 */
export const computeCashFlowSummary = (transactions = []) => {
  let incomeMinor = 0;
  let expenseMinor = 0;
  let transferMinor = 0;
  let ccPaymentMinor = 0;
  let investedMinor = 0;
  let redeemedMinor = 0;
  let dividendMinor = 0;
  let interestMinor = 0;
  let investmentFeesMinor = 0;
  let historicalCount = 0;
  let historicalExpenseMinor = 0;
  let historicalIncomeMinor = 0;

  transactions.forEach((tx) => {
    const minor = toMinor(tx.amount);
    const info = classifyTransaction(tx);
    if (info.isRecordOnly) {
      historicalCount += 1;
      if (info.isExpense) historicalExpenseMinor += minor;
      else if (info.isIncome) historicalIncomeMinor += minor;
    }

    if (info.txKind === 'investment_dividend') {
      dividendMinor += minor;
      incomeMinor += minor;
    } else if (info.txKind === 'investment_interest') {
      interestMinor += minor;
      incomeMinor += minor;
    } else if (info.isIncome) {
      incomeMinor += minor;
    } else if (info.isExpense) {
      expenseMinor += minor;
    } else if (info.isTransfer) {
      transferMinor += minor;
    } else if (info.isCreditPayment) {
      ccPaymentMinor += minor;
    } else if (info.txKind === 'investment_buy') {
      investedMinor += minor;
    } else if (info.txKind === 'investment_fee') {
      investmentFeesMinor += minor;
      investedMinor += minor;
    } else if (info.txKind === 'investment_sell' || info.txKind === 'investment_withdrawal') {
      redeemedMinor += minor;
    }
  });

  return {
    income: fromMinor(incomeMinor),
    expense: fromMinor(expenseMinor),
    net: fromMinor(incomeMinor - expenseMinor),
    transfers: fromMinor(transferMinor),
    ccPayments: fromMinor(ccPaymentMinor),
    invested: fromMinor(investedMinor),
    redeemed: fromMinor(redeemedMinor),
    dividends: fromMinor(dividendMinor),
    interest: fromMinor(interestMinor),
    investmentFees: fromMinor(investmentFeesMinor),
    historicalCount,
    historicalExpense: fromMinor(historicalExpenseMinor),
    historicalIncome: fromMinor(historicalIncomeMinor)
  };
};

/**
 * Computes live balances for every bank/cash account from openingBalance + all linked ledger events.
 * Single source of truth: editing/deleting any transaction automatically recalculates exact balances.
 * - Record Only (Historical) transactions NEVER affect account balances.
 * - Mixed Cash + Digital/UPI transactions split exact minor-unit amounts across both accounts.
 */
export const computeAccountBalances = (accounts = [], transactions = []) => {
  const balancesMinor = {};
  const stats = {};
  let unassignedNetMinor = 0;
  let unassignedCount = 0;

  accounts.forEach((acc) => {
    balancesMinor[acc.id] = toMinor(acc.openingBalance);
    stats[acc.id] = { inflowMinor: 0, outflowMinor: 0, txCount: 0 };
  });

  const applyAccountDelta = (accId, deltaMinor) => {
    if (!deltaMinor) return;
    if (accId && accId in balancesMinor) {
      balancesMinor[accId] += deltaMinor;
      if (deltaMinor > 0) stats[accId].inflowMinor += deltaMinor;
      else stats[accId].outflowMinor += Math.abs(deltaMinor);
      stats[accId].txCount += 1;
    } else {
      unassignedNetMinor += deltaMinor;
      unassignedCount += 1;
    }
  };

  transactions.forEach((tx) => {
    const minor = toMinor(tx.amount);
    if (minor <= 0) return;
    const info = classifyTransaction(tx);

    // Record Only / Historical entries preserve full ledger/analytics visibility WITHOUT altering balances
    if (info.isRecordOnly) {
      return;
    }

    // 1. Internal Transfer (Bank <-> Bank, Bank <-> Cash)
    if (info.isTransfer) {
      if (tx.fromAccountId && tx.fromAccountId in balancesMinor) {
        balancesMinor[tx.fromAccountId] -= minor;
        stats[tx.fromAccountId].outflowMinor += minor;
        stats[tx.fromAccountId].txCount += 1;
      }
      if (tx.toAccountId && tx.toAccountId in balancesMinor) {
        balancesMinor[tx.toAccountId] += minor;
        stats[tx.toAccountId].inflowMinor += minor;
        stats[tx.toAccountId].txCount += 1;
      }
      return;
    }

    // 2. Credit Card Bill Settlement (reduces bank/cash, NOT an expense)
    if (info.isCreditPayment) {
      const srcId = tx.fromAccountId || tx.accountId;
      applyAccountDelta(srcId, -minor);
      return;
    }

    // 3. Mixed Payment Allocation (Cash + Digital/UPI split across respective accounts)
    if (info.isMixed && (info.isExpense || info.isIncome || info.txKind === 'investment_buy' || info.txKind === 'investment_fee')) {
      const alloc = getMixedAllocation(tx);
      if (alloc && (alloc.cashMinor > 0 || alloc.digitalMinor > 0)) {
        const sign = info.isIncome ? 1 : -1;
        if (alloc.cashMinor > 0) {
          applyAccountDelta(alloc.cashAccountId, sign * alloc.cashMinor);
        }
        if (alloc.digitalMinor > 0) {
          applyAccountDelta(alloc.digitalAccountId, sign * alloc.digitalMinor);
        }
        return;
      }
    }

    // 4. Investment Buy / Fee / Sell / Withdrawal / Dividend / Interest
    if (info.txKind === 'investment_buy' || info.txKind === 'investment_fee') {
      const srcId = tx.fromAccountId || tx.accountId || (info.paymentInstrument === 'cash' ? DEFAULT_CASH_ACCOUNT_ID : null);
      if (info.paymentInstrument === 'credit_card' || info.paymentInstrument === 'gift_card' || info.paymentInstrument === 'bnpl') {
        return;
      }
      applyAccountDelta(srcId, -minor);
      return;
    }
    if (info.txKind === 'investment_sell' || info.txKind === 'investment_withdrawal' || info.txKind === 'investment_dividend' || info.txKind === 'investment_interest') {
      const dstId = tx.toAccountId || tx.accountId || (info.paymentInstrument === 'cash' ? DEFAULT_CASH_ACCOUNT_ID : null);
      applyAccountDelta(dstId, minor);
      return;
    }

    // 5. Gift Card Purchase (funding gift card from bank/cash)
    if (info.isGiftCardPurchase) {
      const srcId = tx.fromAccountId || tx.accountId;
      if (info.paymentInstrument !== 'credit_card') {
        applyAccountDelta(srcId, -minor);
      }
      return;
    }

    // 6. Gift Card Spend & Credit Card / BNPL Expenses do NOT deduct from bank/cash balance
    if (info.paymentInstrument === 'gift_card' || info.paymentInstrument === 'credit_card' || info.paymentInstrument === 'bnpl') {
      return;
    }

    // 7. Standard Income / Expense mapped to an account (or legacy unassigned bucket)
    const accId = tx.accountId || (tx.paymentMode === 'Cash' ? DEFAULT_CASH_ACCOUNT_ID : null);
    if (info.isIncome) applyAccountDelta(accId, minor);
    else if (info.isExpense) applyAccountDelta(accId, -minor);
  });

  const enriched = accounts.map((acc) => ({
    ...acc,
    currentBalance: fromMinor(balancesMinor[acc.id]),
    totalInflow: fromMinor(stats[acc.id].inflowMinor),
    totalOutflow: fromMinor(stats[acc.id].outflowMinor),
    txCount: stats[acc.id].txCount
  }));

  const bankAccounts = enriched.filter((a) => a.accountType !== 'cash');
  const cashAccounts = enriched.filter((a) => a.accountType === 'cash');

  const totalBankBalance = fromMinor(
    bankAccounts.filter((a) => a.active !== false).reduce((s, a) => s + toMinor(a.currentBalance), 0)
  );
  const totalCashBalance = fromMinor(
    cashAccounts.filter((a) => a.active !== false).reduce((s, a) => s + toMinor(a.currentBalance), 0)
  );

  return {
    accounts: enriched,
    bankAccounts,
    cashAccounts,
    totalBankBalance,
    totalCashBalance,
    unassignedBalance: fromMinor(unassignedNetMinor),
    unassignedCount
  };
};

/**
 * Computes live Credit Card balances, available limits, utilization, and statement metrics.
 */
export const computeCreditCardBalances = (creditCards = [], transactions = []) => {
  const enriched = creditCards.map((card) => {
    let spentMinor = 0;
    let paidMinor = 0;
    let cardTxCount = 0;

    transactions.forEach((tx) => {
      if (tx.creditCardId !== card.id) return;
      if (isRecordOnlyTransaction(tx)) return;
      const minor = toMinor(tx.amount);
      const info = classifyTransaction(tx);

      if (info.isCreditPayment) {
        paidMinor += minor;
        cardTxCount += 1;
      } else if (info.isExpense || info.isGiftCardPurchase || info.txKind === 'investment_buy') {
        spentMinor += minor;
        cardTxCount += 1;
      } else if (info.isIncome && tx.txKind === 'cc_refund') {
        paidMinor += minor;
        cardTxCount += 1;
      }
    });

    const openingMinor = toMinor(card.openingOutstanding);
    const outstandingMinor = Math.max(0, openingMinor + spentMinor - paidMinor);
    const limitMinor = toMinor(card.creditLimit);
    const availableMinor = Math.max(0, limitMinor - outstandingMinor);
    const utilization = limitMinor > 0 ? Number(((outstandingMinor / limitMinor) * 100).toFixed(1)) : 0;

    return {
      ...card,
      totalSpent: fromMinor(spentMinor),
      totalPaid: fromMinor(paidMinor),
      outstandingBalance: fromMinor(outstandingMinor),
      availableLimit: fromMinor(availableMinor),
      utilization,
      txCount: cardTxCount
    };
  });

  const activeCards = enriched.filter((c) => c.active !== false);
  const totalCreditLimit = fromMinor(activeCards.reduce((s, c) => s + toMinor(c.creditLimit), 0));
  const totalOutstanding = fromMinor(activeCards.reduce((s, c) => s + toMinor(c.outstandingBalance), 0));
  const totalAvailable = fromMinor(activeCards.reduce((s, c) => s + toMinor(c.availableLimit), 0));
  const overallUtilization = totalCreditLimit > 0 ? safePct(totalOutstanding, totalCreditLimit) : 0;

  return {
    cards: enriched,
    totalCreditLimit,
    totalOutstanding,
    totalAvailable,
    overallUtilization
  };
};

/**
 * Parses Date, Firestore Timestamp, epoch ms, 'YYYY-MM-DD', 'DD/MM/YYYY', or ISO strings as local dates.
 * Prevents UTC timezone off-by-one bugs and supports legacy/Firestore date formats.
 */
export const parseLocalDate = (dateValue) => {
  if (dateValue === null || dateValue === undefined || dateValue === '') return null;
  if (dateValue instanceof Date) {
    return Number.isNaN(dateValue.getTime()) ? null : dateValue;
  }
  if (typeof dateValue === 'object') {
    if (typeof dateValue.toDate === 'function') {
      const converted = dateValue.toDate();
      return converted instanceof Date && !Number.isNaN(converted.getTime()) ? converted : null;
    }
    const secs = dateValue.seconds ?? dateValue._seconds;
    if (typeof secs === 'number' && Number.isFinite(secs)) {
      return new Date(secs * 1000);
    }
    return null;
  }
  if (typeof dateValue === 'number') {
    const parsed = new Date(dateValue);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof dateValue === 'string') {
    const trimmed = dateValue.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-').map(Number);
      return new Date(y, m - 1, d, 0, 0, 0, 0);
    }
    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const [, dd, mm, yyyy] = dmyMatch;
      const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd), 0, 0, 0, 0);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
};

/**
 * Resolves the best available date for a transaction (checks `date`, falls back to `createdAt`).
 * Ensures legacy records missing `date` are never silently dropped from Analytics.
 */
export const getTransactionDate = (tx) => {
  if (!tx) return null;
  return parseLocalDate(tx.date) || parseLocalDate(tx.createdAt);
};

/**
 * Formats a Date object as local 'YYYY-MM-DD' (never shifts day in IST / negative UTC offsets).
 */
export const toLocalDateString = (d) => {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Generates a billing statement for a credit card across [startDate, endDate] strictly from real recorded transactions.
 */
export const generateCardStatement = (card, transactions = [], startDate, endDate) => {
  const start = parseLocalDate(startDate) || new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = parseLocalDate(endDate) || new Date(endDate);
  end.setHours(23, 59, 59, 999);

  const periodTx = transactions
    .filter((tx) => {
      if (tx.creditCardId !== card.id) return false;
      const d = new Date(tx.date);
      return d >= start && d <= end;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  let chargesMinor = 0;
  let paymentsMinor = 0;
  const charges = [];
  const payments = [];

  periodTx.forEach((tx) => {
    const info = classifyTransaction(tx);
    const minor = toMinor(tx.amount);
    if (info.isCreditPayment) {
      paymentsMinor += minor;
      payments.push(tx);
    } else if (info.isExpense || info.isGiftCardPurchase) {
      chargesMinor += minor;
      charges.push(tx);
    }
  });

  const netDueMinor = Math.max(0, chargesMinor - paymentsMinor);
  const minDuePct = Number(card.minDuePercent) > 0 ? Number(card.minDuePercent) : null;
  const minimumDue = minDuePct
    ? fromMinor(Math.min(netDueMinor, Math.round((netDueMinor * minDuePct) / 100)))
    : null;

  return {
    creditCardId: card.id,
    cardName: card.cardName,
    issuer: card.issuer,
    maskedNumber: card.cardNumberMasked || '',
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    periodLabel: `${start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} - ${end.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`,
    totalCharges: fromMinor(chargesMinor),
    totalPayments: fromMinor(paymentsMinor),
    totalAmount: fromMinor(netDueMinor),
    minimumDue,
    minDuePercent: minDuePct,
    transactionCount: periodTx.length,
    charges,
    payments,
    transactions: periodTx,
    generatedAt: new Date().toISOString()
  };
};

/**
 * Computes BNPL / other borrowed credit outstanding from recorded transactions.
 */
export const computeBnplSummary = (transactions = []) => {
  let outstandingMinor = 0;
  let totalMinor = 0;
  const items = [];

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (info.paymentInstrument === 'bnpl' && info.isExpense) {
      const minor = toMinor(tx.amount);
      totalMinor += minor;
      if (!tx.bnplSettled) {
        outstandingMinor += minor;
      }
      items.push(tx);
    }
  });

  return {
    items,
    totalBnpl: fromMinor(totalMinor),
    outstandingBnpl: fromMinor(outstandingMinor)
  };
};

/**
 * Computes Gift Card balances strictly from initialValue - linked spend transactions (+ topups).
 */
export const computeGiftCardBalances = (giftCards = [], transactions = []) => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const in30Days = new Date(now.getTime() + 30 * 86400000);

  const enriched = giftCards.map((gc) => {
    let spentMinor = 0;
    let spendCount = 0;

    transactions.forEach((tx) => {
      if (tx.giftCardId !== gc.id) return;
      if (isRecordOnlyTransaction(tx)) return;
      const info = classifyTransaction(tx);
      if (info.txKind === 'gift_card_spend' || (info.paymentInstrument === 'gift_card' && info.isExpense)) {
        spentMinor += toMinor(tx.amount);
        spendCount += 1;
      }
    });

    const initialMinor = toMinor(gc.initialValue);
    const remainingMinor = Math.max(0, initialMinor - spentMinor);

    let status = 'active';
    if (gc.expiryDate) {
      const exp = parseLocalDate(gc.expiryDate);
      if (exp) {
        exp.setHours(0, 0, 0, 0);
        if (exp < now) status = 'expired';
        else if (exp <= in30Days && remainingMinor > 0) status = 'expiring_soon';
      }
    }
    if (remainingMinor === 0 && status !== 'expired') status = 'depleted';

    return {
      ...gc,
      totalSpent: fromMinor(spentMinor),
      remainingBalance: fromMinor(remainingMinor),
      spendCount,
      status
    };
  });

  const totalAvailable = fromMinor(
    enriched
      .filter((gc) => gc.status !== 'expired')
      .reduce((s, gc) => s + toMinor(gc.remainingBalance), 0)
  );
  const totalInitial = fromMinor(enriched.reduce((s, gc) => s + toMinor(gc.initialValue), 0));

  return {
    giftCards: enriched,
    totalAvailable,
    totalInitial,
    expiredCount: enriched.filter((gc) => gc.status === 'expired').length,
    expiringSoonCount: enriched.filter((gc) => gc.status === 'expiring_soon').length
  };
};

/**
 * Computes Investment holdings and overall portfolio metrics strictly from user-entered prices
 * and real recorded trades/valuation history. Never fabricates live market quotes or historical prices.
 */
export const computePortfolioMetrics = (investments = []) => {
  let totalInvestedMinor = 0;
  let totalCurrentMinor = 0;
  let totalUnrealizedMinor = 0;
  let totalRealizedMinor = 0;
  let totalDividendMinor = 0;
  let totalInterestMinor = 0;
  let totalFeesMinor = 0;
  let monthlyContributionsMinor = 0;
  let holdingsWithPriceCount = 0;
  let activeCount = 0;
  let archivedCount = 0;
  const byCategoryMinor = {};
  const byPlatformMinor = {};
  const monthlyContribMap = {};
  const dividendHistory = [];
  const interestHistory = [];
  const contributionHistory = [];
  const valuationPointsMap = {};

  const now = new Date();
  const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const holdings = investments.map((inv) => {
    const isArchived = Boolean(inv.archived) || inv.status === 'archived';
    const isFixedUnit = isFixedUnitInvestment(inv.category);
    const rawQty = Number(inv.quantity ?? inv.units ?? 0);
    const qty = isFixedUnit ? 1 : (Number.isFinite(rawQty) && rawQty >= 0 ? rawQty : 0);
    const avgCost = Number(inv.avgPurchasePrice ?? inv.purchasePrice ?? inv.purchaseNav ?? inv.investedAmount ?? 0);
    const investedAmount = isFixedUnit
      ? fromMinor(toMinor(inv.investedAmount ?? inv.principalAmount ?? avgCost))
      : safeMul(avgCost, qty);

    const rawCurPrice = inv.currentPrice !== null && inv.currentPrice !== undefined && inv.currentPrice !== ''
      ? inv.currentPrice
      : (inv.currentNav !== null && inv.currentNav !== undefined && inv.currentNav !== '' ? inv.currentNav : null);

    const hasMarketPrice = rawCurPrice !== null && rawCurPrice !== undefined && rawCurPrice !== '' && Number(rawCurPrice) >= 0;

    const currentValue = hasMarketPrice
      ? (isFixedUnit ? fromMinor(toMinor(rawCurPrice)) : safeMul(rawCurPrice, qty))
      : investedAmount;

    const unrealizedPnL = hasMarketPrice ? safeSub(currentValue, investedAmount) : 0;
    const realizedPnL = fromMinor(toMinor(inv.realizedPnL || 0));
    const totalPnL = safeAdd(unrealizedPnL, realizedPnL);
    const returnPct = toMinor(investedAmount) > 0 && hasMarketPrice
      ? Number(((toMinor(unrealizedPnL) / toMinor(investedAmount)) * 100).toFixed(2))
      : null;
    const totalReturnPct = toMinor(investedAmount) > 0
      ? Number(((toMinor(totalPnL) / toMinor(investedAmount)) * 100).toFixed(2))
      : null;

    // Aggregate trades (dividends, interest, fees, contributions)
    const trades = Array.isArray(inv.trades) ? inv.trades : [];
    let invDividendMinor = toMinor(inv.dividendReceived || 0);
    let invInterestMinor = toMinor(inv.interestReceived || 0);
    let invFeesMinor = toMinor(inv.feesTotal || 0);
    let tradeDividendSumMinor = 0;
    let tradeInterestSumMinor = 0;
    let tradeFeesSumMinor = 0;

    trades.forEach((tr) => {
      const trMinor = toMinor(tr.total ?? tr.amount ?? 0);
      const trDate = parseLocalDate(tr.date);
      const mKey = trDate ? `${trDate.getFullYear()}-${String(trDate.getMonth() + 1).padStart(2, '0')}` : null;
      if (tr.action === 'dividend') {
        tradeDividendSumMinor += trMinor;
        dividendHistory.push({ ...tr, investmentId: inv.id, investmentName: inv.name, platform: inv.platform || 'Unassigned' });
      } else if (tr.action === 'interest') {
        tradeInterestSumMinor += trMinor;
        interestHistory.push({ ...tr, investmentId: inv.id, investmentName: inv.name, platform: inv.platform || 'Unassigned' });
      } else if (tr.action === 'fee') {
        tradeFeesSumMinor += trMinor;
      } else if (tr.action === 'buy' || tr.action === 'additional') {
        if (mKey) {
          monthlyContribMap[mKey] = (monthlyContribMap[mKey] || 0) + trMinor;
          if (mKey === curMonthKey) monthlyContributionsMinor += trMinor;
        }
        contributionHistory.push({ ...tr, investmentId: inv.id, investmentName: inv.name, category: inv.category, platform: inv.platform || 'Unassigned' });
      }
    });

    if (tradeDividendSumMinor > invDividendMinor) invDividendMinor = tradeDividendSumMinor;
    if (tradeInterestSumMinor > invInterestMinor) invInterestMinor = tradeInterestSumMinor;
    if (tradeFeesSumMinor > invFeesMinor) invFeesMinor = tradeFeesSumMinor;

    // If holding has no buy/additional trade logs, count its initial investmentDate contribution
    if (!trades.some((t) => t.action === 'buy' || t.action === 'additional') && toMinor(investedAmount) > 0 && inv.investmentDate) {
      const d = parseLocalDate(inv.investmentDate);
      if (d) {
        const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthlyContribMap[mKey] = (monthlyContribMap[mKey] || 0) + toMinor(investedAmount);
        if (mKey === curMonthKey) monthlyContributionsMinor += toMinor(investedAmount);
      }
    }

    // Track ONLY genuine valuation records (never fabricate historical prices)
    if (Array.isArray(inv.valuationHistory)) {
      inv.valuationHistory.forEach((pt) => {
        if (!pt?.date) return;
        const dKey = String(pt.date).slice(0, 10);
        const valMinor = toMinor(pt.value ?? (isFixedUnit ? pt.price : safeMul(pt.price, pt.qty ?? qty)));
        if (!valuationPointsMap[dKey]) valuationPointsMap[dKey] = { date: dKey, totalMinor: 0, investedMinor: 0 };
        valuationPointsMap[dKey].totalMinor += valMinor;
        valuationPointsMap[dKey].investedMinor += toMinor(pt.investedAmount ?? investedAmount);
      });
    }

    // Maturity estimation for FD / RD
    let estimatedMaturityValue = inv.estimatedMaturityValue ?? null;
    let maturityStatus = inv.maturityStatus || null;
    if (inv.category === 'fd' || inv.category === 'rd') {
      if ((estimatedMaturityValue === null || estimatedMaturityValue === undefined) && inv.interestRate && inv.maturityDate) {
        estimatedMaturityValue = calculateMaturityEstimate({
          category: inv.category,
          principal: investedAmount,
          monthlyDeposit: inv.monthlyDeposit || 0,
          annualRate: inv.interestRate,
          startDate: inv.startDate || inv.investmentDate,
          maturityDate: inv.maturityDate,
          compoundingFrequency: inv.compoundingFrequency || 'quarterly'
        });
      }
      if (inv.maturityDate) {
        const matDate = parseLocalDate(inv.maturityDate);
        if (matDate) {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          matDate.setHours(0, 0, 0, 0);
          maturityStatus = inv.status === 'closed'
            ? 'closed'
            : matDate <= today
              ? 'matured'
              : (matDate - today) / 86400000 <= 30
                ? 'maturing_soon'
                : 'active';
        }
      }
    }

    // Active (non-archived) holdings roll into portfolio totals
    if (isArchived) {
      archivedCount += 1;
    } else {
      activeCount += 1;
      totalInvestedMinor += toMinor(investedAmount);
      totalCurrentMinor += toMinor(currentValue);
      totalUnrealizedMinor += toMinor(unrealizedPnL);
      totalRealizedMinor += toMinor(realizedPnL);
      totalDividendMinor += invDividendMinor;
      totalInterestMinor += invInterestMinor;
      totalFeesMinor += invFeesMinor;
      if (hasMarketPrice) holdingsWithPriceCount += 1;

      const cat = normalizeInvestmentSubCategory(inv.category);
      byCategoryMinor[cat] = (byCategoryMinor[cat] || 0) + toMinor(currentValue);

      const plat = inv.platform?.trim() || 'Other Platforms';
      byPlatformMinor[plat] = (byPlatformMinor[plat] || 0) + toMinor(currentValue);
    }

    return {
      ...inv,
      category: normalizeInvestmentSubCategory(inv.category),
      quantity: qty,
      avgPurchasePrice: avgCost,
      investedAmount,
      currentPrice: hasMarketPrice ? Number(rawCurPrice) : null,
      currentValue,
      hasMarketPrice,
      unrealizedPnL,
      realizedPnL,
      totalPnL,
      returnPct,
      totalReturnPct,
      dividendReceived: fromMinor(invDividendMinor),
      interestReceived: fromMinor(invInterestMinor),
      feesTotal: fromMinor(invFeesMinor),
      estimatedMaturityValue,
      maturityStatus,
      status: inv.status || (isArchived ? 'archived' : qty === 0 && !isFixedUnit ? 'closed' : 'active'),
      archived: isArchived,
      platform: inv.platform || 'Other Platforms'
    };
  });

  const allocation = Object.entries(byCategoryMinor)
    .map(([category, minor]) => ({
      category,
      label: getInvestmentCategoryLabel(category),
      value: fromMinor(minor),
      pct: totalCurrentMinor > 0 ? Number(((minor / totalCurrentMinor) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.value - a.value);

  const platformAllocation = Object.entries(byPlatformMinor)
    .map(([platform, minor]) => ({
      platform,
      value: fromMinor(minor),
      pct: totalCurrentMinor > 0 ? Number(((minor / totalCurrentMinor) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.value - a.value);

  const monthlyTrend = Object.entries(monthlyContribMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, minor]) => {
      const [y, m] = key.split('-').map(Number);
      const label = new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'short', year: '2-digit' });
      return { key, name: label, invested: fromMinor(minor) };
    });

  const performanceHistory = Object.values(valuationPointsMap)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((pt) => ({
      date: pt.date,
      value: fromMinor(pt.totalMinor),
      invested: fromMinor(pt.investedMinor)
    }));

  const totalIncomeMinor = totalDividendMinor + totalInterestMinor;
  const totalPnLMinor = totalUnrealizedMinor + totalRealizedMinor;
  const overallReturnPct = totalInvestedMinor > 0
    ? Number(((totalPnLMinor / totalInvestedMinor) * 100).toFixed(2))
    : 0;

  return {
    holdings,
    activeCount,
    archivedCount,
    totalInvested: fromMinor(totalInvestedMinor),
    totalCurrentValue: fromMinor(totalCurrentMinor),
    totalUnrealizedPnL: fromMinor(totalUnrealizedMinor),
    totalRealizedPnL: fromMinor(totalRealizedMinor),
    totalPnL: fromMinor(totalPnLMinor),
    totalDividendIncome: fromMinor(totalDividendMinor),
    totalInterestIncome: fromMinor(totalInterestMinor),
    totalInvestmentIncome: fromMinor(totalIncomeMinor),
    totalFees: fromMinor(totalFeesMinor),
    monthlyContributions: fromMinor(monthlyContributionsMinor),
    overallReturnPct,
    holdingsWithPriceCount,
    allocation,
    platformAllocation,
    monthlyTrend,
    performanceHistory,
    dividendHistory: dividendHistory.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)),
    interestHistory: interestHistory.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)),
    contributionHistory: contributionHistory.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
  };
};

/**
 * Classifies reminder urgency relative to today.
 */
export const getReminderUrgency = (reminder) => {
  if (reminder.status === 'paid' || reminder.status === 'completed') return 'completed';
  if (!reminder.dueDate) return 'upcoming';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = parseLocalDate(reminder.dueDate);
  if (!due) return 'upcoming';
  due.setHours(0, 0, 0, 0);

  const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 7) return 'due_soon';
  return 'upcoming';
};

/**
 * Computes next due date based on recurrence.
 */
export const getNextDueDate = (currentDueDate, recurrence = 'monthly', customDays = 30) => {
  const base = parseLocalDate(currentDueDate) || new Date();
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (recurrence === 'weekly') next.setDate(next.getDate() + 7);
  else if (recurrence === 'monthly') next.setMonth(next.getMonth() + 1);
  else if (recurrence === 'quarterly') next.setMonth(next.getMonth() + 3);
  else if (recurrence === 'yearly') next.setFullYear(next.getFullYear() + 1);
  else if (recurrence === 'custom') next.setDate(next.getDate() + Math.max(1, Number(customDays) || 30));
  else return null;
  return toLocalDateString(next);
};

/**
 * Calculates pending split receivables owed to the user.
 */
export const computePendingReceivables = (transactions = []) => {
  const list = [];
  let totalMinor = 0;

  transactions.forEach((tx) => {
    if (tx.type === 'Debit' && tx.split?.enabled && Array.isArray(tx.split.owes)) {
      tx.split.owes.forEach((owe, index) => {
        if (!owe.settled && toMinor(owe.amount) > 0) {
          const minor = toMinor(owe.amount);
          totalMinor += minor;
          list.push({
            id: `${tx.id}-${index}`,
            transactionId: tx.id,
            transactionNumber: tx.transactionNumber,
            oweIndex: index,
            name: owe.name,
            amount: fromMinor(minor),
            date: tx.date,
            description: tx.description
          });
        }
      });
    }
  });

  return {
    list,
    totalReceivable: fromMinor(totalMinor)
  };
};

/**
 * Consolidated Net Worth calculation across every asset & liability class.
 */
export const computeNetWorth = ({
  totalBankBalance = 0,
  totalCashBalance = 0,
  unassignedBalance = 0,
  totalGiftCardBalance = 0,
  totalInvestmentValue = 0,
  totalReceivable = 0,
  totalCreditOutstanding = 0,
  totalBnplOutstanding = 0
}) => {
  const totalAssetsMinor =
    toMinor(totalBankBalance) +
    toMinor(totalCashBalance) +
    toMinor(unassignedBalance) +
    toMinor(totalGiftCardBalance) +
    toMinor(totalInvestmentValue) +
    toMinor(totalReceivable);

  const totalLiabilitiesMinor =
    toMinor(totalCreditOutstanding) +
    toMinor(totalBnplOutstanding);

  return {
    totalAssets: fromMinor(totalAssetsMinor),
    totalLiabilities: fromMinor(totalLiabilitiesMinor),
    netWorth: fromMinor(totalAssetsMinor - totalLiabilitiesMinor)
  };
};

/**
 * Builds monthly Net Worth trend approximation anchored to current net worth and working backward via cash flow.
 * Clearly labeled as reconstructed from recorded ledger cash flows.
 */
export const computeNetWorthTrend = (currentNetWorth, transactions = [], months = 6) => {
  const now = new Date();
  const buckets = [];

  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      name: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
      netChangeMinor: 0,
      incomeMinor: 0,
      expenseMinor: 0
    });
  }

  const bucketMap = Object.fromEntries(buckets.map((b) => [b.key, b]));

  transactions.forEach((tx) => {
    // Only transactions affecting actual balances change reconstructed net worth trend
    if (isRecordOnlyTransaction(tx)) return;
    const d = getTransactionDate(tx);
    if (!d) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = bucketMap[key];
    if (!bucket) return;
    const info = classifyTransaction(tx);
    const minor = toMinor(tx.amount);
    if (info.isIncome) {
      bucket.incomeMinor += minor;
      bucket.netChangeMinor += minor;
    } else if (info.isExpense) {
      bucket.expenseMinor += minor;
      bucket.netChangeMinor -= minor;
    }
  });

  // Walk backward from currentNetWorth to derive month-end net worth
  let runningMinor = toMinor(currentNetWorth);
  const result = new Array(buckets.length);

  for (let i = buckets.length - 1; i >= 0; i -= 1) {
    const b = buckets[i];
    result[i] = {
      name: b.name,
      netWorth: fromMinor(runningMinor),
      income: fromMinor(b.incomeMinor),
      expense: fromMinor(b.expenseMinor)
    };
    runningMinor -= b.netChangeMinor;
  }

  return result;
};

/**
 * Generates a human-readable account/instrument label for any transaction.
 */
export const getTransactionSourceLabel = (tx, { accounts = [], creditCards = [], giftCards = [], paymentApps = [] } = {}) => {
  const info = classifyTransaction(tx);

  if (info.isTransfer) {
    const fromName = accounts.find((a) => a.id === tx.fromAccountId)?.name || 'Account';
    const toName = accounts.find((a) => a.id === tx.toAccountId)?.name || 'Account';
    return `${fromName} → ${toName}`;
  }

  if (info.isCreditPayment) {
    const fromName = accounts.find((a) => a.id === tx.fromAccountId)?.name || 'Bank';
    const cardName = creditCards.find((c) => c.id === tx.creditCardId)?.cardName || 'Credit Card';
    return `${fromName} → ${cardName}`;
  }

  if (info.paymentInstrument === 'gift_card' || tx.giftCardId) {
    const gc = giftCards.find((g) => g.id === tx.giftCardId);
    return gc ? `Gift Card · ${gc.name}` : 'Gift Card';
  }

  if (info.paymentInstrument === 'credit_card' || tx.creditCardId) {
    const cc = creditCards.find((c) => c.id === tx.creditCardId);
    return cc ? `Card · ${cc.cardName}` : 'Credit Card';
  }

  if (info.paymentInstrument === 'bnpl') {
    return `BNPL · ${tx.bnplProvider || 'Pay Later'}`;
  }

  if (info.isMixed) {
    const alloc = getMixedAllocation(tx);
    if (alloc) {
      const cashName = accounts.find((a) => a.id === alloc.cashAccountId)?.name || 'Cash';
      const digName = accounts.find((a) => a.id === alloc.digitalAccountId)?.name || 'Bank';
      const appName = paymentApps.find((p) => p.id === alloc.digitalPaymentAppId)?.appName || alloc.digitalAppUsed || alloc.digitalPaymentMode;
      return `${cashName} + ${appName ? `${appName} (${digName})` : digName}`;
    }
  }

  if (info.txKind === 'investment_buy' || info.txKind === 'investment_fee') {
    const fromName = accounts.find((a) => a.id === (tx.fromAccountId || tx.accountId))?.name || (info.isRecordOnly ? 'Record Only' : 'Bank');
    return info.isRecordOnly ? 'Historical Investment' : `Invested from ${fromName}`;
  }

  if (info.txKind === 'investment_sell' || info.txKind === 'investment_withdrawal') {
    const toName = accounts.find((a) => a.id === (tx.toAccountId || tx.accountId))?.name || (info.isRecordOnly ? 'Record Only' : 'Bank');
    return info.isRecordOnly ? 'Historical Redemption' : `Redeemed to ${toName}`;
  }

  if (info.txKind === 'investment_dividend') {
    const toName = accounts.find((a) => a.id === (tx.toAccountId || tx.accountId))?.name || 'Bank';
    return info.isRecordOnly ? 'Historical Dividend' : `Dividend → ${toName}`;
  }

  if (info.txKind === 'investment_interest') {
    const toName = accounts.find((a) => a.id === (tx.toAccountId || tx.accountId))?.name || 'Bank';
    return info.isRecordOnly ? 'Historical Interest' : `Interest → ${toName}`;
  }

  if (info.isRecordOnly && !tx.accountId && !tx.fromAccountId && !tx.toAccountId) {
    return 'Record Only';
  }

  const acc = accounts.find((a) => a.id === tx.accountId);
  const app = paymentApps.find((p) => p.id === tx.paymentAppId);

  if (app && acc) return `${app.appName} → ${acc.name}`;
  if (acc) return acc.name;
  if (tx.paymentMode === 'Cash') return 'Cash Wallet';
  if (tx.appUsed && tx.appUsed !== 'None') return `${tx.appUsed}`;
  return 'Unassigned';
};

