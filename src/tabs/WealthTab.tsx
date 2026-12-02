import {
  Check,
  Cloud,
  CloudOff,
  Download,
  Lock,
  Plus,
  RefreshCw,
  Rocket,
  Smartphone,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { AreaLineChart, DonutChart } from '../components/Charts';
import {
  computeNetWorth,
  simulateCompoundInterest,
} from '../core/financeEngine';
import { exportVaultJSON } from '../core/importExport';
import {
  formatBRL,
  formatCompactBRL,
  parseBRLToCents,
} from '../core/money';
import type {
  AccountType,
  InvestmentCategory,
} from '../core/types';
import { useFinance } from '../store/useFinanceStore';

const INV_COLORS: Record<InvestmentCategory, string> = {
  tesouro: '#10B981',
  cdb: '#3B82F6',
  lci_lca: '#06B6D4',
  fii: '#8B5CF6',
  stock: '#F97316',
  etf: '#EC4899',
  crypto: '#F59E0B',
  fund: '#64748B',
};

const INV_LABELS: Record<InvestmentCategory, string> = {
  tesouro: 'Tesouro Direto',
  cdb: 'CDB / Renda Fixa',
  lci_lca: 'LCI / LCA',
  fii: 'Fundos Imobiliários',
  stock: 'Ações',
  etf: 'ETFs',
  crypto: 'Cripto',
  fund: 'Fundos',
};

export function WealthTab({
  onOpenInstall,
  onOpenStartFresh,
  iphoneFrameMode,
  onToggleIphoneFrame,
}: {
  onOpenInstall: () => void;
  onOpenStartFresh: () => void;
  iphoneFrameMode: boolean;
  onToggleIphoneFrame: () => void;
}) {
  const {
    vault,
    isNativeIos,
    hasPcSync,
    syncState,
    pushToServer,
    pullFromServer,
    addAccount,
    deleteAccount,
    addInvestment,
    deleteInvestment,
    updateAppSettings,
    setPinCode,
    clearAllData,
    replaceVaultFromJSON,
  } = useFinance();

  const masked = vault.appSettings.hideValues;
  const netWorth = computeNetWorth(vault);
  const [subTab, setSubTab] = useState<'accounts' | 'investments' | 'simulator' | 'settings'>('accounts');

  // Nova Conta
  const [showAccForm, setShowAccForm] = useState(false);
  const [accName, setAccName] = useState('');
  const [accInst, setAccInst] = useState('');
  const [accType, setAccType] = useState<AccountType>('checking');
  const [accBal, setAccBal] = useState('0,00');
  const [accColor, setAccColor] = useState('#10B981');

  // Novo Investimento
  const [showInvForm, setShowInvForm] = useState(false);
  const [invName, setInvName] = useState('');
  const [invInst, setInvInst] = useState('');
  const [invCat, setInvCat] = useState<InvestmentCategory>('tesouro');
  const [invInvested, setInvInvested] = useState('');
  const [invCurrent, setInvCurrent] = useState('');
  const [invYield, setInvYield] = useState('11.5');

  // Simulador Juros Compostos
  const [simInitial, setSimInitial] = useState(5000);
  const [simMonthly, setSimMonthly] = useState(1000);
  const [simRate, setSimRate] = useState(11.5);
  const [simYears, setSimYears] = useState(10);

  // PIN & Ajustes
  const [newPin, setNewPin] = useState('');
  const [notice, setNotice] = useState('');
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const simResult = simulateCompoundInterest(
    simInitial * 100,
    simMonthly * 100,
    simRate,
    simYears,
  );

  const totalInvested = vault.investments.reduce((s, i) => s + i.investedCents, 0);
  const totalInvCurrent = vault.investments.reduce((s, i) => s + i.currentCents, 0);
  const invProfit = totalInvCurrent - totalInvested;
  const invProfitPct = totalInvested > 0 ? ((invProfit / totalInvested) * 100).toFixed(1) : '0.0';

  const invByClass = Object.entries(
    vault.investments.reduce<Record<string, number>>((acc, item) => {
      acc[item.category] = (acc[item.category] ?? 0) + item.currentCents;
      return acc;
    }, {}),
  ).map(([cat, value]) => ({
    label: INV_LABELS[cat as InvestmentCategory] || cat,
    value,
    color: INV_COLORS[cat as InvestmentCategory] || '#64748B',
  }));

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    addAccount({
      name: accName.trim(),
      institution: accInst.trim() || 'Banco',
      type: accType,
      initialBalanceCents: parseBRLToCents(accBal),
      color: accColor,
    });
    setAccName('');
    setAccInst('');
    setAccBal('0,00');
    setShowAccForm(false);
  };

  const handleAddInv = (e: React.FormEvent) => {
    e.preventDefault();
    const investedCents = parseBRLToCents(invInvested);
    const currentCents = parseBRLToCents(invCurrent) || investedCents;
    if (!invName.trim() || currentCents <= 0) return;
    addInvestment({
      name: invName.trim(),
      institution: invInst.trim() || 'Corretora',
      category: invCat,
      investedCents,
      currentCents,
      annualYieldPct: Number.parseFloat(invYield.replace(',', '.')) || 10,
      liquidity: 'daily',
    });
    setInvName('');
    setInvInvested('');
    setInvCurrent('');
    setShowInvForm(false);
  };

  const handleExportJSON = () => {
    const raw = exportVaultJSON(vault);
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexofin-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      replaceVaultFromJSON(text);
      setNotice('Backup restaurado com sucesso!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao ler backup.');
    }
    e.target.value = '';
    window.setTimeout(() => setNotice(''), 3000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="segmented">
        {[
          { id: 'accounts', label: 'Contas' },
          { id: 'investments', label: 'Investir' },
          { id: 'simulator', label: 'Simular' },
          { id: 'settings', label: 'Ajustes' },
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

      {notice && (
        <div className="pill good" style={{ justifyContent: 'center', padding: 8 }}>
          {notice}
        </div>
      )}

      {subTab === 'accounts' && (
        <>
          <div className="card">
            <div className="section-head">
              <h3 className="section-title">
                <Wallet size={16} color="var(--accent)" />
                Balanço Patrimonial
              </h3>
            </div>
            <div className="form-row-2">
              <div style={{ padding: 10, borderRadius: 12, background: 'var(--bg-card-soft)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Ativos Totais</div>
                <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>
                  {formatBRL(netWorth.totalAssetsCents, masked)}
                </div>
              </div>
              <div style={{ padding: 10, borderRadius: 12, background: 'var(--bg-card-soft)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Passivos / Faturas</div>
                <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--danger)' }}>
                  {formatBRL(netWorth.totalLiabilitiesCents, masked)}
                </div>
              </div>
            </div>
            <div style={{ marginTop: 10, textAlign: 'center', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Patrimônio Líquido Real:{' '}
              <strong className="tabular" style={{ color: 'var(--text-primary)', fontSize: 15 }}>
                {formatBRL(netWorth.netWorthCents, masked)}
              </strong>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAccForm((v) => !v)}
          >
            <Plus size={16} /> Nova Conta / Carteira
          </button>

          {showAccForm && (
            <form onSubmit={handleAddAccount} className="card form-grid">
              <input
                className="input"
                placeholder="Nome da Conta (Ex: Nubank, Caixa, Mercado Pago)"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                required
              />
              <div className="form-row-2">
                <input
                  className="input"
                  placeholder="Instituição"
                  value={accInst}
                  onChange={(e) => setAccInst(e.target.value)}
                />
                <select
                  className="select"
                  value={accType}
                  onChange={(e) => setAccType(e.target.value as AccountType)}
                >
                  <option value="checking">Conta Corrente</option>
                  <option value="savings">Poupança</option>
                  <option value="wallet">Carteira Digital</option>
                  <option value="cash">Dinheiro</option>
                  <option value="meal_voucher">Vale Ref./Alim.</option>
                </select>
              </div>
              <div className="form-row-2">
                <input
                  className="input tabular"
                  inputMode="decimal"
                  placeholder="Saldo Inicial (R$)"
                  value={accBal}
                  onChange={(e) => setAccBal(e.target.value)}
                />
                <input
                  type="color"
                  className="input"
                  style={{ height: 42, padding: 4 }}
                  value={accColor}
                  onChange={(e) => setAccColor(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block">
                Salvar Conta
              </button>
            </form>
          )}

          <div className="list-stack">
            {vault.accounts.map((acc) => {
              const bal = netWorth.accountBalances[acc.id] ?? 0;
              return (
                <div key={acc.id} className="tx-row">
                  <div
                    className="cat-bubble"
                    style={{ background: `${acc.color}25`, color: acc.color, fontWeight: 800, fontSize: 13 }}
                  >
                    {acc.institution.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="tx-main">
                    <div className="tx-title">{acc.name}</div>
                    <div className="tx-meta">{acc.institution}</div>
                  </div>
                  <div className="tx-right" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className={`tx-amount tabular ${bal >= 0 ? 'income' : 'expense'}`}>
                      {formatBRL(bal, masked)}
                    </div>
                    {vault.accounts.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => deleteAccount(acc.id)}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {subTab === 'investments' && (
        <>
          <div className="card">
            <div className="section-head">
              <h3 className="section-title">
                <TrendingUp size={16} color="var(--accent)" />
                Carteira de Investimentos
              </h3>
              <span className={`pill ${invProfit >= 0 ? 'good' : 'danger'} tabular`}>
                {invProfit >= 0 ? '+' : ''}
                {invProfitPct}%
              </span>
            </div>

            {vault.investments.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Nenhum ativo cadastrado ainda. Adicione Tesouro Selic, CDBs, FIIs ou Ações.
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <DonutChart
                  slices={invByClass}
                  centerTop="Patrimônio"
                  centerBottom={formatCompactBRL(totalInvCurrent, masked)}
                />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Total Aplicado: <strong className="tabular">{formatBRL(totalInvested, masked)}</strong>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Valor Atual: <strong className="tabular">{formatBRL(totalInvCurrent, masked)}</strong>
                  </div>
                  <div style={{ fontSize: 12, color: invProfit >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
                    Lucro Acumulado: <strong className="tabular">{formatBRL(invProfit, masked)}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowInvForm((v) => !v)}
          >
            <Plus size={16} /> Novo Ativo / Aplicação
          </button>

          {showInvForm && (
            <form onSubmit={handleAddInv} className="card form-grid">
              <input
                className="input"
                placeholder="Nome (Ex: Tesouro Selic 2029, HGLG11, CDB Inter)"
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                required
              />
              <div className="form-row-2">
                <select
                  className="select"
                  value={invCat}
                  onChange={(e) => setInvCat(e.target.value as InvestmentCategory)}
                >
                  {Object.entries(INV_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  placeholder="Corretora"
                  value={invInst}
                  onChange={(e) => setInvInst(e.target.value)}
                />
              </div>
              <div className="form-row-2">
                <input
                  className="input tabular"
                  inputMode="decimal"
                  placeholder="Valor Aplicado R$"
                  value={invInvested}
                  onChange={(e) => setInvInvested(e.target.value)}
                  required
                />
                <input
                  className="input tabular"
                  inputMode="decimal"
                  placeholder="Valor Atual R$"
                  value={invCurrent}
                  onChange={(e) => setInvCurrent(e.target.value)}
                />
              </div>
              <input
                className="input tabular"
                inputMode="decimal"
                placeholder="Rentabilidade estimada (% a.a.)"
                value={invYield}
                onChange={(e) => setInvYield(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-block">
                Adicionar Investimento
              </button>
            </form>
          )}

          <div className="list-stack">
            {vault.investments.map((inv) => {
              const diff = inv.currentCents - inv.investedCents;
              return (
                <div key={inv.id} className="tx-row">
                  <div
                    className="cat-bubble"
                    style={{
                      background: `${INV_COLORS[inv.category]}22`,
                      color: INV_COLORS[inv.category],
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {inv.ticker || inv.category.slice(0, 3).toUpperCase()}
                  </div>
                  <div className="tx-main">
                    <div className="tx-title">{inv.name}</div>
                    <div className="tx-meta">
                      <span>{inv.institution}</span>
                      <span>• ~{inv.annualYieldPct}% a.a.</span>
                    </div>
                  </div>
                  <div className="tx-right" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div>
                      <div className="tx-amount tabular">{formatBRL(inv.currentCents, masked)}</div>
                      <div style={{ fontSize: 11, color: diff >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
                        {diff >= 0 ? '+' : ''}
                        {formatCompactBRL(diff, masked)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => deleteInvestment(inv.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {subTab === 'simulator' && (
        <div className="card form-grid">
          <h3 className="section-title">Simulador de Juros Compostos</h3>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span>Valor Inicial</span>
              <strong className="tabular">{formatBRL(simInitial * 100, masked)}</strong>
            </div>
            <input
              type="range"
              min={0}
              max={100000}
              step={500}
              value={simInitial}
              onChange={(e) => setSimInitial(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span>Aporte Mensal</span>
              <strong className="tabular">{formatBRL(simMonthly * 100, masked)}/mês</strong>
            </div>
            <input
              type="range"
              min={100}
              max={10000}
              step={100}
              value={simMonthly}
              onChange={(e) => setSimMonthly(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          <div className="form-row-2">
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span>Taxa Anual</span>
                <strong>{simRate.toFixed(1)}%</strong>
              </div>
              <input
                type="range"
                min={3}
                max={20}
                step={0.5}
                value={simRate}
                onChange={(e) => setSimRate(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span>Prazo</span>
                <strong>{simYears} anos</strong>
              </div>
              <input
                type="range"
                min={1}
                max={35}
                step={1}
                value={simYears}
                onChange={(e) => setSimYears(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <AreaLineChart
            points={simResult.points.map((p) => ({
              label: `${p.year}a`,
              primary: Math.round(p.totalCents / 100),
              secondary: Math.round(p.investedCents / 100),
            }))}
          />

          <div className="hero-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div style={{ padding: 10, borderRadius: 12, background: 'var(--accent-soft)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Total Acumulado</div>
              <div className="tabular" style={{ fontSize: 17, fontWeight: 800, color: 'var(--accent)' }}>
                {formatBRL(simResult.finalTotalCents, masked)}
              </div>
            </div>
            <div style={{ padding: 10, borderRadius: 12, background: 'var(--bg-card-soft)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Só em Juros</div>
              <div className="tabular" style={{ fontSize: 17, fontWeight: 800 }}>
                {formatBRL(simResult.totalInterestCents, masked)}
              </div>
            </div>
          </div>

          <div className="pill good" style={{ justifyContent: 'center', padding: 8 }}>
            Renda passiva estimada no final: {formatBRL(simResult.estimatedMonthlyPassiveIncomeCents, masked)}/mês
          </div>
        </div>
      )}

      {subTab === 'settings' && (
        <div className="form-grid">
          {!isNativeIos && (
            <div className="card form-grid">
              <div className="section-head" style={{ marginBottom: 0 }}>
                <h3 className="section-title">
                  {!hasPcSync || syncState.serverOnline ? (
                    <Cloud size={16} color="var(--accent)" />
                  ) : (
                    <CloudOff size={16} color="var(--text-secondary)" />
                  )}
                  {hasPcSync ? 'Sincronização Wi-Fi com seu PC' : 'Instalação Permanente no iPhone'}
                </h3>
                {hasPcSync && (
                  <span className={`pill ${syncState.serverOnline ? 'good' : ''}`}>
                    {syncState.serverOnline ? 'PC Conectado' : 'Offline Local'}
                  </span>
                )}
              </div>

              {hasPcSync && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={async () => {
                      const ok = await pushToServer();
                      setNotice(ok ? 'Enviado para o PC com sucesso!' : 'Inicie iniciar-no-iphone.bat no PC.');
                    }}
                  >
                    <Upload size={14} /> Enviar p/ PC
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ flex: 1 }}
                    onClick={async () => {
                      const ok = await pullFromServer();
                      setNotice(ok ? 'Atualizado a partir do PC!' : 'Sem dados novos no PC.');
                    }}
                  >
                    <RefreshCw size={14} /> Puxar do PC
                  </button>
                </div>
              )}

              <button type="button" className="btn btn-block" onClick={onOpenInstall}>
                <Smartphone size={16} color="var(--accent)" />
                Abrir QR Code & Instalar no iPhone 16
              </button>

              <button type="button" className="btn btn-block" onClick={onToggleIphoneFrame}>
                {iphoneFrameMode ? 'Desativar Moldura iPhone no PC' : 'Visualizar na Moldura iPhone 16 (393x852)'}
              </button>
            </div>
          )}

          <div className="card form-grid">
            <h3 className="section-title">
              <Lock size={16} color="var(--accent)" />
              Privacidade & Segurança (PIN)
            </h3>

            <div>
              <label className="field-label">Seu Nome na Saudação</label>
              <input
                className="input"
                value={vault.appSettings.userName}
                onChange={(e) => updateAppSettings({ userName: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input tabular"
                inputMode="numeric"
                maxLength={4}
                placeholder="PIN de 4 dígitos"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  if (newPin.length !== 4) return;
                  await setPinCode(newPin);
                  setNewPin('');
                  setNotice('PIN de 4 dígitos ativado!');
                }}
              >
                <Check size={14} /> Ativar PIN
              </button>
            </div>

            {vault.appSettings.pinHash && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={async () => {
                  await setPinCode(null);
                  setNotice('Bloqueio por PIN removido.');
                }}
              >
                Remover PIN Atual
              </button>
            )}
          </div>

          <div className="card form-grid">
            <h3 className="section-title">Backup & Dados</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={handleExportJSON}>
                <Download size={14} /> Exportar Backup JSON
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ flex: 1 }}
                onClick={() => jsonInputRef.current?.click()}
              >
                <Upload size={14} /> Restaurar JSON
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={handleImportJSON}
              />
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                onClick={onOpenStartFresh}
              >
                <Rocket size={14} /> Configuração Inicial
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ flex: 1 }}
                onClick={() => {
                  if (window.confirm('Tem certeza que deseja apagar todos os dados locais? Esta ação não pode ser desfeita.')) {
                    clearAllData();
                    setNotice('Todos os dados foram zerados.');
                  }
                }}
              >
                <Trash2 size={14} /> Zerar Todos os Dados
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
