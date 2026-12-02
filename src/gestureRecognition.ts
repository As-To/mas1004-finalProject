export type Landmark = { x: number; y: number; z?: number };
export type SwipeAction = 'next-pages' | 'previous-pages';
export type SwipePosture = 'none' | 'open-palm' | 'other';

export type SwipeDebugState = {
  posture: SwipePosture;
  action: SwipeAction | null;
  phase: 'idle' | 'starting' | 'tracking' | 'waiting-for-end';
};

export const SWIPE_CONFIG = {
  requiredOpenPalmFrames: 3,
  minimumHorizontalDistance: 0.18,
  maximumSwipeDurationMs: 1000,
  cooldownMs: 450,
  mirroredPreview: true,
};

function distance(first: Landmark, second: Landmark): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function palmCenter(landmarks: Landmark[]): number {
  return (landmarks[0].x + landmarks[9].x) / 2;
}

export function isOpenPalm(landmarks: Landmark[]): boolean {
  if (landmarks.length < 21) return false;

  const handScale = distance(landmarks[0], landmarks[9]);
  if (handScale === 0) return false;

  const fingersExtended = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ].every(([tip, joint]) => landmarks[tip].y < landmarks[joint].y - 0.02);
  const thumbExtended = distance(landmarks[4], landmarks[5]) > handScale * 0.45;

  return fingersExtended && thumbExtended;
}

export class SwipeGestureRecognizer {
  private openPalmFrames = 0;
  private tracking = false;
  private waitingForEnd = false;
  private startX = 0;
  private startTime = 0;
  private cooldownUntil = 0;

  reset(): void {
    this.openPalmFrames = 0;
    this.tracking = false;
    this.waitingForEnd = false;
    this.startX = 0;
    this.startTime = 0;
    this.cooldownUntil = 0;
  }

  update(landmarks: Landmark[] | null, timestampMs: number): SwipeDebugState {
    if (!landmarks) {
      this.reset();
      return { posture: 'none', action: null, phase: 'idle' };
    }

    if (!isOpenPalm(landmarks)) {
      this.openPalmFrames = 0;
      this.tracking = false;
      this.waitingForEnd = false;
      return { posture: 'other', action: null, phase: 'idle' };
    }

    if (this.waitingForEnd) {
      return { posture: 'open-palm', action: null, phase: 'waiting-for-end' };
    }

    if (timestampMs < this.cooldownUntil) {
      return { posture: 'open-palm', action: null, phase: 'idle' };
    }

    if (!this.tracking) {
      this.openPalmFrames += 1;
      if (this.openPalmFrames < SWIPE_CONFIG.requiredOpenPalmFrames) {
        return { posture: 'open-palm', action: null, phase: 'starting' };
      }

      this.tracking = true;
      this.startX = palmCenter(landmarks);
      this.startTime = timestampMs;
      return { posture: 'open-palm', action: null, phase: 'tracking' };
    }

    if (timestampMs - this.startTime > SWIPE_CONFIG.maximumSwipeDurationMs) {
      this.tracking = false;
      this.openPalmFrames = 0;
      return { posture: 'open-palm', action: null, phase: 'starting' };
    }

    const rawMovement = palmCenter(landmarks) - this.startX;
    const displayedMovement = SWIPE_CONFIG.mirroredPreview ? -rawMovement : rawMovement;
    if (Math.abs(displayedMovement) < SWIPE_CONFIG.minimumHorizontalDistance) {
      return { posture: 'open-palm', action: null, phase: 'tracking' };
    }

    this.tracking = false;
    this.waitingForEnd = true;
    this.cooldownUntil = timestampMs + SWIPE_CONFIG.cooldownMs;
    return {
      posture: 'open-palm',
      action: displayedMovement < 0 ? 'next-pages' : 'previous-pages',
      phase: 'waiting-for-end',
    };
  }
}
