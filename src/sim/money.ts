/**
 * Moedas em contas. Toda moeda entra por uma emissão registrada e só muda de
 * conta por transferência, então o total sempre fecha com o registro.
 */
export type Account = string;

export interface Transfer {
  day: number;
  /** null: emissão. */
  from: Account | null;
  /** null: gasto fora da vila. */
  to: Account | null;
  amount: number;
  reason: string;
}

export interface Money {
  balances: Record<Account, number>;
  /** Somado por dia, par de contas e motivo, para não crescer a cada tarefa. */
  ledger: Transfer[];
}

export const createMoney = (accounts: Account[]): Money => ({
  balances: Object.fromEntries(accounts.map((a) => [a, 0])),
  ledger: [],
});

export const balanceOf = (money: Money, account: Account) => money.balances[account] ?? 0;
export const totalCoins = (money: Money) => Object.values(money.balances).reduce((n, v) => n + v, 0);

function record(money: Money, entry: Transfer): void {
  for (let i = money.ledger.length - 1; i >= 0 && money.ledger[i]!.day === entry.day; i--) {
    const old = money.ledger[i]!;
    if (old.from === entry.from && old.to === entry.to && old.reason === entry.reason) {
      old.amount += entry.amount;
      return;
    }
  }
  money.ledger.push(entry);
}

export function emit(money: Money, day: number, to: Account, amount: number, reason: string): void {
  if (amount <= 0) return;
  money.balances[to] = balanceOf(money, to) + amount;
  record(money, { day, from: null, to, amount, reason });
}

/** Dinheiro que sai do mundo conhecido, registrado como o que entra. */
export function spend(money: Money, day: number, from: Account, amount: number, reason: string): boolean {
  if (amount <= 0) return true;
  if (balanceOf(money, from) < amount) return false;
  money.balances[from] = balanceOf(money, from) - amount;
  record(money, { day, from, to: null, amount, reason });
  return true;
}

/** Transfere tudo ou nada. Valor zero não gera registro. */
export function pay(money: Money, day: number, from: Account, to: Account, amount: number, reason: string): boolean {
  if (amount <= 0) return true;
  if (balanceOf(money, from) < amount) return false;
  money.balances[from] = balanceOf(money, from) - amount;
  money.balances[to] = balanceOf(money, to) + amount;
  record(money, { day, from, to, amount, reason });
  return true;
}

/** O que não fecha entre saldos e registro, ou null. */
export function moneyError(money: Money, accounts: Account[]): string | null {
  if (Object.keys(money.balances).sort().join() !== [...accounts].sort().join()) return "contas diferentes";
  const computed: Record<Account, number> = Object.fromEntries(accounts.map((a) => [a, 0]));
  for (const t of money.ledger) {
    if (!Number.isInteger(t.amount) || t.amount <= 0 || !Number.isInteger(t.day) || (t.to !== null && !(t.to in computed))) return "registro de moedas inválido";
    if (t.from !== null) {
      if (!(t.from in computed)) return "registro de moedas inválido";
      computed[t.from]! -= t.amount;
    }
    if (t.to !== null) computed[t.to]! += t.amount;
  }
  const wrong = accounts.some((a) => computed[a] !== money.balances[a] || money.balances[a]! < 0);
  return wrong ? "as moedas não conferem com o registro" : null;
}
