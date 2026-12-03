import { describe, expect, it } from 'vitest';
import {
  parseSoftmaxModel,
  predictProbabilities,
  trainSoftmax,
  type ClassifierExample,
} from './softmaxClassifier';

const LABELS = ['a', 'b', 'c'];

// Three well-separated groups of points.
const EXAMPLES: ClassifierExample[] = [
  { features: [0, 0], label: 'a' },
  { features: [0.2, 0], label: 'a' },
  { features: [0, 0.2], label: 'a' },
  { features: [5, 5], label: 'b' },
  { features: [5.2, 5], label: 'b' },
  { features: [5, 5.2], label: 'b' },
  { features: [0, 5], label: 'c' },
  { features: [0.2, 5], label: 'c' },
  { features: [0, 5.2], label: 'c' },
];

function mostLikely(probabilities: number[]): string {
  return LABELS[probabilities.indexOf(Math.max(...probabilities))];
}

describe('trainSoftmax', () => {
  it('learns to separate groups and recognises new points near each group', () => {
    const model = trainSoftmax(EXAMPLES, LABELS);

    expect(mostLikely(predictProbabilities(model, [0.1, 0.1]))).toBe('a');
    expect(mostLikely(predictProbabilities(model, [5.1, 4.9]))).toBe('b');
    expect(mostLikely(predictProbabilities(model, [0.1, 4.9]))).toBe('c');
  });

  it('returns probabilities that add up to one', () => {
    const model = trainSoftmax(EXAMPLES, LABELS);
    const probabilities = predictProbabilities(model, [2, 3]);

    expect(probabilities).toHaveLength(3);
    expect(probabilities.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 10);
    for (const value of probabilities) expect(value).toBeGreaterThanOrEqual(0);
  });

  it('produces exactly the same model from the same examples', () => {
    expect(trainSoftmax(EXAMPLES, LABELS)).toEqual(trainSoftmax(EXAMPLES, LABELS));
  });

  it('copes with a feature that never changes', () => {
    const withConstant = EXAMPLES.map((example) => ({ ...example, features: [...example.features, 7] }));
    const model = trainSoftmax(withConstant, LABELS);
    const probabilities = predictProbabilities(model, [0.1, 0.1, 7]);

    expect(probabilities.every(Number.isFinite)).toBe(true);
    expect(mostLikely(probabilities)).toBe('a');
  });

  it('rejects unusable training data', () => {
    expect(() => trainSoftmax([], LABELS)).toThrow(/no examples/i);
    expect(() => trainSoftmax([{ features: [0, 0], label: 'z' }], LABELS)).toThrow(/unknown label/i);
    expect(() => trainSoftmax([...EXAMPLES, { features: [1], label: 'a' }], LABELS)).toThrow(/feature/i);
  });
});

describe('predictProbabilities', () => {
  it('rejects input with the wrong number of features', () => {
    const model = trainSoftmax(EXAMPLES, LABELS);
    expect(() => predictProbabilities(model, [1, 2, 3])).toThrow(/feature/i);
  });
});

describe('parseSoftmaxModel', () => {
  it('restores a saved model that gives the same answers', () => {
    const model = trainSoftmax(EXAMPLES, LABELS);
    const restored = parseSoftmaxModel(JSON.parse(JSON.stringify(model)));

    expect(predictProbabilities(restored, [2, 3])).toEqual(predictProbabilities(model, [2, 3]));
    expect(restored.labels).toEqual(LABELS);
  });

  it('rejects files that are not a usable model', () => {
    const model = trainSoftmax(EXAMPLES, LABELS);

    expect(() => parseSoftmaxModel(null)).toThrow();
    expect(() => parseSoftmaxModel({ ...model, kind: 'something-else' })).toThrow();
    expect(() => parseSoftmaxModel({ ...model, weights: model.weights.slice(1) })).toThrow();
    expect(() => parseSoftmaxModel({ ...model, featureMean: [0] })).toThrow();
    expect(() => parseSoftmaxModel({ ...model, bias: ['x', 0, 0] })).toThrow();
  });
});
