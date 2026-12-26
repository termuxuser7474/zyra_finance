import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  toMinor,
  fromMinor,
  safeAdd,
  safeSub,
  safeMul,
  safeDiv,
  splitEvenly,
  validateMoney,
  formatMoney,
  maskNumber,
  safePct
} from '../src/utils/money.js';

import {
  DEFAULT_CASH_ACCOUNT_ID,
  classifyTransaction,
  computeAccountBalances,
  computeCashFlowSummary,
  computeCreditCardBalances,
  generateCardStatement,
  computeBnplSummary,
  computeGiftCardBalances,
  computePortfolioMetrics,
  computePendingReceivables,
  computeNetWorth,
  computeNetWorthTrend,
  getReminderUrgency,
  getNextDueDate,
  parseLocalDate,
  toLocalDateString,
  getTransactionSourceLabel
} from '../src/utils/financeEngine.js';

import {
  groupByCategory,
  groupByMonth,
  groupByPaymentMode,
  groupByNature,
  groupByAccount,
  groupByPaymentApp,
  getAnalyticsSummary,
  sortByRecent
} from '../src/utils/helpers.js';

import { escapeHtml, csvCell } from '../src/utils/exportUtils.js';

describe('money.js — decimal-safe arithmetic & validation', () => {
  test('eliminates floating-point drift on 0.1 + 0.2', () => {
    assert.equal(safeAdd(0.1, 0.2), 0.3);
    assert.equal(safeAdd(0.01, 10.50, 9999999.99), 10000010.5);
  });

  test('supports subtraction, multiplication, division, and exact splits', () => {
    assert.equal(safeSub(1000, 125.5), 874.5);
    assert.equal(safeMul(3620.5, 12), 43446);
    assert.equal(safeDiv(100, 4), 25);
    assert.deepEqual(splitEvenly(100, 3), [33.34, 33.33, 33.33]);
    assert.equal(safeAdd(...splitEvenly(100, 3)), 100);
    assert.deepEqual(splitEvenly(0.05, 3), [0.02, 0.02, 0.01]);
  });

  test('validates zero, negative, invalid, and >2-decimal inputs', () => {
    assert.equal(validateMoney('0.01').valid, true);
    assert.equal(validateMoney('10.50').valid, true);
    assert.equal(validateMoney('10.555').valid, false);
    assert.equal(validateMoney('-1').valid, false);
    assert.equal(validateMoney('0').valid, false);
    assert.equal(validateMoney('0', { allowZero: true }).valid, true);
    assert.equal(validateMoney('').valid, false);
    assert.equal(validateMoney('abc').valid, false);
    assert.equal(toMinor('125.50'), 12550);
    assert.equal(fromMinor(12550), 125.5);
  });

  test('formats currency, masks numbers, and computes safe percentages', () => {
    assert.equal(formatMoney(125.5, '₹', { mode: 'always' }), '₹125.50');
    assert.equal(formatMoney(125, '₹', { mode: 'auto' }), '₹125');
    assert.equal(formatMoney(-42.5, '$', { mode: 'always' }), '-$42.50');
    assert.equal(formatMoney(42.5, '$', { mode: 'always', signed: true }), '+$42.50');
    assert.equal(maskNumber('123456789012'), '•••• 9012');
    assert.equal(safePct(25, 100), 25);
    assert.equal(safePct(10, 0), 0);
  });
});

describe('financeEngine.js — accounting integrity & double-count prevention', () => {
  const accounts = [
    { id: 'hdfc', name: 'HDFC', accountType: 'salary', openingBalance: 10000, active: true },
    { id: 'sbi', name: 'SBI', accountType: 'savings', openingBalance: 5000, active: true },
    { id: DEFAULT_CASH_ACCOUNT_ID, name: 'Cash Wallet', accountType: 'cash', openingBalance: 1000, active: true }
  ];
  const cards = [
    { id: 'c1', cardName: 'Regalia', issuer: 'HDFC', creditLimit: 50000, openingOutstanding: 500, minDuePercent: 5, active: true }
  ];
  const giftCards = [
    { id: 'g1', name: 'Amazon GC', brand: 'Amazon', initialValue: 2000, expiryDate: '2099-12-31' },
    { id: 'g2', name: 'Expired GC', brand: 'Swiggy', initialValue: 500, expiryDate: '2020-01-01' }
  ];
  const apps = [
    { id: 'gpay', appName: 'Google Pay', linkedAccountId: 'hdfc' }
  ];

  const ledger = [
    { id: 't1', type: 'Credit', txKind: 'income', paymentInstrument: 'bank', accountId: 'hdfc', amount: 5000.25, category: 'Salary', date: '2026-12-01' },
    { id: 't2', type: 'Debit', txKind: 'transfer', paymentInstrument: 'bank', fromAccountId: 'hdfc', toAccountId: 'sbi', amount: 2000, category: 'Other', date: '2026-12-02' },
    { id: 't3', type: 'Debit', txKind: 'transfer', paymentInstrument: 'bank', fromAccountId: 'hdfc', toAccountId: DEFAULT_CASH_ACCOUNT_ID, amount: 1500, category: 'Other', date: '2026-12-03' },
    { id: 't4', type: 'Debit', txKind: 'expense', paymentInstrument: 'bank', accountId: 'hdfc', paymentAppId: 'gpay', paymentMode: 'UPI', appUsed: 'Google Pay', transactionNature: 'Online', amount: 425.75, category: 'Food', date: '2026-12-04' },
    { id: 't5', type: 'Debit', txKind: 'expense', paymentInstrument: 'cash', accountId: DEFAULT_CASH_ACCOUNT_ID, paymentMode: 'Cash', transactionNature: 'Offline', amount: 300.5, category: 'Travel', date: '2026-12-05' },
    { id: 't6', type: 'Debit', txKind: 'expense', paymentInstrument: 'credit_card', creditCardId: 'c1', paymentMode: 'Credit Card', transactionNature: 'Online', amount: 3000, category: 'Shopping', date: '2026-12-06', split: { enabled: true, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [{ name: 'A', amount: 1500, settled: false }] } },
    { id: 't7', type: 'Debit', txKind: 'cc_payment', paymentInstrument: 'bank', fromAccountId: 'hdfc', creditCardId: 'c1', paymentMode: 'Net Banking', amount: 1000, category: 'Bills', date: '2026-12-07' },
    { id: 't8', type: 'Debit', txKind: 'gift_card_spend', paymentInstrument: 'gift_card', giftCardId: 'g1', paymentMode: 'Gift Card', transactionNature: 'Online', amount: 550.25, category: 'Shopping', date: '2026-12-08' },
    { id: 't9', type: 'Debit', txKind: 'investment_buy', paymentInstrument: 'bank', fromAccountId: 'sbi', amount: 2500, category: 'Investment', date: '2026-12-09' },
    { id: 't10', type: 'Debit', txKind: 'expense', paymentInstrument: 'bnpl', bnplProvider: 'Simpl', bnplSettled: false, paymentMode: 'BNPL', amount: 250, category: 'Food', date: '2026-12-10' }
  ];

  test('classifies legacy and extended transactions accurately', () => {
    assert.equal(classifyTransaction({ type: 'Credit', paymentMode: 'UPI' }).isIncome, true);
    assert.equal(classifyTransaction({ type: 'Debit', paymentMode: 'Credit Card' }).paymentInstrument, 'credit_card');
    assert.equal(classifyTransaction({ type: 'Debit', txKind: 'transfer' }).isExpense, false);
    assert.equal(classifyTransaction({ type: 'Debit', txKind: 'cc_payment' }).isExpense, false);
    assert.equal(classifyTransaction({ type: 'Debit', txKind: 'investment_buy' }).isExpense, false);
  });

  test('computes cash flow without double-counting transfers, CC payments, or investments', () => {
    const cf = computeCashFlowSummary(ledger);
    assert.equal(cf.income, 5000.25);
    assert.equal(cf.expense, 4526.5); // 425.75 + 300.5 + 3000 + 550.25 + 250
    assert.equal(cf.transfers, 3500);
    assert.equal(cf.ccPayments, 1000);
    assert.equal(cf.invested, 2500);
  });

  test('computes exact bank, cash, and legacy unassigned balances', () => {
    const res = computeAccountBalances(accounts, ledger);
    assert.equal(res.accounts.find((a) => a.id === 'hdfc').currentBalance, 10074.5);
    assert.equal(res.accounts.find((a) => a.id === 'sbi').currentBalance, 4500);
    assert.equal(res.accounts.find((a) => a.id === DEFAULT_CASH_ACCOUNT_ID).currentBalance, 2199.5);
    assert.equal(res.unassignedBalance, 0);

    // Legacy unlinked transactions still contribute to Net Worth
    const legacyRes = computeAccountBalances([], [
      { id: 'l1', type: 'Credit', amount: 1000, date: '2026-01-01' },
      { id: 'l2', type: 'Debit', amount: 250.5, date: '2026-01-02' }
    ]);
    assert.equal(legacyRes.unassignedBalance, 749.5);
    assert.equal(legacyRes.unassignedCount, 2);
  });

  test('computes credit cards, statements, BNPL, gift cards, receivables, and net worth', () => {
    const cc = computeCreditCardBalances(cards, ledger);
    assert.equal(cc.totalOutstanding, 2500); // 500 opening + 3000 - 1000
    assert.equal(cc.totalAvailable, 47500);

    const stmt = generateCardStatement(cards[0], ledger, '2026-12-01', '2026-12-31');
    assert.equal(stmt.totalCharges, 3000);
    assert.equal(stmt.totalPayments, 1000);
    assert.equal(stmt.totalAmount, 2000);
    assert.equal(stmt.minimumDue, 100);

    const bnpl = computeBnplSummary(ledger);
    assert.equal(bnpl.outstandingBnpl, 250);

    const gc = computeGiftCardBalances(giftCards, ledger);
    assert.equal(gc.totalAvailable, 1449.75); // excludes expired card g2
    assert.equal(gc.expiredCount, 1);

    const rec = computePendingReceivables(ledger);
    assert.equal(rec.totalReceivable, 1500);

    const inv = computePortfolioMetrics([
      { id: 'i1', category: 'stock', name: 'TCS', quantity: 10, avgPurchasePrice: 100, currentPrice: 120, realizedPnL: 50 },
      { id: 'i2', category: 'stock', name: 'INFY', quantity: 5, avgPurchasePrice: 200, currentPrice: null, realizedPnL: 0 }
    ]);
    assert.equal(inv.totalInvested, 2000);
    assert.equal(inv.totalCurrentValue, 2200);
    assert.equal(inv.totalUnrealizedPnL, 200);
    assert.equal(inv.totalRealizedPnL, 50);

    const nw = computeNetWorth({
      totalBankBalance: 14574.5,
      totalCashBalance: 2199.5,
      unassignedBalance: 0,
      totalGiftCardBalance: gc.totalAvailable,
      totalInvestmentValue: inv.totalCurrentValue,
      totalReceivable: rec.totalReceivable,
      totalCreditOutstanding: cc.totalOutstanding,
      totalBnplOutstanding: bnpl.outstandingBnpl
    });
    assert.equal(nw.totalAssets, 21923.75);
    assert.equal(nw.totalLiabilities, 2750);
    assert.equal(nw.netWorth, 19173.75);

    const trend = computeNetWorthTrend(nw.netWorth, ledger, 6);
    assert.equal(trend.length, 6);
    assert.equal(trend[trend.length - 1].netWorth, nw.netWorth);
  });

  test('formats source labels and handles local dates cleanly', () => {
    assert.equal(getTransactionSourceLabel(ledger[3], { accounts, creditCards: cards, giftCards, paymentApps: apps }), 'Google Pay → HDFC');
    assert.equal(getTransactionSourceLabel(ledger[1], { accounts }), 'HDFC → SBI');
    assert.equal(getTransactionSourceLabel(ledger[6], { accounts, creditCards: cards }), 'HDFC → Regalia');
    assert.equal(getTransactionSourceLabel(ledger[7], { giftCards }), 'Gift Card · Amazon GC');

    const local = parseLocalDate('2026-12-26');
    assert.equal(toLocalDateString(local), '2026-12-26');
    assert.equal(getNextDueDate('2026-12-26', 'monthly'), '2027-01-26');
    assert.equal(getNextDueDate('2026-12-26', 'weekly'), '2027-01-02');
    assert.equal(getReminderUrgency({ status: 'paid', dueDate: '2020-01-01' }), 'completed');
    assert.equal(getReminderUrgency({ status: 'pending', dueDate: '2020-01-01' }), 'overdue');
  });

  test('analytics helpers stay double-count-safe and exact', () => {
    const summary = getAnalyticsSummary(ledger);
    assert.equal(summary.income, 5000.25);
    assert.equal(summary.expense, 4526.5);
    assert.equal(groupByCategory(ledger)[0].name, 'Shopping');
    assert.equal(groupByMonth(ledger).length, 1);
    assert.ok(groupByPaymentMode(ledger).length >= 4);
    assert.equal(groupByNature(ledger).find((x) => x.name === 'Offline').value, 300.5);
    assert.ok(groupByAccount(ledger, { accounts, creditCards: cards, giftCards }).length >= 4);
    assert.equal(groupByPaymentApp(ledger, apps)[0].name, 'Google Pay');
    assert.equal(sortByRecent(ledger)[0].id, 't10');
  });

  test('includes legacy transactions missing date, nature, or using Firestore Timestamps / lowercase type', () => {
    const legacy = [
      { id: 'lg1', type: 'credit', amount: 1500, createdAt: new Date(2026, 11, 5).getTime() },
      { id: 'lg2', type: 'Debit', amount: 400, date: { seconds: Math.floor(new Date(2026, 11, 10).getTime() / 1000) }, paymentMode: 'UPI' },
      { id: 'lg3', type: 'Debit', amount: 250, date: '12/12/2026', paymentMode: 'Cash' },
      { id: 'lg4', type: 'Debit', amount: 100, date: '' }
    ];
    assert.equal(classifyTransaction(legacy[0]).isIncome, true);
    assert.equal(groupByMonth(legacy).length, 1);
    assert.equal(groupByMonth(legacy)[0].Credit, 1500);
    assert.equal(groupByMonth(legacy)[0].Debit, 650);
    const nature = groupByNature(legacy);
    assert.equal(nature.find((x) => x.name === 'Online').value, 400);
    assert.equal(nature.find((x) => x.name === 'Offline').value, 250);
    assert.equal(nature.find((x) => x.name === 'Other / Unspecified').value, 100);
  });
});

describe('exportUtils.js — XSS & CSV formula injection protection', () => {
  test('escapes dangerous HTML characters', () => {
    assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    assert.equal(escapeHtml("O'Reilly & Co"), 'O&#39;Reilly &amp; Co');
  });

  test('neutralizes CSV formula injection prefixes', () => {
    assert.equal(csvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
    assert.equal(csvCell('+cmd|calc'), `"'+cmd|calc"`);
    assert.equal(csvCell('@evil'), `"'@evil"`);
    assert.equal(csvCell('Normal "Note"'), `"Normal ""Note"""`);
  });
});

