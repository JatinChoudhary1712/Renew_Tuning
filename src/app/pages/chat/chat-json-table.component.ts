import { Component, computed, input } from '@angular/core';
import { NgClass, NgFor, NgIf } from '@angular/common';

interface TableCell {
  raw: unknown;
  display: string;
  numeric?: number;
}

interface TableColumn {
  key: string;
  label: string;
  align: 'left' | 'right';
  kind?: 'text' | 'numeric' | 'date' | 'percentage';
  computed?: 'variance' | 'variancePercent';
}

interface TableRow {
  id: string;
  label: string;
  depth: number;
  accent: boolean;
  cells: Record<string, TableCell>;
}

interface TableBlock {
  id: string;
  title: string;
  rowLabel: string;
  columns: TableColumn[];
  rows: TableRow[];
}

interface StatementColumn {
  key: string;
  label: string;
  align: 'left' | 'right';
  kind?: 'text' | 'numeric' | 'date' | 'percentage';
}

interface StatementRow {
  id: string;
  kind: 'section' | 'value';
  label: string;
  depth: number;
  accent: boolean;
  cells?: Record<string, TableCell>;
}

interface StatementView {
  columns: StatementColumn[];
  rows: StatementRow[];
}

@Component({
  standalone: true,
  selector: 'app-chat-json-table',
  imports: [NgIf, NgFor, NgClass],
  template: `
    <div class="overflow-hidden rounded-xl border border-[color-mix(in_oklch,var(--border)_88%,white)] bg-[color-mix(in_oklch,white_92%,var(--surface))]">
      <ng-container *ngIf="statementView() as statement; else genericView">
        <div class="max-h-[70vh] overflow-auto bg-transparent">
          <table class="min-w-max border-collapse text-sm">
            <thead>
              <tr class="bg-[color-mix(in_oklch,var(--primary-soft)_68%,white)] text-[var(--foreground)]">
                <th
                  class="sticky left-0 z-20 min-w-[22rem] border-b border-[var(--border)] bg-[color-mix(in_oklch,var(--primary-soft)_68%,white)] px-4 py-3 text-left font-semibold shadow-[1px_0_0_0_color-mix(in_oklch,var(--border)_82%,white)]"
                >
                  Line Item
                </th>
                <th
                  *ngFor="let column of statement.columns; trackBy: trackStatementColumn"
                  class="min-w-[9rem] border-b border-[var(--border)] px-4 py-3 font-semibold"
                  [ngClass]="column.align === 'right' ? 'text-right' : 'text-left'"
                >
                  {{ column.label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <ng-container *ngFor="let row of statement.rows; trackBy: trackStatementRow">
                <tr *ngIf="row.kind === 'section'" class="bg-[color-mix(in_oklch,var(--primary-soft)_42%,white)]">
                  <td
                    class="sticky left-0 z-10 border-b border-[var(--border)] bg-[color-mix(in_oklch,var(--primary-soft)_42%,white)] px-4 py-2.5 text-left text-sm font-semibold uppercase tracking-[0.04em] text-[var(--primary)] shadow-[1px_0_0_0_color-mix(in_oklch,var(--border)_90%,white)]"
                  >
                    {{ row.label }}
                  </td>
                  <td
                    *ngFor="let column of statement.columns; trackBy: trackStatementColumn"
                    class="border-b border-[var(--border)] bg-[color-mix(in_oklch,var(--primary-soft)_42%,white)] px-4 py-2.5"
                  ></td>
                </tr>

                <tr
                  *ngIf="row.kind === 'value'"
                  [ngClass]="{
                    'bg-[color-mix(in_oklch,var(--primary-soft)_36%,white)]/45': row.accent
                  }"
                >
                  <td
                    class="sticky left-0 z-10 border-b border-[var(--border)] bg-white px-4 py-2.5 text-left text-[var(--foreground)] shadow-[1px_0_0_0_color-mix(in_oklch,var(--border)_90%,white)]"
                    [ngClass]="{
                      'bg-[color-mix(in_oklch,var(--primary-soft)_36%,white)]': row.accent,
                      'font-semibold text-[var(--primary)]': row.accent
                    }"
                  >
                    <span class="block min-w-[16rem]" [style.padding-left.px]="row.depth * 18">
                      {{ row.label }}
                    </span>
                  </td>
                  <td
                    *ngFor="let column of statement.columns; trackBy: trackStatementColumn"
                    class="border-b border-[var(--border)] px-4 py-2.5 font-medium tabular-nums text-[var(--foreground)]"
                    [class.font-semibold]="row.accent"
                    [ngClass]="column.align === 'right' ? 'text-right' : 'text-left'"
                  >
                    {{ row.cells?.[column.key]?.display || '-' }}
                  </td>
                </tr>
              </ng-container>
            </tbody>
          </table>
        </div>
      </ng-container>

      <ng-template #genericView>
        <div *ngIf="!blocks().length" class="px-4 py-5 text-sm text-[var(--muted-foreground)]">
          No structured table data available.
        </div>

        <div *ngFor="let block of blocks(); trackBy: trackBlock" class="border-t border-[var(--border)] first:border-t-0">
          <div class="border-b border-[var(--border)] bg-[color-mix(in_oklch,var(--primary-soft)_40%,white)] px-4 py-2.5">
            <div class="text-sm font-semibold tracking-[0.02em] text-[var(--primary)]">
              {{ block.title }}
            </div>
          </div>

          <div class="max-h-[70vh] overflow-auto">
            <table class="min-w-max border-collapse text-sm">
              <thead>
                <tr class="bg-[color-mix(in_oklch,var(--primary-soft)_68%,white)] text-[var(--foreground)]">
                  <th
                    class="sticky left-0 z-20 min-w-[18rem] border-b border-[var(--border)] bg-[color-mix(in_oklch,var(--primary-soft)_68%,white)] px-4 py-3 text-left font-semibold shadow-[1px_0_0_0_color-mix(in_oklch,var(--border)_82%,white)]"
                  >
                    {{ block.rowLabel }}
                  </th>
                  <th
                    *ngFor="let column of block.columns; trackBy: trackColumn"
                    class="min-w-[9rem] border-b border-[var(--border)] px-4 py-3 font-semibold"
                    [ngClass]="column.align === 'right' ? 'text-right' : 'text-left'"
                  >
                    {{ column.label }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  *ngFor="let row of block.rows; trackBy: trackRow"
                  [ngClass]="{
                    'bg-[color-mix(in_oklch,var(--primary-soft)_34%,white)]/40': row.accent
                  }"
                >
                  <td
                    class="sticky left-0 z-10 border-b border-[var(--border)] bg-white px-4 py-2.5 text-left text-[var(--foreground)] shadow-[1px_0_0_0_color-mix(in_oklch,var(--border)_90%,white)]"
                    [ngClass]="{
                      'bg-[color-mix(in_oklch,var(--primary-soft)_34%,white)]': row.accent,
                      'font-semibold': row.accent
                    }"
                  >
                    <span class="block min-w-[14rem]" [style.padding-left.px]="row.depth * 18">
                      {{ row.label }}
                    </span>
                  </td>
                  <td
                    *ngFor="let column of block.columns; trackBy: trackColumn"
                    class="border-b border-[var(--border)] px-4 py-2.5 font-medium tabular-nums text-[var(--foreground)]"
                    [class.font-semibold]="row.accent || column.computed"
                    [ngClass]="column.align === 'right' ? 'text-right' : 'text-left'"
                  >
                    {{ row.cells[column.key].display || '-' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </ng-template>
    </div>
  `
})
export class ChatJsonTableComponent {
  readonly data = input<unknown>(null);

  readonly parsed = computed(() => this.normalizeRoot(this.data()));
  readonly statementView = computed<StatementView | null>(() => {
    const root = this.parsed();
    if (!root || Array.isArray(root) || !this.isPlainObject(root['pl_detailed'])) {
      return null;
    }

    return this.buildStatementView(root['pl_detailed']);
  });

  readonly blocks = computed<TableBlock[]>(() => {
    const root = this.parsed();
    if (!root || Array.isArray(root) || this.isPlainObject(root['pl_detailed'])) {
      return [];
    }

    if (Array.isArray(root)) {
      return this.buildGenericBlocks(root, 'Results');
    }

    return this.buildGenericBlocks([root], 'Results');
  });

  trackBlock = (_index: number, block: TableBlock): string => block.id;
  trackColumn = (_index: number, column: TableColumn): string => column.key;
  trackRow = (_index: number, row: TableRow): string => row.id;
  trackStatementColumn = (_index: number, column: StatementColumn): string => column.key;
  trackStatementRow = (_index: number, row: StatementRow): string => row.id;

  private normalizeRoot(value: unknown): Record<string, unknown> | unknown[] | null {
    if (value == null) {
      return null;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        return null;
      }

      try {
        const parsed = JSON.parse(trimmed);
        if (this.isPlainObject(parsed) || Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        return [{ value: trimmed }];
      }
    }

    if (this.isPlainObject(value) || Array.isArray(value)) {
      return value;
    }

    return [{ value }];
  }

  private buildStatementView(input: Record<string, unknown>): StatementView {
    const periods = this.extractStatementPeriods(input);
    const rows: StatementRow[] = [];
    let sequence = 0;

    const walk = (value: unknown, depth: number, section?: string): void => {
      if (!this.isPlainObject(value)) {
        return;
      }

      for (const [key, raw] of Object.entries(value)) {
        if (key === 'end_period') {
          continue;
        }

        if (this.isStatementValueRow(raw, periods)) {
          rows.push({
            id: `statement:${sequence++}`,
            kind: 'value',
            label: this.humanizeKey(key),
            depth,
            accent: depth === 0,
            cells: this.buildStatementCells(raw, periods)
          });
          continue;
        }

        if (this.isPlainObject(raw)) {
          rows.push({
            id: `statement:${sequence++}`,
            kind: 'section',
            label: this.humanizeKey(key),
            depth,
            accent: true
          });
          walk(raw, depth + 1, key);
        }
      }
    };

    walk(input, 0);

    return {
      columns: periods.map((period) => ({
        key: period,
        label: this.ensureHeaderUnit(this.formatPeriodLabel(period)),
        align: 'right',
        kind: 'numeric'
      })),
      rows
    };
  }

  private extractStatementPeriods(input: Record<string, unknown>): string[] {
    const found = new Set<string>();

    const visit = (value: unknown): void => {
      if (!this.isPlainObject(value)) {
        return;
      }

      for (const [key, child] of Object.entries(value)) {
        if (key === 'end_period') {
          continue;
        }

        if (this.isPlainObject(child)) {
          const keys = Object.keys(child);
          if (keys.length && keys.every((entry) => !this.isPlainObject(child[entry]))) {
            keys.forEach((entry) => found.add(entry));
          } else {
            visit(child);
          }
        }
      }
    };

    visit(input);
    return Array.from(found);
  }

  private isStatementValueRow(value: unknown, periods: string[]): value is Record<string, unknown> {
    if (!this.isPlainObject(value) || !periods.length) {
      return false;
    }

    return periods.some((period) => period in value);
  }

  private buildStatementCells(value: Record<string, unknown>, periods: string[]): Record<string, TableCell> {
    const cells: Record<string, TableCell> = {};
    for (const period of periods) {
      cells[period] = this.buildCell(value[period], 'numeric');
    }
    return cells;
  }

  private buildGenericBlocks(rows: unknown[], title: string): TableBlock[] {
    const normalizedRows = rows.filter((row) => this.isPlainObject(row)) as Record<string, unknown>[];
    if (!normalizedRows.length) {
      return [];
    }

    const labelKey = this.pickLabelKey(normalizedRows[0]);
    const columnKeys = Array.from(
      new Set(
        normalizedRows.flatMap((row) =>
          Object.keys(row).filter((key) => key !== labelKey)
        )
      )
    );

    const columns: TableColumn[] = columnKeys.map((key) => {
      const kind = this.detectColumnKind(key, normalizedRows.map((row) => row[key]));
      const isRightAligned = kind === 'numeric' || kind === 'percentage';
      return {
        key,
        label: kind === 'numeric' ? this.ensureHeaderUnit(this.humanizeKey(key)) : this.humanizeKey(key),
        align: isRightAligned ? 'right' : 'left',
        kind
      };
    });

    const tableRows: TableRow[] = normalizedRows.map((row, index) => {
      const cells: Record<string, TableCell> = {};
      for (const column of columns) {
        cells[column.key] = this.buildCell(row[column.key], column.kind ?? 'text');
      }

      return {
        id: `row:${index}`,
        label: this.formatScalar(row[labelKey]),
        depth: 0,
        accent: false,
        cells
      };
    });

    return [{
      id: 'block:0',
      title,
      rowLabel: this.humanizeKey(labelKey),
      columns,
      rows: tableRows
    }];
  }

  private pickLabelKey(row: Record<string, unknown>): string {
    const preferred = ['label', 'name', 'title', 'entity', 'item'];
    for (const key of preferred) {
      if (key in row) {
        return key;
      }
    }

    return Object.keys(row)[0] ?? 'label';
  }

  private buildCell(value: unknown, kind: 'text' | 'numeric' | 'date' | 'percentage' = 'text'): TableCell {
    const parsedNumeric = kind === 'percentage' ? this.parsePercentageValue(value) : this.parseNumericValue(value);
    const numeric = (kind === 'numeric' || kind === 'percentage') && parsedNumeric !== null ? parsedNumeric : undefined;
    return {
      raw: value,
      numeric,
      display: this.formatScalar(value, kind)
    };
  }

  private formatScalar(value: unknown, kind: 'text' | 'numeric' | 'date' | 'percentage' = 'text'): string {
    if (value == null || value === '') {
      return '';
    }

    if (kind === 'numeric') {
      const parsed = this.parseNumericValue(value);
      if (parsed !== null) {
        return new Intl.NumberFormat('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        }).format(Math.abs(parsed));
      }
    }

    if (kind === 'percentage') {
      const parsed = this.parsePercentageValue(value);
      if (parsed !== null) {
        return `${new Intl.NumberFormat('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        }).format(parsed)}%`;
      }
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      return value.toLocaleString('en-US');
    }

    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }

    if (Array.isArray(value)) {
      return value.map((entry) => this.formatScalar(entry)).join(', ');
    }

    if (this.isPlainObject(value)) {
      try {
        return JSON.stringify(value);
      } catch {
        return '[Object]';
      }
    }

    return String(value);
  }

  private detectColumnKind(
    key: string,
    values: unknown[]
  ): 'text' | 'numeric' | 'date' | 'percentage' {
    const normalizedKey = key.trim().toLowerCase();
    if (this.looksLikePercentageLabel(normalizedKey)) {
      return 'percentage';
    }

    if (this.looksLikeDateLabel(normalizedKey)) {
      return 'date';
    }

    const meaningfulValues = values.filter((value) => value != null && value !== '');
    if (!meaningfulValues.length) {
      return this.looksLikeNumericLabel(normalizedKey) ? 'numeric' : 'text';
    }

    const numericMatches = meaningfulValues.filter((value) => this.parseNumericValue(value) !== null).length;
    const percentageMatches = meaningfulValues.filter((value) => this.parsePercentageValue(value) !== null).length;
    const dateMatches = meaningfulValues.filter((value) => this.looksLikeDateValue(value)).length;

    if (dateMatches === meaningfulValues.length) {
      return 'date';
    }

    if (percentageMatches >= Math.max(1, Math.ceil(meaningfulValues.length * 0.5))) {
      return 'percentage';
    }

    if (
      numericMatches >= Math.max(1, Math.ceil(meaningfulValues.length * 0.5))
      || this.looksLikeNumericLabel(normalizedKey)
    ) {
      return 'numeric';
    }

    return 'numeric';
  }

  private ensureHeaderUnit(label: string): string {
    if (this.looksLikePercentageLabel(label.toLowerCase())) {
      return label;
    }

    if (/\((?:[^)]*inr[^)]*cr|[^)]*crores?)\)/i.test(label) || /\b(?:inr|cr|crores?)\b/i.test(label)) {
      return label;
    }

    return `${label} (INR in Cr)`;
  }

  private formatPeriodLabel(value: string): string {
    const trimmed = value.trim();
    const monthYearMatch = trimmed.match(/^([A-Za-z]{3,9})[-\s]?(\d{4})$/);
    if (!monthYearMatch) {
      return trimmed;
    }

    const month = monthYearMatch[1].slice(0, 3);
    const year = monthYearMatch[2].slice(-2);
    return `${month}-${year}`;
  }

  private looksLikeNumericLabel(value: string): boolean {
    return /(amount|value|total|revenue|expense|cost|income|ebitda|profit|loss|tax|cash|balance|dec|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|fy|q[1-4]|inr|cr|crore|crores)/i.test(value);
  }

  private looksLikePercentageLabel(value: string): boolean {
    return /(%|percent|percentage|rate|margin|ratio|etr)/i.test(value);
  }

  private looksLikeDateLabel(value: string): boolean {
    return /(date|month|year|as of|period|fy\s?\d|q[1-4]|quarter)/i.test(value);
  }

  private looksLikeDateValue(value: unknown): boolean {
    const normalized = String(value ?? '').trim();
    if (!normalized) {
      return false;
    }

    return /\b\d{4}-\d{2}-\d{2}\b/.test(normalized)
      || /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/.test(normalized)
      || /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{2,4}\b/i.test(normalized);
  }

  private parseNumericValue(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null;
    }

    if (typeof value !== 'string') {
      return null;
    }

    const croresMatch = value.match(/\(([-−\d,.\s]+)\s*Cr\)/i);
    const normalized = (croresMatch?.[1] ?? value)
      .replace(/[₹$,]/g, '')
      .replace(/\b(?:inr|cr|crore|crores)\b/gi, '')
      .replace(/−/g, '-')
      .replace(/\s+/g, '')
      .trim();

    if (!normalized || !/^-?\d*\.?\d+$/.test(normalized)) {
      return null;
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private parsePercentageValue(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? Math.abs(value) : null;
    }

    const normalized = String(value ?? '').trim();
    const match = normalized.match(/-?\d[\d,]*\.?\d*\s*%/);
    if (!match) {
      return null;
    }

    const parsed = Number(match[0].replace('%', '').replace(/,/g, '').trim());
    return Number.isFinite(parsed) ? Math.abs(parsed) : null;
  }

  private humanizeKey(value: string): string {
    return value
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, (match) => match.toUpperCase());
  }

  private isPlainObject(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
}
