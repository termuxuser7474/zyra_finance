import { v4 as uuidv4 } from 'uuid';

export const getDemoTransactions = () => {
  const now = new Date();
  const daysAgo = (days, hours = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(d.getHours() - hours);
    return d.toISOString();
  };

  return [
    {
      id: uuidv4(),
      transactionNumber: 'TX-9021',
      amount: 75000,
      type: 'Credit',
      category: 'Salary',
      subCategory: 'Corporate Salary',
      date: daysAgo(3, 8),
      createdAt: Date.now() - 3 * 86400000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'TechCorp Monthly Salary Credit',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8910',
      amount: 3200,
      type: 'Debit',
      category: 'Food',
      subCategory: 'Team Dinner',
      date: daysAgo(0, 3),
      createdAt: Date.now() - 3 * 3600000,
      paymentMode: 'UPI',
      appUsed: 'Google Pay',
      transactionNature: 'Online',
      description: 'Barbeque Nation Dinner with Team',
      forWhom: 'Friend',
      split: {
        enabled: true,
        isFullDebt: false,
        totalPeople: 3,
        paidBy: 'You',
        owes: [
          { name: 'Kunal Sharma', amount: 1066, settled: false },
          { name: 'Neha Gupta', amount: 1066, settled: true }
        ]
      }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8842',
      amount: 5000,
      type: 'Debit',
      category: 'Other',
      subCategory: 'Personal Loan',
      date: daysAgo(1, 5),
      createdAt: Date.now() - 1 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'PhonePe',
      transactionNature: 'Online',
      description: 'Emergency lending for laptop repair',
      forWhom: 'Friend',
      split: {
        enabled: true,
        isFullDebt: true,
        totalPeople: 2,
        paidBy: 'You',
        owes: [
          { name: 'Rahul Varma', amount: 5000, settled: false }
        ]
      }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8790',
      amount: 4500,
      type: 'Debit',
      category: 'Shopping',
      subCategory: 'Apparel',
      date: daysAgo(2, 6),
      createdAt: Date.now() - 2 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Myntra Wardrobe Refresh',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8650',
      amount: 1850,
      type: 'Debit',
      category: 'Bills',
      subCategory: 'Electricity',
      date: daysAgo(4, 2),
      createdAt: Date.now() - 4 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'Paytm',
      transactionNature: 'Online',
      description: 'Electricity & High-speed Fiber Bill',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8520',
      amount: 1200,
      type: 'Debit',
      category: 'Food',
      subCategory: 'Groceries',
      date: daysAgo(5, 4),
      createdAt: Date.now() - 5 * 86400000,
      paymentMode: 'Cash',
      appUsed: 'None',
      transactionNature: 'Offline',
      description: 'Fresh vegetables and local mart supplies',
      forWhom: 'Family',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8411',
      amount: 650,
      type: 'Debit',
      category: 'Travel',
      subCategory: 'Cab',
      date: daysAgo(6, 1),
      createdAt: Date.now() - 6 * 86400000,
      paymentMode: 'UPI',
      appUsed: 'Google Pay',
      transactionNature: 'Online',
      description: 'Airport Ride Uber Cab',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8319',
      amount: 10000,
      type: 'Credit',
      category: 'Investment',
      subCategory: 'Stock Dividends',
      date: daysAgo(7, 3),
      createdAt: Date.now() - 7 * 86400000,
      paymentMode: 'Net Banking',
      appUsed: 'None',
      transactionNature: 'Online',
      description: 'Quarterly Mutual Fund & Stock Dividends',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8201',
      amount: 1500,
      type: 'Debit',
      category: 'Entertainment',
      subCategory: 'Cinema & Snacks',
      date: daysAgo(8, 5),
      createdAt: Date.now() - 8 * 86400000,
      paymentMode: 'Credit Card',
      appUsed: 'None',
      transactionNature: 'Mixed',
      mixedSplit: { online: 1000, offline: 500 },
      description: 'IMAX Movie Tickets & Popcorn Combo',
      forWhom: 'Friend',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    },
    {
      id: uuidv4(),
      transactionNumber: 'TX-8100',
      amount: 850,
      type: 'Debit',
      category: 'Health',
      subCategory: 'Pharmacy',
      date: daysAgo(9, 2),
      createdAt: Date.now() - 9 * 86400000,
      paymentMode: 'Cash',
      appUsed: 'None',
      transactionNature: 'Offline',
      description: 'Apollo Pharmacy multivitamin supplements',
      forWhom: 'Self',
      split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
    }
  ];
};

export const dummyTransactions = getDemoTransactions();
