import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnChanges, OnDestroy, ViewChild, effect, input, signal } from '@angular/core';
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

      <div #chartHost class="min-h-[180px] w-full overflow-x-auto"></div>
      <div *ngIf="error()" class="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
        This chart couldn’t be rendered from the response data.
      </div>
    </div>

    <div *ngIf="expanded()" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" (click)="closeExpanded()">
      <div class="w-full max-w-6xl rounded-3xl border border-[var(--border)] bg-white p-4 shadow-2xl" (click)="$event.stopPropagation()">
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
        <div #fullscreenChartHost class="min-h-[420px] w-full overflow-auto"></div>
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

  private readonly renderNonce = signal(0);
  readonly error = signal(false);
  readonly expanded = signal(false);
  readonly expandIcon = Expand;
  readonly closeIcon = X;
  private readonly pendingRender = effect(() => {
    this.renderNonce();
    queueMicrotask(() => {
      void this.renderChart();
    });
  });

  ngAfterViewInit(): void {
    this.bumpRender();
  }

  ngOnChanges(): void {
    this.bumpRender();
  }

  ngOnDestroy(): void {
    this.pendingRender.destroy();
  }

  private bumpRender(): void {
    this.renderNonce.update((value) => value + 1);
  }

  private async renderChart(): Promise<void> {
    const spec = this.spec();
    if (!spec) {
      return;
    }

    this.error.set(false);

    try {
      const responsiveSpec = this.makeResponsiveSpec(spec);
      await Promise.all(
        [this.chartHost?.nativeElement, this.fullscreenChartHost?.nativeElement]
          .filter((host): host is HTMLDivElement => !!host)
          .map(async (host) => {
            host.innerHTML = '';
            await embed(host, responsiveSpec, {
              actions: false,
              renderer: 'svg'
            });
          })
      );
    } catch {
      this.error.set(true);
    }
  }

  private makeResponsiveSpec(spec: VisualizationSpec): VisualizationSpec {
    const next = structuredClone(spec) as VisualizationSpec & {
      width?: number | string;
      autosize?: unknown;
      padding?: unknown;
    };

    next.width = 'container';
    next.autosize = {
      type: 'fit-x',
      contains: 'padding'
    };

    return next;
  }

  openExpanded(): void {
    this.expanded.set(true);
    this.bumpRender();
  }

  closeExpanded(): void {
    this.expanded.set(false);
  }
}
