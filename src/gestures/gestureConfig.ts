// Gesture recognition settings, kept in one place.
// These are starting values. They have not been checked in real cooking conditions.

export const GESTURE_SETTINGS = {
  /**
   * The posture classifier must give a posture at least this probability (0–1)
   * before it is accepted. Below it, the hand counts as "none".
   */
  postureMinConfidence: 0.7,
} as const;
