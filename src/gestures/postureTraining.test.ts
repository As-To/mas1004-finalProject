import { describe, expect, it } from 'vitest';
import { SYNTHETIC_IMAGE, syntheticHand, syntheticTake } from './fixtures/syntheticHands';
import { FEATURE_COUNT, landmarksToFeatures } from './postureFeatures';
import { frameToLandmarks, type PostureTake } from './postureRecordings';
import {
  assignTakeFolds,
  buildTrainingExamples,
  crossValidateByTake,
  posturesNeedingTakes,
  readPosture,
  trainPostureModel,
} from './postureTraining';
import { POSTURES, type Posture } from './postures';
import type { SoftmaxModel } from './softmaxClassifier';

/** `takesPerPosture` takes of every posture, `frames` frames each, all right-handed. */
function dataset(takesPerPosture: number, frames: number): PostureTake[] {
  return POSTURES.flatMap((posture, p) =>
    Array.from({ length: takesPerPosture }, (_, t) => syntheticTake(posture, `${posture}-${t + 1}`, frames, 100 * p + t + 1)),
  );
}

describe('buildTrainingExamples', () => {
  it('adds a mirrored copy of every frame so both hands are learned', () => {
    const take = syntheticTake('pointing', 'pointing-1', 3, 7);
    const examples = buildTrainingExamples([take]);
    const original = landmarksToFeatures(frameToLandmarks(take.frames[0]), take.imageWidth, take.imageHeight) ?? [];

    expect(examples).toHaveLength(6);
    expect(examples.every((example) => example.label === 'pointing')).toBe(true);
    expect(examples.some((example) => example.features[0] === original[0])).toBe(true);
    expect(examples.some((example) => example.features[0] === -original[0])).toBe(true);
  });
});

describe('posturesNeedingTakes', () => {
  it('lists the postures that have fewer than two takes', () => {
    const takes = [
      syntheticTake('open_palm', 'a', 2, 1),
      syntheticTake('open_palm', 'b', 2, 2),
      syntheticTake('pointing', 'c', 2, 3),
    ];

    expect(posturesNeedingTakes(takes)).toEqual(['pointing', 'v_sign', 'ok_zoom', 'none']);
  });
});

describe('assignTakeFolds', () => {
  it('puts each take in exactly one test group, spreading every posture across the groups', () => {
    const takes = dataset(3, 1);
    const folds = assignTakeFolds(takes, 3);

    expect(folds).toHaveLength(3);
    expect(folds[0]).toEqual(['open_palm-1', 'pointing-1', 'v_sign-1', 'ok_zoom-1', 'none-1']);
    expect(folds[1]).toEqual(['open_palm-2', 'pointing-2', 'v_sign-2', 'ok_zoom-2', 'none-2']);
    expect(folds[2]).toEqual(['open_palm-3', 'pointing-3', 'v_sign-3', 'ok_zoom-3', 'none-3']);
  });
});

describe('crossValidateByTake', () => {
  it('tests every original frame once, with a model that never saw its take', async () => {
    const takes = dataset(2, 8);
    const result = await crossValidateByTake(takes);

    expect(result.labels).toEqual([...POSTURES]);
    expect(result.foldCount).toBe(2);
    // 5 postures × 2 takes × 8 frames, mirrored copies are not tested.
    expect(result.counts.flat().reduce((sum, count) => sum + count, 0)).toBe(80);
    // These made-up postures are easy to tell apart, so every frame lands on the diagonal.
    result.counts.forEach((row, actual) =>
      row.forEach((count, predicted) => expect(count).toBe(actual === predicted ? 16 : 0)),
    );
  });

  it('reports progress after each group', async () => {
    const progress: string[] = [];
    await crossValidateByTake(dataset(2, 2), (done, total) => {
      progress.push(`${done}/${total}`);
    });

    expect(progress).toEqual(['1/2', '2/2']);
  });

  it('refuses to run until every posture has two takes', async () => {
    const takes = dataset(2, 2).filter((take) => take.id !== 'none-2');

    await expect(crossValidateByTake(takes)).rejects.toThrow(/none/i);
  });
});

describe('trainPostureModel and readPosture', () => {
  it('recognises a left hand after training only on right hands', () => {
    const model = trainPostureModel(dataset(2, 8));
    const leftPointing = syntheticHand('pointing', { seed: 999, hand: 'Left', angle: 0.2, scale: 0.15 });

    const reading = readPosture(model, leftPointing, SYNTHETIC_IMAGE.width, SYNTHETIC_IMAGE.height, 0.5);

    expect(reading?.posture).toBe('pointing');
  });

  it('answers "none" when the model is not sure enough', () => {
    // Hand-made models that ignore the hand: open palm gets bias ln(b), the other four postures 0,
    // so open palm's probability is b / (b + 4).
    const unsure = fixedModel(Math.log(6)); // 6 / (6 + 4) = 0.6
    const sure = fixedModel(Math.log(16)); // 16 / (16 + 4) = 0.8
    const hand = syntheticHand('open_palm', { seed: 1 });

    const unsureReading = readPosture(unsure, hand, 640, 480, 0.7);
    const sureReading = readPosture(sure, hand, 640, 480, 0.7);

    expect(unsureReading?.posture).toBe('none');
    expect(unsureReading?.probabilities.open_palm).toBeCloseTo(0.6, 10);
    expect(sureReading?.posture).toBe('open_palm');
    expect(sureReading?.confidence).toBeCloseTo(0.8, 10);
  });

  it('gives no reading for a hand without measurable size', () => {
    const collapsed = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));

    expect(readPosture(fixedModel(0), collapsed, 640, 480, 0.7)).toBeNull();
  });
});

function fixedModel(openPalmBias: number): SoftmaxModel {
  return {
    kind: 'softmax-regression',
    version: 1,
    labels: [...POSTURES],
    featureMean: new Array(FEATURE_COUNT).fill(0),
    featureScale: new Array(FEATURE_COUNT).fill(1),
    weights: POSTURES.map(() => new Array(FEATURE_COUNT).fill(0)),
    bias: POSTURES.map((posture: Posture) => (posture === 'open_palm' ? openPalmBias : 0)),
  };
}
