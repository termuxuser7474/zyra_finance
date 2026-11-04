import { getDemoTransactions } from '../utils/dummyData';
import { db } from './firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch } from 'firebase/firestore';
import { sortByRecent } from '../utils/helpers';

const STORAGE_KEY = 'finance_manager_transactions_v2';
const SETTINGS_KEY = 'finance_manager_settings';

export const storageService = {
  // --------- LOCAL STORAGE FALLBACKS ---------
  getLocalTransactions: () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortByRecent(parsed);
        }
      }
      // If empty for first-time visitors, provide rich demo transactions so the app is immediately alive!
      const demoData = getDemoTransactions();
      storageService.saveLocalTransactions(demoData);
      return sortByRecent(demoData);
    } catch (err) {
      console.error('Error reading local transactions:', err);
      return [];
    }
  },

  saveLocalTransactions: (transactions) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    } catch (err) {
      console.error('Error saving local transactions:', err);
    }
  },

  getLocalSettings: () => {
    const defaultSettings = {
      monthlyBudget: 50000,
      categoryBudgets: { Food: 12000, Shopping: 8000, Bills: 5000, Entertainment: 4000 },
      currency: '₹',
      theme: 'light',
      defaultPaymentMode: 'UPI'
    };
    try {
      const stored = localStorage.getItem(SETTINGS_KEY);
      if (stored) return { ...defaultSettings, ...JSON.parse(stored) };
      return defaultSettings;
    } catch (err) {
      console.error('Error reading local settings:', err);
      return defaultSettings;
    }
  },

  saveLocalSettings: (settings) => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (err) {
      console.error('Error saving local settings:', err);
    }
  },

  resetWithDemoData: () => {
    const demo = getDemoTransactions();
    storageService.saveLocalTransactions(demo);
    return demo;
  },

  clearAllData: () => {
    storageService.saveLocalTransactions([]);
  },

  // --------- FIRESTORE LOGIC ---------
  syncFirestoreTransactions: (userId, onUpdate) => {
    if (!db || !userId) return () => {};
    const colRef = collection(db, 'users', userId, 'transactions');
    return onSnapshot(colRef, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      onUpdate(sortByRecent(data));
    }, (err) => {
      console.error("Firestore sync error:", err);
    });
  },

  saveFirestoreTransaction: async (userId, transaction) => {
    if (!db || !userId) return;
    try {
      const docRef = doc(db, 'users', userId, 'transactions', transaction.id);
      await setDoc(docRef, transaction);
    } catch (err) {
      console.error("Error saving to Firestore:", err);
    }
  },

  deleteFirestoreTransaction: async (userId, transactionId) => {
    if (!db || !userId) return;
    try {
      const docRef = doc(db, 'users', userId, 'transactions', transactionId);
      await deleteDoc(docRef);
    } catch (err) {
      console.error("Error deleting from Firestore:", err);
    }
  },

  bulkSaveFirestoreTransactions: async (userId, transactions) => {
    if (!db || !userId || !transactions?.length) return;
    try {
      const batch = writeBatch(db);
      transactions.forEach(tx => {
        const docRef = doc(db, 'users', userId, 'transactions', tx.id);
        batch.set(docRef, tx);
      });
      await batch.commit();
    } catch (err) {
      console.error("Error bulk saving to Firestore:", err);
    }
  },

  bulkDeleteFirestoreTransactions: async (userId, transactionIds) => {
    if (!db || !userId || !transactionIds?.length) return;
    try {
      const batch = writeBatch(db);
      transactionIds.forEach(id => {
        const docRef = doc(db, 'users', userId, 'transactions', id);
        batch.delete(docRef);
      });
      await batch.commit();
    } catch (err) {
      console.error("Error bulk deleting from Firestore:", err);
    }
  },

  syncFirestoreSettings: (userId, onUpdate) => {
    if (!db || !userId) return () => {};
    const docRef = doc(db, 'users', userId, 'preferences', 'settings');
    let hasLoaded = false;
    
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        onUpdate({ ...storageService.getLocalSettings(), ...docSnap.data() });
      } else if (!hasLoaded) {
        hasLoaded = true;
        const local = storageService.getLocalSettings();
        storageService.saveFirestoreSettings(userId, local);
        onUpdate(local);
      }
    }, (err) => {
      console.error("Firestore settings sync error:", err);
    });
  },

  saveFirestoreSettings: async (userId, settings) => {
    if (!db || !userId) return;
    try {
      const docRef = doc(db, 'users', userId, 'preferences', 'settings');
      await setDoc(docRef, settings, { merge: true });
    } catch (err) {
      console.error("Error saving settings to Firestore:", err);
    }
  },
};
