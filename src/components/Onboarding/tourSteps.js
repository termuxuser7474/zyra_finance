export const TOUR_STEPS = [
  {
    id: 'welcome',
    title: 'Welcome to Zyra Finance',
    description:
      'Zyra brings your bank accounts, cash wallet, credit cards, bills, gift cards, and investments into one clear workspace — with exact decimal precision.',
    highlights: [
      'Track where every rupee or dollar comes from and goes',
      'Prevent double-counting on transfers & credit card payments',
      'Private, user-isolated financial workspace'
    ],
    route: '/dashboard',
    selectors: [],
    placement: 'center',
    isCentered: true
  },
  {
    id: 'sidebar',
    title: 'Navigate Your Workspace',
    description:
      'Use the sidebar (or bottom bar on mobile) to jump between your core sections and advanced money modules.',
    highlights: [
      'Overview — Net worth, balances, reminders & recent activity',
      'Transactions — Full searchable ledger & split bills',
      'Accounts, Payment Methods, Credit Cards, Bills & Reminders, Gift Cards, Investments',
      'Analytics & Settings — Visual insights, budgets & backups'
    ],
    route: '/dashboard',
    selectors: ['[data-tour="sidebar"]', '[data-tour="mobile-nav"]'],
    placement: 'right',
    padding: 8
  },
  {
    id: 'dashboard',
    title: 'Your Financial Overview',
    description:
      'Your dashboard combines real-time balances across every account so you know your exact financial position at a glance.',
    highlights: [
      'Total Net Worth — Assets minus credit & BNPL debt',
      'Bank Balances & Available Cash — Live from your ledger',
      'Income, Expenses, Monthly Budget & Recent Activity below'
    ],
    route: '/dashboard',
    selectors: ['[data-tour="dashboard-kpis"]'],
    placement: 'bottom',
    padding: 10
  },
  {
    id: 'add-income',
    title: 'Record Income',
    description:
      'Click Add Income whenever you receive salary, freelance payouts, dividends, or cash. Pick the destination bank account or cash wallet so balances stay exact.',
    highlights: [
      'Supports decimal amounts like ₹125.50',
      'Automatically updates your account balance and net worth'
    ],
    route: '/dashboard',
    selectors: ['[data-tour="add-income-btn"]'],
    placement: 'bottom',
    padding: 8
  },
  {
    id: 'add-expense',
    title: 'Log Spending & Transfers',
    description:
      'Use Add Expense to log daily spending from a bank/UPI app, cash wallet, credit card, gift card, or BNPL — or switch to Transfer to move funds between your own accounts.',
    highlights: [
      'UPI apps deduct the linked bank balance only once',
      'Internal transfers never inflate income or expenses'
    ],
    route: '/dashboard',
    selectors: ['[data-tour="add-expense-btn"]'],
    placement: 'bottom',
    padding: 8
  },
  {
    id: 'transactions',
    title: 'Manage Your Transactions',
    description:
      'Your complete chronological ledger lets you view every entry, search by description or merchant, filter by account/category/date, edit, delete, inspect receipts, and export CSV.',
    highlights: [
      'Quick filter pills for Expenses, Income, Transfers, Cards & Gift Cards',
      'Click any row to inspect its full receipt breakdown'
    ],
    route: '/transactions',
    selectors: ['[data-tour="transactions-ledger"]'],
    placement: 'top',
    padding: 10
  },
  {
    id: 'split-bills',
    title: 'Split Bills & Track Debts',
    description:
      'Paid for a group dinner or lent money to a friend? Enable Split Bill when adding an expense to track who owes you and settle balances in one click right here.',
    highlights: [
      'Remainder-safe splits (e.g. ₹100 ÷ 3 = ₹33.34 + ₹33.33 + ₹33.33)',
      'Deleting a settlement automatically re-opens the pending debt'
    ],
    route: '/dashboard',
    selectors: ['[data-tour="split-bills"]'],
    placement: 'top',
    padding: 10
  },
  {
    id: 'analytics',
    title: 'Visual Analytics & Insights',
    description:
      'Explore interactive charts showing net worth trend, income vs expenses, account-wise spending, category share, UPI app usage, cash vs digital, and monthly bills.',
    highlights: [
      'Filter by timeframe, account/card, category & payment method',
      'Smart insights flag budget pacing and top spend categories'
    ],
    route: '/analytics',
    selectors: ['[data-tour="analytics-overview"]'],
    placement: 'bottom',
    padding: 10
  },
  {
    id: 'budgets',
    title: 'Configure Monthly Budgets',
    description:
      'Set an overall monthly spending cap plus category limits for Food and Shopping. Zyra tracks your pacing and alerts you when spending reaches 80% or exceeds a limit.',
    highlights: [
      'Live warnings appear on your dashboard and top-bar alert bell',
      'Click Save Preferences after updating your caps'
    ],
    route: '/settings',
    selectors: ['[data-tour="settings-budgets"]'],
    placement: 'right',
    padding: 10
  },
  {
    id: 'settings-data',
    title: 'Currency, Theme & Data Backups',
    description:
      'Customize your currency and Light/Dark theme, load the starter portfolio anytime, export complete JSON backups, restore previous files, or restart this guided tour whenever needed.',
    highlights: [
      'JSON backups include accounts, cards, bills, reminders, vouchers & investments',
      'Click the Help (?) icon in the header anytime to replay the tour'
    ],
    route: '/settings',
    selectors: ['[data-tour="settings-data"]'],
    placement: 'left',
    padding: 10
  },
  {
    id: 'complete',
    title: "You're Ready to Take Control of Your Finances!",
    description:
      'You have completed the Zyra Finance introduction. Start adding your accounts and transactions, or explore the ledger at your own pace.',
    highlights: [],
    route: '/dashboard',
    selectors: [],
    placement: 'center',
    isCentered: true,
    isComplete: true
  }
];

export const LAST_TOUR_STEP_INDEX = TOUR_STEPS.length - 1;

