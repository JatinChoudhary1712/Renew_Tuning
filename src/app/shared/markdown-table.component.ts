import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  OnChanges,
  ViewChild,
  output
} from '@angular/core';
import {
  applyMarkdownTableFormattingToElement,
  formatMarkdownTablesHtml
} from './markdown-table-format.util';

@Component({
  standalone: true,
  selector: 'app-markdown-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="markdown-body">
      <div
        #scrollHost
        class="markdown-table-scroll"
        (scroll)="rememberScroll()"
        (pointerdown)="interacted.emit()"
        (wheel)="interacted.emit()"
        (touchstart)="interacted.emit()"
      >
        <div class="markdown-table-content" [innerHTML]="formattedHtml"></div>
      </div>
    </div>
  `
})
export class MarkdownTableComponent implements OnChanges {
  @ViewChild('scrollHost') private scrollHost?: ElementRef<HTMLDivElement>;
  @Input() html = '';
  readonly interacted = output<void>();

  private lastScrollLeft = 0;
  private lastScrollTop = 0;
  formattedHtml = '';

  ngOnChanges(): void {
    this.formattedHtml = this.formatTableMarkup(this.html);
    requestAnimationFrame(() => {
      const host = this.scrollHost?.nativeElement;
      if (!host) {
        return;
      }

      host
        .querySelectorAll('table')
        .forEach((table, index) =>
          applyMarkdownTableFormattingToElement(table as HTMLTableElement, index)
        );

      host.scrollLeft = this.lastScrollLeft;
      host.scrollTop = this.lastScrollTop;
    });
  }

  rememberScroll(): void {
    const host = this.scrollHost?.nativeElement;
    if (!host) {
      return;
    }

    this.lastScrollLeft = host.scrollLeft;
    this.lastScrollTop = host.scrollTop;
  }

  private formatTableMarkup(html: string): string {
    return formatMarkdownTablesHtml(html);
  }
}
