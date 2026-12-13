import { describe, expect, it } from 'vitest';

import { formatChartDay } from './format';

describe('formatChartDay', () => {
  it('formats a calendar date without shifting the day', () => {
    expect(formatChartDay('2026-01-15')).toMatch(/^15 .*ene/);
  });

  // Regression: report rows send full timestamps (draw_date, last_purchase_at),
  // which used to throw "Invalid time value" and crash the reports page.
  it('formats a full ISO timestamp instead of throwing', () => {
    expect(() => formatChartDay('2027-02-15T20:00:00+00:00')).not.toThrow();
    expect(formatChartDay('2027-02-15T12:00:00+00:00')).toMatch(/^15 .*feb/);
  });

  it('falls back to a dash for an unparseable value', () => {
    expect(formatChartDay('not-a-date')).toBe('—');
  });
});
