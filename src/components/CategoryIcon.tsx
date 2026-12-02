import {
  Briefcase,
  Car,
  CreditCard,
  Dumbbell,
  Gamepad2,
  GraduationCap,
  Heart,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PiggyBank,
  Plane,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
  Tv,
  UtensilsCrossed,
  Wallet,
  Zap,
  type LucideProps,
} from 'lucide-react';
import type { FC } from 'react';

const ICONS: Record<string, FC<LucideProps>> = {
  Briefcase,
  Car,
  CreditCard,
  Dumbbell,
  Gamepad2,
  GraduationCap,
  Heart,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PiggyBank,
  Plane,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
  Tv,
  UtensilsCrossed,
  Wallet,
  Zap,
};

export function CategoryIcon({
  name,
  size = 18,
  color,
}: {
  name: string;
  size?: number;
  color?: string;
}) {
  const Icon = ICONS[name] || Tag;
  return <Icon size={size} color={color} strokeWidth={2.1} />;
}
