type TableColumnKind = 'text' | 'numeric' | 'date' | 'percentage';
type TableColumnFormat = {
  kind: TableColumnKind;
  preserveIntegerDisplay: boolean;
};

const ALIGN_LEFT_CLASS = 'markdown-table-align-left';
const ALIGN_RIGHT_CLASS = 'markdown-table-align-right';

export function formatMarkdownTablesHtml(html: string): string {
  if (!html.trim() || !html.includes('<table')) {
    return html;
  }

  const documentNode = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = documentNode.body.firstElementChild;
  if (!root) {
    return html;
  }

  const tables = Array.from(root.querySelectorAll('table'));
  tables.forEach((table, index) => formatSingleTable(table, index));
  return root.innerHTML;
}

export function applyMarkdownTableFormattingToElement(table: HTMLTableElement, tableIndex = 0): void {
  formatSingleTable(table, tableIndex, true);
}

function formatSingleTable(table: Element, tableIndex = 0, applyDomStyles = false): void {
  const headerRow = table.querySelector('thead tr') ?? table.querySelector('tr');
  if (!headerRow) {
    return;
  }

  const headers = Array.from(headerRow.children) as HTMLElement[];
  const bodyRows = Array.from(table.querySelectorAll('tbody tr'));
  const sampleRows = bodyRows.length ? bodyRows : Array.from(table.querySelectorAll('tr')).slice(1);
  const columnFormats = headers.map((header, index) => ({
    kind: detectColumnKind(header.textContent ?? '', sampleRows, index),
    preserveIntegerDisplay: isOrdinalHeader(header.textContent ?? '')
  }));

  headers.forEach((header, index) => {
    const { kind } = columnFormats[index];
    const originalHeader = (header.textContent ?? '').trim();
    header.textContent = originalHeader;
    applyAlignment(header, kind, applyDomStyles);
  });

  for (const row of sampleRows) {
    const cells = Array.from(row.children) as HTMLElement[];
    cells.forEach((cell, index) => {
      const columnFormat = columnFormats[index] ?? {
        kind: 'text',
        preserveIntegerDisplay: false
      };
      const { kind, preserveIntegerDisplay } = columnFormat;
      if (kind === 'numeric') {
        cell.textContent = formatNumericCell(cell.textContent ?? '', preserveIntegerDisplay);
      } else if (kind === 'percentage') {
        cell.textContent = formatPercentageCell(cell.textContent ?? '');
      } else {
        cell.textContent = (cell.textContent ?? '').trim();
      }
      applyAlignment(cell, kind, applyDomStyles);
    });
  }
}

function detectColumnKind(
  headerText: string,
  rows: Element[],
  columnIndex: number
): TableColumnKind {
  const values = rows
    .map((row) => row.children.item(columnIndex)?.textContent?.trim() ?? '')
    .filter((value) => !!value);

  if (!values.length) {
    return 'text';
  }

  const numericMatches = values.filter((value) => parseNumericValue(value) !== null).length;
  const percentageMatches = values.filter((value) => parsePercentageValue(value) !== null).length;
  const dateMatches = values.filter((value) => looksLikeDateValue(value)).length;
  const totalValues = values.length;
  const majorityThreshold = Math.ceil(totalValues * 0.6);

  if (dateMatches >= majorityThreshold) {
    return 'date';
  }

  if (percentageMatches >= majorityThreshold) {
    return 'percentage';
  }

  if (numericMatches >= majorityThreshold) {
    return 'numeric';
  }

  return 'text';
}

function isOrdinalHeader(header: string): boolean {
  return /\b(rank|s\.?\s*no|sr\.?\s*no|serial(\s+no)?|index|#|no\.?)\b/i.test(header.trim());
}

function looksLikeDateValue(value: string): boolean {
  const normalized = value.trim();
  if (!normalized) {
    return false;
  }

  return /\b\d{4}-\d{2}-\d{2}\b/.test(normalized)
    || /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/.test(normalized)
    || /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{2,4}\b/i.test(normalized);
}

function formatNumericCell(value: string, preserveIntegerDisplay = false): string {
  const parsed = parseNumericValue(value);
  if (parsed === null) {
    return value.trim();
  }

  if (preserveIntegerDisplay) {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: Number.isInteger(parsed) ? 0 : 2
    }).format(Math.abs(parsed));
  }

  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Math.abs(parsed));
}

function formatPercentageCell(value: string): string {
  const parsed = parsePercentageValue(value);
  if (parsed === null) {
    return value.trim();
  }

  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(parsed)}%`;
}

function parseNumericValue(value: string): number | null {
  const croresMatch = value.match(/\(([-−\d,.\s]+)\s*Cr\)/i);
  const raw = (croresMatch?.[1] ?? value)
    .replace(/[₹$,]/g, '')
    .replace(/\b(?:inr|cr|crore|crores)\b/gi, '')
    .replace(/−/g, '-')
    .replace(/\s+/g, '')
    .trim();
  const finalValue = raw.startsWith('(') && raw.endsWith(')') ? `-${raw.slice(1, -1)}` : raw;

  if (!finalValue || !/^-?\d*\.?\d+$/.test(finalValue)) {
    return null;
  }

  const parsed = Number(finalValue);
  return Number.isFinite(parsed) ? parsed : null;
}

function parsePercentageValue(value: string): number | null {
  const match = value.match(/-?\d[\d,]*\.?\d*\s*%/);
  if (!match) {
    return null;
  }

  const parsed = Number(match[0].replace('%', '').replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? Math.abs(parsed) : null;
}

function applyAlignment(
  cell: HTMLElement,
  kind: TableColumnKind,
  applyDomStyles: boolean
): void {
  const alignmentClass = kind === 'numeric' || kind === 'percentage'
    ? ALIGN_RIGHT_CLASS
    : ALIGN_LEFT_CLASS;
  const oppositeClass = alignmentClass === ALIGN_RIGHT_CLASS
    ? ALIGN_LEFT_CLASS
    : ALIGN_RIGHT_CLASS;

  cell.classList.remove(oppositeClass);
  cell.classList.add(alignmentClass);

  if (applyDomStyles) {
    cell.style.setProperty(
      'text-align',
      alignmentClass === ALIGN_RIGHT_CLASS ? 'right' : 'left',
      'important'
    );
  }
}
