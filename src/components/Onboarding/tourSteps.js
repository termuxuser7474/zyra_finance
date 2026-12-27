/**
 * Zyra Finance Guided Tour Definitions
 * Two modes:
 *  - ESSENTIAL_TOUR_STEPS (8 concise steps): quick orientation for new users
 *  - FULL_TOUR_STEPS (16 steps): complete module-by-module walkthrough
 * Every step uses stable `data-tour` attributes and maps only to live, implemented routes.
 */

const STEP_WELCOME = {
  id: 'welcome',
  group: 'Start',
  title: 'Welcome to Zyra Finance',
  description:
    'Manage bank accounts, cash wallet, credit cards, bills, gift cards, and investments in one exact, decimal-safe workspace.',
  highlights: [
    'Exact paise-safe calculations with zero floating-point drift',
    'Smart separation of expenses, transfers, card bills & investments',
    'Private, per-user isolated ledger with Light & Dark themes'
  ],
  route: '/dashboard',
  selectors: [],
  placement: 'center',
  isCentered: true
};

const STEP_SIDEBAR = {
  id: 'sidebar',
  group: 'Navigation',
  title: 'Navigate Your Workspace',
  description:
    'Jump smoothly between core pages and advanced finance modules using the sidebar (or bottom bar and More menu on mobile).',
  highlights: [
    'Overview, Transactions, Accounts & Credit Cards',
    'More → Payment Methods, Bills, Gift Cards, Investments, Analytics & Settings'
  ],
  route: '/dashboard',
  selectors: ['[data-tour="sidebar"]', '[data-tour="mobile-nav"]'],
  placement: 'right',
  padding: 6
};

const STEP_DASHBOARD = {
  id: 'dashboard',
  group: 'Overview',
  title: 'Dashboard & Net Worth',
  description:
    'See your real-time Total Net Worth, Bank Balances, Available Cash, and Credit Utilization at a glance — always computed from your ledger.',
  highlights: [
    'Investments, gift cards, monthly spend & upcoming dues live right below',
    'Historical Record Only entries never distort your account balances'
  ],
  route: '/dashboard',
  selectors: ['[data-tour="dashboard-kpis"]'],
  placement: 'bottom',
  padding: 8
};

const STEP_ADD_INCOME = {
  id: 'add-income',
  group: 'Daily Entry',
  title: 'Record Income',
  description:
    'Log salary, freelance payouts, dividends, or cash received. Pick the destination bank account or cash wallet so balances stay exact.',
  highlights: [
    'Example: Log ₹50,000 salary into HDFC Salary Account',
    'Toggle Balance Impact → Record Only for past already-reflected income'
  ],
  route: '/dashboard',
  selectors: ['[data-tour="add-income-btn"]'],
  placement: 'bottom',
  padding: 6
};

const STEP_ADD_EXPENSE = {
  id: 'add-expense',
  group: 'Daily Entry',
  title: 'Expenses, Mixed Payments & Investments',
  description:
    'Record daily spending, internal transfers, Investment purchases, Split Bills, Mixed Cash + UPI splits, or Record Only historical entries.',
  highlights: [
    'Mixed Nature: e.g. ₹1,000 = ₹300 Cash + ₹700 UPI with auto-calculation',
    'Investment Category: link/create holdings without inflating expenses',
    'Record Only (at bottom of form): track past spend without changing balances'
  ],
  route: '/dashboard',
  selectors: ['[data-tour="add-expense-btn"]'],
  placement: 'bottom',
  padding: 6
};

const STEP_TRANSACTIONS = {
  id: 'transactions',
  group: 'Ledger',
  title: 'Transactions Ledger',
  description:
    'Search, filter, inspect receipts, edit, delete, and export CSV across your full chronological ledger.',
  highlights: [
    'Quick filters: Expenses, Income, Investments, Record Only, Transfers & Splits',
    'Click any row to view its full receipt and Mixed split breakdown'
  ],
  route: '/transactions',
  selectors: ['[data-tour="transactions-ledger"]'],
  placement: 'top',
  padding: 8
};

const STEP_SPLIT_BILLS = {
  id: 'split-bills',
  group: 'Ledger',
  title: 'Split Bills & Pending Receivables',
  description:
    'Split group dinners or lend money to friends inside Add Expense. Track who owes you and settle balances in one click right from the dashboard.',
  highlights: [
    'Remainder-safe splits (e.g. ₹100 ÷ 3 = ₹33.34 + ₹33.33 + ₹33.33)',
    'Deleting a settlement automatically re-opens the pending debt'
  ],
  route: '/dashboard',
  selectors: ['[data-tour="split-bills"]'],
  placement: 'top',
  padding: 8
};

const STEP_ACCOUNTS = {
  id: 'accounts',
  group: 'Accounts',
  title: 'Bank Accounts, Cash Wallet & Transfers',
  description:
    'Manage every savings, salary, and current account alongside your physical Cash Wallet. Record Bank ↔ Bank or ATM Cash withdrawals as internal transfers.',
  highlights: [
    'Transfers update both accounts without inflating income or expenses',
    'Opening balances anchor live, ledger-computed totals'
  ],
  route: '/accounts',
  selectors: ['[data-tour="accounts-overview"]'],
  placement: 'bottom',
  padding: 8
};

const STEP_PAYMENT_METHODS = {
  id: 'payment-methods',
  group: 'Accounts',
  title: 'UPI & Payment Apps',
  description:
    'Link Google Pay, PhonePe, Paytm, or other UPI apps to their underlying bank account so app-level spending always deducts the right bank once.',
  highlights: [
    'Avoids double-counting UPI payments',
    'Unlocks app-wise spending breakdowns in Analytics'
  ],
  route: '/payment-methods',
  selectors: ['[data-tour="payment-methods-overview"]'],
  placement: 'bottom',
  padding: 8
};

const STEP_CREDIT_CARDS = {
  id: 'credit-cards',
  group: 'Cards & Dues',
  title: 'Credit Cards & Statements',
  description:
    'Track credit limits, utilization, billing cycles, repayments, and generate monthly billing statements strictly from recorded charges.',
  highlights: [
    'Card purchases increase liability without deducting bank balance',
    'Card bill payments settle debt without double-counting expenses'
  ],
  route: '/credit-cards',
  selectors: ['[data-tour="credit-cards-overview"]'],
  placement: 'bottom',
  padding: 8
};

const STEP_BILLS = {
  id: 'bills',
  group: 'Cards & Dues',
  title: 'Bills & Recurring Reminders',
  description:
    'Track upcoming bills, overdue payments, rent, insurance, and recurring SIP reminders in one organized checklist.',
  highlights: [
    'Overdue & Due Soon alerts appear in the top notification bell',
    'SIP reminders never auto-record trades that have not occurred'
  ],
  route: '/bills',
  selectors: ['[data-tour="bills-overview"]'],
  placement: 'bottom',
  padding: 8
};

const STEP_GIFT_CARDS = {
  id: 'gift-cards',
  group: 'Cards & Dues',
  title: 'Gift Cards & Vouchers',
  description:
    'Log Amazon, Swiggy, or reward vouchers with expiry dates. Spending from a gift card tracks your expense without reducing bank balances.',
  highlights: [
    'Auto-flags vouchers expiring within 30 days',
    'Expired vouchers are excluded from active net worth'
  ],
  route: '/gift-cards',
  selectors: ['[data-tour="gift-cards-overview"]'],
  placement: 'bottom',
  padding: 8
};

const STEP_INVESTMENTS = {
  id: 'investments',
  group: 'Wealth',
  title: 'Comprehensive Investments',
  description:
    'Track Stocks, ETFs, Mutual Funds, SIPs, FDs, RDs, Gold, PPF, NPS, Bonds, Crypto & more — with goals, platforms, and full transaction logs.',
  highlights: [
    'Manual market price & NAV updates (no fabricated live quotes)',
    'Track Buy, Sell, Additional, Withdrawals, Dividends, Interest & Fees'
  ],
  route: '/investments',
  selectors: ['[data-tour="investments-overview"]'],
  placement: 'bottom',
  padding: 8
};

const STEP_ANALYTICS = {
  id: 'analytics',
  group: 'Insights',
  title: 'Analytics & Separate Investment Flows',
  description:
    'Visualize net worth trends, cash vs digital spending, account spending, and investment outflows separated cleanly from ordinary expenses.',
  highlights: [
    'Filter by timeframe, account, category, payment method (incl. Mixed)',
    'Toggle between All Records, Affect Balance Only, and Record Only'
  ],
  route: '/analytics',
  selectors: ['[data-tour="analytics-overview"]'],
  placement: 'bottom',
  padding: 8
};

const STEP_BUDGETS = {
  id: 'budgets',
  group: 'Settings',
  title: 'Monthly Budgets & Theme',
  description:
    'Configure your overall monthly cap, category limits, currency symbol, and Light/Dark theme. Zyra alerts you at 80% utilization and overages.',
  highlights: [
    'Live pacing warnings show on your dashboard & notification bell'
  ],
  route: '/settings',
  selectors: ['[data-tour="settings-budgets"]'],
  placement: 'right',
  padding: 8
};

const STEP_SETTINGS_DATA = {
  id: 'settings-data',
  group: 'Settings',
  title: 'Backups, Portfolio & Replay Tour',
  description:
    'Export complete JSON backups, import previous files, manage starter data safely with confirmations, or replay this walkthrough anytime.',
  highlights: [
    'Backups include accounts, cards, bills, reminders, vouchers, investments & goals',
    'Click the Help (?) icon in the top header anytime to restart the tour'
  ],
  route: '/settings',
  selectors: ['[data-tour="settings-data"]'],
  placement: 'left',
  padding: 8
};

const STEP_COMPLETE = {
  id: 'complete',
  group: 'Done',
  title: "You're All Set with Zyra Finance!",
  description:
    'You are ready to track accounts, mixed payments, historical entries, and investments with complete clarity.',
  highlights: [],
  route: '/dashboard',
  selectors: [],
  placement: 'center',
  isCentered: true,
  isComplete: true
};

/** Short, focused essential onboarding tour (8 steps) */
export const ESSENTIAL_TOUR_STEPS = [
  STEP_WELCOME,
  STEP_SIDEBAR,
  STEP_DASHBOARD,
  STEP_ADD_INCOME,
  STEP_ADD_EXPENSE,
  STEP_TRANSACTIONS,
  STEP_INVESTMENTS,
  STEP_ANALYTICS,
  STEP_COMPLETE
];

/** Optional deep walkthrough covering every single live module (17 steps) */
export const FULL_TOUR_STEPS = [
  STEP_WELCOME,
  STEP_SIDEBAR,
  STEP_DASHBOARD,
  STEP_ADD_INCOME,
  STEP_ADD_EXPENSE,
  STEP_TRANSACTIONS,
  STEP_SPLIT_BILLS,
  STEP_ACCOUNTS,
  STEP_PAYMENT_METHODS,
  STEP_CREDIT_CARDS,
  STEP_BILLS,
  STEP_GIFT_CARDS,
  STEP_INVESTMENTS,
  STEP_ANALYTICS,
  STEP_BUDGETS,
  STEP_SETTINGS_DATA,
  STEP_COMPLETE
];

/** Default exported tour steps (Essential intro keeps onboarding concise & fast) */
export const TOUR_STEPS = ESSENTIAL_TOUR_STEPS;
export const LAST_TOUR_STEP_INDEX = ESSENTIAL_TOUR_STEPS.length - 1;

export const getTourStepsByMode = (mode = 'essential') =>
  mode === 'full' ? FULL_TOUR_STEPS : ESSENTIAL_TOUR_STEPS;
