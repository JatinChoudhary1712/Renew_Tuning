import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnChanges,
  OnDestroy,
  ViewChild,
  input,
  signal
} from '@angular/core';
import { NgIf } from '@angular/common';
import { Expand, LucideAngularModule, X } from 'lucide-angular';

interface ChartViewportProfile {
  minWidth: number;
  minHeight: number;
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
        <div #chartHost class="block min-h-[220px]"></div>
      </div>

      <div *ngIf="description()" class="mt-3 px-1 text-sm leading-6 text-[var(--muted-foreground)]">
        {{ description() }}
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
          <div #fullscreenChartHost class="block min-h-[320px]"></div>
        </div>
        <div *ngIf="description()" class="mt-3 px-1 text-sm leading-6 text-[var(--muted-foreground)]">
          {{ description() }}
        </div>
      </div>
    </div>

    <div *ngIf="error()" class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      This chart couldn’t be rendered from the response data.
    </div>
  `
})
export class ChatVegaChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('chartHost') private chartHost?: ElementRef<HTMLDivElement>;
  @ViewChild('fullscreenChartHost') private fullscreenChartHost?: ElementRef<HTMLDivElement>;

  readonly echartsOptions = input<Record<string, unknown> | null>(null);
  readonly description = input<string | null>(null);

  private resizeObserver?: ResizeObserver;
  private renderToken = 0;
  private resizeDebounceTimer: ReturnType<typeof window.setTimeout> | null = null;
  readonly error = signal(false);
  readonly expanded = signal(false);
  readonly expandIcon = Expand;
  readonly closeIcon = X;
  private readonly viewportProfiles = {
    mobile: { minWidth: 560, minHeight: 360 },
    tablet: { minWidth: 760, minHeight: 400 },
    desktop: { minWidth: 840, minHeight: 420 }
  } as const;

  ngAfterViewInit(): void {
    const host = this.chartHost?.nativeElement;
    const observedElement = this.getViewportElement(host);
    if (observedElement && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.resizeDebounceTimer) {
          window.clearTimeout(this.resizeDebounceTimer);
        }

        this.resizeDebounceTimer = window.setTimeout(() => {
          this.resizeDebounceTimer = null;
          this.scheduleInlineRender();
        }, 80);
      });
      this.resizeObserver.observe(observedElement);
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
    this.cleanupHost(this.chartHost?.nativeElement);
    this.cleanupHost(this.fullscreenChartHost?.nativeElement);
  }

  openExpanded(): void {
    this.expanded.set(true);
    this.scheduleFullscreenRender();
  }

  closeExpanded(): void {
    this.expanded.set(false);
    this.cleanupHost(this.fullscreenChartHost?.nativeElement);
    this.scheduleInlineRender();
  }

  private scheduleInlineRender(): void {
    const token = ++this.renderToken;
    requestAnimationFrame(() => {
      if (token !== this.renderToken) {
        return;
      }

      this.renderIntoHost(this.chartHost?.nativeElement, false);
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

        this.renderIntoHost(this.fullscreenChartHost?.nativeElement, true);
      });
    });
  }

  private renderIntoHost(host?: HTMLDivElement, fullscreen = false): void {
    const options = this.echartsOptions();
    if (!host || !options) {
      return;
    }

    const containerWidth = this.getViewportWidth(host);
    if (containerWidth <= 0) {
      return;
    }

    try {
      const size = this.getChartFrameSize(options, containerWidth, fullscreen);
      host.style.width = `${size.width}px`;
      host.style.height = `${size.height}px`;
      host.replaceChildren(this.buildFrame(options, size.width, size.height));
      this.error.set(false);
    } catch {
      this.cleanupHost(host);
      this.error.set(true);
    }
  }

  private getViewportWidth(host: HTMLDivElement): number {
    return this.getViewportElement(host)?.clientWidth || host.clientWidth || 0;
  }

  private getViewportElement(host?: HTMLDivElement): HTMLDivElement | undefined {
    const candidate = host?.parentElement instanceof HTMLDivElement ? host.parentElement : undefined;
    return candidate ?? host;
  }

  private getChartFrameSize(
    option: Record<string, unknown>,
    hostWidth: number,
    fullscreen: boolean
  ): { width: number; height: number } {
    const viewport = this.getViewportProfile(hostWidth);
    const xAxis = this.getFirstAxis(option['xAxis']);
    const yAxis = this.getFirstAxis(option['yAxis']);
    const xCategoryCount = this.getAxisCategoryCount(xAxis);
    const yCategoryCount = this.getAxisCategoryCount(yAxis);
    const seriesType = this.getPrimarySeriesType(option);

    const minWidth = fullscreen ? Math.max(960, hostWidth) : Math.max(viewport.minWidth, hostWidth);
    const widthFromCategories = xCategoryCount > 0
      ? 180 + xCategoryCount * (seriesType === 'bar' ? 62 : 74)
      : minWidth;
    const width = Math.max(minWidth, widthFromCategories);

    const minHeight = fullscreen ? Math.max(560, viewport.minHeight + 120) : viewport.minHeight;
    const heightFromHorizontalCategories = yCategoryCount > 0 ? 180 + yCategoryCount * 34 : 0;
    const heightFromDenseXAxis = xCategoryCount > 10 ? 420 + Math.max(0, xCategoryCount - 10) * 12 : 0;
    const height = Math.max(minHeight, heightFromHorizontalCategories, heightFromDenseXAxis);

    return { width, height };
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

  private getFirstAxis(axis: unknown): Record<string, unknown> | null {
    if (Array.isArray(axis)) {
      const firstAxis = axis.find(
        (entry): entry is Record<string, unknown> =>
          !!entry && typeof entry === 'object' && !Array.isArray(entry)
      );
      return firstAxis ?? null;
    }

    if (axis && typeof axis === 'object' && !Array.isArray(axis)) {
      return axis as Record<string, unknown>;
    }

    return null;
  }

  private getAxisCategoryCount(axis: Record<string, unknown> | null): number {
    if (!axis || axis['type'] !== 'category') {
      return 0;
    }

    const data = axis['data'];
    return Array.isArray(data) ? data.length : 0;
  }

  private getPrimarySeriesType(option: Record<string, unknown>): string | null {
    const series = option['series'];
    if (!Array.isArray(series)) {
      return null;
    }

    for (const entry of series) {
      if (entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>)['type'] === 'string') {
        return (entry as Record<string, unknown>)['type'] as string;
      }
    }

    return null;
  }

  private buildFrame(
    option: Record<string, unknown>,
    width: number,
    height: number
  ): HTMLIFrameElement {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('title', 'Chart');
    iframe.style.width = `${width}px`;
    iframe.style.height = `${height}px`;
    iframe.style.border = '0';
    iframe.style.display = 'block';
    iframe.srcdoc = this.buildEChartsDocument(option, width, height);
    return iframe;
  }

  private buildEChartsDocument(
    option: Record<string, unknown>,
    width: number,
    height: number
  ): string {
    const serializedOption = JSON.stringify(option)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/<\/script/gi, '<\\/script');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <script src="https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js"></script>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      background: transparent;
      overflow: hidden;
    }

    #chart {
      width: ${width}px;
      height: ${height}px;
    }
  </style>
</head>
<body>
  <div id="chart"></div>
  <script>
    const chart = echarts.init(document.getElementById('chart'), null, { renderer: 'canvas' });
    chart.setOption(${serializedOption});
    window.addEventListener('resize', () => chart.resize());
  </script>
</body>
</html>`;
  }

  private cleanupHost(host?: HTMLDivElement): void {
    if (!host) {
      return;
    }

    host.replaceChildren();
    host.style.width = '';
    host.style.height = '';
  }
}
