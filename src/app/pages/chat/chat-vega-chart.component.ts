import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnChanges, OnDestroy, ViewChild, input, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { Expand, LucideAngularModule, X } from 'lucide-angular';
import { VisualizationSpec } from 'vega-embed';

interface ChartViewportProfile {
  isMobile: boolean;
  isTablet: boolean;
  isTightMobile: boolean;
  widthFactor: number;
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  bottomLegendInlineWidth: number;
}

@Component({
  standalone: true,
  selector: 'app-chat-vega-chart',
  imports: [NgIf, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *ngIf="!error()" class="rounded-2xl border border-[var(--border)] bg-white/70 p-3">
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
        <div class="relative inline-block w-max pt-6">
          <div
            *ngIf="inlineYAxisTitle()"
            class="pointer-events-none absolute top-0 text-[11px] font-semibold text-slate-500"
            [style.left.px]="inlineYAxisTitleOffset()"
          >
            {{ inlineYAxisTitle() }}
          </div>
          <div #chartHost class="block min-h-[180px]"></div>
        </div>
      </div>
    </div>

    <div *ngIf="expanded()" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" (click)="closeExpanded()">
      <div class="w-full max-w-[min(94vw,1280px)] rounded-3xl border border-[var(--border)] bg-white p-4 shadow-2xl" (click)="$event.stopPropagation()">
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
        <div class="max-h-[68vh] w-full overflow-auto">
          <div class="relative inline-block w-max pt-7">
            <div
              *ngIf="fullscreenYAxisTitle()"
              class="pointer-events-none absolute top-0 text-xs font-semibold text-slate-500"
              [style.left.px]="fullscreenYAxisTitleOffset()"
            >
              {{ fullscreenYAxisTitle() }}
            </div>
            <div #fullscreenChartHost class="block min-h-[280px]"></div>
          </div>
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
  readonly error = signal(false);
  readonly expanded = signal(false);
  readonly inlineYAxisTitle = signal<string | null>(null);
  readonly inlineYAxisTitleOffset = signal(0);
  readonly fullscreenYAxisTitle = signal<string | null>(null);
  readonly fullscreenYAxisTitleOffset = signal(0);
  readonly expandIcon = Expand;
  readonly closeIcon = X;
  private readonly viewportProfiles = {
    mobile: {
      isMobile: true,
      isTablet: false,
      isTightMobile: true,
      widthFactor: 1,
      minWidth: 560,
      maxWidth: 900,
      minHeight: 320,
      maxHeight: 700,
      bottomLegendInlineWidth: 900
    },
    tablet: {
      isMobile: false,
      isTablet: true,
      isTightMobile: false,
      widthFactor: 0.96,
      minWidth: 760,
      maxWidth: 1320,
      minHeight: 280,
      maxHeight: 620,
      bottomLegendInlineWidth: 900
    },
    desktop: {
      isMobile: false,
      isTablet: false,
      isTightMobile: false,
      widthFactor: 0.92,
      minWidth: 840,
      maxWidth: 1560,
      minHeight: 260,
      maxHeight: 680,
      bottomLegendInlineWidth: 720
    }
  } as const;

  ngAfterViewInit(): void {
    const host = this.chartHost?.nativeElement;
    const observedElement = this.getInlineViewportElement(host);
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
    const isFullscreenHost = host === this.fullscreenChartHost?.nativeElement;
    const containerWidth = this.getViewportWidth(host);
    if (containerWidth === 0) {
      return;
    }

    if (isInlineHost) {
      this.lastInlineContainerWidth = containerWidth;
    }

    try {
      const responsiveSpec = this.makeResponsiveSpec(spec, containerWidth, isFullscreenHost);
      this.updateYAxisTitleLayout(spec, containerWidth, isFullscreenHost);
      const resolvedSpec = responsiveSpec as Record<string, unknown>;
      if (typeof resolvedSpec['width'] === 'number') {
        const nextWidth = `${resolvedSpec['width']}px`;
        if (this.lastInlineRenderedWidth !== nextWidth || host.style.width !== nextWidth) {
          host.style.width = nextWidth;
          host.style.minWidth = '';
          if (isInlineHost) {
            this.lastInlineRenderedWidth = nextWidth;
          }
        }
      } else {
        if (this.lastInlineRenderedWidth !== 'auto' || host.style.width !== '') {
          host.style.width = '';
          host.style.minWidth = '';
          if (isInlineHost) {
            this.lastInlineRenderedWidth = 'auto';
          }
        }
      }
      const svgMarkup = await this.renderSpecToSvg(responsiveSpec);
      host.innerHTML = svgMarkup;
      this.error.set(false);
    } catch {
      this.cleanupEmbeddedChart(host);
      this.error.set(true);
    }
  }

  private getViewportWidth(host: HTMLDivElement): number {
    const viewport =
      host.parentElement?.parentElement instanceof HTMLDivElement
        ? host.parentElement.parentElement
        : host.parentElement;

    return viewport?.clientWidth || host.clientWidth || 0;
  }

  private getInlineViewportElement(host?: HTMLDivElement): HTMLDivElement | undefined {
    const candidate = host?.parentElement?.parentElement;
    return candidate instanceof HTMLDivElement
      ? candidate
      : host?.parentElement instanceof HTMLDivElement
        ? host.parentElement
        : host;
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
    };

    const originalWidth = typeof source['width'] === 'number' ? (source['width'] as number) : 600;
    const axisPressure = this.getAxisLabelPressure(source);
    const chartProfile = this.getChartProfile(source);
    const categoryCount = Math.max(axisPressure.x.labelCount, axisPressure.y.labelCount);
    const viewport = this.getViewportProfile(hostWidth);

    if (typeof source['width'] !== 'number') {
      next.width = Math.max(originalWidth, hostWidth);
      next.autosize = {
        type: 'none',
        contains: 'padding'
      };
    }

    if (typeof source['height'] !== 'number') {
      next.height = Math.max(
        fullscreen ? viewport.minHeight : Math.max(220, Math.min(420, viewport.minHeight)),
        categoryCount > 0
          ? 140 + categoryCount * (chartProfile.isBarChart ? 12 : 8)
          : fullscreen ? viewport.minHeight : 240
      );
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

  private cleanupEmbeddedChart(host?: HTMLDivElement): void {
    if (!host) {
      return;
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

  private updateYAxisTitleLayout(
    spec: VisualizationSpec,
    hostWidth: number,
    fullscreen: boolean
  ): void {
    const title = this.extractAxisTitle(spec as Record<string, unknown>, 'y');
    const axisPressure = this.getAxisLabelPressure(spec as Record<string, unknown>);
    const quantitativeAxisPressure = this.getQuantitativeAxisPressure(spec as Record<string, unknown>);
    const viewport = this.getViewportProfile(hostWidth);
    const offset = axisPressure.y.needsExtraSpace
      ? Math.min(
          fullscreen ? (viewport.isMobile ? 136 : 300) : 320,
          Math.max(
            fullscreen ? (viewport.isMobile ? 42 : 96) : 140,
            (fullscreen && viewport.isMobile ? 14 : 30) + Math.round(axisPressure.y.maxLabelLength * (fullscreen ? (viewport.isMobile ? 1.6 : 2.8) : 4.6))
          )
        )
      : quantitativeAxisPressure.y.needsExtraSpace
        ? Math.min(
            fullscreen ? (viewport.isMobile ? 160 : 260) : 220,
            Math.max(
              fullscreen ? (viewport.isMobile ? 68 : 170) : 140,
              (fullscreen && viewport.isMobile ? 20 : 56) + quantitativeAxisPressure.y.maxTickLength * (fullscreen ? (viewport.isMobile ? 7 : 11) : 10)
            )
          )
        : Math.max(
            fullscreen ? (viewport.isMobile ? 52 : 140) : 110,
            Math.round(hostWidth * (fullscreen ? (viewport.isMobile ? 0.05 : 0.14) : 0.11))
          );

    if (fullscreen) {
      this.fullscreenYAxisTitle.set(title);
      this.fullscreenYAxisTitleOffset.set(offset);
      return;
    }

    this.inlineYAxisTitle.set(title);
    this.inlineYAxisTitleOffset.set(offset);
  }

  private extractAxisTitle(
    spec: Record<string, unknown>,
    axisKey: 'x' | 'y'
  ): string | null {
    const inspectEncoding = (encoding?: Record<string, unknown>): string | null => {
      const axis = encoding?.[axisKey];
      if (!axis || typeof axis !== 'object') {
        return null;
      }

      const axisRecord = axis as Record<string, unknown>;
      const explicitTitle = axisRecord['title'];
      if (typeof explicitTitle === 'string' && explicitTitle.trim()) {
        return explicitTitle.trim();
      }

      return null;
    };

    const own = inspectEncoding(spec['encoding'] as Record<string, unknown> | undefined);
    if (own) {
      return own;
    }

    const layers = Array.isArray(spec['layer']) ? (spec['layer'] as Array<Record<string, unknown>>) : [];
    for (const layer of layers) {
      const layered = inspectEncoding(layer['encoding'] as Record<string, unknown> | undefined);
      if (layered) {
        return layered;
      }
    }

    return null;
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

  private getChartProfile(spec: Record<string, unknown>): {
    isBarChart: boolean;
    isPointChart: boolean;
    prefersBottomLegend: boolean;
  } {
    const marks: string[] = [];
    const collectMark = (node: Record<string, unknown>): void => {
      const mark = node['mark'];
      if (typeof mark === 'string') {
        marks.push(mark);
        return;
      }
      if (mark && typeof mark === 'object' && typeof (mark as Record<string, unknown>)['type'] === 'string') {
        marks.push((mark as Record<string, unknown>)['type'] as string);
      }
    };

    collectMark(spec);
    const layers = Array.isArray(spec['layer']) ? (spec['layer'] as Array<Record<string, unknown>>) : [];
    layers.forEach((layer) => collectMark(layer));

    const isBarChart = marks.includes('bar');
    const isPointChart = marks.includes('point') || marks.includes('circle') || marks.includes('line') || marks.includes('area');

    return {
      isBarChart,
      isPointChart,
      prefersBottomLegend: isPointChart
    };
  }

  private getViewportProfile(hostWidth: number): ChartViewportProfile {
    if (hostWidth < 640) {
      return this.viewportProfiles.mobile;
    }
    if (hostWidth < 1024) {
      return this.viewportProfiles.tablet;
    }
    return this.viewportProfiles.desktop;
  }

  private async renderSpecToSvg(spec: VisualizationSpec): Promise<string> {
    const [vegaModule, vegaLiteModule] = await Promise.all([
      import('vega'),
      import('vega-lite')
    ]);

    const specRecord = spec as Record<string, unknown>;
    const schema = String(specRecord['$schema'] ?? '');
    const looksLikeVegaLite =
      !schema ||
      schema.includes('vega-lite') ||
      'encoding' in specRecord ||
      'mark' in specRecord ||
      'layer' in specRecord;

    const runtimeSpec = looksLikeVegaLite
      ? vegaLiteModule.compile(spec as any).spec
      : spec;

    const view = new vegaModule.View(vegaModule.parse(runtimeSpec as any), {
      renderer: 'none'
    });

    try {
      return await view.toSVG();
    } finally {
      view.finalize();
    }
  }
}
