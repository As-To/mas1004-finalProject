import { describe, expect, it } from 'vitest';
import {
  createFrame,
  createRecordingFile,
  frameToLandmarks,
  parseRecordingFile,
  type PostureTake,
} from './postureRecordings';
import type { Point3 } from './postureFeatures';

const landmarks: Point3[] = Array.from({ length: 21 }, (_, index) => ({
  x: 0.123456 + index / 100,
  y: 0.654321,
  z: -0.0123456,
}));

function take(overrides: Partial<PostureTake> = {}): PostureTake {
  return {
    id: 'take-1',
    posture: 'open_palm',
    recordedAt: '2026-12-03T15:00:00.000Z',
    imageWidth: 640,
    imageHeight: 480,
    frames: [createFrame(landmarks, 'Right', 0), createFrame(landmarks, 'Left', 101.7)],
    ...overrides,
  };
}

describe('createFrame', () => {
  it('stores the 21 points as 63 numbers rounded to 4 decimals', () => {
    const frame = createFrame(landmarks, 'Right', 101.7);

    expect(frame.landmarks).toHaveLength(63);
    expect(frame.landmarks.slice(0, 3)).toEqual([0.1235, 0.6543, -0.0123]);
    expect(frame.landmarks.slice(3, 6)).toEqual([0.1335, 0.6543, -0.0123]);
    expect(frame.time).toBe(102);
    expect(frame.hand).toBe('Right');
  });

  it('gives the points back for the classifier', () => {
    const points = frameToLandmarks(createFrame(landmarks, 'Right', 0));

    expect(points).toHaveLength(21);
    expect(points[1]).toEqual({ x: 0.1335, y: 0.6543, z: -0.0123 });
  });
});

describe('recording files', () => {
  it('reads back exactly the takes that were saved', () => {
    const takes = [take(), take({ id: 'take-2', posture: 'none' })];
    const saved = JSON.parse(JSON.stringify(createRecordingFile(takes)));

    expect(parseRecordingFile(saved)).toEqual(takes);
  });

  it('rejects files that are not posture recordings', () => {
    const valid = createRecordingFile([take()]);

    expect(() => parseRecordingFile(null)).toThrow();
    expect(() => parseRecordingFile({ ...valid, format: 'something-else' })).toThrow(/not a posture recording/i);
    expect(() => parseRecordingFile({ ...valid, takes: 'none' })).toThrow();
  });

  it('rejects takes with an unknown posture, no frames or a missing image size', () => {
    const fileWith = (broken: unknown) => ({ ...createRecordingFile([]), takes: [broken] });

    expect(() => parseRecordingFile(fileWith({ ...take(), posture: 'thumbs_up' }))).toThrow(/posture/i);
    expect(() => parseRecordingFile(fileWith({ ...take(), frames: [] }))).toThrow(/frames/i);
    expect(() => parseRecordingFile(fileWith({ ...take(), imageWidth: 0 }))).toThrow(/image size/i);
  });

  it('rejects frames without 63 finite numbers or a known hand', () => {
    const frame = createFrame(landmarks, 'Right', 0);
    const fileWithFrame = (broken: unknown) => ({ ...createRecordingFile([]), takes: [{ ...take(), frames: [broken] }] });

    expect(() => parseRecordingFile(fileWithFrame({ ...frame, landmarks: frame.landmarks.slice(1) }))).toThrow(/63/);
    expect(() => parseRecordingFile(fileWithFrame({ ...frame, landmarks: [...frame.landmarks.slice(1), null] }))).toThrow(/63/);
    expect(() => parseRecordingFile(fileWithFrame({ ...frame, hand: 'Both' }))).toThrow(/hand/i);
  });
});
