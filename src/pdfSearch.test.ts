import { describe, expect, it, vi } from 'vitest';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PdfDocumentManager, type PdfLoader } from './pdfReader';
import { DocumentSearch, extractPageTexts, searchPages } from './pdfSearch';
import { applyReaderAction, getPagePair, openDocument } from './reader';
import { COOKBOOK_PAGES, NOTES_PAGES, makeTestPdf } from './testing/testPdf';

/** Loads a PDF with the build of PDF.js meant for Node.js, as the tests have no browser. */
const loadTestPdf: PdfLoader = async (data) => {
  const loadingTask = getDocument({ data: new Uint8Array(data) });
  return {
    pdf: (await loadingTask.promise) as unknown as PDFDocumentProxy,
    destroy: () => loadingTask.destroy(),
  };
};

function pdfFile(pages: string[][], name: string): File {
  return new File([makeTestPdf(pages) as BlobPart], name, { type: 'application/pdf' });
}

describe('searchPages', () => {
  const pages = [
    'Tomato soup\nIngredients: 4 ripe tomatoes, 1 onion',
    'Chop the onion and the tomatoes. Simmer.',
    'Lemon cake\n200 g flour, 2 lemons, 3 eggs',
    '',
    'Crème brûlée\n4 egg yolks, 500 ml cream (cold)',
  ];

  it('returns the pages that contain the word, in page order', () => {
    expect(searchPages(pages, 'onion').map((result) => result.page)).toEqual([1, 2]);
    expect(searchPages(pages, 'lemon').map((result) => result.page)).toEqual([3]);
  });

  it('counts the matches on each page', () => {
    const results = searchPages(pages, 'tomato');

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ page: 1, count: 2 });
    expect(results[1]).toMatchObject({ page: 2, count: 1 });
  });

  it('ignores upper and lower case', () => {
    expect(searchPages(pages, 'LEMON CAKE').map((result) => result.page)).toEqual([3]);
    expect(searchPages(pages, 'tomato SOUP').map((result) => result.page)).toEqual([1]);
  });

  it('ignores accents, in the query and in the document', () => {
    expect(searchPages(pages, 'creme brulee').map((result) => result.page)).toEqual([5]);
    expect(searchPages(pages, 'Crème').map((result) => result.page)).toEqual([5]);
    expect(searchPages(pages, 'lémon').map((result) => result.page)).toEqual([3]);
  });

  it('finds a phrase that continues on the next line', () => {
    expect(searchPages(pages, 'soup ingredients').map((result) => result.page)).toEqual([1]);
    expect(searchPages(pages, '  lemon   cake ').map((result) => result.page)).toEqual([3]);
  });

  it('treats punctuation in the query as plain text', () => {
    expect(searchPages(pages, 'cream (cold)').map((result) => result.page)).toEqual([5]);
    expect(searchPages(pages, '.*')).toEqual([]);
    expect(searchPages(pages, 'tomatoes.').map((result) => result.page)).toEqual([2]);
  });

  it('returns nothing when the text is not in the document', () => {
    expect(searchPages(pages, 'chocolate')).toEqual([]);
  });

  it('returns nothing for an empty query', () => {
    expect(searchPages(pages, '')).toEqual([]);
    expect(searchPages(pages, '   ')).toEqual([]);
  });

  it('returns nothing for a document without text', () => {
    expect(searchPages(['', '', ''], 'soup')).toEqual([]);
    expect(searchPages([], 'soup')).toEqual([]);
  });

  it('gives the text around the first match, with the match as it is written in the document', () => {
    const [result] = searchPages(pages, 'creme brulee');

    expect(result.snippet).toEqual({ before: '', match: 'Crème brûlée', after: ' 4 egg yolks, 500 ml cream (cold)' });
  });

  it('shortens the text around a match in a long page', () => {
    const long = `${'word '.repeat(50)}saffron ${'word '.repeat(50)}`;
    const [result] = searchPages([long], 'saffron');

    expect(result.snippet.match).toBe('saffron');
    expect(result.snippet.before.startsWith('…')).toBe(true);
    expect(result.snippet.after.endsWith('…')).toBe(true);
    expect(result.snippet.before.length).toBeLessThan(50);
    expect(result.snippet.after.length).toBeLessThan(50);
  });
});

describe('searching a real PDF file', () => {
  it('reads the text of every page', async () => {
    const document = await loadTestPdf(makeTestPdf(COOKBOOK_PAGES).buffer as ArrayBuffer);

    const texts = await extractPageTexts(document.pdf);

    expect(texts).toHaveLength(COOKBOOK_PAGES.length);
    expect(texts[0]).toContain('My Cookbook');
    expect(texts[4]).toContain('200 g flour');
    expect(texts[5]).toContain('Crème brûlée');
    await document.destroy();
  });

  it('finds the pages of a recipe and of an ingredient', async () => {
    const document = await loadTestPdf(makeTestPdf(COOKBOOK_PAGES).buffer as ArrayBuffer);
    const search = new DocumentSearch(document.pdf);

    expect((await search.search('lemon cake')).map((result) => result.page)).toEqual([2, 5]);
    expect((await search.search('creme brulee')).map((result) => result.page)).toEqual([2, 6]);
    expect((await search.search('onion')).map((result) => result.page)).toEqual([3, 4]);
    expect(await search.search('chocolate')).toEqual([]);
    expect(await search.search('  ')).toEqual([]);
    await document.destroy();
  });

  it('tells a document with text from a document without any', async () => {
    const withText = await loadTestPdf(makeTestPdf(NOTES_PAGES).buffer as ArrayBuffer);
    const withoutText = await loadTestPdf(makeTestPdf([[], [], []]).buffer as ArrayBuffer);

    expect(await new DocumentSearch(withText.pdf).hasText()).toBe(true);
    expect(await new DocumentSearch(withoutText.pdf).hasText()).toBe(false);
    expect(await new DocumentSearch(withoutText.pdf).search('bread')).toEqual([]);
    await withText.destroy();
    await withoutText.destroy();
  });

  it('reads the text of the document only once', async () => {
    const document = await loadTestPdf(makeTestPdf(COOKBOOK_PAGES).buffer as ArrayBuffer);
    const getPage = vi.spyOn(document.pdf, 'getPage');
    const search = new DocumentSearch(document.pdf);

    await search.search('soup');
    await search.search('cake');
    await search.search('');

    expect(getPage).toHaveBeenCalledTimes(COOKBOOK_PAGES.length);
    await document.destroy();
  });
});

describe('opening, searching, navigating and replacing a document', () => {
  it('goes to the pair of pages that contains a search result', async () => {
    const manager = new PdfDocumentManager();
    const document = await manager.replace(pdfFile(COOKBOOK_PAGES, 'cookbook.pdf'), loadTestPdf);
    let reader = openDocument(document.pdf.numPages);
    expect(reader.totalPages).toBe(6);

    const results = await new DocumentSearch(document.pdf).search('vanilla');
    expect(results.map((result) => result.page)).toEqual([6]);

    reader = applyReaderAction(reader, { type: 'go-to-page', page: results[0].page }).state;
    expect(getPagePair(reader.currentPage, reader.totalPages)).toEqual([5, 6]);
    await manager.close();
  });

  it('searches the new document after a replacement, not the previous one', async () => {
    const manager = new PdfDocumentManager();
    const cookbook = await manager.replace(pdfFile(COOKBOOK_PAGES, 'cookbook.pdf'), loadTestPdf);
    expect((await new DocumentSearch(cookbook.pdf).search('tomato')).length).toBeGreaterThan(0);

    const notes = await manager.replace(pdfFile(NOTES_PAGES, 'notes.pdf'), loadTestPdf);
    const reader = openDocument(notes.pdf.numPages);
    const search = new DocumentSearch(notes.pdf);

    expect(manager.document).toBe(notes);
    expect(reader).toEqual({ totalPages: 3, currentPage: 1, zoom: 1 });
    expect(await search.search('tomato')).toEqual([]);
    expect((await search.search('bread')).map((result) => result.page)).toEqual([3]);
    await manager.close();
  });

  it('shows the last page alone in a real document with an odd number of pages', async () => {
    const manager = new PdfDocumentManager();
    const notes = await manager.replace(pdfFile(NOTES_PAGES, 'notes.pdf'), loadTestPdf);
    let reader = openDocument(notes.pdf.numPages);

    reader = applyReaderAction(reader, { type: 'next-pages' }).state;

    expect(getPagePair(reader.currentPage, reader.totalPages)).toEqual([3, null]);
    await manager.close();
  });

  it('refuses a file that is not a PDF and keeps the open document', async () => {
    const manager = new PdfDocumentManager();
    const cookbook = await manager.replace(pdfFile(COOKBOOK_PAGES, 'cookbook.pdf'), loadTestPdf);
    const notAPdf = new File(['this is not a pdf'], 'broken.pdf', { type: 'application/pdf' });

    await expect(manager.replace(notAPdf, loadTestPdf)).rejects.toThrow();

    expect(manager.document).toBe(cookbook);
    expect((await new DocumentSearch(cookbook.pdf).search('soup')).length).toBeGreaterThan(0);
    await manager.close();
  });
});
