/**
 * Plays simulated hand movements into a gesture recogniser, frame by frame,
 * as the camera loop would. Used by the tests only.
 */
import { GestureRecognizer, type GestureAction, type GestureUpdate } from '../gestureRecognizer';
import type { Landmark } from '../handPosture';
import { TEST_ASPECT_RATIO, makeHand, type HandPlacement, type HandPose } from './syntheticHand';

const DEFAULT_FRAME_MS = 1000 / 30;

function between(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

/** Anything that takes video frames: the gesture recogniser itself, or the gesture control around it. */
export type FrameHandler = {
  update(landmarks: readonly Landmark[] | null, timestampMs: number, aspectRatio?: number): GestureUpdate;
  reset(): void;
};

export class GestureSimulator {
  /** Every action recognised so far, in order. */
  readonly actions: GestureAction[] = [];
  timeMs = 0;
  lastUpdate: GestureUpdate | null = null;

  constructor(
    readonly recognizer: FrameHandler = new GestureRecognizer(),
    private readonly frameMs: number = DEFAULT_FRAME_MS,
  ) {}

  /** Feeds one video frame, then moves the clock forward. */
  frame(landmarks: Landmark[] | null, aspectRatio: number = TEST_ASPECT_RATIO): GestureUpdate {
    const update = this.recognizer.update(landmarks, this.timeMs, aspectRatio);
    this.actions.push(...update.actions);
    this.lastUpdate = update;
    this.timeMs += this.frameMs;
    return update;
  }

  /** Keeps the hand in one place and posture. */
  hold(pose: HandPose, placement: HandPlacement, durationMs: number): void {
    for (let frame = 0; frame < this.frameCount(durationMs); frame += 1) {
      this.frame(makeHand(pose, placement), placement.aspectRatio);
    }
  }

  /** Moves the hand in a straight line at constant speed, ending exactly at `to`. */
  move(pose: HandPose, from: HandPlacement, to: HandPlacement, durationMs: number): void {
    this.change(pose, pose, from, to, durationMs);
  }

  /** Moves the hand while its posture changes gradually from one pose to another. */
  change(fromPose: HandPose, toPose: HandPose, from: HandPlacement, to: HandPlacement, durationMs: number): void {
    const frames = this.frameCount(durationMs);
    for (let frame = 1; frame <= frames; frame += 1) {
      const amount = frame / frames;
      const pose: HandPose = {
        index: between(fromPose.index, toPose.index, amount),
        middle: between(fromPose.middle, toPose.middle, amount),
        ring: between(fromPose.ring, toPose.ring, amount),
        pinky: between(fromPose.pinky, toPose.pinky, amount),
        thumb: between(fromPose.thumb, toPose.thumb, amount),
        pinch:
          fromPose.pinch !== undefined && toPose.pinch !== undefined
            ? between(fromPose.pinch, toPose.pinch, amount)
            : toPose.pinch,
      };
      const placement: HandPlacement = {
        ...to,
        x: between(from.x, to.x, amount),
        y: between(from.y, to.y, amount),
        size: between(from.size ?? 0.2, to.size ?? 0.2, amount),
        rollDegrees: between(from.rollDegrees ?? 0, to.rollDegrees ?? 0, amount),
      };
      this.frame(makeHand(pose, placement), placement.aspectRatio);
    }
  }

  /** No video frame arrives for a while, as when the browser tab is in the background. */
  skip(durationMs: number): void {
    this.timeMs += durationMs;
  }

  /** No hand is detected for a while. */
  noHand(durationMs: number): void {
    for (let frame = 0; frame < this.frameCount(durationMs); frame += 1) {
      this.frame(null);
    }
  }

  get actionTypes(): string[] {
    return this.actions.map((action) => action.type);
  }

  private frameCount(durationMs: number): number {
    return Math.max(1, Math.round(durationMs / this.frameMs));
  }
}
