import { describe, expect, it } from 'vitest';
import { GESTURE_CONFIG } from './gestureConfig';
import { GestureRecognizer } from './gestureRecognizer';
import { GestureSimulator } from './testing/gestureSimulator';
import { FIST, LOOSE_GRIP, OPEN_PALM, makeHand, type HandPlacement } from './testing/syntheticHand';

/*
 * The camera image is not mirrored: a larger x is further to the student's left.
 * With the default hand size of 0.2 and a 4:3 image, moving x by 0.15 is one hand size.
 */
const MIDDLE: HandPlacement = { x: 0.5, y: 0.7 };
const STUDENT_LEFT: HandPlacement = { x: 0.85, y: 0.7 };
const STUDENT_RIGHT: HandPlacement = { x: 0.15, y: 0.7 };

const LONG_ENOUGH_TO_ARM = GESTURE_CONFIG.swipe.armMs + 150;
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

  it('ignores a slow drift across the image', () => {
    const simulator = new GestureSimulator();

    swipe(simulator, STUDENT_RIGHT, STUDENT_LEFT, 4000);

    expect(simulator.actions).toEqual([]);
  });

  it('ignores an open hand that crosses the image without stopping first', () => {
    const simulator = new GestureSimulator();

    simulator.move(OPEN_PALM, { x: 0.05, y: 0.7 }, { x: 0.95, y: 0.7 }, 500);
    simulator.noHand(500);
    simulator.move(OPEN_PALM, { x: 0.95, y: 0.6 }, { x: 0.05, y: 0.6 }, 300);

    expect(simulator.actions).toEqual([]);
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
    simulator.move(OPEN_PALM, MIDDLE, STUDENT_LEFT, SWIPE_MS);

    expect(simulator.actions).toEqual([]);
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
    expect(simulator.lastUpdate?.debug.status).toContain('hold the open palm still');

    simulator.hold(OPEN_PALM, MIDDLE, LONG_ENOUGH_TO_ARM);
    expect(simulator.lastUpdate?.debug.status).toContain('ready');

    simulator.move(OPEN_PALM, MIDDLE, STUDENT_LEFT, SWIPE_MS);
    expect(simulator.lastUpdate?.debug.status).toContain('lower or close the hand');
  });
});
