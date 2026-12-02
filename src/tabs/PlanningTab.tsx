import {
  AlertCircle,
  Check,
  Flame,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { AreaLineChart } from '../components/Charts';
import {
  analyzeBudget503020,
  compareDebtStrategies,
  getMonthSummary,
  projectCashflow12Months,
} from '../core/financeEngine';
import {
  formatBRL,
  formatCompactBRL,
  formatDateBR,
  parseBRLToCents,
} from '../core/money';
import { useFinance } from '../store/useFinanceStore';

export function PlanningTab() {
  const {
    vault,
    selectedMonth,
    updateBudgetSettings,
    updateCategory,
    addGoal,
    deleteGoal,
    contributeToGoal,
    addDebt,
    deleteDebt,
    payDebt,
  } = useFinance();

  const masked = vault.appSettings.hideValues;
  const [subTab, setSubTab] = useState<'budget' | 'goals' | 'debts' | 'projection'>('budget');

  // Estado Orçamento 50/30/20 editável
  const [editingRule503020, setEditingRule503020] = useState(false);
  const [needsPct, setNeedsPct] = useState(String(vault.budgetSettings.needsPct));
  const [wantsPct, setWantsPct] = useState(String(vault.budgetSettings.wantsPct));
  const [savingsPct, setSavingsPct] = useState(String(vault.budgetSettings.savingsPct));
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catBudgetText, setCatBudgetText] = useState('');

  // Form Metas
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('');
  const [contribGoalId, setContribGoalId] = useState<string | null>(null);
  const [contribText, setContribText] = useState('');

  // Form Dívidas
  const [showDebtForm, setShowDebtForm] = useState(false);
  const [debtName, setDebtName] = useState('');
  const [debtCreditor, setDebtCreditor] = useState('');
  const [debtCurrent, setDebtCurrent] = useState('');
  const [debtRate, setDebtRate] = useState('4.5');
  const [debtMin, setDebtMin] = useState('');
  const [extraMonthlyReais, setExtraMonthlyReais] = useState(300);
  const [payDebtId, setPayDebtId] = useState<string | null>(null);
  const [payDebtText, setPayDebtText] = useState('');

  const budget = analyzeBudget503020(vault, selectedMonth);
  const summary = getMonthSummary(vault, selectedMonth);
  const debtComparison = compareDebtStrategies(vault.debts, extraMonthlyReais * 100);
  const projection12m = projectCashflow12Months(vault, selectedMonth);

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number.parseInt(needsPct, 10) || 50;
    const w = Number.parseInt(wantsPct, 10) || 30;
    const s = Number.parseInt(savingsPct, 10) || 20;
    const sum = n + w + s;
    if (sum !== 100) return;
    updateBudgetSettings({ needsPct: n, wantsPct: w, savingsPct: s });
    setEditingRule503020(false);
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetCents = parseBRLToCents(goalTarget);
    if (!goalName.trim() || targetCents <= 0) return;
    addGoal({
      name: goalName.trim(),
      icon: 'Target',
      color: '#10B981',
      targetCents,
      currentCents: parseBRLToCents(goalCurrent),
      deadlineISO: goalDeadline || undefined,
    });
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('');
    setGoalDeadline('');
    setShowGoalForm(false);
  };

  const handleCreateDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const currentCents = parseBRLToCents(debtCurrent);
    const minimumPaymentCents = parseBRLToCents(debtMin) || Math.round(currentCents * 0.05);
    if (!debtName.trim() || currentCents <= 0) return;
    addDebt({
      name: debtName.trim(),
      creditor: debtCreditor.trim() || 'Banco',
      originalCents: currentCents,
      currentCents,
      monthlyInterestPct: Math.max(0, Number.parseFloat(debtRate.replace(',', '.')) || 0),
      minimumPaymentCents,
      dueDay: 15,
    });
    setDebtName('');
    setDebtCreditor('');
    setDebtCurrent('');
    setDebtMin('');
    setShowDebtForm(false);
  };

  const expenseCategories = vault.categories.filter((c) => c.kind === 'expense');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="segmented">
        {[
          { id: 'budget', label: '50/30/20' },
          { id: 'goals', label: 'Metas' },
          { id: 'debts', label: 'Dívidas' },
          { id: 'projection', label: '12 Meses' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`segmented-btn ${subTab === t.id ? 'active' : ''}`}
            onClick={() => setSubTab(t.id as typeof subTab)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'budget' && (
        <>
          <div className="card">
            <div className="section-head">
              <h3 className="section-title">
                Regra {vault.budgetSettings.needsPct}/{vault.budgetSettings.wantsPct}/{vault.budgetSettings.savingsPct}
              </h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setEditingRule503020((v) => !v)}
              >
                Personalizar %
              </button>
            </div>

            {editingRule503020 && (
              <form onSubmit={handleSaveRule} className="form-grid" style={{ marginBottom: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <label className="field-label">Essenciais %</label>
                    <input className="input" type="number" value={needsPct} onChange={(e) => setNeedsPct(e.target.value)} />
                  </div>
                  <div>
                    <label className="field-label">Estilo %</label>
                    <input className="input" type="number" value={wantsPct} onChange={(e) => setWantsPct(e.target.value)} />
                  </div>
                  <div>
                    <label className="field-label">Poupar %</label>
                    <input className="input" type="number" value={savingsPct} onChange={(e) => setSavingsPct(e.target.value)} />
                  </div>
                </div>
                {(Number(needsPct) + Number(wantsPct) + Number(savingsPct)) !== 100 && (
                  <div className="pill danger">A soma das 3 porcentagens deve ser exatamente 100%.</div>
                )}
                <button type="submit" className="btn btn-primary btn-sm">
                  Salvar Proporção
                </button>
              </form>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(['needs', 'wants', 'savings'] as const).map((key) => {
                const b = budget.buckets[key];
                const barColor =
                  b.status === 'over'
                    ? 'var(--danger)'
                    : b.status === 'warning'
                      ? 'var(--warning)'
                      : 'var(--accent)';
                return (
                  <div key={key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <strong>
                        {b.label} ({b.actualPct}% / {b.targetPct}%)
                      </strong>
                      <span className="tabular">
                        {formatBRL(b.actualCents, masked)} / {formatCompactBRL(b.targetCents, masked)}
                      </span>
                    </div>
                    <div className="progress-track" style={{ marginTop: 6 }}>
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(100, b.targetPct > 0 ? (b.actualPct / b.targetPct) * 100 : 0)}%`,
                          background: barColor,
                        }}
                      />
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                      {key === 'savings'
                        ? b.diffCents <= 0
                          ? 'Meta de poupança atingida!'
                          : `Faltam ${formatBRL(b.diffCents, masked)} para atingir sua meta mensal.`
                        : b.diffCents >= 0
                          ? `Ainda disponível neste bloco: ${formatBRL(b.diffCents, masked)}`
                          : `Ultrapassou o ideal em ${formatBRL(Math.abs(b.diffCents), masked)}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="section-head">
              <h3 className="section-title">Tetos por Categoria (Mês)</h3>
              <span className="section-sub">Toque para ajustar teto</span>
            </div>
            <div className="list-stack">
              {expenseCategories.map((cat) => {
                const item = summary.byCategory.find((x) => x.category.id === cat.id);
                const spent = item?.spentCents || 0;
                const usedPct =
                  cat.monthlyBudgetCents > 0
                    ? Math.round((spent / cat.monthlyBudgetCents) * 100)
                    : 0;
                const isEditing = editingCatId === cat.id;

                return (
                  <div
                    key={cat.id}
                    style={{
                      padding: 10,
                      borderRadius: 14,
                      background: 'var(--bg-card-soft)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, cursor: 'pointer' }}
                      onClick={() => {
                        setEditingCatId(isEditing ? null : cat.id);
                        setCatBudgetText((cat.monthlyBudgetCents / 100).toFixed(2).replace('.', ','));
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <CategoryIcon name={cat.icon} size={16} color={cat.color} />
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{cat.name}</span>
                      </div>
                      <span className="tabular" style={{ fontSize: 12.5, fontWeight: 700, color: spent > cat.monthlyBudgetCents && cat.monthlyBudgetCents > 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
                        {formatCompactBRL(spent, masked)} / {formatCompactBRL(cat.monthlyBudgetCents, masked)}
                      </span>
                    </div>

                    {cat.monthlyBudgetCents > 0 && (
                      <div className="progress-track" style={{ height: 5, marginTop: 6 }}>
                        <div
                          className="progress-fill"
                          style={{
                            width: `${Math.min(100, usedPct)}%`,
                            background: usedPct > 100 ? 'var(--danger)' : usedPct > 85 ? 'var(--warning)' : cat.color,
                          }}
                        />
                      </div>
                    )}

                    {isEditing && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                        <input
                          className="input tabular"
                          inputMode="decimal"
                          value={catBudgetText}
                          onChange={(e) => setCatBudgetText(e.target.value)}
                          placeholder="Teto mensal R$"
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            updateCategory({
                              ...cat,
                              monthlyBudgetCents: Math.max(0, parseBRLToCents(catBudgetText)),
                            });
                            setEditingCatId(null);
                          }}
                        >
                          <Check size={14} /> Salvar
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {subTab === 'goals' && (
        <>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowGoalForm((v) => !v)}
          >
            <Plus size={16} /> Nova Meta / Cofrinho
          </button>

          {showGoalForm && (
            <form onSubmit={handleCreateGoal} className="card form-grid">
              <input
                className="input"
                placeholder="Nome da Meta (Ex: Carro, Viagem, Reserva...)"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                required
              />
              <div className="form-row-2">
                <input
                  className="input tabular"
                  inputMode="decimal"
                  placeholder="Objetivo (R$)"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  required
                />
                <input
                  className="input tabular"
                  inputMode="decimal"
                  placeholder="Já guardado (R$)"
                  value={goalCurrent}
                  onChange={(e) => setGoalCurrent(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Prazo alvo (opcional)</label>
                <input
                  type="date"
                  className="input"
                  value={goalDeadline}
                  onChange={(e) => setGoalDeadline(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block">
                Criar Meta
              </button>
            </form>
          )}

          {vault.goals.map((g) => {
            const pct = g.targetCents > 0 ? Math.min(100, Math.round((g.currentCents / g.targetCents) * 100)) : 0;
            const remaining = Math.max(0, g.targetCents - g.currentCents);
            return (
              <div key={g.id} className="card">
                <div className="section-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="cat-bubble" style={{ width: 34, height: 34, background: `${g.color}22` }}>
                      {g.isEmergencyFund ? (
                        <ShieldCheck size={17} color={g.color} />
                      ) : (
                        <Target size={17} color={g.color} />
                      )}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14.5 }}>{g.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        {pct}% concluído {g.deadlineISO ? `• Prazo ${formatDateBR(g.deadlineISO)}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => deleteGoal(g.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                  <strong className="tabular">{formatBRL(g.currentCents, masked)}</strong>
                  <span className="tabular" style={{ color: 'var(--text-secondary)' }}>
                    Meta {formatBRL(g.targetCents, masked)}
                  </span>
                </div>

                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%`, background: g.color }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    {remaining === 0 ? 'Objetivo alcançado!' : `Faltam ${formatBRL(remaining, masked)}`}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      setContribGoalId(contribGoalId === g.id ? null : g.id);
                      setContribText('');
                    }}
                  >
                    + Aportar
                  </button>
                </div>

                {contribGoalId === g.id && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                    <input
                      className="input tabular"
                      inputMode="decimal"
                      placeholder="Valor do aporte R$"
                      value={contribText}
                      onChange={(e) => setContribText(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const cents = parseBRLToCents(contribText);
                        if (cents > 0) contributeToGoal(g.id, cents, 'Aporte manual');
                        setContribGoalId(null);
                      }}
                    >
                      Confirmar
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}

      {subTab === 'debts' && (
        <>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowDebtForm((v) => !v)}
          >
            <Plus size={16} /> Cadastrar Dívida / Acordo
          </button>

          {showDebtForm && (
            <form onSubmit={handleCreateDebt} className="card form-grid">
              <input
                className="input"
                placeholder="Nome da dívida (Ex: Fatura Nubank, Empréstimo...)"
                value={debtName}
                onChange={(e) => setDebtName(e.target.value)}
                required
              />
              <div className="form-row-2">
                <input
                  className="input"
                  placeholder="Credor (Banco)"
                  value={debtCreditor}
                  onChange={(e) => setDebtCreditor(e.target.value)}
                />
                <input
                  className="input tabular"
                  inputMode="decimal"
                  placeholder="Saldo devedor (R$)"
                  value={debtCurrent}
                  onChange={(e) => setDebtCurrent(e.target.value)}
                  required
                />
              </div>
              <div className="form-row-2">
                <div>
                  <label className="field-label">Juros % ao mês</label>
                  <input
                    className="input tabular"
                    inputMode="decimal"
                    value={debtRate}
                    onChange={(e) => setDebtRate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Parcela mínima (R$)</label>
                  <input
                    className="input tabular"
                    inputMode="decimal"
                    placeholder="Ex: 250,00"
                    value={debtMin}
                    onChange={(e) => setDebtMin(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-block">
                Adicionar Dívida
              </button>
            </form>
          )}

          {vault.debts.some((d) => d.currentCents > 0) && (
            <div className="card">
              <div className="section-head">
                <h3 className="section-title">
                  <Flame size={16} color="var(--warning)" />
                  Plano de Quitação: Avalanche vs Bola de Neve
                </h3>
              </div>

              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                  <span>Reforço extra mensal para quitar antes:</span>
                  <strong className="tabular">{formatBRL(extraMonthlyReais * 100, masked)}/mês</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2500}
                  step={50}
                  value={extraMonthlyReais}
                  onChange={(e) => setExtraMonthlyReais(Number.parseInt(e.target.value, 10))}
                  style={{ width: '100%' }}
                />
              </div>

              <div className="form-row-2">
                <div
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    background: 'var(--accent-soft)',
                    border: '1px solid rgba(16,185,129,0.35)',
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)' }}>
                    Avalanche (Menor Juros)
                  </div>
                  <div className="tabular" style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>
                    {debtComparison.avalanche.monthsToDebtFree} meses
                  </div>
                  <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    Juros: {formatBRL(debtComparison.avalanche.totalInterestCents, masked)}
                  </div>
                </div>

                <div
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    background: 'var(--bg-card-soft)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 700 }}>
                    Bola de Neve (Menor Saldo)
                  </div>
                  <div className="tabular" style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>
                    {debtComparison.snowball.monthsToDebtFree} meses
                  </div>
                  <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    Juros: {formatBRL(debtComparison.snowball.totalInterestCents, masked)}
                  </div>
                </div>
              </div>

              {debtComparison.interestSavedWithAvalancheCents > 0 && (
                <div className="pill good" style={{ marginTop: 10, width: '100%', justifyContent: 'center' }}>
                  Avalanche economiza {formatBRL(debtComparison.interestSavedWithAvalancheCents, masked)} em juros!
                </div>
              )}
            </div>
          )}

          {vault.debts.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 26 }}>
              Nenhuma dívida cadastrada. Excelente sinal!
            </div>
          ) : (
            vault.debts.map((d) => (
              <div key={d.id} className="card">
                <div className="section-head">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14.5 }}>{d.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {d.creditor} • {d.monthlyInterestPct.toFixed(1)}% a.m. • Mínimo {formatBRL(d.minimumPaymentCents, masked)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => deleteDebt(d.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Saldo devedor</div>
                    <div className="tabular" style={{ fontSize: 19, fontWeight: 800, color: d.currentCents > 0 ? 'var(--danger)' : 'var(--accent)' }}>
                      {formatBRL(d.currentCents, masked)}
                    </div>
                  </div>
                  {d.currentCents > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        setPayDebtId(payDebtId === d.id ? null : d.id);
                        setPayDebtText((d.minimumPaymentCents / 100).toFixed(2).replace('.', ','));
                      }}
                    >
                      Amortizar
                    </button>
                  )}
                </div>

                {payDebtId === d.id && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                    <input
                      className="input tabular"
                      inputMode="decimal"
                      value={payDebtText}
                      onChange={(e) => setPayDebtText(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const cents = parseBRLToCents(payDebtText);
                        if (cents > 0) payDebt(d.id, cents, 'Amortização');
                        setPayDebtId(null);
                      }}
                    >
                      Abater
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </>
      )}

      {subTab === 'projection' && (
        <div className="card">
          <div className="section-head">
            <h3 className="section-title">
              <TrendingUp size={16} color="var(--accent)" />
              Projeção de Fluxo (Próximos 12 Meses)
            </h3>
          </div>
          <p style={{ marginTop: 0, fontSize: 12, color: 'var(--text-secondary)' }}>
            Calculada com seu saldo atual em contas + receitas/contas fixas recorrentes + parcelas já lançadas nos cartões.
          </p>

          <AreaLineChart
            points={projection12m.map((m) => ({
              label: m.label.split(' ')[0],
              primary: Math.round(m.closingBalanceCents / 100),
            }))}
            primaryColor={projection12m.some((m) => m.deficitRisk) ? '#F59E0B' : '#10B981'}
          />

          <div className="list-stack" style={{ marginTop: 12 }}>
            {projection12m.map((m) => (
              <div key={m.monthKey} className="tx-row">
                <div className="tx-main">
                  <div className="tx-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {m.label}
                    {m.deficitRisk && <AlertCircle size={13} color="var(--danger)" />}
                  </div>
                  <div className="tx-meta tabular">
                    <span>+{formatCompactBRL(m.projectedIncomeCents, masked)}</span>
                    <span>• -{formatCompactBRL(m.projectedExpenseCents, masked)}</span>
                  </div>
                </div>
                <div className="tx-right">
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Saldo Previsto</div>
                  <div
                    className={`tx-amount tabular ${m.closingBalanceCents >= 0 ? 'income' : 'expense'}`}
                  >
                    {formatBRL(m.closingBalanceCents, masked)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
