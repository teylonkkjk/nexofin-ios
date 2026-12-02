import {
  Check,
  Download,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { getTransactionCompetenceMonth } from '../core/financeEngine';
import {
  exportTransactionsCSV,
  parseBankStatementCSV,
  parseOFX,
  type ImportedStatementRow,
} from '../core/importExport';
import {
  formatBRL,
  formatDateShortBR,
  parseBRLToCents,
  todayISO,
} from '../core/money';
import type {
  PaymentMethod,
  RecurringFrequency,
  Transaction,
} from '../core/types';
import { useFinance } from '../store/useFinanceStore';

export function TransactionsTab({
  onEditTx,
}: {
  onEditTx: (tx: Transaction) => void;
}) {
  const {
    vault,
    selectedMonth,
    toggleTransactionPaid,
    importTransactionsBatch,
    addRecurringRule,
    updateRecurringRule,
    deleteRecurringRule,
    materializeMonth,
  } = useFinance();

  const masked = vault.appSettings.hideValues;
  const [subTab, setSubTab] = useState<'list' | 'recurring'>('list');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'income' | 'expense' | 'pending'>('all');
  const [catFilter, setCatFilter] = useState<string>('all');

  // Importador CSV/OFX
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importRows, setImportRows] = useState<ImportedStatementRow[] | null>(null);
  const [importAccountId, setImportAccountId] = useState(vault.accounts[0]?.id || '');
  const [importNotice, setImportNotice] = useState('');

  // Modal nova recorrência
  const [showRecForm, setShowRecForm] = useState(false);
  const [recDesc, setRecDesc] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recKind, setRecKind] = useState<'income' | 'expense'>('expense');
  const [recCat, setRecCat] = useState(
    vault.categories.find((c) => c.kind === 'expense')?.id || '',
  );
  const [recAcc, setRecAcc] = useState(vault.accounts[0]?.id || '');
  const [recDay, setRecDay] = useState('10');
  const [recFreq, setRecFreq] = useState<RecurringFrequency>('monthly');
  const [recMethod, setRecMethod] = useState<PaymentMethod>('pix');

  const catMap = new Map(vault.categories.map((c) => [c.id, c]));
  const accMap = new Map(vault.accounts.map((a) => [a.id, a]));
  const cardMap = new Map(vault.creditCards.map((c) => [c.id, c]));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vault.transactions
      .filter((tx) => getTransactionCompetenceMonth(tx) === selectedMonth)
      .filter((tx) => {
        if (kindFilter === 'income') return tx.kind === 'income';
        if (kindFilter === 'expense') return tx.kind === 'expense';
        if (kindFilter === 'pending') return !tx.paid;
        return true;
      })
      .filter((tx) => (catFilter === 'all' ? true : tx.categoryId === catFilter))
      .filter((tx) => {
        if (!q) return true;
        const catName = catMap.get(tx.categoryId)?.name.toLowerCase() || '';
        return (
          tx.description.toLowerCase().includes(q) ||
          catName.includes(q) ||
          (tx.notes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  }, [vault.transactions, selectedMonth, kindFilter, catFilter, search, catMap]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const list = map.get(tx.dateISO) || [];
      list.push(tx);
      map.set(tx.dateISO, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleExportCSV = () => {
    const csv = exportTransactionsCSV(vault, selectedMonth);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexofin-extrato-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStatementFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const isOfx = file.name.toLowerCase().endsWith('.ofx') || /<OFX>/i.test(text);
    const rows = isOfx
      ? parseOFX(text, vault.transactions)
      : parseBankStatementCSV(text, vault.transactions);
    setImportRows(rows);
    setImportAccountId(vault.accounts[0]?.id || '');
    e.target.value = '';
  };

  const confirmImport = () => {
    if (!importRows) return;
    const toImport = importRows.filter((r) => !r.isDuplicate);
    const defaultExpCat =
      vault.categories.find((c) => c.kind === 'expense')?.id || 'cat_shopping';
    const defaultIncCat =
      vault.categories.find((c) => c.kind === 'income')?.id || 'cat_salary';

    const count = importTransactionsBatch(
      toImport.map((r) => ({
        kind: r.kind,
        description: r.description,
        amountCents: r.amountCents,
        dateISO: r.dateISO,
        categoryId: r.kind === 'income' ? defaultIncCat : defaultExpCat,
        accountId: importAccountId || vault.accounts[0]?.id || 'acc_main',
        paymentMethod: 'debit',
        paid: true,
        tags: ['imported'],
      })),
    );
    setImportRows(null);
    setImportNotice(`${count} lançamento(s) importado(s) com sucesso!`);
    window.setTimeout(() => setImportNotice(''), 3000);
  };

  const handleCreateRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = parseBRLToCents(recAmount);
    if (!recDesc.trim() || amountCents <= 0) return;
    addRecurringRule({
      description: recDesc.trim(),
      kind: recKind,
      amountCents,
      categoryId: recCat,
      accountId: recAcc,
      paymentMethod: recMethod,
      dayOfMonth: Math.max(1, Math.min(28, Number.parseInt(recDay, 10) || 1)),
      frequency: recFreq,
      active: true,
      startDateISO: `${selectedMonth}-01`,
    });
    setRecDesc('');
    setRecAmount('');
    setShowRecForm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="segmented">
        <button
          type="button"
          className={`segmented-btn ${subTab === 'list' ? 'active' : ''}`}
          onClick={() => setSubTab('list')}
        >
          Extrato ({filtered.length})
        </button>
        <button
          type="button"
          className={`segmented-btn ${subTab === 'recurring' ? 'active' : ''}`}
          onClick={() => setSubTab('recurring')}
        >
          Fixos & Recorrências ({vault.recurringRules.length})
        </button>
      </div>

      {importNotice && (
        <div className="pill good" style={{ justifyContent: 'center', padding: 8 }}>
          {importNotice}
        </div>
      )}

      {subTab === 'list' ? (
        <>
          <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                color="var(--text-secondary)"
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                className="input"
                style={{ paddingLeft: 36 }}
                placeholder="Buscar descrição, categoria ou nota..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="chip-scroll">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'expense', label: 'Despesas' },
                { id: 'income', label: 'Receitas' },
                { id: 'pending', label: 'Pendentes' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`filter-chip ${kindFilter === f.id ? 'active' : ''}`}
                  onClick={() => setKindFilter(f.id as typeof kindFilter)}
                >
                  {f.label}
                </button>
              ))}
              <select
                className="select"
                style={{ width: 'auto', padding: '4px 10px', borderRadius: 999, fontSize: 13 }}
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
              >
                <option value="all">Todas Categorias</option>
                {vault.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ flex: 1 }}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} /> Importar CSV/OFX
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ flex: 1 }}
                onClick={handleExportCSV}
              >
                <Download size={14} /> Exportar CSV
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.ofx,.txt"
                style={{ display: 'none' }}
                onChange={handleStatementFile}
              />
            </div>
          </div>

          {groupedByDate.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 28 }}>
              Nenhum lançamento encontrado neste filtro.
            </div>
          ) : (
            groupedByDate.map(([dateISO, items]) => (
              <div key={dateISO} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    padding: '2px 4px',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>{formatDateShortBR(dateISO)}</span>
                  <span className="tabular">
                    {items.length} mov.
                  </span>
                </div>
                {items.map((tx) => {
                  const cat = catMap.get(tx.categoryId);
                  const sourceLabel =
                    tx.paymentMethod === 'credit' && tx.cardId
                      ? cardMap.get(tx.cardId)?.name || 'Cartão'
                      : accMap.get(tx.accountId)?.name || 'Conta';
                  return (
                    <div key={tx.id} className="tx-row">
                      <div
                        className="cat-bubble"
                        style={{ background: `${cat?.color || '#64748B'}22` }}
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
                          <span>{sourceLabel}</span>
                          <span>• {cat?.name || 'Geral'}</span>
                          {tx.installmentTotal && (
                            <span className="pill" style={{ padding: '1px 6px', fontSize: 10 }}>
                              {tx.installmentIndex}/{tx.installmentTotal}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="tx-right">
                        <div
                          className={`tx-amount tabular ${
                            tx.kind === 'income'
                              ? 'income'
                              : tx.kind === 'expense'
                                ? 'expense'
                                : ''
                          }`}
                        >
                          {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
                          {formatBRL(tx.amountCents, masked)}
                        </div>
                        <button
                          type="button"
                          className={`paid-toggle ${tx.paid ? 'done' : 'pending'}`}
                          onClick={() => toggleTransactionPaid(tx.id)}
                        >
                          {tx.paid ? 'Pago' : 'Pendente'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => setShowRecForm((v) => !v)}
            >
              <Plus size={16} /> Nova Conta / Salário Fixo
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                const n = materializeMonth(selectedMonth);
                setImportNotice(
                  n > 0
                    ? `${n} conta(s) fixa(s) gerada(s) em ${selectedMonth}.`
                    : 'Todas as recorrências ativas deste mês já foram geradas.',
                );
                window.setTimeout(() => setImportNotice(''), 2500);
              }}
            >
              <Repeat size={15} /> Gerar Mês
            </button>
          </div>

          {showRecForm && (
            <form onSubmit={handleCreateRecurring} className="card form-grid">
              <div className="segmented">
                <button
                  type="button"
                  className={`segmented-btn ${recKind === 'expense' ? 'active' : ''}`}
                  onClick={() => {
                    setRecKind('expense');
                    const c = vault.categories.find((x) => x.kind === 'expense');
                    if (c) setRecCat(c.id);
                  }}
                >
                  Despesa Fixa
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${recKind === 'income' ? 'active' : ''}`}
                  onClick={() => {
                    setRecKind('income');
                    const c = vault.categories.find((x) => x.kind === 'income');
                    if (c) setRecCat(c.id);
                  }}
                >
                  Receita Fixa
                </button>
              </div>
              <input
                className="input"
                placeholder="Ex: Aluguel, Salário, Plano Celular..."
                value={recDesc}
                onChange={(e) => setRecDesc(e.target.value)}
                required
              />
              <div className="form-row-2">
                <input
                  className="input tabular"
                  inputMode="decimal"
                  placeholder="Valor (R$)"
                  value={recAmount}
                  onChange={(e) => setRecAmount(e.target.value)}
                  required
                />
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={28}
                  placeholder="Dia (1-28)"
                  value={recDay}
                  onChange={(e) => setRecDay(e.target.value)}
                />
              </div>
              <div className="form-row-2">
                <select className="select" value={recCat} onChange={(e) => setRecCat(e.target.value)}>
                  {vault.categories
                    .filter((c) => c.kind === recKind)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
                <select className="select" value={recAcc} onChange={(e) => setRecAcc(e.target.value)}>
                  {vault.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row-2">
                <select
                  className="select"
                  value={recFreq}
                  onChange={(e) => setRecFreq(e.target.value as RecurringFrequency)}
                >
                  <option value="monthly">Mensal</option>
                  <option value="weekly">Semanal</option>
                  <option value="yearly">Anual</option>
                </select>
                <select
                  className="select"
                  value={recMethod}
                  onChange={(e) => setRecMethod(e.target.value as PaymentMethod)}
                >
                  <option value="pix">Pix</option>
                  <option value="boleto">Boleto</option>
                  <option value="debit">Débito</option>
                  <option value="credit">Cartão Crédito</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary btn-block">
                <Check size={16} /> Salvar Recorrência
              </button>
            </form>
          )}

          {vault.recurringRules.map((rule) => {
            const cat = catMap.get(rule.categoryId);
            return (
              <div key={rule.id} className="tx-row" style={{ opacity: rule.active ? 1 : 0.6 }}>
                <div
                  className="cat-bubble"
                  style={{ background: `${cat?.color || '#64748B'}22` }}
                >
                  <CategoryIcon name={cat?.icon || 'Repeat'} size={18} color={cat?.color} />
                </div>
                <div className="tx-main">
                  <div className="tx-title">{rule.description}</div>
                  <div className="tx-meta">
                    <span>Dia {rule.dayOfMonth}</span>
                    <span>• {rule.frequency === 'monthly' ? 'Mensal' : rule.frequency === 'weekly' ? 'Semanal' : 'Anual'}</span>
                    <span>• {cat?.name}</span>
                  </div>
                </div>
                <div className="tx-right">
                  <div className={`tx-amount tabular ${rule.kind}`}>
                    {formatBRL(rule.amountCents, masked)}
                  </div>
                  <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => updateRecurringRule({ ...rule, active: !rule.active })}
                      title={rule.active ? 'Pausar' : 'Ativar'}
                    >
                      {rule.active ? <Pause size={12} /> : <Play size={12} />}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => deleteRecurringRule(rule.id)}
                      title="Excluir"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Preview Importação CSV/OFX */}
      {importRows && (
        <div className="sheet-backdrop" onClick={() => setImportRows(null)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <h3 className="sheet-title">Importar Extrato ({importRows.length} linhas)</h3>
              <button type="button" className="icon-btn" onClick={() => setImportRows(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="form-grid">
              <div>
                <label className="field-label">Conta de destino</label>
                <select
                  className="select"
                  value={importAccountId}
                  onChange={(e) => setImportAccountId(e.target.value)}
                >
                  {vault.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {importRows.slice(0, 40).map((r) => (
                  <div key={r.id} className="tx-row" style={{ opacity: r.isDuplicate ? 0.45 : 1 }}>
                    <div className="tx-main">
                      <div className="tx-title">{r.description}</div>
                      <div className="tx-meta">
                        <span>{r.dateISO || todayISO()}</span>
                        {r.isDuplicate && <span className="pill warn">Duplicado</span>}
                      </div>
                    </div>
                    <div className={`tx-amount tabular ${r.kind}`}>
                      {r.kind === 'income' ? '+' : '-'}
                      {formatBRL(r.amountCents)}
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" className="btn btn-primary btn-block" onClick={confirmImport}>
                Importar {importRows.filter((r) => !r.isDuplicate).length} Novos Lançamentos
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
