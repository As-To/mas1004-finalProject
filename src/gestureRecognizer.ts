/**
 * Turns hand landmarks over time into gesture actions.
 *
 * The recogniser receives the landmarks of one hand for each video frame and
 * returns the actions recognised on that frame, usually none. It knows nothing
 * about the PDF, the page layout or the interface.
 *
 * Tests feed it simulated landmark sequences, so no webcam is needed.
 */
import { GESTURE_CONFIG, type GestureConfig } from './gestureConfig';
import {
  measureHand,
  type FingerName,
  type FingerState,
  type HandMeasurements,
  type Landmark,
  type Point,
  type Posture,
} from './handPosture';

export type GestureAction = { type: 'next-pages' } | { type: 'previous-pages' };

/** What the recogniser saw on the last frame. Shown only in debug mode. */
export type GestureDebugInfo = {
  posture: Posture | 'no-hand';
  fingers: Record<FingerName, FingerState> | null;
  /** What the recogniser is doing or waiting for, in plain words. */
  status: string;
};

export type GestureUpdate = {
  actions: GestureAction[];
  debug: GestureDebugInfo;
};

/** A posture that can start a gesture. */
type GesturePosture = Exclude<Posture, 'unknown'>;

type SwipeProgress =
  | { phase: 'steadying'; restPoint: Point; restSinceMs: number }
  | { phase: 'armed'; origin: Point; originHandSize: number; lastStillMs: number }
  | { phase: 'moving'; origin: Point; originHandSize: number; moveStartMs: number; movingFrames: number };

const DEFAULT_ASPECT_RATIO = 4 / 3;

function distance(first: Point, second: Point): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

export class GestureRecognizer {
  /** The posture of the gesture in progress and when it was last seen. */
  private current: { posture: GesturePosture; lastSeenMs: number } | null = null;
  private swipe: SwipeProgress | null = null;
  private swipeCooldownUntilMs = Number.NEGATIVE_INFINITY;
  /**
   * Set after a one-off action (a page turn). The same gesture cannot start
   * again until its posture has been gone for `gestureEndMs`.
   */
  private waitingForEnd: { posture: GesturePosture; lastSeenMs: number } | null = null;
  private status = 'no hand';

  constructor(private readonly config: GestureConfig = GESTURE_CONFIG) {}

  /**
   * Forgets everything: gestures in progress, cooldowns and waiting states.
   * Call it when the camera is disabled or the document is closed or replaced.
   */
  reset(): void {
    this.current = null;
    this.swipe = null;
    this.swipeCooldownUntilMs = Number.NEGATIVE_INFINITY;
    this.waitingForEnd = null;
    this.status = 'no hand';
  }

  /**
   * Processes one video frame.
   *
   * @param landmarks The 21 landmarks of the detected hand, or null when no hand is detected.
   * @param timestampMs Time of the frame. Only differences between frames matter.
   * @param aspectRatio Width of the camera image divided by its height.
   */
  update(
    landmarks: readonly Landmark[] | null | undefined,
    timestampMs: number,
    aspectRatio: number = DEFAULT_ASPECT_RATIO,
  ): GestureUpdate {
    const hand = measureHand(landmarks, aspectRatio, this.config.posture);
    const rawPosture: Posture | 'no-hand' = hand ? hand.posture : 'no-hand';
    this.updateWaitingForEnd(rawPosture, timestampMs);

    if (!hand) {
      // Losing the hand cancels any unfinished gesture and never produces an action.
      this.cancelGestureInProgress();
      this.status = 'no hand';
      return { actions: [], debug: { posture: 'no-hand', fingers: null, status: this.status } };
    }

    const actions: GestureAction[] = [];
    const postureIsCurrent = this.followPosture(hand.posture, timestampMs);

    if (!this.current) {
      this.status = 'no gesture posture';
    } else if (!postureIsCurrent) {
      this.status = `${this.current.posture}: posture unclear, waiting`;
    } else if (this.current.posture === 'open-palm') {
      const action = this.updateSwipe(hand, timestampMs);
      if (action) actions.push(action);
    }

    return { actions, debug: { posture: hand.posture, fingers: hand.fingers, status: this.status } };
  }

  /**
   * Keeps track of which gesture posture is in progress.
   *
   * A gesture in progress survives a few frames without its posture, because
   * fast movement blurs the image. Those frames are ignored: they never
   * produce an action. Returns true when this frame shows the current posture.
   */
  private followPosture(posture: Posture, timestampMs: number): boolean {
    if (this.current && posture === this.current.posture) {
      this.current.lastSeenMs = timestampMs;
      return true;
    }

    if (this.current && timestampMs - this.current.lastSeenMs <= this.config.general.postureGraceMs) {
      return false;
    }

    this.cancelGestureInProgress();
    if (posture === 'unknown') return false;

    this.current = { posture, lastSeenMs: timestampMs };
    return true;
  }

  private cancelGestureInProgress(): void {
    this.current = null;
    this.swipe = null;
  }

  private updateWaitingForEnd(rawPosture: Posture | 'no-hand', timestampMs: number): void {
    if (!this.waitingForEnd) return;

    if (rawPosture === this.waitingForEnd.posture) {
      this.waitingForEnd.lastSeenMs = timestampMs;
    } else if (timestampMs - this.waitingForEnd.lastSeenMs >= this.config.general.gestureEndMs) {
      this.waitingForEnd = null;
    }
  }

  /**
   * Open palm, then a clear horizontal movement.
   *
   * 1. steadying: the open palm must first be held still.
   * 2. armed: the palm is resting; its position is the start of the swipe.
   * 3. moving: the palm left its resting position and must travel far enough,
   *    mostly sideways, within a short time.
   *
   * After a page turn, the open palm must disappear before another swipe is accepted.
   */
  private updateSwipe(hand: HandMeasurements, timestampMs: number): GestureAction | null {
    const config = this.config.swipe;

    if (this.waitingForEnd?.posture === 'open-palm') {
      this.swipe = null;
      this.status = 'swipe: done, lower or close the hand before the next swipe';
      return null;
    }
    if (timestampMs < this.swipeCooldownUntilMs) {
      this.swipe = null;
      this.status = 'swipe: cooldown';
      return null;
    }

    if (!this.swipe) {
      this.swipe = { phase: 'steadying', restPoint: hand.palmCenter, restSinceMs: timestampMs };
      this.status = 'swipe: hold the open palm still';
      return null;
    }

    if (this.swipe.phase === 'steadying') {
      const wandered = distance(hand.palmCenter, this.swipe.restPoint) / hand.handSize;
      if (wandered > config.stillRadius) {
        this.swipe = { phase: 'steadying', restPoint: hand.palmCenter, restSinceMs: timestampMs };
        this.status = 'swipe: hold the open palm still';
      } else if (timestampMs - this.swipe.restSinceMs >= config.armMs) {
        this.swipe = {
          phase: 'armed',
          origin: this.swipe.restPoint,
          originHandSize: hand.handSize,
          lastStillMs: timestampMs,
        };
        this.status = 'swipe: ready, swipe left or right';
      } else {
        this.status = 'swipe: hold the open palm still';
      }
      return null;
    }

    const { origin, originHandSize } = this.swipe;
    const horizontal = (hand.palmCenter.x - origin.x) / originHandSize;
    const vertical = (hand.palmCenter.y - origin.y) / originHandSize;

    if (Math.hypot(horizontal, vertical) <= config.stillRadius) {
      this.swipe = { phase: 'armed', origin, originHandSize, lastStillMs: timestampMs };
      this.status = 'swipe: ready, swipe left or right';
      return null;
    }

    const moving: Extract<SwipeProgress, { phase: 'moving' }> =
      this.swipe.phase === 'moving'
        ? { ...this.swipe, movingFrames: this.swipe.movingFrames + 1 }
        : { phase: 'moving', origin, originHandSize, moveStartMs: this.swipe.lastStillMs, movingFrames: 1 };
    this.swipe = moving;

    if (timestampMs - moving.moveStartMs > config.maxDurationMs) {
      // Too slow to be a swipe. The palm has to rest again before the next attempt.
      this.swipe = { phase: 'steadying', restPoint: hand.palmCenter, restSinceMs: timestampMs };
      this.status = 'swipe: too slow, hold the open palm still';
      return null;
    }

    const farEnough = Math.abs(horizontal) >= config.minDistance;
    const sidewaysEnough = Math.abs(vertical) <= config.maxVerticalRatio * Math.abs(horizontal);
    const seenOverSeveralFrames = moving.movingFrames >= config.minMovingFrames;
    if (!(farEnough && sidewaysEnough && seenOverSeveralFrames)) {
      this.status = 'swipe: moving';
      return null;
    }

    this.swipe = null;
    this.swipeCooldownUntilMs = timestampMs + config.cooldownMs;
    this.waitingForEnd = { posture: 'open-palm', lastSeenMs: timestampMs };

    const action = swipeAction(horizontal);
    this.status = `swipe: recognised ${action.type}`;
    return action;
  }
}

/**
 * The camera image is not mirrored: x grows towards the student's left.
 * (The preview is mirrored on screen, so there the hand also moves left.)
 *
 * A swipe to the student's left shows the next pair of pages.
 * A swipe to the student's right shows the previous pair.
 */
function swipeAction(horizontalTravelInCameraImage: number): GestureAction {
  return horizontalTravelInCameraImage > 0 ? { type: 'next-pages' } : { type: 'previous-pages' };
}
