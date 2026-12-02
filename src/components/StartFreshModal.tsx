import { Rocket, X } from 'lucide-react';
import { useState } from 'react';
import { parseBRLToCents } from '../core/money';
import { useFinance } from '../store/useFinanceStore';

export function StartFreshModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { startFresh, vault } = useFinance();
  const [name, setName] = useState(vault.appSettings.userName || '');
  const [accountName, setAccountName] = useState('');
  const [institution, setInstitution] = useState('');
  const [balanceText, setBalanceText] = useState('0,00');
  const [incomeText, setIncomeText] = useState('');

  if (!open) return null;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    startFresh(
      name,
      accountName.trim() || 'Conta Principal',
      institution.trim() || 'Banco',
      parseBRLToCents(balanceText),
      parseBRLToCents(incomeText),
    );
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 className="sheet-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Rocket size={18} color="var(--accent)" />
            Configurar Minha Conta Real
          </h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p style={{ marginTop: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
          Informe seus dados reais para começar. Nenhum valor fictício é criado sem você preencher.
        </p>

        <form onSubmit={handleConfirm} className="form-grid">
          <div>
            <label className="field-label">Seu Nome</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Teylon"
            />
          </div>

          <div className="form-row-2">
            <div>
              <label className="field-label">Nome da Conta Principal</label>
              <input
                className="input"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Ex: NuConta, Itaú, Carteira..."
                required
              />
            </div>
            <div>
              <label className="field-label">Banco / Instituição</label>
              <input
                className="input"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Ex: Nubank, Itaú..."
              />
            </div>
          </div>

          <div>
            <label className="field-label">Saldo atual real nessa conta (R$)</label>
            <input
              className="input tabular"
              inputMode="decimal"
              value={balanceText}
              onChange={(e) => setBalanceText(e.target.value)}
              placeholder="0,00"
            />
          </div>

          <div>
            <label className="field-label">Renda mensal aproximada (R$, opcional)</label>
            <input
              className="input tabular"
              inputMode="decimal"
              value={incomeText}
              onChange={(e) => setIncomeText(e.target.value)}
              placeholder="Ex: 5000,00 (deixe vazio se variável)"
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block">
            Salvar Dados Reais e Começar
          </button>
        </form>
      </div>
    </div>
  );
}
