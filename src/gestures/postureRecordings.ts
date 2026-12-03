// Recorded examples of hand postures. Only landmark positions are stored,
// never camera images. One "take" is one continuous recording of one posture.

import { LANDMARK_COUNT, type Point3 } from './postureFeatures';
import { isPosture, type Posture } from './postures';

export type Hand = 'Left' | 'Right';

export interface RecordedFrame {
  /** Milliseconds since the take started. */
  time: number;
  /** Which hand MediaPipe reported for this frame. */
  hand: Hand;
  /** x, y, z of the 21 landmarks, rounded to 4 decimals. */
  landmarks: number[];
}

export interface PostureTake {
  id: string;
  posture: Posture;
  /** ISO date and time when the take was recorded. */
  recordedAt: string;
  /** Camera image size, needed to correct for its aspect ratio. */
  imageWidth: number;
  imageHeight: number;
  frames: RecordedFrame[];
}

export interface RecordingFile {
  format: typeof RECORDING_FORMAT;
  version: 1;
  takes: PostureTake[];
}

const RECORDING_FORMAT = 'hands-free-cookbook/posture-recordings';
const NUMBERS_PER_FRAME = LANDMARK_COUNT * 3;

export function createFrame(landmarks: readonly Point3[], hand: Hand, timeSinceStart: number): RecordedFrame {
  return {
    time: Math.round(timeSinceStart),
    hand,
    landmarks: landmarks.flatMap((point) => [round4(point.x), round4(point.y), round4(point.z)]),
  };
}

export function frameToLandmarks(frame: RecordedFrame): Point3[] {
  const points: Point3[] = [];
  for (let index = 0; index < frame.landmarks.length; index += 3) {
    points.push({ x: frame.landmarks[index], y: frame.landmarks[index + 1], z: frame.landmarks[index + 2] });
  }
  return points;
}

export function createRecordingFile(takes: readonly PostureTake[]): RecordingFile {
  return { format: RECORDING_FORMAT, version: 1, takes: [...takes] };
}

/** Checks a recording file loaded from JSON and returns its takes. */
export function parseRecordingFile(value: unknown): PostureTake[] {
  if (typeof value !== 'object' || value === null) throw new Error('The file is empty or not an object.');
  const file = value as Record<string, unknown>;
  if (file.format !== RECORDING_FORMAT || file.version !== 1) {
    throw new Error('This file is not a posture recording file.');
  }
  if (!Array.isArray(file.takes)) throw new Error('The recording file has no list of takes.');
  return file.takes.map(parseTake);
}

function parseTake(value: unknown, index: number): PostureTake {
  const where = `Take ${index + 1}`;
  if (typeof value !== 'object' || value === null) throw new Error(`${where} is not an object.`);
  const take = value as Record<string, unknown>;
  if (typeof take.id !== 'string' || take.id === '') throw new Error(`${where} has no id.`);
  if (!isPosture(take.posture)) throw new Error(`${where} has an unknown posture.`);
  if (typeof take.recordedAt !== 'string') throw new Error(`${where} has no recording time.`);
  if (!isPositiveNumber(take.imageWidth) || !isPositiveNumber(take.imageHeight)) {
    throw new Error(`${where} has no valid image size.`);
  }
  if (!Array.isArray(take.frames) || take.frames.length === 0) throw new Error(`${where} has no frames.`);

  return {
    id: take.id,
    posture: take.posture,
    recordedAt: take.recordedAt,
    imageWidth: take.imageWidth,
    imageHeight: take.imageHeight,
    frames: take.frames.map((frame, frameIndex) => parseFrame(frame, `${where}, frame ${frameIndex + 1}`)),
  };
}

function parseFrame(value: unknown, where: string): RecordedFrame {
  if (typeof value !== 'object' || value === null) throw new Error(`${where} is not an object.`);
  const frame = value as Record<string, unknown>;
  if (typeof frame.time !== 'number' || !Number.isFinite(frame.time)) throw new Error(`${where} has no time.`);
  if (frame.hand !== 'Left' && frame.hand !== 'Right') throw new Error(`${where} has an unknown hand.`);
  const landmarks = frame.landmarks;
  if (
    !Array.isArray(landmarks) ||
    landmarks.length !== NUMBERS_PER_FRAME ||
    !landmarks.every((item) => typeof item === 'number' && Number.isFinite(item))
  ) {
    throw new Error(`${where} needs ${NUMBERS_PER_FRAME} landmark numbers.`);
  }
  return { time: frame.time, hand: frame.hand, landmarks: [...landmarks] };
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}
