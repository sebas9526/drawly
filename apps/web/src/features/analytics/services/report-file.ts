import type { AnalyticsExportFormat } from '@drawly/api-client';

import type { ReportCell, ReportTable } from './report-tables';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
// Design-system brand-600 and a stone-50/200 stripe/grid (docs/05-design-system/COLORS.md).
const HEADER_FILL = '#5B3FDB';
const STRIPE_FILL = '#FAFAF9';
const GRID_COLOR = '#E7E5E4';

/** PDF cells: thousands separators and 2 decimals for non-integers. */
export function formatPdfCell(value: ReportCell): string {
  if (typeof value === 'string') return value;
  return Number.isInteger(value)
    ? value.toLocaleString('en-US')
    : value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function buildExcel(table: ReportTable): Promise<Blob> {
  // Loaded on demand: exceljs is large and only needed when exporting.
  const { Workbook } = await import('exceljs');
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet(table.title.slice(0, 31) || 'Reporte');
  sheet.addRow(table.headers).font = { bold: true };
  table.rows.forEach((row) => sheet.addRow(row));
  table.headers.forEach((header, index) => {
    const longest = Math.max(
      header.length,
      ...table.rows.map((row) => String(row[index] ?? '').length),
    );
    sheet.getColumn(index + 1).width = Math.min(Math.max(longest + 2, 10), 40);
  });
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}

async function buildPdf(table: ReportTable): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' });
  const margin = 42; // 1.5 cm
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(table.title, margin, margin + 12);
  autoTable(doc, {
    startY: margin + 32,
    margin: { left: margin, right: margin, bottom: margin },
    head: [table.headers],
    body: table.rows.map((row) => row.map(formatPdfCell)),
    styles: { fontSize: 8, cellPadding: 4, lineColor: GRID_COLOR, lineWidth: 0.5 },
    headStyles: { fillColor: HEADER_FILL, textColor: '#FFFFFF', fontStyle: 'bold' },
    alternateRowStyles: { fillColor: STRIPE_FILL },
  });
  return doc.output('blob');
}

/** Real .xlsx / .pdf bytes for a report table, built in the browser. */
export function buildReportFile(table: ReportTable, format: AnalyticsExportFormat): Promise<Blob> {
  return format === 'excel' ? buildExcel(table) : buildPdf(table);
}
