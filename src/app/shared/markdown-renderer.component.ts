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
  readonly renderedHtml = signal('');

  ngOnChanges(): void {
    void this.renderContent();
  }

  ngAfterViewInit(): void {
    this.enhanceCodeBlocks();
  }

  private async renderContent(): Promise<void> {
    const requestId = ++this.renderRequestId;
    const html = await this.markdown.render(this.content);
    if (requestId !== this.renderRequestId) {
      return;
    }

    this.renderedHtml.set(html);
    queueMicrotask(() => {
      this.enhanceCodeBlocks();
    });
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
    if (target?.closest('table')) {
      this.tableInteracted.emit();
    }
  }
}
