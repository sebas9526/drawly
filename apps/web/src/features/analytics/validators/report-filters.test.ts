import { describe, expect, it } from 'vitest';

import {
  EMPTY_REPORT_FILTERS,
  toAnalyticsFilters,
  toAnalyticsRafflesFilters,
  type ReportFilterValues,
} from './report-filters';

const FILLED: ReportFilterValues = {
  startDate: '2026-01-01',
  endDate: '2026-01-31',
  raffleId: 'raffle-1',
  raffleStatus: 'published',
  status: 'paid',
  collaboratorId: 'collab-1',
};

describe('toAnalyticsFilters', () => {
  it('maps camelCase UI state to the snake_case query', () => {
    expect(toAnalyticsFilters(FILLED)).toEqual({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      raffle_id: 'raffle-1',
      status: 'paid',
      collaborator_id: 'collab-1',
    });
  });

  it('drops empty filters so they are not sent', () => {
    expect(Object.values(toAnalyticsFilters(EMPTY_REPORT_FILTERS))).toEqual(
      Array(5).fill(undefined),
    );
  });

  it('does not leak the raffle-status filter into the general query', () => {
    expect(toAnalyticsFilters(FILLED)).not.toHaveProperty('raffle_status');
  });
});

describe('toAnalyticsRafflesFilters', () => {
  it('adds the raffle status on top of the general filters', () => {
    expect(toAnalyticsRafflesFilters(FILLED)).toEqual({
      ...toAnalyticsFilters(FILLED),
      raffle_status: 'published',
    });
  });

  it('drops an empty raffle status', () => {
    expect(toAnalyticsRafflesFilters(EMPTY_REPORT_FILTERS).raffle_status).toBeUndefined();
  });
});
