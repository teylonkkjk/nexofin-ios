import { Delete, Lock } from 'lucide-react';
import { useState } from 'react';
import { useFinance } from '../store/useFinanceStore';

export function PinLockScreen() {
  const { unlockWithPin, vault } = useFinance();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = async (digit: string) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(false);

    if (next.length === 4) {
      const ok = await unlockWithPin(next);
      if (!ok) {
        setError(true);
        window.setTimeout(() => setPin(''), 420);
      }
    }
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-primary)',
        padding: 24,
        gap: 20,
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: 20,
          background: 'linear-gradient(135deg, #10b981, #0284c7)',
          display: 'grid',
          placeItems: 'center',
          color: '#fff',
          boxShadow: '0 12px 30px rgba(16, 185, 129, 0.35)',
        }}
      >
        <Lock size={28} />
      </div>

      <div style={{ textAlign: 'center' }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>
          RS Finance · {vault.appSettings.userName}
        </h2>
        <p
          style={{
            margin: '6px 0 0',
            fontSize: 13,
            color: error ? 'var(--danger)' : 'var(--text-secondary)',
          }}
        >
          {error
            ? 'PIN incorreto. Tente novamente.'
            : 'Digite seu PIN de 4 dígitos para abrir'}
        </p>
      </div>

      <div style={{ display: 'flex', gap: 14, margin: '6px 0' }}>
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            style={{
              width: 15,
              height: 15,
              borderRadius: '50%',
              background:
                idx < pin.length
                  ? error
                    ? 'var(--danger)'
                    : 'var(--accent)'
                  : 'transparent',
              border: `2px solid ${
                error ? 'var(--danger)' : 'var(--border-strong)'
              }`,
              transition: 'all 0.15s ease',
            }}
          />
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 76px)',
          gap: 14,
          marginTop: 8,
        }}
      >
        {digits.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => handleDigit(d)}
            style={{
              height: 68,
              borderRadius: '50%',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-card)',
              fontSize: 24,
              fontWeight: 600,
            }}
          >
            {d}
          </button>
        ))}
        <div />
        <button
          type="button"
          onClick={() => handleDigit('0')}
          style={{
            height: 68,
            borderRadius: '50%',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-card)',
            fontSize: 24,
            fontWeight: 600,
          }}
        >
          0
        </button>
        <button
          type="button"
          onClick={() => {
            setError(false);
            setPin((p) => p.slice(0, -1));
          }}
          aria-label="Apagar dígito"
          style={{
            height: 68,
            borderRadius: '50%',
            border: 'none',
            background: 'transparent',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Delete size={24} />
        </button>
      </div>
    </div>
  );
}
