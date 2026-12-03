import { describe, expect, it } from 'vitest';
import { measureHand } from './handPosture';
import {
  FIST,
  LOOSE_GRIP,
  OPEN_PALM,
  RELAXED_OPEN_HAND,
  TEST_ASPECT_RATIO,
  makeHand,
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

  it('does not see an open palm in other real postures', () => {
    expect(realPostureOf(REAL_HANDS.fist)).not.toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.pointingUp)).not.toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.pointingSideways)).not.toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.thumbUp)).not.toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.victory)).not.toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.okSign)).not.toBe('open-palm');
    expect(realPostureOf(REAL_HANDS.pinchHoldingArrow)).not.toBe('open-palm');
  });

  it('reads the fingers of a real V sign and a real fist', () => {
    const victory = measureHand(landmarksOf(REAL_HANDS.victory), REAL_HANDS.victory.aspectRatio)!;
    const fist = measureHand(landmarksOf(REAL_HANDS.fist), REAL_HANDS.fist.aspectRatio)!;

    expect(victory.fingers).toEqual({ index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' });
    expect(fist.fingers).toEqual({ index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' });
  });
});
