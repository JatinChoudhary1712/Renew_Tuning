import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  OnChanges,
  ViewChild,
  inject,
  output,
  signal
} from '@angular/core';
import { NgIf } from '@angular/common';
import { MarkdownRendererService } from './markdown-renderer.service';
import hljs from 'highlight.js';

@Component({
  standalone: true,
  selector: 'app-markdown-renderer',
  imports: [NgIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #contentHost
      class="markdown-body"
      [innerHTML]="renderedHtml()"
      (pointerdown)="onTableInteraction($event)"
      (wheel)="onTableInteraction($event)"
      (touchstart)="onTableInteraction($event)"
    ></div>
  `
})
export class MarkdownRendererComponent implements OnChanges, AfterViewInit {
  @ViewChild('contentHost') private contentHost?: ElementRef<HTMLDivElement>;
  @Input() content = '';
  readonly tableInteracted = output<void>();

  private readonly markdown = inject(MarkdownRendererService);
  private renderRequestId = 0;
  private pendingHtml: string | null = null;
  private tableInteractionUntil = 0;
  private tableInteractionTimer: ReturnType<typeof window.setTimeout> | null = null;
  readonly renderedHtml = signal('');

  ngOnChanges(): void {
    void this.renderContent();
  }

  ngAfterViewInit(): void {
    this.enhanceCodeBlocks();
  }

  private async renderContent(): Promise<void> {
    const requestId = ++this.renderRequestId;
    const previousTableScroll = this.captureTableScrollState();
    const html = this.wrapScrollableTables(await this.markdown.render(this.content));
    if (requestId !== this.renderRequestId) {
      return;
    }

    this.commitRenderedHtml(html, previousTableScroll);
  }

  private enhanceCodeBlocks(): void {
    const host = this.contentHost?.nativeElement;
    if (!host) {
      return;
    }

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

  onTableInteraction(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('[data-markdown-table-scroll]')) {
      this.extendTableInteractionWindow();
      this.tableInteracted.emit();
    }
  }

  private extendTableInteractionWindow(): void {
    this.tableInteractionUntil = Date.now() + 320;
    if (this.tableInteractionTimer) {
      window.clearTimeout(this.tableInteractionTimer);
    }

    this.tableInteractionTimer = window.setTimeout(() => {
      this.tableInteractionTimer = null;
      if (this.pendingHtml !== null) {
        const previousTableScroll = this.captureTableScrollState();
        const pending = this.pendingHtml;
        this.pendingHtml = null;
        this.commitRenderedHtml(pending, previousTableScroll);
      }
    }, 340);
  }

  private commitRenderedHtml(
    html: string,
    previousTableScroll: Array<{ key: string; left: number; top: number }>
  ): void {
    if (Date.now() < this.tableInteractionUntil) {
      this.pendingHtml = html;
      return;
    }

    this.pendingHtml = null;
    this.renderedHtml.set(html);
    queueMicrotask(() => {
      this.restoreTableScrollState(previousTableScroll);
      this.enhanceCodeBlocks();
    });
  }

  private captureTableScrollState(): Array<{ key: string; left: number; top: number }> {
    const host = this.contentHost?.nativeElement;
    if (!host) {
      return [];
    }

    return Array.from(host.querySelectorAll<HTMLElement>('[data-markdown-table-scroll]')).map((wrapper) => ({
      key: wrapper.dataset['tableKey'] ?? '',
      left: wrapper.scrollLeft,
      top: wrapper.scrollTop
    }));
  }

  private restoreTableScrollState(state: Array<{ key: string; left: number; top: number }>): void {
    const host = this.contentHost?.nativeElement;
    if (!host || !state.length) {
      return;
    }

    const wrappers = Array.from(host.querySelectorAll<HTMLElement>('[data-markdown-table-scroll]'));
    wrappers.forEach((wrapper, index) => {
      const key = wrapper.dataset['tableKey'] ?? '';
      const exact = state.find((item) => item.key === key);
      const fallback = state[index];
      const next = exact ?? fallback;
      if (!next) {
        return;
      }

      wrapper.scrollLeft = next.left;
      wrapper.scrollTop = next.top;
    });
  }

  private wrapScrollableTables(html: string): string {
    if (!html.includes('<table')) {
      return html;
    }

    const documentNode = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const root = documentNode.body.firstElementChild;
    if (!root) {
      return html;
    }

    Array.from(root.querySelectorAll('table')).forEach((table, index) => {
      if (table.parentElement?.matches('[data-markdown-table-scroll]')) {
        return;
      }

      const wrapper = documentNode.createElement('div');
      wrapper.className = 'markdown-table-scroll';
      wrapper.setAttribute('data-markdown-table-scroll', 'true');
      wrapper.setAttribute('data-table-key', `${index}:${(table.textContent ?? '').slice(0, 64)}`);
      table.parentNode?.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });

    return root.innerHTML;
  }
}
