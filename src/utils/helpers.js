export const formatCurrency = (amount, currencySymbol = '₹') => {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${currencySymbol}${formatted}`;
};

export const formatDate = (dateString) => {
  const options = { year: 'numeric', month: 'short', day: 'numeric' };
  return new Date(dateString).toLocaleDateString('en-IN', options);
};

export const formatTime = (dateString) => {
  const options = { hour: '2-digit', minute: '2-digit' };
  return new Date(dateString).toLocaleTimeString('en-IN', options);
};

// --- Analytics Aggregation Helpers ---

/**
 * Groups debit transactions by category.
 */
export const groupByCategory = (transactions) => {
  const debits = transactions.filter(tx => tx.type === 'Debit');
  
  const grouped = debits.reduce((acc, tx) => {
    acc[tx.category] = (acc[tx.category] || 0) + Number(tx.amount);
    return acc;
  }, {});

  return Object.keys(grouped).map(key => ({
    name: key,
    value: grouped[key]
  })).sort((a, b) => b.value - a.value); // Highest first
};

/**
 * Groups transactions by month (e.g. "Jan 2026").
 * Returns { name: 'Jan', Credit: 5000, Debit: 2000 }
 */
export const groupByMonth = (transactions) => {
  const grouped = transactions.reduce((acc, tx) => {
    const date = new Date(tx.date);
    const monthYear = date.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
    
    if (!acc[monthYear]) {
      acc[monthYear] = { name: monthYear, Credit: 0, Debit: 0, sortKey: date.getTime() };
    }
    
    if (tx.type === 'Credit') {
      acc[monthYear].Credit += Number(tx.amount);
    } else if (tx.type === 'Debit') {
      acc[monthYear].Debit += Number(tx.amount);
    }
    
    return acc;
  }, {});

  // Convert to array and sort chronologically mostly based on creation (oldest to newest for charts)
  return Object.values(grouped).sort((a, b) => a.sortKey - b.sortKey);
};

/**
 * Groups debit transactions by Payment Mode.
 */
export const groupByPaymentMode = (transactions) => {
  const debits = transactions.filter(tx => tx.type === 'Debit');
  
  const grouped = debits.reduce((acc, tx) => {
    const mode = tx.paymentMode || 'Unknown';
    acc[mode] = (acc[mode] || 0) + Number(tx.amount);
    return acc;
  }, {});

  return Object.keys(grouped).map(key => ({
    name: key,
    value: grouped[key]
  }));
};

/**
 * Groups debit transactions by Transaction Nature (Online vs Offline).
 */
export const groupByNature = (transactions) => {
  const debits = transactions.filter(tx => tx.type === 'Debit');
  
  let online = 0;
  let offline = 0;

  debits.forEach(tx => {
    if (tx.transactionNature === 'Online') {
      online += Number(tx.amount);
    } else if (tx.transactionNature === 'Offline') {
      offline += Number(tx.amount);
    } else if (tx.transactionNature === 'Mixed' && tx.mixedSplit) {
      online += Number(tx.mixedSplit.online || 0);
      offline += Number(tx.mixedSplit.offline || 0);
    }
  });

  return [
    { name: 'Online', value: online },
    { name: 'Offline', value: offline }
  ].filter(item => item.value > 0);
};

/**
 * Calculates high-level summary: Total Income, Total Expenses, Net Savings
 */
export const getAnalyticsSummary = (transactions) => {
  return transactions.reduce((acc, tx) => {
    if (tx.type === 'Credit') {
      acc.income += Number(tx.amount);
    } else if (tx.type === 'Debit') {
      acc.expense += Number(tx.amount);
    }
    return acc;
  }, { income: 0, expense: 0 });
};

/**
 * Sorts transactions primarily by logical date (descending).
 * If the logical dates are exactly the same, it sorts by createdAt (descending) 
 * so the most recently performed action stays at the top.
 */
export const sortByRecent = (transactions) => {
  return [...transactions].sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    
    // Sort primarily by Date
    if (dateA !== dateB) {
      return dateB - dateA;
    }
    
    // If Dates are identical, sort by exact creation time
    const createdA = a.createdAt || dateA;
    const createdB = b.createdAt || dateB;
    return createdB - createdA;
  });
};
