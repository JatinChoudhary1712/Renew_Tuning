import { Injectable } from '@angular/core';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

@Injectable({ providedIn: 'root' })
export class MarkdownRendererService {
  async render(content: string): Promise<string> {
    const source = content?.trim() ? content : '';
    const file = await unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMath)
      .use(remarkRehype, { allowDangerousHtml: true })
      .use(rehypeRaw)
      .use(this.rehypeExternalLinks)
      .use(rehypeKatex)
      .use(rehypeStringify)
      .process(source);

    return String(file);
  }

  private rehypeExternalLinks() {
    return (tree: unknown) => {
      visit(tree as Parameters<typeof visit>[0], 'element', (node: {
        tagName?: string;
        properties?: Record<string, unknown>;
      }) => {
        if (node.tagName !== 'a' || !node.properties) {
          return;
        }

        const href = String(node.properties['href'] ?? '');
        if (!href.startsWith('http')) {
          return;
        }

        node.properties['target'] = '_blank';
        node.properties['rel'] = 'noopener noreferrer';
      });
    };
  }
}
