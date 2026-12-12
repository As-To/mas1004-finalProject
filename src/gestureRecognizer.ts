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
  type ThumbState,
} from './handPosture';
import type { ReaderAction } from './reader';

/** Gestures produce reader actions: every one except going to a page number. */
export type GestureAction = Exclude<ReaderAction, { type: 'go-to-page' }>;

/** What the recogniser saw on the last frame. Shown only in debug mode. */
export type GestureDebugInfo = {
  posture: Posture | 'no-hand';
  fingers: Record<FingerName, FingerState> | null;
  thumb: ThumbState | null;
  /** Distance between the thumb tip and the index fingertip, in hand sizes. */
  pinchDistance: number | null;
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

type ZoomDirection = 1 | -1;

type ZoomProgress =
  | {
      phase: 'steadying';
      steadyDistance: number;
      steadySinceMs: number;
      releaseSinceMs: number | null;
      confirmationDirection: ZoomDirection | null;
      confirmationFrames: number;
    }
  | {
      phase: 'tracking';
      anchor: number;
      previousDistance: number;
      releaseSinceMs: number | null;
      confirmationDirection: ZoomDirection | null;
      confirmationFrames: number;
    };

type MoveProgress = {
  /** Smoothed position of the palm, in image heights. */
  position: Point;
  /** Where the palm was when the document last moved. */
  reference: Point;
};

const DEFAULT_ASPECT_RATIO = 4 / 3;

function distance(first: Point, second: Point): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

export class GestureRecognizer {
  /** The posture of the gesture in progress, when it started and when it was last seen. */
  private current: { posture: GesturePosture; sinceMs: number; lastSeenMs: number } | null = null;

  private swipe: SwipeProgress | null = null;
  private swipeCooldownUntilMs = Number.NEGATIVE_INFINITY;
  private zoom: ZoomProgress | null = null;
  /**
   * Once a zoom gesture has zoomed in one direction it keeps that direction
   * until the gesture has ended. Relaxing the fingers afterwards does not undo the zoom.
   */
  private zoomDirection: ZoomDirection | null = null;
  private smoothedPinchDistance: number | null = null;
  private move: MoveProgress | null = null;

  /**
   * Postures whose gesture has to end before it can act again, with the last
   * time each one was seen. A gesture has ended once its posture has been
   * gone for `gestureEndMs`.
   */
  private readonly waitingForEnd = new Map<GesturePosture, number>();
  /** Where the hand was on the previous frame, to notice impossible jumps and missing frames. */
  private previousFrame: { timestampMs: number; palmCenter: Point | null } | null = null;
  private status = 'no hand';

  constructor(private readonly config: GestureConfig = GESTURE_CONFIG) {}

  /**
   * Forgets everything: gestures in progress, cooldowns and waiting states.
   * Call it when the camera is disabled or the document is closed or replaced.
   */
  reset(): void {
    this.cancelGestureInProgress();
    this.swipeCooldownUntilMs = Number.NEGATIVE_INFINITY;
    this.zoomDirection = null;
    this.smoothedPinchDistance = null;
    this.waitingForEnd.clear();
    this.previousFrame = null;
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
    if (this.handPositionIsUnreliable(hand, timestampMs)) this.cancelGestureInProgress();
    this.previousFrame = { timestampMs, palmCenter: hand ? hand.palmCenter : null };
    this.updateWaitingForEnd(hand ? hand.posture : null, timestampMs);

    if (!hand) {
      // Losing the hand cancels any unfinished gesture and never produces an action.
      this.cancelGestureInProgress();
      this.status = 'no hand';
      return {
        actions: [],
        debug: { posture: 'no-hand', fingers: null, thumb: null, pinchDistance: null, status: this.status },
      };
    }

    const actions: GestureAction[] = [];
    const postureIsCurrent = this.followPosture(hand.posture, timestampMs);

    if (!this.current) {
      this.status = 'no gesture posture';
    } else if (!postureIsCurrent) {
      this.status = `waiting for the ${this.current.posture} posture to come back`;
    } else {
      let action: GestureAction | null;
      switch (this.current.posture) {
        case 'open-palm':
          action = this.updateSwipe(hand, timestampMs);
          break;
        case 'pinch':
          action = this.updateZoom(hand, timestampMs);
          break;
        case 'pointing':
          action = this.updateMove(hand, timestampMs, this.current.sinceMs);
          break;
        case 'v-sign':
          action = this.updateResetZoom(timestampMs, this.current.sinceMs);
          break;
      }
      if (action) actions.push(action);
    }

    return {
      actions,
      debug: {
        posture: hand.posture,
        fingers: hand.fingers,
        thumb: hand.thumb,
        pinchDistance: hand.pinchDistance,
        status: this.status,
      },
    };
  }

  /**
   * A gesture needs an unbroken view of one hand. It cannot continue when the
   * video frames stopped for a while, when time went backwards, or when the
   * detected hand moved faster than a hand can, which happens when the
   * detection jumps from one hand to the other.
   */
  private handPositionIsUnreliable(hand: HandMeasurements | null, timestampMs: number): boolean {
    if (!this.previousFrame) return false;

    const elapsedMs = timestampMs - this.previousFrame.timestampMs;
    if (elapsedMs <= 0 || elapsedMs > this.config.general.maxFrameGapMs) return true;
    if (!hand || !this.previousFrame.palmCenter) return false;

    const travelled = distance(hand.palmCenter, this.previousFrame.palmCenter) / hand.handSize;
    return travelled / (elapsedMs / 1000) > this.config.general.maxHandSpeed;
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

    const graceMs = this.current?.posture === 'pinch'
      ? this.config.zoom.postureGraceMs
      : this.config.general.postureGraceMs;
    if (this.current && timestampMs - this.current.lastSeenMs <= graceMs) {
      return false;
    }

    this.cancelGestureInProgress();
    if (posture === 'unknown') return false;

    this.current = { posture, sinceMs: timestampMs, lastSeenMs: timestampMs };
    return true;
  }

  private cancelGestureInProgress(): void {
    this.current = null;
    this.swipe = null;
    this.zoom = null;
    this.move = null;
    this.smoothedPinchDistance = null;
  }

  private updateWaitingForEnd(posture: Posture | null, timestampMs: number): void {
    for (const [waitingPosture, lastSeenMs] of this.waitingForEnd) {
      if (posture === waitingPosture) {
        this.waitingForEnd.set(waitingPosture, timestampMs);
      } else if (timestampMs - lastSeenMs >= this.config.general.gestureEndMs) {
        this.waitingForEnd.delete(waitingPosture);
        if (waitingPosture === 'pinch') this.zoomDirection = null;
      }
    }
  }

  /**
   * Open palm, then a clear horizontal movement.
   *
   * 1. steadying: the open palm must first be held still, raised with the fingers up.
   * 2. armed: the palm is resting; its position is the start of the swipe.
   * 3. moving: the palm left its resting position and must travel far enough,
   *    mostly sideways, within a short time.
   *
   * After a page turn, the open palm must disappear before another swipe is accepted.
   */
  private updateSwipe(hand: HandMeasurements, timestampMs: number): GestureAction | null {
    const config = this.config.swipe;

    if (this.waitingForEnd.has('open-palm')) {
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
      this.status =
        hand.tiltDegrees > config.maxTiltDegrees
          ? 'swipe: raise the open hand, fingers up'
          : 'swipe: hold the open palm still';
      return null;
    }

    if (this.swipe.phase === 'steadying') {
      const wandered = distance(hand.palmCenter, this.swipe.restPoint) / hand.handSize;
      if (hand.tiltDegrees > config.maxTiltDegrees) {
        this.swipe = { phase: 'steadying', restPoint: hand.palmCenter, restSinceMs: timestampMs };
        this.status = 'swipe: raise the open hand, fingers up';
      } else if (wandered > config.stillRadius) {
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
    this.waitingForEnd.set('open-palm', timestampMs);

    const action = swipeAction(horizontal);
    this.status = `swipe: recognised ${action.type}`;
    return action;
  }

  /**
   * Thumb and index finger moving apart (zoom in) or together (zoom out).
   *
   * 1. steadying: the zoom posture must first be held with the fingers not moving.
   *    The distance between the fingertips at that moment is the starting point.
   * 2. tracking: every time the distance has changed by one more step, one
   *    zoom step is produced.
   *
   * The distance is measured in hand sizes, so moving the hand towards the
   * camera does not zoom. A change must be seen on two frames in a row, so a
   * one-frame error does not zoom. One gesture zooms in one direction only.
   */
  private updateZoom(hand: HandMeasurements, timestampMs: number): GestureAction | null {
    const config = this.config.zoom;
    const pinchDistance = this.smoothedPinchDistance === null
      ? (this.smoothedPinchDistance = hand.pinchDistance)
      : (this.smoothedPinchDistance += (hand.pinchDistance - this.smoothedPinchDistance) * config.distanceSmoothing);

    if (!this.zoom) {
      this.zoom = {
        phase: 'steadying',
        steadyDistance: pinchDistance,
        steadySinceMs: timestampMs,
        releaseSinceMs: null,
        confirmationDirection: null,
        confirmationFrames: 0,
      };
      this.status = 'zoom: hold thumb and index finger steady';
      return null;
    }

    if (this.zoom.phase === 'steadying') {
      if (Math.abs(pinchDistance - this.zoom.steadyDistance) > config.steadyTolerance) {
        this.zoom = {
          phase: 'steadying',
          steadyDistance: pinchDistance,
          steadySinceMs: timestampMs,
          releaseSinceMs: null,
          confirmationDirection: null,
          confirmationFrames: 0,
        };
        this.status = 'zoom: hold thumb and index finger steady';
      } else if (timestampMs - this.zoom.steadySinceMs >= config.steadyMs) {
        this.zoom = {
          phase: 'tracking',
          anchor: pinchDistance,
          previousDistance: pinchDistance,
          releaseSinceMs: null,
          confirmationDirection: null,
          confirmationFrames: 0,
        };
        this.status = this.zoomReadyStatus();
      } else {
        this.status = 'zoom: hold thumb and index finger steady';
      }
      return null;
    }

    if (pinchDistance >= config.releaseDistance) {
      const releaseSinceMs = this.zoom.releaseSinceMs ?? timestampMs;
      this.zoom.releaseSinceMs = releaseSinceMs;
      if (timestampMs - releaseSinceMs >= config.releaseHoldMs) {
        this.cancelGestureInProgress();
        this.zoomDirection = null;
        this.waitingForEnd.delete('pinch');
        this.status = 'zoom: released, hold the pinch posture to start again';
        return null;
      }
    } else {
      this.zoom.releaseSinceMs = null;
    }

    // Use the smaller of the last two changes, so a single wrong frame cannot zoom.
    const opened = Math.min(pinchDistance, this.zoom.previousDistance) - this.zoom.anchor;
    const closed = this.zoom.anchor - Math.max(pinchDistance, this.zoom.previousDistance);
    this.zoom.previousDistance = pinchDistance;

    const needed = this.zoomDirection === null ? config.firstStepDistance : config.stepDistance;
    let direction: ZoomDirection | null = null;
    if (opened >= needed) direction = 1;
    else if (closed >= needed) direction = -1;

    if (direction === null) {
      this.zoom.confirmationDirection = null;
      this.zoom.confirmationFrames = 0;
      this.status = this.zoomReadyStatus();
      return null;
    }

    if (this.zoom.confirmationDirection === direction) this.zoom.confirmationFrames += 1;
    else {
      this.zoom.confirmationDirection = direction;
      this.zoom.confirmationFrames = 1;
    }
    if (this.zoom.confirmationFrames < config.confirmationFrames) {
      this.status = `zoom: confirming ${direction === 1 ? 'zoom-in' : 'zoom-out'}`;
      return null;
    }

    this.zoom.anchor += direction * needed;
    this.zoomDirection = direction;
    this.zoom.confirmationDirection = null;
    this.zoom.confirmationFrames = 0;
    this.waitingForEnd.set('pinch', timestampMs);

    const action: GestureAction = direction === 1 ? { type: 'zoom-in' } : { type: 'zoom-out' };
    this.status = `zoom: recognised ${action.type}`;
    return action;
  }

  private zoomReadyStatus(): string {
    if (this.zoomDirection === 1) return 'zoom: zooming in, release the posture to finish';
    if (this.zoomDirection === -1) return 'zoom: zooming out, release the posture to finish';
    return 'zoom: ready, move thumb and index finger apart or together';
  }

  /**
   * Raised index finger: the document follows the movement of the hand.
   *
   * The movement of the palm is smoothed, and movements smaller than the dead
   * zone are ignored. The movement stops as soon as the pointing posture is lost.
   */
  private updateMove(hand: HandMeasurements, timestampMs: number, postureSinceMs: number): GestureAction | null {
    const config = this.config.move;

    if (timestampMs - postureSinceMs < config.startMs) {
      this.move = null;
      this.status = 'move: hold the raised index finger';
      return null;
    }

    if (!this.move) {
      this.move = { position: hand.palmCenter, reference: hand.palmCenter };
      this.status = 'move: following the hand';
      return null;
    }

    const position = {
      x: this.move.position.x + (hand.palmCenter.x - this.move.position.x) * config.smoothing,
      y: this.move.position.y + (hand.palmCenter.y - this.move.position.y) * config.smoothing,
    };
    this.move.position = position;
    this.status = 'move: following the hand';

    const horizontal = (position.x - this.move.reference.x) / hand.handSize;
    const vertical = (position.y - this.move.reference.y) / hand.handSize;
    if (Math.hypot(horizontal, vertical) < config.deadZone) return null;

    this.move.reference = position;
    return moveAction(horizontal, vertical, config.visibleAreasPerHandSize);
  }

  /**
   * V sign held for a moment: reset the zoom, once.
   * The V sign has to disappear before it can reset the zoom again.
   */
  private updateResetZoom(timestampMs: number, postureSinceMs: number): GestureAction | null {
    if (this.waitingForEnd.has('v-sign')) {
      this.status = 'reset: done, release the V sign';
      return null;
    }

    const heldMs = timestampMs - postureSinceMs;
    if (heldMs < this.config.resetZoom.holdMs) {
      this.status = `reset: hold the V sign (${Math.round(heldMs)} of ${this.config.resetZoom.holdMs} ms)`;
      return null;
    }

    this.waitingForEnd.set('v-sign', timestampMs);
    this.status = 'reset: recognised reset-zoom';
    return { type: 'reset-zoom' };
  }
}

/*
 * The camera image is not mirrored: x grows towards the student's left.
 * The preview is mirrored on screen, so there the hand moves the same way
 * as the student's hand, like in a mirror.
 */

/**
 * A swipe to the student's left shows the next pair of pages.
 * A swipe to the student's right shows the previous pair.
 */
function swipeAction(horizontalTravelInCameraImage: number): GestureAction {
  return horizontalTravelInCameraImage > 0 ? { type: 'next-pages' } : { type: 'previous-pages' };
}

/**
 * The view follows the hand: moving the hand to the student's right shows
 * what is further right in the document, moving it down shows what is further down.
 */
function moveAction(
  horizontalTravelInCameraImage: number,
  verticalTravelInCameraImage: number,
  visibleAreasPerHandSize: number,
): GestureAction {
  return {
    type: 'move',
    dx: -horizontalTravelInCameraImage * visibleAreasPerHandSize,
    dy: verticalTravelInCameraImage * visibleAreasPerHandSize,
  };
}
