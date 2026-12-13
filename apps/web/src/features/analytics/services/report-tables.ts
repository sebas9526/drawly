import type {
  CollaboratorReportRow,
  ExecutiveDashboard,
  ParticipantReportRow,
  RaffleReportRow,
} from '@drawly/api-client';

/** A cell as exported: numbers stay numeric in Excel; dates are pre-formatted. */
export type ReportCell = string | number;

export interface ReportTable {
  title: string;
  headers: string[];
  rows: ReportCell[][];
}

/** Spanish column labels, keyed by DTO field (same wording the reports always used). */
const LABELS = {
  raffles_total: 'Rifas totales',
  raffles_published: 'Rifas publicadas',
  raffles_closed: 'Rifas finalizadas',
  tickets_available: 'Boletas disponibles',
  tickets_reserved: 'Boletas reservadas',
  tickets_paid: 'Boletas pagadas',
  participants_total: 'Participantes',
  collaborators_total: 'Colaboradores',
  expected_revenue: 'Ingresos esperados',
  received_revenue: 'Ingresos recibidos',
  percent_sold: '% vendido',
  percent_reserved: '% reservado',
  title: 'Rifa',
  status: 'Estado',
  created_at: 'Creada',
  draw_date: 'Fecha de sorteo',
  total_tickets: 'Boletas',
  available: 'Disponibles',
  reserved: 'Reservadas',
  paid: 'Pagadas',
  rank: 'Ranking',
  name: 'Colaborador',
  raffle_title: 'Rifa',
  total_sales: 'Ventas',
  total_reservations: 'Reservas',
  participants_served: 'Participantes atendidos',
  expected_amount: 'Monto esperado',
  participation_percent: '% participación',
  full_name: 'Participante',
  purchases_count: 'Compras',
  tickets_count: 'Boletas',
  amount_invested: 'Monto invertido',
  last_purchase_at: 'Última compra',
  raffles_count: 'Rifas',
} as const;

type LabelKey = keyof typeof LABELS;

/** ISO timestamp → "YYYY-MM-DD HH:mm" (UTC, as stored). */
export function formatExportDateTime(value: string | null): string {
  if (value === null) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().slice(0, 16).replace('T', ' ');
}

/** Builds a table from the given DTO fields, in order. */
function buildTable<TRow, TKey extends keyof TRow & LabelKey>(
  title: string,
  rows: readonly TRow[],
  columns: readonly TKey[],
  cell: (row: TRow, key: TKey) => ReportCell,
): ReportTable {
  return {
    title,
    headers: columns.map((key) => LABELS[key]),
    rows: rows.map((row) => columns.map((key) => cell(row, key))),
  };
}

function plainCell<TRow>(row: TRow, key: keyof TRow): ReportCell {
  const value = row[key];
  return typeof value === 'number' || typeof value === 'string' ? value : '';
}

const DASHBOARD_COLUMNS = [
  'raffles_total',
  'raffles_published',
  'raffles_closed',
  'tickets_available',
  'tickets_reserved',
  'tickets_paid',
  'participants_total',
  'collaborators_total',
  'expected_revenue',
  'received_revenue',
  'percent_sold',
  'percent_reserved',
] as const satisfies readonly (keyof ExecutiveDashboard & LabelKey)[];

export function dashboardTable(overview: ExecutiveDashboard): ReportTable {
  return buildTable('Dashboard ejecutivo', [overview], DASHBOARD_COLUMNS, plainCell);
}

const RAFFLE_COLUMNS = [
  'title',
  'status',
  'created_at',
  'draw_date',
  'total_tickets',
  'available',
  'reserved',
  'paid',
  'percent_sold',
  'expected_revenue',
] as const satisfies readonly (keyof RaffleReportRow & LabelKey)[];

export function rafflesTable(rows: readonly RaffleReportRow[]): ReportTable {
  return buildTable('Reporte de rifas', rows, RAFFLE_COLUMNS, (row, key) =>
    key === 'created_at' || key === 'draw_date'
      ? formatExportDateTime(row[key])
      : plainCell(row, key),
  );
}

const COLLABORATOR_COLUMNS = [
  'rank',
  'name',
  'raffle_title',
  'total_sales',
  'total_reservations',
  'participants_served',
  'expected_amount',
  'participation_percent',
] as const satisfies readonly (keyof CollaboratorReportRow & LabelKey)[];

export function collaboratorsTable(rows: readonly CollaboratorReportRow[]): ReportTable {
  return buildTable('Reporte de colaboradores', rows, COLLABORATOR_COLUMNS, plainCell);
}

const PARTICIPANT_COLUMNS = [
  'full_name',
  'purchases_count',
  'tickets_count',
  'amount_invested',
  'last_purchase_at',
  'raffles_count',
] as const satisfies readonly (keyof ParticipantReportRow & LabelKey)[];

export function participantsTable(rows: readonly ParticipantReportRow[]): ReportTable {
  return buildTable('Reporte de participantes', rows, PARTICIPANT_COLUMNS, (row, key) =>
    key === 'last_purchase_at' ? formatExportDateTime(row[key]) : plainCell(row, key),
  );
}
