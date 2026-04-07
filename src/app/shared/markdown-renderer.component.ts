import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Input,
  OnChanges,
  QueryList,
  ViewChildren,
  inject,
  output,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgFor, NgIf } from '@angular/common';
import { MarkdownRendererService } from './markdown-renderer.service';
import { MarkdownTableComponent } from './markdown-table.component';
import hljs from 'highlight.js';
import { Subject, debounceTime } from 'rxjs';
import {
  applyMarkdownTableFormattingToElement,
  formatMarkdownTablesHtml
} from './markdown-table-format.util';

interface MarkdownSegment {
  id: string;
  kind: 'html' | 'table';
  html: string;
}

@Component({
  standalone: true,
  selector: 'app-markdown-renderer',
  imports: [NgFor, NgIf, MarkdownTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *ngFor="let segment of renderedSegments(); trackBy: trackSegment">
      <div
        *ngIf="segment.kind === 'html'"
        #htmlHost
        class="markdown-body"
        [innerHTML]="segment.html"
      ></div>
      <app-markdown-table
        *ngIf="segment.kind === 'table'"
        [html]="segment.html"
        (interacted)="tableInteracted.emit()"
      />
    </ng-container>
  `
})
export class MarkdownRendererComponent implements OnChanges, AfterViewInit {
  @ViewChildren('htmlHost') private htmlHosts?: QueryList<ElementRef<HTMLDivElement>>;
  @Input() content = '';
  readonly tableInteracted = output<void>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly markdown = inject(MarkdownRendererService);
  private readonly renderQueue = new Subject<string>();
  private renderRequestId = 0;
  readonly renderedSegments = signal<MarkdownSegment[]>([]);

  constructor() {
    this.renderQueue
      .pipe(debounceTime(80), takeUntilDestroyed(this.destroyRef))
      .subscribe((content) => {
        void this.renderContent(content);
      });
  }

  ngOnChanges(): void {
    this.renderQueue.next(this.content);
  }

  ngAfterViewInit(): void {
    this.enhanceCodeBlocks();
  }

  private async renderContent(content: string): Promise<void> {
    const requestId = ++this.renderRequestId;
    const html = await this.markdown.render(content);
    if (requestId !== this.renderRequestId) {
      return;
    }

    this.renderedSegments.set(this.splitRenderedHtml(html));
    requestAnimationFrame(() => {
      this.enhanceCodeBlocks();
    });
  }

  private enhanceCodeBlocks(): void {
    for (const hostRef of this.htmlHosts?.toArray() ?? []) {
      const host = hostRef.nativeElement;
      host
        .querySelectorAll('table')
        .forEach((table, index) =>
          applyMarkdownTableFormattingToElement(table as HTMLTableElement, index)
        );

      const codeBlocks = host.querySelectorAll('pre code');
      codeBlocks.forEach((codeBlock) => {
        const codeElement = codeBlock as HTMLElement;
        hljs.highlightElement(codeElement);

        const pre = codeElement.parentElement;
        if (!pre || pre.dataset['enhanced'] === 'true') {
          return;
        }

        pre.dataset['enhanced'] = 'true';
        pre.classList.add(
          'relative',
          'mb-4',
          'overflow-x-auto',
          'rounded-xl',
          'border',
          'border-[var(--border)]',
          'bg-slate-950',
          'p-4'
        );

        codeElement.classList.add('text-sm');

        const copyButton = document.createElement('button');
        copyButton.type = 'button';
        copyButton.textContent = 'Copy';
        copyButton.className =
          'absolute right-3 top-3 rounded-md bg-white/10 px-2 py-1 text-xs font-medium text-white transition hover:bg-white/20';
        copyButton.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(codeElement.innerText);
            copyButton.textContent = 'Copied';
            window.setTimeout(() => {
              copyButton.textContent = 'Copy';
            }, 1800);
          } catch {
            copyButton.textContent = 'Failed';
            window.setTimeout(() => {
              copyButton.textContent = 'Copy';
            }, 1800);
          }
        });

        pre.appendChild(copyButton);
      });
    }
  }

  private splitRenderedHtml(html: string): MarkdownSegment[] {
    if (!html.includes('<table')) {
      return html ? [{ id: 'html-0', kind: 'html', html }] : [];
    }

    const documentNode = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const root = documentNode.body.firstElementChild;
    if (!root) {
      return html ? [{ id: 'html-0', kind: 'html', html }] : [];
    }

    const segments: MarkdownSegment[] = [];
    let htmlBuffer = '';
    let htmlIndex = 0;
    let tableIndex = 0;

    const flushHtmlBuffer = (): void => {
      if (!htmlBuffer.trim()) {
        htmlBuffer = '';
        return;
      }

      segments.push({
        id: `html-${htmlIndex++}`,
        kind: 'html',
        html: formatMarkdownTablesHtml(htmlBuffer)
      });
      htmlBuffer = '';
    };

    for (const node of Array.from(root.childNodes)) {
      if (node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName.toLowerCase() === 'table') {
        flushHtmlBuffer();
        segments.push({
          id: `table-${tableIndex++}`,
          kind: 'table',
          html: (node as Element).outerHTML
        });
        continue;
      }

      htmlBuffer += this.serializeNode(node, documentNode);
    }

    flushHtmlBuffer();
    return segments;
  }

  private serializeNode(node: ChildNode, documentNode: Document): string {
    if (node.nodeType === Node.ELEMENT_NODE) {
      return (node as Element).outerHTML;
    }

    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent ?? '';
    }

    const container = documentNode.createElement('div');
    container.appendChild(node.cloneNode(true));
    return container.innerHTML;
  }

  trackSegment = (_index: number, segment: MarkdownSegment): string => segment.id;
}
