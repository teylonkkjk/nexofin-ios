import {
  Check,
  Copy,
  Download,
  MoreVertical,
  RefreshCw,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useFinance } from '../store/useFinanceStore';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function IphoneInstallModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { hasPcSync, syncState, refreshServerInfo } = useFinance();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [platformTab, setPlatformTab] = useState<'android' | 'ios'>(() => {
    if (
      typeof navigator !== 'undefined' &&
      /iPhone|iPad|iPod/i.test(navigator.userAgent)
    ) {
      return 'ios';
    }
    return 'android';
  });
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installDone, setInstallDone] = useState(false);

  const cleanCurrentUrl =
    typeof window !== 'undefined'
      ? window.location.origin + window.location.pathname.replace(/index\.html$/, '')
      : '';
  const isHttpsRemote =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const targetUrl = (hasPcSync && syncState.lanUrl) || cleanCurrentUrl;

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    if (!open || !targetUrl) return;
    QRCode.toDataURL(targetUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#090B10',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [open, targetUrl]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignora em contextos bloqueados
    }
  };

  const handleInstallAndroidPwa = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallDone(true);
        setDeferredPrompt(null);
      }
    } catch {
      // ignora se o prompt expirar
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3
            className="sheet-title"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Smartphone size={19} color="var(--accent)" />
            Instalar no Celular (Android & iPhone)
          </h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="form-grid">
          <div
            className="card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 10,
            }}
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR Code para abrir no celular"
                style={{
                  width: 190,
                  height: 190,
                  borderRadius: 16,
                  background: '#fff',
                  padding: 8,
                }}
              />
            ) : (
              <div style={{ padding: 30, color: 'var(--text-secondary)' }}>
                Gerando QR Code...
              </div>
            )}

            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {isHttpsRemote
                ? 'Aponte a Câmera do seu Android/Xiaomi ou iPhone para abrir e instalar offline (não precisa do PC ligado):'
                : syncState.serverOnline
                  ? 'Conecte o celular (Android ou iPhone) no mesmo Wi-Fi do PC e aponte a Câmera:'
                  : 'Inicie iniciar-no-iphone.bat no PC para liberar o endereço Wi-Fi da rede local:'}
            </div>

            {deferredPrompt && !installDone && (
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={handleInstallAndroidPwa}
              >
                <Download size={16} />
                Instalar App Agora (Android)
              </button>
            )}

            {installDone && (
              <div className="pill good" style={{ padding: '6px 12px' }}>
                <Check size={14} /> App instalado na tela inicial!
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                width: '100%',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-strong)',
                borderRadius: 12,
                padding: '8px 10px',
              }}
            >
              <code
                style={{
                  flex: 1,
                  fontSize: 13,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  textAlign: 'left',
                }}
              >
                {targetUrl}
              </code>
              <button type="button" className="btn btn-sm" onClick={handleCopy}>
                {copied ? <Check size={14} color="var(--accent)" /> : <Copy size={14} />}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => refreshServerInfo()}
                title="Atualizar IP"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${platformTab === 'android' ? 'active' : ''}`}
              onClick={() => setPlatformTab('android')}
            >
              Android / Xiaomi
            </button>
            <button
              type="button"
              className={`segmented-btn ${platformTab === 'ios' ? 'active' : ''}`}
              onClick={() => setPlatformTab('ios')}
            >
              iPhone (iOS)
            </button>
          </div>

          {platformTab === 'android' ? (
            <div className="card">
              <div className="section-title" style={{ marginBottom: 8 }}>
                Como instalar em qualquer Android (Xiaomi, Samsung, Motorola):
              </div>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  fontSize: 13.5,
                  lineHeight: 1.55,
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <li>
                  <strong style={{ color: 'var(--text-primary)' }}>Pelo APK nativo (100% offline):</strong>{' '}
                  gere <code style={{ color: 'var(--accent)' }}>RS-Finance-Android.apk</code>{' '}
                  com <code style={{ color: 'var(--accent)' }}>publicar-e-gerar-apk.bat</code>{' '}
                  e envie o arquivo para o celular (WhatsApp/USB) para instalar.
                </li>
                <li>
                  <strong style={{ color: 'var(--text-primary)' }}>Ou direto pelo Chrome (sem cabo):</strong>{' '}
                  abra o link acima, toque em <MoreVertical size={14} style={{ verticalAlign: 'middle' }} />{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>Menu</strong> e escolha{' '}
                  <strong style={{ color: 'var(--accent)' }}>"Instalar aplicativo"</strong>{' '}
                  (ou "Adicionar à tela inicial").
                </li>
              </ol>
            </div>
          ) : (
            <div className="card">
              <div className="section-title" style={{ marginBottom: 8 }}>
                Como transformar em App nativo no iOS:
              </div>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  fontSize: 13.5,
                  lineHeight: 1.55,
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <li>
                  Abra o link no <strong style={{ color: 'var(--text-primary)' }}>Safari</strong> do seu iPhone.
                </li>
                <li>
                  Toque no ícone <Share size={14} style={{ verticalAlign: 'middle' }} />{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>Compartilhar</strong> na barra inferior.
                </li>
                <li>
                  Escolha <strong style={{ color: 'var(--accent)' }}>"Adicionar à Tela de Início"</strong> — o RS Finance abre em tela cheia e funciona até offline.
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
