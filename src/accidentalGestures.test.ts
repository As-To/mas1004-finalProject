/**
 * Hand movements that are not commands must not reach the reader.
 *
 * These are simulated versions of what hands do in a kitchen. They check the
 * protections one by one. They cannot show that real cooking movements never
 * trigger an action: only using the application while cooking can.
 */
import { describe, expect, it } from 'vitest';
import { GESTURE_CONFIG } from './gestureConfig';
import { GestureControl } from './gestureControl';
import { applyReaderAction, openDocument, type ReaderAction, type ReaderState } from './reader';
import { GestureSimulator } from './testing/gestureSimulator';
import {
  FIST,
  LOOSE_GRIP,
  OPEN_PALM,
  PINCH_CLOSED,
  POINTING,
  RELAXED_OPEN_HAND,
  V_SIGN,
  makeHand,
  pinch,
  type HandPlacement,
  type HandPose,
} from './testing/syntheticHand';

const MIDDLE: HandPlacement = { x: 0.5, y: 0.7 };
const STUDENT_LEFT: HandPlacement = { x: 0.85, y: 0.7 };
const STUDENT_RIGHT: HandPlacement = { x: 0.15, y: 0.7 };
const ARM_MS = GESTURE_CONFIG.swipe.confirmationMs + 150;

/** A reader zoomed in on the middle of a document, so that every kind of action could have an effect. */
function zoomedReader(): { hand: GestureSimulator; received: ReaderAction[]; state: () => ReaderState } {
  let state = openDocument(20);
  for (const action of [{ type: 'go-to-page', page: 9 }, { type: 'zoom-in' }, { type: 'zoom-in' }] as ReaderAction[]) {
    state = applyReaderAction(state, action).state;
  }

  const received: ReaderAction[] = [];
  const control = new GestureControl(
    () => state,
    (action) => {
      received.push(action);
      state = applyReaderAction(state, action).state;
    },
  );
  return { hand: new GestureSimulator(control), received, state: () => state };
}

/** Moves the hand round a circle, as when stirring. */
function circle(hand: GestureSimulator, pose: HandPose, turns: number, radius = 0.08): void {
  const framesPerTurn = 24;
  for (let frame = 0; frame < turns * framesPerTurn; frame += 1) {
    const angle = (frame / framesPerTurn) * 2 * Math.PI;
    hand.frame(makeHand(pose, { x: MIDDLE.x + radius * Math.cos(angle), y: MIDDLE.y + radius * Math.sin(angle) }));
  }
}

describe('ordinary hand movements', () => {
  it('ignores stirring with a closed or half-closed hand', () => {
    for (const pose of [FIST, LOOSE_GRIP, { index: 0.8, middle: 1, ring: 1, pinky: 1, thumb: 1 }]) {
      const reader = zoomedReader();

      circle(reader.hand, pose, 6);

      expect(reader.received).toEqual([]);
    }
  });

  it('turns once when an open hand crosses the page area', () => {
    const reader = zoomedReader();

    reader.hand.move(RELAXED_OPEN_HAND, { x: 0.05, y: 0.8 }, { x: 0.7, y: 0.75 }, 500);
    reader.hand.change(RELAXED_OPEN_HAND, LOOSE_GRIP, { x: 0.7, y: 0.75 }, { x: 0.72, y: 0.75 }, 250);
    reader.hand.hold(LOOSE_GRIP, { x: 0.72, y: 0.75 }, 400);
    reader.hand.move(LOOSE_GRIP, { x: 0.72, y: 0.75 }, { x: 0.05, y: 0.8 }, 500);
    reader.hand.noHand(500);

    expect(reader.received).toEqual([{ type: 'next-pages' }]);
  });

  it('uses horizontal displacement even when the open palm is rotated', () => {
    for (const rollDegrees of [90, -90, 180, 110]) {
      const reader = zoomedReader();
      const resting: HandPlacement = { ...MIDDLE, rollDegrees };

      reader.hand.hold(OPEN_PALM, resting, 1500);
      reader.hand.move(OPEN_PALM, resting, { ...STUDENT_LEFT, rollDegrees }, 250);
      reader.hand.noHand(500);

      expect(reader.received).toEqual([{ type: 'next-pages' }]);
    }
  });

  it('still accepts a raised open hand that leans a little', () => {
    for (const rollDegrees of [35, -35]) {
      const reader = zoomedReader();
      const raised: HandPlacement = { ...MIDDLE, rollDegrees };

      reader.hand.hold(OPEN_PALM, raised, ARM_MS);
      reader.hand.move(OPEN_PALM, raised, { ...STUDENT_LEFT, rollDegrees }, 250);

      expect(reader.received).toEqual([{ type: 'next-pages' }]);
    }
  });

  it('lets the hand lean over during the swipe itself', () => {
    const reader = zoomedReader();

    reader.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    reader.hand.move(OPEN_PALM, MIDDLE, { ...STUDENT_LEFT, rollDegrees: -80 }, 250);

    expect(reader.received).toEqual([{ type: 'next-pages' }]);
  });

  it('ignores waving', () => {
    const reader = zoomedReader();

    for (let wave = 0; wave < 6; wave += 1) {
      reader.hand.move(OPEN_PALM, { x: 0.4, y: 0.6 }, { x: 0.6, y: 0.6 }, 180);
      reader.hand.move(OPEN_PALM, { x: 0.6, y: 0.6 }, { x: 0.4, y: 0.6 }, 180);
    }

    expect(reader.received).toEqual([]);
  });

  it('ignores a hand that opens and closes, as when picking something up or letting it go', () => {
    const reader = zoomedReader();

    for (let repeat = 0; repeat < 4; repeat += 1) {
      reader.hand.change(FIST, RELAXED_OPEN_HAND, MIDDLE, { x: 0.55, y: 0.72 }, 250);
      reader.hand.change(RELAXED_OPEN_HAND, FIST, { x: 0.55, y: 0.72 }, MIDDLE, 250);
      reader.hand.hold(FIST, MIDDLE, 300);
    }

    expect(reader.received).toEqual([]);
  });

  it('requires the open-palm confirmation before turning a page', () => {
    const reader = zoomedReader();

    reader.hand.hold(V_SIGN, MIDDLE, 200);
    reader.hand.hold(FIST, MIDDLE, 200);
    reader.hand.hold(POINTING, MIDDLE, 100);
    reader.hand.hold(FIST, MIDDLE, 200);
    reader.hand.hold(PINCH_CLOSED, MIDDLE, 150);
    reader.hand.hold(pinch(0.8), MIDDLE, 150);
    reader.hand.hold(FIST, MIDDLE, 200);
    reader.hand.hold(OPEN_PALM, MIDDLE, 100);
    reader.hand.move(OPEN_PALM, MIDDLE, STUDENT_RIGHT, 200);

    expect(reader.received).toEqual([{ type: 'previous-pages' }]);
  });

  it('ignores a hand held still in a posture that is not a gesture', () => {
    for (const pose of [FIST, LOOSE_GRIP, RELAXED_OPEN_HAND, OPEN_PALM, pinch(0.5)]) {
      const reader = zoomedReader();

      reader.hand.hold(pose, MIDDLE, 5000);

      expect(reader.received).toEqual([]);
    }
  });
});

describe('unstable hand detection', () => {
  it('ignores the detection jumping between two open hands', () => {
    const reader = zoomedReader();
    const oneHand: HandPlacement = { x: 0.25, y: 0.7 };
    const otherHand: HandPlacement = { x: 0.75, y: 0.7, leftHand: true };

    reader.hand.hold(OPEN_PALM, oneHand, ARM_MS);
    for (let repeat = 0; repeat < 5; repeat += 1) {
      reader.hand.hold(OPEN_PALM, otherHand, 300);
      reader.hand.hold(OPEN_PALM, oneHand, 300);
    }

    expect(reader.received).toEqual([]);
  });

  it('ignores the detection jumping between two hands with different finger distances', () => {
    const reader = zoomedReader();

    reader.hand.hold(pinch(0.1), { x: 0.25, y: 0.7 }, GESTURE_CONFIG.zoom.steadyMs + 150);
    reader.hand.hold(pinch(0.9), { x: 0.75, y: 0.7, leftHand: true }, 200);

    expect(reader.received).toEqual([]);
  });

  it('ignores a hand that flickers in and out of detection while it moves', () => {
    const reader = zoomedReader();

    reader.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    for (let step = 1; step <= 6; step += 1) {
      const x = MIDDLE.x + step * 0.06;
      reader.hand.frame(makeHand(OPEN_PALM, { x, y: MIDDLE.y }));
      reader.hand.frame(null);
    }

    expect(reader.received).toEqual([]);
  });

  it('does not act on what happened while no video frame arrived', () => {
    const swipe = zoomedReader();
    swipe.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    swipe.hand.skip(GESTURE_CONFIG.general.maxFrameGapMs + 100);
    swipe.hand.hold(OPEN_PALM, STUDENT_LEFT, 100);
    expect(swipe.received).toEqual([]);

    const zoom = zoomedReader();
    zoom.hand.hold(pinch(0.1), MIDDLE, GESTURE_CONFIG.zoom.steadyMs + 150);
    zoom.hand.skip(GESTURE_CONFIG.general.maxFrameGapMs + 100);
    zoom.hand.hold(pinch(0.9), MIDDLE, 150);
    expect(zoom.received).toEqual([]);

    const reset = zoomedReader();
    reset.hand.hold(V_SIGN, MIDDLE, 200);
    reset.hand.skip(GESTURE_CONFIG.resetZoom.holdMs + 500);
    reset.hand.hold(V_SIGN, MIDDLE, 200);
    expect(reset.received).toEqual([]);
  });

  it('ignores a hand too far away to be read reliably', () => {
    const reader = zoomedReader();
    const far: HandPlacement = { x: 0.5, y: 0.5, size: 0.03 };

    reader.hand.hold(OPEN_PALM, far, ARM_MS);
    reader.hand.move(OPEN_PALM, far, { ...far, x: 0.62 }, 250);
    reader.hand.hold(V_SIGN, far, 2000);

    expect(reader.received).toEqual([]);
  });
});

describe('intentional gestures after ordinary movements', () => {
  it('turns pages for distinct open-palm movements separated by release', () => {
    const reader = zoomedReader();

    circle(reader.hand, LOOSE_GRIP, 3);
    reader.hand.move(RELAXED_OPEN_HAND, { x: 0.05, y: 0.8 }, { x: 0.9, y: 0.75 }, 500);
    reader.hand.noHand(600);
    reader.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    reader.hand.move(OPEN_PALM, MIDDLE, STUDENT_LEFT, 250);

    expect(reader.received).toEqual([{ type: 'next-pages' }, { type: 'next-pages' }]);
    expect(reader.state().currentPage).toBe(13);
  });

  it('needs a new raised, still palm for each page turn', () => {
    const reader = zoomedReader();

    reader.hand.hold(OPEN_PALM, MIDDLE, ARM_MS);
    reader.hand.move(OPEN_PALM, MIDDLE, STUDENT_LEFT, 250);
    // Coming back and swiping again without ever closing or lowering the hand.
    for (let repeat = 0; repeat < 3; repeat += 1) {
      reader.hand.move(OPEN_PALM, STUDENT_LEFT, MIDDLE, 300);
      reader.hand.hold(OPEN_PALM, MIDDLE, 600);
      reader.hand.move(OPEN_PALM, MIDDLE, STUDENT_LEFT, 250);
    }

    expect(reader.received).toEqual([{ type: 'next-pages' }]);
  });
});
