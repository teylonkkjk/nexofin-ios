import { getMonthKey, todayISO } from './money';
import type { Category, FinanceVault } from './types';

/**
 * Categorias padrão (sem valores fictícios — todos os tetos iniciam em R$ 0,00
 * até você definir seus próprios limites).
 */
export const DEFAULT_CATEGORIES: Category[] = [
  // Receitas
  {
    id: 'cat_salary',
    name: 'Salário / Pró-Labore',
    kind: 'income',
    icon: 'Briefcase',
    color: '#22C55E',
    bucket: 'savings',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_freelance',
    name: 'Freelance / Extra',
    kind: 'income',
    icon: 'Sparkles',
    color: '#10B981',
    bucket: 'savings',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_yield',
    name: 'Rendimentos / Dividendos',
    kind: 'income',
    icon: 'TrendingUp',
    color: '#06B6D4',
    bucket: 'savings',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_refund',
    name: 'Reembolso / Outros',
    kind: 'income',
    icon: 'RotateCcw',
    color: '#34D399',
    bucket: 'savings',
    monthlyBudgetCents: 0,
  },
  // Essenciais (Needs)
  {
    id: 'cat_housing',
    name: 'Moradia & Condomínio',
    kind: 'expense',
    icon: 'Home',
    color: '#3B82F6',
    bucket: 'needs',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_grocery',
    name: 'Alimentação & Mercado',
    kind: 'expense',
    icon: 'ShoppingCart',
    color: '#10B981',
    bucket: 'needs',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_transport',
    name: 'Transporte & Combustível',
    kind: 'expense',
    icon: 'Car',
    color: '#6366F1',
    bucket: 'needs',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_health',
    name: 'Saúde & Farmácia',
    kind: 'expense',
    icon: 'HeartPulse',
    color: '#EF4444',
    bucket: 'needs',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_bills',
    name: 'Contas Fixas (Luz/Net/Cel)',
    kind: 'expense',
    icon: 'Zap',
    color: '#0EA5E9',
    bucket: 'needs',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_education',
    name: 'Educação & Cursos',
    kind: 'expense',
    icon: 'GraduationCap',
    color: '#8B5CF6',
    bucket: 'needs',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_taxes',
    name: 'Impostos, Seguros & Taxas',
    kind: 'expense',
    icon: 'Landmark',
    color: '#64748B',
    bucket: 'needs',
    monthlyBudgetCents: 0,
  },
  // Estilo de Vida / Desejos (Wants)
  {
    id: 'cat_delivery',
    name: 'Restaurantes & Delivery',
    kind: 'expense',
    icon: 'UtensilsCrossed',
    color: '#F97316',
    bucket: 'wants',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_leisure',
    name: 'Lazer & Viagens',
    kind: 'expense',
    icon: 'Gamepad2',
    color: '#EC4899',
    bucket: 'wants',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_subscriptions',
    name: 'Assinaturas & Streaming',
    kind: 'expense',
    icon: 'Tv',
    color: '#A855F7',
    bucket: 'wants',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_shopping',
    name: 'Compras & Vestuário',
    kind: 'expense',
    icon: 'ShoppingBag',
    color: '#F59E0B',
    bucket: 'wants',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_personal',
    name: 'Cuidados Pessoais & Academia',
    kind: 'expense',
    icon: 'Dumbbell',
    color: '#14B8A6',
    bucket: 'wants',
    monthlyBudgetCents: 0,
  },
  {
    id: 'cat_pets',
    name: 'Pets & Presentes',
    kind: 'expense',
    icon: 'Heart',
    color: '#FB7185',
    bucket: 'wants',
    monthlyBudgetCents: 0,
  },
  // Poupança / Investimentos
  {
    id: 'cat_invest',
    name: 'Investimentos & Reserva',
    kind: 'expense',
    icon: 'PiggyBank',
    color: '#22C55E',
    bucket: 'savings',
    monthlyBudgetCents: 0,
  },
];

/**
 * Cria um cofre financeiro 100% limpo, sem nenhum lançamento, saldo, dívida, meta ou conta fictícia.
 */
export function createEmptyVault(
  userName = '',
  initialAccountName = '',
  initialAccountInstitution = '',
  initialCheckingCents = 0,
  monthlyIncomeCents = 0,
): FinanceVault {
  const today = todayISO();
  const hasInitialAccount = Boolean(initialAccountName.trim());

  const accounts = hasInitialAccount
    ? [
        {
          id: 'acc_main',
          name: initialAccountName.trim(),
          institution: initialAccountInstitution.trim() || 'Banco',
          type: 'checking' as const,
          initialBalanceCents: initialCheckingCents,
          color: '#10B981',
        },
      ]
    : [];

  const transactions =
    hasInitialAccount && monthlyIncomeCents > 0
      ? [
          {
            id: 'tx_init_salary',
            kind: 'income' as const,
            description: 'Renda Mensal',
            amountCents: monthlyIncomeCents,
            dateISO: `${getMonthKey(today)}-05`,
            categoryId: 'cat_salary',
            accountId: 'acc_main',
            paymentMethod: 'pix' as const,
            paid: true,
            createdAt: new Date().toISOString(),
          },
        ]
      : [];

  const recurringRules =
    hasInitialAccount && monthlyIncomeCents > 0
      ? [
          {
            id: 'rec_init_salary',
            description: 'Renda Mensal',
            kind: 'income' as const,
            amountCents: monthlyIncomeCents,
            categoryId: 'cat_salary',
            accountId: 'acc_main',
            paymentMethod: 'pix' as const,
            dayOfMonth: 5,
            frequency: 'monthly' as const,
            active: true,
            startDateISO: `${getMonthKey(today)}-01`,
          },
        ]
      : [];

  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    isDemoData: false,
    accounts,
    creditCards: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    transactions,
    recurringRules,
    goals: [],
    debts: [],
    investments: [],
    budgetSettings: {
      needsPct: 50,
      wantsPct: 30,
      savingsPct: 20,
      emergencyMonthsTarget: 6,
    },
    appSettings: {
      userName: userName.trim(),
      theme: 'dark',
      hideValues: false,
      pinHash: null,
      lastSyncedAt: null,
      autoSync: false,
    },
  };
}
