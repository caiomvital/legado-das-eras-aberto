/** Contas das empresas e das pessoas, lidas do registro de moedas. */
import type { Account, Money, Transfer } from "./money";

/** Movimentos de capital: não são faturamento nem despesa da operação. */
const CAPITAL = /^(saldo|reserva|retirada|aporte|cenário)/;
export const WITHDRAWAL = "retirada de lucro";
export const INVESTMENT = "aporte do dono";
export const RETURNED = "retirada de aporte";
/** Dias detalhados no registro; os mais antigos viram o histórico (dia 0). */
export const KEPT_DAYS = 8;

export const isOperating = (t: Transfer) => t.from !== null && !CAPITAL.test(t.reason);

export interface Totals {
  /** Faturamento. */
  revenue: number;
  expense: number;
  /** Lucro ou prejuízo da operação. */
  result: number;
  withdrawn: number;
}

/** Totais de uma conta, desde o dia `since` (0: desde sempre). */
export function totalsOf(money: Money, account: Account, since = 0): Totals {
  let revenue = 0;
  let expense = 0;
  let withdrawn = 0;
  for (const t of money.ledger) {
    if (t.day < since) continue;
    if (t.from === account && t.reason === WITHDRAWAL) withdrawn += t.amount;
    if (!isOperating(t)) continue;
    if (t.to === account) revenue += t.amount;
    if (t.from === account) expense += t.amount;
  }
  return { revenue, expense, result: revenue - expense, withdrawn };
}

/** Junta os dias antigos, preservando os totais por par de contas e motivo. */
export function consolidate(money: Money, today: number): void {
  const old = money.ledger.filter((t) => t.day < today - KEPT_DAYS);
  if (!old.length) return;
  const merged = new Map<string, Transfer>();
  for (const t of old) {
    const key = [t.from, t.to, t.reason].join("|");
    const sum = merged.get(key);
    if (sum) sum.amount += t.amount;
    else merged.set(key, { ...t, day: 0 });
  }
  money.ledger = [...merged.values(), ...money.ledger.filter((t) => t.day >= today - KEPT_DAYS)];
}
