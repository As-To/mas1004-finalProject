import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { INITIAL_ZOOM, clampZoom } from './reader';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export type ManagedPdfDocument = {
  pdf: PDFDocumentProxy;
  destroy: () => Promise<void>;
};

export type PdfLoader = (data: ArrayBuffer) => Promise<ManagedPdfDocument>;

export type PageRenderMetrics = {
  cssWidth: number;
  cssHeight: number;
  pixelWidth: number;
  pixelHeight: number;
  pixelScale: number;
};

export type RenderedPage = {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
};

export function getPageRenderMetrics(
  pageWidth: number,
  pageHeight: number,
  maxWidth: number,
  maxHeight: number,
  zoom: number,
  devicePixelRatio = 1,
): PageRenderMetrics {
  const fitScale = Math.min(maxWidth / pageWidth, maxHeight / pageHeight) * clampZoom(zoom);
  const pixelRatio = Math.min(Math.max(devicePixelRatio, 1), 3);
  const cssWidth = pageWidth * fitScale;
  const cssHeight = pageHeight * fitScale;

  return {
    cssWidth,
    cssHeight,
    pixelWidth: Math.ceil(cssWidth * pixelRatio),
    pixelHeight: Math.ceil(cssHeight * pixelRatio),
    pixelScale: fitScale * pixelRatio,
  };
}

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

export async function renderPageToCanvas(
  document: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  maxWidth: number,
  maxHeight: number,
  zoom = INITIAL_ZOOM,
): Promise<{ width: number; height: number }> {
  const renderedPage = await renderPageToCanvasBuffer(
    document,
    pageNumber,
    canvas.ownerDocument,
    maxWidth,
    maxHeight,
    zoom,
  );
  commitRenderedPage(canvas, renderedPage);
  return { width: renderedPage.width, height: renderedPage.height };
}

/** Renders all requested pages before changing any visible canvas. */
export async function renderPagesToBuffers(
  document: PDFDocumentProxy,
  pageNumbers: readonly number[],
  canvasDocument: Document,
  maxWidth: number,
  maxHeight: number,
  zoom = INITIAL_ZOOM,
): Promise<RenderedPage[]> {
  return Promise.all(pageNumbers.map((pageNumber) => renderPageToCanvasBuffer(
    document,
    pageNumber,
    canvasDocument,
    maxWidth,
    maxHeight,
    zoom,
  )));
}

export function commitRenderedPage(canvas: HTMLCanvasElement, renderedPage: RenderedPage): void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a canvas rendering context.');
  canvas.width = renderedPage.canvas.width;
  canvas.height = renderedPage.canvas.height;
  canvas.style.width = `${renderedPage.width}px`;
  canvas.style.height = `${renderedPage.height}px`;
  context.drawImage(renderedPage.canvas, 0, 0);
}

async function renderPageToCanvasBuffer(
  document: PDFDocumentProxy,
  pageNumber: number,
  canvasDocument: Document,
  maxWidth: number,
  maxHeight: number,
  zoom = INITIAL_ZOOM,
): Promise<RenderedPage> {
  const page = await document.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const devicePixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio;
  const metrics = getPageRenderMetrics(
    baseViewport.width,
    baseViewport.height,
    maxWidth,
    maxHeight,
    zoom,
    devicePixelRatio,
  );
  const viewport = page.getViewport({ scale: Math.max(metrics.pixelScale, 0.1) });
  const renderCanvas = canvasDocument.createElement('canvas');
  renderCanvas.width = Math.ceil(viewport.width);
  renderCanvas.height = Math.ceil(viewport.height);
  await page.render({ canvas: renderCanvas, viewport }).promise;
  return { canvas: renderCanvas, width: metrics.cssWidth, height: metrics.cssHeight };
}
