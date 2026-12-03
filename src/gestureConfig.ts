/**
 * Gesture thresholds and timing parameters.
 *
 * This is the one place to adjust how gestures are recognised.
 *
 * These are starting values chosen by reasoning about hand proportions.
 * They have NOT been validated in real cooking conditions.
 *
 * Units used below:
 * - "hand sizes": a length divided by the size of the detected palm, so the
 *   value stays the same when the hand moves closer to or away from the camera.
 * - "Ms": milliseconds.
 */
export const GESTURE_CONFIG = {
  /** How one video frame is turned into finger states and a hand posture. */
  posture: {
    /** Hands smaller than this fraction of the image height are ignored as too far away to read reliably. */
    minHandSizeInImageHeights: 0.05,
    /** Palm length divided by palm width, used so a tilted hand keeps roughly the same measured size. */
    palmLengthToWidthRatio: 1.3,
    /**
     * Reach = (wrist to fingertip) / (wrist to middle knuckle of that finger).
     * A straight finger reaches about 1.3; a curled finger falls below 1.
     */
    fingerExtendedMinReach: 1.15,
    fingerFoldedMaxReach: 1.02,
    /**
     * Straightness = (knuckle to fingertip in a straight line) / (the same path along the joints).
     * A straight finger is close to 1; a curled finger is clearly lower.
     */
    fingerExtendedMinStraightness: 0.88,
    fingerFoldedMaxStraightness: 0.72,
  },

  /** Rules shared by every gesture. */
  general: {
    /** A gesture in progress survives this long without its posture (blur, one bad frame) before it is cancelled. */
    postureGraceMs: 120,
    /** After a page turn or a zoom reset, the posture must be gone for this long before the same gesture can start again. */
    gestureEndMs: 250,
  },

  /** Open palm, swipe left or right: next or previous pair of pages. */
  swipe: {
    /** The open palm must first stay within `stillRadius` for this long. A hand that is already moving cannot swipe. */
    armMs: 200,
    /** How far the palm may wander while still counting as "held still" (hand sizes). */
    stillRadius: 0.3,
    /** Horizontal distance the palm must travel from its resting position (hand sizes). */
    minDistance: 1.2,
    /** The swipe must cover that distance within this time after leaving the resting position. */
    maxDurationMs: 600,
    /** The movement must be seen on at least this many video frames. A one-frame jump is a tracking glitch, not a swipe. */
    minMovingFrames: 2,
    /** Vertical travel allowed, as a fraction of the horizontal travel. Keeps diagonal movements out. */
    maxVerticalRatio: 0.6,
    /** No new swipe can start for this long after a page turn. */
    cooldownMs: 700,
  },
};

export type GestureConfig = typeof GESTURE_CONFIG;
