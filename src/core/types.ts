export type AccountType =
  | 'checking'
  | 'savings'
  | 'cash'
  | 'wallet'
  | 'investment'
  | 'meal_voucher';

export type CardBrand = 'visa' | 'mastercard' | 'elo' | 'amex' | 'other';

export type PaymentMethod =
  | 'pix'
  | 'debit'
  | 'credit'
  | 'cash'
  | 'boleto'
  | 'transfer';

export type TransactionKind = 'income' | 'expense' | 'transfer';

export type BudgetBucket = 'needs' | 'wants' | 'savings';

export type RecurringFrequency = 'monthly' | 'weekly' | 'yearly';

export type InvestmentCategory =
  | 'tesouro'
  | 'cdb'
  | 'lci_lca'
  | 'fii'
  | 'stock'
  | 'etf'
  | 'crypto'
  | 'fund';

export interface Account {
  id: string;
  name: string;
  institution: string;
  type: AccountType;
  initialBalanceCents: number;
  color: string;
  archived?: boolean;
}

export interface CreditCard {
  id: string;
  name: string;
  brand: CardBrand;
  last4: string;
  limitCents: number;
  closingDay: number; // 1..28
  dueDay: number; // 1..28
  color: string;
  gradientTo?: string;
  defaultAccountId?: string;
}

export interface Category {
  id: string;
  name: string;
  kind: 'income' | 'expense';
  icon: string;
  color: string;
  bucket: BudgetBucket;
  monthlyBudgetCents: number;
}

export interface Transaction {
  id: string;
  kind: TransactionKind;
  description: string;
  amountCents: number; // always positive integer cents
  dateISO: string; // YYYY-MM-DD
  categoryId: string;
  accountId: string; // source account for expense/transfer, destination for income
  toAccountId?: string; // destination account for transfer
  cardId?: string; // if paymentMethod === 'credit'
  invoiceMonth?: string; // YYYY-MM for credit card billing cycle
  paymentMethod: PaymentMethod;
  paid: boolean;
  installmentIndex?: number; // 1..N
  installmentTotal?: number; // N
  installmentGroupId?: string;
  recurringId?: string;
  recurringMonthKey?: string;
  notes?: string;
  tags?: string[];
  createdAt: string;
}

export interface RecurringRule {
  id: string;
  description: string;
  kind: 'income' | 'expense';
  amountCents: number;
  categoryId: string;
  accountId: string;
  cardId?: string;
  paymentMethod: PaymentMethod;
  dayOfMonth: number; // 1..28
  frequency: RecurringFrequency;
  active: boolean;
  startDateISO: string;
  endDateISO?: string;
}

export interface GoalContribution {
  id: string;
  dateISO: string;
  amountCents: number;
  note?: string;
}

export interface Goal {
  id: string;
  name: string;
  icon: string;
  color: string;
  targetCents: number;
  currentCents: number;
  deadlineISO?: string;
  isEmergencyFund?: boolean;
  monthlyAutoCents?: number;
  contributions: GoalContribution[];
}

export interface DebtPayment {
  id: string;
  dateISO: string;
  amountCents: number;
  note?: string;
}

export interface Debt {
  id: string;
  name: string;
  creditor: string;
  originalCents: number;
  currentCents: number;
  monthlyInterestPct: number; // e.g., 8.5 for 8.5% a.m.
  minimumPaymentCents: number;
  dueDay: number;
  category?: string;
  payments: DebtPayment[];
}

export interface Investment {
  id: string;
  name: string;
  ticker?: string;
  category: InvestmentCategory;
  institution: string;
  investedCents: number;
  currentCents: number;
  annualYieldPct: number;
  liquidity: 'daily' | 'maturity';
  notes?: string;
}

export interface BudgetSettings {
  needsPct: number; // default 50
  wantsPct: number; // default 30
  savingsPct: number; // default 20
  emergencyMonthsTarget: number; // default 6
}

export interface AppSettings {
  userName: string;
  theme: 'dark' | 'light';
  hideValues: boolean;
  pinHash: string | null;
  lastSyncedAt: string | null;
  autoSync: boolean;
}

export interface FinanceVault {
  schemaVersion: 1;
  updatedAt: string;
  isDemoData: boolean;
  accounts: Account[];
  creditCards: CreditCard[];
  categories: Category[];
  transactions: Transaction[];
  recurringRules: RecurringRule[];
  goals: Goal[];
  debts: Debt[];
  investments: Investment[];
  budgetSettings: BudgetSettings;
  appSettings: AppSettings;
}
