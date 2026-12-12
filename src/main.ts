import './style.css';
import { PdfDocumentManager, commitRenderedPage, renderPagesToBuffers } from './pdfReader';
import { DocumentSearch, type SearchResult } from './pdfSearch';
import {
  INITIAL_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  NO_DOCUMENT,
  applyReaderAction,
  clampScroll,
  describeDisplayedPages,
  getLastPairStart,
  getPagePair,
  hasDocument,
  isValidPageNumber,
  isZoomedIn,
  openDocument,
  type ReaderAction,
  type ReaderMovement,
  type ReaderState,
} from './reader';
import { stopCameraStream } from './camera';
import {
  clearHandDebug,
  createHandLandmarker,
  drawHandDebug,
} from './handDetection';
import { GestureControl } from './gestureControl';
import { GESTURE_CONFIG } from './gestureConfig';
import { formatGestureDebug, type RecognisedAction } from './gestureDebug';
import type { HandLandmarker } from '@mediapipe/tasks-vision';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Application root was not found.');
}

app.innerHTML = `
  <main class="app-shell">
    <header class="topbar">
      <div>
        <p class="eyebrow">Hands-free reading</p>
        <h1>Digital Cookbook</h1>
      </div>
      <div id="document-state" class="document-state" role="status" aria-live="polite">
        <span class="state-dot"></span>
        No document open
      </div>
    </header>

    <div class="workspace">
      <section class="reader-panel" aria-labelledby="reader-heading">
        <div class="reader-heading-row">
          <div>

            <h2 id="reader-heading">Your open book</h2>
          </div>
          <span id="page-count" class="page-count">Pages &mdash; / &mdash;</span>
        </div>

        <div class="book-stage" aria-label="Two-page document preview">
          <div class="book-shell">
            <div id="book-empty-state" class="book-empty-state">
              <span class="placeholder-icon">&#8761;</span>
              <p>Import a PDF to begin reading</p>
            </div>
            <div id="book" class="book" hidden>
              <div class="page left">
                <canvas id="page-canvas-one" class="page-canvas"></canvas>
              </div>
              <div class="page right">
                <canvas id="page-canvas-two" class="page-canvas"></canvas>
              </div>
            </div>
          </div>
          <svg id="tracking-overlay" class="tracking-overlay" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" hidden>
            <line id="tracking-pinch-line" class="tracking-pinch-line" x1="0" y1="0" x2="0" y2="0" />
            <circle id="tracking-thumb" class="tracking-point tracking-thumb" cx="0" cy="0" r="0.014" />
            <circle id="tracking-index" class="tracking-point tracking-index" cx="0" cy="0" r="0.014" />
          </svg>
        </div>

        <nav class="reader-controls" aria-label="Manual reading controls">
          <button id="previous-pages" class="icon-button" type="button" disabled aria-label="Previous pages">&larr;</button>
          <label class="page-jump">
            <span>Page</span>
            <input id="page-input" type="number" value="1" min="1" disabled aria-label="Current page" />
            <span id="page-total">of &mdash;</span>
          </label>
          <button id="next-pages" class="icon-button" type="button" disabled aria-label="Next pages">&rarr;</button>
          <span class="control-divider" aria-hidden="true"></span>
          <button id="zoom-out" class="secondary-button" type="button" disabled aria-label="Zoom out">&minus;</button>
          <span id="zoom-level" class="zoom-level">100%</span>
          <button id="zoom-in" class="secondary-button" type="button" disabled aria-label="Zoom in">&plus;</button>
          <button id="reset-view" class="reset-button" type="button" disabled>Reset view</button>
          <span class="control-divider" aria-hidden="true"></span>
          <div class="pan-controls" aria-label="Move around zoomed document">
            <button id="move-left" class="secondary-button" type="button" disabled aria-label="Move left">&larr;</button>
            <button id="move-up" class="secondary-button" type="button" disabled aria-label="Move up">&uarr;</button>
            <button id="move-down" class="secondary-button" type="button" disabled aria-label="Move down">&darr;</button>
            <button id="move-right" class="secondary-button" type="button" disabled aria-label="Move right">&rarr;</button>
          </div>
        </nav>
      </section>

      <aside class="sidebar" aria-label="Document and camera controls">
        <section class="sidebar-card document-card" aria-labelledby="document-title">
          <div class="card-heading">
            <div>
              <p class="section-label">Document</p>
              <h2 id="document-title">Open a cookbook</h2>
            </div>
            <span class="card-icon" aria-hidden="true">&#9647;</span>
          </div>
          <p id="document-description" class="card-description">Choose a PDF stored on this computer. It will stay in the browser only.</p>
          <input id="pdf-input" type="file" accept="application/pdf,.pdf" hidden />
          <div class="document-actions">
            <button id="import-pdf" class="primary-button" type="button">
              <span aria-hidden="true">&plus;</span>
              Import PDF
            </button>
            <button id="close-pdf" class="secondary-button full-width" type="button" hidden>Close document</button>
          </div>
          <p id="document-message" class="feature-note" role="alert">PDF files are processed locally in this browser.</p>
        </section>

        <section class="sidebar-card search-card" aria-labelledby="search-title">
          <div class="card-heading">
            <div>
              <p class="section-label">Search</p>
              <h2 id="search-title">Find a recipe</h2>
            </div>
          </div>
          <form id="search-form" class="search-form" role="search">
            <input id="search-input" type="search" placeholder="Word or phrase" aria-label="Search the document" autocomplete="off" disabled />
            <button id="search-button" class="secondary-button" type="submit" disabled>Search</button>
          </form>
          <p id="search-message" class="feature-note" role="status" aria-live="polite">Open a PDF to search its text.</p>
          <ol id="search-results" class="search-results" hidden></ol>
        </section>

        <section class="sidebar-card camera-card" aria-labelledby="camera-title">
          <div class="card-heading">
            <div>
              <p class="section-label">Gesture control</p>
              <h2 id="camera-title">Camera</h2>
            </div>
            <span class="camera-status">Off</span>
          </div>
          <div class="camera-preview" aria-label="Camera preview placeholder">
            <video id="camera-video" playsinline muted hidden></video>
            <canvas id="hand-debug-overlay" class="hand-debug-overlay" hidden></canvas>
            <div id="camera-empty">
              <span class="camera-placeholder-icon" aria-hidden="true">&#9673;</span>
              <span>Camera preview</span>
            </div>
          </div>
          <div class="camera-actions">
            <button id="camera-toggle" class="secondary-button full-width" type="button">Enable camera</button>

            <label class="debug-toggle"><input id="debug-toggle" type="checkbox" /> Debug mode</label>
            <fieldset id="tracking-calibration" class="tracking-calibration" hidden>
              <legend>Pointer calibration</legend>
              <label><span>Horizontal sensitivity <output id="horizontal-sensitivity-value"></output></span><input id="horizontal-sensitivity" type="range" min="0.5" max="3" step="0.05" /></label>
              <label><span>Vertical sensitivity <output id="vertical-sensitivity-value"></output></span><input id="vertical-sensitivity" type="range" min="0.5" max="3" step="0.05" /></label>
              <label><span>Horizontal offset <output id="horizontal-offset-value"></output></span><input id="horizontal-offset" type="range" min="-0.5" max="0.5" step="0.01" /></label>
              <label><span>Vertical offset <output id="vertical-offset-value"></output></span><input id="vertical-offset" type="range" min="-0.5" max="0.5" step="0.01" /></label>
              <button id="reset-tracking-calibration" class="secondary-button full-width" type="button">Reset calibration</button>
            </fieldset>
          </div>
          <pre id="gesture-debug" class="gesture-debug-readout" hidden></pre>
        </section>

        <div class="privacy-note">
          <span aria-hidden="true">&#10022;</span>
          <p>Documents and camera data stay local to this browser.</p>
        </div>
      </aside>
    </div>
  </main>
`;

const documentManager = new PdfDocumentManager();
const fileInput = document.querySelector<HTMLInputElement>('#pdf-input');
const importButton = document.querySelector<HTMLButtonElement>('#import-pdf');
const closeButton = document.querySelector<HTMLButtonElement>('#close-pdf');
const documentState = document.querySelector<HTMLDivElement>('#document-state');
const documentTitle = document.querySelector<HTMLHeadingElement>('#document-title');
const documentDescription = document.querySelector<HTMLParagraphElement>('#document-description');
const documentMessage = document.querySelector<HTMLParagraphElement>('#document-message');
const pageCount = document.querySelector<HTMLSpanElement>('#page-count');
const pageInput = document.querySelector<HTMLInputElement>('#page-input');
const pageTotal = document.querySelector<HTMLSpanElement>('#page-total');
const previousButton = document.querySelector<HTMLButtonElement>('#previous-pages');
const nextButton = document.querySelector<HTMLButtonElement>('#next-pages');
const zoomOutButton = document.querySelector<HTMLButtonElement>('#zoom-out');
const zoomInButton = document.querySelector<HTMLButtonElement>('#zoom-in');
const resetViewButton = document.querySelector<HTMLButtonElement>('#reset-view');
const zoomReadout = document.querySelector<HTMLSpanElement>('#zoom-level');
const moveButtons = {
  left: document.querySelector<HTMLButtonElement>('#move-left'),
  up: document.querySelector<HTMLButtonElement>('#move-up'),
  down: document.querySelector<HTMLButtonElement>('#move-down'),
  right: document.querySelector<HTMLButtonElement>('#move-right'),
};
const searchForm = document.querySelector<HTMLFormElement>('#search-form');
const searchInput = document.querySelector<HTMLInputElement>('#search-input');
const searchButton = document.querySelector<HTMLButtonElement>('#search-button');
const searchMessage = document.querySelector<HTMLParagraphElement>('#search-message');
const searchResults = document.querySelector<HTMLOListElement>('#search-results');
const cameraVideo = document.querySelector<HTMLVideoElement>('#camera-video');
const cameraEmpty = document.querySelector<HTMLDivElement>('#camera-empty');
const cameraToggle = document.querySelector<HTMLButtonElement>('#camera-toggle');
const cameraStatus = document.querySelector<HTMLSpanElement>('.camera-status');
const handDebugOverlay = document.querySelector<HTMLCanvasElement>('#hand-debug-overlay');
const debugToggle = document.querySelector<HTMLInputElement>('#debug-toggle');
const trackingCalibration = document.querySelector<HTMLFieldSetElement>('#tracking-calibration');
const resetTrackingCalibration = document.querySelector<HTMLButtonElement>('#reset-tracking-calibration');
const gestureDebug = document.querySelector<HTMLPreElement>('#gesture-debug');
const book = document.querySelector<HTMLDivElement>('#book');
const bookShell = document.querySelector<HTMLDivElement>('.book-shell');
const trackingOverlay = document.querySelector<SVGSVGElement>('#tracking-overlay');
const trackingPinchLine = document.querySelector<SVGLineElement>('#tracking-pinch-line');
const trackingThumb = document.querySelector<SVGCircleElement>('#tracking-thumb');
const trackingIndex = document.querySelector<SVGCircleElement>('#tracking-index');
const emptyState = document.querySelector<HTMLDivElement>('#book-empty-state');
const pageElements = Array.from(document.querySelectorAll<HTMLElement>('.page'));
const pageCanvases = [
  document.querySelector<HTMLCanvasElement>('#page-canvas-one'),
  document.querySelector<HTMLCanvasElement>('#page-canvas-two'),
];

type TrackingCalibration = {
  horizontalSensitivity: number;
  verticalSensitivity: number;
  horizontalOffset: number;
  verticalOffset: number;
};

// const DEFAULT_TRACKING_CALIBRATION: TrackingCalibration = {
//   horizontalSensitivity: 2.25,
//   verticalSensitivity: 1.3,
//   horizontalOffset: 0,
//   verticalOffset: -0.45,
// };

const DEFAULT_TRACKING_CALIBRATION: TrackingCalibration = {
  horizontalSensitivity: 2.15,
  verticalSensitivity: 1.2,
  horizontalOffset: -0.2,
  verticalOffset: -0.45,
};




const TRACKING_CALIBRATION_KEY = 'hands-free-cookbook.pointer-calibration';
/** Visual-only smoothing: higher values follow faster, lower values reduce jitter more. */
const TRACKING_SMOOTHING = 0.4;
let trackingCalibrationValues = loadTrackingCalibration();

const trackingCalibrationInputs = {
  horizontalSensitivity: document.querySelector<HTMLInputElement>('#horizontal-sensitivity'),
  verticalSensitivity: document.querySelector<HTMLInputElement>('#vertical-sensitivity'),
  horizontalOffset: document.querySelector<HTMLInputElement>('#horizontal-offset'),
  verticalOffset: document.querySelector<HTMLInputElement>('#vertical-offset'),
};
const trackingCalibrationOutputs = {
  horizontalSensitivity: document.querySelector<HTMLOutputElement>('#horizontal-sensitivity-value'),
  verticalSensitivity: document.querySelector<HTMLOutputElement>('#vertical-sensitivity-value'),
  horizontalOffset: document.querySelector<HTMLOutputElement>('#horizontal-offset-value'),
  verticalOffset: document.querySelector<HTMLOutputElement>('#vertical-offset-value'),
};

/** How far one click on a movement button moves the zoomed document, in pixels. */
const MANUAL_MOVE_PIXELS = 180;

/** The reader state. It only changes through `dispatch`, or when a document is opened or closed. */
let reader: ReaderState = NO_DOCUMENT;
let renderVersion = 0;
let renderLoop: Promise<void> | null = null;
let renderWanted = false;
let readerChangeGeneration = 0;
/** The text search of the open document. It is replaced with the document. */
let documentSearch: DocumentSearch | null = null;
let searchVersion = 0;
let cameraStream: MediaStream | null = null;
let handLandmarker: HandLandmarker | null = null;
let handDetectionFrame: number | null = null;
let handDetectionSession = 0;
// Temporary experiment: keep the visual pointer, but disable pointing-finger document movement.
const POINTING_GESTURE_ENABLED = false;
/** Gestures send their actions through the same `dispatch` as the manual controls. */
const gestureControl = new GestureControl(
  () => reader,
  (action) => {
    if (!POINTING_GESTURE_ENABLED && action.type === 'move') return;
    dispatch(action, 'gesture');
  },
);
let lastGestureAction: RecognisedAction | null = null;

function getPageFitSpace(): { width: number; height: number } {
  if (!bookShell) return { width: 100, height: 100 };

  return {
    width: Math.max(bookShell.clientWidth / 2, 100),
    height: Math.max(bookShell.clientHeight, 100),
  };
}

function setDocumentState(message: string, isOpen: boolean): void {
  if (documentState) {
    // The message can be a file name: it is inserted as text, never as HTML.
    const dot = document.createElement('span');
    dot.className = 'state-dot';
    documentState.replaceChildren(dot, message);
  }
  if (closeButton) closeButton.hidden = !isOpen;
  updateNavigationState();
}

function updateNavigationState(): void {
  const { totalPages, currentPage, zoom } = reader;
  const documentOpen = hasDocument(reader);

  if (previousButton) previousButton.disabled = !documentOpen || currentPage <= 1;
  if (nextButton) nextButton.disabled = !documentOpen || currentPage >= getLastPairStart(totalPages);
  if (pageInput) {
    pageInput.disabled = !documentOpen;
    pageInput.value = String(currentPage);
    if (documentOpen) pageInput.max = String(totalPages);
    else pageInput.removeAttribute('max');
  }

  if (pageTotal) pageTotal.textContent = documentOpen ? `of ${totalPages}` : 'of —';
  if (pageCount) pageCount.textContent = documentOpen ? describeDisplayedPages(reader) : 'Pages — / —';

  if (zoomReadout) zoomReadout.textContent = `${Math.round(zoom * 100)}%`;
  if (zoomOutButton) zoomOutButton.disabled = !documentOpen || zoom <= MIN_ZOOM;
  if (zoomInButton) zoomInButton.disabled = !documentOpen || zoom >= MAX_ZOOM;
  if (resetViewButton) resetViewButton.disabled = !documentOpen || !isZoomedIn(reader);
  for (const button of Object.values(moveButtons)) {
    if (button) button.disabled = !documentOpen || !isZoomedIn(reader);
  }
}

function showEmptyState(message: string): void {
  if (book) book.hidden = true;
  if (emptyState) {
    emptyState.innerHTML = `<span class="placeholder-icon">&#8761;</span><p>${message}</p>`;
    emptyState.hidden = false;
  }
  for (const canvas of pageCanvases) {
    if (!canvas) continue;
    canvas.style.visibility = 'hidden';
    canvas.width = 0;
    canvas.height = 0;
  }
}

function loadTrackingCalibration(): TrackingCalibration {
  try {
    const saved = JSON.parse(localStorage.getItem(TRACKING_CALIBRATION_KEY) ?? 'null') as Partial<TrackingCalibration> | null;
    return {
      horizontalSensitivity: boundedOrDefault(saved?.horizontalSensitivity, 0.5, 3, DEFAULT_TRACKING_CALIBRATION.horizontalSensitivity),
      verticalSensitivity: boundedOrDefault(saved?.verticalSensitivity, 0.5, 3, DEFAULT_TRACKING_CALIBRATION.verticalSensitivity),
      horizontalOffset: boundedOrDefault(saved?.horizontalOffset, -0.5, 0.5, DEFAULT_TRACKING_CALIBRATION.horizontalOffset),
      verticalOffset: boundedOrDefault(saved?.verticalOffset, -0.5, 0.5, DEFAULT_TRACKING_CALIBRATION.verticalOffset),
    };
  } catch {
    return { ...DEFAULT_TRACKING_CALIBRATION };
  }
}

function finiteOrDefault(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function boundedOrDefault(value: number | undefined, minimum: number, maximum: number, fallback: number): number {
  return Math.min(Math.max(finiteOrDefault(value, fallback), minimum), maximum);
}

function saveTrackingCalibration(): void {
  try {
    localStorage.setItem(TRACKING_CALIBRATION_KEY, JSON.stringify(trackingCalibrationValues));
  } catch {
    // Calibration still works for this session if storage is unavailable.
  }
}

function updateTrackingCalibrationControls(): void {
  for (const key of Object.keys(trackingCalibrationInputs) as (keyof TrackingCalibration)[]) {
    const input = trackingCalibrationInputs[key];
    const output = trackingCalibrationOutputs[key];
    if (input) input.value = String(trackingCalibrationValues[key]);
    if (output) output.textContent = key.endsWith('Sensitivity')
      ? `${trackingCalibrationValues[key].toFixed(2)}×`
      : trackingCalibrationValues[key].toFixed(2);
  }
}

function updateTrackingCalibrationValue(key: keyof TrackingCalibration): void {
  const input = trackingCalibrationInputs[key];
  if (!input) return;
  trackingCalibrationValues[key] = Number(input.value);
  saveTrackingCalibration();
  updateTrackingCalibrationControls();
}

function clampUnit(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

type TrackingPoint = { x: number; y: number };
let smoothedTrackingPoints: { thumb: TrackingPoint; index: TrackingPoint } | null = null;
type ZoomAnchor = TrackingPoint & {
  contentX: number;
  contentY: number;
  bookWidth: number;
  bookHeight: number;
  zoom: number;
};
type ZoomPreview = { anchor: ZoomAnchor; baseZoom: number; baselineDistance: number; zoom: number };
type ZoomRenderSnapshot = {
  anchor: ZoomAnchor;
  zoom: number;
  baseZoom: number;
};
let zoomAnchor: ZoomAnchor | null = null;
let zoomPreview: ZoomPreview | null = null;
let lastGesturePosture = 'no-hand';
let zoomGestureGeneration = 0;

function smoothTrackingPoint(previous: TrackingPoint, target: TrackingPoint): TrackingPoint {
  return {
    x: previous.x + (target.x - previous.x) * TRACKING_SMOOTHING,
    y: previous.y + (target.y - previous.y) * TRACKING_SMOOTHING,
  };
}

function clearTrackingOverlay(): void {
  trackingOverlay?.setAttribute('hidden', '');
  smoothedTrackingPoints = null;
}

/** Shows raw fingertip landmarks without depending on gesture recognition. */
function updateTrackingOverlay(landmarks: readonly { x: number; y: number }[] | null): void {
  if (
    !trackingOverlay ||
    !trackingPinchLine ||
    !trackingThumb ||
    !trackingIndex ||
    !hasDocument(reader) ||
    !landmarks ||
    landmarks.length < 21
  ) {
    clearTrackingOverlay();
    return;
  }

  const index = landmarks[8];
  const thumb = landmarks[4];
  if (![index.x, index.y, thumb.x, thumb.y].every(Number.isFinite)) {
    clearTrackingOverlay();
    return;
  }

  // The camera preview is mirrored, so both fingertips use the same left/right orientation.
  const point = (landmark: { x: number; y: number }) => ({
    x: clampUnit(0.5 + ((1 - landmark.x) - 0.5) * trackingCalibrationValues.horizontalSensitivity + trackingCalibrationValues.horizontalOffset),
    y: clampUnit(0.5 + (landmark.y - 0.5) * trackingCalibrationValues.verticalSensitivity + trackingCalibrationValues.verticalOffset),
  });
  const indexPoint = point(index);
  const thumbPoint = point(thumb);
  smoothedTrackingPoints = smoothedTrackingPoints
    ? {
        index: smoothTrackingPoint(smoothedTrackingPoints.index, indexPoint),
        thumb: smoothTrackingPoint(smoothedTrackingPoints.thumb, thumbPoint),
      }
    : { index: indexPoint, thumb: thumbPoint };
  const smoothedIndexPoint = smoothedTrackingPoints.index;
  const smoothedThumbPoint = smoothedTrackingPoints.thumb;
  trackingIndex.setAttribute('cx', String(smoothedIndexPoint.x));
  trackingIndex.setAttribute('cy', String(smoothedIndexPoint.y));
  trackingThumb.setAttribute('cx', String(smoothedThumbPoint.x));
  trackingThumb.setAttribute('cy', String(smoothedThumbPoint.y));
  trackingPinchLine.setAttribute('x1', String(smoothedThumbPoint.x));
  trackingPinchLine.setAttribute('y1', String(smoothedThumbPoint.y));
  trackingPinchLine.setAttribute('x2', String(smoothedIndexPoint.x));
  trackingPinchLine.setAttribute('y2', String(smoothedIndexPoint.y));

  trackingOverlay.removeAttribute('hidden');
}

/** Captures the current calibrated fingertip position in the scrollable document. */
function captureZoomAnchor(): void {
  if (!bookShell || !smoothedTrackingPoints || bookShell.clientWidth <= 0 || bookShell.clientHeight <= 0) return;

  const { index } = smoothedTrackingPoints;
  zoomAnchor = {
    x: index.x,
    y: index.y,
    contentX: bookShell.scrollLeft + index.x * bookShell.clientWidth,
    contentY: bookShell.scrollTop + index.y * bookShell.clientHeight,
    bookWidth: book?.scrollWidth ?? bookShell.scrollWidth,
    bookHeight: book?.scrollHeight ?? bookShell.scrollHeight,
    zoom: reader.zoom,
  };
}

/** Restores the exact CSS-preview anchor after the final pages have been committed. */
function restoreZoomAnchor(snapshot: ZoomRenderSnapshot): void {
  if (!bookShell) return;
  const { anchor } = snapshot;
  const scaleX = anchor.bookWidth > 0 ? (book?.scrollWidth ?? bookShell.scrollWidth) / anchor.bookWidth : snapshot.zoom / snapshot.baseZoom;
  const scaleY = anchor.bookHeight > 0 ? (book?.scrollHeight ?? bookShell.scrollHeight) / anchor.bookHeight : snapshot.zoom / snapshot.baseZoom;
  bookShell.scrollTo({
    left: clampScroll(
      anchor.contentX * scaleX - anchor.x * bookShell.clientWidth,
      bookShell.scrollWidth,
      bookShell.clientWidth,
    ),
    top: clampScroll(
      anchor.contentY * scaleY - anchor.y * bookShell.clientHeight,
      bookShell.scrollHeight,
      bookShell.clientHeight,
    ),
    behavior: 'auto',
  });
}

function clearZoomPreviewVisual(): void {
  if (book) {
    book.style.transform = '';
    book.style.transformOrigin = '';
  }
  updateNavigationState();
}

function cancelZoomPreview(): void {
  zoomPreview = null;
  clearZoomPreviewVisual();
}

function updateZoomPreview(zoomPhase: string | undefined, pinchDistance: number | null): void {
  if (zoomPhase === 'releasing') return;
  if (zoomPhase !== 'tracking' || pinchDistance === null || !book) {
    if (zoomPreview) finishZoomPreview();
    return;
  }

  if (!zoomPreview) {
    if (!zoomAnchor) captureZoomAnchor();
    if (!zoomAnchor) return;
    zoomPreview = {
      anchor: { ...zoomAnchor },
      baseZoom: reader.zoom,
      baselineDistance: pinchDistance,
      zoom: reader.zoom,
    };
  }

  const config = GESTURE_CONFIG.zoom;
  const change = pinchDistance - zoomPreview.baselineDistance;
  const effectiveChange = Math.abs(change) <= config.previewDeadband
    ? 0
    : change - Math.sign(change) * config.previewDeadband;
  const targetZoom = Math.min(
    Math.max(zoomPreview.baseZoom + effectiveChange * config.previewSensitivity, MIN_ZOOM),
    MAX_ZOOM,
  );
  zoomPreview.zoom += (targetZoom - zoomPreview.zoom) * config.previewSmoothing;

  const scale = zoomPreview.zoom / zoomPreview.baseZoom;
  book.style.transformOrigin = `${zoomPreview.anchor.contentX}px ${zoomPreview.anchor.contentY}px`;
  book.style.transform = `scale(${scale})`;
  if (zoomReadout) zoomReadout.textContent = `${Math.round(zoomPreview.zoom * 100)}%`;
}

function finishZoomPreview(): void {
  const preview = zoomPreview;
  if (!preview) return;
  zoomPreview = null;

  if (Math.abs(preview.zoom - reader.zoom) < 0.001) {
    clearZoomPreviewVisual();
    return;
  }
  dispatch(
    { type: 'set-zoom', zoom: preview.zoom },
    'gesture',
    {
      anchor: { ...preview.anchor },
      zoom: preview.zoom,
      baseZoom: preview.baseZoom,
    },
  );
}

async function renderCurrentPair(): Promise<void> {
  const document = documentManager.document;
  if (!document || !hasDocument(reader)) return;

  const version = ++renderVersion;
  const zoomLevel = reader.zoom;
  const [firstPage, secondPage] = getPagePair(reader.currentPage, document.pdf.numPages);
  const pages = [firstPage, secondPage];

  if (book) book.hidden = false;
  if (emptyState) emptyState.hidden = true;
  const pageFitSpace = getPageFitSpace();

  try {
    const validPageNumbers = pages.filter((pageNumber): pageNumber is number => pageNumber !== null);
    const renderedPages = await renderPagesToBuffers(
      document.pdf,
      validPageNumbers,
      pageCanvases[0]?.ownerDocument ?? window.document,
      pageFitSpace.width,
      pageFitSpace.height,
      zoomLevel,
    );
    if (version !== renderVersion) return;

    let renderedIndex = 0;
    for (let index = 0; index < pageCanvases.length; index += 1) {
      const canvas = pageCanvases[index];
      const pageNumber = pages[index];
      if (!canvas) continue;
      if (pageNumber === null) {
        canvas.style.visibility = 'hidden';
        canvas.width = 0;
        canvas.height = 0;
        if (pageElements[index]) pageElements[index].style.width = zoomLevel > INITIAL_ZOOM ? '0px' : '';
        continue;
      }

      const renderedPage = renderedPages[renderedIndex++];
      commitRenderedPage(canvas, renderedPage);
      canvas.style.visibility = 'visible';
      if (pageElements[index]) {
        pageElements[index].style.width = zoomLevel > INITIAL_ZOOM ? `${renderedPage.width}px` : '';
      }
    }
    if (book) book.classList.toggle('zoomed', zoomLevel > INITIAL_ZOOM);
  } catch (error) {
    if (version === renderVersion) showEmptyState('This page could not be rendered');
    throw error;
  }

  if (version === renderVersion) updateNavigationState();
}

/**
 * Renders the current pages.
 *
 * PDF.js cannot draw twice on the same canvas at the same time, and gestures
 * can change the page or the zoom several times in a second. Requests made
 * while a render is running are merged into one more render, which uses the
 * latest reader state.
 */
function requestRender(): Promise<void> {
  renderWanted = true;
  renderLoop ??= (async () => {
    try {
      while (renderWanted) {
        renderWanted = false;
        try {
          await renderCurrentPair();
        } catch {
          // The reading area already shows that the page could not be rendered.
        }
      }
    } finally {
      renderLoop = null;
    }
  })();
  return renderLoop;
}

/** Moves the visible area inside the zoomed document, without ever leaving it. */
function moveVisibleArea(movement: ReaderMovement, smooth: boolean): void {
  if (!bookShell) return;

  bookShell.scrollTo({
    left: clampScroll(
      bookShell.scrollLeft + movement.dx * bookShell.clientWidth,
      bookShell.scrollWidth,
      bookShell.clientWidth,
    ),
    top: clampScroll(
      bookShell.scrollTop + movement.dy * bookShell.clientHeight,
      bookShell.scrollHeight,
      bookShell.clientHeight,
    ),
    behavior: smooth ? 'smooth' : 'auto',
  });
}

/**
 * The single entry point for reader actions. The buttons, the page number
 * field and the hand gestures all call it.
 */
function dispatch(
  action: ReaderAction,
  source: 'manual' | 'gesture' = 'manual',
  zoomSnapshot: ZoomRenderSnapshot | null = null,
): void {
  const before = reader;
  const result = applyReaderAction(reader, action);
  reader = result.state;

  if (reader !== before) {
    const zoomChanged = reader.zoom !== before.zoom;
    const snapshotForRender = source === 'gesture' && zoomChanged
      ? zoomSnapshot ?? (zoomAnchor ? { anchor: { ...zoomAnchor }, zoom: reader.zoom, baseZoom: before.zoom } : null)
      : null;
    const zoomGestureAtRender = zoomGestureGeneration;
    updateNavigationState();
    const renderAtGeneration = ++readerChangeGeneration;
    void requestRender().then(() => {
      if (renderAtGeneration !== readerChangeGeneration) return;
      if (zoomChanged) {
        if (snapshotForRender) {
          if (zoomGestureAtRender === zoomGestureGeneration) restoreZoomAnchor(snapshotForRender);
        } else {
          bookShell?.scrollTo({ left: 0, top: 0 });
        }
        if (snapshotForRender && zoomGestureAtRender === zoomGestureGeneration && !zoomPreview) {
          clearZoomPreviewVisual();
        }
      }
    });
  }

  if (result.movement) {
    // Buttons move in one smooth step. A gesture sends many small movements and must follow the hand directly.
    moveVisibleArea(result.movement, source === 'manual');
  }
}

/** One click on a movement button. */
function moveManually(horizontal: -1 | 0 | 1, vertical: -1 | 0 | 1): void {
  if (!bookShell) return;

  dispatch({
    type: 'move',
    dx: (horizontal * MANUAL_MOVE_PIXELS) / Math.max(bookShell.clientWidth, 1),
    dy: (vertical * MANUAL_MOVE_PIXELS) / Math.max(bookShell.clientHeight, 1),
  });
}

function showSearchResults(results: SearchResult[], message: string): void {
  if (searchMessage) searchMessage.textContent = message;
  if (!searchResults) return;

  searchResults.replaceChildren(
    ...results.map((result) => {
      const page = document.createElement('span');
      page.className = 'search-result-page';
      page.textContent = `Page ${result.page}`;

      const count = document.createElement('span');
      count.className = 'search-result-count';
      count.textContent = `${result.count} match${result.count === 1 ? '' : 'es'}`;

      const match = document.createElement('mark');
      match.textContent = result.snippet.match;
      const text = document.createElement('span');
      text.className = 'search-result-text';
      text.append(result.snippet.before, match, result.snippet.after);

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      button.append(page, count, text);
      // A search result uses the same action as the page number field.
      button.addEventListener('click', () => dispatch({ type: 'go-to-page', page: result.page }));

      const item = document.createElement('li');
      item.append(button);
      return item;
    }),
  );
  searchResults.hidden = results.length === 0;
}

/** Empties the search. Called whenever a document is opened or closed, so results never outlive their document. */
function resetSearch(): void {
  searchVersion += 1;
  const current = documentManager.document;
  documentSearch = current ? new DocumentSearch(current.pdf) : null;

  if (searchInput) {
    searchInput.value = '';
    searchInput.disabled = !documentSearch;
  }
  if (searchButton) searchButton.disabled = !documentSearch;
  showSearchResults([], documentSearch ? 'Search the text of this document.' : 'Open a PDF to search its text.');
}

async function runSearch(): Promise<void> {
  const search = documentSearch;
  if (!search) return;

  const version = ++searchVersion;
  const query = searchInput?.value.trim() ?? '';
  if (!query) {
    showSearchResults([], 'Enter a word or a phrase to search for.');
    return;
  }

  showSearchResults([], 'Searching…');
  try {
    const results = await search.search(query);
    const documentHasText = results.length > 0 || (await search.hasText());
    // Ignore the answer if another search was started or the document changed meanwhile.
    if (version !== searchVersion) return;

    if (results.length > 0) {
      const pages = results.length === 1 ? '1 page contains' : `${results.length} pages contain`;
      showSearchResults(results, `${pages} “${query}”.`);
    } else if (documentHasText) {
      showSearchResults([], `No page contains “${query}”.`);
    } else {
      showSearchResults([], 'This document has no text to search. It may be a scan.');
    }
  } catch {
    if (version === searchVersion) showSearchResults([], 'The text of this document could not be read.');
  }
}

function setOpenDocumentInterface(fileName: string, totalPages: number): void {
  setDocumentState(fileName, true);
  if (documentTitle) documentTitle.textContent = fileName;
  if (documentDescription) documentDescription.textContent = `${totalPages} page${totalPages === 1 ? '' : 's'} ready to read.`;
  if (documentMessage) documentMessage.textContent = 'You can replace this document at any time.';
  updateNavigationState();
}

function setClosedDocumentInterface(): void {
  renderVersion += 1;
  setDocumentState('No document open', false);
  if (documentTitle) documentTitle.textContent = 'Open a cookbook';
  if (documentDescription) documentDescription.textContent = 'Choose a PDF stored on this computer. It will stay in the browser only.';
  if (documentMessage) documentMessage.textContent = 'PDF files are processed locally in this browser.';
  showEmptyState('Import a PDF to begin reading');
  zoomAnchor = null;
  cancelZoomPreview();
  updateNavigationState();
}

importButton?.addEventListener('click', () => fileInput?.click());

fileInput?.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;

  setDocumentState('Opening document…', false);
  if (documentMessage) documentMessage.textContent = 'Loading PDF…';
  try {
    const document = await documentManager.replace(file);
    reader = openDocument(document.pdf.numPages);
    // A gesture started on the previous document must not act on the new one.
    gestureControl.reset();
    zoomAnchor = null;
    cancelZoomPreview();
    lastGesturePosture = 'no-hand';
    resetSearch();
    setOpenDocumentInterface(file.name, document.pdf.numPages);
    await requestRender();
    bookShell?.scrollTo({ left: 0, top: 0 });
  } catch {
    setDocumentState(documentManager.document ? 'Document unchanged' : 'No document open', Boolean(documentManager.document));
    if (documentMessage) documentMessage.textContent = 'This file is not a readable PDF. Please choose another file.';
  } finally {
    fileInput.value = '';
  }
});

closeButton?.addEventListener('click', async () => {
  reader = NO_DOCUMENT;
  gestureControl.reset();
  zoomAnchor = null;
  cancelZoomPreview();
  lastGesturePosture = 'no-hand';
  await documentManager.close();
  resetSearch();
  setClosedDocumentInterface();
});

searchForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  void runSearch();
});

previousButton?.addEventListener('click', () => dispatch({ type: 'previous-pages' }));
nextButton?.addEventListener('click', () => dispatch({ type: 'next-pages' }));

pageInput?.addEventListener('change', () => {
  const requestedPage = Number(pageInput.value);
  if (!hasDocument(reader) || !isValidPageNumber(requestedPage, reader.totalPages)) {
    pageInput.value = String(reader.currentPage);
    if (documentMessage) documentMessage.textContent = `Enter a page number from 1 to ${reader.totalPages}.`;
    return;
  }

  if (documentMessage) documentMessage.textContent = 'You can replace this document at any time.';
  dispatch({ type: 'go-to-page', page: requestedPage });
});

function setCameraOff(): void {
  stopHandDetection();
  stopCameraStream(cameraStream);
  cameraStream = null;
  if (cameraVideo) {
    cameraVideo.pause();
    cameraVideo.srcObject = null;
    cameraVideo.hidden = true;
  }
  if (cameraEmpty) cameraEmpty.hidden = false;
  if (cameraStatus) cameraStatus.textContent = 'Off';
  if (cameraToggle) {
    cameraToggle.disabled = false;
    cameraToggle.textContent = 'Enable camera';
  }
}

function stopHandDetection(): void {
  handDetectionSession += 1;
  if (handDetectionFrame !== null) {
    cancelAnimationFrame(handDetectionFrame);
    handDetectionFrame = null;
  }
  handLandmarker?.close();
  handLandmarker = null;
  // Disabling the camera cancels any gesture in progress.
  gestureControl.reset();
  zoomAnchor = null;
  cancelZoomPreview();
  lastGesturePosture = 'no-hand';
  lastGestureAction = null;
  if (handDebugOverlay) clearHandDebug(handDebugOverlay);
  clearTrackingOverlay();
  if (gestureDebug) gestureDebug.textContent = '';
}

async function startHandDetection(): Promise<void> {
  if (!cameraVideo || !cameraStream) return;

  stopHandDetection();
  const session = handDetectionSession;

  try {
    const detector = await createHandLandmarker();
    if (session !== handDetectionSession || !cameraStream) {
      detector.close();
      return;
    }

    handLandmarker = detector;
    let lastVideoTime = -1;

    const detectFrame = (): void => {
      if (session !== handDetectionSession || !handLandmarker || !cameraVideo || !cameraStream) return;

      if (cameraVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && cameraVideo.currentTime !== lastVideoTime) {
        lastVideoTime = cameraVideo.currentTime;
        const now = performance.now();
        const result = handLandmarker.detectForVideo(cameraVideo, now);
        const aspectRatio = cameraVideo.videoHeight > 0 ? cameraVideo.videoWidth / cameraVideo.videoHeight : undefined;
        updateTrackingOverlay(result.landmarks[0] ?? null);
        const gestures = gestureControl.update(result.landmarks[0] ?? null, now, aspectRatio);
        if (gestures.debug.posture === 'pinch' && lastGesturePosture !== 'pinch') {
          zoomGestureGeneration += 1;
          captureZoomAnchor();
        }
        updateZoomPreview(gestures.debug.zoomPhase, gestures.debug.pinchDistance);
        lastGesturePosture = gestures.debug.posture;
        for (const outcome of gestures.outcomes) {
          lastGestureAction = { action: outcome.action, timeMs: now, ignoredBecause: outcome.ignoredBecause };
        }

        if (debugToggle?.checked && handDebugOverlay) {
          drawHandDebug(handDebugOverlay, result, cameraVideo.videoWidth, cameraVideo.videoHeight);
          if (gestureDebug) gestureDebug.textContent = formatGestureDebug(gestures.debug, lastGestureAction, now);
        } else if (handDebugOverlay) {
          clearHandDebug(handDebugOverlay);
        }
      }

      handDetectionFrame = requestAnimationFrame(detectFrame);
    };

    detectFrame();
  } catch {
    if (session === handDetectionSession) {
      // The preview keeps working, but gestures cannot be recognised without the model.
      if (cameraStatus) cameraStatus.textContent = 'Hand model failed';
      if (handDebugOverlay) clearHandDebug(handDebugOverlay);
    }
  }
}

async function enableCamera(): Promise<void> {
  if (cameraStream || !cameraVideo) return;

  if (!navigator.mediaDevices?.getUserMedia) {
    if (cameraStatus) cameraStatus.textContent = 'Unavailable';
    return;
  }

  if (cameraToggle) {
    cameraToggle.disabled = true;
    cameraToggle.textContent = 'Starting camera…';
  }
  if (cameraStatus) cameraStatus.textContent = 'Starting';

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    cameraStream = stream;
    cameraVideo.srcObject = stream;
    cameraVideo.hidden = false;
    if (cameraEmpty) cameraEmpty.hidden = true;
    await cameraVideo.play();
    if (cameraStatus) cameraStatus.textContent = 'On';
    if (cameraToggle) {
      cameraToggle.disabled = false;
      cameraToggle.textContent = 'Disable camera';
    }
    void startHandDetection();
  } catch {
    setCameraOff();
    if (cameraStatus) cameraStatus.textContent = 'Error';
  }
}

cameraToggle?.addEventListener('click', () => {
  if (cameraStream) setCameraOff();
  else void enableCamera();
});

debugToggle?.addEventListener('change', () => {
  if (handDebugOverlay) handDebugOverlay.hidden = !debugToggle.checked;
  if (trackingCalibration) trackingCalibration.hidden = !debugToggle.checked;
  if (gestureDebug) gestureDebug.hidden = !debugToggle.checked;
  if (!debugToggle.checked && handDebugOverlay) clearHandDebug(handDebugOverlay);
});

for (const key of Object.keys(trackingCalibrationInputs) as (keyof TrackingCalibration)[]) {
  trackingCalibrationInputs[key]?.addEventListener('input', () => updateTrackingCalibrationValue(key));
}
resetTrackingCalibration?.addEventListener('click', () => {
  trackingCalibrationValues = { ...DEFAULT_TRACKING_CALIBRATION };
  saveTrackingCalibration();
  updateTrackingCalibrationControls();
});
updateTrackingCalibrationControls();

window.addEventListener('beforeunload', () => {
  stopHandDetection();
  stopCameraStream(cameraStream);
});

zoomOutButton?.addEventListener('click', () => dispatch({ type: 'zoom-out' }));
zoomInButton?.addEventListener('click', () => dispatch({ type: 'zoom-in' }));
resetViewButton?.addEventListener('click', () => dispatch({ type: 'reset-zoom' }));
moveButtons.left?.addEventListener('click', () => moveManually(-1, 0));
moveButtons.right?.addEventListener('click', () => moveManually(1, 0));
moveButtons.up?.addEventListener('click', () => moveManually(0, -1));
moveButtons.down?.addEventListener('click', () => moveManually(0, 1));

window.addEventListener('resize', () => {
  if (documentManager.document) void requestRender();
});
