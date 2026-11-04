import React from 'react';
import {
  Utensils,
  Car,
  ShoppingBag,
  Receipt,
  HeartPulse,
  Film,
  Briefcase,
  TrendingUp,
  MoreHorizontal,
  Wallet,
  Building2,
  Gift,
  Coins
} from 'lucide-react';

export const CATEGORY_CONFIG = {
  Food: {
    icon: Utensils,
    color: '#f97316', // Orange
    bgLight: 'rgba(249, 115, 22, 0.14)',
    label: 'Food & Dining'
  },
  Travel: {
    icon: Car,
    color: '#0284c7', // Sky blue
    bgLight: 'rgba(2, 132, 199, 0.14)',
    label: 'Travel & Transport'
  },
  Shopping: {
    icon: ShoppingBag,
    color: '#a855f7', // Purple
    bgLight: 'rgba(168, 85, 247, 0.14)',
    label: 'Shopping'
  },
  Bills: {
    icon: Receipt,
    color: '#eab308', // Amber/Yellow
    bgLight: 'rgba(234, 179, 8, 0.14)',
    label: 'Bills & Utilities'
  },
  Health: {
    icon: HeartPulse,
    color: '#ef4444', // Red
    bgLight: 'rgba(239, 68, 68, 0.14)',
    label: 'Health & Medical'
  },
  Entertainment: {
    icon: Film,
    color: '#ec4899', // Pink
    bgLight: 'rgba(236, 72, 153, 0.14)',
    label: 'Entertainment'
  },
  Salary: {
    icon: Briefcase,
    color: '#10b981', // Emerald
    bgLight: 'rgba(16, 185, 129, 0.14)',
    label: 'Salary & Wages'
  },
  Investment: {
    icon: TrendingUp,
    color: '#6366f1', // Indigo
    bgLight: 'rgba(99, 102, 241, 0.14)',
    label: 'Investments & Dividends'
  },
  Freelance: {
    icon: Coins,
    color: '#06b6d4', // Cyan
    bgLight: 'rgba(6, 182, 212, 0.14)',
    label: 'Freelance & Projects'
  },
  Business: {
    icon: Building2,
    color: '#3b82f6', // Blue
    bgLight: 'rgba(59, 130, 246, 0.14)',
    label: 'Business Income'
  },
  Gift: {
    icon: Gift,
    color: '#d946ef', // Fuchsia
    bgLight: 'rgba(217, 70, 239, 0.14)',
    label: 'Gifts & Grants'
  },
  Other: {
    icon: MoreHorizontal,
    color: '#64748b', // Slate
    bgLight: 'rgba(100, 116, 139, 0.14)',
    label: 'Other'
  }
};

export const getCategoryConfig = (category) => {
  return CATEGORY_CONFIG[category] || CATEGORY_CONFIG.Other;
};

export const CategoryIcon = ({ category, size = 18, className = '' }) => {
  const config = getCategoryConfig(category);
  const IconComponent = config.icon || Wallet;

  return (
    <div
      className={`category-icon-wrapper ${className}`}
      style={{
        backgroundColor: config.bgLight,
        color: config.color,
        width: typeof size === 'number' ? size + 16 : 34,
        height: typeof size === 'number' ? size + 16 : 34,
        borderRadius: '10px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        transition: 'transform 0.15s ease'
      }}
    >
      <IconComponent size={size} strokeWidth={2.2} />
    </div>
  );
};
