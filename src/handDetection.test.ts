import { describe, expect, it } from 'vitest';
import { HAND_MODEL_PATH, MEDIAPIPE_WASM_PATH } from './handDetection';

describe('hand detection configuration', () => {
  it('uses the local hand model and fixed MediaPipe runtime', () => {
    expect(HAND_MODEL_PATH).toBe('/models/hand_landmarker.task');
    expect(MEDIAPIPE_WASM_PATH).toContain('@1.2.3/wasm');
  });
});
