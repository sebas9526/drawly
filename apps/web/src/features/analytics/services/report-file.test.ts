// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { buildReportFile } from './report-file';
import type { ReportTable } from './report-tables';

const table: ReportTable = {
  title: 'Reporte de rifas',
  headers: ['Rifa', 'Boletas'],
  rows: [['Moto 2027', 100]],
};

async function firstBytes(blob: Blob, count: number): Promise<string> {
  const buffer = await blob.arrayBuffer();
  return new TextDecoder('latin1').decode(new Uint8Array(buffer).slice(0, count));
}

describe('buildReportFile', () => {
  it('builds a real .xlsx (zip) file', async () => {
    const blob = await buildReportFile(table, 'excel');

    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(await firstBytes(blob, 2)).toBe('PK');
  });

  it('builds a real .pdf file', async () => {
    const blob = await buildReportFile(table, 'pdf');

    expect(blob.type).toBe('application/pdf');
    expect(await firstBytes(blob, 5)).toBe('%PDF-');
  });
});
