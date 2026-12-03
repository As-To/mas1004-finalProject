// Turns the 21 MediaPipe hand landmarks of one frame into the numbers the
// posture classifier reads. Position in the image, distance from the camera,
// tilt of the hand and the camera's aspect ratio are removed, so only the
// shape of the hand is left.

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export const LANDMARK_COUNT = 21;
const WRIST = 0;
const MIDDLE_FINGER_BASE = 9;

/** Landmarks 1–20, three numbers each. The wrist is always at zero, so it is left out. */
export const FEATURE_COUNT = (LANDMARK_COUNT - 1) * 3;

const MIN_HAND_SIZE = 1e-6;

/**
 * @param landmarks MediaPipe normalised landmarks: x and z are fractions of the
 *   image width, y is a fraction of the image height.
 * @returns the features, or null if the hand has no measurable size.
 */
export function landmarksToFeatures(
  landmarks: readonly Point3[],
  imageWidth: number,
  imageHeight: number,
): number[] | null {
  if (landmarks.length !== LANDMARK_COUNT) {
    throw new Error(`Expected ${LANDMARK_COUNT} landmarks, received ${landmarks.length}.`);
  }

  // Use the same unit (image heights) on every axis.
  const aspect = imageWidth / imageHeight;
  const wrist = landmarks[WRIST];
  const relative = landmarks.map((point) => ({
    x: (point.x - wrist.x) * aspect,
    y: point.y - wrist.y,
    z: (point.z - wrist.z) * aspect,
  }));

  // Hand size: wrist to the base of the middle finger.
  const base = relative[MIDDLE_FINGER_BASE];
  const handSize = Math.hypot(base.x, base.y, base.z);
  const flatLength = Math.hypot(base.x, base.y);
  if (handSize < MIN_HAND_SIZE || flatLength < MIN_HAND_SIZE) return null;

  // Rotate in the image plane so the wrist → middle-finger direction points up (−y).
  const ux = base.x / flatLength;
  const uy = base.y / flatLength;
  const cos = -uy;
  const sin = -ux;

  const features: number[] = [];
  for (let index = 1; index < LANDMARK_COUNT; index += 1) {
    const point = relative[index];
    features.push(
      (cos * point.x - sin * point.y) / handSize,
      (sin * point.x + cos * point.y) / handSize,
      point.z / handSize,
    );
  }
  return features;
}

/** The features of the same hand seen in a mirror: a left hand becomes a right hand. */
export function mirrorFeatures(features: readonly number[]): number[] {
  return features.map((value, index) => (index % 3 === 0 ? -value : value));
}
