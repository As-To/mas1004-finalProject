/**
 * Text shown in the temporary debug mode: the detected posture, what the
 * recogniser is waiting for and the last recognised action.
 */
import type { GestureAction, GestureDebugInfo } from './gestureRecognizer';
import type { FingerState } from './handPosture';

export type RecognisedAction = { action: GestureAction; timeMs: number };

const FINGER_LABELS: Record<FingerState, string> = {
  extended: 'up',
  folded: 'folded',
  unclear: '?',
};

export function formatGestureDebug(
  debug: GestureDebugInfo,
  lastAction: RecognisedAction | null,
  nowMs: number,
): string {
  const fingers = debug.fingers
    ? Object.entries(debug.fingers)
        .map(([finger, state]) => `${finger} ${FINGER_LABELS[state]}`)
        .join(', ')
    : 'none';
  const action = lastAction
    ? `${lastAction.action.type} (${((nowMs - lastAction.timeMs) / 1000).toFixed(1)} s ago)`
    : 'none yet';

  return [`posture: ${debug.posture}`, `fingers: ${fingers}`, `status: ${debug.status}`, `last action: ${action}`].join(
    '\n',
  );
}
