import { describe, expect, it } from 'vitest';
import { measureHand } from './handPosture';
import {
  FIST,
  LOOSE_GRIP,
  OPEN_PALM,
  PINCH_CLOSED,
  PINCH_OPEN,
  POINTING,
  RELAXED_OPEN_HAND,
  TEST_ASPECT_RATIO,
  THUMB_UP,
  V_SIGN,
  makeHand,
  pinch,
  type HandPlacement,
  type HandPose,
} from './testing/syntheticHand';
import { REAL_HANDS, landmarksOf, type RealHand } from './testing/realHands';

const CENTER: HandPlacement = { x: 0.5, y: 0.7 };

function postureOf(pose: HandPose, placement: HandPlacement = CENTER): string | undefined {
  return measureHand(makeHand(pose, placement), placement.aspectRatio ?? TEST_ASPECT_RATIO)?.posture;
}

describe('measureHand', () => {
  it('rejects landmarks that cannot be used', () => {
    const hand = makeHand(OPEN_PALM, CENTER);

    expect(measureHand(null, TEST_ASPECT_RATIO)).toBeNull();
    expect(measureHand(hand.slice(0, 20), TEST_ASPECT_RATIO)).toBeNull();
    expect(measureHand([{ x: Number.NaN, y: 0.5 }, ...hand.slice(1)], TEST_ASPECT_RATIO)).toBeNull();
    expect(measureHand(hand, 0)).toBeNull();
  });

  it('ignores a hand that is too small to read reliably', () => {
    expect(measureHand(makeHand(OPEN_PALM, { ...CENTER, size: 0.02 }), TEST_ASPECT_RATIO)).toBeNull();
  });

  it('measures a hand size that follows the distance to the camera', () => {
    const near = measureHand(makeHand(OPEN_PALM, { ...CENTER, size: 0.3 }), TEST_ASPECT_RATIO);
    const far = measureHand(makeHand(OPEN_PALM, { ...CENTER, size: 0.1 }), TEST_ASPECT_RATIO);

    expect(near!.handSize / far!.handSize).toBeCloseTo(3, 5);
  });

  it('keeps roughly the same hand size when the hand is turned or tilted', () => {
    const facing = measureHand(makeHand(OPEN_PALM, CENTER), TEST_ASPECT_RATIO)!.handSize;
    const turned = measureHand(makeHand(OPEN_PALM, { ...CENTER, yawDegrees: 40 }), TEST_ASPECT_RATIO)!.handSize;
    const tilted = measureHand(makeHand(OPEN_PALM, { ...CENTER, pitchDegrees: 40 }), TEST_ASPECT_RATIO)!.handSize;

    expect(turned / facing).toBeGreaterThan(0.9);
    expect(turned / facing).toBeLessThan(1.1);
    expect(tilted / facing).toBeGreaterThan(0.9);
    expect(tilted / facing).toBeLessThan(1.1);
  });

  it('gives the same measurements whatever the shape of the camera image', () => {
    const standard = measureHand(makeHand(OPEN_PALM, { ...CENTER, aspectRatio: 4 / 3 }), 4 / 3)!;
    const wide = measureHand(makeHand(OPEN_PALM, { ...CENTER, aspectRatio: 16 / 9 }), 16 / 9)!;

    expect(wide.handSize).toBeCloseTo(standard.handSize, 5);
    expect(wide.posture).toBe(standard.posture);
  });
});

describe('open palm posture', () => {
  it('recognises an open palm from either hand', () => {
    expect(postureOf(OPEN_PALM)).toBe('open-palm');
    expect(postureOf(OPEN_PALM, { ...CENTER, leftHand: true })).toBe('open-palm');
  });

  it('recognises an open palm at different sizes, positions and angles', () => {
    expect(postureOf(OPEN_PALM, { x: 0.2, y: 0.5, size: 0.1 })).toBe('open-palm');
    expect(postureOf(OPEN_PALM, { x: 0.7, y: 0.9, size: 0.35 })).toBe('open-palm');
    expect(postureOf(OPEN_PALM, { ...CENTER, rollDegrees: 35 })).toBe('open-palm');
    expect(postureOf(OPEN_PALM, { ...CENTER, rollDegrees: -35 })).toBe('open-palm');
    expect(postureOf(OPEN_PALM, { ...CENTER, yawDegrees: 30 })).toBe('open-palm');
    expect(postureOf(OPEN_PALM, { ...CENTER, pitchDegrees: 25 })).toBe('open-palm');
  });

  it('accepts a relaxed open hand whose fingers are not perfectly straight', () => {
    expect(postureOf(RELAXED_OPEN_HAND)).toBe('open-palm');
  });

  it('accepts an open hand whatever the thumb does', () => {
    expect(postureOf({ ...OPEN_PALM, thumb: 0 })).toBe('open-palm');
  });

  it('does not see an open palm in a fist or a loose grip', () => {
    expect(postureOf(FIST)).toBe('unknown');
    expect(postureOf(LOOSE_GRIP)).toBe('unknown');
    expect(postureOf(FIST, { ...CENTER, yawDegrees: 60 })).toBe('unknown');
  });

  it('does not see an open palm when one finger is folded', () => {
    expect(postureOf({ ...OPEN_PALM, index: 1 })).toBe('unknown');
    expect(postureOf({ ...OPEN_PALM, middle: 1 })).toBe('unknown');
    expect(postureOf({ ...OPEN_PALM, ring: 1 })).toBe('unknown');
    expect(postureOf({ ...OPEN_PALM, pinky: 1 })).toBe('unknown');
  });

  it('reports each finger separately', () => {
    const hand = measureHand(makeHand({ ...OPEN_PALM, ring: 1, pinky: 1 }, CENTER), TEST_ASPECT_RATIO)!;

    expect(hand.fingers).toEqual({ index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' });
  });
});

/** Placements used to check that a posture does not depend on the hand, its size or its angle. */
const VARIED_PLACEMENTS: HandPlacement[] = [
  CENTER,
  { ...CENTER, leftHand: true },
  { x: 0.25, y: 0.5, size: 0.1 },
  { x: 0.7, y: 0.9, size: 0.35 },
  { ...CENTER, rollDegrees: 30 },
  { ...CENTER, rollDegrees: -30, leftHand: true },
  { ...CENTER, yawDegrees: 25 },
  { ...CENTER, pitchDegrees: 20 },
];

describe('pointing posture', () => {
  it('recognises a raised index finger with the thumb tucked in', () => {
    for (const placement of VARIED_PLACEMENTS) {
      expect(postureOf(POINTING, placement)).toBe('pointing');
    }
  });

  it('needs the other fingers to be folded', () => {
    expect(postureOf({ ...POINTING, middle: 0 })).not.toBe('pointing');
    expect(postureOf({ ...POINTING, pinky: 0 })).not.toBe('pointing');
    expect(postureOf({ ...POINTING, index: 1 })).not.toBe('pointing');
  });
});

describe('V sign posture', () => {
  it('recognises the index and middle fingers raised', () => {
    for (const placement of VARIED_PLACEMENTS) {
      expect(postureOf(V_SIGN, placement)).toBe('v-sign');
    }
  });

  it('does not depend on the thumb', () => {
    expect(postureOf({ ...V_SIGN, thumb: 1 })).toBe('v-sign');
  });

  it('is not seen when a third finger is raised or only one is', () => {
    expect(postureOf({ ...V_SIGN, ring: 0 })).not.toBe('v-sign');
    expect(postureOf({ ...V_SIGN, middle: 1 })).not.toBe('v-sign');
  });
});

describe('zoom posture', () => {
  it('recognises thumb and index finger from touching to wide apart', () => {
    for (const placement of VARIED_PLACEMENTS) {
      for (const opening of [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1]) {
        expect(postureOf(pinch(opening), placement), `opening ${opening}`).toBe('pinch');
      }
    }
  });

  it('measures a distance between the fingertips that grows as they move apart', () => {
    const distances = [0, 0.25, 0.5, 0.75, 1].map(
      (opening) => measureHand(makeHand(pinch(opening), CENTER), TEST_ASPECT_RATIO)!.pinchDistance,
    );

    expect(distances[0]).toBeLessThan(0.15);
    expect(distances[4]).toBeGreaterThan(0.9);
    for (let step = 1; step < distances.length; step += 1) {
      expect(distances[step]).toBeGreaterThan(distances[step - 1]);
    }
  });

  it('measures the same distance between the fingertips near the camera and far from it', () => {
    const near = measureHand(makeHand(pinch(0.6), { ...CENTER, size: 0.35 }), TEST_ASPECT_RATIO)!;
    const far = measureHand(makeHand(pinch(0.6), { ...CENTER, size: 0.1 }), TEST_ASPECT_RATIO)!;

    expect(near.pinchDistance).toBeCloseTo(far.pinchDistance, 5);
  });

  it('needs the other three fingers to be folded', () => {
    expect(postureOf({ ...PINCH_CLOSED, middle: 0, ring: 0, pinky: 0 })).not.toBe('pinch');
    expect(postureOf({ ...PINCH_OPEN, middle: 0 })).not.toBe('pinch');
  });

  it('is told apart from pointing by the thumb', () => {
    expect(postureOf(PINCH_OPEN)).toBe('pinch');
    expect(postureOf(POINTING)).toBe('pointing');
    // Halfway between the two, the posture is ambiguous and is not recognised.
    expect(postureOf({ ...POINTING, thumb: 0.7 })).toBe('unknown');
  });

  it('is not seen in a fist, a loose grip or a thumb up', () => {
    expect(postureOf(FIST)).toBe('unknown');
    expect(postureOf(LOOSE_GRIP)).toBe('unknown');
    expect(postureOf(THUMB_UP)).toBe('unknown');
  });

  it('is not seen when the thumb is out but the index finger is curled, as when holding a utensil', () => {
    expect(postureOf({ index: 0.8, middle: 1, ring: 1, pinky: 1, thumb: 1 })).toBe('unknown');
    expect(postureOf({ index: 0.6, middle: 0.8, ring: 0.8, pinky: 0.8, thumb: 0.9 })).toBe('unknown');
  });

  it('is not seen when touching fingertips are hidden in front of the palm', () => {
    // Known limit of reading a flat image: seen from this side, a closed
    // pinch cannot be told apart from a fist, so it is not accepted.
    expect(postureOf(PINCH_CLOSED, { ...CENTER, yawDegrees: 25, leftHand: true })).toBe('unknown');
    expect(postureOf(PINCH_CLOSED, { ...CENTER, yawDegrees: -25, leftHand: true })).toBe('pinch');
  });
});

describe('landmarks detected on real photographs', () => {
  function realPostureOf(hand: RealHand): string | undefined {
    return measureHand(landmarksOf(hand), hand.aspectRatio)?.posture;
  }

  it('recognises real open hands, with the fingers up or down', () => {
    expect(realPostureOf(REAL_HANDS.openHandA)).toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.openHandB)).toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.openHandC)).toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.openHandD)).toBe('open-palm');
  });

  it('recognises a real raised index finger, upright or sideways', () => {
    expect(realPostureOf(REAL_HANDS.pointingUp)).toBe('pointing');
    expect(realPostureOf(REAL_HANDS.pointingSideways)).toBe('pointing');
  });

  it('recognises a real V sign', () => {
    expect(realPostureOf(REAL_HANDS.victory)).toBe('v-sign');
  });

  it('recognises a real pinch with the other fingers curled', () => {
    expect(realPostureOf(REAL_HANDS.pinchHoldingArrow)).toBe('pinch');
  });

  it('sees no gesture posture in a real fist or a real thumb up', () => {
    expect(realPostureOf(REAL_HANDS.fist)).toBe('unknown');
    expect(realPostureOf(REAL_HANDS.thumbUp)).toBe('unknown');
  });

  it('does not accept a pinch made with the other fingers extended', () => {
    // The zoom posture needs the other three fingers folded. With them
    // extended, moving thumb and index apart would end in an open palm.
    expect(realPostureOf(REAL_HANDS.okSign)).toBe('unknown');
  });

  it('reads the thumb of real hands', () => {
    const thumbOf = (hand: RealHand) => measureHand(landmarksOf(hand), hand.aspectRatio)!.thumb;

    expect(thumbOf(REAL_HANDS.pointingUp)).toBe('tucked');
    expect(thumbOf(REAL_HANDS.fist)).toBe('tucked');
    expect(thumbOf(REAL_HANDS.thumbUp)).toBe('out');
    expect(thumbOf(REAL_HANDS.openHandB)).toBe('out');
  });

  it('reads the fingers of a real V sign and a real fist', () => {
    const victory = measureHand(landmarksOf(REAL_HANDS.victory), REAL_HANDS.victory.aspectRatio)!;
    const fist = measureHand(landmarksOf(REAL_HANDS.fist), REAL_HANDS.fist.aspectRatio)!;

    expect(victory.fingers).toEqual({ index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' });
    expect(fist.fingers).toEqual({ index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' });
  });
});
