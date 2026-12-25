import {
  Banknote,
  Coins,
  CreditCard,
  Landmark,
  TrendingUp,
} from 'lucide-react';
import { CATEGORY_MAP } from '../lib/constants';

function GoldBarsIcon({ size = 18, strokeWidth = 2 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8.5 6.5h7l1.5 5H7l1.5-5Z" />
      <path d="M3.5 13.5h6l1.25 4.5H2.25l1.25-4.5Z" />
      <path d="M14.5 13.5h6l1.25 4.5h-8.5l1.25-4.5Z" />
    </svg>
  );
}

const ICONS = {
  bank: Landmark,
  cash: Banknote,
  stocks: TrendingUp,
  crypto: Coins,
  gold: GoldBarsIcon,
  debt: CreditCard,
};

export function CategoryIcon({ category, size = 18 }) {
  const Icon = ICONS[category] || Landmark;
  return <Icon size={size} strokeWidth={2} />;
}

export function CategoryBadge({ category, size = 18 }) {
  const meta = CATEGORY_MAP[category] || CATEGORY_MAP.bank;
  return (
    <span
      className="cat-icon-badge"
      style={{
        background: meta.soft,
        color: meta.color,
      }}
      aria-hidden="true"
    >
      <CategoryIcon category={category} size={size} />
    </span>
  );
}
