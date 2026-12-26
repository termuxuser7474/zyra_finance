import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { storageService } from '../services/storageService';
import { useAuth } from './AuthContext';
import { sortByRecent } from '../utils/helpers';
import {
  DEFAULT_CASH_ACCOUNT_ID,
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
  'statements'
];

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
  const [statements, setStatements] = useState(() => storageService.getLocalCollection('statements'));

  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState(null);

  const getSetter = useCallback((colName) => {
    switch (colName) {
      case 'accounts': return setAccounts;
      case 'paymentApps': return setPaymentApps;
      case 'creditCards': return setCreditCards;
      case 'bills': return setBills;
      case 'reminders': return setReminders;
      case 'giftCards': return setGiftCards;
      case 'investments': return setInvestments;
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
  }, [user, getSetter, accounts, paymentApps, creditCards, bills, reminders, giftCards, investments, statements]);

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
    const isPerm = err?.code === 'permission-denied' || String(err?.message || '').toLowerCase().includes('permission');
    if (isPerm) {
      return `Firestore permission denied (${label}). Verify firestore.rules is published in Firebase Console -> Firestore Database -> Rules.`;
    }
    return err?.message || `Failed to save ${label}.`;
  };

  const addTransaction = useCallback(async (transaction) => {
    const existing = transaction.id ? transactions.find((t) => t.id === transaction.id) : null;
    const tx = {
      ...transaction,
      id: transaction.id || uuidv4(),
      transactionNumber: transaction.transactionNumber || `TX-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
      createdAt: existing?.createdAt ?? transaction.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      amount: fromMinor(toMinor(transaction.amount))
    };

    if (user) {
      try {
        await storageService.saveFirestoreTransaction(user.uid, tx);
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

    return tx;
  }, [user, transactions]);

  const updateTransaction = useCallback(async (id, updatedData) => {
    const existing = transactions.find((t) => t.id === id);
    if (!existing) {
      throw new Error('Transaction not found.');
    }

    const targetTransaction = {
      ...existing,
      ...updatedData,
      id,
      createdAt: existing.createdAt ?? updatedData.createdAt ?? Date.now(),
      amount: fromMinor(toMinor(updatedData.amount ?? existing.amount)),
      updatedAt: Date.now(),
      transactionNumber: updatedData.transactionNumber || existing.transactionNumber || `TX-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`
    };

    if (user) {
      try {
        await storageService.saveFirestoreTransaction(user.uid, targetTransaction);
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

    return targetTransaction;
  }, [user, transactions]);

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

    if (user) {
      try {
        await storageService.deleteFirestoreTransaction(user.uid, id);
        if (reversedTx) {
          await storageService.saveFirestoreTransaction(user.uid, reversedTx);
        }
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
  }, [user, transactions]);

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
        const toSave = [settlementTx];
        if (originalTxToSave) toSave.push(originalTxToSave);
        await storageService.bulkSaveFirestoreTransactions(user.uid, toSave);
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

  // --------- INVESTMENT BUY / SELL WITH LEDGER SYNC ---------
  const recordInvestmentTrade = useCallback(async ({ investment, action, quantity, pricePerUnit, accountId, date, notes }) => {
    const qty = Number(quantity);
    const price = fromMinor(toMinor(pricePerUnit));
    if (!Number.isFinite(qty) || qty <= 0 || price <= 0) {
      throw new Error('Quantity and price must be positive values.');
    }

    const totalAmt = fromMinor(Math.round(toMinor(price) * qty));
    const isFixed = investment.category === 'fd' || investment.category === 'other';
    const tradeDate = date ? new Date(date).toISOString() : new Date().toISOString();

    if (action === 'buy') {
      const prevQty = Number(investment.quantity) || 0;
      const prevAvg = Number(investment.avgPurchasePrice ?? investment.purchasePrice ?? 0);
      const newQty = isFixed ? 1 : Number((prevQty + qty).toFixed(4));
      const newCostTotal = safeAdd(
        isFixed ? (investment.investedAmount || 0) : fromMinor(Math.round(toMinor(prevAvg) * prevQty)),
        totalAmt
      );
      const newAvg = isFixed ? newCostTotal : fromMinor(Math.round(toMinor(newCostTotal) / newQty));

      const updatedInv = {
        ...investment,
        quantity: newQty,
        avgPurchasePrice: newAvg,
        purchasePrice: newAvg,
        investedAmount: newCostTotal,
        trades: [
          ...(investment.trades || []),
          { id: uuidv4().slice(0, 8), action: 'buy', qty, price, total: totalAmt, date: tradeDate, notes: notes || '' }
        ]
      };
      await saveItem('investments', updatedInv);

      if (accountId) {
        await addTransaction({
          amount: totalAmt,
          type: 'Debit',
          txKind: 'investment_buy',
          paymentInstrument: accountId === DEFAULT_CASH_ACCOUNT_ID ? 'cash' : 'bank',
          fromAccountId: accountId,
          investmentId: updatedInv.id,
          category: 'Investment',
          subCategory: investment.category,
          date: tradeDate,
          paymentMode: 'Net Banking',
          transactionNature: 'Online',
          description: `Buy ${investment.symbol || investment.name} (${qty} @ ${price})`,
          forWhom: 'Self',
          split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
        });
      }
      return updatedInv;
    }

    // Sell
    const prevQty = Number(investment.quantity) || 0;
    const prevAvg = Number(investment.avgPurchasePrice ?? investment.purchasePrice ?? 0);
    if (!isFixed && qty > prevQty) {
      throw new Error(`Cannot sell ${qty} units — you hold ${prevQty}.`);
    }

    const costOfSold = isFixed
      ? Math.min(toMinor(investment.investedAmount || 0), toMinor(totalAmt))
      : Math.round(toMinor(prevAvg) * qty);
    const tradeRealizedMinor = toMinor(totalAmt) - costOfSold;
    const newRealizedPnL = fromMinor(toMinor(investment.realizedPnL || 0) + tradeRealizedMinor);
    const remainingQty = isFixed ? 0 : Math.max(0, Number((prevQty - qty).toFixed(4)));
    const remainingInvested = isFixed
      ? Math.max(0, fromMinor(toMinor(investment.investedAmount || 0) - costOfSold))
      : fromMinor(Math.round(toMinor(prevAvg) * remainingQty));

    const updatedInv = {
      ...investment,
      quantity: remainingQty,
      investedAmount: remainingInvested,
      realizedPnL: newRealizedPnL,
      trades: [
        ...(investment.trades || []),
        {
          id: uuidv4().slice(0, 8),
          action: 'sell',
          qty,
          price,
          total: totalAmt,
          realizedPnL: fromMinor(tradeRealizedMinor),
          date: tradeDate,
          notes: notes || ''
        }
      ]
    };
    await saveItem('investments', updatedInv);

    if (accountId) {
      await addTransaction({
        amount: totalAmt,
        type: 'Credit',
        txKind: 'investment_sell',
        paymentInstrument: accountId === DEFAULT_CASH_ACCOUNT_ID ? 'cash' : 'bank',
        toAccountId: accountId,
        investmentId: updatedInv.id,
        category: 'Investment',
        subCategory: 'Redemption',
        date: tradeDate,
        paymentMode: 'Net Banking',
        transactionNature: 'Online',
        description: `Sell ${investment.symbol || investment.name} (${qty} @ ${price})`,
        forWhom: 'Self',
        split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
      });
    }
    return updatedInv;
  }, [saveItem, addTransaction]);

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
    const portfolio = storageService.resetWithDemoPortfolio();
    const sortedTx = sortByRecent(portfolio.transactions);

    if (user) {
      try {
        await Promise.all([
          storageService.bulkSaveFirestoreTransactions(user.uid, sortedTx),
          ...COLLECTIONS.map((col) =>
            storageService.bulkSaveFirestoreDocs(user.uid, col, portfolio[col] || [])
          )
        ]);
      } catch (err) {
        throw new Error(formatFirestoreError(err, 'starter portfolio'));
      }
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
    updateSettings({ starterPortfolioActive: true });
    return sortedTx;
  }, [user, updateSettings]);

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
    setStatements([]);
    updateSettings({ starterPortfolioActive: false });
  }, [user, transactions, accounts, paymentApps, creditCards, bills, reminders, giftCards, investments, statements, updateSettings]);

  const dismissStarterBanner = useCallback(() => {
    updateSettings({ starterPortfolioActive: false });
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
    recordInvestmentTrade,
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
    getMonthlyDebits
  }), [
    transactions, settings, accounts, paymentApps, creditCards, bills, reminders, giftCards, investments, statements,
    loading, authLoading, syncError,
    cashFlowSummary, accountSummary, creditCardSummary, bnplSummary, giftCardSummary, portfolioSummary, receivablesSummary, netWorthSummary, reminderStats,
    addTransaction, updateTransaction, deleteTransaction, settleDebtTransaction, recordTransfer, recordCreditCardPayment,
    saveItem, deleteItem, markReminderPaid, recordInvestmentTrade,
    updateSettings, loadDemoData, clearAllData, dismissStarterBanner, importData,
    getIncomeExpense, getBalance, getMonthlyDebits
  ]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (!context) throw new Error('useFinance must be used within a FinanceProvider');
  return context;
};
