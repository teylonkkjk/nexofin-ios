import {
  clampDayToMonth,
  daysInMonth,
  daysRemainingInMonth,
  getMonthKey,
  getMonthLabelBR,
  shiftMonth,
  todayISO,
  uid,
} from './money';
import type {
  BudgetBucket,
  Category,
  CreditCard,
  Debt,
  FinanceVault,
  Transaction,
} from './types';

export interface CardInvoiceSummary {
  card: CreditCard;
  monthKey: string;
  invoiceTotalCents: number;
  paidCents: number;
  unpaidCents: number;
  committedLimitCents: number;
  availableLimitCents: number;
  utilizationPct: number;
  closingDateISO: string;
  dueDateISO: string;
  status: 'empty' | 'open' | 'closed' | 'paid' | 'overdue';
  items: Transaction[];
}

export interface CategoryBreakdownItem {
  category: Category;
  spentCents: number;
  budgetCents: number;
  pctOfTotal: number;
  budgetUsedPct: number;
  overBudget: boolean;
}

export interface MonthSummary {
  monthKey: string;
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
  savingsRatePct: number;
  pendingExpensesCents: number;
  pendingIncomeCents: number;
  overdueCount: number;
  byCategory: CategoryBreakdownItem[];
  dailySpendSeries: { day: number; amountCents: number }[];
}

export interface BudgetBucketStatus {
  bucket: BudgetBucket;
  label: string;
  targetPct: number;
  targetCents: number;
  actualCents: number;
  actualPct: number;
  diffCents: number;
  status: 'ok' | 'warning' | 'over';
}

export interface Budget503020Analysis {
  incomeCents: number;
  buckets: Record<BudgetBucket, BudgetBucketStatus>;
  totalSpentCents: number;
  remainingSpendBudgetCents: number;
  daysLeftInMonth: number;
  safeDailySpendCents: number;
}

export interface NetWorthSummary {
  liquidCents: number;
  investmentsCents: number;
  cardDebtCents: number;
  loansDebtCents: number;
  totalAssetsCents: number;
  totalLiabilitiesCents: number;
  netWorthCents: number;
  accountBalances: Record<string, number>;
}

export interface HealthPillar {
  id: string;
  name: string;
  score: number; // 0..20
  maxScore: number;
  summary: string;
}

export interface FinancialHealthReport {
  totalScore: number; // 0..100
  label: 'Sem dados' | 'Crítica' | 'Em Ajuste' | 'Estável' | 'Saudável' | 'Excelente';
  color: string;
  pillars: HealthPillar[];
  recommendations: {
    priority: 'high' | 'medium' | 'low';
    title: string;
    detail: string;
  }[];
}

export interface DebtSimulationResult {
  strategy: 'avalanche' | 'snowball';
  monthsToDebtFree: number;
  totalInterestCents: number;
  totalPaidCents: number;
  payoffOrder: { debtId: string; name: string; payoffMonth: number }[];
  timeline: { month: number; totalBalanceCents: number }[];
  unpayable: boolean;
}

export interface DebtComparison {
  avalanche: DebtSimulationResult;
  snowball: DebtSimulationResult;
  interestSavedWithAvalancheCents: number;
  monthsSavedWithAvalanche: number;
}

export interface CashflowProjectionMonth {
  monthKey: string;
  label: string;
  openingBalanceCents: number;
  projectedIncomeCents: number;
  projectedExpenseCents: number;
  closingBalanceCents: number;
  deficitRisk: boolean;
}

export interface CompoundInterestPoint {
  year: number;
  investedCents: number;
  interestCents: number;
  totalCents: number;
}

export interface CompoundInterestResult {
  points: CompoundInterestPoint[];
  finalTotalCents: number;
  totalInvestedCents: number;
  totalInterestCents: number;
  estimatedMonthlyPassiveIncomeCents: number;
}

export function getTransactionCompetenceMonth(tx: Transaction): string {
  if (tx.paymentMethod === 'credit' && tx.invoiceMonth) {
    return tx.invoiceMonth;
  }
  return getMonthKey(tx.dateISO);
}

export function computeInvoiceMonth(
  purchaseDateISO: string,
  closingDay: number,
): string {
  const ym = getMonthKey(purchaseDateISO);
  const day = Number.parseInt(purchaseDateISO.slice(8, 10), 10) || 1;
  return day >= closingDay ? shiftMonth(ym, 1) : ym;
}

/**
 * Gera lançamentos parcelados dividindo os centavos exatamente, colocando o resto na 1ª parcela
 * para que a soma das parcelas seja idêntica ao valor original.
 */
export function createInstallmentTransactions(
  base: Omit<Transaction, 'id'>,
  totalInstallments: number,
  card?: CreditCard,
): Transaction[] {
  const count = Math.max(1, Math.min(48, Math.round(totalInstallments)));
  if (count === 1) {
    const invoiceMonth =
      base.paymentMethod === 'credit' && card
        ? base.invoiceMonth || computeInvoiceMonth(base.dateISO, card.closingDay)
        : base.invoiceMonth;
    return [
      {
        ...base,
        id: uid('tx'),
        invoiceMonth,
      },
    ];
  }

  const baseParcel = Math.floor(base.amountCents / count);
  const remainder = base.amountCents - baseParcel * count;
  const groupId = base.installmentGroupId || uid('grp');
  const startMonth = getMonthKey(base.dateISO);
  const startDay = Number.parseInt(base.dateISO.slice(8, 10), 10) || 1;
  const firstInvoiceMonth =
    base.paymentMethod === 'credit' && card
      ? base.invoiceMonth || computeInvoiceMonth(base.dateISO, card.closingDay)
      : undefined;

  const cleanDesc = base.description.replace(/\s*\(\d+\/\d+\)\s*$/, '').trim();
  const result: Transaction[] = [];

  for (let i = 0; i < count; i++) {
    const targetMonth = shiftMonth(startMonth, i);
    const dateISO = clampDayToMonth(targetMonth, startDay);
    const invoiceMonth = firstInvoiceMonth
      ? shiftMonth(firstInvoiceMonth, i)
      : undefined;

    result.push({
      ...base,
      id: uid('tx'),
      description: `${cleanDesc} (${i + 1}/${count})`,
      amountCents: i === 0 ? baseParcel + remainder : baseParcel,
      dateISO,
      invoiceMonth,
      installmentIndex: i + 1,
      installmentTotal: count,
      installmentGroupId: groupId,
      // Parcelas futuras nascem pendentes; a 1ª respeita o status escolhido
      paid: i === 0 ? base.paid : false,
    });
  }

  return result;
}

/**
 * Retorna apenas os novos lançamentos que ainda não existem para o `monthKey` alvo (idempotente).
 */
export function materializeRecurringForMonth(
  vault: FinanceVault,
  monthKey: string,
  nowISO: string = new Date().toISOString(),
): Transaction[] {
  const newItems: Transaction[] = [];
  const cardMap = new Map(vault.creditCards.map((c) => [c.id, c]));

  for (const rule of vault.recurringRules) {
    if (!rule.active) continue;
    const startMonth = getMonthKey(rule.startDateISO);
    if (monthKey < startMonth) continue;
    if (rule.endDateISO && monthKey > getMonthKey(rule.endDateISO)) continue;

    if (rule.frequency === 'yearly') {
      const startM = Number.parseInt(startMonth.slice(5, 7), 10);
      const targetM = Number.parseInt(monthKey.slice(5, 7), 10);
      if (startM !== targetM) continue;
    }

    const alreadyExists = vault.transactions.some(
      (tx) =>
        tx.recurringId === rule.id &&
        (tx.recurringMonthKey === monthKey ||
          getMonthKey(tx.dateISO) === monthKey),
    );
    if (alreadyExists) continue;

    const dateISO = clampDayToMonth(monthKey, rule.dayOfMonth);
    const card = rule.cardId ? cardMap.get(rule.cardId) : undefined;
    const invoiceMonth =
      rule.paymentMethod === 'credit' && card
        ? computeInvoiceMonth(dateISO, card.closingDay)
        : undefined;

    if (rule.frequency === 'weekly') {
      // Gera 4 ocorrências semanais no mês se não existir nenhuma
      for (let w = 0; w < 4; w++) {
        const day = Math.min(daysInMonth(monthKey), Math.max(1, rule.dayOfMonth) + w * 7);
        const wDate = clampDayToMonth(monthKey, day);
        newItems.push({
          id: uid('tx'),
          kind: rule.kind,
          description: `${rule.description} (Sem. ${w + 1})`,
          amountCents: rule.amountCents,
          dateISO: wDate,
          categoryId: rule.categoryId,
          accountId: rule.accountId,
          cardId: rule.cardId,
          invoiceMonth,
          paymentMethod: rule.paymentMethod,
          paid: false,
          recurringId: rule.id,
          recurringMonthKey: monthKey,
          createdAt: nowISO,
        });
      }
      continue;
    }

    newItems.push({
      id: uid('tx'),
      kind: rule.kind,
      description: rule.description,
      amountCents: rule.amountCents,
      dateISO,
      categoryId: rule.categoryId,
      accountId: rule.accountId,
      cardId: rule.cardId,
      invoiceMonth,
      paymentMethod: rule.paymentMethod,
      paid: false,
      recurringId: rule.id,
      recurringMonthKey: monthKey,
      createdAt: nowISO,
    });
  }

  return newItems;
}

export function computeAccountBalances(
  vault: FinanceVault,
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const acc of vault.accounts) {
    balances[acc.id] = acc.initialBalanceCents;
  }

  for (const tx of vault.transactions) {
    if (!tx.paid) continue;
    // Compras individuais no cartão afetam o saldo da conta apenas quando a fatura é paga
    // (ou via lançamento de pagamento de fatura/itens marcados como pagos se quiser, mas evitamos dupla contagem):
    // Aqui convencionamos: ao pagar uma fatura, marcamos os itens como `paid: true` E debitamos a conta
    // por um lançamento técnico `Fatura Cartão` OU debitamos os próprios itens se não houver pagamento agrupado.
    // Para consistência total e zero dupla contagem: itens com `paymentMethod === 'credit'` NÃO debitam conta
    // diretamente; o botão "Pagar Fatura" cria uma despesa/transferência de quitação na conta escolhida OU
    // se marcado pago manualmente sem cartão, não afeta. Isso garante precisão absoluta!
    if (tx.paymentMethod === 'credit') continue;

    if (tx.kind === 'income') {
      balances[tx.accountId] = (balances[tx.accountId] ?? 0) + tx.amountCents;
    } else if (tx.kind === 'expense') {
      balances[tx.accountId] = (balances[tx.accountId] ?? 0) - tx.amountCents;
    } else if (tx.kind === 'transfer') {
      balances[tx.accountId] = (balances[tx.accountId] ?? 0) - tx.amountCents;
      if (tx.toAccountId) {
        balances[tx.toAccountId] =
          (balances[tx.toAccountId] ?? 0) + tx.amountCents;
      }
    }
  }

  return balances;
}

export function getCardInvoiceSummary(
  card: CreditCard,
  transactions: Transaction[],
  monthKey: string,
  refDate: Date = new Date(),
): CardInvoiceSummary {
  const cardTxs = transactions.filter(
    (tx) =>
      tx.kind === 'expense' &&
      tx.paymentMethod === 'credit' &&
      tx.cardId === card.id,
  );

  const items = cardTxs
    .filter((tx) => getTransactionCompetenceMonth(tx) === monthKey)
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO));

  const invoiceTotalCents = items.reduce((s, t) => s + t.amountCents, 0);
  const paidCents = items
    .filter((t) => t.paid)
    .reduce((s, t) => s + t.amountCents, 0);
  const unpaidCents = Math.max(0, invoiceTotalCents - paidCents);

  // Limite comprometido = todas as compras/parcelas no crédito ainda não pagas
  const committedLimitCents = cardTxs
    .filter((t) => !t.paid)
    .reduce((s, t) => s + t.amountCents, 0);

  const availableLimitCents = Math.max(0, card.limitCents - committedLimitCents);
  const utilizationPct =
    card.limitCents > 0
      ? Math.min(100, Math.round((committedLimitCents / card.limitCents) * 100))
      : 0;

  const closingDateISO = clampDayToMonth(monthKey, card.closingDay);
  const dueMonth =
    card.dueDay <= card.closingDay ? shiftMonth(monthKey, 1) : monthKey;
  const dueDateISO = clampDayToMonth(dueMonth, card.dueDay);
  const today = todayISO(refDate);

  let status: CardInvoiceSummary['status'] = 'open';
  if (items.length === 0) {
    status = 'empty';
  } else if (unpaidCents === 0) {
    status = 'paid';
  } else if (today > dueDateISO) {
    status = 'overdue';
  } else if (today >= closingDateISO) {
    status = 'closed';
  }

  return {
    card,
    monthKey,
    invoiceTotalCents,
    paidCents,
    unpaidCents,
    committedLimitCents,
    availableLimitCents,
    utilizationPct,
    closingDateISO,
    dueDateISO,
    status,
    items,
  };
}

export function getMonthSummary(
  vault: FinanceVault,
  monthKey: string,
  refDate: Date = new Date(),
): MonthSummary {
  const monthTxs = vault.transactions.filter(
    (tx) => getTransactionCompetenceMonth(tx) === monthKey,
  );
  const today = todayISO(refDate);

  let incomeCents = 0;
  let expenseCents = 0;
  let pendingIncomeCents = 0;
  let pendingExpensesCents = 0;
  let overdueCount = 0;

  const spentByCat: Record<string, number> = {};
  const dailyMap: Record<number, number> = {};

  for (const tx of monthTxs) {
    // Evita contar duas vezes pagamento técnico de fatura no resumo por categoria/despesa do mês
    const isInvoiceSettlement = tx.tags?.includes('invoice_payment');

    if (tx.kind === 'income') {
      incomeCents += tx.amountCents;
      if (!tx.paid) pendingIncomeCents += tx.amountCents;
    } else if (tx.kind === 'expense' && !isInvoiceSettlement) {
      expenseCents += tx.amountCents;
      if (!tx.paid) {
        pendingExpensesCents += tx.amountCents;
        if (tx.dateISO < today) overdueCount++;
      }
      spentByCat[tx.categoryId] =
        (spentByCat[tx.categoryId] ?? 0) + tx.amountCents;

      const day = Number.parseInt(tx.dateISO.slice(8, 10), 10) || 1;
      dailyMap[day] = (dailyMap[day] ?? 0) + tx.amountCents;
    }
  }

  const balanceCents = incomeCents - expenseCents;
  const savingsRatePct =
    incomeCents > 0
      ? Math.round(((incomeCents - expenseCents) / incomeCents) * 100)
      : 0;

  const byCategory: CategoryBreakdownItem[] = vault.categories
    .filter((c) => c.kind === 'expense')
    .map((category) => {
      const spentCents = spentByCat[category.id] ?? 0;
      const budgetCents = category.monthlyBudgetCents;
      const pctOfTotal =
        expenseCents > 0 ? Math.round((spentCents / expenseCents) * 100) : 0;
      const budgetUsedPct =
        budgetCents > 0 ? Math.round((spentCents / budgetCents) * 100) : 0;
      return {
        category,
        spentCents,
        budgetCents,
        pctOfTotal,
        budgetUsedPct,
        overBudget: budgetCents > 0 && spentCents > budgetCents,
      };
    })
    .filter((item) => item.spentCents > 0 || item.budgetCents > 0)
    .sort((a, b) => b.spentCents - a.spentCents);

  const totalDays = daysInMonth(monthKey);
  const dailySpendSeries = Array.from({ length: totalDays }, (_, idx) => ({
    day: idx + 1,
    amountCents: dailyMap[idx + 1] ?? 0,
  }));

  return {
    monthKey,
    incomeCents,
    expenseCents,
    balanceCents,
    savingsRatePct,
    pendingExpensesCents,
    pendingIncomeCents,
    overdueCount,
    byCategory,
    dailySpendSeries,
  };
}

export function analyzeBudget503020(
  vault: FinanceVault,
  monthKey: string,
  refDate: Date = new Date(),
): Budget503020Analysis {
  const summary = getMonthSummary(vault, monthKey, refDate);
  const catMap = new Map(vault.categories.map((c) => [c.id, c]));
  const monthTxs = vault.transactions.filter(
    (tx) =>
      getTransactionCompetenceMonth(tx) === monthKey &&
      tx.kind === 'expense' &&
      !tx.tags?.includes('invoice_payment'),
  );

  const actual: Record<BudgetBucket, number> = {
    needs: 0,
    wants: 0,
    savings: 0,
  };

  for (const tx of monthTxs) {
    const cat = catMap.get(tx.categoryId);
    const bucket = cat?.bucket ?? 'wants';
    actual[bucket] += tx.amountCents;
  }

  // Poupança real = aportes em poupança/investimento + sobra positiva do mês
  const naturalSurplus = Math.max(0, summary.incomeCents - summary.expenseCents);
  actual.savings += naturalSurplus;

  const { needsPct, wantsPct, savingsPct } = vault.budgetSettings;
  const baseIncome = summary.incomeCents;

  const makeBucket = (
    bucket: BudgetBucket,
    label: string,
    targetPct: number,
  ): BudgetBucketStatus => {
    const targetCents = Math.round((baseIncome * targetPct) / 100);
    const actualCents = actual[bucket];
    const actualPct =
      baseIncome > 0 ? Math.round((actualCents / baseIncome) * 100) : 0;
    const diffCents = targetCents - actualCents;

    let status: BudgetBucketStatus['status'] = 'ok';
    if (bucket === 'savings') {
      if (baseIncome > 0 && actualPct < targetPct * 0.5) status = 'over';
      else if (baseIncome > 0 && actualPct < targetPct) status = 'warning';
    } else {
      if (targetCents > 0 && actualCents > targetCents) status = 'over';
      else if (targetCents > 0 && actualCents > targetCents * 0.85)
        status = 'warning';
    }

    return {
      bucket,
      label,
      targetPct,
      targetCents,
      actualCents,
      actualPct,
      diffCents,
      status,
    };
  };

  const buckets = {
    needs: makeBucket('needs', 'Essenciais', needsPct),
    wants: makeBucket('wants', 'Estilo de Vida', wantsPct),
    savings: makeBucket('savings', 'Poupança & Metas', savingsPct),
  };

  const spendingCap = buckets.needs.targetCents + buckets.wants.targetCents;
  const actualSpending = actual.needs + actual.wants;
  const remainingSpendBudgetCents = spendingCap - actualSpending;
  const daysLeft = daysRemainingInMonth(monthKey, refDate);
  const safeDailySpendCents =
    daysLeft > 0 ? Math.round(Math.max(0, remainingSpendBudgetCents) / daysLeft) : 0;

  return {
    incomeCents: baseIncome,
    buckets,
    totalSpentCents: summary.expenseCents,
    remainingSpendBudgetCents,
    daysLeftInMonth: daysLeft,
    safeDailySpendCents,
  };
}

export function computeNetWorth(vault: FinanceVault): NetWorthSummary {
  const accountBalances = computeAccountBalances(vault);
  const liquidCents = vault.accounts
    .filter((a) => !a.archived)
    .reduce((sum, acc) => sum + (accountBalances[acc.id] ?? 0), 0);

  const investmentsCents = vault.investments.reduce(
    (sum, inv) => sum + inv.currentCents,
    0,
  );

  const cardDebtCents = vault.transactions
    .filter(
      (tx) =>
        tx.kind === 'expense' &&
        tx.paymentMethod === 'credit' &&
        !tx.paid,
    )
    .reduce((sum, tx) => sum + tx.amountCents, 0);

  const loansDebtCents = vault.debts.reduce(
    (sum, d) => sum + Math.max(0, d.currentCents),
    0,
  );

  const totalAssetsCents = liquidCents + investmentsCents;
  const totalLiabilitiesCents = cardDebtCents + loansDebtCents;
  const netWorthCents = totalAssetsCents - totalLiabilitiesCents;

  return {
    liquidCents,
    investmentsCents,
    cardDebtCents,
    loansDebtCents,
    totalAssetsCents,
    totalLiabilitiesCents,
    netWorthCents,
    accountBalances,
  };
}

export function computeFinancialHealth(
  vault: FinanceVault,
  monthKey: string,
  refDate: Date = new Date(),
): FinancialHealthReport {
  const summary = getMonthSummary(vault, monthKey, refDate);
  const budget = analyzeBudget503020(vault, monthKey, refDate);
  const netWorth = computeNetWorth(vault);

  const isEmpty =
    vault.accounts.length === 0 &&
    vault.transactions.length === 0 &&
    vault.debts.length === 0 &&
    vault.investments.length === 0 &&
    vault.goals.length === 0;

  if (isEmpty) {
    return {
      totalScore: 0,
      label: 'Sem dados',
      color: '#64748B',
      pillars: [
        { id: 'savings', name: 'Taxa de Poupança', score: 0, maxScore: 20, summary: 'Aguardando lançamentos' },
        { id: 'reserve', name: 'Reserva de Emergência', score: 0, maxScore: 20, summary: 'Aguardando lançamentos' },
        { id: 'credit', name: 'Crédito & Dívidas', score: 0, maxScore: 20, summary: 'Aguardando lançamentos' },
        { id: 'budget', name: 'Disciplina 50/30/20', score: 0, maxScore: 20, summary: 'Aguardando lançamentos' },
        { id: 'bills', name: 'Contas em Dia', score: 0, maxScore: 20, summary: 'Aguardando lançamentos' },
      ],
      recommendations: [
        {
          priority: 'medium',
          title: 'Cadastre sua primeira conta real',
          detail: 'Toque em "Configurar Minha Conta" ou vá em Patrimônio -> Contas para começar com seu saldo real.',
        },
        {
          priority: 'low',
          title: 'Registre sua renda e gastos do mês',
          detail: 'Com os primeiros lançamentos, o RS Finance calcula sua nota de saúde financeira e limites diários automaticamente.',
        },
      ],
    };
  }

  const recommendations: FinancialHealthReport['recommendations'] = [];

  // 1. Taxa de Poupança (0..20)
  const targetSavPct = Math.max(10, vault.budgetSettings.savingsPct);
  const realSavPct = budget.buckets.savings.actualPct;
  const savScore =
    summary.incomeCents <= 0
      ? 10
      : Math.max(0, Math.min(20, Math.round((realSavPct / targetSavPct) * 20)));
  if (summary.incomeCents > 0 && realSavPct < targetSavPct) {
    recommendations.push({
      priority: realSavPct <= 0 ? 'high' : 'medium',
      title: `Elevar poupança mensal para ${targetSavPct}%`,
      detail: `Você está retendo ${realSavPct}% neste mês. Tente separar o aporte logo no dia do pagamento.`,
    });
  }

  // 2. Reserva de Emergência (0..20)
  const essentialMonth =
    budget.buckets.needs.actualCents > 0
      ? budget.buckets.needs.actualCents
      : Math.round(summary.incomeCents * 0.5) || 250000;
  const emergencyGoal = vault.goals.find((g) => g.isEmergencyFund);
  const liquidReserve =
    Math.max(0, netWorth.liquidCents) +
    vault.investments
      .filter((i) => i.liquidity === 'daily')
      .reduce((s, i) => s + i.currentCents, 0);
  const targetReserve =
    emergencyGoal?.targetCents ||
    essentialMonth * vault.budgetSettings.emergencyMonthsTarget;
  const effectiveReserve = Math.max(emergencyGoal?.currentCents ?? 0, liquidReserve);
  const reserveRatio = targetReserve > 0 ? effectiveReserve / targetReserve : 0;
  const reserveScore = Math.max(0, Math.min(20, Math.round(reserveRatio * 20)));
  if (reserveRatio < 0.6) {
    recommendations.push({
      priority: reserveRatio < 0.25 ? 'high' : 'medium',
      title: 'Reforçar Reserva de Emergência',
      detail: `Cobertura atual de ${(reserveRatio * 100).toFixed(0)}% da meta (${vault.budgetSettings.emergencyMonthsTarget} meses de essenciais).`,
    });
  }

  // 3. Uso de Crédito & Dívidas (0..20)
  const totalLimit = vault.creditCards.reduce((s, c) => s + c.limitCents, 0);
  const cardUsageRatio = totalLimit > 0 ? netWorth.cardDebtCents / totalLimit : 0;
  const debtToIncome =
    summary.incomeCents > 0 ? netWorth.loansDebtCents / summary.incomeCents : 0;
  let creditScore = 20;
  if (cardUsageRatio > 0.3) creditScore -= Math.round((cardUsageRatio - 0.3) * 20);
  if (debtToIncome > 0) creditScore -= Math.min(12, Math.round(debtToIncome * 4));
  creditScore = Math.max(0, Math.min(20, creditScore));
  if (vault.debts.some((d) => d.currentCents > 0 && d.monthlyInterestPct >= 4)) {
    recommendations.push({
      priority: 'high',
      title: 'Priorizar dívidas de juros altos',
      detail:
        'Use o simulador Avalanche na aba Planejar para atacar primeiro a dívida com maior taxa mensal.',
    });
  } else if (cardUsageRatio > 0.5) {
    recommendations.push({
      priority: 'medium',
      title: 'Reduzir comprometimento do cartão',
      detail: `Seus cartões estão com ${Math.round(cardUsageRatio * 100)}% do limite comprometido (ideal abaixo de 30%).`,
    });
  }

  // 4. Aderência ao Orçamento 50/30/20 (0..20)
  let budgetScore = 20;
  if (budget.buckets.needs.status === 'over') budgetScore -= 7;
  else if (budget.buckets.needs.status === 'warning') budgetScore -= 3;
  if (budget.buckets.wants.status === 'over') budgetScore -= 8;
  else if (budget.buckets.wants.status === 'warning') budgetScore -= 3;
  const overCats = summary.byCategory.filter((c) => c.overBudget).length;
  budgetScore = Math.max(0, budgetScore - Math.min(5, overCats * 2));
  if (overCats > 0 || budget.buckets.wants.status === 'over') {
    recommendations.push({
      priority: 'medium',
      title: 'Ajustar tetos de categorias estouradas',
      detail: `${overCats} categoria(s) passaram do teto definido neste mês. Revise na aba Planejar.`,
    });
  }

  // 5. Contas em Dia (0..20)
  const billsScore = Math.max(0, 20 - summary.overdueCount * 6);
  if (summary.overdueCount > 0) {
    recommendations.push({
      priority: 'high',
      title: `${summary.overdueCount} conta(s) vencida(s) em aberto`,
      detail: 'Regularize os lançamentos pendentes para evitar multas e juros.',
    });
  }

  const pillars: HealthPillar[] = [
    {
      id: 'savings',
      name: 'Taxa de Poupança',
      score: savScore,
      maxScore: 20,
      summary: `${realSavPct}% poupado (meta ${targetSavPct}%)`,
    },
    {
      id: 'reserve',
      name: 'Reserva de Emergência',
      score: reserveScore,
      maxScore: 20,
      summary: `${Math.min(100, Math.round(reserveRatio * 100))}% da meta concluída`,
    },
    {
      id: 'credit',
      name: 'Crédito & Dívidas',
      score: creditScore,
      maxScore: 20,
      summary:
        vault.debts.length > 0
          ? `${vault.debts.filter((d) => d.currentCents > 0).length} dívida(s) ativa(s)`
          : 'Endividamento sob controle',
    },
    {
      id: 'budget',
      name: 'Disciplina 50/30/20',
      score: budgetScore,
      maxScore: 20,
      summary:
        overCats === 0
          ? 'Dentro do orçamento previsto'
          : `${overCats} categoria(s) acima do teto`,
    },
    {
      id: 'bills',
      name: 'Contas em Dia',
      score: billsScore,
      maxScore: 20,
      summary:
        summary.overdueCount === 0
          ? 'Nenhuma conta atrasada'
          : `${summary.overdueCount} vencida(s)`,
    },
  ];

  const totalScore = pillars.reduce((s, p) => s + p.score, 0);

  let label: FinancialHealthReport['label'] = 'Excelente';
  let color = '#10B981';
  if (totalScore < 40) {
    label = 'Crítica';
    color = '#EF4444';
  } else if (totalScore < 60) {
    label = 'Em Ajuste';
    color = '#F97316';
  } else if (totalScore < 75) {
    label = 'Estável';
    color = '#F59E0B';
  } else if (totalScore < 88) {
    label = 'Saudável';
    color = '#22C55E';
  }

  if (recommendations.length === 0) {
    recommendations.push({
      priority: 'low',
      title: 'Excelente controle financeiro!',
      detail:
        'Suas finanças estão equilibradas. Aproveite o Simulador de Juros Compostos para acelerar seus investimentos.',
    });
  }

  return {
    totalScore,
    label,
    color,
    pillars,
    recommendations,
  };
}

export function simulateDebtPayoff(
  debts: Debt[],
  extraMonthlyCents: number,
  strategy: 'avalanche' | 'snowball',
  maxMonths = 600,
): DebtSimulationResult {
  const active = debts
    .filter((d) => d.currentCents > 0)
    .map((d) => ({
      id: d.id,
      name: d.name,
      balance: d.currentCents,
      rate: Math.max(0, d.monthlyInterestPct) / 100,
      minPay: Math.max(100, d.minimumPaymentCents),
      paidOff: false,
    }));

  if (active.length === 0) {
    return {
      strategy,
      monthsToDebtFree: 0,
      totalInterestCents: 0,
      totalPaidCents: 0,
      payoffOrder: [],
      timeline: [{ month: 0, totalBalanceCents: 0 }],
      unpayable: false,
    };
  }

  const totalMonthlyBudget =
    active.reduce((s, d) => s + d.minPay, 0) + Math.max(0, extraMonthlyCents);

  let month = 0;
  let totalInterest = 0;
  let totalPaid = 0;
  const payoffOrder: { debtId: string; name: string; payoffMonth: number }[] = [];
  const timeline: { month: number; totalBalanceCents: number }[] = [
    {
      month: 0,
      totalBalanceCents: active.reduce((s, d) => s + d.balance, 0),
    },
  ];

  while (month < maxMonths && active.some((d) => d.balance > 0)) {
    month++;

    // 1. Aplica juros mensais
    for (const d of active) {
      if (d.balance <= 0) continue;
      const interest = Math.round(d.balance * d.rate);
      d.balance += interest;
      totalInterest += interest;
    }

    let availableBudget = totalMonthlyBudget;

    // 2. Paga o mínimo de cada dívida primeiro
    for (const d of active) {
      if (d.balance <= 0) continue;
      const pay = Math.min(d.balance, d.minPay, availableBudget);
      d.balance -= pay;
      availableBudget -= pay;
      totalPaid += pay;
      if (d.balance === 0 && !d.paidOff) {
        d.paidOff = true;
        payoffOrder.push({ debtId: d.id, name: d.name, payoffMonth: month });
      }
    }

    // 3. Direciona o excedente (bola de neve / avalanche)
    const remaining = active.filter((d) => d.balance > 0);
    remaining.sort((a, b) =>
      strategy === 'avalanche' ? b.rate - a.rate : a.balance - b.balance,
    );

    for (const d of remaining) {
      if (availableBudget <= 0) break;
      const extraPay = Math.min(d.balance, availableBudget);
      d.balance -= extraPay;
      availableBudget -= extraPay;
      totalPaid += extraPay;
      if (d.balance === 0 && !d.paidOff) {
        d.paidOff = true;
        payoffOrder.push({ debtId: d.id, name: d.name, payoffMonth: month });
      }
    }

    timeline.push({
      month,
      totalBalanceCents: active.reduce((s, d) => s + d.balance, 0),
    });
  }

  return {
    strategy,
    monthsToDebtFree: month,
    totalInterestCents: totalInterest,
    totalPaidCents: totalPaid,
    payoffOrder,
    timeline,
    unpayable: active.some((d) => d.balance > 0),
  };
}

export function compareDebtStrategies(
  debts: Debt[],
  extraMonthlyCents: number,
): DebtComparison {
  const avalanche = simulateDebtPayoff(debts, extraMonthlyCents, 'avalanche');
  const snowball = simulateDebtPayoff(debts, extraMonthlyCents, 'snowball');
  return {
    avalanche,
    snowball,
    interestSavedWithAvalancheCents:
      snowball.totalInterestCents - avalanche.totalInterestCents,
    monthsSavedWithAvalanche:
      snowball.monthsToDebtFree - avalanche.monthsToDebtFree,
  };
}

export function projectCashflow12Months(
  vault: FinanceVault,
  startMonthKey: string,
): CashflowProjectionMonth[] {
  const balances = computeAccountBalances(vault);
  let runningBalance = vault.accounts
    .filter((a) => !a.archived)
    .reduce((s, a) => s + (balances[a.id] ?? 0), 0);

  const recMonthlyIncome = vault.recurringRules
    .filter((r) => r.active && r.kind === 'income' && r.frequency === 'monthly')
    .reduce((s, r) => s + r.amountCents, 0);

  const recMonthlyExpense = vault.recurringRules
    .filter((r) => r.active && r.kind === 'expense' && r.frequency === 'monthly')
    .reduce((s, r) => s + r.amountCents, 0);

  const months: CashflowProjectionMonth[] = [];

  for (let i = 0; i < 12; i++) {
    const mk = shiftMonth(startMonthKey, i);
    const opening = runningBalance;

    const existingTxs = vault.transactions.filter(
      (tx) =>
        getTransactionCompetenceMonth(tx) === mk &&
        !tx.tags?.includes('invoice_payment'),
    );

    const pendingOrFutureIncome = existingTxs
      .filter((tx) => tx.kind === 'income' && !tx.paid)
      .reduce((s, tx) => s + tx.amountCents, 0);

    const pendingOrFutureExpense = existingTxs
      .filter((tx) => tx.kind === 'expense' && !tx.paid)
      .reduce((s, tx) => s + tx.amountCents, 0);

    // Para o mês atual considera o que ainda está pendente; nos próximos meses usa recorrências + parcelas futuras já lançadas
    let projectedIncome = pendingOrFutureIncome;
    let projectedExpense = pendingOrFutureExpense;

    if (i > 0) {
      // Adiciona receitas recorrentes caso ainda não materializadas
      const matIncome = existingTxs
        .filter((tx) => tx.kind === 'income' && tx.recurringId)
        .reduce((s, tx) => s + tx.amountCents, 0);
      projectedIncome += Math.max(0, recMonthlyIncome - matIncome);

      const matExpense = existingTxs
        .filter((tx) => tx.kind === 'expense' && tx.recurringId)
        .reduce((s, tx) => s + tx.amountCents, 0);
      projectedExpense += Math.max(0, recMonthlyExpense - matExpense);
    }

    const closing = opening + projectedIncome - projectedExpense;
    runningBalance = closing;

    months.push({
      monthKey: mk,
      label: getMonthLabelBR(mk),
      openingBalanceCents: opening,
      projectedIncomeCents: projectedIncome,
      projectedExpenseCents: projectedExpense,
      closingBalanceCents: closing,
      deficitRisk: closing < 0,
    });
  }

  return months;
}

export function simulateCompoundInterest(
  initialCents: number,
  monthlyCents: number,
  annualRatePct: number,
  years: number,
): CompoundInterestResult {
  const safeYears = Math.max(1, Math.min(50, Math.round(years)));
  const annualRate = Math.max(0, annualRatePct) / 100;
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;

  let total = Math.max(0, initialCents);
  let invested = Math.max(0, initialCents);

  const points: CompoundInterestPoint[] = [
    {
      year: 0,
      investedCents: invested,
      interestCents: 0,
      totalCents: total,
    },
  ];

  for (let y = 1; y <= safeYears; y++) {
    for (let m = 0; m < 12; m++) {
      total = Math.round(total * (1 + monthlyRate) + Math.max(0, monthlyCents));
      invested += Math.max(0, monthlyCents);
    }
    points.push({
      year: y,
      investedCents: invested,
      interestCents: Math.max(0, total - invested),
      totalCents: total,
    });
  }

  const estimatedMonthlyPassiveIncomeCents = Math.round(total * monthlyRate);

  return {
    points,
    finalTotalCents: total,
    totalInvestedCents: invested,
    totalInterestCents: Math.max(0, total - invested),
    estimatedMonthlyPassiveIncomeCents,
  };
}
