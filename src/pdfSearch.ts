/**
 * Text search in the open document.
 *
 * The search uses the text that the PDF itself contains. Scanned pages
 * without text cannot be searched: there is no character recognition.
 */
import type { PDFDocumentProxy } from 'pdfjs-dist';

export type SearchResult = {
  /** Page number, starting at 1. */
  page: number;
  /** How many times the query appears on the page. */
  count: number;
  /** The text around the first match, cut into three parts so the match can be highlighted. */
  snippet: { before: string; match: string; after: string };
};

const SNIPPET_CONTEXT = 40;

/** Text with the letters reduced to a comparable form, and for each of its characters the position it came from. */
type FoldedText = { text: string; origin: number[] };

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Makes text comparable: no difference between upper and lower case, and
 * accents are ignored, so that "creme" finds "Crème".
 */
function fold(text: string): FoldedText {
  let folded = '';
  const origin: number[] = [];
  let position = 0;

  for (const character of text) {
    const simple = character
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
    for (let index = 0; index < simple.length; index += 1) origin.push(position);
    folded += simple;
    position += character.length;
  }

  return { text: folded, origin };
}

function cutSnippet(text: string, start: number, end: number): SearchResult['snippet'] {
  const from = Math.max(start - SNIPPET_CONTEXT, 0);
  const to = Math.min(end + SNIPPET_CONTEXT, text.length);

  return {
    before: (from > 0 ? '…' : '') + text.slice(from, start),
    match: text.slice(start, end),
    after: text.slice(end, to) + (to < text.length ? '…' : ''),
  };
}

/**
 * Finds the pages whose text contains the query, in page order.
 * An empty query finds nothing.
 */
export function searchPages(pageTexts: readonly string[], query: string): SearchResult[] {
  const wanted = fold(collapseWhitespace(query)).text;
  if (wanted.length === 0) return [];

  const results: SearchResult[] = [];
  pageTexts.forEach((pageText, pageIndex) => {
    const text = collapseWhitespace(pageText);
    const folded = fold(text);

    let count = 0;
    let first = -1;
    let found = folded.text.indexOf(wanted);
    while (found !== -1) {
      if (first === -1) first = found;
      count += 1;
      found = folded.text.indexOf(wanted, found + wanted.length);
    }
    if (count === 0) return;

    const start = folded.origin[first];
    const lastCharacter = folded.origin[first + wanted.length - 1];
    const end = lastCharacter + (text.codePointAt(lastCharacter)! > 0xffff ? 2 : 1);
    results.push({ page: pageIndex + 1, count, snippet: cutSnippet(text, start, end) });
  });

  return results;
}

/** Reads the text of every page of a document. The result has one entry per page. */
export async function extractPageTexts(pdf: PDFDocumentProxy): Promise<string[]> {
  const pageTexts: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    let text = '';
    for (const item of content.items) {
      if ('str' in item) text += item.str + (item.hasEOL ? '\n' : '');
    }
    pageTexts.push(text);
  }

  return pageTexts;
}

/**
 * The search of one open document. The text of the pages is read the first
 * time a search is made and kept in memory until the document is closed.
 */
export class DocumentSearch {
  private pageTexts: Promise<string[]> | null = null;

  constructor(private readonly pdf: PDFDocumentProxy) {}

  async search(query: string): Promise<SearchResult[]> {
    if (collapseWhitespace(query).length === 0) return [];
    return searchPages(await this.readPageTexts(), query);
  }

  /** False for a document made only of images, such as a scan: it has no text to search. */
  async hasText(): Promise<boolean> {
    return (await this.readPageTexts()).some((text) => text.trim().length > 0);
  }

  private async readPageTexts(): Promise<string[]> {
    this.pageTexts ??= extractPageTexts(this.pdf);
    try {
      return await this.pageTexts;
    } catch (error) {
      // Let a later search try to read the text again.
      this.pageTexts = null;
      throw error;
    }
  }
}
