// Softmax regression (multinomial logistic regression), trained with plain
// gradient descent. It learns one weight per input number for each label and
// turns a feature vector into a probability for every label.
//
// Training starts from zero weights and uses every example in every step, so
// the same examples always produce exactly the same model.

export interface ClassifierExample {
  features: readonly number[];
  label: string;
}

export interface SoftmaxModel {
  kind: 'softmax-regression';
  version: 1;
  labels: string[];
  /** Mean of each feature in the training data, subtracted before prediction. */
  featureMean: number[];
  /** Standard deviation of each feature (1 if it never changed), divided before prediction. */
  featureScale: number[];
  /** One row of weights per label. */
  weights: number[][];
  bias: number[];
}

export interface TrainingOptions {
  /** Number of gradient-descent steps. */
  iterations: number;
  /** Size of each step. */
  learningRate: number;
  /** Pulls weights towards zero so the model does not over-trust single features. */
  l2Penalty: number;
}

export const DEFAULT_TRAINING_OPTIONS: TrainingOptions = {
  iterations: 300,
  learningRate: 0.5,
  l2Penalty: 1e-4,
};

const MIN_FEATURE_SCALE = 1e-9;

export function trainSoftmax(
  examples: readonly ClassifierExample[],
  labels: readonly string[],
  options: TrainingOptions = DEFAULT_TRAINING_OPTIONS,
): SoftmaxModel {
  if (examples.length === 0) throw new Error('There are no examples to train on.');
  const featureCount = examples[0].features.length;
  const labelIndex = new Map(labels.map((label, index) => [label, index]));
  for (const example of examples) {
    if (!labelIndex.has(example.label)) throw new Error(`Unknown label "${example.label}".`);
    if (example.features.length !== featureCount) {
      throw new Error(`Every example needs ${featureCount} features.`);
    }
  }

  const exampleCount = examples.length;
  const labelCount = labels.length;

  // Standardise every feature to mean 0 and standard deviation 1.
  const featureMean = new Array<number>(featureCount).fill(0);
  for (const example of examples) {
    for (let f = 0; f < featureCount; f += 1) featureMean[f] += example.features[f] / exampleCount;
  }
  const featureScale = new Array<number>(featureCount).fill(0);
  for (const example of examples) {
    for (let f = 0; f < featureCount; f += 1) {
      featureScale[f] += (example.features[f] - featureMean[f]) ** 2 / exampleCount;
    }
  }
  for (let f = 0; f < featureCount; f += 1) {
    const deviation = Math.sqrt(featureScale[f]);
    featureScale[f] = deviation > MIN_FEATURE_SCALE ? deviation : 1;
  }

  const inputs = new Float64Array(exampleCount * featureCount);
  const targets = new Int32Array(exampleCount);
  examples.forEach((example, n) => {
    targets[n] = labelIndex.get(example.label) ?? 0;
    for (let f = 0; f < featureCount; f += 1) {
      inputs[n * featureCount + f] = (example.features[f] - featureMean[f]) / featureScale[f];
    }
  });

  const weights = new Float64Array(labelCount * featureCount);
  const bias = new Float64Array(labelCount);
  const weightGradient = new Float64Array(labelCount * featureCount);
  const biasGradient = new Float64Array(labelCount);
  const probabilities = new Float64Array(labelCount);

  for (let step = 0; step < options.iterations; step += 1) {
    weightGradient.fill(0);
    biasGradient.fill(0);

    for (let n = 0; n < exampleCount; n += 1) {
      const offset = n * featureCount;
      for (let k = 0; k < labelCount; k += 1) {
        let logit = bias[k];
        const row = k * featureCount;
        for (let f = 0; f < featureCount; f += 1) logit += weights[row + f] * inputs[offset + f];
        probabilities[k] = logit;
      }
      softmaxInPlace(probabilities);

      for (let k = 0; k < labelCount; k += 1) {
        const error = probabilities[k] - (targets[n] === k ? 1 : 0);
        biasGradient[k] += error;
        const row = k * featureCount;
        for (let f = 0; f < featureCount; f += 1) weightGradient[row + f] += error * inputs[offset + f];
      }
    }

    for (let k = 0; k < labelCount; k += 1) {
      bias[k] -= (options.learningRate * biasGradient[k]) / exampleCount;
      const row = k * featureCount;
      for (let f = 0; f < featureCount; f += 1) {
        const gradient = weightGradient[row + f] / exampleCount + options.l2Penalty * weights[row + f];
        weights[row + f] -= options.learningRate * gradient;
      }
    }
  }

  return {
    kind: 'softmax-regression',
    version: 1,
    labels: [...labels],
    featureMean,
    featureScale,
    weights: Array.from({ length: labelCount }, (_, k) =>
      Array.from(weights.subarray(k * featureCount, (k + 1) * featureCount)),
    ),
    bias: Array.from(bias),
  };
}

/** Probabilities in the same order as `model.labels`. */
export function predictProbabilities(model: SoftmaxModel, features: readonly number[]): number[] {
  const featureCount = model.featureMean.length;
  if (features.length !== featureCount) {
    throw new Error(`The model expects ${featureCount} features, received ${features.length}.`);
  }

  const logits = new Float64Array(model.labels.length);
  for (let k = 0; k < model.labels.length; k += 1) {
    let logit = model.bias[k];
    const row = model.weights[k];
    for (let f = 0; f < featureCount; f += 1) {
      logit += row[f] * ((features[f] - model.featureMean[f]) / model.featureScale[f]);
    }
    logits[k] = logit;
  }
  softmaxInPlace(logits);
  return Array.from(logits);
}

/** Checks a model loaded from JSON before it is used. */
export function parseSoftmaxModel(value: unknown): SoftmaxModel {
  if (typeof value !== 'object' || value === null) throw new Error('The model file is empty or not an object.');
  const candidate = value as Record<string, unknown>;
  if (candidate.kind !== 'softmax-regression' || candidate.version !== 1) {
    throw new Error('The model file is not a version 1 softmax-regression model.');
  }

  const labels = candidate.labels;
  if (!Array.isArray(labels) || labels.length === 0 || !labels.every((label) => typeof label === 'string')) {
    throw new Error('The model file has no valid labels.');
  }
  const featureMean = numberList(candidate.featureMean, 'featureMean');
  const featureScale = numberList(candidate.featureScale, 'featureScale', featureMean.length);
  if (featureMean.length === 0) throw new Error('The model file has no features.');
  const bias = numberList(candidate.bias, 'bias', labels.length);
  if (!Array.isArray(candidate.weights) || candidate.weights.length !== labels.length) {
    throw new Error('The model file needs one row of weights per label.');
  }
  const weights = candidate.weights.map((row, index) => numberList(row, `weights[${index}]`, featureMean.length));

  return { kind: 'softmax-regression', version: 1, labels: [...labels], featureMean, featureScale, weights, bias };
}

function numberList(value: unknown, name: string, expectedLength?: number): number[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'number' && Number.isFinite(item))) {
    throw new Error(`The model file has an invalid ${name}.`);
  }
  if (expectedLength !== undefined && value.length !== expectedLength) {
    throw new Error(`The model file's ${name} should have ${expectedLength} values.`);
  }
  return [...value];
}

function softmaxInPlace(values: Float64Array): void {
  let largest = -Infinity;
  for (const value of values) largest = Math.max(largest, value);
  let total = 0;
  for (let k = 0; k < values.length; k += 1) {
    values[k] = Math.exp(values[k] - largest);
    total += values[k];
  }
  for (let k = 0; k < values.length; k += 1) values[k] /= total;
}
