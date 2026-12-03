/**
 * Connects gesture recognition to the reader.
 *
 * Each video frame goes to the gesture recogniser. The actions it recognises
 * are the same reader actions as the manual controls use. They are sent to
 * the reader only when they are allowed to act on it.
 */
import { GestureRecognizer, type GestureAction, type GestureUpdate } from './gestureRecognizer';
import type { Landmark } from './handPosture';
import { hasDocument, isZoomedIn, type ReaderAction, type ReaderState } from './reader';

export type GestureOutcome = {
  action: GestureAction;
  /** Why the action was not sent to the reader, or null when it was sent. */
  ignoredBecause: string | null;
};

export type GestureControlUpdate = GestureUpdate & { outcomes: GestureOutcome[] };

/**
 * Gestures control the reader only when a PDF is open. Moving around the
 * document and resetting the zoom are only allowed when it is zoomed in.
 */
export function whyGestureIsIgnored(action: GestureAction, reader: ReaderState): string | null {
  if (!hasDocument(reader)) return 'no document open';
  if ((action.type === 'move' || action.type === 'reset-zoom') && !isZoomedIn(reader)) {
    return 'document not zoomed in';
  }
  return null;
}

export class GestureControl {
  /**
   * @param getReader Returns the current reader state.
   * @param dispatch Sends an action to the reader, exactly as a manual control does.
   */
  constructor(
    private readonly getReader: () => ReaderState,
    private readonly dispatch: (action: ReaderAction) => void,
    private readonly recognizer: GestureRecognizer = new GestureRecognizer(),
  ) {}

  /** Processes one video frame. Call it only while gesture control is enabled. */
  update(
    landmarks: readonly Landmark[] | null | undefined,
    timestampMs: number,
    aspectRatio?: number,
  ): GestureControlUpdate {
    const update = this.recognizer.update(landmarks, timestampMs, aspectRatio);
    const outcomes = update.actions.map((action) => {
      const ignoredBecause = whyGestureIsIgnored(action, this.getReader());
      if (ignoredBecause === null) this.dispatch(action);
      return { action, ignoredBecause };
    });

    return { ...update, outcomes };
  }

  /**
   * Cancels any gesture in progress. Call it when the camera is disabled and
   * when the document is closed or replaced.
   */
  reset(): void {
    this.recognizer.reset();
  }
}
