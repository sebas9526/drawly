const dayFormatter = new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short' });

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Short day label ("15 ene") for a calendar date ("2026-01-15", read as a
 * local day so it never shifts) or a full ISO timestamp (shown in local time).
 */
export function formatChartDay(iso: string): string {
  const date = new Date(DATE_ONLY.test(iso) ? `${iso}T00:00:00` : iso);
  return Number.isNaN(date.getTime()) ? '—' : dayFormatter.format(date);
}
