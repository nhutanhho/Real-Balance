import {
  Banknote,
  Coins,
  CreditCard,
  Gem,
  Landmark,
  TrendingUp,
} from 'lucide-react';
import { CATEGORY_MAP } from '../lib/constants';

const ICONS = {
  bank: Landmark,
  cash: Banknote,
  stocks: TrendingUp,
  crypto: Coins,
  gold: Gem,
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
