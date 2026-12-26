import { formatMoney, toMinor, fromMinor } from './money.js';
import { classifyTransaction, getTransactionDate } from './financeEngine.js';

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
 */
export const groupByPaymentMode = (transactions) => {
  const groupedMinor = {};

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isExpense) return;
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
      onlineMinor += toMinor(tx.mixedSplit.online);
      offlineMinor += toMinor(tx.mixedSplit.offline);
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
 */
export const groupByAccount = (transactions, { accounts = [], creditCards = [], giftCards = [] } = {}) => {
  const groupedMinor = {};

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isExpense) return;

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
 */
export const groupByPaymentApp = (transactions, paymentApps = []) => {
  const groupedMinor = {};

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (!info.isExpense) return;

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
 * Calculates high-level summary: True Income and True Expenses (excluding transfers, CC payments, investments).
 */
export const getAnalyticsSummary = (transactions) => {
  let incomeMinor = 0;
  let expenseMinor = 0;

  transactions.forEach((tx) => {
    const info = classifyTransaction(tx);
    if (info.isIncome) incomeMinor += toMinor(tx.amount);
    else if (info.isExpense) expenseMinor += toMinor(tx.amount);
  });

  return {
    income: fromMinor(incomeMinor),
    expense: fromMinor(expenseMinor)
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
