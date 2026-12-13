import type {
  CollaboratorReportRow,
  ExecutiveDashboard,
  ParticipantReportRow,
  RaffleReportRow,
} from '@drawly/api-client';
import { describe, expect, it } from 'vitest';

import { formatPdfCell } from './report-file';
import {
  collaboratorsTable,
  dashboardTable,
  formatExportDateTime,
  participantsTable,
  rafflesTable,
} from './report-tables';

const raffleRow: RaffleReportRow = {
  id: 'r1',
  title: 'Moto 2027',
  status: 'published',
  created_at: '2026-12-01T15:04:05.000Z',
  draw_date: '2027-01-15T20:00:00+00:00',
  total_tickets: 100,
  available: 60,
  reserved: 10,
  paid: 30,
  percent_sold: 30,
  expected_revenue: 500000,
};

describe('formatExportDateTime', () => {
  it('formats ISO timestamps as UTC "YYYY-MM-DD HH:mm"', () => {
    expect(formatExportDateTime('2026-12-01T15:04:05.000Z')).toBe('2026-12-01 15:04');
    expect(formatExportDateTime('2027-01-15T15:00:00-05:00')).toBe('2027-01-15 20:00');
  });

  it('renders a missing date as an empty cell', () => {
    expect(formatExportDateTime(null)).toBe('');
  });
});

describe('report tables', () => {
  it('builds the executive dashboard as one labeled row', () => {
    const overview: ExecutiveDashboard = {
      raffles_total: 3,
      raffles_published: 2,
      raffles_closed: 1,
      tickets_available: 10,
      tickets_reserved: 4,
      tickets_paid: 6,
      participants_total: 5,
      collaborators_total: 2,
      expected_revenue: 1000,
      received_revenue: 600,
      percent_sold: 30,
      percent_reserved: 20,
    };

    const table = dashboardTable(overview);

    expect(table.title).toBe('Dashboard ejecutivo');
    expect(table.headers[0]).toBe('Rifas totales');
    expect(table.headers).toHaveLength(12);
    expect(table.rows).toEqual([[3, 2, 1, 10, 4, 6, 5, 2, 1000, 600, 30, 20]]);
  });

  it('builds the raffles report with formatted dates', () => {
    const table = rafflesTable([raffleRow]);

    expect(table.title).toBe('Reporte de rifas');
    expect(table.headers).toEqual([
      'Rifa',
      'Estado',
      'Creada',
      'Fecha de sorteo',
      'Boletas',
      'Disponibles',
      'Reservadas',
      'Pagadas',
      '% vendido',
      'Ingresos esperados',
    ]);
    expect(table.rows[0]).toEqual([
      'Moto 2027',
      'published',
      '2026-12-01 15:04',
      '2027-01-15 20:00',
      100,
      60,
      10,
      30,
      30,
      500000,
    ]);
  });

  it('builds the collaborators report in ranking column order', () => {
    const row: CollaboratorReportRow = {
      id: 'c1',
      name: 'Ana',
      raffle_id: 'r1',
      raffle_title: 'Moto 2027',
      total_sales: 7,
      total_reservations: 2,
      participants_served: 5,
      expected_amount: 70000,
      participation_percent: 23.33,
      rank: 1,
    };

    const table = collaboratorsTable([row]);

    expect(table.headers[0]).toBe('Ranking');
    expect(table.rows[0]).toEqual([1, 'Ana', 'Moto 2027', 7, 2, 5, 70000, 23.33]);
  });

  it('builds the participants report, leaving a missing last purchase empty', () => {
    const row: ParticipantReportRow = {
      id: 'p1',
      full_name: 'Luis Pérez',
      purchases_count: 0,
      tickets_count: 0,
      amount_invested: 0,
      last_purchase_at: null,
      raffles_count: 0,
    };

    const table = participantsTable([row]);

    expect(table.headers).toContain('Última compra');
    expect(table.rows[0]).toEqual(['Luis Pérez', 0, 0, 0, '', 0]);
  });
});

describe('formatPdfCell', () => {
  it('adds thousands separators and two decimals only for fractions', () => {
    expect(formatPdfCell(500000)).toBe('500,000');
    expect(formatPdfCell(23.3333)).toBe('23.33');
    expect(formatPdfCell('Moto')).toBe('Moto');
  });
});
