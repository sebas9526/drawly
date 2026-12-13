/** Totals a lottery can decide: every result maps to exactly one ticket. */
const LOTTERY_TOTALS = [10, 100, 1000, 10000, 100000] as const;

/** Colombian lotteries offered as suggestions (free text is still allowed). */
export const LOTTERY_SUGGESTIONS = [
  'Lotería de Medellín',
  'Lotería de Bogotá',
  'Lotería de Boyacá',
  'Lotería de Cundinamarca',
  'Lotería del Valle',
  'Lotería de Santander',
  'Lotería del Cauca',
  'Lotería de Manizales',
  'Lotería del Risaralda',
  'Lotería del Quindío',
  'Lotería del Tolima',
  'Lotería del Huila',
  'Lotería del Meta',
  'Lotería de la Cruz Roja',
] as const;

/**
 * Trailing digits of the lottery result that pick the winner (2 for 00-99),
 * or null when the numbering cannot be decided by a lottery. Mirrors
 * private.lottery_digits in the database, which has the final word.
 */
export function lotteryDigits(totalTickets: number, startingNumber: number): number | null {
  if (startingNumber !== 0) return null;
  const index = LOTTERY_TOTALS.indexOf(totalTickets as (typeof LOTTERY_TOTALS)[number]);
  return index === -1 ? null : index + 1;
}

/** Winning ticket number for a lottery result: its last `digits` digits. */
export function winningNumberFromResult(result: string, digits: number): number | null {
  const clean = result.trim();
  if (!/^\d+$/.test(clean) || clean.length < digits) return null;
  return Number(clean.slice(-digits));
}
