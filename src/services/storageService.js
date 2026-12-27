import { getDemoPortfolio } from '../utils/dummyData';
import { db } from './firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch } from 'firebase/firestore';
import { sortByRecent } from '../utils/helpers';
import { DEFAULT_CASH_ACCOUNT_ID } from '../utils/financeEngine';

// Preserve existing keys so existing local/sandbox data is never lost
const STORAGE_KEY = 'finance_manager_transactions_v2';
const SETTINGS_KEY = 'finance_manager_settings';

const COLLECTION_KEYS = {
  accounts: 'zyra_accounts_v1',
  paymentApps: 'zyra_payment_apps_v1',
  creditCards: 'zyra_credit_cards_v1',
  bills: 'zyra_bills_v1',
  reminders: 'zyra_reminders_v1',
  giftCards: 'zyra_gift_cards_v1',
  investments: 'zyra_investments_v1',
  investmentGoals: 'zyra_investment_goals_v1',
  investmentPlatforms: 'zyra_investment_platforms_v1',
  statements: 'zyra_statements_v1'
};

const DEFAULT_CASH_ACCOUNT = {
  id: DEFAULT_CASH_ACCOUNT_ID,
  bankName: 'Physical Wallet',
  name: 'Cash Wallet',
  holderName: 'Self',
  accountNumberMasked: '',
  ifscCode: '',
  accountType: 'cash',
  openingBalance: 0,
  color: '#10B981',
  active: true,
  isCash: true,
  createdAt: Date.now()
};

const safeReadJSON = (key, fallback = null) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${key}:`, err);
    return fallback;
  }
};

const safeWriteJSON = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.error(`Error saving ${key}:`, err);
  }
};

// Strip undefined properties before writing to Firestore (Firestore rejects undefined values)
// Safely preserves Date instances, Firestore Timestamps, and FieldValue sentinels (deleteField/serverTimestamp)
const isSpecialValue = (obj) => {
  if (obj instanceof Date) return true;
  if (typeof obj.toDate === 'function') return true; // Firestore Timestamp
  if (typeof obj.isEqual === 'function' && ('seconds' in obj || 'nanoseconds' in obj)) return true;
  if ('_methodName' in obj || typeof obj._toFieldTransform === 'function') return true; // Firestore FieldValue
  return false;
};

const stripUndefined = (obj) => {
  if (obj === null || typeof obj !== 'object') return obj;
  if (isSpecialValue(obj)) return obj;
  if (Array.isArray(obj)) return obj.filter((item) => item !== undefined).map(stripUndefined);
  const clean = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      if (typeof v === 'number' && !Number.isFinite(v)) {
        clean[k] = 0;
      } else {
        clean[k] = stripUndefined(v);
      }
    }
  });
  return clean;
};

const chunkArray = (arr, size = 400) => {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
};

export const storageService = {
  DEFAULT_CASH_ACCOUNT,

  // --------- LOCAL STORAGE (SANDBOX / OFFLINE) ---------
  ensureSandboxInitialized: () => {
    const existingTx = safeReadJSON(STORAGE_KEY, null);
    const existingAcc = safeReadJSON(COLLECTION_KEYS.accounts, null);

    // Only seed when brand new visitor has neither transactions nor accounts
    if ((!existingTx || existingTx.length === 0) && (!existingAcc || existingAcc.length === 0)) {
      const portfolio = getDemoPortfolio();
      safeWriteJSON(STORAGE_KEY, portfolio.transactions);
      Object.entries(COLLECTION_KEYS).forEach(([col, key]) => {
        safeWriteJSON(key, portfolio[col] || []);
      });
      return portfolio;
    }

    // Ensure non-empty accounts for sandbox if legacy transactions exist without accounts
    if (!existingAcc) {
      safeWriteJSON(COLLECTION_KEYS.accounts, [DEFAULT_CASH_ACCOUNT]);
    }

    return null;
  },

  getLocalTransactions: () => {
    storageService.ensureSandboxInitialized();
    const parsed = safeReadJSON(STORAGE_KEY, []);
    return Array.isArray(parsed) ? sortByRecent(parsed) : [];
  },

  saveLocalTransactions: (transactions) => {
    safeWriteJSON(STORAGE_KEY, transactions);
  },

  getLocalCollection: (colName) => {
    const key = COLLECTION_KEYS[colName];
    if (!key) return [];
    const data = safeReadJSON(key, []);
    return Array.isArray(data) ? data : [];
  },

  saveLocalCollection: (colName, items) => {
    const key = COLLECTION_KEYS[colName];
    if (!key) return;
    safeWriteJSON(key, items);
  },

  getLocalSettings: () => {
    const defaultSettings = {
      monthlyBudget: 50000,
      categoryBudgets: { Food: 12000, Shopping: 8000, Bills: 5000, Entertainment: 4000 },
      currency: '₹',
      theme: 'light',
      defaultPaymentMode: 'UPI'
    };
    const stored = safeReadJSON(SETTINGS_KEY, null);
    return stored ? { ...defaultSettings, ...stored } : defaultSettings;
  },

  saveLocalSettings: (settings) => {
    safeWriteJSON(SETTINGS_KEY, settings);
  },

  resetWithDemoPortfolio: () => {
    const portfolio = getDemoPortfolio();
    safeWriteJSON(STORAGE_KEY, portfolio.transactions);
    Object.entries(COLLECTION_KEYS).forEach(([col, key]) => {
      safeWriteJSON(key, portfolio[col] || []);
    });
    return portfolio;
  },

  resetWithDemoData: () => {
    return storageService.resetWithDemoPortfolio().transactions;
  },

  clearAllLocalData: () => {
    safeWriteJSON(STORAGE_KEY, []);
    Object.entries(COLLECTION_KEYS).forEach(([, key]) => safeWriteJSON(key, []));
  },

  clearAllData: () => {
    storageService.clearAllLocalData();
  },

  // --------- FIRESTORE GENERIC COLLECTION HELPERS ---------
  syncFirestoreCollection: (userId, colName, onUpdate, onError) => {
    if (!db || !userId) return () => {};
    const colRef = collection(db, 'users', userId, colName);
    return onSnapshot(
      colRef,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        onUpdate(data);
      },
      (err) => {
        console.error(`Firestore sync error (${colName}):`, err);
        if (onError) onError(err);
      }
    );
  },

  saveFirestoreDoc: async (userId, colName, item) => {
    if (!db || !userId || !item?.id) return;
    try {
      const docRef = doc(db, 'users', userId, colName, String(item.id));
      await setDoc(docRef, stripUndefined(item), { merge: true });
    } catch (err) {
      console.error(`Error saving to Firestore (${colName}):`, err);
      throw err;
    }
  },

  deleteFirestoreDoc: async (userId, colName, id) => {
    if (!db || !userId || !id) return;
    try {
      const docRef = doc(db, 'users', userId, colName, String(id));
      await deleteDoc(docRef);
    } catch (err) {
      console.error(`Error deleting from Firestore (${colName}):`, err);
      throw err;
    }
  },

  /**
   * Executes multiple Firestore set/delete operations atomically using writeBatch.
   * Each op: { type: 'set' | 'delete', colName: string, id: string, data?: object, merge?: boolean }
   * Ensures linked transactions and investment/debt updates succeed or fail together.
   */
  commitFirestoreBatch: async (userId, ops = []) => {
    if (!db || !userId || !ops.length) return;
    try {
      const chunks = chunkArray(ops, 400);
      for (const chunk of chunks) {
        const batch = writeBatch(db);
        chunk.forEach((op) => {
          const docId = String(op.id || op.data?.id || '');
          if (!docId || !op.colName) return;
          const docRef = doc(db, 'users', userId, op.colName, docId);
          if (op.type === 'delete') {
            batch.delete(docRef);
          } else {
            batch.set(docRef, stripUndefined(op.data), { merge: op.merge !== false });
          }
        });
        await batch.commit();
      }
    } catch (err) {
      console.error('Error committing atomic Firestore batch:', err);
      throw err;
    }
  },

  bulkSaveFirestoreDocs: async (userId, colName, items = []) => {
    if (!db || !userId || !items.length) return;
    try {
      const chunks = chunkArray(items, 400);
      for (const chunk of chunks) {
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          if (!item?.id) return;
          const docRef = doc(db, 'users', userId, colName, String(item.id));
          batch.set(docRef, stripUndefined(item), { merge: true });
        });
        await batch.commit();
      }
    } catch (err) {
      console.error(`Error bulk saving (${colName}):`, err);
      throw err;
    }
  },

  bulkDeleteFirestoreDocs: async (userId, colName, ids = []) => {
    if (!db || !userId || !ids.length) return;
    try {
      const chunks = chunkArray(ids, 400);
      for (const chunk of chunks) {
        const batch = writeBatch(db);
        chunk.forEach((id) => {
          const docRef = doc(db, 'users', userId, colName, String(id));
          batch.delete(docRef);
        });
        await batch.commit();
      }
    } catch (err) {
      console.error(`Error bulk deleting (${colName}):`, err);
      throw err;
    }
  },

  // --------- FIRESTORE LEGACY-COMPATIBLE WRAPPERS ---------
  syncFirestoreTransactions: (userId, onUpdate, onError) => {
    return storageService.syncFirestoreCollection(
      userId,
      'transactions',
      (data) => onUpdate(sortByRecent(data)),
      onError
    );
  },

  saveFirestoreTransaction: (userId, transaction) =>
    storageService.saveFirestoreDoc(userId, 'transactions', transaction),

  deleteFirestoreTransaction: (userId, transactionId) =>
    storageService.deleteFirestoreDoc(userId, 'transactions', transactionId),

  bulkSaveFirestoreTransactions: (userId, transactions) =>
    storageService.bulkSaveFirestoreDocs(userId, 'transactions', transactions),

  bulkDeleteFirestoreTransactions: (userId, transactionIds) =>
    storageService.bulkDeleteFirestoreDocs(userId, 'transactions', transactionIds),

  syncFirestoreSettings: (userId, onUpdate) => {
    if (!db || !userId) return () => {};
    const docRef = doc(db, 'users', userId, 'preferences', 'settings');
    let hasLoaded = false;

    return onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap.exists()) {
          onUpdate({ ...storageService.getLocalSettings(), ...docSnap.data() });
        } else if (!hasLoaded) {
          hasLoaded = true;
          const local = storageService.getLocalSettings();
          storageService.saveFirestoreSettings(userId, local);
          onUpdate(local);
        }
      },
      (err) => {
        console.error('Firestore settings sync error:', err);
      }
    );
  },

  saveFirestoreSettings: async (userId, settings) => {
    if (!db || !userId) return;
    try {
      const docRef = doc(db, 'users', userId, 'preferences', 'settings');
      await setDoc(docRef, stripUndefined(settings), { merge: true });
    } catch (err) {
      console.error('Error saving settings to Firestore:', err);
    }
  }
};
