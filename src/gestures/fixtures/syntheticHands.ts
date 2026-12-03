// Test-only: made-up hand landmarks for each posture, so the training code can
// be tested without a webcam. These are rough drawings of hands, not real data.

import type { Point3 } from '../postureFeatures';
import { createFrame, type Hand, type PostureTake } from '../postureRecordings';
import type { Posture } from '../postures';

type Shape = [number, number, number];

const IMAGE_WIDTH = 640;
const IMAGE_HEIGHT = 480;

// Hand units: wrist at 0, base of the middle finger at (0, -1); y grows downwards like the image.
const FINGER_BASES: Record<'index' | 'middle' | 'ring' | 'pinky', [number, Shape]> = {
  index: [5, [-0.35, -0.95, 0]],
  middle: [9, [0, -1, 0]],
  ring: [13, [0.3, -0.95, 0]],
  pinky: [17, [0.55, -0.85, 0]],
};
const SPREAD = { index: -0.15, middle: 0, ring: 0.1, pinky: 0.2 };

const THUMB_OUT: Shape[] = [[-0.35, -0.2, 0], [-0.6, -0.4, 0], [-0.8, -0.55, 0], [-1, -0.7, 0]];
const THUMB_FOLDED: Shape[] = [[-0.3, -0.2, 0], [-0.4, -0.45, -0.05], [-0.25, -0.65, -0.1], [-0.05, -0.75, -0.1]];
const THUMB_PINCH: Shape[] = [[-0.35, -0.2, 0], [-0.6, -0.5, 0], [-0.78, -0.95, 0], [-0.85, -1.3, 0]];

function extended(base: Shape, spread: number): Shape[] {
  return [
    [base[0] + spread * 0.4, base[1] - 0.45, 0],
    [base[0] + spread * 0.6, base[1] - 0.75, 0],
    [base[0] + spread * 0.8, base[1] - 1, 0],
  ];
}

function folded(base: Shape): Shape[] {
  return [
    [base[0], base[1] - 0.35, -0.1],
    [base[0], base[1] - 0.15, -0.25],
    [base[0], base[1] + 0.1, -0.2],
  ];
}

function curledToThumb(base: Shape): Shape[] {
  return [
    [base[0] - 0.1, base[1] - 0.4, 0],
    [base[0] - 0.3, base[1] - 0.55, 0],
    [base[0] - 0.5, base[1] - 0.45, 0],
  ];
}

function shapeOf(posture: Posture): Shape[] {
  const raised: Record<Posture, ('index' | 'middle' | 'ring' | 'pinky')[]> = {
    open_palm: ['index', 'middle', 'ring', 'pinky'],
    pointing: ['index'],
    v_sign: ['index', 'middle'],
    ok_zoom: ['middle', 'ring', 'pinky'],
    none: [],
  };
  const thumb = posture === 'open_palm' ? THUMB_OUT : posture === 'ok_zoom' ? THUMB_PINCH : THUMB_FOLDED;

  const points: Shape[] = new Array(21);
  points[0] = [0, 0, 0];
  thumb.forEach((point, index) => (points[1 + index] = point));
  for (const finger of ['index', 'middle', 'ring', 'pinky'] as const) {
    const [baseIndex, base] = FINGER_BASES[finger];
    points[baseIndex] = base;
    const joints =
      posture === 'ok_zoom' && finger === 'index'
        ? curledToThumb(base)
        : raised[posture].includes(finger)
          ? extended(base, SPREAD[finger])
          : folded(base);
    joints.forEach((point, index) => (points[baseIndex + 1 + index] = point));
  }
  return points;
}

/** Small deterministic pseudo-random numbers, so tests always see the same hands. */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export interface HandPlacement {
  seed: number;
  hand?: Hand;
  /** Tilt in radians. */
  angle?: number;
  /** Size of one hand unit as a fraction of the image height. */
  scale?: number;
  centerX?: number;
  centerY?: number;
}

export function syntheticHand(posture: Posture, placement: HandPlacement): Point3[] {
  const random = randomFrom(placement.seed);
  const { angle = 0, scale = 0.1, centerX = 0.5, centerY = 0.65, hand = 'Right' } = placement;
  const aspect = IMAGE_WIDTH / IMAGE_HEIGHT;
  const mirror = hand === 'Left' ? -1 : 1;
  const jitter = () => (random() - 0.5) * 0.06;

  return shapeOf(posture).map(([x0, y0, z0]) => {
    const x = (x0 + jitter()) * mirror;
    const y = y0 + jitter();
    const z = z0 + jitter();
    const rotatedX = x * Math.cos(angle) - y * Math.sin(angle);
    const rotatedY = x * Math.sin(angle) + y * Math.cos(angle);
    return {
      x: centerX + (rotatedX * scale) / aspect,
      y: centerY + rotatedY * scale,
      z: (z * scale) / aspect,
    };
  });
}

export function syntheticTake(posture: Posture, id: string, frameCount: number, seed: number, hand: Hand = 'Right'): PostureTake {
  const random = randomFrom(seed);
  const angle = (random() - 0.5) * 0.6;
  const scale = 0.08 + random() * 0.04;
  return {
    id,
    posture,
    recordedAt: '2026-12-03T15:00:00.000Z',
    imageWidth: IMAGE_WIDTH,
    imageHeight: IMAGE_HEIGHT,
    frames: Array.from({ length: frameCount }, (_, index) =>
      createFrame(syntheticHand(posture, { seed: seed * 1000 + index, hand, angle, scale }), hand, index * 100),
    ),
  };
}

export const SYNTHETIC_IMAGE = { width: IMAGE_WIDTH, height: IMAGE_HEIGHT };
