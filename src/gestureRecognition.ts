export type Landmark = { x: number; y: number; z?: number };
export type SwipeAction = 'next-pages' | 'previous-pages';
export type GestureAction = SwipeAction | 'zoom-in' | 'zoom-out' | 'move-document' | 'reset-zoom';
export type SwipePosture = 'none' | 'open-palm' | 'other';
export type GesturePosture = SwipePosture | 'pinch' | 'pointing' | 'v-sign';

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

export const STEP8_GESTURE_CONFIG = {
  requiredPinchFrames: 3,
  pinchChangeThreshold: 0.16,
  pointingMovementThreshold: 0.035,
  movementCooldownMs: 120,
  vSignHoldMs: 500,
};

function distance(first: Landmark, second: Landmark): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function palmCenter(landmarks: Landmark[]): number {
  return (landmarks[0].x + landmarks[9].x) / 2;
}

function fingerExtended(landmarks: Landmark[], tip: number, joint: number): boolean {
  return landmarks[tip].y < landmarks[joint].y - 0.02;
}

function fingerFolded(landmarks: Landmark[], tip: number, joint: number): boolean {
  return landmarks[tip].y >= landmarks[joint].y - 0.02;
}

export function normalizedPinchDistance(landmarks: Landmark[]): number {
  if (landmarks.length < 21) return Infinity;
  const handScale = distance(landmarks[0], landmarks[9]);
  return handScale === 0 ? Infinity : distance(landmarks[4], landmarks[8]) / handScale;
}

export function isPointing(landmarks: Landmark[]): boolean {
  if (landmarks.length < 21) return false;
  return fingerExtended(landmarks, 8, 6)
    && fingerFolded(landmarks, 12, 10)
    && fingerFolded(landmarks, 16, 14)
    && fingerFolded(landmarks, 20, 18)
    && normalizedPinchDistance(landmarks) > 0.45;
}

export function isVSign(landmarks: Landmark[]): boolean {
  if (landmarks.length < 21) return false;
  return fingerExtended(landmarks, 8, 6)
    && fingerExtended(landmarks, 12, 10)
    && fingerFolded(landmarks, 16, 14)
    && fingerFolded(landmarks, 20, 18);
}

function isPinchPosture(landmarks: Landmark[]): boolean {
  if (landmarks.length < 21) return false;
  return fingerFolded(landmarks, 12, 10)
    && fingerFolded(landmarks, 16, 14)
    && fingerFolded(landmarks, 20, 18)
    && normalizedPinchDistance(landmarks) < 0.8;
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

export type GestureDebugState = {
  posture: GesturePosture;
  action: GestureAction | null;
  phase: 'idle' | 'starting' | 'tracking' | 'holding' | 'waiting-for-end';
};

export class GestureRecognizer {
  private readonly swipe = new SwipeGestureRecognizer();
  private pinchFrames = 0;
  private pinchStartDistance = 0;
  private pinchWaitingForEnd = false;
  private vSignStart: number | null = null;
  private vSignWaitingForEnd = false;
  private previousPoint: { x: number; y: number } | null = null;
  private movementCooldownUntil = 0;

  reset(): void {
    this.swipe.reset();
    this.pinchFrames = 0;
    this.pinchStartDistance = 0;
    this.pinchWaitingForEnd = false;
    this.vSignStart = null;
    this.vSignWaitingForEnd = false;
    this.previousPoint = null;
    this.movementCooldownUntil = 0;
  }

  update(landmarks: Landmark[] | null, timestampMs: number): GestureDebugState {
    if (!landmarks) {
      this.reset();
      return { posture: 'none', action: null, phase: 'idle' };
    }

    const swipe = this.swipe.update(landmarks, timestampMs);
    if (swipe.action) {
      return swipe;
    }
    if (isOpenPalm(landmarks)) {
      this.resetNonSwipeStates();
      return swipe;
    }

    if (isVSign(landmarks)) {
      this.resetPinchAndPointing();
      if (this.vSignWaitingForEnd) {
        return { posture: 'v-sign', action: null, phase: 'waiting-for-end' };
      }
      if (this.vSignStart === null) this.vSignStart = timestampMs;
      if (timestampMs - this.vSignStart >= STEP8_GESTURE_CONFIG.vSignHoldMs) {
        this.vSignWaitingForEnd = true;
        return { posture: 'v-sign', action: 'reset-zoom', phase: 'waiting-for-end' };
      }
      return { posture: 'v-sign', action: null, phase: 'holding' };
    }

    const pinchInProgress = this.pinchFrames > 0 || this.pinchWaitingForEnd;
    if ((isPinchPosture(landmarks) || pinchInProgress) && (!isPointing(landmarks) || pinchInProgress)) {
      this.resetVSignAndPointing();
      const pinchDistance = normalizedPinchDistance(landmarks);
      if (this.pinchWaitingForEnd) {
        return { posture: 'pinch', action: null, phase: 'waiting-for-end' };
      }
      this.pinchFrames += 1;
      if (this.pinchFrames < STEP8_GESTURE_CONFIG.requiredPinchFrames) {
        return { posture: 'pinch', action: null, phase: 'starting' };
      }
      if (this.pinchFrames === STEP8_GESTURE_CONFIG.requiredPinchFrames) {
        this.pinchStartDistance = pinchDistance;
        return { posture: 'pinch', action: null, phase: 'tracking' };
      }
      const change = pinchDistance - this.pinchStartDistance;
      if (Math.abs(change) >= STEP8_GESTURE_CONFIG.pinchChangeThreshold) {
        this.pinchWaitingForEnd = true;
        return {
          posture: 'pinch',
          action: change > 0 ? 'zoom-in' : 'zoom-out',
          phase: 'waiting-for-end',
        };
      }
      return { posture: 'pinch', action: null, phase: 'tracking' };
    }

    if (isPointing(landmarks)) {
      this.resetVSignAndPinch();
      const point = { x: landmarks[8].x, y: landmarks[8].y };
      const movement = this.previousPoint
        ? Math.hypot(point.x - this.previousPoint.x, point.y - this.previousPoint.y)
        : 0;
      this.previousPoint = point;
      if (timestampMs >= this.movementCooldownUntil && movement >= STEP8_GESTURE_CONFIG.pointingMovementThreshold) {
        this.movementCooldownUntil = timestampMs + STEP8_GESTURE_CONFIG.movementCooldownMs;
        return { posture: 'pointing', action: 'move-document', phase: 'tracking' };
      }
      return { posture: 'pointing', action: null, phase: 'tracking' };
    }

    this.resetNonSwipeStates();
    return { posture: 'other', action: null, phase: 'idle' };
  }

  private resetNonSwipeStates(): void {
    this.resetVSignAndPinch();
    this.previousPoint = null;
  }

  private resetVSignAndPointing(): void {
    this.vSignStart = null;
    this.vSignWaitingForEnd = false;
    this.previousPoint = null;
  }

  private resetVSignAndPinch(): void {
    this.vSignStart = null;
    this.vSignWaitingForEnd = false;
    this.pinchFrames = 0;
    this.pinchStartDistance = 0;
    this.pinchWaitingForEnd = false;
  }

  private resetPinchAndPointing(): void {
    this.pinchFrames = 0;
    this.pinchStartDistance = 0;
    this.pinchWaitingForEnd = false;
    this.previousPoint = null;
  }
}
