import { describe, expect, it } from 'vitest';
import { FEATURE_COUNT, landmarksToFeatures, mirrorFeatures, type Point3 } from './postureFeatures';

// Feature layout: landmarks 1..20 (the wrist is dropped), three numbers each.
const INDEX_TIP = (8 - 1) * 3;
const MIDDLE_BASE = (9 - 1) * 3;

function hand(points: Partial<Record<number, Point3>>): Point3[] {
  return Array.from({ length: 21 }, (_, index) => points[index] ?? { x: 0.52, y: 0.45, z: 0 });
}

function pointAt(features: number[] | null, offset: number): number[] {
  if (!features) throw new Error('expected features');
  return features.slice(offset, offset + 3);
}

function expectPoint(actual: number[], expected: number[]): void {
  expected.forEach((value, index) => expect(actual[index]).toBeCloseTo(value, 6));
}

describe('landmarksToFeatures', () => {
  // Wrist at the origin, base of the middle finger one hand-unit straight up,
  // index tip one unit right and two units up, 0.5 units towards the camera.
  const upright = hand({
    0: { x: 0.5, y: 0.5, z: 0 },
    9: { x: 0.5, y: 0.4, z: 0 },
    8: { x: 0.6, y: 0.3, z: 0.05 },
  });

  it('measures points from the wrist in units of hand size', () => {
    const features = landmarksToFeatures(upright, 100, 100);

    expect(features).toHaveLength(FEATURE_COUNT);
    expectPoint(pointAt(features, MIDDLE_BASE), [0, -1, 0]);
    expectPoint(pointAt(features, INDEX_TIP), [1, -2, 0.5]);
  });

  it('gives the same numbers when the hand is closer to the camera or elsewhere in the frame', () => {
    const closerAndShifted = hand({
      0: { x: 0.3, y: 0.8, z: 0 },
      9: { x: 0.3, y: 0.6, z: 0 },
      8: { x: 0.5, y: 0.4, z: 0.1 },
    });

    expectPoint(pointAt(landmarksToFeatures(closerAndShifted, 100, 100), INDEX_TIP), [1, -2, 0.5]);
  });

  it('gives the same numbers when the hand is tilted', () => {
    // The same hand turned a quarter turn so the fingers point to the right of the image.
    const tilted = hand({
      0: { x: 0.5, y: 0.5, z: 0 },
      9: { x: 0.6, y: 0.5, z: 0 },
      8: { x: 0.7, y: 0.6, z: 0.05 },
    });

    expectPoint(pointAt(landmarksToFeatures(tilted, 100, 100), INDEX_TIP), [1, -2, 0.5]);
  });

  it('corrects for a wide camera image', () => {
    // Same hand as `upright`, in a 200×100 image: x and z are fractions of the width.
    const wide = hand({
      0: { x: 0.5, y: 0.5, z: 0 },
      9: { x: 0.5, y: 0.4, z: 0 },
      8: { x: 0.55, y: 0.3, z: 0.025 },
    });

    expectPoint(pointAt(landmarksToFeatures(wide, 200, 100), INDEX_TIP), [1, -2, 0.5]);
  });

  it('returns null when the hand has no measurable size', () => {
    const collapsed = hand({ 0: { x: 0.5, y: 0.5, z: 0 }, 9: { x: 0.5, y: 0.5, z: 0 } });

    expect(landmarksToFeatures(collapsed, 100, 100)).toBeNull();
  });

  it('rejects anything other than 21 landmarks', () => {
    expect(() => landmarksToFeatures(upright.slice(0, 20), 100, 100)).toThrow(/21/);
  });
});

describe('mirrorFeatures', () => {
  it('turns a right hand into the matching left hand', () => {
    const upright = hand({
      0: { x: 0.5, y: 0.5, z: 0 },
      9: { x: 0.5, y: 0.4, z: 0 },
      8: { x: 0.6, y: 0.3, z: 0.05 },
    });
    const mirroredImage = hand({
      0: { x: 0.5, y: 0.5, z: 0 },
      9: { x: 0.5, y: 0.4, z: 0 },
      8: { x: 0.4, y: 0.3, z: 0.05 },
    });

    const mirrored = mirrorFeatures(landmarksToFeatures(upright, 100, 100) ?? []);

    expectPoint(pointAt(mirrored, INDEX_TIP), [-1, -2, 0.5]);
    expectPoint(pointAt(landmarksToFeatures(mirroredImage, 100, 100), INDEX_TIP), [-1, -2, 0.5]);
  });
});
