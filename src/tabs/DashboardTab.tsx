import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  Flame,
  Rocket,
} from 'lucide-react';
import { CashflowBarChart, DonutChart, HealthGauge } from '../components/Charts';
import { CategoryIcon } from '../components/CategoryIcon';
import {
  analyzeBudget503020,
  computeFinancialHealth,
  computeNetWorth,
  getMonthSummary,
  getTransactionCompetenceMonth,
} from '../core/financeEngine';
import {
  formatBRL,
  formatCompactBRL,
  formatDateShortBR,
  getMonthLabelBR,
  shiftMonth,
} from '../core/money';
import type { Transaction } from '../core/types';
import { useFinance } from '../store/useFinanceStore';

export function DashboardTab({
  onEditTx,
  onOpenStartFresh,
  onNavigateTab,
}: {
  onEditTx: (tx: Transaction) => void;
  onOpenStartFresh: () => void;
  onNavigateTab: (tab: 'planning' | 'transactions' | 'cards' | 'wealth') => void;
}) {
  const { vault, selectedMonth, toggleTransactionPaid } = useFinance();
  const masked = vault.appSettings.hideValues;

  const summary = getMonthSummary(vault, selectedMonth);
  const netWorth = computeNetWorth(vault);
  const budget = analyzeBudget503020(vault, selectedMonth);
  const health = computeFinancialHealth(vault, selectedMonth);

  const catMap = new Map(vault.categories.map((c) => [c.id, c]));

  const pendingList = vault.transactions
    .filter(
      (tx) =>
        getTransactionCompetenceMonth(tx) === selectedMonth &&
        !tx.paid &&
        !tx.tags?.includes('invoice_payment'),
    )
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO))
    .slice(0, 6);

  const history6m = Array.from({ length: 6 }, (_, idx) => {
    const mk = shiftMonth(selectedMonth, idx - 5);
    const ms = getMonthSummary(vault, mk);
    return {
      label: getMonthLabelBR(mk).split(' ')[0],
      incomeCents: ms.incomeCents,
      expenseCents: ms.expenseCents,
    };
  });

  const topCategories = summary.byCategory.filter((c) => c.spentCents > 0).slice(0, 5);
  const donutSlices = topCategories.map((c) => ({
    label: c.category.name,
    value: c.spentCents,
    color: c.category.color,
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {vault.accounts.length === 0 && vault.transactions.length === 0 && (
        <div className="demo-banner">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Rocket size={15} color="var(--accent)" />
              Comece com seus dados reais
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              Nenhum dado fictício carregado. Cadastre sua primeira conta real em segundos.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ flexShrink: 0 }}
            onClick={onOpenStartFresh}
          >
            Configurar
          </button>
        </div>
      )}

      {/* Hero Saldo & Fluxo Mensal */}
      <div className="card hero-card">
        <div className="hero-label">
          <span>Saldo Líquido em Contas</span>
          <span
            className="pill"
            style={{
              background: 'rgba(16, 185, 129, 0.2)',
              color: '#6EE7B7',
              borderColor: 'rgba(110, 231, 183, 0.3)',
            }}
          >
            Patrimônio {formatCompactBRL(netWorth.netWorthCents, masked)}
          </span>
        </div>

        <div className="hero-value tabular">
          {formatBRL(netWorth.liquidCents, masked)}
        </div>

        <div className="hero-grid">
          <div className="hero-stat">
            <div className="hero-stat-label" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <ArrowUpRight size={12} color="#34D399" /> Receitas
            </div>
            <div className="hero-stat-val tabular" style={{ color: '#6EE7B7' }}>
              {formatCompactBRL(summary.incomeCents, masked)}
            </div>
          </div>
          <div className="hero-stat">
            <div className="hero-stat-label" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <ArrowDownRight size={12} color="#FCA5A5" /> Despesas
            </div>
            <div className="hero-stat-val tabular" style={{ color: '#FCA5A5' }}>
              {formatCompactBRL(summary.expenseCents, masked)}
            </div>
          </div>
          <div className="hero-stat">
            <div className="hero-stat-label">Balanço Mês</div>
            <div
              className="hero-stat-val tabular"
              style={{
                color: summary.balanceCents >= 0 ? '#6EE7B7' : '#FCA5A5',
              }}
            >
              {formatCompactBRL(summary.balanceCents, masked)}
            </div>
          </div>
        </div>

        {/* Quanto posso gastar por dia */}
        <div
          style={{
            marginTop: 12,
            paddingTop: 10,
            borderTop: '1px solid rgba(255,255,255,0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
          }}
        >
          <span style={{ color: 'rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Flame size={14} color="#FBBF24" />
            Gasto seguro por dia ({budget.daysLeftInMonth}d restantes)
          </span>
          <strong className="tabular" style={{ color: '#FDE68A', fontSize: 13 }}>
            {formatBRL(budget.safeDailySpendCents, masked)}/dia
          </strong>
        </div>
      </div>

      {/* Termômetro de Saúde Financeira */}
      <div className="card">
        <div className="section-head">
          <h3 className="section-title">
            <Activity size={16} color={health.color} />
            Saúde Financeira & Plano de Ajuste
          </h3>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onNavigateTab('planning')}
          >
            Ajustar 50/30/20
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <HealthGauge
            score={health.totalScore}
            label={health.label}
            color={health.color}
          />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {health.pillars.map((p) => (
              <div key={p.id}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 11.5,
                    marginBottom: 2,
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{p.name}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {p.score}/{p.maxScore}
                  </span>
                </div>
                <div className="progress-track" style={{ height: 5 }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${(p.score / p.maxScore) * 100}%`,
                      background:
                        p.score >= 15
                          ? 'var(--accent)'
                          : p.score >= 10
                            ? 'var(--warning)'
                            : 'var(--danger)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 7 }}>
          {health.recommendations.slice(0, 3).map((rec) => (
            <div
              key={rec.title}
              style={{
                padding: '9px 11px',
                borderRadius: 12,
                background: 'var(--bg-card-soft)',
                borderLeft: `3px solid ${
                  rec.priority === 'high'
                    ? 'var(--danger)'
                    : rec.priority === 'medium'
                      ? 'var(--warning)'
                      : 'var(--accent)'
                }`,
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                {rec.priority === 'high' && <AlertTriangle size={13} color="var(--danger)" />}
                {rec.title}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                {rec.detail}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Contas Pendentes & Próximos Vencimentos */}
      <div className="card">
        <div className="section-head">
          <h3 className="section-title">
            <CalendarClock size={16} color="var(--warning)" />
            Pendências do Mês ({pendingList.length})
          </h3>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onNavigateTab('transactions')}
          >
            Ver extrato
          </button>
        </div>

        {pendingList.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', padding: '6px 0' }}>
            Todas as contas lançadas neste mês estão em dia!
          </div>
        ) : (
          <div className="list-stack">
            {pendingList.map((tx) => {
              const cat = catMap.get(tx.categoryId);
              return (
                <div key={tx.id} className="tx-row">
                  <div
                    className="cat-bubble"
                    style={{
                      background: `${cat?.color || '#64748B'}22`,
                    }}
                  >
                    <CategoryIcon
                      name={cat?.icon || 'Tag'}
                      size={18}
                      color={cat?.color || '#94A3B8'}
                    />
                  </div>
                  <div
                    className="tx-main"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onEditTx(tx)}
                  >
                    <div className="tx-title">{tx.description}</div>
                    <div className="tx-meta">
                      <span>{formatDateShortBR(tx.dateISO)}</span>
                      <span>• {cat?.name || 'Geral'}</span>
                    </div>
                  </div>
                  <div className="tx-right">
                    <div className={`tx-amount tabular ${tx.kind === 'income' ? 'income' : 'expense'}`}>
                      {formatBRL(tx.amountCents, masked)}
                    </div>
                    <button
                      type="button"
                      className="paid-toggle pending"
                      onClick={() => toggleTransactionPaid(tx.id)}
                    >
                      <Check size={10} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                      Dar baixa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Gastos por Categoria */}
      <div className="card">
        <div className="section-head">
          <h3 className="section-title">Onde Foi seu Dinheiro</h3>
          <span className="section-sub">Top 5 categorias</span>
        </div>

        {topCategories.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Nenhuma despesa registrada neste mês.
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <DonutChart
              slices={donutSlices}
              centerTop="Total Mês"
              centerBottom={formatCompactBRL(summary.expenseCents, masked)}
            />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              {topCategories.map((item) => (
                <div key={item.category.id}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      gap: 6,
                    }}
                  >
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        fontWeight: 600,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-block',
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: item.category.color,
                          marginRight: 6,
                        }}
                      />
                      {item.category.name}
                    </span>
                    <span className="tabular" style={{ flexShrink: 0, fontWeight: 700 }}>
                      {formatCompactBRL(item.spentCents, masked)} ({item.pctOfTotal}%)
                    </span>
                  </div>
                  {item.budgetCents > 0 && (
                    <div className="progress-track" style={{ height: 4, marginTop: 3 }}>
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(100, item.budgetUsedPct)}%`,
                          background: item.overBudget ? 'var(--danger)' : item.category.color,
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Fluxo 6 Meses */}
      <div className="card">
        <div className="section-head">
          <h3 className="section-title">Fluxo dos Últimos 6 Meses</h3>
          <span className="pill good tabular">
            Poupança {summary.savingsRatePct}%
          </span>
        </div>
        <CashflowBarChart data={history6m} masked={masked} />
      </div>
    </div>
  );
}
