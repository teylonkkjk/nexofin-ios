const MONTH_NAMES_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const MONTH_NAMES_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatBRL(cents: number, masked = false): string {
  if (masked) return 'R$ •••••';
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  const neg = safe < 0;
  const abs = Math.abs(safe) / 100;
  const formatted = abs.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${neg ? '-' : ''}R$ ${formatted}`;
}

export function formatCompactBRL(cents: number, masked = false): string {
  if (masked) return 'R$ •••';
  const abs = Math.abs(cents) / 100;
  const neg = cents < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${neg}R$ ${(abs / 1_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    const dec = k >= 100 ? 0 : 1;
    return `${neg}R$ ${k.toFixed(dec).replace('.', ',')}k`;
  }
  return formatBRL(cents, false);
}

/**
 * Converte strings monetárias brasileiras ou internacionais ("1.250,50", "1250.50", "R$ 89,90", "50")
 * para centavos inteiros. Retorna 0 quando inválido.
 */
export function parseBRLToCents(raw: string): number {
  if (!raw) return 0;
  let cleaned = raw.trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!cleaned) return 0;

  const isNeg = cleaned.startsWith('-');
  cleaned = cleaned.replace(/[+-]/g, '');

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  let normalized = cleaned;
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      // Formato pt-BR: 1.250,50
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // Formato en-US: 1,250.50
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    // Se tiver vários pontos ou exatamente 3 dígitos após o único ponto (ex: "1.200"), é separador de milhar
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  normalized = normalized.replace(/[^0-9.]/g, '');
  const val = Number.parseFloat(normalized);
  if (!Number.isFinite(val)) return 0;
  const cents = Math.round(val * 100);
  return isNeg ? -cents : cents;
}

export function todayISO(refDate: Date = new Date()): string {
  const y = refDate.getFullYear();
  const m = String(refDate.getMonth() + 1).padStart(2, '0');
  const d = String(refDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateBR(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function formatDateShortBR(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  const [, m, d] = iso.slice(0, 10).split('-');
  const idx = Number.parseInt(m, 10) - 1;
  return `${d} ${MONTH_NAMES_SHORT[idx] ?? m}`;
}

export function getMonthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number.parseInt(yStr, 10);
  const m = Number.parseInt(mStr, 10) - 1;
  const total = y * 12 + m + delta;
  const newY = Math.floor(total / 12);
  const newM = ((total % 12) + 12) % 12;
  return `${newY}-${String(newM + 1).padStart(2, '0')}`;
}

export function getMonthLabelBR(monthKey: string, full = false): string {
  const [yStr, mStr] = monthKey.split('-');
  const idx = Number.parseInt(mStr, 10) - 1;
  const list = full ? MONTH_NAMES_FULL : MONTH_NAMES_SHORT;
  const name = list[idx] ?? mStr;
  return `${name} ${yStr}`;
}

export function daysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number.parseInt(yStr, 10);
  const m = Number.parseInt(mStr, 10);
  return new Date(y, m, 0).getDate();
}

export function daysRemainingInMonth(
  monthKey: string,
  refDate: Date = new Date(),
): number {
  const currentKey = getMonthKey(todayISO(refDate));
  const totalDays = daysInMonth(monthKey);
  if (monthKey < currentKey) return 0;
  if (monthKey > currentKey) return totalDays;
  return Math.max(1, totalDays - refDate.getDate() + 1);
}

export function clampDayToMonth(monthKey: string, day: number): string {
  const maxDay = daysInMonth(monthKey);
  const clamped = Math.max(1, Math.min(maxDay, Math.round(day)));
  return `${monthKey}-${String(clamped).padStart(2, '0')}`;
}

export function uid(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-5);
  return `${prefix}_${ts}${rand}`;
}
