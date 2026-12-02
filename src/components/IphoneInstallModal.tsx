import { Check, Copy, RefreshCw, Share, Smartphone, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useFinance } from '../store/useFinanceStore';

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

  const cleanCurrentUrl =
    typeof window !== 'undefined'
      ? window.location.origin + window.location.pathname.replace(/index\.html$/, '')
      : '';
  const isHttpsRemote =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const targetUrl =
    (hasPcSync && syncState.lanUrl) || cleanCurrentUrl;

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

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 className="sheet-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Smartphone size={19} color="var(--accent)" />
            Instalar no seu iPhone 16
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
                alt="QR Code para abrir no iPhone"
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
                ? 'Aponte a Câmera do iPhone para abrir no Safari e instalar offline (não precisa do PC ligado):'
                : syncState.serverOnline
                  ? 'Conecte o iPhone no mesmo Wi-Fi do PC e aponte a Câmera:'
                  : 'Inicie iniciar-no-iphone.bat no PC para liberar o endereço Wi-Fi da rede local:'}
            </div>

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
                Abra o link no <strong style={{ color: 'var(--text-primary)' }}>Safari</strong> do seu iPhone 16.
              </li>
              <li>
                Toque no ícone <Share size={14} style={{ verticalAlign: 'middle' }} />{' '}
                <strong style={{ color: 'var(--text-primary)' }}>Compartilhar</strong> na barra inferior.
              </li>
              <li>
                Escolha <strong style={{ color: 'var(--accent)' }}>"Adicionar à Tela de Início"</strong> — o NexoFin abre em tela cheia e funciona até offline.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
