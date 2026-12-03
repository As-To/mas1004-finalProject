// Training and testing the posture classifier on recorded takes, and reading
// the posture of a live hand with a trained model.

import { landmarksToFeatures, mirrorFeatures, type Point3 } from './postureFeatures';
import { frameToLandmarks, type PostureTake } from './postureRecordings';
import { POSTURES, type Posture } from './postures';
import {
  predictProbabilities,
  trainSoftmax,
  type ClassifierExample,
  type SoftmaxModel,
  type TrainingOptions,
} from './softmaxClassifier';

/** Each posture needs this many takes, so at least one can be held out for testing. */
export const MIN_TAKES_PER_POSTURE = 2;
/** Cross-validation uses at most this many groups. */
export const MAX_FOLDS = 5;

export interface ConfusionMatrix {
  labels: Posture[];
  /** counts[recorded][predicted]: number of test frames. */
  counts: number[][];
  foldCount: number;
}

export interface PostureReading {
  /** The accepted posture: "none" when the model is not sure enough. */
  posture: Posture;
  /** Probability of the most likely posture. */
  confidence: number;
  probabilities: Record<Posture, number>;
}

function takeFeatures(take: PostureTake): number[][] {
  const features: number[][] = [];
  for (const frame of take.frames) {
    const values = landmarksToFeatures(frameToLandmarks(frame), take.imageWidth, take.imageHeight);
    if (values) features.push(values);
  }
  return features;
}

/** Every frame of every take, plus its mirror image so left and right hands are both learned. */
export function buildTrainingExamples(takes: readonly PostureTake[]): ClassifierExample[] {
  return takes.flatMap((take) =>
    takeFeatures(take).flatMap((features) => [
      { features, label: take.posture },
      { features: mirrorFeatures(features), label: take.posture },
    ]),
  );
}

export function posturesNeedingTakes(takes: readonly PostureTake[]): Posture[] {
  return POSTURES.filter((posture) => takes.filter((take) => take.posture === posture).length < MIN_TAKES_PER_POSTURE);
}

/**
 * Splits take ids into `foldCount` test groups. The takes of each posture are
 * dealt out in turn, so every group tests every posture.
 */
export function assignTakeFolds(takes: readonly PostureTake[], foldCount: number): string[][] {
  const folds: string[][] = Array.from({ length: foldCount }, () => []);
  for (const posture of POSTURES) {
    takes
      .filter((take) => take.posture === posture)
      .forEach((take, index) => folds[index % foldCount].push(take.id));
  }
  return folds;
}

/**
 * Cross-validation by take: each group of takes is tested with a model trained
 * on all the other takes, so frames of one take are never in both training and testing.
 */
export async function crossValidateByTake(
  takes: readonly PostureTake[],
  onProgress?: (done: number, total: number) => void | Promise<void>,
  options?: TrainingOptions,
): Promise<ConfusionMatrix> {
  const missing = posturesNeedingTakes(takes);
  if (missing.length > 0) {
    throw new Error(`Record at least ${MIN_TAKES_PER_POSTURE} takes of: ${missing.join(', ')}.`);
  }

  const smallestCount = Math.min(...POSTURES.map((posture) => takes.filter((take) => take.posture === posture).length));
  const foldCount = Math.min(MAX_FOLDS, smallestCount);
  const folds = assignTakeFolds(takes, foldCount);
  const labels = [...POSTURES];
  const counts = labels.map(() => labels.map(() => 0));

  for (let fold = 0; fold < foldCount; fold += 1) {
    const testIds = new Set(folds[fold]);
    const model = trainSoftmax(
      buildTrainingExamples(takes.filter((take) => !testIds.has(take.id))),
      labels,
      options,
    );

    for (const take of takes.filter((take) => testIds.has(take.id))) {
      const actual = labels.indexOf(take.posture);
      for (const features of takeFeatures(take)) {
        const probabilities = predictProbabilities(model, features);
        counts[actual][probabilities.indexOf(Math.max(...probabilities))] += 1;
      }
    }
    await onProgress?.(fold + 1, foldCount);
  }

  return { labels, counts, foldCount };
}

/** The final model, trained on every take. */
export function trainPostureModel(takes: readonly PostureTake[], options?: TrainingOptions): SoftmaxModel {
  return trainSoftmax(buildTrainingExamples(takes), [...POSTURES], options);
}

/** Reads the posture of one live frame. Returns null if the hand cannot be measured. */
export function readPosture(
  model: SoftmaxModel,
  landmarks: readonly Point3[],
  imageWidth: number,
  imageHeight: number,
  minConfidence: number,
): PostureReading | null {
  const features = landmarksToFeatures(landmarks, imageWidth, imageHeight);
  if (!features) return null;

  const modelProbabilities = predictProbabilities(model, features);
  const probabilities = Object.fromEntries(POSTURES.map((posture) => [posture, 0])) as Record<Posture, number>;
  model.labels.forEach((label, index) => {
    if (label in probabilities) probabilities[label as Posture] = modelProbabilities[index];
  });

  let best: Posture = 'none';
  for (const posture of POSTURES) if (probabilities[posture] > probabilities[best]) best = posture;
  const confidence = probabilities[best];
  return { posture: confidence >= minConfidence ? best : 'none', confidence, probabilities };
}
