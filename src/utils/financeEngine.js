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
  { value: 'stock', label: 'Stocks' },
  { value: 'mutual_fund', label: 'Mutual Funds' },
  { value: 'etf', label: 'ETFs' },
  { value: 'fd', label: 'Fixed Deposits' },
  { value: 'gold', label: 'Gold' },
  { value: 'other', label: 'Other Investments' }
];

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
    txKind = (typeNorm === 'credit' || typeNorm === 'income') ? 'income' : 'expense';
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

  const isIncome = txKind === 'income';
  const isExpense = txKind === 'expense' || txKind === 'gift_card_spend';
  const isTransfer = txKind === 'transfer';
  const isCreditPayment = txKind === 'cc_payment';
  const isInvestmentFlow = txKind === 'investment_buy' || txKind === 'investment_sell';
  const isGiftCardPurchase = txKind === 'gift_card_purchase';

  return {
    txKind,
    paymentInstrument,
    isIncome,
    isExpense,
    isTransfer,
    isCreditPayment,
    isInvestmentFlow,
    isGiftCardPurchase
  };
};

/**
 * Computes true Income, Expense, and Net Cash Flow strictly excluding internal transfers,
 * credit card bill settlements, investment principal purchases/sales, and gift card funding.
 */
export const computeCashFlowSummary = (transactions = []) => {
  let incomeMinor = 0;
  let expenseMinor = 0;
  let transferMinor = 0;
  let ccPaymentMinor = 0;
  let investedMinor = 0;
  let redeemedMinor = 0;

  transactions.forEach((tx) => {
    const minor = toMinor(tx.amount);
    const info = classifyTransaction(tx);
    if (info.isIncome) incomeMinor += minor;
    else if (info.isExpense) expenseMinor += minor;
    else if (info.isTransfer) transferMinor += minor;
    else if (info.isCreditPayment) ccPaymentMinor += minor;
    else if (info.txKind === 'investment_buy') investedMinor += minor;
    else if (info.txKind === 'investment_sell') redeemedMinor += minor;
  });

  return {
    income: fromMinor(incomeMinor),
    expense: fromMinor(expenseMinor),
    net: fromMinor(incomeMinor - expenseMinor),
    transfers: fromMinor(transferMinor),
    ccPayments: fromMinor(ccPaymentMinor),
    invested: fromMinor(investedMinor),
    redeemed: fromMinor(redeemedMinor)
  };
};

/**
 * Computes live balances for every bank/cash account from openingBalance + all linked ledger events.
 * Single source of truth: editing/deleting any transaction automatically recalculates exact balances.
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

  transactions.forEach((tx) => {
    const minor = toMinor(tx.amount);
    if (minor <= 0) return;
    const info = classifyTransaction(tx);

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
      if (srcId && srcId in balancesMinor) {
        balancesMinor[srcId] -= minor;
        stats[srcId].outflowMinor += minor;
        stats[srcId].txCount += 1;
      } else {
        unassignedNetMinor -= minor;
        unassignedCount += 1;
      }
      return;
    }

    // 3. Investment Buy / Sell
    if (info.txKind === 'investment_buy') {
      const srcId = tx.fromAccountId || tx.accountId;
      if (srcId && srcId in balancesMinor) {
        balancesMinor[srcId] -= minor;
        stats[srcId].outflowMinor += minor;
        stats[srcId].txCount += 1;
      } else {
        unassignedNetMinor -= minor;
        unassignedCount += 1;
      }
      return;
    }
    if (info.txKind === 'investment_sell') {
      const dstId = tx.toAccountId || tx.accountId;
      if (dstId && dstId in balancesMinor) {
        balancesMinor[dstId] += minor;
        stats[dstId].inflowMinor += minor;
        stats[dstId].txCount += 1;
      } else {
        unassignedNetMinor += minor;
        unassignedCount += 1;
      }
      return;
    }

    // 4. Gift Card Purchase (funding gift card from bank/cash)
    if (info.isGiftCardPurchase) {
      const srcId = tx.fromAccountId || tx.accountId;
      if (info.paymentInstrument !== 'credit_card') {
        if (srcId && srcId in balancesMinor) {
          balancesMinor[srcId] -= minor;
          stats[srcId].outflowMinor += minor;
          stats[srcId].txCount += 1;
        } else {
          unassignedNetMinor -= minor;
          unassignedCount += 1;
        }
      }
      return;
    }

    // 5. Gift Card Spend & Credit Card / BNPL Expenses do NOT deduct from bank/cash balance
    if (info.paymentInstrument === 'gift_card' || info.paymentInstrument === 'credit_card' || info.paymentInstrument === 'bnpl') {
      return;
    }

    // 6. Standard Income / Expense mapped to an account (or legacy unassigned bucket)
    const accId = tx.accountId || (tx.paymentMode === 'Cash' ? DEFAULT_CASH_ACCOUNT_ID : null);
    if (!accId || !(accId in balancesMinor)) {
      if (info.isIncome) {
        unassignedNetMinor += minor;
        unassignedCount += 1;
      } else if (info.isExpense) {
        unassignedNetMinor -= minor;
        unassignedCount += 1;
      }
      return;
    }

    if (info.isIncome) {
      balancesMinor[accId] += minor;
      stats[accId].inflowMinor += minor;
      stats[accId].txCount += 1;
    } else if (info.isExpense) {
      balancesMinor[accId] -= minor;
      stats[accId].outflowMinor += minor;
      stats[accId].txCount += 1;
    }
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
      const minor = toMinor(tx.amount);
      const info = classifyTransaction(tx);

      if (info.isCreditPayment) {
        paidMinor += minor;
        cardTxCount += 1;
      } else if (info.isExpense || info.isGiftCardPurchase) {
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
 * Computes Investment holdings and overall portfolio metrics strictly from user-entered prices.
 * Never fabricates live market quotes.
 */
export const computePortfolioMetrics = (investments = []) => {
  let totalInvestedMinor = 0;
  let totalCurrentMinor = 0;
  let totalUnrealizedMinor = 0;
  let totalRealizedMinor = 0;
  let holdingsWithPriceCount = 0;
  const byCategoryMinor = {};

  const holdings = investments.map((inv) => {
    const qty = Number(inv.quantity) > 0 ? Number(inv.quantity) : 1;
    const isFixedUnit = inv.category === 'fd' || inv.category === 'other';
    const avgCost = Number(inv.avgPurchasePrice ?? inv.purchasePrice ?? inv.investedAmount ?? 0);
    const investedAmount = isFixedUnit
      ? fromMinor(toMinor(inv.investedAmount ?? avgCost))
      : safeMul(avgCost, qty);

    const hasMarketPrice =
      inv.currentPrice !== null &&
      inv.currentPrice !== undefined &&
      inv.currentPrice !== '' &&
      Number(inv.currentPrice) >= 0;

    const currentValue = hasMarketPrice
      ? (isFixedUnit ? fromMinor(toMinor(inv.currentPrice)) : safeMul(inv.currentPrice, qty))
      : investedAmount;

    const unrealizedPnL = hasMarketPrice ? safeSub(currentValue, investedAmount) : 0;
    const realizedPnL = fromMinor(toMinor(inv.realizedPnL || 0));
    const totalPnL = safeAdd(unrealizedPnL, realizedPnL);
    const returnPct = toMinor(investedAmount) > 0 && hasMarketPrice
      ? Number(((toMinor(unrealizedPnL) / toMinor(investedAmount)) * 100).toFixed(2))
      : null;

    totalInvestedMinor += toMinor(investedAmount);
    totalCurrentMinor += toMinor(currentValue);
    totalUnrealizedMinor += toMinor(unrealizedPnL);
    totalRealizedMinor += toMinor(realizedPnL);
    if (hasMarketPrice) holdingsWithPriceCount += 1;

    const cat = inv.category || 'other';
    byCategoryMinor[cat] = (byCategoryMinor[cat] || 0) + toMinor(currentValue);

    return {
      ...inv,
      quantity: isFixedUnit ? 1 : qty,
      avgPurchasePrice: avgCost,
      investedAmount,
      currentValue,
      hasMarketPrice,
      unrealizedPnL,
      realizedPnL,
      totalPnL,
      returnPct
    };
  });

  const allocation = Object.entries(byCategoryMinor)
    .map(([category, minor]) => ({
      category,
      label: INVESTMENT_CATEGORIES.find((c) => c.value === category)?.label || category,
      value: fromMinor(minor),
      pct: totalCurrentMinor > 0 ? Number(((minor / totalCurrentMinor) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.value - a.value);

  const totalPnLMinor = totalUnrealizedMinor + totalRealizedMinor;
  const overallReturnPct = totalInvestedMinor > 0
    ? Number(((totalPnLMinor / totalInvestedMinor) * 100).toFixed(2))
    : 0;

  return {
    holdings,
    totalInvested: fromMinor(totalInvestedMinor),
    totalCurrentValue: fromMinor(totalCurrentMinor),
    totalUnrealizedPnL: fromMinor(totalUnrealizedMinor),
    totalRealizedPnL: fromMinor(totalRealizedMinor),
    totalPnL: fromMinor(totalPnLMinor),
    overallReturnPct,
    holdingsWithPriceCount,
    allocation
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

  if (info.txKind === 'investment_buy') {
    const fromName = accounts.find((a) => a.id === tx.fromAccountId)?.name || 'Bank';
    return `Invested from ${fromName}`;
  }

  if (info.txKind === 'investment_sell') {
    const toName = accounts.find((a) => a.id === tx.toAccountId)?.name || 'Bank';
    return `Redeemed to ${toName}`;
  }

  const acc = accounts.find((a) => a.id === tx.accountId);
  const app = paymentApps.find((p) => p.id === tx.paymentAppId);

  if (app && acc) return `${app.appName} → ${acc.name}`;
  if (acc) return acc.name;
  if (tx.paymentMode === 'Cash') return 'Cash Wallet';
  if (tx.appUsed && tx.appUsed !== 'None') return `${tx.appUsed}`;
  return 'Unassigned';
};

