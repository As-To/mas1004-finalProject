/**
 * Reads one frame of hand landmarks: hand size, palm position, finger states
 * and the hand posture.
 *
 * This module looks at a single frame only. Movement over time is handled by
 * the gesture recogniser.
 */
import { GESTURE_CONFIG } from './gestureConfig';

/** One of the 21 MediaPipe hand landmarks, in normalised image coordinates (0 to 1). */
export type Landmark = { x: number; y: number; z?: number };

/** A point in image space where one unit is the image height in both directions. */
export type Point = { x: number; y: number };

export type FingerName = 'index' | 'middle' | 'ring' | 'pinky';
export type FingerState = 'extended' | 'folded' | 'unclear';
export type Posture = 'open-palm' | 'unknown';

export type HandMeasurements = {
  /** Size of the palm, in image heights. */
  handSize: number;
  /** Centre of the palm, in image heights. */
  palmCenter: Point;
  fingers: Record<FingerName, FingerState>;
  posture: Posture;
};

export const LANDMARK_COUNT = 21;

const WRIST = 0;
const INDEX_KNUCKLE = 5;
const MIDDLE_KNUCKLE = 9;
const RING_KNUCKLE = 13;
const PINKY_KNUCKLE = 17;

/** Landmark indices of each finger, from the knuckle to the fingertip. */
const FINGER_JOINTS: Record<FingerName, readonly [number, number, number, number]> = {
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20],
};

type PostureConfig = typeof GESTURE_CONFIG.posture;

function distance(first: Point, second: Point): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

/**
 * Landmarks are normalised by the image width and height separately, so a
 * distance measured on them directly would change with the direction of
 * movement. Scaling x by the aspect ratio gives the same unit in both directions.
 */
function toImagePoints(landmarks: readonly Landmark[], aspectRatio: number): Point[] {
  return landmarks.map((landmark) => ({ x: landmark.x * aspectRatio, y: landmark.y }));
}

function classifyFinger(points: readonly Point[], finger: FingerName, config: PostureConfig): FingerState {
  const [knuckle, middleJoint, lastJoint, tip] = FINGER_JOINTS[finger].map((index) => points[index]);
  const wrist = points[WRIST];

  const wristToMiddleJoint = distance(wrist, middleJoint);
  const pathLength = distance(knuckle, middleJoint) + distance(middleJoint, lastJoint) + distance(lastJoint, tip);
  if (wristToMiddleJoint === 0 || pathLength === 0) return 'unclear';

  const reach = distance(wrist, tip) / wristToMiddleJoint;
  const straightness = distance(knuckle, tip) / pathLength;

  if (reach >= config.fingerExtendedMinReach && straightness >= config.fingerExtendedMinStraightness) {
    return 'extended';
  }
  if (reach <= config.fingerFoldedMaxReach || straightness <= config.fingerFoldedMaxStraightness) {
    return 'folded';
  }
  return 'unclear';
}

function classifyPosture(fingers: Record<FingerName, FingerState>): Posture {
  const { index, middle, ring, pinky } = fingers;

  if (index === 'extended' && middle === 'extended' && ring === 'extended' && pinky === 'extended') {
    return 'open-palm';
  }
  return 'unknown';
}

/**
 * Measures one detected hand. Returns null when the landmarks cannot be
 * used: missing points, invalid numbers or a hand too small to read.
 */
export function measureHand(
  landmarks: readonly Landmark[] | null | undefined,
  aspectRatio: number,
  config: PostureConfig = GESTURE_CONFIG.posture,
): HandMeasurements | null {
  if (!landmarks || landmarks.length < LANDMARK_COUNT) return null;
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) return null;
  for (const landmark of landmarks) {
    if (!Number.isFinite(landmark.x) || !Number.isFinite(landmark.y)) return null;
  }

  const points = toImagePoints(landmarks, aspectRatio);
  const palmLength = distance(points[WRIST], points[MIDDLE_KNUCKLE]);
  const palmWidth = distance(points[INDEX_KNUCKLE], points[PINKY_KNUCKLE]);
  const handSize = Math.max(palmLength, palmWidth * config.palmLengthToWidthRatio);
  if (handSize < config.minHandSizeInImageHeights) return null;

  const palmPoints = [WRIST, INDEX_KNUCKLE, MIDDLE_KNUCKLE, RING_KNUCKLE, PINKY_KNUCKLE].map((index) => points[index]);
  const palmCenter = {
    x: palmPoints.reduce((sum, point) => sum + point.x, 0) / palmPoints.length,
    y: palmPoints.reduce((sum, point) => sum + point.y, 0) / palmPoints.length,
  };

  const fingers: Record<FingerName, FingerState> = {
    index: classifyFinger(points, 'index', config),
    middle: classifyFinger(points, 'middle', config),
    ring: classifyFinger(points, 'ring', config),
    pinky: classifyFinger(points, 'pinky', config),
  };

  return { handSize, palmCenter, fingers, posture: classifyPosture(fingers) };
}
