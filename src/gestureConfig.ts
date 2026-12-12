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
    /**
     * Thumb reach = (thumb tip to index knuckle), in hand sizes.
     * A thumb folded over the fingers stays near 0.2; a stretched thumb is near 0.7.
     * Between the two values the thumb is "unclear" and no posture needing it is recognised.
     */
    thumbTuckedMaxReach: 0.4,
    thumbOutMinReach: 0.5,
    /** Thumb tip and index fingertip closer than this count as touching (hand sizes). */
    pinchClosedMaxDistance: 0.5,
    /** Touching fingertips must be at least this far from the index knuckle, otherwise it is a fist (hand sizes). */
    pinchMinReach: 0.4,
  },

  /** Rules shared by every gesture. */
  general: {
    /** A gesture in progress survives this long without its posture (blur, one bad frame) before it is cancelled. */
    postureGraceMs: 120,
    /**
     * A gesture has ended once its posture has been gone for this long.
     * Until then a page turn or a zoom reset cannot happen again, and a zoom keeps its direction.
     */
    gestureEndMs: 250,
    /**
     * A hand cannot really move faster than this (hand sizes per second; a fast swipe is about 15).
     * A faster "movement" means the detection jumped, for example from one hand to the other,
     * and the gesture in progress is cancelled.
     */
    maxHandSpeed: 30,
    /** If no video frame arrives for this long, the gesture in progress is cancelled: what happened meanwhile is unknown. */
    maxFrameGapMs: 400,
  },

  /** Open palm, swipe left or right: next or previous pair of pages. */
  swipe: {
    /** The open palm must first stay within `stillRadius` for this long. A hand that is already moving cannot swipe. */
    armMs: 200,
    /** How far the palm may wander while still counting as "held still" (hand sizes). */
    stillRadius: 0.3,
    /**
     * While it is held still, the open hand must be raised: fingers pointing up, give or take this angle.
     * An open hand reaching in sideways or resting with the fingers down cannot start a swipe.
     * The hand may lean further once the swipe has started.
     */
    maxTiltDegrees: 60,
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

  /** Thumb and index finger moving apart or together: zoom in or out, one step at a time. */
  zoom: {
    /** Zoom tolerates this long of a temporary posture fluctuation. */
    postureGraceMs: 180,
    /** The zoom posture must first be held this long with the fingers not moving. */
    steadyMs: 250,
    /** How much the distance between the fingertips may change while still counting as "not moving" (hand sizes). */
    steadyTolerance: 0.12,
    /** Exponential smoothing applied to the measured pinch distance. */
    distanceSmoothing: 0.45,
    /** Change in distance between the fingertips needed for the first zoom step (hand sizes). */
    firstStepDistance: 0.25,
    /** Change needed for each further zoom step in the same direction (hand sizes). */
    stepDistance: 0.15,
    /** Number of consecutive frames required before a distance threshold acts. */
    confirmationFrames: 2,
    /** Holding the fingers this far apart releases the current zoom gesture. */
    releaseDistance: 0.95,
    /** The release distance must be held this long before the gesture is re-armed. */
    releaseHoldMs: 250,
  },

  /** Raised index finger, moving the hand: move around the zoomed document. */
  move: {
    /** The pointing posture must be held this long before the hand moves the document. */
    startMs: 150,
    /** Hand movements smaller than this are ignored, so a trembling hand does not shake the page (hand sizes). */
    deadZone: 0.04,
    /** Share of each new hand position taken into account, from 0 to 1. Lower is smoother but slower to follow. */
    smoothing: 0.5,
    /** How far the document moves: fraction of the visible reading area per hand size of hand movement. */
    visibleAreasPerHandSize: 0.6,
  },

  /** V sign held still: reset the zoom. */
  resetZoom: {
    /** How long the V sign must be held. */
    holdMs: 600,
  },
};

export type GestureConfig = typeof GESTURE_CONFIG;
