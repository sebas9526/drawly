import { describe, expect, it } from 'vitest';

import { lotteryDigits, winningNumberFromResult } from './lottery';

describe('lotteryDigits', () => {
  it('returns the digits for numbering from 0 with a power-of-ten total', () => {
    expect(lotteryDigits(10, 0)).toBe(1);
    expect(lotteryDigits(100, 0)).toBe(2);
    expect(lotteryDigits(1000, 0)).toBe(3);
    expect(lotteryDigits(100000, 0)).toBe(5);
  });

  it('returns null when a lottery cannot decide the raffle', () => {
    expect(lotteryDigits(100, 1)).toBeNull();
    expect(lotteryDigits(50, 0)).toBeNull();
    expect(lotteryDigits(1, 0)).toBeNull();
  });
});

describe('winningNumberFromResult', () => {
  it('takes the last digits of the result', () => {
    expect(winningNumberFromResult('4583', 2)).toBe(83);
    expect(winningNumberFromResult(' 0712 ', 2)).toBe(12);
    expect(winningNumberFromResult('4503', 2)).toBe(3);
    expect(winningNumberFromResult('4583', 3)).toBe(583);
  });

  it('rejects results that are not digits or too short', () => {
    expect(winningNumberFromResult('45a3', 2)).toBeNull();
    expect(winningNumberFromResult('7', 2)).toBeNull();
    expect(winningNumberFromResult('', 2)).toBeNull();
  });
});
