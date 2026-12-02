import { describe, expect, it, vi } from 'vitest';
import { PdfDocumentManager, getPagePair } from './pdfReader';

describe('getPagePair', () => {
  it('returns two pages in order', () => {
    expect(getPagePair(1, 6)).toEqual([1, 2]);
    expect(getPagePair(3, 6)).toEqual([3, 4]);
  });

  it('returns only the final page for an odd document', () => {
    expect(getPagePair(5, 5)).toEqual([5, null]);
  });

  it('keeps requested pages within document boundaries', () => {
    expect(getPagePair(0, 3)).toEqual([1, 2]);
    expect(getPagePair(99, 3)).toEqual([3, null]);
    expect(getPagePair(1, 0)).toEqual([1, null]);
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
