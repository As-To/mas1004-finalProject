import './style.css';
import {
  PdfDocumentManager,
  INITIAL_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  ZOOM_STEP,
  clampZoom,
  getNextPairStart,
  getPagePair,
  getPairStartForPage,
  getPreviousPairStart,
  renderPageToCanvas,
} from './pdfReader';
import { getCameraErrorMessage, stopCameraStream } from './camera';
import {
  clearHandDebug,
  createHandLandmarker,
  drawHandDebug,
} from './handDetection';
import { GestureRecognizer } from './gestureRecognizer';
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
        </div>

        <nav class="reader-controls" aria-label="Manual reading controls">
          <button id="previous-pages" class="icon-button" type="button" disabled aria-label="Previous pages">&larr;</button>
          <label class="page-jump">
            <span>Page</span>
            <input id="page-input" type="number" value="1" min="1" disabled aria-label="Current page" />
            <span>of &mdash;</span>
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
const cameraVideo = document.querySelector<HTMLVideoElement>('#camera-video');
const cameraEmpty = document.querySelector<HTMLDivElement>('#camera-empty');
const cameraToggle = document.querySelector<HTMLButtonElement>('#camera-toggle');
const cameraStatus = document.querySelector<HTMLSpanElement>('.camera-status');
const cameraMessage = document.querySelector<HTMLParagraphElement>('#camera-message');
const handDebugOverlay = document.querySelector<HTMLCanvasElement>('#hand-debug-overlay');
const debugToggle = document.querySelector<HTMLInputElement>('#debug-toggle');
const gestureDebug = document.querySelector<HTMLPreElement>('#gesture-debug');
const book = document.querySelector<HTMLDivElement>('#book');
const bookShell = document.querySelector<HTMLDivElement>('.book-shell');
const emptyState = document.querySelector<HTMLDivElement>('#book-empty-state');
const pageElements = Array.from(document.querySelectorAll<HTMLElement>('.page'));
const pageCanvases = [
  document.querySelector<HTMLCanvasElement>('#page-canvas-one'),
  document.querySelector<HTMLCanvasElement>('#page-canvas-two'),
];

let currentPage = 1;
let renderVersion = 0;
let zoomLevel = INITIAL_ZOOM;
let cameraStream: MediaStream | null = null;
let handLandmarker: HandLandmarker | null = null;
let handDetectionFrame: number | null = null;
let handDetectionSession = 0;
const gestureRecognizer = new GestureRecognizer();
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
    documentState.innerHTML = `<span class="state-dot"></span>${message}`;
  }
  if (closeButton) closeButton.hidden = !isOpen;
  updateNavigationState();
}

function updateNavigationState(): void {
  const totalPages = documentManager.document?.pdf.numPages ?? 0;
  const hasDocument = totalPages > 0;
  const lastPairStart = hasDocument ? (totalPages % 2 === 0 ? totalPages - 1 : totalPages) : 1;

  if (previousButton) previousButton.disabled = !hasDocument || currentPage <= 1;
  if (nextButton) nextButton.disabled = !hasDocument || currentPage >= lastPairStart;
  if (pageInput) {
    pageInput.disabled = !hasDocument;
    pageInput.value = String(currentPage);
    if (hasDocument) pageInput.max = String(totalPages);
    else pageInput.removeAttribute('max');
  }

  if (pageCount) {
    if (!hasDocument) {
      pageCount.textContent = 'Pages — / —';
    } else {
      const secondPage = Math.min(currentPage + 1, totalPages);
      pageCount.textContent = `Pages ${currentPage}-${secondPage} of ${totalPages}`;
    }
  }

  if (zoomReadout) zoomReadout.textContent = `${Math.round(zoomLevel * 100)}%`;
  if (zoomOutButton) zoomOutButton.disabled = !hasDocument || zoomLevel <= MIN_ZOOM;
  if (zoomInButton) zoomInButton.disabled = !hasDocument || zoomLevel >= MAX_ZOOM;
  if (resetViewButton) resetViewButton.disabled = !hasDocument || zoomLevel === INITIAL_ZOOM;
  for (const button of Object.values(moveButtons)) {
    if (button) button.disabled = !hasDocument || zoomLevel === INITIAL_ZOOM;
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

async function renderCurrentPair(): Promise<void> {
  const document = documentManager.document;
  if (!document) return;

  const version = ++renderVersion;
  const [firstPage, secondPage] = getPagePair(currentPage, document.pdf.numPages);
  const pages = [firstPage, secondPage];

  if (book) book.hidden = false;
  if (emptyState) emptyState.hidden = true;
  const pageFitSpace = getPageFitSpace();
  if (book) book.classList.toggle('zoomed', zoomLevel > INITIAL_ZOOM);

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

    canvas.style.visibility = 'visible';
    try {
      const renderedSize = await renderPageToCanvas(
        document.pdf,
        pageNumber,
        canvas,
        pageFitSpace.width,
        pageFitSpace.height,
        zoomLevel,
      );
      if (pageElements[index]) {
        pageElements[index].style.width = zoomLevel > INITIAL_ZOOM ? `${renderedSize.width}px` : '';
      }
    } catch (error) {
      if (version === renderVersion) {
        showEmptyState('This page could not be rendered');
      }
      throw error;
    }
  }

  if (version === renderVersion) updateNavigationState();
}

function setOpenDocumentInterface(fileName: string, totalPages: number): void {
  setDocumentState(fileName, true);
  if (documentTitle) documentTitle.textContent = fileName;
  if (documentDescription) documentDescription.textContent = `${totalPages} page${totalPages === 1 ? '' : 's'} ready to read.`;
  if (documentMessage) documentMessage.textContent = 'You can replace this document at any time.';
  updateNavigationState();
}

function setClosedDocumentInterface(): void {
  currentPage = 1;
  zoomLevel = INITIAL_ZOOM;
  renderVersion += 1;
  setDocumentState('No document open', false);
  if (documentTitle) documentTitle.textContent = 'Open a cookbook';
  if (documentDescription) documentDescription.textContent = 'Choose a PDF stored on this computer. It will stay in the browser only.';
  if (documentMessage) documentMessage.textContent = 'PDF files are processed locally in this browser.';
  showEmptyState('Import a PDF to begin reading');
  updateNavigationState();
}

async function navigateToPair(pairStart: number): Promise<void> {
  const totalPages = documentManager.document?.pdf.numPages ?? 0;
  if (!totalPages) return;

  currentPage = getPairStartForPage(pairStart, totalPages);
  await renderCurrentPair();
}

async function setZoom(nextZoom: number): Promise<void> {
  if (!documentManager.document) return;
  zoomLevel = clampZoom(nextZoom);
  await renderCurrentPair();
  bookShell?.scrollTo({ left: 0, top: 0 });
}

function moveDocument(horizontal: number, vertical: number): void {
  if (!documentManager.document || zoomLevel === INITIAL_ZOOM) return;
  bookShell?.scrollBy({ left: horizontal, top: vertical, behavior: 'smooth' });
}

importButton?.addEventListener('click', () => fileInput?.click());

fileInput?.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;

  setDocumentState('Opening document…', false);
  if (documentMessage) documentMessage.textContent = 'Loading PDF…';
  try {
    const document = await documentManager.replace(file);
    currentPage = 1;
    zoomLevel = INITIAL_ZOOM;
    setOpenDocumentInterface(file.name, document.pdf.numPages);
    await renderCurrentPair();
  } catch {
    setDocumentState(documentManager.document ? 'Document unchanged' : 'No document open', Boolean(documentManager.document));
    if (documentMessage) documentMessage.textContent = 'This file is not a readable PDF. Please choose another file.';
  } finally {
    fileInput.value = '';
  }
});

closeButton?.addEventListener('click', async () => {
  await documentManager.close();
  setClosedDocumentInterface();
});

previousButton?.addEventListener('click', () => {
  const totalPages = documentManager.document?.pdf.numPages ?? 0;
  void navigateToPair(getPreviousPairStart(currentPage, totalPages));
});

nextButton?.addEventListener('click', () => {
  const totalPages = documentManager.document?.pdf.numPages ?? 0;
  void navigateToPair(getNextPairStart(currentPage, totalPages));
});

pageInput?.addEventListener('change', () => {
  const totalPages = documentManager.document?.pdf.numPages ?? 0;
  const requestedPage = Number(pageInput.value);
  if (!totalPages || !Number.isInteger(requestedPage) || requestedPage < 1 || requestedPage > totalPages) {
    pageInput.value = String(currentPage);
    if (documentMessage) documentMessage.textContent = `Enter a page number from 1 to ${totalPages}.`;
    return;
  }

  if (documentMessage) documentMessage.textContent = 'You can replace this document at any time.';
  void navigateToPair(getPairStartForPage(requestedPage, totalPages));
});

function setCameraOff(message = 'Camera access starts only when enabled.'): void {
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
  if (cameraMessage) cameraMessage.textContent = message;
}

function stopHandDetection(): void {
  handDetectionSession += 1;
  if (handDetectionFrame !== null) {
    cancelAnimationFrame(handDetectionFrame);
    handDetectionFrame = null;
  }
  handLandmarker?.close();
  handLandmarker = null;
  gestureRecognizer.reset();
  lastGestureAction = null;
  if (handDebugOverlay) clearHandDebug(handDebugOverlay);
  if (gestureDebug) gestureDebug.textContent = '';
}

async function startHandDetection(): Promise<void> {
  if (!cameraVideo || !cameraStream) return;

  stopHandDetection();
  const session = handDetectionSession;
  if (cameraMessage) cameraMessage.textContent = 'Loading hand model…';

  try {
    const detector = await createHandLandmarker();
    if (session !== handDetectionSession || !cameraStream) {
      detector.close();
      return;
    }

    handLandmarker = detector;
    // if (cameraMessage) cameraMessage.textContent = 'Hand detection is active. Debug landmarks are optional.';
    let lastVideoTime = -1;

    const detectFrame = (): void => {
      if (session !== handDetectionSession || !handLandmarker || !cameraVideo || !cameraStream) return;

      if (cameraVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && cameraVideo.currentTime !== lastVideoTime) {
        lastVideoTime = cameraVideo.currentTime;
        const now = performance.now();
        const result = handLandmarker.detectForVideo(cameraVideo, now);
        const aspectRatio = cameraVideo.videoHeight > 0 ? cameraVideo.videoWidth / cameraVideo.videoHeight : undefined;
        const gestures = gestureRecognizer.update(result.landmarks[0] ?? null, now, aspectRatio);
        for (const action of gestures.actions) {
          lastGestureAction = { action, timeMs: now };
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
      if (cameraMessage) cameraMessage.textContent = 'Camera is active, but the hand model could not be loaded.';
      if (handDebugOverlay) clearHandDebug(handDebugOverlay);
    }
  }
}

async function enableCamera(): Promise<void> {
  if (cameraStream || !cameraVideo) return;

  if (!navigator.mediaDevices?.getUserMedia) {
    if (cameraStatus) cameraStatus.textContent = 'Unavailable';
    if (cameraMessage) cameraMessage.textContent = getCameraErrorMessage(new DOMException('', 'NotSupportedError'));
    return;
  }

  if (cameraToggle) {
    cameraToggle.disabled = true;
    cameraToggle.textContent = 'Starting camera…';
  }
  if (cameraStatus) cameraStatus.textContent = 'Starting';
  if (cameraMessage) cameraMessage.textContent = 'Waiting for camera permission…';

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
    if (cameraMessage) cameraMessage.textContent = 'Camera preview is active. Hand detection comes later.';
    void startHandDetection();
  } catch (error) {
    setCameraOff(getCameraErrorMessage(error));
    if (cameraStatus) cameraStatus.textContent = 'Error';
  }
}

cameraToggle?.addEventListener('click', () => {
  if (cameraStream) setCameraOff();
  else void enableCamera();
});

debugToggle?.addEventListener('change', () => {
  if (handDebugOverlay) handDebugOverlay.hidden = !debugToggle.checked;
  if (gestureDebug) gestureDebug.hidden = !debugToggle.checked;
  if (!debugToggle.checked && handDebugOverlay) clearHandDebug(handDebugOverlay);
});

window.addEventListener('beforeunload', () => {
  stopHandDetection();
  stopCameraStream(cameraStream);
});

zoomOutButton?.addEventListener('click', () => void setZoom(zoomLevel - ZOOM_STEP));
zoomInButton?.addEventListener('click', () => void setZoom(zoomLevel + ZOOM_STEP));
resetViewButton?.addEventListener('click', () => void setZoom(INITIAL_ZOOM));
moveButtons.left?.addEventListener('click', () => moveDocument(-180, 0));
moveButtons.right?.addEventListener('click', () => moveDocument(180, 0));
moveButtons.up?.addEventListener('click', () => moveDocument(0, -180));
moveButtons.down?.addEventListener('click', () => moveDocument(0, 180));

window.addEventListener('resize', () => {
  if (documentManager.document) void renderCurrentPair();
});
