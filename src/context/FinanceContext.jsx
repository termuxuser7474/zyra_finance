import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { storageService } from '../services/storageService';
import { useAuth } from './AuthContext';
import { sortByRecent } from '../utils/helpers';

const FinanceContext = createContext(null);

export const FinanceProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const [transactions, setTransactions] = useState(() => storageService.getLocalTransactions());
  const [settings, setSettings] = useState(() => storageService.getLocalSettings());
  const [loading, setLoading] = useState(false);

  // Sync with Firestore if authenticated
  useEffect(() => {
    if (authLoading || !user) return;

    const unsubSettings = storageService.syncFirestoreSettings(user.uid, (cloudSettings) => {
      setSettings(cloudSettings);
      if (cloudSettings.theme === 'dark') document.body.setAttribute('data-theme', 'dark');
      else document.body.removeAttribute('data-theme');
    });

    const unsubTx = storageService.syncFirestoreTransactions(user.uid, (cloudData) => {
      setTransactions(cloudData);
      setLoading(false);
    });

    return () => {
      unsubSettings && unsubSettings();
      unsubTx && unsubTx();
    };
  }, [user, authLoading]);

  // Restore local storage snapshot on logout
  useEffect(() => {
    const handleLogout = () => {
      setTransactions(storageService.getLocalTransactions());
      const local = storageService.getLocalSettings();
      setSettings(local);
      if (local?.theme === 'dark') document.body.setAttribute('data-theme', 'dark');
      else document.body.removeAttribute('data-theme');
    };

    window.addEventListener('zyra-logout', handleLogout);
    return () => window.removeEventListener('zyra-logout', handleLogout);
  }, []);

  const addTransaction = useCallback((transaction) => {
    setTransactions(prev => {
      const updated = [transaction, ...prev];
      const sorted = sortByRecent(updated);
      if (user) {
        storageService.saveFirestoreTransaction(user.uid, transaction);
      } else {
        storageService.saveLocalTransactions(sorted);
      }
      return sorted;
    });
  }, [user]);

  const deleteTransaction = useCallback((id) => {
    setTransactions(prev => {
      const deletedTx = prev.find(t => t.id === id);
      let updated = prev.filter(t => t.id !== id);

      let reversedTx = null;
      if (deletedTx && deletedTx.settledTransactionId != null) {
        updated = updated.map(t => {
          if (t.id === deletedTx.settledTransactionId && t.split?.owes) {
            const newOwes = [...t.split.owes];
            if (newOwes[deletedTx.settledOweIndex]) {
              newOwes[deletedTx.settledOweIndex] = {
                ...newOwes[deletedTx.settledOweIndex],
                settled: false
              };
            }
            reversedTx = { ...t, split: { ...t.split, owes: newOwes } };
            return reversedTx;
          }
          return t;
        });
      }

      if (user) {
        storageService.deleteFirestoreTransaction(user.uid, id);
        if (reversedTx) {
          storageService.saveFirestoreTransaction(user.uid, reversedTx);
        }
      } else {
        storageService.saveLocalTransactions(updated);
      }
      return updated;
    });
  }, [user]);

  const updateTransaction = useCallback((id, updatedData) => {
    setTransactions(prev => {
      const updated = prev.map(t => {
        if (t.id === id) {
          const newT = { ...t, ...updatedData };
          if (!newT.transactionNumber) {
            newT.transactionNumber = `TX-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
          }
          return newT;
        }
        return t;
      });
      const sorted = sortByRecent(updated);
      const targetTransaction = sorted.find(t => t.id === id);
      if (user && targetTransaction) {
        storageService.saveFirestoreTransaction(user.uid, targetTransaction);
      } else if (!user) {
        storageService.saveLocalTransactions(sorted);
      }
      return sorted;
    });
  }, [user]);

  const settleDebtTransaction = useCallback((debt) => {
    setTransactions(prev => {
      const updated = prev.map(t => {
        if (t.id === debt.transactionId && t.split?.owes) {
          const newOwes = [...t.split.owes];
          if (newOwes[debt.oweIndex]) {
            newOwes[debt.oweIndex] = { ...newOwes[debt.oweIndex], settled: true };
          }
          return { ...t, split: { ...t.split, owes: newOwes } };
        }
        return t;
      });

      const settlementTx = {
        id: `settle-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        amount: debt.amount,
        type: 'Credit',
        category: 'Other',
        date: new Date().toISOString(),
        createdAt: Date.now(),
        description: `Received money from ${debt.name} for split: ${debt.description || 'Debt'} (Ref: ${debt.transactionNumber || debt.transactionId})`,
        paymentMode: debt.customPaymentMode || 'Cash',
        transactionNature: debt.customTransactionNature || 'Offline',
        forWhom: 'Self',
        settledTransactionId: debt.transactionId,
        settledOweIndex: debt.oweIndex,
        transactionNumber: `TX-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`
      };

      const finalUpdated = [settlementTx, ...updated];
      const sorted = sortByRecent(finalUpdated);

      if (user) {
        const originalTx = sorted.find(t => t.id === debt.transactionId);
        if (originalTx) storageService.saveFirestoreTransaction(user.uid, originalTx);
        storageService.saveFirestoreTransaction(user.uid, settlementTx);
      } else {
        storageService.saveLocalTransactions(sorted);
      }
      return sorted;
    });
  }, [user]);

  const updateSettings = useCallback((newSettings) => {
    setSettings(prev => {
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

  const loadDemoData = useCallback(async () => {
    const demo = storageService.resetWithDemoData();
    const sorted = sortByRecent(demo);
    if (user) {
      await storageService.bulkSaveFirestoreTransactions(user.uid, sorted);
    }
    setTransactions(sorted);
    return sorted;
  }, [user]);

  const clearAllData = useCallback(async () => {
    if (user && transactions.length > 0) {
      await storageService.bulkDeleteFirestoreTransactions(user.uid, transactions.map(t => t.id));
    }
    storageService.clearAllData();
    setTransactions([]);
  }, [user, transactions]);

  const importData = useCallback((importedTransactions) => {
    const sorted = sortByRecent(importedTransactions);
    storageService.saveLocalTransactions(sorted);
    setTransactions(sorted);
  }, []);

  const getIncomeExpense = useCallback(() => {
    return transactions.reduce((acc, curr) => {
      if (curr.type === 'Credit') acc.income += Number(curr.amount);
      else if (curr.type === 'Debit') acc.expense += Number(curr.amount);
      return acc;
    }, { income: 0, expense: 0 });
  }, [transactions]);

  const getBalance = useCallback(() => {
    const { income, expense } = getIncomeExpense();
    return income - expense;
  }, [getIncomeExpense]);

  const getMonthlyDebits = useCallback(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    return transactions
      .filter(tx => {
        const d = new Date(tx.date);
        return tx.type === 'Debit' && d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      })
      .reduce((sum, tx) => sum + Number(tx.amount), 0);
  }, [transactions]);

  const value = useMemo(() => ({
    transactions, loading: loading || authLoading, settings,
    addTransaction, deleteTransaction, updateTransaction, settleDebtTransaction, updateSettings,
    loadDemoData, clearAllData, importData,
    getIncomeExpense, getBalance, getMonthlyDebits
  }), [transactions, loading, authLoading, settings, addTransaction, deleteTransaction, updateTransaction, settleDebtTransaction, updateSettings, loadDemoData, clearAllData, importData, getIncomeExpense, getBalance, getMonthlyDebits]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (!context) throw new Error('useFinance must be used within a FinanceProvider');
  return context;
};
