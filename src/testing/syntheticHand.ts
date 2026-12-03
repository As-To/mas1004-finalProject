/**
 * Builds simulated hand landmarks for the tests.
 *
 * This is a simple geometric model of a hand, not a recording of a real one.
 * Its proportions follow the landmarks MediaPipe gives for real open, pointing
 * and closed hands (see realHands.ts). Tests based on it check the recognition
 * logic. They do not prove that the webcam recognises a real gesture.
 */
import type { Landmark } from '../handPosture';

export type HandPose = {
  /** Finger curl: 0 is straight, 1 is fully curled into the palm. */
  index: number;
  middle: number;
  ring: number;
  pinky: number;
  /** Thumb: 0 is tucked across the palm, 1 is stretched out to the side. */
  thumb: number;
  /**
   * When set, the thumb and index finger form a pinch and `index` and `thumb`
   * are ignored: 0 is fingertips touching, 1 is thumb and index stretched wide apart.
   */
  pinch?: number;
};

export type HandPlacement = {
  /** Position of the wrist in normalised image coordinates (0 to 1). */
  x: number;
  y: number;
  /** Palm length as a fraction of the image height. */
  size?: number;
  /** Rotation in the image plane. 0 means the fingers point up. */
  rollDegrees?: number;
  /** Rotation around the hand's own vertical axis. */
  yawDegrees?: number;
  /** Tilt of the fingers towards the camera. */
  pitchDegrees?: number;
  leftHand?: boolean;
  aspectRatio?: number;
};

type Vector = [number, number, number];

export const TEST_ASPECT_RATIO = 4 / 3;

export const OPEN_PALM: HandPose = { index: 0, middle: 0, ring: 0, pinky: 0, thumb: 1 };
export const RELAXED_OPEN_HAND: HandPose = { index: 0.15, middle: 0.15, ring: 0.2, pinky: 0.2, thumb: 0.8 };
export const FIST: HandPose = { index: 1, middle: 1, ring: 1, pinky: 1, thumb: 0 };
/** Fingers half curled, as when holding a spoon or a cup. */
export const LOOSE_GRIP: HandPose = { index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5, thumb: 0.5 };
/** Index finger raised, the other fingers folded and the thumb tucked over them. */
export const POINTING: HandPose = { index: 0, middle: 1, ring: 1, pinky: 1, thumb: 0 };
export const V_SIGN: HandPose = { index: 0, middle: 0, ring: 1, pinky: 1, thumb: 0 };
export const THUMB_UP: HandPose = { index: 1, middle: 1, ring: 1, pinky: 1, thumb: 1 };

/** The zoom posture: 0 is fingertips touching, 1 is thumb and index stretched wide apart. */
export function pinch(opening: number): HandPose {
  return { index: 0, middle: 1, ring: 1, pinky: 1, thumb: 1, pinch: opening };
}
export const PINCH_CLOSED = pinch(0);
export const PINCH_OPEN = pinch(1);

/*
 * The hand is described in its own space, in palm lengths:
 * u goes across the palm towards the thumb, v goes from the wrist to the
 * fingers and w comes out of the palm towards the camera.
 */
const WRIST: Vector = [0, 0, 0];

const FINGERS = [
  { name: 'index', knuckle: [0.29, 1.02, 0], fanDegrees: -2, segments: [0.54, 0.33, 0.27] },
  { name: 'middle', knuckle: [0, 1, 0], fanDegrees: -13, segments: [0.59, 0.37, 0.28] },
  { name: 'ring', knuckle: [-0.24, 0.9, 0], fanDegrees: -21, segments: [0.53, 0.34, 0.26] },
  { name: 'pinky', knuckle: [-0.435, 0.77, 0], fanDegrees: -29, segments: [0.43, 0.26, 0.23] },
] as const;

/** How far each joint bends when a finger is fully curled, in degrees. */
const FULL_CURL_DEGREES = [62, 118, 65] as const;

/** The four thumb landmarks, from its base to its tip. */
const THUMB_OUT: Vector[] = [
  [0.42, 0.25, 0.05],
  [0.68, 0.63, 0.06],
  [0.8, 1.03, 0.06],
  [0.95, 1.31, 0.05],
];
const THUMB_TUCKED: Vector[] = [
  [0.28, 0.21, 0.08],
  [0.5, 0.52, 0.15],
  [0.4, 0.77, 0.22],
  [0.13, 0.87, 0.25],
];

/** Index finger and thumb when their tips touch in front of the palm, from base to tip. */
const PINCH_CLOSED_INDEX: Vector[] = [
  [0.29, 1.02, 0],
  [0.5, 1.28, 0.15],
  [0.72, 1.2, 0.28],
  [0.86, 1.02, 0.32],
];
const PINCH_CLOSED_THUMB: Vector[] = [
  [0.36, 0.24, 0.06],
  [0.56, 0.52, 0.15],
  [0.74, 0.72, 0.26],
  [0.85, 0.96, 0.32],
];

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function mix(from: Vector, to: Vector, amount: number): Vector {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

function fingerPoints(finger: (typeof FINGERS)[number], curl: number): Vector[] {
  const fan = radians(finger.fanDegrees);
  const points: Vector[] = [[...finger.knuckle]];
  let bend = 0;

  finger.segments.forEach((length, joint) => {
    bend += radians(FULL_CURL_DEGREES[joint] * curl);
    const previous = points[points.length - 1];
    const alongPalm = Math.cos(bend) * length;
    points.push([
      previous[0] + Math.sin(fan) * alongPalm,
      previous[1] + Math.cos(fan) * alongPalm,
      previous[2] + Math.sin(bend) * length,
    ]);
  });

  return points;
}

function handPoints(pose: HandPose): Vector[] {
  let thumb = THUMB_TUCKED.map((tucked, joint) => mix(tucked, THUMB_OUT[joint], pose.thumb));
  let index = fingerPoints(FINGERS[0], pose.index);

  if (pose.pinch !== undefined) {
    const opening = pose.pinch;
    const straightIndex = fingerPoints(FINGERS[0], 0);
    thumb = PINCH_CLOSED_THUMB.map((closed, joint) => mix(closed, THUMB_OUT[joint], opening));
    index = PINCH_CLOSED_INDEX.map((closed, joint) => mix(closed, straightIndex[joint], opening));
  }

  return [
    WRIST,
    ...thumb,
    ...index,
    ...fingerPoints(FINGERS[1], pose.middle),
    ...fingerPoints(FINGERS[2], pose.ring),
    ...fingerPoints(FINGERS[3], pose.pinky),
  ];
}

/** Returns the 21 landmarks of a simulated hand, in the order used by MediaPipe. */
export function makeHand(pose: HandPose, placement: HandPlacement): Landmark[] {
  const size = placement.size ?? 0.2;
  const aspectRatio = placement.aspectRatio ?? TEST_ASPECT_RATIO;
  const roll = radians(placement.rollDegrees ?? 0);
  const yaw = radians(placement.yawDegrees ?? 0);
  const pitch = radians(placement.pitchDegrees ?? 0);

  return handPoints(pose).map(([u, v, w]) => {
    // The model is a right hand seen by the camera. A left hand is its mirror image.
    const side = placement.leftHand ? -u : u;

    const yawedU = side * Math.cos(yaw) + w * Math.sin(yaw);
    const yawedW = -side * Math.sin(yaw) + w * Math.cos(yaw);

    const pitchedV = v * Math.cos(pitch) - yawedW * Math.sin(pitch);
    const pitchedW = v * Math.sin(pitch) + yawedW * Math.cos(pitch);

    const rolledU = yawedU * Math.cos(roll) - pitchedV * Math.sin(roll);
    const rolledV = yawedU * Math.sin(roll) + pitchedV * Math.cos(roll);

    return {
      x: placement.x + (rolledU * size) / aspectRatio,
      y: placement.y - rolledV * size,
      z: (-pitchedW * size) / aspectRatio,
    };
  });
}
