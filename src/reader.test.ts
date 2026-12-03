import { describe, expect, it } from 'vitest';
import {
  INITIAL_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  NO_DOCUMENT,
  ZOOM_STEP,
  applyReaderAction,
  clampScroll,
  clampZoom,
  describeDisplayedPages,
  getNextPairStart,
  getPagePair,
  getPairStartForPage,
  getPreviousPairStart,
  openDocument,
  type ReaderAction,
  type ReaderState,
} from './reader';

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

describe('pair navigation', () => {
  it('moves through consecutive two-page spreads and stops at the end', () => {
    expect(getNextPairStart(1, 6)).toBe(3);
    expect(getNextPairStart(3, 6)).toBe(5);
    expect(getNextPairStart(5, 6)).toBe(5);
    expect(getNextPairStart(3, 5)).toBe(5);
  });

  it('moves backward through spreads and stops at the beginning', () => {
    expect(getPreviousPairStart(5, 6)).toBe(3);
    expect(getPreviousPairStart(3, 6)).toBe(1);
    expect(getPreviousPairStart(1, 6)).toBe(1);
  });

  it('maps a direct page request to the spread containing that page', () => {
    expect(getPairStartForPage(2, 6)).toBe(1);
    expect(getPairStartForPage(4, 6)).toBe(3);
    expect(getPairStartForPage(99, 5)).toBe(5);
  });
});

describe('zoom boundaries', () => {
  it('keeps zoom within the supported limits', () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(INITIAL_ZOOM + ZOOM_STEP)).toBe(1.25);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
  });
});

describe('movement boundaries', () => {
  it('keeps the visible area inside the zoomed document', () => {
    // A document 2000 wide seen through an area 800 wide can scroll from 0 to 1200.
    expect(clampScroll(300, 2000, 800)).toBe(300);
    expect(clampScroll(-50, 2000, 800)).toBe(0);
    expect(clampScroll(5000, 2000, 800)).toBe(1200);
  });

  it('does not move a document that fits in the visible area', () => {
    expect(clampScroll(120, 800, 800)).toBe(0);
    expect(clampScroll(120, 600, 800)).toBe(0);
  });
});

describe('describing the displayed pages', () => {
  it('names both pages of a pair', () => {
    expect(describeDisplayedPages(openDocument(10))).toBe('Pages 1-2 of 10');
    expect(describeDisplayedPages({ totalPages: 10, currentPage: 9, zoom: 1 })).toBe('Pages 9-10 of 10');
  });

  it('names a single page when the last page is alone', () => {
    expect(describeDisplayedPages({ totalPages: 5, currentPage: 5, zoom: 1 })).toBe('Page 5 of 5');
    expect(describeDisplayedPages(openDocument(1))).toBe('Page 1 of 1');
  });
});

/** Applies several actions in a row and returns the final state. */
function after(state: ReaderState, ...actions: ReaderAction[]): ReaderState {
  return actions.reduce((current, action) => applyReaderAction(current, action).state, state);
}

describe('opening a document', () => {
  it('starts on the first page at the initial zoom', () => {
    expect(openDocument(12)).toEqual({ totalPages: 12, currentPage: 1, zoom: INITIAL_ZOOM });
  });

  it('treats an impossible page count as no document', () => {
    expect(openDocument(0)).toBe(NO_DOCUMENT);
    expect(openDocument(Number.NaN)).toBe(NO_DOCUMENT);
  });
});

describe('reader actions: pages', () => {
  it('moves to the next and previous pair of pages', () => {
    const start = openDocument(6);

    expect(after(start, { type: 'next-pages' }).currentPage).toBe(3);
    expect(after(start, { type: 'next-pages' }, { type: 'next-pages' }).currentPage).toBe(5);
    expect(after(start, { type: 'next-pages' }, { type: 'previous-pages' }).currentPage).toBe(1);
  });

  it('does not go beyond the beginning or the end of the document', () => {
    const start = openDocument(6);
    const end = after(start, { type: 'next-pages' }, { type: 'next-pages' });

    expect(applyReaderAction(start, { type: 'previous-pages' }).state).toBe(start);
    expect(applyReaderAction(end, { type: 'next-pages' }).state).toBe(end);
  });

  it('shows the last page alone in a document with an odd number of pages', () => {
    const end = after(openDocument(5), { type: 'next-pages' }, { type: 'next-pages' }, { type: 'next-pages' });

    expect(end.currentPage).toBe(5);
    expect(getPagePair(end.currentPage, end.totalPages)).toEqual([5, null]);
  });

  it('stays on the only page of a single-page document', () => {
    const start = openDocument(1);

    expect(applyReaderAction(start, { type: 'next-pages' }).state).toBe(start);
    expect(applyReaderAction(start, { type: 'previous-pages' }).state).toBe(start);
  });

  it('goes to the pair that contains a given page', () => {
    const start = openDocument(10);

    expect(after(start, { type: 'go-to-page', page: 7 }).currentPage).toBe(7);
    expect(after(start, { type: 'go-to-page', page: 8 }).currentPage).toBe(7);
    expect(after(start, { type: 'go-to-page', page: 10 }).currentPage).toBe(9);
  });

  it('ignores an invalid page number', () => {
    const start = after(openDocument(10), { type: 'go-to-page', page: 5 });

    for (const page of [0, -3, 11, 2.5, Number.NaN]) {
      expect(applyReaderAction(start, { type: 'go-to-page', page }).state).toBe(start);
    }
  });

  it('keeps the zoom when the page changes', () => {
    const zoomed = after(openDocument(6), { type: 'zoom-in' }, { type: 'next-pages' });

    expect(zoomed).toEqual({ totalPages: 6, currentPage: 3, zoom: INITIAL_ZOOM + ZOOM_STEP });
  });
});

describe('reader actions: zoom and movement', () => {
  it('zooms in and out one step at a time', () => {
    const start = openDocument(4);

    expect(after(start, { type: 'zoom-in' }).zoom).toBe(1.25);
    expect(after(start, { type: 'zoom-in' }, { type: 'zoom-in' }, { type: 'zoom-out' }).zoom).toBe(1.25);
  });

  it('keeps the zoom within its limits', () => {
    const start = openDocument(4);
    const manyZoomIns = Array<ReaderAction>(40).fill({ type: 'zoom-in' });
    const manyZoomOuts = Array<ReaderAction>(40).fill({ type: 'zoom-out' });

    expect(after(start, ...manyZoomIns).zoom).toBe(MAX_ZOOM);
    expect(after(start, ...manyZoomIns, ...manyZoomOuts).zoom).toBe(MIN_ZOOM);
    expect(applyReaderAction(start, { type: 'zoom-out' }).state).toBe(start);
  });

  it('resets the zoom to the initial view', () => {
    const zoomed = after(openDocument(4), { type: 'zoom-in' }, { type: 'zoom-in' }, { type: 'zoom-in' });

    expect(after(zoomed, { type: 'reset-zoom' }).zoom).toBe(INITIAL_ZOOM);
  });

  it('moves around the document only when it is zoomed in', () => {
    const fitted = openDocument(4);
    const zoomed = after(fitted, { type: 'zoom-in' });
    const move: ReaderAction = { type: 'move', dx: 0.2, dy: -0.1 };

    expect(applyReaderAction(fitted, move)).toEqual({ state: fitted, movement: null });
    expect(applyReaderAction(zoomed, move)).toEqual({ state: zoomed, movement: { dx: 0.2, dy: -0.1 } });
  });

  it('ignores a movement that is not a number', () => {
    const zoomed = after(openDocument(4), { type: 'zoom-in' });

    expect(applyReaderAction(zoomed, { type: 'move', dx: Number.NaN, dy: 0 }).movement).toBeNull();
  });
});

describe('reader actions without a document', () => {
  it('ignores every action', () => {
    const actions: ReaderAction[] = [
      { type: 'next-pages' },
      { type: 'previous-pages' },
      { type: 'go-to-page', page: 1 },
      { type: 'zoom-in' },
      { type: 'zoom-out' },
      { type: 'reset-zoom' },
      { type: 'move', dx: 0.5, dy: 0.5 },
    ];

    for (const action of actions) {
      expect(applyReaderAction(NO_DOCUMENT, action)).toEqual({ state: NO_DOCUMENT, movement: null });
    }
  });
});
