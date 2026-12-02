import { getTransactionCompetenceMonth } from './financeEngine';
import { formatDateBR, parseBRLToCents, todayISO } from './money';
import type {
  FinanceVault,
  PaymentMethod,
  Transaction,
  TransactionKind,
} from './types';

export interface ImportedStatementRow {
  id: string;
  dateISO: string;
  description: string;
  amountCents: number; // sempre positivo
  kind: 'income' | 'expense';
  isDuplicate: boolean;
}

export function exportVaultJSON(vault: FinanceVault): string {
  return JSON.stringify(vault, null, 2);
}

export function parseVaultJSON(raw: string): FinanceVault {
  const parsed = JSON.parse(raw) as Partial<FinanceVault>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !Array.isArray(parsed.accounts) ||
    !Array.isArray(parsed.categories) ||
    !Array.isArray(parsed.transactions)
  ) {
    throw new Error(
      'Arquivo de backup inválido: estrutura do cofre financeiro não reconhecida.',
    );
  }
  return {
    schemaVersion: 1,
    updatedAt: parsed.updatedAt || new Date().toISOString(),
    isDemoData: Boolean(parsed.isDemoData),
    accounts: parsed.accounts,
    creditCards: Array.isArray(parsed.creditCards) ? parsed.creditCards : [],
    categories: parsed.categories,
    transactions: parsed.transactions,
    recurringRules: Array.isArray(parsed.recurringRules)
      ? parsed.recurringRules
      : [],
    goals: Array.isArray(parsed.goals) ? parsed.goals : [],
    debts: Array.isArray(parsed.debts) ? parsed.debts : [],
    investments: Array.isArray(parsed.investments) ? parsed.investments : [],
    budgetSettings: parsed.budgetSettings || {
      needsPct: 50,
      wantsPct: 30,
      savingsPct: 20,
      emergencyMonthsTarget: 6,
    },
    appSettings: {
      userName: parsed.appSettings?.userName || 'Você',
      theme: parsed.appSettings?.theme === 'light' ? 'light' : 'dark',
      hideValues: Boolean(parsed.appSettings?.hideValues),
      pinHash: parsed.appSettings?.pinHash ?? null,
      lastSyncedAt: parsed.appSettings?.lastSyncedAt ?? null,
      autoSync: parsed.appSettings?.autoSync ?? true,
    },
  };
}

const KIND_LABELS: Record<TransactionKind, string> = {
  income: 'Receita',
  expense: 'Despesa',
  transfer: 'Transferência',
};

const METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  debit: 'Débito',
  credit: 'Crédito',
  cash: 'Dinheiro',
  boleto: 'Boleto',
  transfer: 'Transferência',
};

export function exportTransactionsCSV(
  vault: FinanceVault,
  monthKey?: string,
): string {
  const catMap = new Map(vault.categories.map((c) => [c.id, c.name]));
  const accMap = new Map(vault.accounts.map((a) => [a.id, a.name]));
  const cardMap = new Map(vault.creditCards.map((c) => [c.id, c.name]));

  const list = vault.transactions
    .filter((tx) =>
      monthKey ? getTransactionCompetenceMonth(tx) === monthKey : true,
    )
    .slice()
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));

  const header = [
    'Data',
    'Tipo',
    'Descrição',
    'Valor (R$)',
    'Categoria',
    'Conta',
    'Cartão',
    'Método',
    'Status',
    'Parcela',
    'Fatura',
  ].join(';');

  const escape = (val: string) =>
    `"${String(val || '').replace(/"/g, '""')}"`;

  const rows = list.map((tx) => {
    const signedCents =
      tx.kind === 'expense' ? -tx.amountCents : tx.amountCents;
    const brl = (signedCents / 100).toFixed(2).replace('.', ',');
    const parcela =
      tx.installmentTotal && tx.installmentIndex
        ? `${tx.installmentIndex}/${tx.installmentTotal}`
        : '';
    return [
      escape(formatDateBR(tx.dateISO)),
      escape(KIND_LABELS[tx.kind]),
      escape(tx.description),
      escape(brl),
      escape(catMap.get(tx.categoryId) || 'Sem categoria'),
      escape(accMap.get(tx.accountId) || ''),
      escape(tx.cardId ? cardMap.get(tx.cardId) || '' : ''),
      escape(METHOD_LABELS[tx.paymentMethod]),
      escape(tx.paid ? 'Pago' : 'Pendente'),
      escape(parcela),
      escape(tx.invoiceMonth || ''),
    ].join(';');
  });

  return '\uFEFF' + [header, ...rows].join('\r\n');
}

function normalizeImportedDate(raw: string): string | null {
  const trimmed = raw.trim().replace(/['"]/g, '');
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const brMatch = trimmed.match(/^(\d{2})[/.-](\d{2})[/.-](\d{4})/);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }
  const ofxMatch = trimmed.match(/^(\d{4})(\d{2})(\d{2})/);
  if (ofxMatch) {
    return `${ofxMatch[1]}-${ofxMatch[2]}-${ofxMatch[3]}`;
  }
  return null;
}

function splitCsvLine(line: string, sep: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

export function markStatementDuplicates(
  rows: Omit<ImportedStatementRow, 'isDuplicate'>[],
  existing: Transaction[],
): ImportedStatementRow[] {
  return rows.map((row) => {
    const isDuplicate = existing.some(
      (tx) =>
        tx.dateISO === row.dateISO &&
        tx.amountCents === row.amountCents &&
        tx.description.toLowerCase().trim() ===
          row.description.toLowerCase().trim(),
    );
    return { ...row, isDuplicate };
  });
}

export function parseBankStatementCSV(
  text: string,
  existing: Transaction[] = [],
): ImportedStatementRow[] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const first = lines[0];
  const sep =
    (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0)
      ? ';'
      : ',';

  const headerCols = splitCsvLine(first.toLowerCase(), sep);
  let startIdx = 0;
  let dateIdx = -1;
  let descIdx = -1;
  let amountIdx = -1;

  if (
    headerCols.some((h) =>
      /data|date|descri|title|hist|valor|amount|lançamento/i.test(h),
    )
  ) {
    startIdx = 1;
    dateIdx = headerCols.findIndex((h) => /data|date/i.test(h));
    descIdx = headerCols.findIndex((h) =>
      /descri|title|hist|memo|estabelecimento|lançamento/i.test(h),
    );
    amountIdx = headerCols.findIndex((h) => /valor|amount|quantia/i.test(h));
  }

  const parsed: Omit<ImportedStatementRow, 'isDuplicate'>[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], sep);
    if (cols.length < 2) continue;

    let dateISO: string | null =
      dateIdx >= 0 && cols[dateIdx] ? normalizeImportedDate(cols[dateIdx]) : null;
    if (!dateISO) {
      for (const c of cols) {
        dateISO = normalizeImportedDate(c);
        if (dateISO) break;
      }
    }
    if (!dateISO) dateISO = todayISO();

    let amountRaw = amountIdx >= 0 ? cols[amountIdx] || '' : '';
    if (!amountRaw) {
      amountRaw =
        [...cols]
          .reverse()
          .find((c) => /^-?\s*(R\$)?\s*[\d.,]+$/.test(c.trim())) || '0';
    }
    const signedCents = parseBRLToCents(amountRaw);
    if (signedCents === 0) continue;

    let description = descIdx >= 0 ? cols[descIdx] || '' : '';
    if (!description) {
      description =
        cols.find(
          (c) =>
            c.trim().length > 2 &&
            !normalizeImportedDate(c) &&
            parseBRLToCents(c) === 0,
        ) || 'Lançamento Importado';
    }

    parsed.push({
      id: `imp_${i}_${dateISO}`,
      dateISO,
      description: description.replace(/^"|"$/g, '').trim(),
      amountCents: Math.abs(signedCents),
      kind: signedCents > 0 ? 'income' : 'expense',
    });
  }

  return markStatementDuplicates(parsed, existing);
}

export function parseOFX(
  text: string,
  existing: Transaction[] = [],
): ImportedStatementRow[] {
  const blocks = text.match(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi) || [];
  const parsed: Omit<ImportedStatementRow, 'isDuplicate'>[] = [];

  blocks.forEach((block, idx) => {
    const getTag = (tag: string) => {
      const m = block.match(new RegExp(`<${tag}>([^<\r\n]+)`, 'i'));
      return m ? m[1].trim() : '';
    };

    const rawAmt = getTag('TRNAMT');
    const signedCents = parseBRLToCents(rawAmt);
    if (signedCents === 0) return;

    const rawDate = getTag('DTPOSTED');
    const dateISO = normalizeImportedDate(rawDate) || todayISO();
    const memo = getTag('MEMO') || getTag('NAME') || 'Movimento Bancário';

    parsed.push({
      id: `ofx_${idx}_${dateISO}`,
      dateISO,
      description: memo.trim(),
      amountCents: Math.abs(signedCents),
      kind: signedCents > 0 ? 'income' : 'expense',
    });
  });

  return markStatementDuplicates(parsed, existing);
}
