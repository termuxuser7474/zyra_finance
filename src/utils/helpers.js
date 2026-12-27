import { formatMoney, toMinor, fromMinor } from './money.js';
import { classifyTransaction, getTransactionDate, getMixedAllocation, isRecordOnlyTransaction } from './financeEngine.js';

export const formatCurrency = (amount, currencySymbol = '₹', opts = {}) => {
  return formatMoney(amount, currencySymbol, { mode: 'auto', ...opts });
};

export const formatDate = (dateString) => {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
};

export const formatTime = (dateString) => {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

// --- Analytics Aggregation Helpers (Double-Count-Safe & Decimal-Exact) ---

/**
 * Groups true expense transactions by category (excludes transfers, CC payments, investment buys).
 */
export const groupByCategory = (transactions) => {
  const groupedMinor = {};

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isExpense) return;
    const cat = tx.category || 'Other';
    groupedMinor[cat] = (groupedMinor[cat] || 0) + toMinor(tx.amount);
  });

  return Object.keys(groupedMinor)
    .map((key) => ({ name: key, value: fromMinor(groupedMinor[key]) }))
    .sort((a, b) => b.value - a.value);
};

/**
 * Groups true income & expense transactions by month.
 */
export const groupByMonth = (transactions) => {
  const grouped = {};

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isIncome && !info.isExpense) return;

    const date = getTransactionDate(tx);
    if (!date) return;
    const sortKey = date.getFullYear() * 100 + date.getMonth();
    const monthYear = date.toLocaleString('en-IN', { month: 'short', year: 'numeric' });

    if (!grouped[monthYear]) {
      grouped[monthYear] = { name: monthYear, creditMinor: 0, debitMinor: 0, sortKey };
    }

    const minor = toMinor(tx.amount);
    if (info.isIncome) grouped[monthYear].creditMinor += minor;
    else if (info.isExpense) grouped[monthYear].debitMinor += minor;
  });

  return Object.values(grouped)
    .sort((a, b) => a.sortKey - b.sortKey)
    .map((m) => ({
      name: m.name,
      Credit: fromMinor(m.creditMinor),
      Debit: fromMinor(m.debitMinor)
    }));
};

/**
 * Groups true expenses by Payment Mode.
 * Splits Mixed transactions across Cash and their digital payment mode (e.g., UPI).
 */
export const groupByPaymentMode = (transactions) => {
  const groupedMinor = {};

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isExpense) return;
    if (info.isMixed) {
      const alloc = getMixedAllocation(tx);
      if (alloc && (alloc.cashMinor > 0 || alloc.digitalMinor > 0)) {
        if (alloc.cashMinor > 0) {
          groupedMinor.Cash = (groupedMinor.Cash || 0) + alloc.cashMinor;
        }
        if (alloc.digitalMinor > 0) {
          const dMode = alloc.digitalPaymentMode || 'UPI';
          groupedMinor[dMode] = (groupedMinor[dMode] || 0) + alloc.digitalMinor;
        }
        return;
      }
    }
    const mode = info.paymentInstrument === 'gift_card'
      ? 'Gift Card'
      : info.paymentInstrument === 'bnpl'
        ? 'BNPL'
        : (tx.paymentMode || 'Unknown');
    groupedMinor[mode] = (groupedMinor[mode] || 0) + toMinor(tx.amount);
  });

  return Object.keys(groupedMinor)
    .map((key) => ({ name: key, value: fromMinor(groupedMinor[key]) }))
    .sort((a, b) => b.value - a.value);
};

/**
 * Groups true expenses by Transaction Nature (Online vs Offline).
 * Handles both legacy { online, offline } and extended { cashAmount, digitalAmount } mixedSplit objects.
 */
export const groupByNature = (transactions) => {
  let onlineMinor = 0;
  let offlineMinor = 0;
  let otherMinor = 0;

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isExpense) return;
    const minor = toMinor(tx.amount);

    if (tx.transactionNature === 'Online') {
      onlineMinor += minor;
    } else if (tx.transactionNature === 'Offline') {
      offlineMinor += minor;
    } else if (tx.transactionNature === 'Mixed' && tx.mixedSplit) {
      const alloc = getMixedAllocation(tx);
      if (alloc) {
        onlineMinor += alloc.digitalMinor;
        offlineMinor += alloc.cashMinor;
      }
    } else if (info.paymentInstrument === 'cash' || tx.paymentMode === 'Cash') {
      offlineMinor += minor;
    } else if (
      ['UPI', 'Credit Card', 'Debit Card', 'Net Banking', 'Direct Transfer', 'Gift Card', 'BNPL'].includes(tx.paymentMode) ||
      ['credit_card', 'gift_card', 'bnpl'].includes(info.paymentInstrument)
    ) {
      onlineMinor += minor;
    } else {
      otherMinor += minor;
    }
  });

  return [
    { name: 'Online', value: fromMinor(onlineMinor) },
    { name: 'Offline', value: fromMinor(offlineMinor) },
    { name: 'Other / Unspecified', value: fromMinor(otherMinor) }
  ].filter((item) => item.value > 0);
};

/**
 * Groups true expenses by Bank / Cash / Card / Gift Card source.
 * Splits Mixed transactions between the Cash wallet and selected digital bank account.
 */
export const groupByAccount = (transactions, { accounts = [], creditCards = [], giftCards = [] } = {}) => {
  const groupedMinor = {};

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isExpense) return;

    if (info.isMixed) {
      const alloc = getMixedAllocation(tx);
      if (alloc && (alloc.cashMinor > 0 || alloc.digitalMinor > 0)) {
        if (alloc.cashMinor > 0) {
          const cAcc = accounts.find((a) => a.id === alloc.cashAccountId);
          const cLabel = cAcc ? cAcc.name : 'Cash Wallet';
          groupedMinor[cLabel] = (groupedMinor[cLabel] || 0) + alloc.cashMinor;
        }
        if (alloc.digitalMinor > 0) {
          const dAcc = accounts.find((a) => a.id === alloc.digitalAccountId);
          const dLabel = dAcc ? dAcc.name : (alloc.digitalAccountId ? 'Other Account' : 'Unassigned');
          groupedMinor[dLabel] = (groupedMinor[dLabel] || 0) + alloc.digitalMinor;
        }
        return;
      }
    }

    let label = 'Unassigned';
    if (info.paymentInstrument === 'gift_card' && tx.giftCardId) {
      const gc = giftCards.find((g) => g.id === tx.giftCardId);
      label = gc ? `${gc.name} (Gift Card)` : 'Gift Card';
    } else if (info.paymentInstrument === 'credit_card' && tx.creditCardId) {
      const cc = creditCards.find((c) => c.id === tx.creditCardId);
      label = cc ? `${cc.cardName} (Card)` : 'Credit Card';
    } else if (info.paymentInstrument === 'bnpl') {
      label = tx.bnplProvider ? `${tx.bnplProvider} (BNPL)` : 'BNPL';
    } else if (tx.accountId) {
      const acc = accounts.find((a) => a.id === tx.accountId);
      label = acc ? acc.name : 'Other Account';
    } else if (tx.paymentMode === 'Cash') {
      label = 'Cash Wallet';
    }

    groupedMinor[label] = (groupedMinor[label] || 0) + toMinor(tx.amount);
  });

  return Object.entries(groupedMinor)
    .map(([name, minor]) => ({ name, value: fromMinor(minor) }))
    .sort((a, b) => b.value - a.value);
};

/**
 * Groups true UPI/app expenses by Payment App.
 * Allocates only the digital portion of Mixed transactions to the selected payment app.
 */
export const groupByPaymentApp = (transactions, paymentApps = []) => {
  const groupedMinor = {};

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isExpense) return;

    if (info.isMixed) {
      const alloc = getMixedAllocation(tx);
      if (alloc && alloc.digitalMinor > 0) {
        let appLabel = null;
        if (alloc.digitalPaymentAppId) {
          const app = paymentApps.find((p) => p.id === alloc.digitalPaymentAppId);
          appLabel = app?.appName || null;
        }
        if (!appLabel && alloc.digitalAppUsed && alloc.digitalAppUsed !== 'None') {
          appLabel = alloc.digitalAppUsed;
        }
        if (appLabel) {
          groupedMinor[appLabel] = (groupedMinor[appLabel] || 0) + alloc.digitalMinor;
        }
      }
      return;
    }

    let label = null;
    if (tx.paymentAppId) {
      const app = paymentApps.find((p) => p.id === tx.paymentAppId);
      label = app?.appName || null;
    }
    if (!label && tx.appUsed && tx.appUsed !== 'None' && tx.appUsed !== 'Mixed/Multiple') {
      label = tx.appUsed;
    }
    if (!label) return;

    groupedMinor[label] = (groupedMinor[label] || 0) + toMinor(tx.amount);
  });

  return Object.entries(groupedMinor)
    .map(([name, minor]) => ({ name, value: fromMinor(minor) }))
    .sort((a, b) => b.value - a.value);
};

/**
 * Groups investment outflows vs redemptions by month separately from consumption expenses.
 */
export const groupInvestmentFlowsByMonth = (transactions = []) => {
  const grouped = {};
  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isInvestmentFlow) return;
    const date = getTransactionDate(tx);
    if (!date) return;
    const sortKey = date.getFullYear() * 100 + date.getMonth();
    const monthYear = date.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
    if (!grouped[monthYear]) {
      grouped[monthYear] = { name: monthYear, investedMinor: 0, redeemedMinor: 0, incomeMinor: 0, sortKey };
    }
    const minor = toMinor(tx.amount);
    if (info.txKind === 'investment_buy' || info.txKind === 'investment_fee') {
      grouped[monthYear].investedMinor += minor;
    } else if (info.txKind === 'investment_sell' || info.txKind === 'investment_withdrawal') {
      grouped[monthYear].redeemedMinor += minor;
    } else if (info.isInvestmentIncome) {
      grouped[monthYear].incomeMinor += minor;
    }
  });
  return Object.values(grouped)
    .sort((a, b) => a.sortKey - b.sortKey)
    .map((m) => ({
      name: m.name,
      Invested: fromMinor(m.investedMinor),
      Redeemed: fromMinor(m.redeemedMinor),
      Returns: fromMinor(m.incomeMinor)
    }));
};

/**
 * Calculates high-level summary: True Income and True Expenses (excluding transfers, CC payments, investments).
 * Reports investment outflows and historical Record Only totals separately.
 */
export const getAnalyticsSummary = (transactions) => {
  let incomeMinor = 0;
  let expenseMinor = 0;
  let investedMinor = 0;
  let redeemedMinor = 0;
  let dividendMinor = 0;
  let interestMinor = 0;
  let historicalExpenseMinor = 0;
  let historicalIncomeMinor = 0;

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    const minor = toMinor(tx.amount);
    if (isRecordOnlyTransaction(tx)) {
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
    } else if (info.txKind === 'investment_buy' || info.txKind === 'investment_fee') {
      investedMinor += minor;
    } else if (info.txKind === 'investment_sell' || info.txKind === 'investment_withdrawal') {
      redeemedMinor += minor;
    }
  });

  return {
    income: fromMinor(incomeMinor),
    expense: fromMinor(expenseMinor),
    invested: fromMinor(investedMinor),
    redeemed: fromMinor(redeemedMinor),
    dividends: fromMinor(dividendMinor),
    interest: fromMinor(interestMinor),
    historicalExpense: fromMinor(historicalExpenseMinor),
    historicalIncome: fromMinor(historicalIncomeMinor)
  };
};

/**
 * Sorts transactions primarily by logical date (descending), then createdAt (descending).
 */
export const sortByRecent = (transactions) => {
  return [...transactions].sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    if (dateA !== dateB) return dateB - dateA;
    const createdA = a.createdAt || dateA;
    const createdB = b.createdAt || dateB;
    return createdB - createdA;
  });
};
