import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  Home,
  ListOrdered,
  Moon,
  Plus,
  QrCode,
  Sun,
  Target,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { IphoneInstallModal } from './components/IphoneInstallModal';
import { PinLockScreen } from './components/PinLockScreen';
import { QuickAddSheet } from './components/QuickAddSheet';
import { StartFreshModal } from './components/StartFreshModal';
import './core/fileExport';
import { getMonthLabelBR, shiftMonth } from './core/money';
import type { Transaction, TransactionKind } from './core/types';
import { FinanceProvider, useFinance } from './store/useFinanceStore';
import { CardsTab } from './tabs/CardsTab';
import { DashboardTab } from './tabs/DashboardTab';
import { PlanningTab } from './tabs/PlanningTab';
import { TransactionsTab } from './tabs/TransactionsTab';
import { WealthTab } from './tabs/WealthTab';

type MainTab = 'home' | 'transactions' | 'cards' | 'planning' | 'wealth';

function AppShell() {
  const {
    vault,
    isNativeApp,
    nativePlatform,
    hasPcSync,
    selectedMonth,
    setSelectedMonth,
    locked,
    syncState,
    updateAppSettings,
  } = useFinance();

  const [tab, setTab] = useState<MainTab>('home');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [quickAddCardId, setQuickAddCardId] = useState<string | undefined>(undefined);
  const [quickAddKind, setQuickAddKind] = useState<TransactionKind>('expense');
  const [installOpen, setInstallOpen] = useState(false);
  const [startFreshOpen, setStartFreshOpen] = useState(false);
  const [iphoneFrameMode, setIphoneFrameMode] = useState(false);

  // Abre modal do QR Code automaticamente ao acessar pelo iniciar-no-iphone.bat (?install=1)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('install') === '1') {
      setInstallOpen(true);
    }
  }, []);

  // Suporte ao botão/gesto Voltar no Android (Xiaomi MIUI/HyperOS e demais)
  useEffect(() => {
    window.__nexofinHandleBack = () => {
      if (quickAddOpen) {
        setQuickAddOpen(false);
        setEditingTx(null);
        setQuickAddCardId(undefined);
        return true;
      }
      if (installOpen) {
        setInstallOpen(false);
        return true;
      }
      if (startFreshOpen) {
        setStartFreshOpen(false);
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    };
    return () => {
      delete window.__nexofinHandleBack;
    };
  }, [quickAddOpen, installOpen, startFreshOpen, tab]);

  if (locked) {
    return <PinLockScreen />;
  }

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setQuickAddCardId(undefined);
    setQuickAddOpen(true);
  };

  const openNewTx = (kind: TransactionKind = 'expense', cardId?: string) => {
    setEditingTx(null);
    setQuickAddKind(kind);
    setQuickAddCardId(cardId);
    setQuickAddOpen(true);
  };

  return (
    <div className={`app-viewport ${iphoneFrameMode ? 'iphone-frame-mode' : ''}`}>
      <div className="app-shell">
        <main className="app-scroll">
          {/* Top Bar */}
          <header className="top-header">
            <div className="brand-row">
              <div className="brand-badge">RS</div>
              <div style={{ minWidth: 0 }}>
                <div className="brand-greeting">
                  Olá, {vault.appSettings.userName || 'Você'}
                </div>
                <div className="brand-sub">
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background:
                        isNativeApp || !hasPcSync || syncState.serverOnline
                          ? '#10B981'
                          : '#64748B',
                      display: 'inline-block',
                    }}
                  />
                  <span>
                    {nativePlatform === 'android'
                      ? 'App Nativo Android • 100% Offline'
                      : nativePlatform === 'ios'
                        ? 'App Nativo iOS • 100% Offline'
                        : !hasPcSync
                          ? 'App Offline HTTPS • Seguro'
                          : syncState.serverOnline
                            ? 'Sync Wi-Fi ativo'
                            : 'Armazenamento local'}
                  </span>
                </div>
              </div>
            </div>

            <div className="header-actions">
              {!isNativeApp && (
                <button
                  type="button"
                  className="icon-btn accent"
                  onClick={() => setInstallOpen(true)}
                  title="Instalar no celular (Android / iPhone)"
                  aria-label="Instalar no celular (Android / iPhone)"
                >
                  <QrCode size={17} />
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  updateAppSettings({ hideValues: !vault.appSettings.hideValues })
                }
                title="Ocultar valores"
                aria-label="Ocultar ou mostrar valores"
              >
                {vault.appSettings.hideValues ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  updateAppSettings({
                    theme: vault.appSettings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                title="Alternar tema"
                aria-label="Alternar tema escuro/claro"
              >
                {vault.appSettings.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </button>
            </div>
          </header>

          {/* Seletor de Mês */}
          <div className="month-bar">
            <button
              type="button"
              className="month-nav-btn"
              onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}
              aria-label="Mês anterior"
            >
              <ChevronLeft size={17} />
            </button>
            <span className="month-label">{getMonthLabelBR(selectedMonth, true)}</span>
            <button
              type="button"
              className="month-nav-btn"
              onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}
              aria-label="Próximo mês"
            >
              <ChevronRight size={17} />
            </button>
          </div>

          {/* Conteúdo da Aba Ativa */}
          {tab === 'home' && (
            <DashboardTab
              onEditTx={openEditTx}
              onOpenStartFresh={() => setStartFreshOpen(true)}
              onNavigateTab={(t) => setTab(t)}
            />
          )}
          {tab === 'transactions' && <TransactionsTab onEditTx={openEditTx} />}
          {tab === 'cards' && (
            <CardsTab
              onEditTx={openEditTx}
              onNewCardPurchase={(cardId) => openNewTx('expense', cardId)}
            />
          )}
          {tab === 'planning' && <PlanningTab />}
          {tab === 'wealth' && (
            <WealthTab
              onOpenInstall={() => setInstallOpen(true)}
              onOpenStartFresh={() => setStartFreshOpen(true)}
              iphoneFrameMode={iphoneFrameMode}
              onToggleIphoneFrame={() => setIphoneFrameMode((v) => !v)}
            />
          )}
        </main>

        {/* Botão Flutuante + Lançamento Rápido */}
        <button
          type="button"
          className="fab-btn"
          onClick={() => openNewTx('expense')}
          aria-label="Novo lançamento"
        >
          <Plus size={25} strokeWidth={2.6} />
        </button>

        {/* Barra Inferior Estilo iOS */}
        <div className="bottom-nav-wrap">
          <nav className="bottom-nav" aria-label="Navegação principal">
            <button
              type="button"
              className={`nav-item ${tab === 'home' ? 'active' : ''}`}
              onClick={() => setTab('home')}
            >
              <Home size={20} />
              <span>Início</span>
            </button>
            <button
              type="button"
              className={`nav-item ${tab === 'transactions' ? 'active' : ''}`}
              onClick={() => setTab('transactions')}
            >
              <ListOrdered size={20} />
              <span>Extrato</span>
            </button>
            <button
              type="button"
              className={`nav-item ${tab === 'cards' ? 'active' : ''}`}
              onClick={() => setTab('cards')}
            >
              <CreditCard size={20} />
              <span>Cartões</span>
            </button>
            <button
              type="button"
              className={`nav-item ${tab === 'planning' ? 'active' : ''}`}
              onClick={() => setTab('planning')}
            >
              <Target size={20} />
              <span>Planejar</span>
            </button>
            <button
              type="button"
              className={`nav-item ${tab === 'wealth' ? 'active' : ''}`}
              onClick={() => setTab('wealth')}
            >
              <Wallet size={20} />
              <span>Patrimônio</span>
            </button>
          </nav>
        </div>

        {/* Modais iOS Bottom Sheet */}
        <QuickAddSheet
          open={quickAddOpen}
          onClose={() => {
            setQuickAddOpen(false);
            setEditingTx(null);
            setQuickAddCardId(undefined);
          }}
          editingTx={editingTx}
          defaultKind={quickAddKind}
          defaultCardId={quickAddCardId}
        />

        <IphoneInstallModal
          open={installOpen}
          onClose={() => setInstallOpen(false)}
        />

        <StartFreshModal
          open={startFreshOpen}
          onClose={() => setStartFreshOpen(false)}
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <FinanceProvider>
      <AppShell />
    </FinanceProvider>
  );
}
