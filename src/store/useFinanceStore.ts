import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  computeInvoiceMonth,
  createInstallmentTransactions,
  materializeRecurringForMonth,
} from '../core/financeEngine';
import { parseVaultJSON } from '../core/importExport';
import { getMonthKey, todayISO, uid } from '../core/money';
import { hashPin, verifyPin } from '../core/pin';
import { createEmptyVault } from '../core/seedData';
import type {
  Account,
  AppSettings,
  BudgetSettings,
  Category,
  CreditCard,
  Debt,
  FinanceVault,
  Goal,
  Investment,
  RecurringRule,
  Transaction,
} from '../core/types';

const STORAGE_KEY = 'nexofin_vault_v2';
const LEGACY_STORAGE_KEY = 'nexofin_vault_v1';

export type SyncStatus =
  | 'idle'
  | 'offline'
  | 'syncing'
  | 'synced'
  | 'error';

export interface SyncState {
  serverOnline: boolean;
  status: SyncStatus;
  lanUrl: string | null;
  message?: string;
}

interface AddTransactionInput {
  kind: Transaction['kind'];
  description: string;
  amountCents: number;
  dateISO: string;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  cardId?: string;
  paymentMethod: Transaction['paymentMethod'];
  paid: boolean;
  installments?: number;
  notes?: string;
}

export type NativePlatform = 'ios' | 'android' | 'web';

interface FinanceContextValue {
  vault: FinanceVault;
  isNativeIos: boolean;
  isNativeApp: boolean;
  nativePlatform: NativePlatform;
  hasPcSync: boolean;
  selectedMonth: string;
  setSelectedMonth: (monthKey: string) => void;
  locked: boolean;
  unlockWithPin: (pin: string) => Promise<boolean>;
  lockNow: () => void;
  syncState: SyncState;
  pushToServer: () => Promise<boolean>;
  pullFromServer: () => Promise<boolean>;
  refreshServerInfo: () => Promise<void>;

  // Transactions & Recurring
  addTransaction: (input: AddTransactionInput) => void;
  updateTransaction: (tx: Transaction) => void;
  deleteTransaction: (id: string, deleteGroup?: boolean) => void;
  toggleTransactionPaid: (id: string) => void;
  importTransactionsBatch: (
    rows: Omit<Transaction, 'id' | 'createdAt'>[],
  ) => number;
  addRecurringRule: (rule: Omit<RecurringRule, 'id'>) => void;
  updateRecurringRule: (rule: RecurringRule) => void;
  deleteRecurringRule: (id: string) => void;
  materializeMonth: (monthKey: string) => number;

  // Accounts & Cards
  addAccount: (acc: Omit<Account, 'id'>) => Account;
  updateAccount: (acc: Account) => void;
  deleteAccount: (id: string) => void;
  addCreditCard: (card: Omit<CreditCard, 'id'>) => void;
  updateCreditCard: (card: CreditCard) => void;
  deleteCreditCard: (id: string) => void;
  payCardInvoice: (
    cardId: string,
    monthKey: string,
    accountId: string,
    dateISO?: string,
  ) => void;

  // Categories
  addCategory: (cat: Omit<Category, 'id'>) => void;
  updateCategory: (cat: Category) => void;
  deleteCategory: (id: string) => void;

  // Goals, Debts, Investments
  addGoal: (goal: Omit<Goal, 'id' | 'contributions'>) => void;
  updateGoal: (goal: Goal) => void;
  deleteGoal: (id: string) => void;
  contributeToGoal: (goalId: string, amountCents: number, note?: string) => void;
  addDebt: (debt: Omit<Debt, 'id' | 'payments'>) => void;
  updateDebt: (debt: Debt) => void;
  deleteDebt: (id: string) => void;
  payDebt: (debtId: string, amountCents: number, note?: string) => void;
  addInvestment: (inv: Omit<Investment, 'id'>) => void;
  updateInvestment: (inv: Investment) => void;
  deleteInvestment: (id: string) => void;

  // Settings & Vault management
  updateBudgetSettings: (next: Partial<BudgetSettings>) => void;
  updateAppSettings: (next: Partial<AppSettings>) => void;
  setPinCode: (pin: string | null) => Promise<void>;
  startFresh: (
    userName: string,
    accountName: string,
    institution: string,
    initialCheckingCents: number,
    monthlyIncomeCents: number,
  ) => void;
  clearAllData: () => void;
  replaceVaultFromJSON: (rawJSON: string) => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadInitialVault(): FinanceVault {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return parseVaultJSON(raw);
    }
  } catch {
    // se corrompido, inicia completamente zerado
  }
  return createEmptyVault();
}

function isLocalPcServerHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^192\.168\./.test(host) ||
    /^10\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const isNativeApp = Capacitor.isNativePlatform();
  const nativePlatform: NativePlatform = isNativeApp
    ? Capacitor.getPlatform() === 'android'
      ? 'android'
      : 'ios'
    : 'web';
  const isNativeIos = nativePlatform === 'ios';
  const hasPcSync = !isNativeApp && isLocalPcServerHost();
  const [vault, setVault] = useState<FinanceVault>(loadInitialVault);
  const [selectedMonth, setSelectedMonthState] = useState<string>(() =>
    getMonthKey(todayISO()),
  );
  const [locked, setLocked] = useState<boolean>(() =>
    Boolean(loadInitialVault().appSettings.pinHash),
  );
  const [syncState, setSyncState] = useState<SyncState>({
    serverOnline: false,
    status: 'idle',
    lanUrl: null,
  });

  // Persiste em localStorage sempre que o cofre muda
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(vault));
    } catch {
      // ignora erro de quota
    }
  }, [vault]);

  // Aplica tema (Dark / Light) no elemento raiz e atualiza theme-color / barras do sistema
  useEffect(() => {
    const theme = vault.appSettings.theme;
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#090B10' : '#F3F5F9');
    }
    if (isNativeApp) {
      SystemBars.setStyle({
        style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
      }).catch(() => {});
    }
  }, [vault.appSettings.theme, isNativeApp]);

  const mutateVault = useCallback(
    (updater: (prev: FinanceVault) => FinanceVault) => {
      setVault((prev) => {
        const next = updater(prev);
        return {
          ...next,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [],
  );

  // Materializa recorrências automaticamente ao trocar para mês atual ou futuro
  const setSelectedMonth = useCallback(
    (monthKey: string) => {
      setSelectedMonthState(monthKey);
      const currentMonth = getMonthKey(todayISO());
      if (monthKey >= currentMonth) {
        setVault((prev) => {
          const generated = materializeRecurringForMonth(prev, monthKey);
          if (generated.length === 0) return prev;
          return {
            ...prev,
            updatedAt: new Date().toISOString(),
            transactions: [...prev.transactions, ...generated],
          };
        });
      }
    },
    [],
  );

  const refreshServerInfo = useCallback(async () => {
    try {
      const res = await fetch('/api/network-info', { cache: 'no-store' });
      if (!res.ok) throw new Error('offline');
      const data = (await res.json()) as { lanUrl?: string };
      setSyncState((prev) => ({
        ...prev,
        serverOnline: true,
        lanUrl: data.lanUrl || window.location.origin,
      }));
    } catch {
      setSyncState((prev) => ({
        ...prev,
        serverOnline: false,
        status: prev.status === 'syncing' ? 'offline' : prev.status,
      }));
    }
  }, []);

  const pushToServer = useCallback(async (): Promise<boolean> => {
    setSyncState((prev) => ({ ...prev, status: 'syncing' }));
    try {
      const payload = {
        ...vault,
        appSettings: {
          ...vault.appSettings,
          lastSyncedAt: new Date().toISOString(),
        },
      };
      const res = await fetch('/api/vault', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setVault(payload);
      setSyncState((prev) => ({
        ...prev,
        serverOnline: true,
        status: 'synced',
        message: 'Backup sincronizado com o PC',
      }));
      return true;
    } catch {
      setSyncState((prev) => ({
        ...prev,
        serverOnline: false,
        status: 'offline',
        message: 'Servidor local do PC offline (dados salvos no celular)',
      }));
      return false;
    }
  }, [vault]);

  const pullFromServer = useCallback(async (): Promise<boolean> => {
    setSyncState((prev) => ({ ...prev, status: 'syncing' }));
    try {
      const res = await fetch('/api/vault', { cache: 'no-store' });
      if (res.status === 404 || res.status === 204) {
        setSyncState((prev) => ({
          ...prev,
          serverOnline: true,
          status: 'idle',
          message: 'Nenhum cofre salvo no PC ainda — use Enviar para o PC.',
        }));
        return false;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = await res.text();
      const imported = parseVaultJSON(raw);
      setVault({
        ...imported,
        appSettings: {
          ...imported.appSettings,
          lastSyncedAt: new Date().toISOString(),
        },
      });
      setSyncState((prev) => ({
        ...prev,
        serverOnline: true,
        status: 'synced',
        message: 'Dados restaurados do PC com sucesso',
      }));
      return true;
    } catch {
      setSyncState((prev) => ({
        ...prev,
        status: 'error',
        message: 'Não foi possível conectar ao servidor do PC.',
      }));
      return false;
    }
  }, []);

  // Verifica disponibilidade do servidor local apenas quando acessado via PC/LAN
  useEffect(() => {
    if (!hasPcSync) return;
    refreshServerInfo();
  }, [hasPcSync, refreshServerInfo]);

  // Auto-sync silencioso (debounced) quando autoSync estiver ativo e o servidor estiver disponível
  useEffect(() => {
    if (!hasPcSync || !vault.appSettings.autoSync || !syncState.serverOnline) return;
    const timer = window.setTimeout(() => {
      fetch('/api/vault', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vault),
      })
        .then((res) => {
          if (res.ok) {
            setSyncState((prev) => ({
              ...prev,
              serverOnline: true,
              status: 'synced',
            }));
          }
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [vault, syncState.serverOnline]);

  const unlockWithPin = useCallback(
    async (pin: string) => {
      if (!vault.appSettings.pinHash) {
        setLocked(false);
        return true;
      }
      const ok = await verifyPin(pin, vault.appSettings.pinHash);
      if (ok) setLocked(false);
      return ok;
    },
    [vault.appSettings.pinHash],
  );

  const lockNow = useCallback(() => {
    if (vault.appSettings.pinHash) setLocked(true);
  }, [vault.appSettings.pinHash]);

  const addTransaction = useCallback(
    (input: AddTransactionInput) => {
      mutateVault((prev) => {
        const card = input.cardId
          ? prev.creditCards.find((c) => c.id === input.cardId)
          : undefined;
        const base: Omit<Transaction, 'id'> = {
          kind: input.kind,
          description: input.description.trim() || 'Lançamento',
          amountCents: Math.max(1, Math.round(input.amountCents)),
          dateISO: input.dateISO,
          categoryId: input.categoryId,
          accountId: input.accountId,
          toAccountId: input.toAccountId,
          cardId: input.paymentMethod === 'credit' ? input.cardId : undefined,
          invoiceMonth:
            input.paymentMethod === 'credit' && card
              ? computeInvoiceMonth(input.dateISO, card.closingDay)
              : undefined,
          paymentMethod: input.paymentMethod,
          paid: input.paid,
          notes: input.notes,
          createdAt: new Date().toISOString(),
        };
        const txs = createInstallmentTransactions(
          base,
          input.installments || 1,
          card,
        );
        return {
          ...prev,
          transactions: [...prev.transactions, ...txs],
        };
      });
    },
    [mutateVault],
  );

  const updateTransaction = useCallback(
    (tx: Transaction) => {
      mutateVault((prev) => ({
        ...prev,
        transactions: prev.transactions.map((item) =>
          item.id === tx.id ? tx : item,
        ),
      }));
    },
    [mutateVault],
  );

  const deleteTransaction = useCallback(
    (id: string, deleteGroup = false) => {
      mutateVault((prev) => {
        const target = prev.transactions.find((t) => t.id === id);
        if (!target) return prev;
        if (deleteGroup && target.installmentGroupId) {
          return {
            ...prev,
            transactions: prev.transactions.filter(
              (t) => t.installmentGroupId !== target.installmentGroupId,
            ),
          };
        }
        return {
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
        };
      });
    },
    [mutateVault],
  );

  const toggleTransactionPaid = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === id ? { ...t, paid: !t.paid } : t,
        ),
      }));
    },
    [mutateVault],
  );

  const importTransactionsBatch = useCallback(
    (rows: Omit<Transaction, 'id' | 'createdAt'>[]): number => {
      if (rows.length === 0) return 0;
      const now = new Date().toISOString();
      const created: Transaction[] = rows.map((r) => ({
        ...r,
        id: uid('tx'),
        createdAt: now,
      }));
      mutateVault((prev) => ({
        ...prev,
        transactions: [...prev.transactions, ...created],
      }));
      return created.length;
    },
    [mutateVault],
  );

  const addRecurringRule = useCallback(
    (rule: Omit<RecurringRule, 'id'>) => {
      const id = uid('rec');
      mutateVault((prev) => {
        const next: FinanceVault = {
          ...prev,
          recurringRules: [...prev.recurringRules, { ...rule, id }],
        };
        const generated = materializeRecurringForMonth(next, selectedMonth);
        return {
          ...next,
          transactions: [...next.transactions, ...generated],
        };
      });
    },
    [mutateVault, selectedMonth],
  );

  const updateRecurringRule = useCallback(
    (rule: RecurringRule) => {
      mutateVault((prev) => ({
        ...prev,
        recurringRules: prev.recurringRules.map((r) =>
          r.id === rule.id ? rule : r,
        ),
      }));
    },
    [mutateVault],
  );

  const deleteRecurringRule = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        recurringRules: prev.recurringRules.filter((r) => r.id !== id),
      }));
    },
    [mutateVault],
  );

  const materializeMonth = useCallback(
    (monthKey: string): number => {
      let count = 0;
      mutateVault((prev) => {
        const generated = materializeRecurringForMonth(prev, monthKey);
        count = generated.length;
        if (count === 0) return prev;
        return {
          ...prev,
          transactions: [...prev.transactions, ...generated],
        };
      });
      return count;
    },
    [mutateVault],
  );

  const addAccount = useCallback(
    (acc: Omit<Account, 'id'>): Account => {
      const created: Account = { ...acc, id: uid('acc') };
      mutateVault((prev) => ({
        ...prev,
        accounts: [...prev.accounts, created],
      }));
      return created;
    },
    [mutateVault],
  );

  const updateAccount = useCallback(
    (acc: Account) => {
      mutateVault((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === acc.id ? acc : a)),
      }));
    },
    [mutateVault],
  );

  const deleteAccount = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
      }));
    },
    [mutateVault],
  );

  const addCreditCard = useCallback(
    (card: Omit<CreditCard, 'id'>) => {
      mutateVault((prev) => ({
        ...prev,
        creditCards: [...prev.creditCards, { ...card, id: uid('card') }],
      }));
    },
    [mutateVault],
  );

  const updateCreditCard = useCallback(
    (card: CreditCard) => {
      mutateVault((prev) => ({
        ...prev,
        creditCards: prev.creditCards.map((c) => (c.id === card.id ? card : c)),
      }));
    },
    [mutateVault],
  );

  const deleteCreditCard = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        creditCards: prev.creditCards.filter((c) => c.id !== id),
      }));
    },
    [mutateVault],
  );

  const payCardInvoice = useCallback(
    (cardId: string, monthKey: string, accountId: string, dateISO?: string) => {
      mutateVault((prev) => {
        const card = prev.creditCards.find((c) => c.id === cardId);
        if (!card) return prev;
        const unpaidItems = prev.transactions.filter(
          (tx) =>
            tx.kind === 'expense' &&
            tx.paymentMethod === 'credit' &&
            tx.cardId === cardId &&
            (tx.invoiceMonth || getMonthKey(tx.dateISO)) === monthKey &&
            !tx.paid,
        );
        const unpaidTotal = unpaidItems.reduce((s, t) => s + t.amountCents, 0);
        if (unpaidTotal <= 0) return prev;

        const unpaidIds = new Set(unpaidItems.map((i) => i.id));
        const updatedTxs = prev.transactions.map((t) =>
          unpaidIds.has(t.id) ? { ...t, paid: true } : t,
        );

        const settlementTx: Transaction = {
          id: uid('tx'),
          kind: 'expense',
          description: `Pagamento Fatura ${card.name} (${monthKey})`,
          amountCents: unpaidTotal,
          dateISO: dateISO || todayISO(),
          categoryId: 'cat_bills',
          accountId,
          paymentMethod: 'pix',
          paid: true,
          tags: ['invoice_payment'],
          createdAt: new Date().toISOString(),
        };

        return {
          ...prev,
          transactions: [...updatedTxs, settlementTx],
        };
      });
    },
    [mutateVault],
  );

  const addCategory = useCallback(
    (cat: Omit<Category, 'id'>) => {
      mutateVault((prev) => ({
        ...prev,
        categories: [...prev.categories, { ...cat, id: uid('cat') }],
      }));
    },
    [mutateVault],
  );

  const updateCategory = useCallback(
    (cat: Category) => {
      mutateVault((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === cat.id ? cat : c)),
      }));
    },
    [mutateVault],
  );

  const deleteCategory = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      }));
    },
    [mutateVault],
  );

  const addGoal = useCallback(
    (goal: Omit<Goal, 'id' | 'contributions'>) => {
      mutateVault((prev) => ({
        ...prev,
        goals: [
          ...prev.goals,
          { ...goal, id: uid('goal'), contributions: [] },
        ],
      }));
    },
    [mutateVault],
  );

  const updateGoal = useCallback(
    (goal: Goal) => {
      mutateVault((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === goal.id ? goal : g)),
      }));
    },
    [mutateVault],
  );

  const deleteGoal = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
    },
    [mutateVault],
  );

  const contributeToGoal = useCallback(
    (goalId: string, amountCents: number, note?: string) => {
      if (amountCents <= 0) return;
      mutateVault((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                currentCents: g.currentCents + amountCents,
                contributions: [
                  {
                    id: uid('gc'),
                    dateISO: todayISO(),
                    amountCents,
                    note,
                  },
                  ...g.contributions,
                ],
              }
            : g,
        ),
      }));
    },
    [mutateVault],
  );

  const addDebt = useCallback(
    (debt: Omit<Debt, 'id' | 'payments'>) => {
      mutateVault((prev) => ({
        ...prev,
        debts: [...prev.debts, { ...debt, id: uid('debt'), payments: [] }],
      }));
    },
    [mutateVault],
  );

  const updateDebt = useCallback(
    (debt: Debt) => {
      mutateVault((prev) => ({
        ...prev,
        debts: prev.debts.map((d) => (d.id === debt.id ? debt : d)),
      }));
    },
    [mutateVault],
  );

  const deleteDebt = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        debts: prev.debts.filter((d) => d.id !== id),
      }));
    },
    [mutateVault],
  );

  const payDebt = useCallback(
    (debtId: string, amountCents: number, note?: string) => {
      if (amountCents <= 0) return;
      mutateVault((prev) => ({
        ...prev,
        debts: prev.debts.map((d) =>
          d.id === debtId
            ? {
                ...d,
                currentCents: Math.max(0, d.currentCents - amountCents),
                payments: [
                  {
                    id: uid('dp'),
                    dateISO: todayISO(),
                    amountCents,
                    note,
                  },
                  ...d.payments,
                ],
              }
            : d,
        ),
      }));
    },
    [mutateVault],
  );

  const addInvestment = useCallback(
    (inv: Omit<Investment, 'id'>) => {
      mutateVault((prev) => ({
        ...prev,
        investments: [...prev.investments, { ...inv, id: uid('inv') }],
      }));
    },
    [mutateVault],
  );

  const updateInvestment = useCallback(
    (inv: Investment) => {
      mutateVault((prev) => ({
        ...prev,
        investments: prev.investments.map((i) => (i.id === inv.id ? inv : i)),
      }));
    },
    [mutateVault],
  );

  const deleteInvestment = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        investments: prev.investments.filter((i) => i.id !== id),
      }));
    },
    [mutateVault],
  );

  const updateBudgetSettings = useCallback(
    (next: Partial<BudgetSettings>) => {
      mutateVault((prev) => ({
        ...prev,
        budgetSettings: { ...prev.budgetSettings, ...next },
      }));
    },
    [mutateVault],
  );

  const updateAppSettings = useCallback(
    (next: Partial<AppSettings>) => {
      mutateVault((prev) => ({
        ...prev,
        appSettings: { ...prev.appSettings, ...next },
      }));
    },
    [mutateVault],
  );

  const setPinCode = useCallback(
    async (pin: string | null) => {
      const hashed = pin ? await hashPin(pin) : null;
      mutateVault((prev) => ({
        ...prev,
        appSettings: { ...prev.appSettings, pinHash: hashed },
      }));
      if (!hashed) setLocked(false);
    },
    [mutateVault],
  );

  const startFresh = useCallback(
    (
      userName: string,
      accountName: string,
      institution: string,
      initialCheckingCents: number,
      monthlyIncomeCents: number,
    ) => {
      const fresh = createEmptyVault(
        userName,
        accountName,
        institution,
        initialCheckingCents,
        monthlyIncomeCents,
      );
      setVault((prev) => ({
        ...fresh,
        appSettings: {
          ...fresh.appSettings,
          theme: prev.appSettings.theme,
          pinHash: prev.appSettings.pinHash,
        },
      }));
    },
    [],
  );

  const clearAllData = useCallback(() => {
    setVault((prev) => {
      const clean = createEmptyVault(prev.appSettings.userName);
      return {
        ...clean,
        appSettings: {
          ...clean.appSettings,
          theme: prev.appSettings.theme,
          pinHash: prev.appSettings.pinHash,
        },
      };
    });
  }, []);

  const replaceVaultFromJSON = useCallback((rawJSON: string) => {
    const parsed = parseVaultJSON(rawJSON);
    setVault({
      ...parsed,
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const value = useMemo<FinanceContextValue>(
    () => ({
      vault,
      isNativeIos,
      isNativeApp,
      nativePlatform,
      hasPcSync,
      selectedMonth,
      setSelectedMonth,
      locked,
      unlockWithPin,
      lockNow,
      syncState,
      pushToServer,
      pullFromServer,
      refreshServerInfo,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      toggleTransactionPaid,
      importTransactionsBatch,
      addRecurringRule,
      updateRecurringRule,
      deleteRecurringRule,
      materializeMonth,
      addAccount,
      updateAccount,
      deleteAccount,
      addCreditCard,
      updateCreditCard,
      deleteCreditCard,
      payCardInvoice,
      addCategory,
      updateCategory,
      deleteCategory,
      addGoal,
      updateGoal,
      deleteGoal,
      contributeToGoal,
      addDebt,
      updateDebt,
      deleteDebt,
      payDebt,
      addInvestment,
      updateInvestment,
      deleteInvestment,
      updateBudgetSettings,
      updateAppSettings,
      setPinCode,
      startFresh,
      clearAllData,
      replaceVaultFromJSON,
    }),
    [
      vault,
      isNativeIos,
      isNativeApp,
      nativePlatform,
      hasPcSync,
      selectedMonth,
      setSelectedMonth,
      locked,
      unlockWithPin,
      lockNow,
      syncState,
      pushToServer,
      pullFromServer,
      refreshServerInfo,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      toggleTransactionPaid,
      importTransactionsBatch,
      addRecurringRule,
      updateRecurringRule,
      deleteRecurringRule,
      materializeMonth,
      addAccount,
      updateAccount,
      deleteAccount,
      addCreditCard,
      updateCreditCard,
      deleteCreditCard,
      payCardInvoice,
      addCategory,
      updateCategory,
      deleteCategory,
      addGoal,
      updateGoal,
      deleteGoal,
      contributeToGoal,
      addDebt,
      updateDebt,
      deleteDebt,
      payDebt,
      addInvestment,
      updateInvestment,
      deleteInvestment,
      updateBudgetSettings,
      updateAppSettings,
      setPinCode,
      startFresh,
      clearAllData,
      replaceVaultFromJSON,
    ],
  );

  return React.createElement(FinanceContext.Provider, { value }, children);
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance precisa ser usado dentro de FinanceProvider');
  }
  return ctx;
}
