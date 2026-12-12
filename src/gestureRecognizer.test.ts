import { describe, expect, it } from 'vitest';
import { GESTURE_CONFIG } from './gestureConfig';
import { GestureRecognizer, type GestureAction } from './gestureRecognizer';
import { GestureSimulator } from './testing/gestureSimulator';
import {
  FIST,
  LOOSE_GRIP,
  OPEN_PALM,
  PINCH_CLOSED,
  PINCH_OPEN,
  POINTING,
  V_SIGN,
  makeHand,
  pinch,
  type HandPlacement,
} from './testing/syntheticHand';

/*
 * The camera image is not mirrored: a larger x is further to the student's left.
 * With the default hand size of 0.2 and a 4:3 image, moving x by 0.15 is one hand size.
 */
const MIDDLE: HandPlacement = { x: 0.5, y: 0.7 };
const STUDENT_LEFT: HandPlacement = { x: 0.85, y: 0.7 };
const STUDENT_RIGHT: HandPlacement = { x: 0.15, y: 0.7 };

const LONG_ENOUGH_TO_ARM = GESTURE_CONFIG.swipe.confirmationMs + 150;
const LONG_ENOUGH_TO_END = GESTURE_CONFIG.general.gestureEndMs + 150;
const SWIPE_MS = 250;

/** Raises an open palm, holds it still, then swipes. */
function swipe(simulator: GestureSimulator, from: HandPlacement, to: HandPlacement, durationMs = SWIPE_MS): void {
  simulator.hold(OPEN_PALM, from, LONG_ENOUGH_TO_ARM);
  simulator.move(OPEN_PALM, from, to, durationMs);
}

describe('page-turning swipes', () => {
  it('turns to the next pages on a swipe to the student\'s left', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, MIDDLE, STUDENT_LEFT);

    expect(simulator.actions).toEqual([{ type: 'next-pages' }]);
  });

  it('turns to the previous pages on a swipe to the student\'s right', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, MIDDLE, STUDENT_RIGHT);

    expect(simulator.actions).toEqual([{ type: 'previous-pages' }]);
  });

  it('works with the left hand and with the right hand', () => {
    for (const leftHand of [false, true]) {
      const next = new GestureSimulator();
      swipe(next, { ...MIDDLE, leftHand }, { ...STUDENT_LEFT, leftHand });
      expect(next.actionTypes).toEqual(['next-pages']);

      const previous = new GestureSimulator();
      swipe(previous, { ...MIDDLE, leftHand }, { ...STUDENT_RIGHT, leftHand });
      expect(previous.actionTypes).toEqual(['previous-pages']);
    }
  });

  it('works when the hand is near the camera or far from it', () => {
    const near = new GestureSimulator();
    swipe(near, { x: 0.2, y: 0.8, size: 0.35 }, { x: 0.8, y: 0.8, size: 0.35 });
    expect(near.actionTypes).toEqual(['next-pages']);

    const far = new GestureSimulator();
    swipe(far, { x: 0.45, y: 0.6, size: 0.08 }, { x: 0.6, y: 0.6, size: 0.08 });
    expect(far.actionTypes).toEqual(['next-pages']);
  });

  it('measures the swipe against the size of the hand, not the size of the image', () => {
    // The same movement on screen is a clear swipe for a small, distant hand
    // and only a small movement for a large hand close to the camera.
    const smallHand = new GestureSimulator();
    swipe(smallHand, { x: 0.4, y: 0.6, size: 0.1 }, { x: 0.55, y: 0.6, size: 0.1 });
    expect(smallHand.actionTypes).toEqual(['next-pages']);

    const largeHand = new GestureSimulator();
    swipe(largeHand, { x: 0.4, y: 0.8, size: 0.35 }, { x: 0.55, y: 0.8, size: 0.35 });
    expect(largeHand.actionTypes).toEqual([]);
  });

  it('works at a low camera frame rate', () => {
    const simulator = new GestureSimulator(new GestureRecognizer(), 1000 / 12);

    swipe(simulator, MIDDLE, STUDENT_LEFT);

    expect(simulator.actionTypes).toEqual(['next-pages']);
  });
});

describe('one swipe, one page turn', () => {
  it('produces a single action while the hand keeps moving', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, { x: 0.2, y: 0.7 }, { x: 0.9, y: 0.7 }, 400);
    simulator.hold(OPEN_PALM, { x: 0.9, y: 0.7 }, 1000);

    expect(simulator.actionTypes).toEqual(['next-pages']);
  });

  it('ignores the hand coming back while the palm stays open', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, MIDDLE, STUDENT_LEFT);
    simulator.hold(OPEN_PALM, STUDENT_LEFT, 1000);
    simulator.move(OPEN_PALM, STUDENT_LEFT, MIDDLE, SWIPE_MS);
    simulator.hold(OPEN_PALM, MIDDLE, 1000);
    simulator.move(OPEN_PALM, MIDDLE, STUDENT_LEFT, SWIPE_MS);

    expect(simulator.actionTypes).toEqual(['next-pages']);
  });

  it('accepts a new swipe once the hand has been closed and opened again', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, MIDDLE, STUDENT_LEFT);
    simulator.hold(FIST, STUDENT_LEFT, LONG_ENOUGH_TO_END);
    simulator.move(FIST, STUDENT_LEFT, MIDDLE, 400);
    swipe(simulator, MIDDLE, STUDENT_LEFT);

    expect(simulator.actionTypes).toEqual(['next-pages', 'next-pages']);
  });

  it('accepts a new swipe once the hand has left the camera view and come back', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, MIDDLE, STUDENT_LEFT);
    simulator.noHand(800);
    swipe(simulator, MIDDLE, STUDENT_RIGHT);

    expect(simulator.actionTypes).toEqual(['next-pages', 'previous-pages']);
  });

  it('does not treat a brief flicker of the posture as the end of the gesture', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, MIDDLE, STUDENT_LEFT);
    simulator.hold(OPEN_PALM, STUDENT_LEFT, 800);
    simulator.hold(LOOSE_GRIP, STUDENT_LEFT, 100);
    swipe(simulator, STUDENT_LEFT, MIDDLE);

    expect(simulator.actionTypes).toEqual(['next-pages']);
  });

  it('waits for the cooldown even when the gesture has ended', () => {
    const config = {
      ...GESTURE_CONFIG,
      swipe: { ...GESTURE_CONFIG.swipe, cooldownMs: 5000 },
    };
    const simulator = new GestureSimulator(new GestureRecognizer(config));

    swipe(simulator, MIDDLE, STUDENT_LEFT);
    simulator.noHand(1000);
    swipe(simulator, MIDDLE, STUDENT_LEFT);
    expect(simulator.actionTypes).toEqual(['next-pages']);

    simulator.noHand(5000);
    swipe(simulator, MIDDLE, STUDENT_LEFT);
    expect(simulator.actionTypes).toEqual(['next-pages', 'next-pages']);
  });
});

describe('movements that are not swipes', () => {
  it('ignores a movement that is too short', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, MIDDLE, { x: 0.62, y: 0.7 });
    simulator.hold(OPEN_PALM, { x: 0.62, y: 0.7 }, 500);

    expect(simulator.actions).toEqual([]);
  });

  it('accepts slow horizontal displacement without a movement deadline', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, STUDENT_RIGHT, STUDENT_LEFT, 4000);

    expect(simulator.actions).toEqual([{ type: 'next-pages' }]);
  });

  it('tracks horizontal movement immediately after open-palm detection', () => {
    const simulator = new GestureSimulator();

    simulator.move(OPEN_PALM, { x: 0.05, y: 0.7 }, { x: 0.95, y: 0.7 }, 500);
    simulator.noHand(500);
    simulator.move(OPEN_PALM, { x: 0.95, y: 0.6 }, { x: 0.05, y: 0.6 }, 300);

    expect(simulator.actions).toEqual([{ type: 'next-pages' }, { type: 'previous-pages' }]);
  });

  it('ignores vertical and diagonal movements', () => {
    const up = new GestureSimulator();
    swipe(up, { x: 0.5, y: 0.9 }, { x: 0.5, y: 0.4 });
    expect(up.actions).toEqual([]);

    const diagonal = new GestureSimulator();
    swipe(diagonal, { x: 0.3, y: 0.9 }, { x: 0.6, y: 0.5 });
    expect(diagonal.actions).toEqual([]);
  });

  it('ignores a closed or half-closed hand moving sideways', () => {
    for (const pose of [FIST, LOOSE_GRIP]) {
      const simulator = new GestureSimulator();

      simulator.hold(pose, MIDDLE, LONG_ENOUGH_TO_ARM);
      simulator.move(pose, MIDDLE, STUDENT_LEFT, SWIPE_MS);

      expect(simulator.actions).toEqual([]);
    }
  });

  it('ignores a hand that opens only once it is already moving', () => {
    const simulator = new GestureSimulator();

    simulator.hold(FIST, STUDENT_RIGHT, LONG_ENOUGH_TO_ARM);
    simulator.change(FIST, OPEN_PALM, STUDENT_RIGHT, STUDENT_LEFT, 400);

    expect(simulator.actions).toEqual([]);
  });

  it('ignores a one-frame jump of the detected hand', () => {
    const simulator = new GestureSimulator();

    simulator.hold(OPEN_PALM, MIDDLE, LONG_ENOUGH_TO_ARM);
    simulator.frame(makeHand(OPEN_PALM, STUDENT_LEFT));
    simulator.hold(OPEN_PALM, MIDDLE, 500);

    expect(simulator.actions).toEqual([]);
  });
});

describe('unfinished swipes', () => {
  it('cancels the swipe when the hand is lost, without producing an action', () => {
    const simulator = new GestureSimulator();
    const halfway: HandPlacement = { x: 0.6, y: 0.7 };

    simulator.hold(OPEN_PALM, MIDDLE, LONG_ENOUGH_TO_ARM);
    simulator.move(OPEN_PALM, MIDDLE, halfway, 80);
    simulator.noHand(100);
    simulator.move(OPEN_PALM, { x: 0.75, y: 0.7 }, STUDENT_LEFT, 80);
    simulator.noHand(500);

    expect(simulator.actions).toEqual([]);
  });

  it('keeps following a swipe through a very short loss of the posture', () => {
    const simulator = new GestureSimulator();
    const blurred = makeHand(LOOSE_GRIP, { x: 0.6, y: 0.7 });

    simulator.hold(OPEN_PALM, MIDDLE, LONG_ENOUGH_TO_ARM);
    simulator.move(OPEN_PALM, MIDDLE, { x: 0.57, y: 0.7 }, 60);
    simulator.frame(blurred);
    simulator.move(OPEN_PALM, { x: 0.65, y: 0.7 }, STUDENT_LEFT, 150);

    expect(simulator.actionTypes).toEqual(['next-pages']);
  });

  it('cancels the swipe when the open palm is lost for longer', () => {
    const simulator = new GestureSimulator();

    simulator.hold(OPEN_PALM, MIDDLE, LONG_ENOUGH_TO_ARM);
    simulator.move(OPEN_PALM, MIDDLE, { x: 0.57, y: 0.7 }, 60);
    simulator.move(LOOSE_GRIP, { x: 0.57, y: 0.7 }, { x: 0.7, y: 0.7 }, GESTURE_CONFIG.general.postureGraceMs + 100);
    simulator.move(OPEN_PALM, { x: 0.7, y: 0.7 }, STUDENT_LEFT, 100);

    expect(simulator.actions).toEqual([]);
  });

  it('forgets a swipe in progress when the recogniser is reset', () => {
    const simulator = new GestureSimulator();

    simulator.hold(OPEN_PALM, MIDDLE, LONG_ENOUGH_TO_ARM);
    simulator.recognizer.reset();
    simulator.move(OPEN_PALM, MIDDLE, { x: 0.55, y: 0.7 }, 80);

    expect(simulator.actions).toEqual([]);
  });
});

const LONG_ENOUGH_TO_STEADY = GESTURE_CONFIG.zoom.steadyMs + 150;

describe('zoom gestures', () => {
  /*
   * In the simulated hand, the distance between the fingertips goes from
   * about 0.06 hand sizes (pinch(0)) to about 1.1 hand sizes (pinch(1)).
   */
  it('zooms in when thumb and index finger move apart', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.5), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.5), MIDDLE, 300);

    expect(simulator.actions).toEqual([]);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');
  });

  it('zooms out when thumb and index finger move together', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_OPEN, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_OPEN, pinch(0.5), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.5), MIDDLE, 300);

    expect(simulator.actions).toEqual([]);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');
  });

  it('zooms further the further the fingers move', () => {
    const small = new GestureSimulator();
    small.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    small.change(PINCH_CLOSED, pinch(0.3), MIDDLE, MIDDLE, 300);
    small.hold(pinch(0.3), MIDDLE, 500);

    const large = new GestureSimulator();
    large.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    large.change(PINCH_CLOSED, PINCH_OPEN, MIDDLE, MIDDLE, 300);
    large.hold(PINCH_OPEN, MIDDLE, 500);

    expect(small.lastUpdate?.debug.zoomPhase).toBe('tracking');
    expect(large.lastUpdate?.debug.zoomPhase).toBe('tracking');
  });

  it('works with either hand, at different sizes and angles', () => {
    const placements: HandPlacement[] = [
      { ...MIDDLE, leftHand: true },
      { x: 0.3, y: 0.6, size: 0.1 },
      { x: 0.6, y: 0.9, size: 0.35 },
      { ...MIDDLE, rollDegrees: 30 },
      // Turned so that the fingertips stay visible beside the palm. Turned the
      // other way, touching fingertips hide in front of the palm and look like a fist.
      { ...MIDDLE, yawDegrees: -25, leftHand: true },
    ];

    for (const placement of placements) {
      const simulator = new GestureSimulator();
      simulator.hold(PINCH_CLOSED, placement, LONG_ENOUGH_TO_STEADY);
      simulator.change(PINCH_CLOSED, pinch(0.5), placement, placement, 300);
      simulator.hold(pinch(0.5), placement, 300);

      expect(simulator.actions).toEqual([]);
      expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');
    }
  });

  it('ignores a small change in the distance between the fingers', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.15), MIDDLE, MIDDLE, 200);
    simulator.hold(pinch(0.15), MIDDLE, 500);
    simulator.change(pinch(0.15), PINCH_CLOSED, MIDDLE, MIDDLE, 200);

    expect(simulator.actions).toEqual([]);
  });

  it('does not zoom when the hand moves towards the camera or away from it', () => {
    const simulator = new GestureSimulator();
    const far: HandPlacement = { x: 0.5, y: 0.6, size: 0.1 };
    const near: HandPlacement = { x: 0.5, y: 0.8, size: 0.35 };

    simulator.hold(pinch(0.5), far, LONG_ENOUGH_TO_STEADY);
    simulator.move(pinch(0.5), far, near, 600);
    simulator.move(pinch(0.5), near, far, 600);

    expect(simulator.actions).toEqual([]);
  });

  it('does not zoom when the hand only moves sideways', () => {
    const simulator = new GestureSimulator();

    simulator.hold(pinch(0.5), MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.move(pinch(0.5), MIDDLE, STUDENT_LEFT, SWIPE_MS);

    expect(simulator.actions).toEqual([]);
  });

  it('ignores fingers that are already moving when the posture appears', () => {
    const simulator = new GestureSimulator();

    simulator.hold(FIST, MIDDLE, 300);
    simulator.change(PINCH_CLOSED, PINCH_OPEN, MIDDLE, MIDDLE, 400);
    simulator.hold(PINCH_OPEN, MIDDLE, 600);

    expect(simulator.actions).toEqual([]);
  });

  it('ignores a one-frame error in the finger positions', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.frame(makeHand(PINCH_OPEN, MIDDLE));
    simulator.hold(PINCH_CLOSED, MIDDLE, 500);

    expect(simulator.actions).toEqual([]);
  });

  it('switches direction when the fingers reverse after a zoom-in', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.8), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.8), MIDDLE, 800);
    const zoomIns = simulator.actions.length;
    simulator.change(pinch(0.8), pinch(0.1), MIDDLE, MIDDLE, 400);
    simulator.hold(pinch(0.1), MIDDLE, 800);

    expect(simulator.actions).toEqual([]);
    expect(zoomIns).toBe(0);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');
  });

  it('freezes the zoom state while a pinch is being released', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.6), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.6), MIDDLE, 300);

    simulator.frame(makeHand(FIST, MIDDLE));
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('releasing');

    simulator.hold(FIST, MIDDLE, 100);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('releasing');
  });

  it('zooms in further when the fingers open again in the same gesture', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.5), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.5), MIDDLE, 400);
    expect(simulator.actions).toEqual([]);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');

    simulator.change(pinch(0.5), PINCH_OPEN, MIDDLE, MIDDLE, 300);
    simulator.hold(PINCH_OPEN, MIDDLE, 400);
    expect(simulator.actions).toEqual([]);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');
  });

  it('accepts the other direction once the first gesture has ended', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.5), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.5), MIDDLE, 300);
    simulator.hold(FIST, MIDDLE, LONG_ENOUGH_TO_END);
    simulator.hold(PINCH_OPEN, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_OPEN, pinch(0.5), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.5), MIDDLE, 300);

    expect(simulator.actions).toEqual([]);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');
  });

  it('allows a direction switch after a short posture loss', () => {
    const simulator = new GestureSimulator();
    const shortLoss = GESTURE_CONFIG.general.postureGraceMs + 60;
    expect(shortLoss).toBeLessThan(GESTURE_CONFIG.general.gestureEndMs);

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.6), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.6), MIDDLE, 300);
    const zoomIns = simulator.actions.length;
    simulator.hold(LOOSE_GRIP, MIDDLE, shortLoss);
    simulator.hold(pinch(0.6), MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(pinch(0.6), PINCH_CLOSED, MIDDLE, MIDDLE, 300);
    simulator.hold(PINCH_CLOSED, MIDDLE, 300);

    expect(zoomIns).toBe(0);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');
  });

  it('re-arms while the hand remains visible after holding the release distance', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.5), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.5), MIDDLE, 300);
    const firstGestureActions = simulator.actions.length;

    simulator.hold(FIST, MIDDLE, GESTURE_CONFIG.zoom.releasePostureMs + 400);
    simulator.hold(PINCH_OPEN, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_OPEN, pinch(0.5), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.5), MIDDLE, 300);

    expect(firstGestureActions).toBe(0);
    expect(simulator.lastUpdate?.debug.zoomPhase).toBe('tracking');
  });

  it('cancels the zoom when the hand is lost, without producing an action', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.2), MIDDLE, MIDDLE, 100);
    simulator.noHand(100);
    simulator.hold(pinch(0.9), MIDDLE, 200);
    simulator.noHand(500);

    expect(simulator.actions).toEqual([]);
  });

  it('forgets a zoom in progress when the recogniser is reset', () => {
    const simulator = new GestureSimulator();

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.recognizer.reset();
    simulator.change(PINCH_CLOSED, PINCH_OPEN, MIDDLE, MIDDLE, 200);

    expect(simulator.actions).toEqual([]);
  });
});

const LONG_ENOUGH_TO_POINT = GESTURE_CONFIG.move.startMs + 150;

/** Adds up every movement action recognised so far. */
function totalMovement(simulator: GestureSimulator): { dx: number; dy: number } {
  return simulator.actions
    .filter((action): action is Extract<GestureAction, { type: 'move' }> => action.type === 'move')
    .reduce((total, action) => ({ dx: total.dx + action.dx, dy: total.dy + action.dy }), { dx: 0, dy: 0 });
}

describe('moving around the document', () => {
  /*
   * With the default hand size and a 4:3 image, moving x by 0.15 or y by 0.2
   * is one hand size. One hand size moves the document by
   * `visibleAreasPerHandSize` of the visible reading area.
   */
  const ONE_HAND_SIZE = GESTURE_CONFIG.move.visibleAreasPerHandSize;

  it('shows what is further right when the hand moves to the student\'s right', () => {
    const simulator = new GestureSimulator();
    const right: HandPlacement = { x: MIDDLE.x - 0.15, y: MIDDLE.y };

    simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
    simulator.move(POINTING, MIDDLE, right, 500);
    simulator.hold(POINTING, right, 400);

    const moved = totalMovement(simulator);
    expect(moved.dx).toBeCloseTo(ONE_HAND_SIZE, 1);
    expect(moved.dy).toBeCloseTo(0, 1);
    expect(simulator.actionTypes.every((type) => type === 'move')).toBe(true);
  });

  it('shows what is further left, up or down when the hand moves that way', () => {
    const directions: { to: HandPlacement; dx: number; dy: number }[] = [
      { to: { x: MIDDLE.x + 0.15, y: MIDDLE.y }, dx: -ONE_HAND_SIZE, dy: 0 },
      { to: { x: MIDDLE.x, y: MIDDLE.y - 0.2 }, dx: 0, dy: -ONE_HAND_SIZE },
      { to: { x: MIDDLE.x, y: MIDDLE.y + 0.2 }, dx: 0, dy: ONE_HAND_SIZE },
    ];

    for (const direction of directions) {
      const simulator = new GestureSimulator();
      simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
      simulator.move(POINTING, MIDDLE, direction.to, 500);
      simulator.hold(POINTING, direction.to, 400);

      const moved = totalMovement(simulator);
      expect(moved.dx).toBeCloseTo(direction.dx, 1);
      expect(moved.dy).toBeCloseTo(direction.dy, 1);
    }
  });

  it('follows the hand step by step, not in one jump at the end', () => {
    const simulator = new GestureSimulator();

    simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
    simulator.move(POINTING, MIDDLE, { x: MIDDLE.x - 0.15, y: MIDDLE.y }, 500);

    expect(simulator.actions.length).toBeGreaterThan(5);
  });

  it('works with either hand and measures the movement in hand sizes', () => {
    const start: HandPlacement = { x: 0.5, y: 0.6, size: 0.1, leftHand: true };
    const end: HandPlacement = { ...start, x: 0.5 - 0.075 };
    const simulator = new GestureSimulator();

    simulator.hold(POINTING, start, LONG_ENOUGH_TO_POINT);
    simulator.move(POINTING, start, end, 500);
    simulator.hold(POINTING, end, 400);

    // Half the movement on screen, with a hand half the size: still one hand size.
    expect(totalMovement(simulator).dx).toBeCloseTo(ONE_HAND_SIZE, 1);
  });

  it('does not move the document before the posture has been held', () => {
    const simulator = new GestureSimulator();

    simulator.move(POINTING, MIDDLE, { x: MIDDLE.x - 0.15, y: MIDDLE.y }, GESTURE_CONFIG.move.startMs - 50);

    expect(simulator.actions).toEqual([]);
  });

  it('ignores a trembling hand', () => {
    const simulator = new GestureSimulator();

    simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
    for (let frame = 0; frame < 60; frame += 1) {
      const tremble = frame % 2 === 0 ? 0.002 : -0.002;
      simulator.frame(makeHand(POINTING, { x: MIDDLE.x + tremble, y: MIDDLE.y - tremble }));
    }

    expect(simulator.actions).toEqual([]);
  });

  it('stops as soon as the pointing posture is lost', () => {
    const simulator = new GestureSimulator();
    const halfway: HandPlacement = { x: MIDDLE.x - 0.075, y: MIDDLE.y };
    const end: HandPlacement = { x: MIDDLE.x - 0.3, y: MIDDLE.y };

    simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
    simulator.move(POINTING, MIDDLE, halfway, 300);
    const movesWhilePointing = simulator.actions.length;
    simulator.move(FIST, halfway, end, 600);

    expect(movesWhilePointing).toBeGreaterThan(0);
    expect(simulator.actions.length).toBe(movesWhilePointing);
  });

  it('ignores a sudden jump of the detected hand', () => {
    const simulator = new GestureSimulator();
    const farAway: HandPlacement = { x: 0.1, y: 0.3 };

    simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
    simulator.hold(POINTING, farAway, 300);

    expect(simulator.actions).toEqual([]);
  });

  it('cancels the movement when the hand is lost', () => {
    const simulator = new GestureSimulator();

    simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
    simulator.noHand(100);
    simulator.move(POINTING, { x: 0.4, y: 0.7 }, { x: 0.38, y: 0.7 }, GESTURE_CONFIG.move.startMs - 50);

    expect(simulator.actions).toEqual([]);
  });
});

const LONG_ENOUGH_TO_RESET = GESTURE_CONFIG.resetZoom.holdMs + 150;

describe('zoom reset', () => {
  it('resets the zoom when the V sign is held', () => {
    const simulator = new GestureSimulator();

    simulator.hold(V_SIGN, MIDDLE, LONG_ENOUGH_TO_RESET);

    expect(simulator.actions).toEqual([{ type: 'reset-zoom' }]);
  });

  it('works with either hand', () => {
    const simulator = new GestureSimulator();

    simulator.hold(V_SIGN, { ...MIDDLE, leftHand: true, rollDegrees: -20 }, LONG_ENOUGH_TO_RESET);

    expect(simulator.actionTypes).toEqual(['reset-zoom']);
  });

  it('ignores a V sign shown too briefly', () => {
    const simulator = new GestureSimulator();

    simulator.hold(V_SIGN, MIDDLE, GESTURE_CONFIG.resetZoom.holdMs - 150);
    simulator.hold(FIST, MIDDLE, 500);

    expect(simulator.actions).toEqual([]);
  });

  it('does not reset again while the same V sign is held', () => {
    const simulator = new GestureSimulator();

    simulator.hold(V_SIGN, MIDDLE, 6000);

    expect(simulator.actionTypes).toEqual(['reset-zoom']);
  });

  it('does not reset again when the held posture flickers', () => {
    const simulator = new GestureSimulator();

    simulator.hold(V_SIGN, MIDDLE, LONG_ENOUGH_TO_RESET);
    simulator.hold(LOOSE_GRIP, MIDDLE, GESTURE_CONFIG.general.postureGraceMs + 60);
    simulator.hold(V_SIGN, MIDDLE, 3000);

    expect(simulator.actionTypes).toEqual(['reset-zoom']);
  });

  it('resets again once the V sign has been released and held again', () => {
    const simulator = new GestureSimulator();

    simulator.hold(V_SIGN, MIDDLE, LONG_ENOUGH_TO_RESET);
    simulator.hold(FIST, MIDDLE, LONG_ENOUGH_TO_END);
    simulator.hold(V_SIGN, MIDDLE, LONG_ENOUGH_TO_RESET);

    expect(simulator.actionTypes).toEqual(['reset-zoom', 'reset-zoom']);
  });

  it('starts the hold again when the hand is lost', () => {
    const simulator = new GestureSimulator();
    const partOfTheHold = GESTURE_CONFIG.resetZoom.holdMs - 200;

    simulator.hold(V_SIGN, MIDDLE, partOfTheHold);
    simulator.noHand(100);
    simulator.hold(V_SIGN, MIDDLE, partOfTheHold);
    expect(simulator.actions).toEqual([]);

    simulator.hold(V_SIGN, MIDDLE, 400);
    expect(simulator.actionTypes).toEqual(['reset-zoom']);
  });
});

describe('telling the gestures apart', () => {
  it('does not turn the page when another posture is swiped sideways', () => {
    for (const pose of [POINTING, V_SIGN, PINCH_OPEN, PINCH_CLOSED]) {
      const simulator = new GestureSimulator();

      simulator.hold(pose, MIDDLE, 250);
      simulator.move(pose, MIDDLE, STUDENT_LEFT, SWIPE_MS);

      expect(simulator.actionTypes).not.toContain('next-pages');
      expect(simulator.actionTypes).not.toContain('previous-pages');
    }
  });

  it('only moves the document with the pointing posture', () => {
    for (const pose of [OPEN_PALM, V_SIGN, PINCH_OPEN, PINCH_CLOSED, FIST]) {
      const simulator = new GestureSimulator();

      simulator.hold(pose, MIDDLE, 250);
      simulator.move(pose, MIDDLE, { x: 0.45, y: 0.65 }, 250);

      expect(simulator.actionTypes).not.toContain('move');
    }
  });

  it('only zooms with the zoom posture', () => {
    const pointing = new GestureSimulator();
    pointing.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_STEADY);
    pointing.move(POINTING, MIDDLE, STUDENT_LEFT, 400);
    expect(pointing.actionTypes.every((type) => type === 'move')).toBe(true);

    // Opening the whole hand also moves thumb and index apart.
    const opening = new GestureSimulator();
    opening.hold(FIST, MIDDLE, LONG_ENOUGH_TO_STEADY);
    opening.change(FIST, OPEN_PALM, MIDDLE, MIDDLE, 300);
    opening.hold(OPEN_PALM, MIDDLE, 500);
    opening.change(OPEN_PALM, FIST, MIDDLE, MIDDLE, 300);
    expect(opening.actions).toEqual([]);
  });

  it('does not reset the zoom with a pointing finger or an open palm held still', () => {
    for (const pose of [POINTING, OPEN_PALM, PINCH_OPEN]) {
      const simulator = new GestureSimulator();

      simulator.hold(pose, MIDDLE, 3000);

      expect(simulator.actions).toEqual([]);
    }
  });

  it('recognises different gestures one after the other', () => {
    const simulator = new GestureSimulator();
    const right: HandPlacement = { x: MIDDLE.x - 0.15, y: MIDDLE.y };

    simulator.hold(PINCH_CLOSED, MIDDLE, LONG_ENOUGH_TO_STEADY);
    simulator.change(PINCH_CLOSED, pinch(0.3), MIDDLE, MIDDLE, 300);
    simulator.hold(pinch(0.3), MIDDLE, 300);
    simulator.hold(FIST, MIDDLE, LONG_ENOUGH_TO_END);

    simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
    simulator.move(POINTING, MIDDLE, right, 400);
    simulator.hold(FIST, right, LONG_ENOUGH_TO_END);

    simulator.hold(V_SIGN, right, LONG_ENOUGH_TO_RESET);
    simulator.hold(FIST, right, LONG_ENOUGH_TO_END);

    swipe(simulator, right, STUDENT_LEFT);

    const withoutRepeats = simulator.actionTypes.filter((type, index, all) => type !== all[index - 1]);
    expect(withoutRepeats).toEqual(['move', 'reset-zoom', 'next-pages']);
  });
});

describe('debug information', () => {
  it('reports the posture and what the recogniser is waiting for', () => {
    const simulator = new GestureSimulator();

    expect(simulator.frame(null).debug.posture).toBe('no-hand');

    simulator.hold(FIST, MIDDLE, 100);
    expect(simulator.lastUpdate?.debug.posture).toBe('unknown');

    simulator.hold(OPEN_PALM, MIDDLE, 100);
    expect(simulator.lastUpdate?.debug.posture).toBe('open-palm');
    expect(simulator.lastUpdate?.debug.status).toContain('confirming open palm');

    simulator.hold(OPEN_PALM, MIDDLE, LONG_ENOUGH_TO_ARM);
    expect(simulator.lastUpdate?.debug.status).toContain('ready');

    simulator.move(OPEN_PALM, MIDDLE, STUDENT_LEFT, SWIPE_MS);
    expect(simulator.lastUpdate?.debug.status).toContain('lower or close the hand');
  });

  it('reports the other postures, the thumb and the distance between the fingertips', () => {
    const simulator = new GestureSimulator();

    simulator.hold(POINTING, MIDDLE, LONG_ENOUGH_TO_POINT);
    expect(simulator.lastUpdate?.debug.posture).toBe('pointing');
    expect(simulator.lastUpdate?.debug.thumb).toBe('tucked');
    expect(simulator.lastUpdate?.debug.status).toContain('following the hand');

    simulator.hold(V_SIGN, MIDDLE, 300);
    expect(simulator.lastUpdate?.debug.posture).toBe('v-sign');
    expect(simulator.lastUpdate?.debug.status).toContain('hold the V sign');

    // Just after a change of posture, the previous gesture is still given a chance to continue.
    simulator.frame(makeHand(PINCH_OPEN, MIDDLE));
    expect(simulator.lastUpdate?.debug.posture).toBe('pinch');
    expect(simulator.lastUpdate?.debug.status).toContain('waiting for the v-sign posture to come back');

    simulator.hold(PINCH_OPEN, MIDDLE, GESTURE_CONFIG.general.postureGraceMs + 100);
    expect(simulator.lastUpdate?.debug.thumb).toBe('out');
    expect(simulator.lastUpdate?.debug.pinchDistance).toBeGreaterThan(0.9);
    expect(simulator.lastUpdate?.debug.status).toContain('steady');
  });
});
