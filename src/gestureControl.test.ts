/**
 * Integration tests: simulated hand movements go through gesture recognition
 * and the gesture control, and change the reader state through the same
 * `applyReaderAction` as the manual controls.
 */
import { describe, expect, it } from 'vitest';
import { GESTURE_CONFIG } from './gestureConfig';
import { GestureControl, whyGestureIsIgnored } from './gestureControl';
import {
  INITIAL_ZOOM,
  MAX_ZOOM,
  NO_DOCUMENT,
  ZOOM_STEP,
  applyReaderAction,
  openDocument,
  type ReaderAction,
  type ReaderState,
} from './reader';
import { GestureSimulator } from './testing/gestureSimulator';
import {
  FIST,
  OPEN_PALM,
  PINCH_CLOSED,
  PINCH_OPEN,
  POINTING,
  V_SIGN,
  pinch,
  type HandPlacement,
} from './testing/syntheticHand';

const MIDDLE: HandPlacement = { x: 0.5, y: 0.7 };
const STUDENT_LEFT: HandPlacement = { x: 0.85, y: 0.7 };
const STUDENT_RIGHT: HandPlacement = { x: 0.15, y: 0.7 };

const ARM_MS = GESTURE_CONFIG.swipe.confirmationMs + 150;
const END_MS = GESTURE_CONFIG.general.gestureEndMs + 150;
const STEADY_MS = GESTURE_CONFIG.zoom.steadyMs + 150;
const POINT_MS = GESTURE_CONFIG.move.startMs + 150;
const RESET_MS = GESTURE_CONFIG.resetZoom.holdMs + 150;

/** A reader without an interface: the same state and actions as the application. */
class TestReader {
  state: ReaderState;
  /** Total movement applied to the visible area, in fractions of the reading area. */
  moved = { dx: 0, dy: 0 };
  /** Every action that reached the reader. */
  received: ReaderAction[] = [];
  /** Stands for the camera being enabled. When false, no frame is processed. */
  cameraEnabled = true;

  readonly control = new GestureControl(
    () => this.state,
    (action) => this.dispatch(action),
  );
  /** Feeds video frames to the gesture control, as the camera loop does while the camera is enabled. */
  readonly hand = new GestureSimulator({
    update: (landmarks, timestampMs, aspectRatio) => {
      if (this.cameraEnabled) return this.control.update(landmarks, timestampMs, aspectRatio);
      return {
        actions: [],
        debug: { posture: 'no-hand', fingers: null, thumb: null, pinchDistance: null, status: 'camera off' },
      };
    },
    reset: () => this.control.reset(),
  });

  constructor(totalPages: number | null) {
    this.state = totalPages === null ? NO_DOCUMENT : openDocument(totalPages);
  }

  /** What a button or the page field does, and what the gesture control does too. */
  dispatch(action: ReaderAction): void {
    this.received.push(action);
    const result = applyReaderAction(this.state, action);
    this.state = result.state;
    if (result.movement) {
      this.moved.dx += result.movement.dx;
      this.moved.dy += result.movement.dy;
    }
  }

  disableCamera(): void {
    this.cameraEnabled = false;
    this.control.reset();
  }

  enableCamera(): void {
    this.cameraEnabled = true;
  }

  openDocument(totalPages: number): void {
    this.state = openDocument(totalPages);
    this.control.reset();
  }

  closeDocument(): void {
    this.state = NO_DOCUMENT;
    this.control.reset();
  }

  swipe(from: HandPlacement, to: HandPlacement): void {
    this.hand.hold(OPEN_PALM, from, ARM_MS);
    this.hand.move(OPEN_PALM, from, to, 250);
    this.hand.hold(FIST, to, END_MS);
    this.hand.noHand(GESTURE_CONFIG.swipe.cooldownMs);
  }

  zoomIn(toOpening: number): void {
    this.hand.hold(PINCH_CLOSED, MIDDLE, STEADY_MS);
    this.hand.change(PINCH_CLOSED, pinch(toOpening), MIDDLE, MIDDLE, 300);
    this.hand.hold(pinch(toOpening), MIDDLE, 600);
    this.hand.hold(FIST, MIDDLE, END_MS);
  }

  zoomOut(toOpening: number): void {
    this.hand.hold(PINCH_OPEN, MIDDLE, STEADY_MS);
    this.hand.change(PINCH_OPEN, pinch(toOpening), MIDDLE, MIDDLE, 300);
    this.hand.hold(pinch(toOpening), MIDDLE, 600);
    this.hand.hold(FIST, MIDDLE, END_MS);
  }

  pointAndMove(to: HandPlacement): void {
    this.hand.hold(POINTING, MIDDLE, POINT_MS);
    this.hand.move(POINTING, MIDDLE, to, 500);
    this.hand.hold(POINTING, to, 300);
    this.hand.hold(FIST, to, END_MS);
  }

  holdVSign(): void {
    this.hand.hold(V_SIGN, MIDDLE, RESET_MS);
    this.hand.hold(FIST, MIDDLE, END_MS);
  }
}

describe('gestures control the reader', () => {
  it('turns the pages with swipes', () => {
    const reader = new TestReader(8);

    reader.swipe(MIDDLE, STUDENT_LEFT);
    expect(reader.state.currentPage).toBe(3);

    reader.swipe(MIDDLE, STUDENT_LEFT);
    expect(reader.state.currentPage).toBe(5);

    reader.swipe(MIDDLE, STUDENT_RIGHT);
    expect(reader.state.currentPage).toBe(3);
  });

  it('stops at the beginning and at the end of the document', () => {
    const reader = new TestReader(3);

    reader.swipe(MIDDLE, STUDENT_RIGHT);
    expect(reader.state.currentPage).toBe(1);

    reader.swipe(MIDDLE, STUDENT_LEFT);
    reader.swipe(MIDDLE, STUDENT_LEFT);
    reader.swipe(MIDDLE, STUDENT_LEFT);
    expect(reader.state.currentPage).toBe(3);
  });

  it('turns one pair of pages for one swipe', () => {
    const reader = new TestReader(20);

    reader.hand.hold(OPEN_PALM, STUDENT_RIGHT, ARM_MS);
    reader.hand.move(OPEN_PALM, STUDENT_RIGHT, STUDENT_LEFT, 400);
    reader.hand.hold(OPEN_PALM, STUDENT_LEFT, 2000);
    reader.hand.move(OPEN_PALM, STUDENT_LEFT, STUDENT_RIGHT, 400);

    expect(reader.state.currentPage).toBe(3);
  });

  it('zooms in and out with thumb and index finger', () => {
    const reader = new TestReader(4);

    reader.zoomIn(0.5);
    expect(reader.state.zoom).toBe(INITIAL_ZOOM);

    reader.zoomOut(0.7);
    expect(reader.state.zoom).toBe(INITIAL_ZOOM);
  });

  it('keeps the zoom within its limits however often the gesture is repeated', () => {
    const reader = new TestReader(4);

    for (let repeat = 0; repeat < 4; repeat += 1) reader.zoomIn(1);
    expect(reader.state.zoom).toBe(INITIAL_ZOOM);

    for (let repeat = 0; repeat < 4; repeat += 1) reader.zoomOut(0);
    expect(reader.state.zoom).toBe(INITIAL_ZOOM);
  });

  it('moves the zoomed document with the raised index finger', () => {
    const reader = new TestReader(4);
    reader.dispatch({ type: 'set-zoom', zoom: 1.5 });

    reader.pointAndMove({ x: MIDDLE.x - 0.15, y: MIDDLE.y + 0.2 });

    expect(reader.moved.dx).toBeCloseTo(GESTURE_CONFIG.move.visibleAreasPerHandSize, 1);
    expect(reader.moved.dy).toBeCloseTo(GESTURE_CONFIG.move.visibleAreasPerHandSize, 1);
  });

  it('restores the initial view with a held V sign', () => {
    const reader = new TestReader(4);
    reader.dispatch({ type: 'set-zoom', zoom: 1.5 });
    expect(reader.state.zoom).toBeGreaterThan(INITIAL_ZOOM);

    reader.holdVSign();

    expect(reader.state.zoom).toBe(INITIAL_ZOOM);
  });

  it('keeps the page when the zoom changes and the zoom when the page changes', () => {
    const reader = new TestReader(8);

    reader.swipe(MIDDLE, STUDENT_LEFT);
    reader.dispatch({ type: 'set-zoom', zoom: 1.5 });
    reader.swipe(MIDDLE, STUDENT_LEFT);

    expect(reader.state).toEqual({ totalPages: 8, currentPage: 5, zoom: 1.5 });
  });
});

describe('gestures that are not allowed to act', () => {
  it('does nothing when no PDF is open', () => {
    const reader = new TestReader(null);

    reader.swipe(MIDDLE, STUDENT_LEFT);
    reader.zoomIn(1);
    reader.pointAndMove(STUDENT_RIGHT);
    reader.holdVSign();

    expect(reader.received).toEqual([]);
    expect(reader.state).toBe(NO_DOCUMENT);
  });

  it('still recognises the gesture without a PDF, so debug mode can show it', () => {
    const reader = new TestReader(null);

    reader.swipe(MIDDLE, STUDENT_LEFT);

    expect(reader.hand.actionTypes).toEqual(['next-pages']);
    expect(reader.received).toEqual([]);
  });

  it('does not move the document or reset the zoom when it is not zoomed in', () => {
    const reader = new TestReader(4);

    reader.pointAndMove(STUDENT_RIGHT);
    reader.holdVSign();

    expect(reader.received).toEqual([]);
    expect(reader.moved).toEqual({ dx: 0, dy: 0 });
  });

  it('explains why a gesture is ignored', () => {
    const fitted = openDocument(4);
    const zoomed = applyReaderAction(fitted, { type: 'zoom-in' }).state;

    expect(whyGestureIsIgnored({ type: 'next-pages' }, NO_DOCUMENT)).toBe('no document open');
    expect(whyGestureIsIgnored({ type: 'reset-zoom' }, fitted)).toBe('document not zoomed in');
    expect(whyGestureIsIgnored({ type: 'move', dx: 0.1, dy: 0 }, fitted)).toBe('document not zoomed in');
    expect(whyGestureIsIgnored({ type: 'move', dx: 0.1, dy: 0 }, zoomed)).toBeNull();
    expect(whyGestureIsIgnored({ type: 'next-pages' }, fitted)).toBeNull();
    expect(whyGestureIsIgnored({ type: 'zoom-in' }, fitted)).toBeNull();
  });

  it('does nothing while the camera is disabled', () => {
    const reader = new TestReader(8);
    reader.disableCamera();

    reader.swipe(MIDDLE, STUDENT_LEFT);
    reader.zoomIn(1);

    expect(reader.received).toEqual([]);
    expect(reader.state).toEqual(openDocument(8));
  });

  it('works again when the camera is enabled again', () => {
    const reader = new TestReader(8);
    reader.disableCamera();
    reader.swipe(MIDDLE, STUDENT_LEFT);
    reader.enableCamera();

    reader.swipe(MIDDLE, STUDENT_LEFT);

    expect(reader.state.currentPage).toBe(3);
  });
});

describe('unfinished gestures', () => {
  it('cancels a swipe when the camera is disabled in the middle of it', () => {
    const reader = new TestReader(8);

    reader.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    reader.disableCamera();
    reader.enableCamera();
    reader.hand.move(OPEN_PALM, MIDDLE, { x: 0.55, y: 0.7 }, 80);

    expect(reader.received).toEqual([]);
  });

  it('cancels a swipe when the hand is lost in the middle of it', () => {
    const reader = new TestReader(8);

    reader.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    reader.hand.move(OPEN_PALM, MIDDLE, { x: 0.6, y: 0.7 }, 80);
    reader.hand.noHand(100);
    reader.hand.move(OPEN_PALM, { x: 0.75, y: 0.7 }, STUDENT_LEFT, 80);

    expect(reader.received).toEqual([]);
    expect(reader.state.currentPage).toBe(1);
  });

  it('cancels a zoom reset when the hand is lost before the end of the hold', () => {
    const reader = new TestReader(4);
    reader.zoomIn(0.5);
    const zoomBefore = reader.state.zoom;

    reader.hand.hold(V_SIGN, MIDDLE, GESTURE_CONFIG.resetZoom.holdMs - 150);
    reader.hand.noHand(500);

    expect(reader.state.zoom).toBe(zoomBefore);
  });

  it('cancels a gesture in progress when the document is replaced', () => {
    const reader = new TestReader(8);
    reader.zoomIn(0.5);

    reader.hand.hold(V_SIGN, MIDDLE, GESTURE_CONFIG.resetZoom.holdMs - 150);
    reader.openDocument(6);
    reader.dispatch({ type: 'zoom-in' });
    reader.hand.hold(V_SIGN, MIDDLE, 300);

    // The hold started on the previous document does not count for the new one.
    expect(reader.state).toEqual({ totalPages: 6, currentPage: 1, zoom: INITIAL_ZOOM + ZOOM_STEP });
  });

  it('cancels a gesture in progress when the document is closed', () => {
    const reader = new TestReader(8);

    reader.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    reader.closeDocument();
    reader.openDocument(8);
    reader.hand.move(OPEN_PALM, MIDDLE, { x: 0.55, y: 0.7 }, 80);

    expect(reader.state.currentPage).toBe(1);
  });
});

describe('manual controls and gestures together', () => {
  it('share the same reader state', () => {
    const reader = new TestReader(10);

    reader.dispatch({ type: 'go-to-page', page: 5 });
    reader.swipe(MIDDLE, STUDENT_LEFT);
    expect(reader.state.currentPage).toBe(7);

    reader.dispatch({ type: 'previous-pages' });
    expect(reader.state.currentPage).toBe(5);

    reader.dispatch({ type: 'set-zoom', zoom: 1.5 });
    reader.dispatch({ type: 'zoom-in' });
    expect(reader.state.zoom).toBe(1.75);

    reader.holdVSign();
    expect(reader.state.zoom).toBe(INITIAL_ZOOM);
  });

  it('keep the manual controls working while a gesture is in progress', () => {
    const reader = new TestReader(10);

    reader.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    reader.dispatch({ type: 'go-to-page', page: 9 });
    reader.dispatch({ type: 'zoom-in' });
    reader.hand.move(OPEN_PALM, MIDDLE, STUDENT_RIGHT, 250);

    expect(reader.state).toEqual({ totalPages: 10, currentPage: 7, zoom: INITIAL_ZOOM + ZOOM_STEP });
  });

  it('send exactly the same actions', () => {
    const byGesture = new TestReader(10);
    byGesture.swipe(MIDDLE, STUDENT_LEFT);

    const byHand = new TestReader(10);
    byHand.dispatch({ type: 'next-pages' });

    expect(byGesture.received).toEqual(byHand.received);
    expect(byGesture.state).toEqual(byHand.state);
  });
});
