import {
  fetchAllPages,
  type AnalyticsExportFormat,
  type AnalyticsFiltersQuery,
  type AnalyticsRafflesQuery,
} from '@drawly/api-client';

import { api } from '@/lib/api';

import { buildReportFile } from './report-file';
import {
  collaboratorsTable,
  dashboardTable,
  participantsTable,
  rafflesTable,
} from './report-tables';

// The raffles export has always been capped at its first 1000 rows.
const RAFFLES_EXPORT_LIMIT = 1000;

/** Report exports: fetch the same rows the screens show, then build the file. */
export async function exportDashboard(
  format: AnalyticsExportFormat,
  query: AnalyticsFiltersQuery,
): Promise<Blob> {
  return buildReportFile(dashboardTable(await api.analytics.getDashboard(query)), format);
}

export async function exportRaffles(
  format: AnalyticsExportFormat,
  query: Omit<AnalyticsRafflesQuery, 'page' | 'page_size'>,
): Promise<Blob> {
  const rows = await fetchAllPages((page, pageSize) =>
    api.analytics.getRaffles({ ...query, page, page_size: pageSize }),
  );
  return buildReportFile(rafflesTable(rows.slice(0, RAFFLES_EXPORT_LIMIT)), format);
}

export async function exportCollaborators(
  format: AnalyticsExportFormat,
  query: AnalyticsFiltersQuery,
): Promise<Blob> {
  const rows = await fetchAllPages((page, pageSize) =>
    api.analytics.getCollaborators({ ...query, page, page_size: pageSize }),
  );
  return buildReportFile(collaboratorsTable(rows), format);
}

export async function exportParticipants(
  format: AnalyticsExportFormat,
  query: AnalyticsFiltersQuery,
): Promise<Blob> {
  const rows = await fetchAllPages((page, pageSize) =>
    api.analytics.getParticipants({ ...query, page, page_size: pageSize }),
  );
  return buildReportFile(participantsTable(rows), format);
}
