import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatBRL, parseBRLToCents, todayISO } from '../core/money';
import type { PaymentMethod, Transaction, TransactionKind } from '../core/types';
import { useFinance } from '../store/useFinanceStore';
import { CategoryIcon } from './CategoryIcon';

const METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'pix', label: 'Pix' },
  { id: 'debit', label: 'Débito' },
  { id: 'credit', label: 'Crédito' },
  { id: 'boleto', label: 'Boleto' },
  { id: 'cash', label: 'Dinheiro' },
];

export function QuickAddSheet({
  open,
  onClose,
  editingTx,
  defaultKind = 'expense',
  defaultCardId,
}: {
  open: boolean;
  onClose: () => void;
  editingTx?: Transaction | null;
  defaultKind?: TransactionKind;
  defaultCardId?: string;
}) {
  const {
    vault,
    addAccount,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  } = useFinance();

  const [kind, setKind] = useState<TransactionKind>(defaultKind);
  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [dateISO, setDateISO] = useState(todayISO());
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [newAccName, setNewAccName] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [cardId, setCardId] = useState('');
  const [installments, setInstallments] = useState(1);
  const [paid, setPaid] = useState(true);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTx) {
      setKind(editingTx.kind);
      setDescription(editingTx.description);
      setAmountText((editingTx.amountCents / 100).toFixed(2).replace('.', ','));
      setDateISO(editingTx.dateISO);
      setCategoryId(editingTx.categoryId);
      setAccountId(editingTx.accountId);
      setToAccountId(editingTx.toAccountId || '');
      setPaymentMethod(editingTx.paymentMethod);
      setCardId(editingTx.cardId || vault.creditCards[0]?.id || '');
      setInstallments(1);
      setPaid(editingTx.paid);
      setNotes(editingTx.notes || '');
    } else {
      const k = defaultCardId ? 'expense' : defaultKind;
      setKind(k);
      setDescription('');
      setAmountText('');
      setDateISO(todayISO());
      const firstCat = vault.categories.find(
        (c) => c.kind === (k === 'income' ? 'income' : 'expense'),
      );
      setCategoryId(firstCat?.id || vault.categories[0]?.id || '');
      setAccountId(vault.accounts[0]?.id || '');
      setNewAccName('');
      setToAccountId(vault.accounts[1]?.id || vault.accounts[0]?.id || '');
      setPaymentMethod(defaultCardId ? 'credit' : k === 'transfer' ? 'transfer' : 'pix');
      setCardId(defaultCardId || vault.creditCards[0]?.id || '');
      setInstallments(1);
      setPaid(!defaultCardId);
      setNotes('');
    }
  }, [open, editingTx, defaultKind, defaultCardId, vault.accounts, vault.categories, vault.creditCards]);

  if (!open) return null;

  const filteredCats = vault.categories.filter(
    (c) => c.kind === (kind === 'income' ? 'income' : 'expense'),
  );

  const handleKindChange = (nextKind: TransactionKind) => {
    setKind(nextKind);
    if (nextKind === 'income') {
      const firstInc = vault.categories.find((c) => c.kind === 'income');
      if (firstInc) setCategoryId(firstInc.id);
      if (paymentMethod === 'credit' || paymentMethod === 'transfer') {
        setPaymentMethod('pix');
      }
      setInstallments(1);
    } else if (nextKind === 'expense') {
      const firstExp = vault.categories.find((c) => c.kind === 'expense');
      if (firstExp) setCategoryId(firstExp.id);
      if (paymentMethod === 'transfer') setPaymentMethod('pix');
    } else {
      setPaymentMethod('transfer');
      setInstallments(1);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = parseBRLToCents(amountText);
    if (amountCents <= 0) {
      setError('Informe um valor maior que R$ 0,00.');
      return;
    }
    if (kind === 'transfer' && accountId === toAccountId) {
      setError('Escolha contas diferentes para transferir.');
      return;
    }
    if (paymentMethod === 'credit' && !cardId) {
      setError('Cadastre ou selecione um cartão de crédito.');
      return;
    }

    let resolvedAccountId = accountId;
    if (paymentMethod !== 'credit' && vault.accounts.length === 0) {
      const label = newAccName.trim() || 'Conta Principal';
      const createdAcc = addAccount({
        name: label,
        institution: label,
        type: 'checking',
        initialBalanceCents: 0,
        color: '#10B981',
      });
      resolvedAccountId = createdAcc.id;
    }

    if (!resolvedAccountId && paymentMethod !== 'credit') {
      setError('Selecione ou crie uma conta.');
      return;
    }

    if (editingTx) {
      updateTransaction({
        ...editingTx,
        kind,
        description: description.trim() || 'Lançamento',
        amountCents,
        dateISO,
        categoryId: categoryId || editingTx.categoryId,
        accountId: resolvedAccountId,
        toAccountId: kind === 'transfer' ? toAccountId : undefined,
        cardId: paymentMethod === 'credit' ? cardId : undefined,
        paymentMethod: kind === 'transfer' ? 'transfer' : paymentMethod,
        paid,
        notes: notes.trim() || undefined,
      });
    } else {
      addTransaction({
        kind,
        description:
          description.trim() ||
          (kind === 'transfer'
            ? 'Transferência entre contas'
            : filteredCats.find((c) => c.id === categoryId)?.name || 'Lançamento'),
        amountCents,
        dateISO,
        categoryId: categoryId || vault.categories[0]?.id || 'cat_grocery',
        accountId: resolvedAccountId,
        toAccountId: kind === 'transfer' ? toAccountId : undefined,
        cardId: paymentMethod === 'credit' ? cardId : undefined,
        paymentMethod: kind === 'transfer' ? 'transfer' : paymentMethod,
        paid,
        installments: kind === 'expense' ? installments : 1,
        notes: notes.trim() || undefined,
      });
    }

    onClose();
  };

  const amountPreview = parseBRLToCents(amountText);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 className="sheet-title">
            {editingTx ? 'Editar Lançamento' : 'Novo Lançamento'}
          </h3>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${kind === 'expense' ? 'active' : ''}`}
              onClick={() => handleKindChange('expense')}
            >
              Despesa
            </button>
            <button
              type="button"
              className={`segmented-btn ${kind === 'income' ? 'active' : ''}`}
              onClick={() => handleKindChange('income')}
            >
              Receita
            </button>
            <button
              type="button"
              className={`segmented-btn ${kind === 'transfer' ? 'active' : ''}`}
              onClick={() => handleKindChange('transfer')}
            >
              Transferir
            </button>
          </div>

          <div className="form-row-2">
            <div>
              <label className="field-label">Valor (R$)</label>
              <input
                className="input tabular"
                inputMode="decimal"
                placeholder="0,00"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                autoFocus={!editingTx}
              />
            </div>
            <div>
              <label className="field-label">Data</label>
              <input
                type="date"
                className="input"
                value={dateISO}
                onChange={(e) => setDateISO(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Descrição</label>
            <input
              className="input"
              placeholder={
                kind === 'income'
                  ? 'Ex: Salário, Freelance...'
                  : kind === 'transfer'
                    ? 'Ex: Reserva para NuConta'
                    : 'Ex: Mercado, Uber, Farmácia...'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {kind !== 'transfer' && (
            <div>
              <label className="field-label">Categoria</label>
              <div className="chip-scroll">
                {filteredCats.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`filter-chip ${categoryId === cat.id ? 'active' : ''}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                    onClick={() => setCategoryId(cat.id)}
                  >
                    <CategoryIcon
                      name={cat.icon}
                      size={14}
                      color={categoryId === cat.id ? '#fff' : cat.color}
                    />
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind !== 'transfer' && (
            <div>
              <label className="field-label">Forma de Pagamento</label>
              <div className="chip-scroll">
                {METHODS.filter((m) =>
                  kind === 'income' ? m.id !== 'credit' : true,
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`filter-chip ${paymentMethod === m.id ? 'active' : ''}`}
                    onClick={() => {
                      setPaymentMethod(m.id);
                      if (m.id === 'credit') {
                        setPaid(false);
                        if (!cardId && vault.creditCards[0]) {
                          setCardId(vault.creditCards[0].id);
                        }
                      }
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind === 'expense' && paymentMethod === 'credit' ? (
            <div className="form-row-2">
              <div>
                <label className="field-label">Cartão de Crédito</label>
                <select
                  className="select"
                  value={cardId}
                  onChange={(e) => setCardId(e.target.value)}
                >
                  {vault.creditCards.length === 0 ? (
                    <option value="">Nenhum cartão cadastrado</option>
                  ) : (
                    vault.creditCards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (••{c.last4})
                      </option>
                    ))
                  )}
                </select>
              </div>
              {!editingTx && (
                <div>
                  <label className="field-label">Parcelas</label>
                  <select
                    className="select"
                    value={installments}
                    onChange={(e) =>
                      setInstallments(Number.parseInt(e.target.value, 10))
                    }
                  >
                    {Array.from({ length: 24 }, (_, idx) => idx + 1).map((n) => (
                      <option key={n} value={n}>
                        {n === 1
                          ? 'À vista (1x)'
                          : `${n}x de ${
                              amountPreview > 0
                                ? formatBRL(Math.floor(amountPreview / n))
                                : '...'
                            }`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ) : (
            <div className={kind === 'transfer' ? 'form-row-2' : ''}>
              <div>
                <label className="field-label">
                  {kind === 'transfer'
                    ? 'Conta de Origem'
                    : kind === 'income'
                      ? 'Conta de Destino'
                      : 'Conta Debitada'}
                </label>
                {vault.accounts.length === 0 ? (
                  <input
                    className="input"
                    placeholder="Criar 1ª conta agora (ex: NuConta, Carteira)"
                    value={newAccName}
                    onChange={(e) => setNewAccName(e.target.value)}
                  />
                ) : (
                  <select
                    className="select"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                  >
                    {vault.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {kind === 'transfer' && (
                <div>
                  <label className="field-label">Conta de Destino</label>
                  <select
                    className="select"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                  >
                    {vault.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderRadius: 12,
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {paymentMethod === 'credit'
                ? 'Fatura / Parcela já paga?'
                : kind === 'income'
                  ? 'Receita já recebida?'
                  : 'Conta já paga?'}
            </span>
            <button
              type="button"
              className={`btn btn-sm ${paid ? 'btn-primary' : ''}`}
              onClick={() => setPaid((p) => !p)}
            >
              <Check size={14} />
              {paid ? 'Sim (Pago)' : 'Pendente'}
            </button>
          </div>

          <div>
            <label className="field-label">Observações (opcional)</label>
            <input
              className="input"
              placeholder="Anotação, comprovante ou detalhe..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error && (
            <div className="pill danger" style={{ justifyContent: 'center' }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block">
            <Check size={17} />
            {editingTx ? 'Salvar Alterações' : 'Confirmar Lançamento'}
          </button>

          {editingTx && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-danger btn-block"
                onClick={() => {
                  deleteTransaction(editingTx.id, false);
                  onClose();
                }}
              >
                Excluir este
              </button>
              {editingTx.installmentGroupId && (
                <button
                  type="button"
                  className="btn btn-danger btn-block"
                  onClick={() => {
                    deleteTransaction(editingTx.id, true);
                    onClose();
                  }}
                >
                  Excluir todas parcelas
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
