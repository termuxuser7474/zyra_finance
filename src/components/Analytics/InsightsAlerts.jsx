import React, { useMemo } from 'react';
import Card from '../ui/Card';
import { TrendingUp, AlertTriangle, CreditCard, Award } from 'lucide-react';
import { groupByCategory, groupByPaymentMode } from '../../utils/helpers';
import { classifyTransaction } from '../../utils/financeEngine';
import { useFinance } from '../../context/FinanceContext';
import './InsightsAlerts.css';

const InsightsAlerts = ({ transactions }) => {
  const { settings, getMonthlyDebits } = useFinance();
  
  const insights = useMemo(() => {
    if (!transactions || transactions.length === 0) return [];

    const messages = [];
    const debits = transactions.filter((tx) => classifyTransaction(tx).isExpense);
    
    if (debits.length === 0) {
      return [{
        id: 'no-expense',
        type: 'info',
        icon: <TrendingUp size={20} className="insight-icon" />,
        text: "You haven't recorded any expenses yet."
      }];
    }

    // Insight 1: Highest Expense Category
    const categoryData = groupByCategory(transactions);
    if (categoryData.length > 0) {
      const highest = categoryData[0];
      messages.push({
        id: 'highest-cat',
        type: 'warning',
        icon: <AlertTriangle size={20} className="insight-icon" />,
        text: `Your highest expense category is ${highest.name}, utilizing a large portion of your budget.`
      });
    }

    // Insight 2: Payment Mode Usage
    const paymentData = groupByPaymentMode(transactions);
    if (paymentData.length > 0) {
      // Find the most used mode by amount
      const mostUsed = [...paymentData].sort((a, b) => b.value - a.value)[0];
      messages.push({
        id: 'most-used-payment',
        type: 'info',
        icon: <CreditCard size={20} className="insight-icon" />,
        text: `You prefer using ${mostUsed.name} for the majority of your purchases.`
      });
    }

    // Insight 3: Quick Split detection
    const splitTx = debits.filter(tx => tx.split?.enabled);
    if (splitTx.length > 2) {
      messages.push({
        id: 'split-heavy',
        type: 'success',
        icon: <Award size={20} className="insight-icon" />,
        text: "You frequently split expenses. Check dashboard to track exactly who owes you."
      });
    }

    // Insight 4: Predictive Budgeting
    const budget = settings?.monthlyBudget || 0;
    const monthlySpend = getMonthlyDebits();
    
    if (budget > 0) {
      const now = new Date();
      const currentDay = now.getDate();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      
      const dailyAvg = monthlySpend / currentDay;
      const expectedTotal = monthlySpend + (dailyAvg * (daysInMonth - currentDay));
      
      if (expectedTotal > budget) {
        messages.unshift({ // Put at top
          id: 'budget-predictive',
          type: 'warning',
          icon: <AlertTriangle size={20} className="insight-icon" />,
          text: `At your current rate of spending, you will likely run out of budget before the end of the month.`
        });
      } else if (expectedTotal < budget * 0.8 && monthlySpend > 0) {
         messages.unshift({
          id: 'budget-predictive',
          type: 'success',
          icon: <TrendingUp size={20} className="insight-icon" />,
          text: `Great job! Your pacing indicates you'll finish the month well under budget safely.`
        });
      }
    }

    return messages;
  }, [transactions, settings, getMonthlyDebits]);

  if (insights.length === 0) return null;

  return (
    <Card className="insights-container" noPadding>
      <div className="insights-header">
        <h3>Smart Insights</h3>
      </div>
      <div className="insights-list">
        {insights.map(msg => (
          <div key={msg.id} className={`insight-card type-${msg.type}`}>
            <div className={`icon-container bg-${msg.type}`}>
              {msg.icon}
            </div>
            <p className="insight-text">{msg.text}</p>
          </div>
        ))}
      </div>
    </Card>
  );
};

export default InsightsAlerts;
