/**
 * Text shown in the temporary debug mode: the detected posture, what the
 * recogniser is waiting for and the last recognised action.
 */
import type { GestureAction, GestureDebugInfo } from './gestureRecognizer';
import type { FingerState, ThumbState } from './handPosture';

export type RecognisedAction = { action: GestureAction; timeMs: number };

const FINGER_LABELS: Record<FingerState, string> = {
  extended: 'up',
  folded: 'folded',
  unclear: '?',
};

const THUMB_LABELS: Record<ThumbState, string> = {
  out: 'out',
  tucked: 'tucked',
  unclear: '?',
};

function describeAction(action: GestureAction): string {
  if (action.type !== 'move') return action.type;

  const horizontal = action.dx >= 0 ? 'right' : 'left';
  const vertical = action.dy >= 0 ? 'down' : 'up';
  return `move ${horizontal} ${Math.abs(action.dx).toFixed(2)}, ${vertical} ${Math.abs(action.dy).toFixed(2)}`;
}

export function formatGestureDebug(
  debug: GestureDebugInfo,
  lastAction: RecognisedAction | null,
  nowMs: number,
): string {
  const fingers =
    debug.fingers && debug.thumb
      ? [
          `thumb ${THUMB_LABELS[debug.thumb]}`,
          ...Object.entries(debug.fingers).map(([finger, state]) => `${finger} ${FINGER_LABELS[state]}`),
        ].join(', ')
      : 'none';
  const pinch = debug.pinchDistance === null ? 'none' : `${debug.pinchDistance.toFixed(2)} hand sizes`;
  const action = lastAction
    ? `${describeAction(lastAction.action)} (${((nowMs - lastAction.timeMs) / 1000).toFixed(1)} s ago)`
    : 'none yet';

  return [
    `posture: ${debug.posture}`,
    `fingers: ${fingers}`,
    `thumb to index: ${pinch}`,
    `status: ${debug.status}`,
    `last action: ${action}`,
  ].join('\n');
}
