/**
 * Reader state and reader actions.
 *
 * Everything that changes what is displayed goes through `applyReaderAction`:
 * the buttons, the page number field and the hand gestures all send the same
 * actions. This module knows nothing about PDF.js, the page or the camera.
 */

export const INITIAL_ZOOM = 1;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
export const ZOOM_STEP = 0.25;

export type ReaderState = {
  /** Number of pages of the open document. 0 means no document is open. */
  totalPages: number;
  /** First page of the pair currently displayed. */
  currentPage: number;
  zoom: number;
};

export type ReaderAction =
  | { type: 'next-pages' }
  | { type: 'previous-pages' }
  | { type: 'go-to-page'; page: number }
  | { type: 'zoom-in' }
  | { type: 'zoom-out' }
  | { type: 'set-zoom'; zoom: number }
  | { type: 'reset-zoom' }
  /**
   * Move around the zoomed document. `dx` and `dy` are fractions of the
   * visible reading area: positive `dx` shows what is further right,
   * positive `dy` shows what is further down.
   */
  | { type: 'move'; dx: number; dy: number };

export type ReaderMovement = { dx: number; dy: number };

export type ReaderResult = {
  /** The new state. It is the same object as before when nothing changed. */
  state: ReaderState;
  /** Movement to apply to the visible area, or null. */
  movement: ReaderMovement | null;
};

export const NO_DOCUMENT: ReaderState = { totalPages: 0, currentPage: 1, zoom: INITIAL_ZOOM };

/** The state of the reader just after a document has been opened. */
export function openDocument(totalPages: number): ReaderState {
  if (!Number.isInteger(totalPages) || totalPages < 1) return NO_DOCUMENT;
  return { totalPages, currentPage: 1, zoom: INITIAL_ZOOM };
}

export function hasDocument(state: ReaderState): boolean {
  return state.totalPages > 0;
}

export function isZoomedIn(state: ReaderState): boolean {
  return state.zoom > INITIAL_ZOOM;
}

export function clampZoom(value: number): number {
  return Math.min(Math.max(value, MIN_ZOOM), MAX_ZOOM);
}

export function getPagePair(startPage: number, totalPages: number): [number, number | null] {
  if (totalPages < 1) {
    return [1, null];
  }

  const firstPage = Math.min(Math.max(Math.floor(startPage), 1), totalPages);
  const secondPage = firstPage < totalPages ? firstPage + 1 : null;
  return [firstPage, secondPage];
}

export function getLastPairStart(totalPages: number): number {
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

/** The pages currently displayed, in words: "Pages 3-4 of 10", or "Page 5 of 5" when the last page is alone. */
export function describeDisplayedPages(state: ReaderState): string {
  const [firstPage, secondPage] = getPagePair(state.currentPage, state.totalPages);
  if (secondPage === null) return `Page ${firstPage} of ${state.totalPages}`;
  return `Pages ${firstPage}-${secondPage} of ${state.totalPages}`;
}

export function isValidPageNumber(page: number, totalPages: number): boolean {
  return Number.isInteger(page) && page >= 1 && page <= totalPages;
}

/**
 * Keeps a scroll position inside the zoomed document, so the document can
 * never be moved out of the reading area.
 */
export function clampScroll(position: number, contentSize: number, visibleSize: number): number {
  const furthest = Math.max(contentSize - visibleSize, 0);
  return Math.min(Math.max(position, 0), furthest);
}

function withPage(state: ReaderState, currentPage: number): ReaderState {
  return currentPage === state.currentPage ? state : { ...state, currentPage };
}

function withZoom(state: ReaderState, zoom: number): ReaderState {
  const bounded = clampZoom(zoom);
  return bounded === state.zoom ? state : { ...state, zoom: bounded };
}

/**
 * Applies one action to the reader.
 *
 * Actions that cannot apply are ignored and return the state unchanged:
 * any action without a document, a page turn beyond the first or last page,
 * an invalid page number, a zoom beyond its limits, and a movement while the
 * document is not zoomed in.
 */
export function applyReaderAction(state: ReaderState, action: ReaderAction): ReaderResult {
  if (!hasDocument(state)) return { state, movement: null };

  switch (action.type) {
    case 'next-pages':
      return { state: withPage(state, getNextPairStart(state.currentPage, state.totalPages)), movement: null };
    case 'previous-pages':
      return { state: withPage(state, getPreviousPairStart(state.currentPage, state.totalPages)), movement: null };
    case 'go-to-page':
      if (!isValidPageNumber(action.page, state.totalPages)) return { state, movement: null };
      return { state: withPage(state, getPairStartForPage(action.page, state.totalPages)), movement: null };
    case 'zoom-in':
      return { state: withZoom(state, state.zoom + ZOOM_STEP), movement: null };
    case 'zoom-out':
      return { state: withZoom(state, state.zoom - ZOOM_STEP), movement: null };
    case 'set-zoom':
      if (!Number.isFinite(action.zoom)) return { state, movement: null };
      return { state: withZoom(state, action.zoom), movement: null };
    case 'reset-zoom':
      return { state: withZoom(state, INITIAL_ZOOM), movement: null };
    case 'move':
      if (!isZoomedIn(state) || !Number.isFinite(action.dx) || !Number.isFinite(action.dy)) {
        return { state, movement: null };
      }
      return { state, movement: { dx: action.dx, dy: action.dy } };
  }
}
