import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export type ManagedPdfDocument = {
  pdf: PDFDocumentProxy;
  destroy: () => Promise<void>;
};

export type PdfLoader = (data: ArrayBuffer) => Promise<ManagedPdfDocument>;

export const loadPdfData: PdfLoader = async (data) => {
  const loadingTask = pdfjsLib.getDocument({ data });
  return {
    pdf: await loadingTask.promise,
    destroy: () => loadingTask.destroy(),
  };
};

export class PdfDocumentManager {
  private currentDocument: ManagedPdfDocument | null = null;

  get document(): ManagedPdfDocument | null {
    return this.currentDocument;
  }

  async replace(file: File, loader: PdfLoader = loadPdfData): Promise<ManagedPdfDocument> {
    const data = await file.arrayBuffer();
    const nextDocument = await loader(data);
    await this.close();
    this.currentDocument = nextDocument;
    return this.currentDocument;
  }

  async close(): Promise<void> {
    const documentToClose = this.currentDocument;
    this.currentDocument = null;
    await documentToClose?.destroy();
  }
}

export function getPagePair(startPage: number, totalPages: number): [number, number | null] {
  if (totalPages < 1) {
    return [1, null];
  }

  const firstPage = Math.min(Math.max(Math.floor(startPage), 1), totalPages);
  const secondPage = firstPage < totalPages ? firstPage + 1 : null;
  return [firstPage, secondPage];
}

function getLastPairStart(totalPages: number): number {
  if (totalPages < 1) return 1;
  return totalPages % 2 === 0 ? totalPages - 1 : totalPages;
}

export function getPairStartForPage(page: number, totalPages: number): number {
  const boundedPage = Math.min(Math.max(Math.floor(page), 1), Math.max(totalPages, 1));
  const pairStart = boundedPage % 2 === 0 ? boundedPage - 1 : boundedPage;
  return Math.min(pairStart, getLastPairStart(totalPages));
}

export function getNextPairStart(currentStart: number, totalPages: number): number {
  return Math.min(getPairStartForPage(currentStart, totalPages) + 2, getLastPairStart(totalPages));
}

export function getPreviousPairStart(currentStart: number, totalPages: number): number {
  return Math.max(getPairStartForPage(currentStart, totalPages) - 2, 1);
}

export async function renderPageToCanvas(
  document: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  maxWidth: number,
  maxHeight: number,
): Promise<void> {
  const page = await document.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(maxWidth / baseViewport.width, maxHeight / baseViewport.height);
  const viewport = page.getViewport({ scale: Math.max(scale, 0.1) });
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Could not create a canvas rendering context.');
  }

  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;
}
