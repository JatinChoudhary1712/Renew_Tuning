import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnChanges, OnDestroy, ViewChild, input, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { Expand, LucideAngularModule, X } from 'lucide-angular';
import embed, { VisualizationSpec } from 'vega-embed';

@Component({
  standalone: true,
  selector: 'app-chat-vega-chart',
  imports: [NgIf, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overflow-hidden rounded-2xl border border-[var(--border)] bg-white/70 p-3">
      <div class="mb-2 flex items-center justify-end">
        <button
          type="button"
          class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-white text-[var(--foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
          aria-label="Expand chart"
          title="Expand chart"
          (click)="openExpanded()"
        >
          <lucide-icon [img]="expandIcon" [size]="16" />
        </button>
      </div>

      <div class="w-full overflow-x-auto">
        <div #chartHost class="inline-block min-h-[180px]"></div>
      </div>
      <div *ngIf="error()" class="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
        This chart couldn’t be rendered from the response data.
      </div>
    </div>

    <div *ngIf="expanded()" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" (click)="closeExpanded()">
      <div class="w-full max-w-[min(96vw,1400px)] rounded-3xl border border-[var(--border)] bg-white p-4 shadow-2xl" (click)="$event.stopPropagation()">
        <div class="mb-3 flex items-center justify-between gap-3">
          <div class="text-sm font-semibold text-[var(--foreground)]">Chart</div>
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-white text-[var(--foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
            aria-label="Close chart"
            title="Close"
            (click)="closeExpanded()"
          >
            <lucide-icon [img]="closeIcon" [size]="16" />
          </button>
        </div>
        <div class="max-h-[78vh] w-full overflow-auto">
          <div #fullscreenChartHost class="inline-block min-h-[420px]"></div>
        </div>
        <div *ngIf="error()" class="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          This chart couldn’t be rendered from the response data.
        </div>
      </div>
    </div>
  `
})
export class ChatVegaChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('chartHost') private chartHost?: ElementRef<HTMLDivElement>;
  @ViewChild('fullscreenChartHost') private fullscreenChartHost?: ElementRef<HTMLDivElement>;
  readonly spec = input<VisualizationSpec | null>(null);

  private resizeObserver?: ResizeObserver;
  private renderToken = 0;
  private lastInlineContainerWidth = 0;
  private lastInlineRenderedWidth: string | null = null;
  private resizeDebounceTimer: ReturnType<typeof window.setTimeout> | null = null;
  private inlineFinalize?: () => void;
  private fullscreenFinalize?: () => void;
  readonly error = signal(false);
  readonly expanded = signal(false);
  readonly expandIcon = Expand;
  readonly closeIcon = X;

  ngAfterViewInit(): void {
    const host = this.chartHost?.nativeElement;
    const observedElement = host?.parentElement ?? host;
    if (observedElement && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        const width = observedElement.clientWidth || 0;
        if (Math.abs(width - this.lastInlineContainerWidth) < 2) {
          return;
        }

        this.lastInlineContainerWidth = width;
        if (this.resizeDebounceTimer) {
          window.clearTimeout(this.resizeDebounceTimer);
        }

        this.resizeDebounceTimer = window.setTimeout(() => {
          this.resizeDebounceTimer = null;
          this.scheduleInlineRender();
        }, 80);
      });
      this.resizeObserver.observe(observedElement);
      this.lastInlineContainerWidth = observedElement.clientWidth || 0;
    }

    this.scheduleInlineRender();
  }

  ngOnChanges(): void {
    this.scheduleInlineRender();
    if (this.expanded()) {
      this.scheduleFullscreenRender();
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.resizeDebounceTimer) {
      window.clearTimeout(this.resizeDebounceTimer);
      this.resizeDebounceTimer = null;
    }
    this.cleanupEmbeddedChart(this.chartHost?.nativeElement);
    this.cleanupEmbeddedChart(this.fullscreenChartHost?.nativeElement);
    this.removeOrphanedTooltips();
  }

  private scheduleInlineRender(): void {
    const token = ++this.renderToken;
    requestAnimationFrame(() => {
      if (token !== this.renderToken) {
        return;
      }
      void this.renderIntoHost(this.chartHost?.nativeElement);
    });
  }

  private scheduleFullscreenRender(): void {
    const token = ++this.renderToken;
    requestAnimationFrame(() => {
      if (token !== this.renderToken) {
        return;
      }
      requestAnimationFrame(() => {
        if (token !== this.renderToken) {
          return;
        }
        void this.renderIntoHost(this.fullscreenChartHost?.nativeElement);
      });
    });
  }

  private async renderIntoHost(host?: HTMLDivElement): Promise<void> {
    const spec = this.spec();
    if (!spec || !host) {
      return;
    }

    const isInlineHost = host === this.chartHost?.nativeElement;
    const containerWidth = host.parentElement?.clientWidth || host.clientWidth || 0;
    if (containerWidth === 0) {
      return;
    }

    try {
      this.cleanupEmbeddedChart(host);
      const responsiveSpec = this.makeResponsiveSpec(spec, containerWidth, host === this.fullscreenChartHost?.nativeElement);
      const resolvedSpec = responsiveSpec as Record<string, unknown>;
      if (typeof resolvedSpec['width'] === 'number') {
        const nextWidth = `${resolvedSpec['width']}px`;
        if (this.lastInlineRenderedWidth !== nextWidth || host.style.width !== nextWidth) {
          host.style.width = nextWidth;
          host.style.minWidth = nextWidth;
          if (host === this.chartHost?.nativeElement) {
            this.lastInlineRenderedWidth = nextWidth;
          }
        }
      } else {
        if (this.lastInlineRenderedWidth !== '100%' || host.style.width !== '100%') {
          host.style.width = '100%';
          host.style.minWidth = '100%';
          if (host === this.chartHost?.nativeElement) {
            this.lastInlineRenderedWidth = '100%';
          }
        }
      }
      host.innerHTML = '';
      const result = await embed(host, responsiveSpec, {
        actions: false,
        renderer: 'svg'
      });
      this.setFinalizeForHost(host, result.finalize);
      this.error.set(false);
    } catch {
      this.error.set(true);
    }
  }

  private makeResponsiveSpec(
    spec: VisualizationSpec,
    hostWidth: number,
    fullscreen = false
  ): VisualizationSpec {
    const source = spec as Record<string, unknown>;
    const next = structuredClone(spec) as VisualizationSpec & {
      width?: number | string;
      height?: number | string;
      autosize?: unknown;
      padding?: number | { left?: number; right?: number; top?: number; bottom?: number };
      encoding?: Record<string, unknown>;
      layer?: Array<Record<string, unknown>>;
    };

    const originalWidth = typeof source['width'] === 'number' ? (source['width'] as number) : 600;
    const originalPadding =
      source['padding'] && typeof source['padding'] === 'object'
        ? (source['padding'] as { left?: number; right?: number; top?: number; bottom?: number })
        : null;
    const originalLeftPadding = typeof originalPadding?.left === 'number' ? originalPadding.left : 0;
    const originalRightPadding = typeof originalPadding?.right === 'number' ? originalPadding.right : 0;
    const hasHeavyHorizontalPadding = originalLeftPadding + originalRightPadding > originalWidth * 0.28;
    const legendPressure = this.getLegendPressure(source);
    const axisPressure = this.getAxisLabelPressure(source);
    const quantitativeAxisPressure = this.getQuantitativeAxisPressure(source);
    const scale = originalWidth > 0 ? Math.min(1, hostWidth / originalWidth) : 1;
    const isTightMobile = !fullscreen && hostWidth > 0 && hostWidth < 480;
    const shouldUseScrollableStage =
      isTightMobile ||
      originalWidth > hostWidth ||
      hasHeavyHorizontalPadding ||
      legendPressure.requiresExtraWidth;

      const fullscreenExtraWidth = hasHeavyHorizontalPadding
        ? originalLeftPadding + originalRightPadding
        : 0;

    const targetWidth = shouldUseScrollableStage
      ? Math.max(
          originalWidth,
          fullscreen
            ? Math.max(
                920,
                Math.round(hostWidth * 0.98),
                hostWidth + legendPressure.extraWidth + fullscreenExtraWidth
              )
            : isTightMobile
              ? 680
              : Math.max(720, hostWidth, hostWidth + Math.round(legendPressure.extraWidth * 0.7))
        )
      : hostWidth;

    if (shouldUseScrollableStage) {
      next.width = targetWidth;
      next.autosize = {
        type: 'none',
        contains: 'padding'
      };
    } else {
      next.width = hostWidth;
      next.autosize = {
        type: 'none',
        contains: 'padding'
      };
    }

    if (typeof source['height'] === 'number') {
      const sourceHeight = source['height'] as number;
      next.height = fullscreen
        ? sourceHeight
        : isTightMobile
          ? Math.max(320, sourceHeight)
          : Math.max(220, Math.round(sourceHeight * Math.max(scale, 0.72)));
    }

    if (next.padding && typeof next.padding === 'object') {
      const original = next.padding;
      const left = typeof original.left === 'number' ? original.left : 0;
      const right = typeof original.right === 'number' ? original.right : 0;
      const top = typeof original.top === 'number' ? original.top : 0;
      const bottom = typeof original.bottom === 'number' ? original.bottom : 0;

      next.padding = {
        left: fullscreen
          ? Math.min(left || 64, Math.max(72, Math.round(hostWidth * 0.18)))
          : Math.min(Math.round(left * Math.max(scale, 0.55)), Math.max(24, Math.round(hostWidth * 0.22))),
        right: fullscreen
          ? Math.min(Math.max(right || 48, Math.round(legendPressure.extraWidth * 0.7)), Math.max(96, Math.round(hostWidth * 0.18)))
          : Math.min(Math.round(right * Math.max(scale, 0.55)), Math.max(24, Math.round(hostWidth * 0.16))),
        top,
        bottom
      };

      const adjustedPadding = next.padding as { left?: number; right?: number; top?: number; bottom?: number };
      if (axisPressure.x.needsExtraSpace) {
        const plotWidth = targetWidth - ((adjustedPadding.left ?? 0) + (adjustedPadding.right ?? 0));
        const spacePerLabel = axisPressure.x.labelCount > 0 ? plotWidth / axisPressure.x.labelCount : plotWidth;
        const labelPixelWidth = axisPressure.x.maxLabelLength * 8;
        const willAngle = spacePerLabel < labelPixelWidth * 1.2;
        adjustedPadding.bottom = Math.max(
          adjustedPadding.bottom ?? 0,
          willAngle
            ? 60 + Math.round(axisPressure.x.maxLabelLength * 4.5)
            : 42 + Math.max(0, axisPressure.x.maxLineCount - 1) * 16
        );
      }

      if (axisPressure.y.needsExtraSpace) {
        adjustedPadding.left = Math.max(
          adjustedPadding.left ?? 0,
          Math.min(260, 56 + Math.round(axisPressure.y.maxLabelLength * 5.5))
        );
      }

      if (quantitativeAxisPressure.y.needsExtraSpace) {
        adjustedPadding.left = Math.max(
          adjustedPadding.left ?? 0,
          Math.min(220, 48 + quantitativeAxisPressure.y.maxTickLength * 9)
        );
      }

      if (quantitativeAxisPressure.x.needsExtraSpace) {
        adjustedPadding.bottom = Math.max(
          adjustedPadding.bottom ?? 0,
          52
        );
      }

      adjustedPadding.top = Math.max(adjustedPadding.top ?? 0, fullscreen ? 28 : 22);
    }

    const normalizeAxisLabels = (encoding?: Record<string, unknown>): void => {
      if (!encoding) {
        return;
      }

      const x = encoding['x'];
      if (x && typeof x === 'object' && axisPressure.x.needsExtraSpace) {
        const xRecord = x as Record<string, unknown>;
        const axis = xRecord['axis'];
        const plotWidth = targetWidth - (originalLeftPadding + originalRightPadding);
        const spacePerLabel = axisPressure.x.labelCount > 0 ? plotWidth / axisPressure.x.labelCount : plotWidth;
        const labelPixelWidth = axisPressure.x.maxLabelLength * 8;
        const needsAngle = spacePerLabel < labelPixelWidth * 1.2;
        xRecord['axis'] = {
          ...(axis && typeof axis === 'object' ? (axis as Record<string, unknown>) : {}),
          labelAngle: needsAngle ? -45 : 0,
          labelAlign: needsAngle ? 'right' : undefined,
          labelLimit: Math.max(120, Math.min(220, axisPressure.x.maxLabelLength * 10)),
          labelLineHeight: 14,
          labelPadding: 10
        };
      }

      const y = encoding['y'];
      if (y && typeof y === 'object' && axisPressure.y.needsExtraSpace) {
        const yRecord = y as Record<string, unknown>;
        const axis = yRecord['axis'];
        yRecord['axis'] = {
          ...(axis && typeof axis === 'object' ? (axis as Record<string, unknown>) : {}),
          labelLimit: Math.max(180, Math.min(320, axisPressure.y.maxLabelLength * 9)),
          labelLineHeight: 14,
          labelPadding: 8
        };
      }

      if (y && typeof y === 'object' && quantitativeAxisPressure.y.needsExtraSpace) {
        const yRecord = y as Record<string, unknown>;
        const axis = yRecord['axis'];
        yRecord['axis'] = {
          ...(axis && typeof axis === 'object' ? (axis as Record<string, unknown>) : {}),
          labelLimit: Math.max(120, quantitativeAxisPressure.y.maxTickLength * 11),
          labelPadding: 10,
          tickCount: 6
        };
      }

      if (x && typeof x === 'object' && quantitativeAxisPressure.x.needsExtraSpace) {
        const xRecord = x as Record<string, unknown>;
        const axis = xRecord['axis'];
        xRecord['axis'] = {
          ...(axis && typeof axis === 'object' ? (axis as Record<string, unknown>) : {}),
          labelLimit: Math.max(120, quantitativeAxisPressure.x.maxTickLength * 10),
          labelPadding: 10,
          tickCount: 6
        };
      }
    };

    normalizeAxisLabels(next.encoding);
    next.layer?.forEach((layer) => normalizeAxisLabels(layer['encoding'] as Record<string, unknown> | undefined));

    if (fullscreen) {
      const normalizeLegend = (encoding?: Record<string, unknown>): void => {
        const color = encoding?.['color'];
        if (!color || typeof color !== 'object') {
          return;
        }

        const colorRecord = color as Record<string, unknown>;
        if (colorRecord['legend'] && typeof colorRecord['legend'] === 'object') {
          colorRecord['legend'] = {
            ...(colorRecord['legend'] as Record<string, unknown>),
            orient: 'right',
            direction: 'vertical'
          };
        }
      };

      normalizeLegend(next.encoding);
      next.layer?.forEach((layer) => normalizeLegend(layer['encoding'] as Record<string, unknown> | undefined));
    }

    if (!fullscreen && hostWidth < 720) {
      const normalizeLegend = (encoding?: Record<string, unknown>): void => {
        const color = encoding?.['color'];
        if (!color || typeof color !== 'object') {
          return;
        }

        const colorRecord = color as Record<string, unknown>;
        if (colorRecord['legend'] && typeof colorRecord['legend'] === 'object') {
          colorRecord['legend'] = {
            ...(colorRecord['legend'] as Record<string, unknown>),
            orient: 'bottom',
            direction: 'horizontal'
          };
        }
      };

      normalizeLegend(next.encoding);
      next.layer?.forEach((layer) => normalizeLegend(layer['encoding'] as Record<string, unknown> | undefined));
    }

    if (isTightMobile) {
      const relaxLabels = (encoding?: Record<string, unknown>): void => {
        const y = encoding?.['y'];
        if (!y || typeof y !== 'object') {
          return;
        }

        const yRecord = y as Record<string, unknown>;
        const axis = yRecord['axis'];
        if (axis && typeof axis === 'object') {
          yRecord['axis'] = {
            ...(axis as Record<string, unknown>),
            labelLimit: 240,
            labelFontSize: 11
          };
        }
      };

      relaxLabels(next.encoding);
      next.layer?.forEach((layer) => relaxLabels(layer['encoding'] as Record<string, unknown> | undefined));
    }

    return next;
  }

  openExpanded(): void {
    this.expanded.set(true);
    this.scheduleFullscreenRender();
  }

  closeExpanded(): void {
    this.expanded.set(false);
    this.cleanupEmbeddedChart(this.fullscreenChartHost?.nativeElement);
    this.removeOrphanedTooltips();
    this.scheduleInlineRender();
  }

  private setFinalizeForHost(host: HTMLDivElement, finalize?: (() => void) | undefined): void {
    if (host === this.chartHost?.nativeElement) {
      this.inlineFinalize = finalize;
      return;
    }

    if (host === this.fullscreenChartHost?.nativeElement) {
      this.fullscreenFinalize = finalize;
    }
  }

  private cleanupEmbeddedChart(host?: HTMLDivElement): void {
    if (!host) {
      return;
    }

    if (host === this.chartHost?.nativeElement && this.inlineFinalize) {
      this.inlineFinalize();
      this.inlineFinalize = undefined;
    }

    if (host === this.fullscreenChartHost?.nativeElement && this.fullscreenFinalize) {
      this.fullscreenFinalize();
      this.fullscreenFinalize = undefined;
    }

    host.innerHTML = '';
  }

  private removeOrphanedTooltips(): void {
    if (typeof document === 'undefined') {
      return;
    }

    document
      .querySelectorAll('.vega-tooltip, #vg-tooltip-element')
      .forEach((element) => element.remove());
  }

  private getLegendPressure(spec: Record<string, unknown>): { requiresExtraWidth: boolean; extraWidth: number } {
    const fieldNames: string[] = [];
    let rightLegend = false;

    const inspectEncoding = (encoding?: Record<string, unknown>): void => {
      const color = encoding?.['color'];
      if (!color || typeof color !== 'object') {
        return;
      }

      const colorRecord = color as Record<string, unknown>;
      const field = colorRecord['field'];
      if (typeof field === 'string') {
        fieldNames.push(field);
      }

      const legend = colorRecord['legend'];
      if (legend && typeof legend === 'object') {
        const orient = (legend as Record<string, unknown>)['orient'];
        if (orient === 'right') {
          rightLegend = true;
        }
      }
    };

    inspectEncoding(spec['encoding'] as Record<string, unknown> | undefined);
    const layers = Array.isArray(spec['layer']) ? (spec['layer'] as Array<Record<string, unknown>>) : [];
    layers.forEach((layer) => inspectEncoding(layer['encoding'] as Record<string, unknown> | undefined));

    const dataValues = this.extractDataValues(spec);
    const labels = new Set<string>();
    for (const field of fieldNames) {
      for (const row of dataValues) {
        const value = row[field];
        if (typeof value === 'string' && value.trim()) {
          labels.add(value.trim());
        }
      }
    }

    const maxLabelLength = Array.from(labels).reduce((max, label) => Math.max(max, label.length), 0);
    const labelCount = labels.size;
    const requiresExtraWidth = rightLegend || maxLabelLength > 18 || labelCount > 5;
    const extraWidth = Math.min(
      420,
      Math.max(
        120,
        Math.round(maxLabelLength * 7.5) + (labelCount > 8 ? 90 : 50)
      )
    );

    return { requiresExtraWidth, extraWidth };
  }

  private getAxisLabelPressure(spec: Record<string, unknown>): {
    x: { needsExtraSpace: boolean; maxLabelLength: number; maxLineCount: number; labelCount: number };
    y: { needsExtraSpace: boolean; maxLabelLength: number; maxLineCount: number; labelCount: number };
  } {
    const dataValues = this.extractDataValues(spec);

    const analyzeAxis = (axisKey: 'x' | 'y'): { needsExtraSpace: boolean; maxLabelLength: number; maxLineCount: number; labelCount: number } => {
      const fields: string[] = [];

      const inspectEncoding = (encoding?: Record<string, unknown>): void => {
        const axis = encoding?.[axisKey];
        if (!axis || typeof axis !== 'object') {
          return;
        }

        const axisRecord = axis as Record<string, unknown>;
        if (axisRecord['type'] !== 'nominal' && axisRecord['type'] !== 'ordinal') {
          return;
        }

        const field = axisRecord['field'];
        if (typeof field === 'string') {
          fields.push(field);
        }
      };

      inspectEncoding(spec['encoding'] as Record<string, unknown> | undefined);
      const layers = Array.isArray(spec['layer']) ? (spec['layer'] as Array<Record<string, unknown>>) : [];
      layers.forEach((layer) => inspectEncoding(layer['encoding'] as Record<string, unknown> | undefined));

      const labels = new Set<string>();
      for (const field of fields) {
        for (const row of dataValues) {
          const value = row[field];
          if (typeof value === 'string' && value.trim()) {
            labels.add(value.trim());
          }
        }
      }

      const stats = Array.from(labels).map((label) => {
        const lines = label.split(/\n+/);
        return {
          maxLineLength: lines.reduce((max, line) => Math.max(max, line.trim().length), 0),
          lineCount: lines.length
        };
      });

      const maxLabelLength = stats.reduce((max, item) => Math.max(max, item.maxLineLength), 0);
      const maxLineCount = stats.reduce((max, item) => Math.max(max, item.lineCount), 1);

      return {
        needsExtraSpace: maxLineCount > 1 || maxLabelLength > (axisKey === 'x' ? 12 : 18),
        maxLabelLength,
        maxLineCount,
        labelCount: labels.size
      };
    };

    return {
      x: analyzeAxis('x'),
      y: analyzeAxis('y')
    };
  }

  private getQuantitativeAxisPressure(spec: Record<string, unknown>): {
    x: { needsExtraSpace: boolean; maxTickLength: number };
    y: { needsExtraSpace: boolean; maxTickLength: number };
  } {
    const dataValues = this.extractDataValues(spec);

    const analyzeAxis = (axisKey: 'x' | 'y'): { needsExtraSpace: boolean; maxTickLength: number } => {
      const fields: string[] = [];

      const inspectEncoding = (encoding?: Record<string, unknown>): void => {
        const axis = encoding?.[axisKey];
        if (!axis || typeof axis !== 'object') {
          return;
        }

        const axisRecord = axis as Record<string, unknown>;
        if (axisRecord['type'] !== 'quantitative') {
          return;
        }

        const field = axisRecord['field'];
        if (typeof field === 'string') {
          fields.push(field);
        }
      };

      inspectEncoding(spec['encoding'] as Record<string, unknown> | undefined);
      const layers = Array.isArray(spec['layer']) ? (spec['layer'] as Array<Record<string, unknown>>) : [];
      layers.forEach((layer) => inspectEncoding(layer['encoding'] as Record<string, unknown> | undefined));

      let maxTickLength = 0;
      for (const field of fields) {
        for (const row of dataValues) {
          const value = row[field];
          if (typeof value !== 'number' || !Number.isFinite(value)) {
            continue;
          }

          const formatted = Math.abs(value) >= 1000
            ? Math.round(value).toLocaleString('en-US')
            : value.toFixed(2);
          maxTickLength = Math.max(maxTickLength, formatted.length);
        }
      }

      return {
        needsExtraSpace: maxTickLength > (axisKey === 'y' ? 5 : 8),
        maxTickLength
      };
    };

    return {
      x: analyzeAxis('x'),
      y: analyzeAxis('y')
    };
  }

  private extractDataValues(spec: Record<string, unknown>): Array<Record<string, unknown>> {
    const data = spec['data'];
    if (!data || typeof data !== 'object') {
      return [];
    }

    const values = (data as Record<string, unknown>)['values'];
    if (!Array.isArray(values)) {
      return [];
    }

    return values.filter((value): value is Record<string, unknown> => !!value && typeof value === 'object');
  }
}
