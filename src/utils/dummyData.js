import { DEFAULT_CASH_ACCOUNT_ID } from './financeEngine.js';

const daysAgoISO = (days, hours = 0, mins = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hours, d.getMinutes() - mins);
  return d.toISOString();
};

const daysFromNowDate = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const daysAgoDate = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

export const getDemoPortfolio = () => {
  const hdfcId = 'acc-hdfc-salary';
  const sbiId = 'acc-sbi-savings';
  const iciciId = 'acc-icici-current';
  const cashId = DEFAULT_CASH_ACCOUNT_ID;

  const gpayId = 'app-gpay-hdfc';
  const phonepeId = 'app-phonepe-sbi';
  const amazonPayId = 'app-amazonpay-hdfc';

  const regaliaId = 'card-hdfc-regalia';
  const amazonIciciId = 'card-icici-amazon';

  const amazonGcId = 'gc-amazon-demo';
  const swiggyGcId = 'gc-swiggy-demo';

  const accounts = [
    {
      id: hdfcId,
      bankName: 'HDFC Bank',
      name: 'HDFC Salary Account',
      holderName: 'Zyra Demo User',
      accountNumberMasked: '•••• 4821',
      ifscCode: 'HDFC0001234',
      accountType: 'salary',
      openingBalance: 120000,
      color: '#0EA5E9',
      active: true,
      createdAt: Date.now() - 60 * 86400000
    },
    {
      id: sbiId,
      bankName: 'State Bank of India',
      name: 'SBI Savings Account',
      holderName: 'Zyra Demo User',
      accountNumberMasked: '•••• 7732',
      ifscCode: 'SBIN0004321',
      accountType: 'savings',
      openingBalance: 85000,
      color: '#4F46E5',
      active: true,
      createdAt: Date.now() - 60 * 86400000
    },
    {
      id: iciciId,
      bankName: 'ICICI Bank',
      name: 'ICICI Reserve Account',
      holderName: 'Zyra Demo User',
      accountNumberMasked: '•••• 9014',
      ifscCode: 'ICIC0000881',
      accountType: 'current',
      openingBalance: 45000,
      color: '#F59E0B',
      active: true,
      createdAt: Date.now() - 60 * 86400000
    },
    {
      id: cashId,
      bankName: 'Physical Wallet',
      name: 'Cash Wallet',
      holderName: 'Self',
      accountNumberMasked: '',
      ifscCode: '',
      accountType: 'cash',
      openingBalance: 6500,
      color: '#10B981',
      active: true,
      isCash: true,
      createdAt: Date.now() - 60 * 86400000
    }
  ];

  const paymentApps = [
    {
      id: gpayId,
      appName: 'Google Pay',
      linkedAccountId: hdfcId,
      upiId: 'zyra.demo@okhdfcbank',
      isDefault: true,
      active: true
    },
    {
      id: phonepeId,
      appName: 'PhonePe',
      linkedAccountId: sbiId,
      upiId: 'zyra.demo@ybl',
      isDefault: false,
      active: true
    },
    {
      id: amazonPayId,
      appName: 'Amazon Pay',
      linkedAccountId: hdfcId,
      upiId: 'zyra.demo@apl',
      isDefault: false,
      active: true
    }
  ];

  const creditCards = [
    {
      id: regaliaId,
      issuer: 'HDFC Bank',
      cardName: 'Regalia Gold',
      cardNumberMasked: '•••• 3918',
      cardType: 'Visa',
      creditLimit: 300000,
      openingOutstanding: 0,
      billingCycleDay: 15,
      statementDate: 16,
      dueDateDay: 5,
      minDuePercent: 5,
      annualFee: 2500,
      color: '#334155',
      active: true
    },
    {
      id: amazonIciciId,
      issuer: 'ICICI Bank',
      cardName: 'Amazon Pay ICICI',
      cardNumberMasked: '•••• 6642',
      cardType: 'Visa',
      creditLimit: 150000,
      openingOutstanding: 0,
      billingCycleDay: 10,
      statementDate: 11,
      dueDateDay: 28,
      minDuePercent: 5,
      annualFee: 0,
      color: '#0F172A',
      active: true
    }
  ];

  const giftCards = [
    {
      id: amazonGcId,
      name: 'Amazon Pay Voucher',
      brand: 'Amazon',
      initialValue: 5000,
      cardNumberMasked: '•••• 8841',
      purchaseDate: daysAgoDate(20),
      expiryDate: daysFromNowDate(120),
      notes: 'Corporate reward voucher'
    },
    {
      id: swiggyGcId,
      name: 'Swiggy Money Card',
      brand: 'Swiggy',
      initialValue: 2000,
      cardNumberMasked: '•••• 2190',
      purchaseDate: daysAgoDate(10),
      expiryDate: daysFromNowDate(18),
      notes: 'Expiring soon — use for weekend orders'
    }
  ];

  const investments = [
    {
      id: 'inv-tcs',
      name: 'Tata Consultancy Services',
      symbol: 'TCS',
      exchange: 'NSE',
      category: 'stock',
      quantity: 12,
      avgPurchasePrice: 3620.5,
      purchasePrice: 3620.5,
      currentPrice: null,
      priceSource: 'manual',
      investmentDate: daysAgoDate(120),
      realizedPnL: 0,
      notes: 'Sandbox holding — enter current price manually to view unrealized P&L'
    },
    {
      id: 'inv-nifty-mf',
      name: 'UTI Nifty 50 Index Fund',
      symbol: 'NIFTY50-DG',
      exchange: 'AMFI',
      category: 'mutual_fund',
      quantity: 420.5,
      avgPurchasePrice: 148.2,
      purchasePrice: 148.2,
      currentPrice: null,
      priceSource: 'manual',
      investmentDate: daysAgoDate(90),
      realizedPnL: 0,
      notes: 'Monthly SIP — update NAV manually'
    },
    {
      id: 'inv-fd-sbi',
      name: 'SBI 1-Year Fixed Deposit',
      symbol: '',
      exchange: '',
      category: 'fd',
      quantity: 1,
      investedAmount: 50000,
      avgPurchasePrice: 50000,
      currentPrice: null,
      interestRate: 7.1,
      maturityDate: daysFromNowDate(240),
      priceSource: 'manual',
      investmentDate: daysAgoDate(125),
      realizedPnL: 0,
      notes: 'Compounded quarterly'
    },
    {
      id: 'inv-gold',
      name: 'Sovereign Gold Bond / Digital Gold',
      symbol: 'GOLD',
      exchange: '',
      category: 'gold',
      quantity: 8,
      avgPurchasePrice: 6850,
      purchasePrice: 6850,
      currentPrice: null,
      priceSource: 'manual',
      investmentDate: daysAgoDate(200),
      realizedPnL: 0,
      notes: '8 grams — enter current gram rate manually'
    }
  ];

  const bills = [
    {
      id: 'bill-elec-prev',
      title: 'BESCOM Electricity Bill',
      category: 'Electricity Bill',
      amount: 2480.5,
      billingMonth: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString().slice(0, 7),
      dueDate: daysAgoDate(20),
      paidDate: daysAgoDate(22),
      accountId: hdfcId,
      status: 'paid',
      notes: 'Previous cycle cleared via UPI'
    },
    {
      id: 'bill-wifi-prev',
      title: 'ACT Fibernet Broadband',
      category: 'Internet Subscription',
      amount: 1178.82,
      billingMonth: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString().slice(0, 7),
      dueDate: daysAgoDate(18),
      paidDate: daysAgoDate(19),
      accountId: sbiId,
      status: 'paid',
      notes: '300 Mbps annual plan monthly bill'
    },
    {
      id: 'bill-rent-curr',
      title: 'Apartment Monthly Rent',
      category: 'Rent',
      amount: 24000,
      billingMonth: new Date().toISOString().slice(0, 7),
      dueDate: daysFromNowDate(5),
      paidDate: '',
      accountId: hdfcId,
      status: 'unpaid',
      notes: 'Pay before 5th of the month'
    }
  ];

  const reminders = [
    {
      id: 'rem-cc-regalia',
      title: 'HDFC Regalia Gold Credit Card Bill',
      category: 'Credit Card Bill',
      amount: 24999,
      dueDate: daysFromNowDate(4),
      accountId: hdfcId,
      creditCardId: regaliaId,
      recurrence: 'monthly',
      status: 'pending',
      description: 'Review monthly statement before auto-pay'
    },
    {
      id: 'rem-elec',
      title: 'Electricity Bill Payment',
      category: 'Electricity Bill',
      amount: 2650,
      dueDate: daysFromNowDate(12),
      accountId: sbiId,
      recurrence: 'monthly',
      status: 'pending',
      description: 'Home meter consumer #88102'
    },
    {
      id: 'rem-mobile',
      title: 'Jio Postpaid Mobile Recharge',
      category: 'Mobile Recharge',
      amount: 706.82,
      dueDate: daysAgoDate(2),
      accountId: hdfcId,
      recurrence: 'monthly',
      status: 'pending',
      description: 'Family plan renewal'
    },
    {
      id: 'rem-insurance',
      title: 'Term Health Insurance Premium',
      category: 'Insurance',
      amount: 14500,
      dueDate: daysFromNowDate(24),
      accountId: iciciId,
      recurrence: 'yearly',
      status: 'pending',
      description: 'Annual policy renewal'
    }
  ];

  const transactions = [
    // Incomes
    {
      id: 'tx-demo-1',
      transactionNumber: 'TX-9410',
      amount: 165000,
      type: 'Credit',
      txKind: 'income',
      paymentInstrument: 'bank',
      accountId: hdfcId,
      category: 'Salary',
      subCategory: 'Executive Retainer',
      date: daysAgoISO(3, 4),
      createdAt: Date.now() - 3 * 86400000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'TechCorp Strategic Consulting Retainer',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: 'tx-demo-2',
      transactionNumber: 'TX-9380',
      amount: 42000.5,
      type: 'Credit',
      txKind: 'income',
      paymentInstrument: 'bank',
      accountId: sbiId,
      paymentAppId: phonepeId,
      category: 'Freelance',
      subCategory: 'Product Advisory',
      date: daysAgoISO(6, 7),
      createdAt: Date.now() - 6 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'PhonePe',
      transactionNature: 'Online',
      description: 'Fintech Advisory & Design Sprint Milestone',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: 'tx-demo-3',
      transactionNumber: 'TX-9320',
      amount: 14500.25,
      type: 'Credit',
      txKind: 'income',
      paymentInstrument: 'bank',
      accountId: sbiId,
      category: 'Investment',
      subCategory: 'Index Dividends',
      date: daysAgoISO(11, 2),
      createdAt: Date.now() - 11 * 86400000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Nifty 50 Index Fund Quarterly Dividend Yield',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    // Internal Transfer (Bank -> Savings)
    {
      id: 'tx-demo-transfer-1',
      transactionNumber: 'TR-9301',
      amount: 25000,
      type: 'Debit',
      txKind: 'transfer',
      paymentInstrument: 'bank',
      fromAccountId: hdfcId,
      toAccountId: sbiId,
      category: 'Other',
      subCategory: 'Internal Transfer',
      date: daysAgoISO(2, 5),
      createdAt: Date.now() - 2 * 86400000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Monthly reserve transfer HDFC → SBI',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    // ATM Cash Withdrawal (Bank -> Cash Wallet)
    {
      id: 'tx-demo-atm-1',
      transactionNumber: 'TR-9290',
      amount: 4000,
      type: 'Debit',
      txKind: 'transfer',
      paymentInstrument: 'bank',
      fromAccountId: hdfcId,
      toAccountId: cashId,
      category: 'Other',
      subCategory: 'Cash Withdrawal',
      date: daysAgoISO(4, 3),
      createdAt: Date.now() - 4 * 86400000,
      paymentMode: 'Debit Card',
      appUsed: 'None',
      transactionNature: 'Offline',
      description: 'ATM Cash Withdrawal to Cash Wallet',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    // Credit Card Expenses
    {
      id: 'tx-demo-cc-1',
      transactionNumber: 'TX-9210',
      amount: 18000,
      type: 'Debit',
      txKind: 'expense',
      paymentInstrument: 'credit_card',
      creditCardId: regaliaId,
      merchant: 'Airbnb India',
      dueDate: daysFromNowDate(12),
      category: 'Travel',
      subCategory: 'Weekend Villa',
      date: daysAgoISO(1, 6),
      createdAt: Date.now() - 1 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Goa Coastal Villa Booking (Shared 4 ways)',
      forWhom: 'Friend',
      split: {
        enabled: true,
        isFullDebt: false,
        totalPeople: 4,
        paidBy: 'You',
        owes: [
          { name: 'Kunal Sharma', amount: 4500, settled: false },
          { name: 'Riya Patel', amount: 4500, settled: false },
          { name: 'Vikram Singh', amount: 4500, settled: true }
        ]
      }
    },
    {
      id: 'tx-demo-cc-2',
      transactionNumber: 'TX-9175',
      amount: 6999,
      type: 'Debit',
      txKind: 'expense',
      paymentInstrument: 'credit_card',
      creditCardId: regaliaId,
      merchant: 'IndiGo Airlines',
      category: 'Travel',
      subCategory: 'Flights',
      date: daysAgoISO(7, 3),
      createdAt: Date.now() - 7 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Round-trip flight booking (BLR ↔ BOM)',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: 'tx-demo-cc-3',
      transactionNumber: 'TX-9150',
      amount: 3499.5,
      type: 'Debit',
      txKind: 'expense',
      paymentInstrument: 'credit_card',
      creditCardId: amazonIciciId,
      merchant: 'Amazon India',
      category: 'Shopping',
      subCategory: 'Workspace',
      date: daysAgoISO(5, 1),
      createdAt: Date.now() - 5 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Ergonomic Desk Lamp & USB-C Hub',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    // Credit Card Payment (Liability settlement — NOT counted as expense!)
    {
      id: 'tx-demo-ccpay-1',
      transactionNumber: 'PY-9110',
      amount: 5000,
      type: 'Debit',
      txKind: 'cc_payment',
      paymentInstrument: 'bank',
      fromAccountId: hdfcId,
      creditCardId: regaliaId,
      category: 'Bills',
      subCategory: 'Card Settlement',
      date: daysAgoISO(0, 8),
      createdAt: Date.now() - 8 * 3600000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Partial bill payment for HDFC Regalia Gold',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    // Bank / UPI Expenses via Linked Payment Apps
    {
      id: 'tx-demo-upi-1',
      transactionNumber: 'TX-9090',
      amount: 2480.5,
      type: 'Debit',
      txKind: 'expense',
      paymentInstrument: 'bank',
      accountId: hdfcId,
      paymentAppId: gpayId,
      category: 'Bills',
      subCategory: 'Electricity',
      date: daysAgoISO(9, 2),
      createdAt: Date.now() - 9 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'Google Pay',
      transactionNature: 'Online',
      description: 'BESCOM Electricity Utility Bill',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: 'tx-demo-upi-2',
      transactionNumber: 'TX-9072',
      amount: 1178.82,
      type: 'Debit',
      txKind: 'expense',
      paymentInstrument: 'bank',
      accountId: sbiId,
      paymentAppId: phonepeId,
      category: 'Bills',
      subCategory: 'Broadband',
      date: daysAgoISO(12, 4),
      createdAt: Date.now() - 12 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'PhonePe',
      transactionNature: 'Online',
      description: 'ACT Fibernet Monthly Broadband',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: 'tx-demo-upi-3',
      transactionNumber: 'TX-9051',
      amount: 425.75,
      type: 'Debit',
      txKind: 'expense',
      paymentInstrument: 'bank',
      accountId: hdfcId,
      paymentAppId: gpayId,
      category: 'Food',
      subCategory: 'Coffee & Cafe',
      date: daysAgoISO(1, 2),
      createdAt: Date.now() - 1 * 86400000 - 3600000,
      paymentMode: 'UPI',
      appUsed: 'Google Pay',
      transactionNature: 'Offline',
      description: 'Blue Tokai Specialty Coffee & Croissant',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    // Cash Wallet Expenses
    {
      id: 'tx-demo-cash-1',
      transactionNumber: 'TX-9040',
      amount: 640.5,
      type: 'Debit',
      txKind: 'expense',
      paymentInstrument: 'cash',
      accountId: cashId,
      category: 'Food',
      subCategory: 'Groceries',
      date: daysAgoISO(2, 1),
      createdAt: Date.now() - 2 * 86400000 - 1800000,
      paymentMode: 'Cash',
      appUsed: 'None',
      transactionNature: 'Offline',
      description: 'Fresh Vegetables & Dairy Market',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: 'tx-demo-cash-2',
      transactionNumber: 'TX-9022',
      amount: 320,
      type: 'Debit',
      txKind: 'expense',
      paymentInstrument: 'cash',
      accountId: cashId,
      category: 'Travel',
      subCategory: 'Local Commute',
      date: daysAgoISO(3, 8),
      createdAt: Date.now() - 3 * 86400000 - 7200000,
      paymentMode: 'Cash',
      appUsed: 'None',
      transactionNature: 'Offline',
      description: 'Auto & Parking Cash Fare',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    // Gift Card Spends (does NOT reduce bank account balance!)
    {
      id: 'tx-demo-gc-1',
      transactionNumber: 'GC-9015',
      amount: 1299,
      type: 'Debit',
      txKind: 'gift_card_spend',
      paymentInstrument: 'gift_card',
      giftCardId: amazonGcId,
      category: 'Shopping',
      subCategory: 'Accessories',
      date: daysAgoISO(6, 2),
      createdAt: Date.now() - 6 * 86400000,
      paymentMode: 'Gift Card',
      appUsed: 'Amazon Pay',
      transactionNature: 'Online',
      description: 'Kindle Case & Books via Amazon Voucher',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: 'tx-demo-gc-2',
      transactionNumber: 'GC-9004',
      amount: 685.25,
      type: 'Debit',
      txKind: 'gift_card_spend',
      paymentInstrument: 'gift_card',
      giftCardId: swiggyGcId,
      category: 'Food',
      subCategory: 'Delivery',
      date: daysAgoISO(4, 1),
      createdAt: Date.now() - 4 * 86400000,
      paymentMode: 'Gift Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Weekend Dinner Order via Swiggy Money Card',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    }
  ];

  return {
    accounts,
    paymentApps,
    creditCards,
    giftCards,
    investments,
    bills,
    reminders,
    statements: [],
    transactions
  };
};

// Backward-compatible export used by existing code
export const getDemoTransactions = () => getDemoPortfolio().transactions;
