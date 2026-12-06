import { describe, expect, it, vi } from 'vitest';
import { PdfDocumentManager, getPageRenderMetrics } from './pdfReader';

describe('page rendering size', () => {
  it('keeps CSS display size separate from high-resolution canvas pixels', () => {
    const metrics = getPageRenderMetrics(600, 800, 300, 400, 1, 2);

    expect(metrics.cssWidth).toBe(300);
    expect(metrics.cssHeight).toBe(400);
    expect(metrics.pixelWidth).toBe(600);
    expect(metrics.pixelHeight).toBe(800);
  });
});

describe('PdfDocumentManager', () => {
  it('releases the previous document when replacing it', async () => {
    const firstDocument = { pdf: {}, destroy: vi.fn().mockResolvedValue(undefined) };
    const secondDocument = { pdf: {}, destroy: vi.fn().mockResolvedValue(undefined) };
    const loader = vi
      .fn()
      .mockResolvedValueOnce(firstDocument)
      .mockResolvedValueOnce(secondDocument);
    const manager = new PdfDocumentManager();
    const firstFile = new File(['first'], 'first.pdf', { type: 'application/pdf' });
    const secondFile = new File(['second'], 'second.pdf', { type: 'application/pdf' });

    await manager.replace(firstFile, loader);
    await manager.replace(secondFile, loader);

    expect(firstDocument.destroy).toHaveBeenCalledOnce();
    expect(manager.document).toBe(secondDocument);
  });

  it('keeps the current document when the replacement cannot be loaded', async () => {
    const currentDocument = { pdf: {}, destroy: vi.fn().mockResolvedValue(undefined) };
    const manager = new PdfDocumentManager();
    const loader = vi.fn().mockResolvedValueOnce(currentDocument).mockRejectedValueOnce(new Error('Invalid PDF'));

    await manager.replace(new File(['valid'], 'valid.pdf'), loader);
    await expect(manager.replace(new File(['invalid'], 'invalid.pdf'), loader)).rejects.toThrow('Invalid PDF');

    expect(manager.document).toBe(currentDocument);
    expect(currentDocument.destroy).not.toHaveBeenCalled();
  });
});
