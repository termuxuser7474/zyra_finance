import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { storageService } from '../services/storageService';
import { getDemoPortfolio } from '../utils/dummyData';
import { useAuth } from './AuthContext';
import { sortByRecent } from '../utils/helpers';
import {
  DEFAULT_CASH_ACCOUNT_ID,
  DEFAULT_INVESTMENT_PLATFORMS,
  isFixedUnitInvestment,
  normalizeInvestmentSubCategory,
  isRecordOnlyTransaction,
  computeCashFlowSummary,
  computeAccountBalances,
  computeCreditCardBalances,
  computeBnplSummary,
  computeGiftCardBalances,
  computePortfolioMetrics,
  computePendingReceivables,
  computeNetWorth,
  getReminderUrgency,
  getNextDueDate,
  getTransactionDate
} from '../utils/financeEngine';
import { fromMinor, toMinor, safeAdd } from '../utils/money';

const FinanceContext = createContext(null);

const COLLECTIONS = [
  'accounts',
  'paymentApps',
  'creditCards',
  'bills',
  'reminders',
  'giftCards',
  'investments',
  'investmentGoals',
  'investmentPlatforms',
  'statements'
];

/**
 * Removes a single trade entry (by tradeId or sourceTransactionId) from an investment holding
 * and accurately recalculates quantity, avgPurchasePrice, investedAmount, realizedPnL, dividends, interest, fees.
 */
const reverseTradeFromHolding = (holding, matchTradeId, matchTxId) => {
  const trades = Array.isArray(holding.trades) ? holding.trades : [];
  const idx = trades.findIndex(
    (t) => (matchTradeId && t.id === matchTradeId) || (matchTxId && t.sourceTransactionId === matchTxId)
  );
  if (idx === -1) return { holding, removed: null };

  const removed = trades[idx];
  const remainingTrades = trades.filter((_, i) => i !== idx);
  const isFixed = isFixedUnitInvestment(holding.category);

  let nextQty = Number(holding.quantity) || 0;
  let nextInvestedMinor = toMinor(holding.investedAmount ?? 0);
  let nextAvg = Number(holding.avgPurchasePrice ?? holding.purchasePrice ?? 0);
  let nextRealizedMinor = toMinor(holding.realizedPnL || 0);
  let nextDividendMinor = toMinor(holding.dividendReceived || 0);
  let nextInterestMinor = toMinor(holding.interestReceived || 0);
  let nextFeesMinor = toMinor(holding.feesTotal || 0);

  const trQty = Number(removed.qty) || 0;
  const trTotalMinor = toMinor(removed.total ?? removed.amount ?? 0);

  if (removed.action === 'buy' || removed.action === 'additional') {
    if (isFixed) {
      nextInvestedMinor = Math.max(0, nextInvestedMinor - trTotalMinor);
      nextQty = 1;
      nextAvg = fromMinor(nextInvestedMinor);
    } else {
      const prevCostMinor = Math.round(toMinor(nextAvg) * nextQty);
      const newQty = Math.max(0, Number((nextQty - trQty).toFixed(4)));
      const newCostMinor = Math.max(0, prevCostMinor - trTotalMinor);
      nextQty = newQty;
      nextInvestedMinor = newCostMinor;
      nextAvg = newQty > 0 ? fromMinor(Math.round(newCostMinor / newQty)) : nextAvg;
    }
  } else if (removed.action === 'sell' || removed.action === 'partial_withdrawal' || removed.action === 'full_withdrawal') {
    const costSoldMinor = trTotalMinor - toMinor(removed.realizedPnL || 0);
    nextRealizedMinor -= toMinor(removed.realizedPnL || 0);
    if (isFixed) {
      nextInvestedMinor = Math.max(0, nextInvestedMinor + Math.max(0, costSoldMinor));
      nextQty = 1;
      nextAvg = fromMinor(nextInvestedMinor);
    } else {
      nextQty = Number((nextQty + trQty).toFixed(4));
      nextInvestedMinor = Math.max(0, Math.round(toMinor(nextAvg) * nextQty));
    }
  } else if (removed.action === 'dividend') {
    nextDividendMinor = Math.max(0, nextDividendMinor - trTotalMinor);
  } else if (removed.action === 'interest') {
    nextInterestMinor = Math.max(0, nextInterestMinor - trTotalMinor);
  } else if (removed.action === 'fee') {
    nextFeesMinor = Math.max(0, nextFeesMinor - trTotalMinor);
  }

  return {
    removed,
    holding: {
      ...holding,
      quantity: nextQty,
      avgPurchasePrice: nextAvg,
      purchasePrice: nextAvg,
      investedAmount: fromMinor(nextInvestedMinor),
      realizedPnL: fromMinor(nextRealizedMinor),
      dividendReceived: fromMinor(nextDividendMinor),
      interestReceived: fromMinor(nextInterestMinor),
      feesTotal: fromMinor(nextFeesMinor),
      status: holding.archived ? 'archived' : (isFixed ? (nextInvestedMinor > 0 ? 'active' : 'closed') : (nextQty > 0 ? 'active' : 'closed')),
      trades: remainingTrades,
      updatedAt: Date.now()
    }
  };
};

/**
 * Applies a single investment trade (buy/additional/sell/withdrawal/dividend/interest/fee/valuation_adjustment)
 * to a holding object immutably with decimal-safe minor units.
 */
const applyTradeToHolding = (holding, {
  tradeId,
  action,
  qty = 1,
  price = 0,
  totalAmt = 0,
  fees = 0,
  date,
  notes = '',
  sourceTransactionId = null,
  affectBalance = true
}) => {
  const isFixed = isFixedUnitInvestment(holding.category);
  const tradeDate = date ? new Date(date).toISOString() : new Date().toISOString();
  const totalMinor = toMinor(totalAmt);
  const feesMinor = toMinor(fees);
  const prevQty = Number(holding.quantity) || 0;
  const prevAvg = Number(holding.avgPurchasePrice ?? holding.purchasePrice ?? 0);
  const prevInvestedMinor = isFixed
    ? toMinor(holding.investedAmount ?? holding.principalAmount ?? prevAvg)
    : Math.round(toMinor(prevAvg) * prevQty);

  const existingTrades = Array.isArray(holding.trades) ? holding.trades : [];
  if (sourceTransactionId && existingTrades.some((t) => t.sourceTransactionId === sourceTransactionId)) {
    return { holding, tradeEntry: null };
  }

  let updatedHolding = { ...holding, updatedAt: Date.now() };
  let tradeEntry = {
    id: tradeId || uuidv4().slice(0, 8),
    action,
    qty: Number(qty) || (isFixed ? 1 : 0),
    price: fromMinor(toMinor(price)),
    total: fromMinor(totalMinor),
    fees: fromMinor(feesMinor),
    date: tradeDate,
    notes: notes || '',
    affectBalance: Boolean(affectBalance),
    sourceTransactionId: sourceTransactionId || null
  };

  if (action === 'buy' || action === 'additional') {
    if (isFixed) {
      const nextInvMinor = prevInvestedMinor + totalMinor;
      updatedHolding = {
        ...updatedHolding,
        quantity: 1,
        investedAmount: fromMinor(nextInvMinor),
        principalAmount: fromMinor(nextInvMinor),
        avgPurchasePrice: fromMinor(nextInvMinor),
        purchasePrice: fromMinor(nextInvMinor),
        feesTotal: fromMinor(toMinor(holding.feesTotal || 0) + feesMinor),
        status: holding.archived ? 'archived' : 'active'
      };
    } else {
      const effQty = Number(qty) > 0 ? Number(qty) : 1;
      const newQty = Number((prevQty + effQty).toFixed(4));
      const newCostMinor = prevInvestedMinor + totalMinor;
      const newAvg = fromMinor(Math.round(newCostMinor / newQty));
      updatedHolding = {
        ...updatedHolding,
        quantity: newQty,
        investedAmount: fromMinor(newCostMinor),
        avgPurchasePrice: newAvg,
        purchasePrice: newAvg,
        feesTotal: fromMinor(toMinor(holding.feesTotal || 0) + feesMinor),
        status: holding.archived ? 'archived' : 'active'
      };
    }
  } else if (action === 'sell' || action === 'partial_withdrawal' || action === 'full_withdrawal') {
    if (isFixed) {
      const isFull = action === 'full_withdrawal' || totalMinor >= prevInvestedMinor;
      const costSoldMinor = isFull ? prevInvestedMinor : Math.min(prevInvestedMinor, totalMinor);
      const realizedDeltaMinor = totalMinor - costSoldMinor;
      const remainingMinor = isFull ? 0 : Math.max(0, prevInvestedMinor - costSoldMinor);
      updatedHolding = {
        ...updatedHolding,
        quantity: isFull ? 0 : 1,
        investedAmount: fromMinor(remainingMinor),
        avgPurchasePrice: fromMinor(remainingMinor),
        purchasePrice: fromMinor(remainingMinor),
        realizedPnL: fromMinor(toMinor(holding.realizedPnL || 0) + realizedDeltaMinor),
        feesTotal: fromMinor(toMinor(holding.feesTotal || 0) + feesMinor),
        status: holding.archived ? 'archived' : (remainingMinor > 0 ? 'active' : 'closed')
      };
      tradeEntry.realizedPnL = fromMinor(realizedDeltaMinor);
    } else {
      const sellQty = action === 'full_withdrawal' ? prevQty : Math.min(prevQty, Number(qty) || 0);
      if (sellQty <= 0) throw new Error('Sell/withdrawal quantity must be positive and within your holding.');
      const costOfSoldMinor = Math.round(toMinor(prevAvg) * sellQty);
      const realizedDeltaMinor = totalMinor - costOfSoldMinor - feesMinor;
      const remainingQty = action === 'full_withdrawal' ? 0 : Math.max(0, Number((prevQty - sellQty).toFixed(4)));
      const remainingInvestedMinor = Math.round(toMinor(prevAvg) * remainingQty);
      updatedHolding = {
        ...updatedHolding,
        quantity: remainingQty,
        investedAmount: fromMinor(remainingInvestedMinor),
        realizedPnL: fromMinor(toMinor(holding.realizedPnL || 0) + realizedDeltaMinor),
        feesTotal: fromMinor(toMinor(holding.feesTotal || 0) + feesMinor),
        status: holding.archived ? 'archived' : (remainingQty > 0 ? 'active' : 'closed')
      };
      tradeEntry.qty = sellQty;
      tradeEntry.realizedPnL = fromMinor(realizedDeltaMinor);
    }
  } else if (action === 'dividend') {
    updatedHolding = {
      ...updatedHolding,
      dividendReceived: fromMinor(toMinor(holding.dividendReceived || 0) + totalMinor)
    };
  } else if (action === 'interest') {
    updatedHolding = {
      ...updatedHolding,
      interestReceived: fromMinor(toMinor(holding.interestReceived || 0) + totalMinor)
    };
  } else if (action === 'fee') {
    updatedHolding = {
      ...updatedHolding,
      feesTotal: fromMinor(toMinor(holding.feesTotal || 0) + totalMinor)
    };
  } else if (action === 'valuation_adjustment') {
    const newPrice = fromMinor(toMinor(price || totalAmt));
    const newValue = isFixed ? newPrice : fromMinor(Math.round(toMinor(newPrice) * prevQty));
    const hist = Array.isArray(holding.valuationHistory) ? holding.valuationHistory : [];
    const dateKey = tradeDate.slice(0, 10);
    const nextHist = [
      ...hist.filter((pt) => String(pt.date).slice(0, 10) !== dateKey),
      {
        date: dateKey,
        price: newPrice,
        qty: isFixed ? 1 : prevQty,
        value: newValue,
        investedAmount: fromMinor(prevInvestedMinor),
        source: 'manual'
      }
    ].sort((a, b) => a.date.localeCompare(b.date));
    updatedHolding = {
      ...updatedHolding,
      currentPrice: newPrice,
      currentNav: holding.category === 'mutual_fund' || holding.category === 'sip' ? newPrice : holding.currentNav,
      priceSource: 'manual',
      lastValuationDate: dateKey,
      valuationHistory: nextHist
    };
    tradeEntry.total = newValue;
    tradeEntry.price = newPrice;
  }

  updatedHolding.trades = [...existingTrades, tradeEntry];
  return { holding: updatedHolding, tradeEntry };
};

export const FinanceProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();

  const [transactions, setTransactions] = useState(() => storageService.getLocalTransactions());
  const [settings, setSettings] = useState(() => storageService.getLocalSettings());
  const [accounts, setAccounts] = useState(() => storageService.getLocalCollection('accounts'));
  const [paymentApps, setPaymentApps] = useState(() => storageService.getLocalCollection('paymentApps'));
  const [creditCards, setCreditCards] = useState(() => storageService.getLocalCollection('creditCards'));
  const [bills, setBills] = useState(() => storageService.getLocalCollection('bills'));
  const [reminders, setReminders] = useState(() => storageService.getLocalCollection('reminders'));
  const [giftCards, setGiftCards] = useState(() => storageService.getLocalCollection('giftCards'));
  const [investments, setInvestments] = useState(() => storageService.getLocalCollection('investments'));
  const [investmentGoals, setInvestmentGoals] = useState(() => storageService.getLocalCollection('investmentGoals'));
  const [investmentPlatforms, setInvestmentPlatforms] = useState(() => storageService.getLocalCollection('investmentPlatforms'));
  const [statements, setStatements] = useState(() => storageService.getLocalCollection('statements'));

  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const inFlightTxIdsRef = useRef(new Set());

  const getSetter = useCallback((colName) => {
    switch (colName) {
      case 'accounts': return setAccounts;
      case 'paymentApps': return setPaymentApps;
      case 'creditCards': return setCreditCards;
      case 'bills': return setBills;
      case 'reminders': return setReminders;
      case 'giftCards': return setGiftCards;
      case 'investments': return setInvestments;
      case 'investmentGoals': return setInvestmentGoals;
      case 'investmentPlatforms': return setInvestmentPlatforms;
      case 'statements': return setStatements;
      default: return null;
    }
  }, []);

  // Sync ALL collections with Firestore when authenticated (strictly UID-scoped)
  useEffect(() => {
    if (authLoading || !user) return;

    const unsubs = [];

    unsubs.push(
      storageService.syncFirestoreSettings(user.uid, (cloudSettings) => {
        setSettings(cloudSettings);
        if (cloudSettings.theme === 'dark') document.body.setAttribute('data-theme', 'dark');
        else document.body.removeAttribute('data-theme');
      })
    );

    unsubs.push(
      storageService.syncFirestoreTransactions(
        user.uid,
        (cloudData) => {
          setTransactions(cloudData);
          setLoading(false);
          setSyncError(null);
        },
        (err) => setSyncError(err?.message || 'Sync error')
      )
    );

    COLLECTIONS.forEach((col) => {
      const setter = getSetter(col);
      if (!setter) return;
      unsubs.push(
        storageService.syncFirestoreCollection(
          user.uid,
          col,
          (data) => setter(data),
          (err) => setSyncError(err?.message || `Failed to sync ${col}`)
        )
      );
    });

    return () => {
      unsubs.forEach((u) => typeof u === 'function' && u());
    };
  }, [user, authLoading, getSetter]);

  // Restore local sandbox snapshot on logout
  useEffect(() => {
    const handleLogout = () => {
      setTransactions(storageService.getLocalTransactions());
      const local = storageService.getLocalSettings();
      setSettings(local);
      if (local?.theme === 'dark') document.body.setAttribute('data-theme', 'dark');
      else document.body.removeAttribute('data-theme');
      setAccounts(storageService.getLocalCollection('accounts'));
      setPaymentApps(storageService.getLocalCollection('paymentApps'));
      setCreditCards(storageService.getLocalCollection('creditCards'));
      setBills(storageService.getLocalCollection('bills'));
      setReminders(storageService.getLocalCollection('reminders'));
      setGiftCards(storageService.getLocalCollection('giftCards'));
      setInvestments(storageService.getLocalCollection('investments'));
      setInvestmentGoals(storageService.getLocalCollection('investmentGoals'));
      setInvestmentPlatforms(storageService.getLocalCollection('investmentPlatforms'));
      setStatements(storageService.getLocalCollection('statements'));
      setSyncError(null);
    };

    window.addEventListener('zyra-logout', handleLogout);
    return () => window.removeEventListener('zyra-logout', handleLogout);
  }, []);

  // --------- GENERIC CRUD FACTORY ---------
  const saveItem = useCallback(async (colName, item) => {
    const setter = getSetter(colName);
    if (!setter) return null;

    const currentList = {
      accounts,
      paymentApps,
      creditCards,
      bills,
      reminders,
      giftCards,
      investments,
      investmentGoals,
      investmentPlatforms,
      statements
    }[colName] || [];

    const existing = item.id ? currentList.find((x) => x.id === item.id) : null;

    const record = {
      ...item,
      id: item.id || `${colName.slice(0, 3)}-${uuidv4().slice(0, 8)}`,
      updatedAt: Date.now(),
      createdAt: existing?.createdAt ?? item.createdAt ?? Date.now()
    };

    if (user) {
      try {
        // Wait for Firestore confirmation BEFORE mutating UI state so failed writes never leave ghost duplicates
        await storageService.saveFirestoreDoc(user.uid, colName, record);
      } catch (err) {
        const msg = err?.code === 'permission-denied' || String(err?.message || '').toLowerCase().includes('permission')
          ? `Firestore permission denied (${colName}). Verify firestore.rules is published in Firebase Console -> Firestore Database -> Rules.`
          : (err?.message || 'Failed to save to cloud.');
        throw new Error(msg);
      }
      setter((prev) => {
        const exists = prev.some((x) => x.id === record.id);
        return exists
          ? prev.map((x) => (x.id === record.id ? { ...x, ...record } : x))
          : [record, ...prev];
      });
      return record;
    }

    setter((prev) => {
      const exists = prev.some((x) => x.id === record.id);
      const updated = exists
        ? prev.map((x) => (x.id === record.id ? { ...x, ...record } : x))
        : [record, ...prev];
      storageService.saveLocalCollection(colName, updated);
      return updated;
    });
    return record;
  }, [user, getSetter, accounts, paymentApps, creditCards, bills, reminders, giftCards, investments, investmentGoals, investmentPlatforms, statements]);

  const deleteItem = useCallback(async (colName, id) => {
    const setter = getSetter(colName);
    if (!setter || !id) return;

    if (user) {
      try {
        await storageService.deleteFirestoreDoc(user.uid, colName, id);
      } catch (err) {
        const msg = err?.code === 'permission-denied' || String(err?.message || '').toLowerCase().includes('permission')
          ? 'Firestore permission denied. Publish the updated firestore.rules in Firebase Console -> Firestore Database -> Rules.'
          : (err?.message || 'Failed to delete from cloud.');
        throw new Error(msg);
      }
    }

    setter((prev) => {
      const updated = prev.filter((x) => x.id !== id);
      if (!user) storageService.saveLocalCollection(colName, updated);
      return updated;
    });
  }, [user, getSetter]);

  // --------- TRANSACTIONS ---------
  const formatFirestoreError = (err, label = 'cloud') => {
    const code = err?.code || '';
    const isPerm = code === 'permission-denied' || String(err?.message || '').toLowerCase().includes('permission');
    if (isPerm) {
      return `Firestore permission denied (${label}${code ? `: ${code}` : ''}). Publish the updated firestore.rules in Firebase Console -> Firestore Database -> Rules.`;
    }
    return err?.message || `Failed to save ${label}.`;
  };

  const normalizeTxPayload = (transaction, existing = null) => {
    const cleanAmount = fromMinor(toMinor(transaction.amount ?? existing?.amount));
    const txNature = transaction.transactionNature ?? existing?.transactionNature ?? 'Online';
    const isMixed = txNature === 'Mixed' && transaction.mixedSplit;
    const mixedSplit = isMixed
      ? {
          online: fromMinor(toMinor(transaction.mixedSplit.digitalAmount ?? transaction.mixedSplit.online ?? 0)),
          offline: fromMinor(toMinor(transaction.mixedSplit.cashAmount ?? transaction.mixedSplit.offline ?? 0)),
          cashAmount: fromMinor(toMinor(transaction.mixedSplit.cashAmount ?? transaction.mixedSplit.offline ?? 0)),
          digitalAmount: fromMinor(toMinor(transaction.mixedSplit.digitalAmount ?? transaction.mixedSplit.online ?? 0)),
          cashAccountId: transaction.mixedSplit.cashAccountId || DEFAULT_CASH_ACCOUNT_ID,
          digitalAccountId: transaction.mixedSplit.digitalAccountId || '',
          digitalPaymentAppId: transaction.mixedSplit.digitalPaymentAppId || '',
          digitalAppUsed: transaction.mixedSplit.digitalAppUsed || '',
          digitalPaymentMode: transaction.mixedSplit.digitalPaymentMode || 'UPI'
        }
      : null;

    const balanceImpact = transaction.balanceImpact || (transaction.isHistorical && transaction.affectBalance === false ? 'record_only' : 'affect_balance');
    const isHistorical = balanceImpact === 'record_only' ? true : Boolean(transaction.isHistorical);

    return {
      ...existing,
      ...transaction,
      id: existing?.id || transaction.id || uuidv4(),
      transactionNumber: transaction.transactionNumber || existing?.transactionNumber || `TX-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
      createdAt: existing?.createdAt ?? transaction.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      amount: cleanAmount,
      transactionNature: txNature,
      mixedSplit,
      balanceImpact,
      isHistorical,
      affectBalance: balanceImpact !== 'record_only'
    };
  };

  const addTransaction = useCallback(async (transaction) => {
    const candidateId = transaction.id || uuidv4();
    if (inFlightTxIdsRef.current.has(candidateId)) {
      throw new Error('This transaction is already being saved.');
    }
    inFlightTxIdsRef.current.add(candidateId);

    try {
      const existing = transactions.find((t) => t.id === candidateId) || null;
      const shouldSyncHolding =
        transaction.category === 'Investment' &&
        transaction.affectHolding !== false &&
        (transaction.linkedInvestmentId || transaction.createNewInvestment) &&
        !existing;

      let invToSave = null;
      let txOverrides = {};

      if (shouldSyncHolding) {
        const subCat = normalizeInvestmentSubCategory(transaction.investmentSubCategory || transaction.subCategory);
        const isFixed = isFixedUnitInvestment(subCat);
        const qty = Number(transaction.investmentQty) > 0 ? Number(transaction.investmentQty) : 1;
        const unitPrice = Number(transaction.investmentPrice) > 0
          ? fromMinor(toMinor(transaction.investmentPrice))
          : (isFixed ? fromMinor(toMinor(transaction.amount)) : fromMinor(Math.round(toMinor(transaction.amount) / qty)));
        const tradeId = `tr-${uuidv4().slice(0, 8)}`;

        if (transaction.linkedInvestmentId) {
          const target = investments.find((h) => h.id === transaction.linkedInvestmentId);
          if (target) {
            const action = transaction.investmentAction || 'additional';
            const res = applyTradeToHolding(target, {
              tradeId,
              action,
              qty,
              price: unitPrice,
              totalAmt: transaction.amount,
              fees: transaction.investmentFees || 0,
              date: transaction.date,
              notes: transaction.description,
              sourceTransactionId: candidateId,
              affectBalance: transaction.balanceImpact !== 'record_only'
            });
            invToSave = res.holding;
            txOverrides = {
              investmentId: target.id,
              linkedInvestmentId: target.id,
              investmentTradeId: res.tradeEntry?.id || tradeId,
              createNewInvestment: false
            };
          }
        } else if (transaction.createNewInvestment) {
          // Prevent duplicate creation linked to same sourceTransactionId
          const existingBySource = investments.find((h) => h.sourceTransactionId === candidateId);
          if (!existingBySource) {
            const newInvId = `inv-${uuidv4().slice(0, 8)}`;
            const newInv = {
              id: newInvId,
              name: (transaction.newInvestmentName || transaction.description || 'New Investment').trim(),
              symbol: '',
              exchange: '',
              category: subCat,
              subCategory: subCat,
              platform: transaction.investmentPlatform || 'Other Platforms',
              quantity: isFixed ? 1 : qty,
              avgPurchasePrice: isFixed ? fromMinor(toMinor(transaction.amount)) : unitPrice,
              purchasePrice: isFixed ? fromMinor(toMinor(transaction.amount)) : unitPrice,
              investedAmount: fromMinor(toMinor(transaction.amount)),
              currentPrice: null,
              priceSource: 'manual',
              investmentDate: (transaction.date || new Date().toISOString()).slice(0, 10),
              realizedPnL: 0,
              dividendReceived: 0,
              interestReceived: 0,
              feesTotal: fromMinor(toMinor(transaction.investmentFees || 0)),
              goalId: transaction.investmentGoalId || '',
              status: 'active',
              archived: false,
              sourceTransactionId: candidateId,
              notes: transaction.description || '',
              trades: [
                {
                  id: tradeId,
                  action: 'buy',
                  qty: isFixed ? 1 : qty,
                  price: isFixed ? fromMinor(toMinor(transaction.amount)) : unitPrice,
                  total: fromMinor(toMinor(transaction.amount)),
                  fees: fromMinor(toMinor(transaction.investmentFees || 0)),
                  date: transaction.date || new Date().toISOString(),
                  notes: transaction.description || '',
                  affectBalance: transaction.balanceImpact !== 'record_only',
                  sourceTransactionId: candidateId
                }
              ],
              valuationHistory: [],
              createdAt: Date.now(),
              updatedAt: Date.now()
            };
            invToSave = newInv;
            txOverrides = {
              investmentId: newInvId,
              linkedInvestmentId: newInvId,
              investmentTradeId: tradeId,
              createNewInvestment: false
            };
          }
        }
      }

      const tx = normalizeTxPayload({ ...transaction, ...txOverrides, id: candidateId }, existing);

      if (user) {
        try {
          if (invToSave) {
            await storageService.commitFirestoreBatch(user.uid, [
              { type: 'set', colName: 'transactions', id: tx.id, data: tx },
              { type: 'set', colName: 'investments', id: invToSave.id, data: invToSave }
            ]);
          } else {
            await storageService.saveFirestoreTransaction(user.uid, tx);
          }
        } catch (err) {
          throw new Error(formatFirestoreError(err, 'transactions'));
        }
      }

      setTransactions((prev) => {
        const updated = [tx, ...prev.filter((t) => t.id !== tx.id)];
        const sorted = sortByRecent(updated);
        if (!user) storageService.saveLocalTransactions(sorted);
        return sorted;
      });

      if (invToSave) {
        setInvestments((prev) => {
          const exists = prev.some((h) => h.id === invToSave.id);
          const updated = exists ? prev.map((h) => (h.id === invToSave.id ? invToSave : h)) : [invToSave, ...prev];
          if (!user) storageService.saveLocalCollection('investments', updated);
          return updated;
        });
      }

      return tx;
    } finally {
      inFlightTxIdsRef.current.delete(candidateId);
    }
  }, [user, transactions, investments]);

  const updateTransaction = useCallback(async (id, updatedData) => {
    const existing = transactions.find((t) => t.id === id);
    if (!existing) {
      throw new Error('Transaction not found.');
    }

    const invMap = new Map(investments.map((h) => [h.id, h]));
    const modifiedInvIds = new Set();
    const deletedInvIds = new Set();

    // 1. Reverse previous holding link if present
    const prevInvId = existing.linkedInvestmentId || existing.investmentId;
    const prevShouldHold = existing.affectHolding !== false && Boolean(prevInvId);
    const nextInvId = updatedData.linkedInvestmentId ?? updatedData.investmentId ?? '';
    const nextIsInvestment = (updatedData.category ?? existing.category) === 'Investment';
    const nextShouldHold = nextIsInvestment && updatedData.affectHolding !== false && (Boolean(nextInvId) || Boolean(updatedData.createNewInvestment));

    const tradeChanged =
      prevInvId !== nextInvId ||
      prevShouldHold !== nextShouldHold ||
      toMinor(existing.amount) !== toMinor(updatedData.amount ?? existing.amount) ||
      existing.investmentAction !== updatedData.investmentAction ||
      Number(existing.investmentQty || 0) !== Number(updatedData.investmentQty || 0) ||
      toMinor(existing.investmentPrice || 0) !== toMinor(updatedData.investmentPrice || 0);

    let nextTxOverrides = {};

    if (tradeChanged && prevShouldHold && prevInvId && invMap.has(prevInvId)) {
      const oldHolding = invMap.get(prevInvId);
      // Only remove the whole holding if it was exclusively created by this tx and has <= 1 trade
      if (oldHolding.sourceTransactionId === id && (oldHolding.trades || []).length <= 1 && !nextShouldHold) {
        deletedInvIds.add(prevInvId);
        invMap.delete(prevInvId);
      } else {
        const { holding: reversed } = reverseTradeFromHolding(oldHolding, existing.investmentTradeId, id);
        invMap.set(prevInvId, reversed);
        modifiedInvIds.add(prevInvId);
      }
    }

    // 2. Apply updated holding link if applicable
    if (tradeChanged && nextShouldHold) {
      const subCat = normalizeInvestmentSubCategory(updatedData.investmentSubCategory || updatedData.subCategory || existing.subCategory);
      const isFixed = isFixedUnitInvestment(subCat);
      const amt = fromMinor(toMinor(updatedData.amount ?? existing.amount));
      const qty = Number(updatedData.investmentQty) > 0 ? Number(updatedData.investmentQty) : 1;
      const unitPrice = Number(updatedData.investmentPrice) > 0
        ? fromMinor(toMinor(updatedData.investmentPrice))
        : (isFixed ? amt : fromMinor(Math.round(toMinor(amt) / qty)));
      const tradeId = `tr-${uuidv4().slice(0, 8)}`;

      if (nextInvId && invMap.has(nextInvId)) {
        const target = invMap.get(nextInvId);
        const res = applyTradeToHolding(target, {
          tradeId,
          action: updatedData.investmentAction || 'additional',
          qty,
          price: unitPrice,
          totalAmt: amt,
          fees: updatedData.investmentFees || 0,
          date: updatedData.date || existing.date,
          notes: updatedData.description || existing.description,
          sourceTransactionId: id,
          affectBalance: updatedData.balanceImpact !== 'record_only'
        });
        invMap.set(nextInvId, res.holding);
        modifiedInvIds.add(nextInvId);
        deletedInvIds.delete(nextInvId);
        nextTxOverrides = {
          investmentId: nextInvId,
          linkedInvestmentId: nextInvId,
          investmentTradeId: res.tradeEntry?.id || tradeId,
          createNewInvestment: false
        };
      } else if (updatedData.createNewInvestment) {
        const newInvId = `inv-${uuidv4().slice(0, 8)}`;
        const newInv = {
          id: newInvId,
          name: (updatedData.newInvestmentName || updatedData.description || 'New Investment').trim(),
          symbol: '',
          exchange: '',
          category: subCat,
          subCategory: subCat,
          platform: updatedData.investmentPlatform || 'Other Platforms',
          quantity: isFixed ? 1 : qty,
          avgPurchasePrice: isFixed ? amt : unitPrice,
          purchasePrice: isFixed ? amt : unitPrice,
          investedAmount: amt,
          currentPrice: null,
          priceSource: 'manual',
          investmentDate: (updatedData.date || existing.date || new Date().toISOString()).slice(0, 10),
          realizedPnL: 0,
          dividendReceived: 0,
          interestReceived: 0,
          feesTotal: fromMinor(toMinor(updatedData.investmentFees || 0)),
          goalId: updatedData.investmentGoalId || '',
          status: 'active',
          archived: false,
          sourceTransactionId: id,
          notes: updatedData.description || '',
          trades: [
            {
              id: tradeId,
              action: 'buy',
              qty: isFixed ? 1 : qty,
              price: isFixed ? amt : unitPrice,
              total: amt,
              fees: fromMinor(toMinor(updatedData.investmentFees || 0)),
              date: updatedData.date || existing.date || new Date().toISOString(),
              notes: updatedData.description || '',
              affectBalance: updatedData.balanceImpact !== 'record_only',
              sourceTransactionId: id
            }
          ],
          valuationHistory: [],
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        invMap.set(newInvId, newInv);
        modifiedInvIds.add(newInvId);
        nextTxOverrides = {
          investmentId: newInvId,
          linkedInvestmentId: newInvId,
          investmentTradeId: tradeId,
          createNewInvestment: false
        };
      }
    } else if (!nextShouldHold && nextIsInvestment === false) {
      nextTxOverrides = {
        investmentId: '',
        linkedInvestmentId: '',
        investmentTradeId: '',
        createNewInvestment: false
      };
    }

    const targetTransaction = normalizeTxPayload({ ...updatedData, ...nextTxOverrides }, existing);

    if (user) {
      try {
        const ops = [{ type: 'set', colName: 'transactions', id, data: targetTransaction }];
        modifiedInvIds.forEach((invId) => {
          if (invMap.has(invId)) {
            ops.push({ type: 'set', colName: 'investments', id: invId, data: invMap.get(invId) });
          }
        });
        deletedInvIds.forEach((invId) => {
          ops.push({ type: 'delete', colName: 'investments', id: invId });
        });
        if (ops.length > 1) {
          await storageService.commitFirestoreBatch(user.uid, ops);
        } else {
          await storageService.saveFirestoreTransaction(user.uid, targetTransaction);
        }
      } catch (err) {
        throw new Error(formatFirestoreError(err, 'transactions'));
      }
    }

    setTransactions((prev) => {
      const updated = prev.map((t) => (t.id === id ? targetTransaction : t));
      const sorted = sortByRecent(updated);
      if (!user) storageService.saveLocalTransactions(sorted);
      return sorted;
    });

    if (modifiedInvIds.size > 0 || deletedInvIds.size > 0) {
      setInvestments(() => {
        const nextList = Array.from(invMap.values());
        if (!user) storageService.saveLocalCollection('investments', nextList);
        return nextList;
      });
    }

    return targetTransaction;
  }, [user, transactions, investments]);

  const deleteTransaction = useCallback(async (id) => {
    const deletedTx = transactions.find((t) => t.id === id);
    if (!deletedTx) return;

    let reversedTx = null;
    if (deletedTx.settledTransactionId != null) {
      const orig = transactions.find((t) => t.id === deletedTx.settledTransactionId);
      if (orig?.split?.owes && orig.split.owes[deletedTx.settledOweIndex]) {
        const newOwes = [...orig.split.owes];
        newOwes[deletedTx.settledOweIndex] = {
          ...newOwes[deletedTx.settledOweIndex],
          settled: false
        };
        reversedTx = {
          ...orig,
          split: { ...orig.split, owes: newOwes },
          createdAt: orig.createdAt ?? Date.now(),
          updatedAt: Date.now()
        };
      }
    }

    // Reverse linked investment trade / delete auto-created holding if exclusive
    let invToSave = null;
    let invIdToDelete = null;
    const linkedInvId = deletedTx.linkedInvestmentId || deletedTx.investmentId;
    if (linkedInvId && deletedTx.affectHolding !== false) {
      const holding = investments.find((h) => h.id === linkedInvId);
      if (holding) {
        if (holding.sourceTransactionId === id && (holding.trades || []).length <= 1) {
          invIdToDelete = holding.id;
        } else {
          const { holding: nextHolding, removed } = reverseTradeFromHolding(holding, deletedTx.investmentTradeId, id);
          if (removed) invToSave = nextHolding;
        }
      }
    }

    if (user) {
      try {
        const ops = [{ type: 'delete', colName: 'transactions', id }];
        if (reversedTx) ops.push({ type: 'set', colName: 'transactions', id: reversedTx.id, data: reversedTx });
        if (invToSave) ops.push({ type: 'set', colName: 'investments', id: invToSave.id, data: invToSave });
        if (invIdToDelete) ops.push({ type: 'delete', colName: 'investments', id: invIdToDelete });
        await storageService.commitFirestoreBatch(user.uid, ops);
      } catch (err) {
        throw new Error(formatFirestoreError(err, 'transactions'));
      }
    }

    setTransactions((prev) => {
      let updated = prev.filter((t) => t.id !== id);
      if (reversedTx) {
        updated = updated.map((t) => (t.id === reversedTx.id ? reversedTx : t));
      }
      if (!user) storageService.saveLocalTransactions(updated);
      return updated;
    });

    if (invToSave || invIdToDelete) {
      setInvestments((prev) => {
        let updated = invIdToDelete ? prev.filter((h) => h.id !== invIdToDelete) : prev;
        if (invToSave) updated = updated.map((h) => (h.id === invToSave.id ? invToSave : h));
        if (!user) storageService.saveLocalCollection('investments', updated);
        return updated;
      });
    }
  }, [user, transactions, investments]);

  const settleDebtTransaction = useCallback(async (debt) => {
    let originalTxToSave = null;
    const orig = transactions.find((t) => t.id === debt.transactionId);
    if (orig?.split?.owes && orig.split.owes[debt.oweIndex]) {
      const newOwes = [...orig.split.owes];
      newOwes[debt.oweIndex] = { ...newOwes[debt.oweIndex], settled: true };
      originalTxToSave = {
        ...orig,
        split: { ...orig.split, owes: newOwes },
        createdAt: orig.createdAt ?? Date.now(),
        updatedAt: Date.now()
      };
    }

    const settlementTx = {
      id: `settle-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      amount: fromMinor(toMinor(debt.amount)),
      type: 'Credit',
      txKind: 'income',
      paymentInstrument: debt.customPaymentMode === 'Cash' ? 'cash' : 'bank',
      accountId: debt.customAccountId || (debt.customPaymentMode === 'Cash' ? DEFAULT_CASH_ACCOUNT_ID : ''),
      category: 'Other',
      date: new Date().toISOString(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      description: `Received money from ${debt.name} for split: ${debt.description || 'Debt'} (Ref: ${debt.transactionNumber || debt.transactionId})`,
      paymentMode: debt.customPaymentMode || 'Cash',
      transactionNature: debt.customTransactionNature || 'Offline',
      forWhom: 'Self',
      settledTransactionId: debt.transactionId,
      settledOweIndex: debt.oweIndex,
      transactionNumber: `TX-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`
    };

    if (user) {
      try {
        const ops = [{ type: 'set', colName: 'transactions', id: settlementTx.id, data: settlementTx }];
        if (originalTxToSave) {
          ops.push({ type: 'set', colName: 'transactions', id: originalTxToSave.id, data: originalTxToSave });
        }
        await storageService.commitFirestoreBatch(user.uid, ops);
      } catch (err) {
        throw new Error(formatFirestoreError(err, 'transactions'));
      }
    }

    setTransactions((prev) => {
      const updated = originalTxToSave
        ? prev.map((t) => (t.id === originalTxToSave.id ? originalTxToSave : t))
        : prev;
      const sorted = sortByRecent([settlementTx, ...updated]);
      if (!user) storageService.saveLocalTransactions(sorted);
      return sorted;
    });

    return settlementTx;
  }, [user, transactions]);

  // --------- INTERNAL TRANSFERS (Bank <-> Bank, Bank <-> Cash) ---------
  const recordTransfer = useCallback(async ({ fromAccountId, toAccountId, amount, date, description, paymentMode = 'Net Banking' }) => {
    const cleanAmt = fromMinor(toMinor(amount));
    if (!fromAccountId || !toAccountId || fromAccountId === toAccountId || cleanAmt <= 0) {
      throw new Error('Select two different accounts and a valid amount.');
    }

    const fromAcc = accounts.find((a) => a.id === fromAccountId);
    const toAcc = accounts.find((a) => a.id === toAccountId);

    const tx = {
      id: `tr-${uuidv4().slice(0, 10)}`,
      transactionNumber: `TR-${Date.now().toString().slice(-5)}`,
      amount: cleanAmt,
      type: 'Debit', // Kept 'Debit' for Firestore rule compatibility; neutralized via txKind='transfer'
      txKind: 'transfer',
      paymentInstrument: fromAcc?.accountType === 'cash' ? 'cash' : 'bank',
      fromAccountId,
      toAccountId,
      category: 'Other',
      subCategory: toAcc?.accountType === 'cash'
        ? 'Cash Withdrawal'
        : fromAcc?.accountType === 'cash'
          ? 'Cash Deposit'
          : 'Internal Transfer',
      date: date ? new Date(date).toISOString() : new Date().toISOString(),
      createdAt: Date.now(),
      paymentMode,
      transactionNature: (fromAcc?.accountType === 'cash' || toAcc?.accountType === 'cash') ? 'Offline' : 'Online',
      description: description?.trim() || `Transfer: ${fromAcc?.name || 'Account'} → ${toAcc?.name || 'Account'}`,
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    };

    return addTransaction(tx);
  }, [accounts, addTransaction]);

  // --------- CREDIT CARD BILL PAYMENT (Liability Settlement) ---------
  const recordCreditCardPayment = useCallback(async ({ creditCardId, fromAccountId, amount, date, description, paymentMode = 'Net Banking' }) => {
    const cleanAmt = fromMinor(toMinor(amount));
    if (!creditCardId || !fromAccountId || cleanAmt <= 0) {
      throw new Error('Select a card, source account, and valid amount.');
    }
    const card = creditCards.find((c) => c.id === creditCardId);
    const acc = accounts.find((a) => a.id === fromAccountId);

    const tx = {
      id: `ccpay-${uuidv4().slice(0, 10)}`,
      transactionNumber: `PY-${Date.now().toString().slice(-5)}`,
      amount: cleanAmt,
      type: 'Debit', // Neutralized as liability settlement via txKind='cc_payment'
      txKind: 'cc_payment',
      paymentInstrument: acc?.accountType === 'cash' ? 'cash' : 'bank',
      fromAccountId,
      creditCardId,
      category: 'Bills',
      subCategory: 'Card Settlement',
      date: date ? new Date(date).toISOString() : new Date().toISOString(),
      createdAt: Date.now(),
      paymentMode,
      transactionNature: acc?.accountType === 'cash' ? 'Offline' : 'Online',
      description: description?.trim() || `Bill payment for ${card?.cardName || 'Credit Card'}`,
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    };

    return addTransaction(tx);
  }, [accounts, creditCards, addTransaction]);

  // --------- REMINDER COMPLETION (Supports recurrence + optional bill/tx logging) ---------
  const markReminderPaid = useCallback(async (reminder, { logTransaction = false, accountId = '' } = {}) => {
    const todayISO = new Date().toISOString().slice(0, 10);

    // 1. Optional ledger record
    if (logTransaction && Number(reminder.amount) > 0) {
      if (reminder.creditCardId && (accountId || reminder.accountId)) {
        await recordCreditCardPayment({
          creditCardId: reminder.creditCardId,
          fromAccountId: accountId || reminder.accountId,
          amount: reminder.amount,
          date: todayISO,
          description: `Paid reminder: ${reminder.title}`
        });
      } else {
        await addTransaction({
          amount: reminder.amount,
          type: 'Debit',
          txKind: 'expense',
          paymentInstrument: (accountId || reminder.accountId) === DEFAULT_CASH_ACCOUNT_ID ? 'cash' : 'bank',
          accountId: accountId || reminder.accountId || undefined,
          category: 'Bills',
          subCategory: reminder.category || 'Bill Payment',
          date: new Date().toISOString(),
          paymentMode: (accountId || reminder.accountId) === DEFAULT_CASH_ACCOUNT_ID ? 'Cash' : 'UPI',
          transactionNature: (accountId || reminder.accountId) === DEFAULT_CASH_ACCOUNT_ID ? 'Offline' : 'Online',
          description: reminder.title,
          reminderId: reminder.id,
          forWhom: 'Self',
          split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
        });
      }
    }

    // 2. Archive paid bill history record
    await saveItem('bills', {
      id: `bill-${uuidv4().slice(0, 8)}`,
      title: reminder.title,
      category: reminder.category || 'Custom Payment',
      amount: fromMinor(toMinor(reminder.amount)),
      billingMonth: (reminder.dueDate || todayISO).slice(0, 7),
      dueDate: reminder.dueDate || todayISO,
      paidDate: todayISO,
      accountId: accountId || reminder.accountId || '',
      creditCardId: reminder.creditCardId || '',
      status: 'paid',
      notes: reminder.description || 'Recorded from payment reminder'
    });

    // 3. Advance recurring reminder OR mark one-time paid
    if (reminder.recurrence && reminder.recurrence !== 'once') {
      const nextDue = getNextDueDate(reminder.dueDate, reminder.recurrence, reminder.customDays);
      await saveItem('reminders', {
        ...reminder,
        dueDate: nextDue,
        lastPaidDate: todayISO,
        status: 'pending'
      });
    } else {
      await saveItem('reminders', {
        ...reminder,
        status: 'paid',
        lastPaidDate: todayISO
      });
    }
  }, [saveItem, addTransaction, recordCreditCardPayment]);

  // --------- INVESTMENT TRANSACTIONS (ALL 9 TYPES, ATOMIC LEDGER SYNC) ---------
  const recordInvestmentTrade = useCallback(async ({
    investment,
    action = 'buy',
    quantity = 1,
    pricePerUnit = 0,
    amount = null,
    fees = 0,
    accountId = '',
    date,
    notes = '',
    affectBalance = true
  }) => {
    const isFixed = isFixedUnitInvestment(investment.category);
    const tradeDate = date ? new Date(date).toISOString() : new Date().toISOString();
    const tradeId = `tr-${uuidv4().slice(0, 8)}`;

    let qty = Number(quantity) || 0;
    let price = fromMinor(toMinor(pricePerUnit));
    let totalAmt = amount !== null && amount !== undefined && amount !== ''
      ? fromMinor(toMinor(amount))
      : fromMinor(Math.round(toMinor(price) * (isFixed ? 1 : qty)));

    if (action === 'valuation_adjustment') {
      if (price <= 0 && totalAmt <= 0) throw new Error('Enter a valid market price or valuation.');
      const val = price > 0 ? price : totalAmt;
      const { holding: updatedInv } = applyTradeToHolding(investment, {
        tradeId,
        action: 'valuation_adjustment',
        qty: isFixed ? 1 : (Number(investment.quantity) || 1),
        price: val,
        totalAmt: val,
        date: tradeDate,
        notes,
        affectBalance: false
      });
      await saveItem('investments', updatedInv);
      return updatedInv;
    }

    if (['dividend', 'interest', 'fee'].includes(action)) {
      if (totalAmt <= 0) throw new Error('Amount must be greater than zero.');
      qty = 1;
      price = totalAmt;
    } else if (action === 'full_withdrawal') {
      qty = isFixed ? 1 : (Number(investment.quantity) || 0);
      if (totalAmt <= 0 && price > 0) totalAmt = fromMinor(Math.round(toMinor(price) * (isFixed ? 1 : qty)));
      if (totalAmt <= 0) throw new Error('Enter a valid withdrawal amount.');
      if (!isFixed && qty > 0) price = fromMinor(Math.round(toMinor(totalAmt) / qty));
    } else {
      if (!isFixed && qty <= 0) throw new Error('Quantity must be greater than zero.');
      if (totalAmt <= 0) throw new Error('Amount / price must be greater than zero.');
      if (!isFixed && action === 'sell' && qty > (Number(investment.quantity) || 0)) {
        throw new Error(`Cannot sell ${qty} units — you hold ${investment.quantity}.`);
      }
      if (!isFixed && action === 'partial_withdrawal' && qty > (Number(investment.quantity) || 0)) {
        throw new Error(`Cannot withdraw ${qty} units — you hold ${investment.quantity}.`);
      }
    }

    const shouldCreateTx = Boolean(accountId) || ['buy', 'additional', 'sell', 'partial_withdrawal', 'full_withdrawal', 'dividend', 'interest', 'fee'].includes(action);
    const txId = shouldCreateTx ? `invtx-${uuidv4().slice(0, 8)}` : null;

    const { holding: updatedInv, tradeEntry } = applyTradeToHolding(investment, {
      tradeId,
      action,
      qty,
      price,
      totalAmt,
      fees,
      date: tradeDate,
      notes,
      sourceTransactionId: txId,
      affectBalance: Boolean(accountId) && affectBalance
    });

    let ledgerTx = null;
    if (shouldCreateTx && (accountId || !affectBalance)) {
      const isOutflow = action === 'buy' || action === 'additional' || action === 'fee';
      const txKindMap = {
        buy: 'investment_buy',
        additional: 'investment_buy',
        sell: 'investment_sell',
        partial_withdrawal: 'investment_withdrawal',
        full_withdrawal: 'investment_withdrawal',
        dividend: 'investment_dividend',
        interest: 'investment_interest',
        fee: 'investment_fee'
      };
      const labelMap = {
        buy: `Buy ${investment.symbol || investment.name}`,
        additional: `Additional investment: ${investment.symbol || investment.name}`,
        sell: `Sell ${investment.symbol || investment.name}`,
        partial_withdrawal: `Partial withdrawal: ${investment.name}`,
        full_withdrawal: `Full withdrawal: ${investment.name}`,
        dividend: `Dividend from ${investment.name}`,
        interest: `Interest from ${investment.name}`,
        fee: `Fees & charges: ${investment.name}`
      };

      const effAffectBalance = Boolean(accountId) && affectBalance;
      ledgerTx = {
        id: txId,
        transactionNumber: `IV-${Date.now().toString().slice(-5)}`,
        amount: totalAmt,
        type: isOutflow ? 'Debit' : 'Credit',
        txKind: txKindMap[action] || 'investment_buy',
        paymentInstrument: accountId === DEFAULT_CASH_ACCOUNT_ID ? 'cash' : 'bank',
        accountId: accountId || '',
        fromAccountId: isOutflow && accountId ? accountId : '',
        toAccountId: !isOutflow && accountId ? accountId : '',
        investmentId: updatedInv.id,
        linkedInvestmentId: updatedInv.id,
        investmentTradeId: tradeEntry?.id || tradeId,
        investmentAction: action,
        investmentSubCategory: investment.category,
        investmentPlatform: investment.platform || '',
        investmentQty: qty,
        investmentPrice: price,
        investmentFees: fromMinor(toMinor(fees)),
        affectHolding: true,
        affectBalance: effAffectBalance,
        balanceImpact: effAffectBalance ? 'affect_balance' : 'record_only',
        isHistorical: !effAffectBalance,
        category: 'Investment',
        subCategory: investment.category,
        date: tradeDate,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        paymentMode: accountId === DEFAULT_CASH_ACCOUNT_ID ? 'Cash' : 'Net Banking',
        transactionNature: accountId === DEFAULT_CASH_ACCOUNT_ID ? 'Offline' : 'Online',
        description: notes?.trim() || labelMap[action] || investment.name,
        forWhom: 'Self',
        mixedSplit: null,
        split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
      };
    }

    if (user) {
      try {
        const ops = [{ type: 'set', colName: 'investments', id: updatedInv.id, data: updatedInv }];
        if (ledgerTx) ops.push({ type: 'set', colName: 'transactions', id: ledgerTx.id, data: ledgerTx });
        await storageService.commitFirestoreBatch(user.uid, ops);
      } catch (err) {
        throw new Error(formatFirestoreError(err, 'investments'));
      }
    }

    setInvestments((prev) => {
      const updated = prev.map((h) => (h.id === updatedInv.id ? updatedInv : h));
      if (!user) storageService.saveLocalCollection('investments', updated);
      return updated;
    });

    if (ledgerTx) {
      setTransactions((prev) => {
        const sorted = sortByRecent([ledgerTx, ...prev.filter((t) => t.id !== ledgerTx.id)]);
        if (!user) storageService.saveLocalTransactions(sorted);
        return sorted;
      });
    }

    return updatedInv;
  }, [user, saveItem]);

  const updateInvestmentValuation = useCallback(async (investment, newPrice, date, notes = '') => {
    return recordInvestmentTrade({
      investment,
      action: 'valuation_adjustment',
      pricePerUnit: newPrice,
      amount: newPrice,
      date: date || new Date().toISOString().slice(0, 10),
      notes: notes || 'Manual valuation update',
      affectBalance: false
    });
  }, [recordInvestmentTrade]);

  // --------- SETTINGS ---------
  const updateSettings = useCallback((newSettings) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      if (updated.theme === 'dark') document.body.setAttribute('data-theme', 'dark');
      else document.body.removeAttribute('data-theme');

      if (user) {
        storageService.saveFirestoreSettings(user.uid, updated);
      } else {
        storageService.saveLocalSettings(updated);
      }
      return updated;
    });
  }, [user]);

  // --------- DEMO / CLEAR / IMPORT ---------
  const loadDemoData = useCallback(async () => {
    const rawPortfolio = getDemoPortfolio();

    // Preserve existing createdAt timestamps for any demo IDs already in state
    // so re-loading the starter portfolio never violates Firestore's createdAtNotModified() rule.
    const existingByCol = {
      transactions,
      accounts,
      paymentApps,
      creditCards,
      bills,
      reminders,
      giftCards,
      investments,
      investmentGoals,
      investmentPlatforms,
      statements
    };

    const mergeCreatedAt = (colName, items = []) => {
      const existingMap = new Map((existingByCol[colName] || []).map((x) => [x.id, x]));
      return items.map((item) => {
        const prev = existingMap.get(item.id);
        if (!prev) return item;
        const copy = { ...item, updatedAt: Date.now() };
        if (prev.createdAt !== undefined) copy.createdAt = prev.createdAt;
        else delete copy.createdAt;
        return copy;
      });
    };

    const portfolio = {
      ...rawPortfolio,
      transactions: mergeCreatedAt('transactions', rawPortfolio.transactions || []),
      accounts: mergeCreatedAt('accounts', rawPortfolio.accounts || []),
      paymentApps: mergeCreatedAt('paymentApps', rawPortfolio.paymentApps || []),
      creditCards: mergeCreatedAt('creditCards', rawPortfolio.creditCards || []),
      bills: mergeCreatedAt('bills', rawPortfolio.bills || []),
      reminders: mergeCreatedAt('reminders', rawPortfolio.reminders || []),
      giftCards: mergeCreatedAt('giftCards', rawPortfolio.giftCards || []),
      investments: mergeCreatedAt('investments', rawPortfolio.investments || []),
      investmentGoals: mergeCreatedAt('investmentGoals', rawPortfolio.investmentGoals || []),
      investmentPlatforms: mergeCreatedAt('investmentPlatforms', rawPortfolio.investmentPlatforms || []),
      statements: mergeCreatedAt('statements', rawPortfolio.statements || [])
    };

    const sortedTx = sortByRecent(portfolio.transactions);

    if (user) {
      const saveSteps = [
        ['transactions', () => storageService.bulkSaveFirestoreTransactions(user.uid, sortedTx)],
        ...COLLECTIONS.map((col) => {
          const list = portfolio[col] || [];
          return [
            col,
            () => (list.length > 0 ? storageService.bulkSaveFirestoreDocs(user.uid, col, list) : Promise.resolve())
          ];
        })
      ];

      for (const [colName, run] of saveSteps) {
        try {
          await run();
        } catch (err) {
          throw new Error(formatFirestoreError(err, `starter portfolio → ${colName}`));
        }
      }
    } else {
      storageService.saveLocalTransactions(sortedTx);
      COLLECTIONS.forEach((col) => {
        storageService.saveLocalCollection(col, portfolio[col] || []);
      });
    }

    setTransactions(sortedTx);
    setAccounts(portfolio.accounts);
    setPaymentApps(portfolio.paymentApps);
    setCreditCards(portfolio.creditCards);
    setGiftCards(portfolio.giftCards);
    setInvestments(portfolio.investments);
    setBills(portfolio.bills);
    setReminders(portfolio.reminders);
    setStatements(portfolio.statements || []);
    updateSettings({ starterPortfolioActive: true, starterBannerDismissed: false });
    return sortedTx;
  }, [user, updateSettings, transactions, accounts, paymentApps, creditCards, bills, reminders, giftCards, investments, investmentGoals, investmentPlatforms, statements]);

  const clearAllData = useCallback(async () => {
    if (user) {
      await Promise.all([
        transactions.length > 0
          ? storageService.bulkDeleteFirestoreTransactions(user.uid, transactions.map((t) => t.id))
          : Promise.resolve(),
        accounts.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'accounts', accounts.map((x) => x.id))
          : Promise.resolve(),
        paymentApps.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'paymentApps', paymentApps.map((x) => x.id))
          : Promise.resolve(),
        creditCards.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'creditCards', creditCards.map((x) => x.id))
          : Promise.resolve(),
        bills.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'bills', bills.map((x) => x.id))
          : Promise.resolve(),
        reminders.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'reminders', reminders.map((x) => x.id))
          : Promise.resolve(),
        giftCards.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'giftCards', giftCards.map((x) => x.id))
          : Promise.resolve(),
        investments.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'investments', investments.map((x) => x.id))
          : Promise.resolve(),
        investmentGoals.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'investmentGoals', investmentGoals.map((x) => x.id))
          : Promise.resolve(),
        investmentPlatforms.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'investmentPlatforms', investmentPlatforms.map((x) => x.id))
          : Promise.resolve(),
        statements.length > 0
          ? storageService.bulkDeleteFirestoreDocs(user.uid, 'statements', statements.map((x) => x.id))
          : Promise.resolve()
      ]);
    }
    storageService.clearAllLocalData();
    setTransactions([]);
    setAccounts([]);
    setPaymentApps([]);
    setCreditCards([]);
    setBills([]);
    setReminders([]);
    setGiftCards([]);
    setInvestments([]);
    setInvestmentGoals([]);
    setInvestmentPlatforms([]);
    setStatements([]);
    updateSettings({ starterPortfolioActive: false });
  }, [user, transactions, accounts, paymentApps, creditCards, bills, reminders, giftCards, investments, investmentGoals, investmentPlatforms, statements, updateSettings]);

  const dismissStarterBanner = useCallback(() => {
    updateSettings({ starterPortfolioActive: false, starterBannerDismissed: true });
  }, [updateSettings]);

  const importData = useCallback(async (backup) => {
    const importedTx = Array.isArray(backup) ? backup : backup?.transactions;
    if (Array.isArray(importedTx)) {
      const sorted = sortByRecent(importedTx);
      if (user) {
        await storageService.bulkSaveFirestoreTransactions(user.uid, sorted);
      } else {
        storageService.saveLocalTransactions(sorted);
      }
      setTransactions(sorted);
    }

    if (backup && typeof backup === 'object' && !Array.isArray(backup)) {
      await Promise.all(
        COLLECTIONS.map(async (col) => {
          if (Array.isArray(backup[col])) {
            const setter = getSetter(col);
            if (user) {
              await storageService.bulkSaveFirestoreDocs(user.uid, col, backup[col]);
            } else {
              storageService.saveLocalCollection(col, backup[col]);
            }
            if (setter) setter(backup[col]);
          }
        })
      );
      if (backup.settings) updateSettings(backup.settings);
    }
  }, [user, getSetter, updateSettings]);

  // --------- DERIVED FINANCIAL SUMMARIES (ALL INTEGER-MINOR-UNIT SAFE) ---------
  const mergedPlatforms = useMemo(() => {
    const map = new Map();
    DEFAULT_INVESTMENT_PLATFORMS.forEach((p) => map.set(p.id, p));
    investmentPlatforms.forEach((p) => map.set(p.id, { ...map.get(p.id), ...p }));
    return Array.from(map.values());
  }, [investmentPlatforms]);

  const cashFlowSummary = useMemo(() => computeCashFlowSummary(transactions), [transactions]);
  const accountSummary = useMemo(() => computeAccountBalances(accounts, transactions), [accounts, transactions]);
  const creditCardSummary = useMemo(() => computeCreditCardBalances(creditCards, transactions), [creditCards, transactions]);
  const bnplSummary = useMemo(() => computeBnplSummary(transactions), [transactions]);
  const giftCardSummary = useMemo(() => computeGiftCardBalances(giftCards, transactions), [giftCards, transactions]);
  const portfolioSummary = useMemo(() => computePortfolioMetrics(investments), [investments]);
  const receivablesSummary = useMemo(() => computePendingReceivables(transactions), [transactions]);

  const netWorthSummary = useMemo(() => computeNetWorth({
    totalBankBalance: accountSummary.totalBankBalance,
    totalCashBalance: accountSummary.totalCashBalance,
    unassignedBalance: accountSummary.unassignedBalance,
    totalGiftCardBalance: giftCardSummary.totalAvailable,
    totalInvestmentValue: portfolioSummary.totalCurrentValue,
    totalReceivable: receivablesSummary.totalReceivable,
    totalCreditOutstanding: creditCardSummary.totalOutstanding,
    totalBnplOutstanding: bnplSummary.outstandingBnpl
  }), [accountSummary, giftCardSummary, portfolioSummary, receivablesSummary, creditCardSummary, bnplSummary]);

  const reminderStats = useMemo(() => {
    const withUrgency = reminders.map((r) => ({ ...r, urgency: getReminderUrgency(r) }));
    const overdue = withUrgency.filter((r) => r.urgency === 'overdue');
    const dueSoon = withUrgency.filter((r) => r.urgency === 'due_soon');
    const upcoming = withUrgency.filter((r) => r.urgency === 'upcoming');
    const completed = withUrgency.filter((r) => r.urgency === 'completed');
    return {
      items: withUrgency.sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0)),
      overdue,
      dueSoon,
      upcoming,
      completed,
      actionCount: overdue.length + dueSoon.length
    };
  }, [reminders]);

  // Legacy-compatible selectors (now double-count-safe & decimal-exact!)
  const getIncomeExpense = useCallback(() => ({
    income: cashFlowSummary.income,
    expense: cashFlowSummary.expense
  }), [cashFlowSummary]);

  const getBalance = useCallback(() => {
    if (accountSummary.accounts.length > 0) {
      return safeAdd(
        accountSummary.totalBankBalance,
        accountSummary.totalCashBalance,
        accountSummary.unassignedBalance
      );
    }
    return cashFlowSummary.net;
  }, [accountSummary, cashFlowSummary]);

  const getMonthlyDebits = useCallback(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const thisMonthTx = transactions.filter((tx) => {
      const d = getTransactionDate(tx);
      if (!d) return false;
      return d.getMonth() === curMonth && d.getFullYear() === curYear;
    });
    return computeCashFlowSummary(thisMonthTx).expense;
  }, [transactions]);

  const getHistoricalSummary = useCallback(() => {
    const histTx = transactions.filter((tx) => isRecordOnlyTransaction(tx));
    return computeCashFlowSummary(histTx);
  }, [transactions]);

  const value = useMemo(() => ({
    // Raw collections
    transactions,
    settings,
    accounts,
    paymentApps,
    creditCards,
    bills,
    reminders,
    giftCards,
    investments,
    investmentGoals,
    investmentPlatforms: mergedPlatforms,
    statements,
    loading: loading || authLoading,
    syncError,

    // Derived summaries
    cashFlowSummary,
    accountSummary,
    creditCardSummary,
    bnplSummary,
    giftCardSummary,
    portfolioSummary,
    receivablesSummary,
    netWorthSummary,
    reminderStats,

    // Transaction actions
    addTransaction,
    updateTransaction,
    deleteTransaction,
    settleDebtTransaction,
    recordTransfer,
    recordCreditCardPayment,

    // Collection CRUD
    saveAccount: (item) => saveItem('accounts', item),
    deleteAccount: (id) => deleteItem('accounts', id),
    savePaymentApp: (item) => saveItem('paymentApps', item),
    deletePaymentApp: (id) => deleteItem('paymentApps', id),
    saveCreditCard: (item) => saveItem('creditCards', item),
    deleteCreditCard: (id) => deleteItem('creditCards', id),
    saveBill: (item) => saveItem('bills', item),
    deleteBill: (id) => deleteItem('bills', id),
    saveReminder: (item) => saveItem('reminders', item),
    deleteReminder: (id) => deleteItem('reminders', id),
    markReminderPaid,
    saveGiftCard: (item) => saveItem('giftCards', item),
    deleteGiftCard: (id) => deleteItem('giftCards', id),
    saveInvestment: (item) => saveItem('investments', item),
    deleteInvestment: (id) => deleteItem('investments', id),
    saveInvestmentGoal: (item) => saveItem('investmentGoals', item),
    deleteInvestmentGoal: (id) => deleteItem('investmentGoals', id),
    saveInvestmentPlatform: (item) => saveItem('investmentPlatforms', item),
    deleteInvestmentPlatform: (id) => deleteItem('investmentPlatforms', id),
    recordInvestmentTrade,
    updateInvestmentValuation,
    saveStatement: (item) => saveItem('statements', item),
    deleteStatement: (id) => deleteItem('statements', id),

    // Settings & Data ops
    updateSettings,
    loadDemoData,
    clearAllData,
    dismissStarterBanner,
    importData,

    // Legacy helpers
    getIncomeExpense,
    getBalance,
    getMonthlyDebits,
    getHistoricalSummary
  }), [
    transactions, settings, accounts, paymentApps, creditCards, bills, reminders, giftCards, investments, investmentGoals, mergedPlatforms, statements,
    loading, authLoading, syncError,
    cashFlowSummary, accountSummary, creditCardSummary, bnplSummary, giftCardSummary, portfolioSummary, receivablesSummary, netWorthSummary, reminderStats,
    addTransaction, updateTransaction, deleteTransaction, settleDebtTransaction, recordTransfer, recordCreditCardPayment,
    saveItem, deleteItem, markReminderPaid, recordInvestmentTrade, updateInvestmentValuation,
    updateSettings, loadDemoData, clearAllData, dismissStarterBanner, importData,
    getIncomeExpense, getBalance, getMonthlyDebits, getHistoricalSummary
  ]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (!context) throw new Error('useFinance must be used within a FinanceProvider');
  return context;
};
