// Excel-compatible UTF-8 BOM CSV exporter with formula-injection neutralization.

export type CsvCell = string | number | boolean | null | undefined;

export type CsvExportKind =
  | 'students'
  | 'teachers'
  | 'attendance'
  | 'grades'
  | 'visitors'
  | 'sanctions'
  | 'correspondence'
  | 'classes';

function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCsv(filename: string, headers: string[], rows: CsvCell[][]): void {
  const safeName = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM ensures Arabic text renders cleanly when opened directly in Microsoft Excel
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
