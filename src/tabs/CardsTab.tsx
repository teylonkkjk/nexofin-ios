import {
  Check,
  CreditCard as CardIcon,
  Plus,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { getCardInvoiceSummary } from '../core/financeEngine';
import {
  formatBRL,
  formatDateBR,
  formatDateShortBR,
  getMonthLabelBR,
  parseBRLToCents,
  shiftMonth,
} from '../core/money';
import type { CardBrand, Transaction } from '../core/types';
import { useFinance } from '../store/useFinanceStore';

const STATUS_BADGES = {
  empty: { label: 'Sem compras', cls: 'pill' },
  open: { label: 'Fatura Aberta', cls: 'pill good' },
  closed: { label: 'Fatura Fechada', cls: 'pill warn' },
  paid: { label: 'Fatura Paga', cls: 'pill good' },
  overdue: { label: 'Vencida', cls: 'pill danger' },
};

export function CardsTab({
  onEditTx,
  onNewCardPurchase,
}: {
  onEditTx: (tx: Transaction) => void;
  onNewCardPurchase: (cardId: string) => void;
}) {
  const {
    vault,
    selectedMonth,
    addCreditCard,
    deleteCreditCard,
    payCardInvoice,
    toggleTransactionPaid,
  } = useFinance();

  const masked = vault.appSettings.hideValues;
  const [selectedCardId, setSelectedCardId] = useState(
    vault.creditCards[0]?.id || '',
  );
  const [showAddCard, setShowAddCard] = useState(false);
  const [payAccountId, setPayAccountId] = useState(
    vault.accounts[0]?.id || '',
  );

  // Form Novo Cartão
  const [name, setName] = useState('');
  const [brand, setBrand] = useState<CardBrand>('mastercard');
  const [last4, setLast4] = useState('1234');
  const [limitText, setLimitText] = useState('5000,00');
  const [closingDay, setClosingDay] = useState('10');
  const [dueDay, setDueDay] = useState('17');
  const [color, setColor] = useState('#7C3AED');

  const activeCard =
    vault.creditCards.find((c) => c.id === selectedCardId) ||
    vault.creditCards[0];

  const catMap = new Map(vault.categories.map((c) => [c.id, c]));

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    const limitCents = parseBRLToCents(limitText);
    if (!name.trim() || limitCents <= 0) return;
    addCreditCard({
      name: name.trim(),
      brand,
      last4: last4.replace(/\D/g, '').slice(0, 4).padStart(4, '0'),
      limitCents,
      closingDay: Math.max(1, Math.min(28, Number.parseInt(closingDay, 10) || 10)),
      dueDay: Math.max(1, Math.min(28, Number.parseInt(dueDay, 10) || 17)),
      color,
      defaultAccountId: vault.accounts[0]?.id,
    });
    setName('');
    setShowAddCard(false);
  };

  const invoiceSummary = activeCard
    ? getCardInvoiceSummary(activeCard, vault.transactions, selectedMonth)
    : null;

  const futureMonths = activeCard
    ? Array.from({ length: 5 }, (_, idx) => {
        const mk = shiftMonth(selectedMonth, idx);
        const s = getCardInvoiceSummary(activeCard, vault.transactions, mk);
        return { mk, label: getMonthLabelBR(mk), totalCents: s.invoiceTotalCents, unpaidCents: s.unpaidCents };
      })
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 className="section-title">
          <CardIcon size={17} color="var(--accent)" />
          Cartões & Faturas
        </h3>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => setShowAddCard(true)}
        >
          <Plus size={14} /> Novo Cartão
        </button>
      </div>

      {vault.creditCards.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28 }}>
          <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)', fontSize: 13.5 }}>
            Nenhum cartão cadastrado. Adicione seus cartões para controlar faturas, limite real e compras parceladas.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAddCard(true)}
          >
            <Plus size={16} /> Adicionar Primeiro Cartão
          </button>
        </div>
      ) : (
        <>
          <div className="chip-scroll">
            {vault.creditCards.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`filter-chip ${activeCard?.id === c.id ? 'active' : ''}`}
                onClick={() => setSelectedCardId(c.id)}
              >
                {c.name} (••{c.last4})
              </button>
            ))}
          </div>

          {activeCard && invoiceSummary && (
            <>
              <div
                className="credit-card-visual"
                style={{
                  background: `linear-gradient(135deg, ${activeCard.color} 0%, ${activeCard.gradientTo || '#0F172A'} 100%)`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: 12, opacity: 0.85, textTransform: 'uppercase' }}>
                      {activeCard.brand}
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>
                      {activeCard.name}
                    </div>
                  </div>
                  <span style={{ fontFamily: 'monospace', fontSize: 14, opacity: 0.9 }}>
                    •••• {activeCard.last4}
                  </span>
                </div>

                <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <div>
                    <div style={{ fontSize: 11, opacity: 0.8 }}>
                      Fatura de {getMonthLabelBR(selectedMonth)}
                    </div>
                    <div className="tabular" style={{ fontSize: 25, fontWeight: 800 }}>
                      {formatBRL(invoiceSummary.invoiceTotalCents, masked)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 11.5, opacity: 0.9 }}>
                    <div>Fecha {formatDateShortBR(invoiceSummary.closingDateISO)}</div>
                    <div>Vence {formatDateShortBR(invoiceSummary.dueDateISO)}</div>
                  </div>
                </div>

                <div style={{ marginTop: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, opacity: 0.9, marginBottom: 4 }}>
                    <span>Comprometido (incl. parcelas): {formatBRL(invoiceSummary.committedLimitCents, masked)}</span>
                    <span>Livre: {formatBRL(invoiceSummary.availableLimitCents, masked)}</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${invoiceSummary.utilizationPct}%`,
                        background: invoiceSummary.utilizationPct > 80 ? '#FCA5A5' : '#6EE7B7',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Ações da Fatura */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={STATUS_BADGES[invoiceSummary.status].cls}>
                    {STATUS_BADGES[invoiceSummary.status].label}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onNewCardPurchase(activeCard.id)}
                    >
                      <Plus size={13} /> Nova Compra
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => deleteCreditCard(activeCard.id)}
                      title="Excluir cartão"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {invoiceSummary.unpaidCents > 0 && vault.accounts.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select
                      className="select"
                      style={{ flex: 1 }}
                      value={payAccountId || activeCard.defaultAccountId || vault.accounts[0]?.id}
                      onChange={(e) => setPayAccountId(e.target.value)}
                    >
                      {vault.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          Debitar: {a.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        payCardInvoice(
                          activeCard.id,
                          selectedMonth,
                          payAccountId || activeCard.defaultAccountId || vault.accounts[0].id,
                        )
                      }
                    >
                      <Check size={15} /> Pagar {formatBRL(invoiceSummary.unpaidCents, masked)}
                    </button>
                  </div>
                )}

                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Previsão das próximas faturas:
                </div>
                <div className="chip-scroll">
                  {futureMonths.map((fm) => (
                    <div
                      key={fm.mk}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 12,
                        background: 'var(--bg-card-soft)',
                        border: '1px solid var(--border-subtle)',
                        minWidth: 102,
                        flexShrink: 0,
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{fm.label}</div>
                      <div className="tabular" style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                        {formatBRL(fm.totalCents, masked)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Itens da Fatura */}
              <div className="card">
                <div className="section-head">
                  <h4 className="section-title">
                    <Receipt size={15} />
                    Compras na Fatura ({invoiceSummary.items.length})
                  </h4>
                  <span className="section-sub">
                    Venc. {formatDateBR(invoiceSummary.dueDateISO)}
                  </span>
                </div>

                {invoiceSummary.items.length === 0 ? (
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    Nenhuma compra lançada nesta fatura.
                  </div>
                ) : (
                  <div className="list-stack">
                    {invoiceSummary.items.map((tx) => {
                      const cat = catMap.get(tx.categoryId);
                      return (
                        <div key={tx.id} className="tx-row">
                          <div
                            className="cat-bubble"
                            style={{ background: `${cat?.color || '#64748B'}22` }}
                          >
                            <CategoryIcon name={cat?.icon || 'Tag'} size={17} color={cat?.color} />
                          </div>
                          <div className="tx-main" style={{ cursor: 'pointer' }} onClick={() => onEditTx(tx)}>
                            <div className="tx-title">{tx.description}</div>
                            <div className="tx-meta">
                              <span>{formatDateShortBR(tx.dateISO)}</span>
                              {tx.installmentTotal && (
                                <span className="pill" style={{ padding: '1px 6px', fontSize: 10 }}>
                                  Parcela {tx.installmentIndex}/{tx.installmentTotal}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="tx-right">
                            <div className="tx-amount tabular expense">
                              {formatBRL(tx.amountCents, masked)}
                            </div>
                            <button
                              type="button"
                              className={`paid-toggle ${tx.paid ? 'done' : 'pending'}`}
                              onClick={() => toggleTransactionPaid(tx.id)}
                            >
                              {tx.paid ? 'Quitado' : 'Em aberto'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {showAddCard && (
        <div className="sheet-backdrop" onClick={() => setShowAddCard(false)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <h3 className="sheet-title">Novo Cartão de Crédito</h3>
              <button type="button" className="icon-btn" onClick={() => setShowAddCard(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateCard} className="form-grid">
              <div>
                <label className="field-label">Nome / Apelido do Cartão</label>
                <input
                  className="input"
                  placeholder="Ex: Nubank Roxinho, Santander SX..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="form-row-2">
                <div>
                  <label className="field-label">Bandeira</label>
                  <select className="select" value={brand} onChange={(e) => setBrand(e.target.value as CardBrand)}>
                    <option value="mastercard">Mastercard</option>
                    <option value="visa">Visa</option>
                    <option value="elo">Elo</option>
                    <option value="amex">Amex</option>
                    <option value="other">Outro</option>
                  </select>
                </div>
                <div>
                  <label className="field-label">4 últimos dígitos</label>
                  <input
                    className="input tabular"
                    maxLength={4}
                    value={last4}
                    onChange={(e) => setLast4(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="field-label">Limite Total (R$)</label>
                <input
                  className="input tabular"
                  inputMode="decimal"
                  value={limitText}
                  onChange={(e) => setLimitText(e.target.value)}
                />
              </div>
              <div className="form-row-2">
                <div>
                  <label className="field-label">Dia de Fechamento</label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={28}
                    value={closingDay}
                    onChange={(e) => setClosingDay(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Dia de Vencimento</label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={28}
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="field-label">Cor do Cartão</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {['#7C3AED', '#F97316', '#2563EB', '#10B981', '#1E293B', '#DC2626'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        background: c,
                        border: color === c ? '3px solid #fff' : 'none',
                      }}
                    />
                  ))}
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-block">
                <Check size={16} /> Salvar Cartão
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
