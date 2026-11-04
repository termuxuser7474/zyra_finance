import { v4 as uuidv4 } from 'uuid';

export const getDemoTransactions = () => {
  const now = new Date();
  const daysAgo = (days, hours = 0, mins = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(d.getHours() - hours, d.getMinutes() - mins);
    return d.toISOString();
  };

  return [
    // ── INCOMES ──────────────────────────────────────────────────────────
    {
      id: uuidv4(),
      transactionNumber: 'TX-9410',
      amount: 165000,
      type: 'Credit',
      category: 'Salary',
      subCategory: 'Executive Retainer',
      date: daysAgo(3, 4),
      createdAt: Date.now() - 3 * 86400000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'TechCorp Strategic Consulting Retainer',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-9380',
      amount: 42000,
      type: 'Credit',
      category: 'Freelance',
      subCategory: 'Product Advisory',
      date: daysAgo(6, 7),
      createdAt: Date.now() - 6 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'Google Pay',
      transactionNature: 'Online',
      description: 'Fintech Advisory & Design Sprint Milestone',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-9320',
      amount: 14500,
      type: 'Credit',
      category: 'Investment',
      subCategory: 'Index Dividends',
      date: daysAgo(11, 2),
      createdAt: Date.now() - 11 * 86400000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Nifty 50 Index Fund Quarterly Dividend Yield',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-9285',
      amount: 3850,
      type: 'Credit',
      category: 'Other',
      subCategory: 'High Yield Interest',
      date: daysAgo(14, 5),
      createdAt: Date.now() - 14 * 86400000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Treasury Savings & Liquid Fund Accrued Interest',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },

    // ── EXPENSES & DEBT SPLITS ───────────────────────────────────────────
    {
      id: uuidv4(),
      transactionNumber: 'TX-9210',
      amount: 18000,
      type: 'Debit',
      category: 'Travel',
      subCategory: 'Weekend Villa',
      date: daysAgo(1, 6),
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
          { name: 'Neha Gupta', amount: 4500, settled: true },
          { name: 'Aakash Verma', amount: 4500, settled: false }
        ]
      }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-9180',
      amount: 8500,
      type: 'Debit',
      category: 'Travel',
      subCategory: 'Flights',
      date: daysAgo(2, 3),
      createdAt: Date.now() - 2 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'IndiGo Airlines Roundtrip (DEL - BLR)',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-9140',
      amount: 4800,
      type: 'Debit',
      category: 'Food',
      subCategory: 'Team Dinner',
      date: daysAgo(3, 8),
      createdAt: Date.now() - 3 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'Google Pay',
      transactionNature: 'Online',
      description: 'Smoke House Deli · Strategic Dinner & Drinks',
      forWhom: 'Friend',
      split: {
        enabled: true,
        isFullDebt: false,
        totalPeople: 3,
        paidBy: 'You',
        owes: [
          { name: 'Rohan Mehta', amount: 1600, settled: false },
          { name: 'Siddharth Roy', amount: 1600, settled: true }
        ]
      }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-9090',
      amount: 10000,
      type: 'Debit',
      category: 'Other',
      subCategory: 'Bridge Loan',
      date: daysAgo(4, 5),
      createdAt: Date.now() - 4 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'PhonePe',
      transactionNature: 'Online',
      description: 'Short-term bridge advance to Vikram for hardware',
      forWhom: 'Friend',
      split: {
        enabled: true,
        isFullDebt: true,
        totalPeople: 2,
        paidBy: 'You',
        owes: [
          { name: 'Vikram Joshi', amount: 10000, settled: false }
        ]
      }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-9040',
      amount: 6800,
      type: 'Debit',
      category: 'Bills',
      subCategory: 'Cloud Services',
      date: daysAgo(5, 2),
      createdAt: Date.now() - 5 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'AWS Production Cluster & Vercel Pro Hosting',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8990',
      amount: 7200,
      type: 'Debit',
      category: 'Health',
      subCategory: 'Fitness & Gym',
      date: daysAgo(7, 4),
      createdAt: Date.now() - 7 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Cult.fit Elite Annual Membership & Nutrition Plan',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8920',
      amount: 9500,
      type: 'Debit',
      category: 'Shopping',
      subCategory: 'Hardware',
      date: daysAgo(8, 6),
      createdAt: Date.now() - 8 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Keychron Mechanical Keyboard & Ergo Workspace Accessories',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8870',
      amount: 3200,
      type: 'Debit',
      category: 'Food',
      subCategory: 'Artisanal Roasts',
      date: daysAgo(9, 3),
      createdAt: Date.now() - 9 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'Paytm',
      transactionNature: 'Online',
      description: 'Blue Tokai Coffee Roasters & Specialty Beans Supply',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8810',
      amount: 2450,
      type: 'Debit',
      category: 'Bills',
      subCategory: 'Gigabit Fiber',
      date: daysAgo(10, 1),
      createdAt: Date.now() - 10 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'PhonePe',
      transactionNature: 'Online',
      description: 'Airtel Xstream Fiber Gigabit & Electricity Utilities',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8750',
      amount: 1800,
      type: 'Debit',
      category: 'Entertainment',
      subCategory: 'IMAX Premiere',
      date: daysAgo(12, 7),
      createdAt: Date.now() - 12 * 86400000,
      paymentMode: 'Debit Card',
      appUsed: 'None',
      transactionNature: 'Mixed',
      mixedSplit: { online: 1200, offline: 600 },
      description: 'PVR Director\'s Cut IMAX Screen & Refreshments',
      forWhom: 'Friend',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8690',
      amount: 1500,
      type: 'Debit',
      category: 'Food',
      subCategory: 'Fresh Farm Produce',
      date: daysAgo(13, 2),
      createdAt: Date.now() - 13 * 86400000,
      paymentMode: 'Cash',
      appUsed: 'None',
      transactionNature: 'Offline',
      description: 'Nature\'s Basket Organic Supplies & Fresh Pantry',
      forWhom: 'Family',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    }
  ];
};

export const dummyTransactions = getDemoTransactions();
