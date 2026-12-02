import { describe, expect, it } from 'vitest';
import {
  analyzeBudget503020,
  compareDebtStrategies,
  computeAccountBalances,
  computeFinancialHealth,
  computeInvoiceMonth,
  createInstallmentTransactions,
  getCardInvoiceSummary,
  materializeRecurringForMonth,
  projectCashflow12Months,
  simulateCompoundInterest,
  simulateDebtPayoff,
} from '../financeEngine';
import {
  exportTransactionsCSV,
  exportVaultJSON,
  parseBankStatementCSV,
  parseOFX,
  parseVaultJSON,
} from '../importExport';
import { formatBRL, parseBRLToCents, shiftMonth } from '../money';
import { createEmptyVault } from '../seedData';
import type { CreditCard, Debt, FinanceVault } from '../types';

function makePopulatedTestVault(): FinanceVault {
  const vault = createEmptyVault('Teylon', 'NuConta', 'Nubank', 500000, 700000);
  vault.accounts.push({
    id: 'acc_itau',
    name: 'Itaú',
    institution: 'Itaú',
    type: 'checking',
    initialBalanceCents: 300000,
    color: '#EC7000',
  });
  vault.transactions.push(
    {
      id: 'tx_rent',
      kind: 'expense',
      description: 'Aluguel',
      amountCents: 180000,
      dateISO: '2026-12-10',
      categoryId: 'cat_housing',
      accountId: 'acc_itau',
      paymentMethod: 'boleto',
      paid: true,
      createdAt: '2026-12-10T10:00:00Z',
    },
    {
      id: 'tx_food',
      kind: 'expense',
      description: 'Supermercado',
      amountCents: 80000,
      dateISO: '2026-12-08',
      categoryId: 'cat_grocery',
      accountId: 'acc_main',
      paymentMethod: 'pix',
      paid: true,
      createdAt: '2026-12-08T10:00:00Z',
    },
  );
  vault.goals.push({
    id: 'goal_1',
    name: 'Reserva de Emergência',
    icon: 'ShieldCheck',
    color: '#10B981',
    targetCents: 2000000,
    currentCents: 800000,
    isEmergencyFund: true,
    contributions: [],
  });
  return vault;
}

describe('empty real-world starter state (zero fictional data)', () => {
  it('starts completely empty with zero balances, transactions, debts, goals, and zeroed category budgets', () => {
    const empty = createEmptyVault();
    expect(empty.isDemoData).toBe(false);
    expect(empty.accounts).toHaveLength(0);
    expect(empty.creditCards).toHaveLength(0);
    expect(empty.transactions).toHaveLength(0);
    expect(empty.recurringRules).toHaveLength(0);
    expect(empty.goals).toHaveLength(0);
    expect(empty.debts).toHaveLength(0);
    expect(empty.investments).toHaveLength(0);
    expect(empty.categories).toHaveLength(18);
    expect(empty.categories.every((c) => c.monthlyBudgetCents === 0)).toBe(true);

    const health = computeFinancialHealth(empty, '2026-12');
    expect(health.totalScore).toBe(0);
    expect(health.label).toBe('Sem dados');
  });
});

describe('money helpers', () => {
  it('parses Brazilian and US formats accurately to integer cents', () => {
    expect(parseBRLToCents('1.250,50')).toBe(125050);
    expect(parseBRLToCents('R$ 89,90')).toBe(8990);
    expect(parseBRLToCents('1250.75')).toBe(125075);
    expect(parseBRLToCents('50')).toBe(5000);
    expect(parseBRLToCents('-210,40')).toBe(-21040);
  });

  it('formats BRL values and supports privacy masking', () => {
    const formatted = formatBRL(123456);
    expect(formatted).toContain('1.234,56');
    expect(formatBRL(123456, true)).toBe('R$ •••••');
  });

  it('shifts months across year boundaries cleanly', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
});

describe('credit card cycles and installments', () => {
  const sampleCard: CreditCard = {
    id: 'c1',
    name: 'Nubank',
    brand: 'mastercard',
    last4: '1234',
    limitCents: 300000,
    closingDay: 15,
    dueDay: 22,
    color: '#7C3AED',
  };

  it('assigns invoice month before vs on/after closing day including year rollover', () => {
    expect(computeInvoiceMonth('2026-12-10', 15)).toBe('2026-12');
    expect(computeInvoiceMonth('2026-12-15', 15)).toBe('2027-01');
    expect(computeInvoiceMonth('2026-12-20', 15)).toBe('2027-01');
  });

  it('splits indivisible total cents across installments without rounding drift', () => {
    const txs = createInstallmentTransactions(
      {
        kind: 'expense',
        description: 'Monitor Gamer',
        amountCents: 10000,
        dateISO: '2026-12-16',
        categoryId: 'cat_shopping',
        accountId: 'acc_main',
        cardId: sampleCard.id,
        paymentMethod: 'credit',
        paid: false,
        createdAt: '2026-12-16T10:00:00Z',
      },
      3,
      sampleCard,
    );

    expect(txs).toHaveLength(3);
    expect(txs[0].amountCents).toBe(3334);
    expect(txs[1].amountCents).toBe(3333);
    expect(txs[2].amountCents).toBe(3333);
    expect(txs.reduce((s, t) => s + t.amountCents, 0)).toBe(10000);
    expect(txs.map((t) => t.invoiceMonth)).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(txs.every((t) => t.installmentGroupId === txs[0].installmentGroupId)).toBe(
      true,
    );
  });

  it('subtracts future unpaid installments from real available credit limit', () => {
    const txs = createInstallmentTransactions(
      {
        kind: 'expense',
        description: 'Notebook',
        amountCents: 120000,
        dateISO: '2026-12-05',
        categoryId: 'cat_shopping',
        accountId: 'acc_main',
        cardId: sampleCard.id,
        paymentMethod: 'credit',
        paid: false,
        createdAt: '2026-12-05T10:00:00Z',
      },
      3,
      sampleCard,
    );

    const janSummary = getCardInvoiceSummary(sampleCard, txs, '2026-12');
    expect(janSummary.invoiceTotalCents).toBe(40000);
    expect(janSummary.committedLimitCents).toBe(120000);
    expect(janSummary.availableLimitCents).toBe(180000);
  });
});

describe('recurring rules and account balances', () => {
  it('materializes recurring rules idempotently for a target month', () => {
    const vault = createEmptyVault('Teste', 'NuConta', 'Nubank', 100000, 500000);
    const futureMonth = '2027-03';

    const first = materializeRecurringForMonth(vault, futureMonth);
    expect(first.length).toBe(1);
    expect(first[0].amountCents).toBe(500000);

    vault.transactions.push(...first);
    const second = materializeRecurringForMonth(vault, futureMonth);
    expect(second.length).toBe(0);
  });

  it('excludes pending and credit-card purchases from direct checking balance', () => {
    const populated = makePopulatedTestVault();
    const balances = computeAccountBalances(populated);
    expect(balances['acc_main']).toBeGreaterThan(0);
    expect(balances['acc_itau']).toBe(120000);

    const empty = createEmptyVault('Saldo', 'Conta', 'Banco', 100000, 0);
    empty.transactions.push(
      {
        id: 't_pending',
        kind: 'expense',
        description: 'Conta Pendente',
        amountCents: 25000,
        dateISO: '2026-12-10',
        categoryId: 'cat_bills',
        accountId: 'acc_main',
        paymentMethod: 'pix',
        paid: false,
        createdAt: '2026-12-10T10:00:00Z',
      },
      {
        id: 't_credit_paid',
        kind: 'expense',
        description: 'Compra Cartão',
        amountCents: 30000,
        dateISO: '2026-12-10',
        categoryId: 'cat_shopping',
        accountId: 'acc_main',
        cardId: 'c1',
        paymentMethod: 'credit',
        paid: true,
        createdAt: '2026-12-10T10:00:00Z',
      },
      {
        id: 't_pix_paid',
        kind: 'expense',
        description: 'Pix Pago',
        amountCents: 15000,
        dateISO: '2026-12-10',
        categoryId: 'cat_grocery',
        accountId: 'acc_main',
        paymentMethod: 'pix',
        paid: true,
        createdAt: '2026-12-10T10:00:00Z',
      },
    );
    const b = computeAccountBalances(empty);
    expect(b['acc_main']).toBe(85000);
  });
});

describe('50/30/20 budget, financial health, debt payoff and projections', () => {
  it('computes 50/30/20 buckets and valid 0..100 health score', () => {
    const ref = new Date('2026-12-10T12:00:00');
    const vault = makePopulatedTestVault();
    const mk = '2026-12';
    vault.transactions[0].dateISO = `${mk}-05`;
    const budget = analyzeBudget503020(vault, mk, ref);
    expect(budget.incomeCents).toBe(700000);
    expect(budget.buckets.needs.targetPct).toBe(50);
    expect(budget.buckets.wants.targetPct).toBe(30);
    expect(budget.buckets.savings.targetPct).toBe(20);

    const health = computeFinancialHealth(vault, mk, ref);
    expect(health.totalScore).toBeGreaterThan(0);
    expect(health.totalScore).toBeLessThanOrEqual(100);
    expect(health.pillars).toHaveLength(5);
    expect(health.recommendations.length).toBeGreaterThan(0);
  });

  it('proves avalanche pays less or equal interest than snowball on multi-rate debt', () => {
    const debts: Debt[] = [
      {
        id: 'd_low_bal_low_rate',
        name: 'Carnê Loja',
        creditor: 'Loja X',
        originalCents: 100000,
        currentCents: 80000,
        monthlyInterestPct: 1.5,
        minimumPaymentCents: 15000,
        dueDay: 10,
        payments: [],
      },
      {
        id: 'd_high_bal_high_rate',
        name: 'Rotativo Cartão',
        creditor: 'Banco Y',
        originalCents: 300000,
        currentCents: 260000,
        monthlyInterestPct: 9.5,
        minimumPaymentCents: 35000,
        dueDay: 20,
        payments: [],
      },
    ];

    const comp = compareDebtStrategies(debts, 40000);
    expect(comp.avalanche.unpayable).toBe(false);
    expect(comp.snowball.unpayable).toBe(false);
    expect(comp.avalanche.totalInterestCents).toBeLessThan(
      comp.snowball.totalInterestCents,
    );
    expect(comp.interestSavedWithAvalancheCents).toBeGreaterThan(0);
  });

  it('caps unpayable debt loop safely at maxMonths', () => {
    const debts: Debt[] = [
      {
        id: 'd_bad',
        name: 'Dívida Alta',
        creditor: 'Banco Z',
        originalCents: 5000000,
        currentCents: 5000000,
        monthlyInterestPct: 12,
        minimumPaymentCents: 10000,
        dueDay: 10,
        payments: [],
      },
    ];
    const res = simulateDebtPayoff(debts, 0, 'avalanche', 24);
    expect(res.unpayable).toBe(true);
    expect(res.monthsToDebtFree).toBe(24);
  });

  it('projects 12 cashflow months and simulates compound interest growth', () => {
    const vault = makePopulatedTestVault();
    const proj = projectCashflow12Months(vault, '2026-12');
    expect(proj).toHaveLength(12);

    const compound = simulateCompoundInterest(1000000, 100000, 12, 10);
    expect(compound.points).toHaveLength(11);
    expect(compound.totalInvestedCents).toBe(1000000 + 100000 * 120);
    expect(compound.finalTotalCents).toBeGreaterThan(compound.totalInvestedCents);
    expect(compound.estimatedMonthlyPassiveIncomeCents).toBeGreaterThan(0);
  });
});

describe('import and export (JSON, CSV, OFX)', () => {
  it('round-trips JSON vault and generates valid CSV/OFX imports', () => {
    const vault = makePopulatedTestVault();
    const json = exportVaultJSON(vault);
    const restored = parseVaultJSON(json);
    expect(restored.accounts.length).toBe(vault.accounts.length);
    expect(restored.transactions.length).toBe(vault.transactions.length);

    const csv = exportTransactionsCSV(vault, '2026-12');
    expect(csv.startsWith('\uFEFFData;Tipo;')).toBe(true);

    const bankCsv = [
      'Data;Descrição;Valor',
      '05/12/2026;Padaria Central;-45,90',
      '06/12/2026;Pix Recebido Cliente;1250,00',
    ].join('\n');
    const parsedCsv = parseBankStatementCSV(bankCsv);
    expect(parsedCsv).toHaveLength(2);
    expect(parsedCsv[0]).toMatchObject({
      dateISO: '2026-12-05',
      description: 'Padaria Central',
      amountCents: 4590,
      kind: 'expense',
    });
    expect(parsedCsv[1]).toMatchObject({
      dateISO: '2026-12-06',
      amountCents: 125000,
      kind: 'income',
    });

    const sampleOfx = `
      <OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
        <STMTTRN>
          <TRNTYPE>DEBIT
          <DTPOSTED>20261208120000
          <TRNAMT>-129.50
          <MEMO>SUPERMERCADO EXTRA
        </STMTTRN>
      </BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>
    `;
    const parsedOfx = parseOFX(sampleOfx);
    expect(parsedOfx).toHaveLength(1);
    expect(parsedOfx[0]).toMatchObject({
      dateISO: '2026-12-08',
      description: 'SUPERMERCADO EXTRA',
      amountCents: 12950,
      kind: 'expense',
    });
  });
});
