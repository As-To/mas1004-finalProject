// Gesture lab: record examples of each hand posture, train the posture
// classifier, check it on takes it did not train on, and try it live.
// A development tool: the reader does not link to it.

import '../style.css';
import './lab.css';
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { getCameraErrorMessage, stopCameraStream } from '../camera';
import { clearHandDebug, createHandLandmarker, drawHandDebug } from '../handDetection';
import { GESTURE_SETTINGS } from '../gestures/gestureConfig';
import {
  createFrame,
  createRecordingFile,
  parseRecordingFile,
  type Hand,
  type PostureTake,
  type RecordedFrame,
} from '../gestures/postureRecordings';
import {
  MIN_TAKES_PER_POSTURE,
  crossValidateByTake,
  posturesNeedingTakes,
  readPosture,
  trainPostureModel,
  type ConfusionMatrix,
} from '../gestures/postureTraining';
import { POSTURES, POSTURE_NAMES, type Posture } from '../gestures/postures';
import { parseSoftmaxModel, type SoftmaxModel } from '../gestures/softmaxClassifier';

// Recording settings for the lab.
const COUNTDOWN_SECONDS = 3;
const RECORDING_SECONDS = 5;
/** Keep at most one frame per 100 ms (about 10 per second): neighbouring frames are near copies. */
const RECORD_FRAME_INTERVAL_MS = 100;
/** A take with fewer frames than this (hand mostly out of view) is not kept. */
const MIN_FRAMES_PER_TAKE = 10;

const TIPS: Record<Posture, string> = {
  open_palm:
    'Spread all five fingers, palm towards the camera. Move your hand around, tilt it, come closer and go farther. Record takes with both hands.',
  pointing:
    'Raise only your index finger; fold the other fingers and tuck in your thumb. Move and tilt your hand. Record takes with both hands.',
  v_sign:
    'Raise your index and middle fingers in a V; fold the others. Move and tilt your hand. Record takes with both hands.',
  ok_zoom:
    'Touch the tips of your thumb and index finger, other three fingers raised. Slowly open to about half way and close again while moving your hand. Record takes with both hands.',
  none:
    'Anything that is not a command: a fist, a relaxed hand, holding a spoon, stirring, reaching for something. Vary it from take to take.',
};

// Recordings and the model saved in the project, if there are any yet.
const recordingFiles = import.meta.glob('/data/posture-recordings/*.json', { import: 'default' });
const modelFiles = import.meta.glob('/src/gestures/postureModel.json', { import: 'default' });

const root = document.querySelector<HTMLDivElement>('#lab');
if (!root) throw new Error('Lab root was not found.');

root.innerHTML = `
  <main class="lab-shell">
    <header class="lab-header">
      <p class="eyebrow">Development tool · not linked from the reader</p>
      <h1>Gesture lab</h1>
    </header>

    <div class="lab-grid">
      <section class="lab-card camera-card" aria-labelledby="camera-heading">
        <h2 id="camera-heading">Camera</h2>
        <div class="lab-camera">
          <span id="camera-placeholder">Camera off</span>
          <video id="lab-video" playsinline muted hidden></video>
          <canvas id="lab-overlay" hidden></canvas>
          <div id="countdown" class="countdown" hidden aria-live="assertive"></div>
        </div>
        <div class="lab-row">
          <button id="camera-toggle" class="secondary-button" type="button">Enable camera</button>
          <span id="camera-status" class="lab-status" role="status">Camera access starts only when you enable it.</span>
        </div>
      </section>

      <div class="lab-stack">
        <section class="lab-card" aria-labelledby="record-heading">
          <h2 id="record-heading"><span class="step-number">1</span>Record</h2>
          <fieldset id="posture-choices" class="posture-choices" aria-label="Posture to record">
            ${POSTURES.map(
              (posture) => `<label><input type="radio" name="posture" value="${posture}" ${posture === 'open_palm' ? 'checked' : ''} />${POSTURE_NAMES[posture]}${posture === 'none' ? ' (anything else)' : ''}</label>`,
            ).join('')}
          </fieldset>
          <p id="posture-tip" class="posture-tip"></p>
          <div class="lab-row">
            <button id="record-button" class="primary-button" type="button" disabled>Record ${RECORDING_SECONDS} seconds</button>
            <span class="lab-status">${COUNTDOWN_SECONDS}-second countdown first. Only frames with a hand are kept, about 10 per second.</span>
          </div>
          <div id="take-counts" class="take-counts"></div>
          <p class="lab-note">New takes, not saved in the project yet:</p>
          <ul id="take-list" class="take-list"></ul>
          <div class="lab-row">
            <button id="download-button" class="secondary-button" type="button" disabled>Download new takes</button>
          </div>
          <p id="record-message" class="lab-message" role="status"></p>
        </section>

        <section class="lab-card" aria-labelledby="train-heading">
          <h2 id="train-heading"><span class="step-number">2</span>Train and check</h2>
          <div class="lab-row">
            <button id="train-button" class="primary-button" type="button" disabled>Train</button>
            <span id="train-status" class="lab-status" role="status"></span>
          </div>
          <table id="confusion" class="confusion"></table>
          <p class="lab-note">Rows: the posture you recorded. Columns: what the model answered, on takes it did not train on. Correct answers land on the green diagonal; red cells show which postures get confused.</p>
        </section>

        <section class="lab-card" aria-labelledby="live-heading">
          <h2 id="live-heading"><span class="step-number">3</span>Live test</h2>
          <p id="model-status" class="lab-status"></p>
          <p id="seen-now" class="seen-now">Seen now: —</p>
          <div class="bars">
            ${POSTURES.map(
              (posture) => `<div class="bar"><span>${POSTURE_NAMES[posture]}</span><span class="bar-track"><span id="bar-${posture}" class="bar-fill"></span></span><output id="value-${posture}">–</output></div>`,
            ).join('')}
          </div>
          <p class="lab-note">"None (not sure)" means no posture reached ${Math.round(GESTURE_SETTINGS.postureMinConfidence * 100)}%, the starting value in the gesture settings.</p>
          <p class="lab-note">Later (Steps 7–8): recognised actions such as swipe, zoom, move and reset will appear here.</p>
        </section>
      </div>
    </div>

    <p class="lab-privacy">Only the positions of the 21 hand points are recorded, never camera images. Nothing leaves this browser except the files you download.</p>
  </main>
`;

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Lab element ${selector} was not found.`);
  return found;
}

const video = element<HTMLVideoElement>('#lab-video');
const overlay = element<HTMLCanvasElement>('#lab-overlay');
const cameraPlaceholder = element<HTMLSpanElement>('#camera-placeholder');
const countdown = element<HTMLDivElement>('#countdown');
const cameraToggle = element<HTMLButtonElement>('#camera-toggle');
const cameraStatus = element<HTMLSpanElement>('#camera-status');
const postureChoices = element<HTMLFieldSetElement>('#posture-choices');
const postureTip = element<HTMLParagraphElement>('#posture-tip');
const recordButton = element<HTMLButtonElement>('#record-button');
const takeCounts = element<HTMLDivElement>('#take-counts');
const takeList = element<HTMLUListElement>('#take-list');
const downloadButton = element<HTMLButtonElement>('#download-button');
const recordMessage = element<HTMLParagraphElement>('#record-message');
const trainButton = element<HTMLButtonElement>('#train-button');
const trainStatus = element<HTMLSpanElement>('#train-status');
const confusionTable = element<HTMLTableElement>('#confusion');
const modelStatus = element<HTMLParagraphElement>('#model-status');
const seenNow = element<HTMLParagraphElement>('#seen-now');
const bars = Object.fromEntries(
  POSTURES.map((posture) => [
    posture,
    { fill: element<HTMLSpanElement>(`#bar-${posture}`), value: element<HTMLOutputElement>(`#value-${posture}`) },
  ]),
) as Record<Posture, { fill: HTMLSpanElement; value: HTMLOutputElement }>;

interface RecordingSession {
  phase: 'countdown' | 'recording';
  posture: Posture;
  phaseEndsAt: number;
  startedAt: number;
  lastFrameAt: number;
  frames: RecordedFrame[];
  imageWidth: number;
  imageHeight: number;
  timer: number;
}

const committedTakes: PostureTake[] = [];
const newTakes: PostureTake[] = [];
let unsavedTakes = false;
let model: SoftmaxModel | null = null;
let modelSource: 'project' | 'trained' | null = null;
let training = false;
let trainingProgress = '';
let trainingSummary = '';
let session: RecordingSession | null = null;

let cameraStream: MediaStream | null = null;
let handLandmarker: HandLandmarker | null = null;
let detectionFrame: number | null = null;
let detectionSession = 0;
let lastHandStatus = '';

function allTakes(): PostureTake[] {
  return [...committedTakes, ...newTakes];
}

function selectedPosture(): Posture {
  const checked = postureChoices.querySelector<HTMLInputElement>('input:checked');
  return (POSTURES.find((posture) => posture === checked?.value) ?? 'open_palm') as Posture;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// ——— Camera and hand detection ———

async function enableCamera(): Promise<void> {
  if (cameraStream) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraStatus.textContent = getCameraErrorMessage(new DOMException('', 'NotSupportedError'));
    return;
  }

  cameraToggle.disabled = true;
  cameraStatus.textContent = 'Waiting for camera permission…';
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = cameraStream;
    video.hidden = false;
    overlay.hidden = false;
    cameraPlaceholder.hidden = true;
    await video.play();
    cameraToggle.textContent = 'Disable camera';
    cameraToggle.disabled = false;
    cameraStatus.textContent = 'Loading hand model…';
    await startDetection();
  } catch (error) {
    disableCamera(getCameraErrorMessage(error));
  }
}

function disableCamera(message = 'Camera off.'): void {
  if (session) cancelSession('Recording stopped because the camera was turned off. The take was not kept.');
  stopDetection();
  stopCameraStream(cameraStream);
  cameraStream = null;
  video.pause();
  video.srcObject = null;
  video.hidden = true;
  overlay.hidden = true;
  cameraPlaceholder.hidden = false;
  cameraToggle.textContent = 'Enable camera';
  cameraToggle.disabled = false;
  cameraStatus.textContent = message;
  lastHandStatus = '';
  showLiveReading(null);
  updateControls();
}

function stopDetection(): void {
  detectionSession += 1;
  if (detectionFrame !== null) cancelAnimationFrame(detectionFrame);
  detectionFrame = null;
  handLandmarker?.close();
  handLandmarker = null;
  clearHandDebug(overlay);
}

async function startDetection(): Promise<void> {
  stopDetection();
  const mySession = detectionSession;
  try {
    const detector = await createHandLandmarker();
    if (mySession !== detectionSession || !cameraStream) {
      detector.close();
      return;
    }
    handLandmarker = detector;
    cameraStatus.textContent = 'Camera on. Show your hand.';
    updateControls();

    let lastVideoTime = -1;
    const detect = (): void => {
      if (mySession !== detectionSession || !handLandmarker) return;
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const now = performance.now();
        const result = handLandmarker.detectForVideo(video, now);
        drawHandDebug(overlay, result, video.videoWidth, video.videoHeight);
        handleHand(result.landmarks[0] ?? null, result.handedness[0]?.[0]?.categoryName, now);
      }
      detectionFrame = requestAnimationFrame(detect);
    };
    detect();
  } catch {
    if (mySession === detectionSession) {
      cameraStatus.textContent = 'The camera is on, but the hand model could not be loaded.';
    }
  }
}

function handleHand(landmarks: NormalizedLandmark[] | null, handName: string | undefined, now: number): void {
  const hand: Hand | null = handName === 'Left' || handName === 'Right' ? handName : null;
  const status = landmarks ? `Hand detected · MediaPipe says: ${hand ? hand.toLowerCase() : 'unknown'} hand` : 'No hand in view.';
  if (status !== lastHandStatus) {
    cameraStatus.textContent = status;
    lastHandStatus = status;
  }

  if (session?.phase === 'recording' && landmarks && hand && now - session.lastFrameAt >= RECORD_FRAME_INTERVAL_MS) {
    session.frames.push(createFrame(landmarks, hand, now - session.startedAt));
    session.lastFrameAt = now;
  }

  showLiveReading(landmarks);
}

// ——— Recording takes ———

function startTake(): void {
  if (!handLandmarker || session || training) return;
  const now = performance.now();
  session = {
    phase: 'countdown',
    posture: selectedPosture(),
    phaseEndsAt: now + COUNTDOWN_SECONDS * 1000,
    startedAt: 0,
    lastFrameAt: -Infinity,
    frames: [],
    imageWidth: video.videoWidth,
    imageHeight: video.videoHeight,
    timer: window.setInterval(tickSession, 100),
  };
  recordMessage.textContent = '';
  tickSession();
  updateControls();
}

function tickSession(): void {
  if (!session) return;
  const now = performance.now();

  if (session.phase === 'countdown') {
    if (now < session.phaseEndsAt) {
      showCountdown(String(Math.ceil((session.phaseEndsAt - now) / 1000)), false);
      return;
    }
    session.phase = 'recording';
    session.startedAt = now;
    session.phaseEndsAt = now + RECORDING_SECONDS * 1000;
    session.imageWidth = video.videoWidth;
    session.imageHeight = video.videoHeight;
  }

  if (now < session.phaseEndsAt) {
    const secondsLeft = Math.ceil((session.phaseEndsAt - now) / 1000);
    showCountdown(`● Recording ${POSTURE_NAMES[session.posture]} · ${secondsLeft} s`, true);
    return;
  }
  finishTake();
}

function showCountdown(text: string, recording: boolean): void {
  countdown.hidden = false;
  countdown.classList.toggle('recording', recording);
  countdown.innerHTML = '';
  const label = document.createElement('span');
  label.textContent = text;
  countdown.append(label);
}

function finishTake(): void {
  if (!session) return;
  const finished = session;
  window.clearInterval(finished.timer);
  session = null;
  countdown.hidden = true;

  const frameCount = finished.frames.length;
  if (frameCount < MIN_FRAMES_PER_TAKE) {
    recordMessage.textContent = `Only ${frameCount} frames with a hand were seen, so this take was not kept. Keep your hand in view and try again.`;
  } else {
    newTakes.push({
      id: crypto.randomUUID(),
      posture: finished.posture,
      recordedAt: new Date().toISOString(),
      imageWidth: finished.imageWidth,
      imageHeight: finished.imageHeight,
      frames: finished.frames,
    });
    unsavedTakes = true;
    recordMessage.textContent = `Kept a ${POSTURE_NAMES[finished.posture]} take with ${frameCount} frames.`;
  }
  renderTakes();
  updateControls();
}

function cancelSession(message: string): void {
  if (!session) return;
  window.clearInterval(session.timer);
  session = null;
  countdown.hidden = true;
  recordMessage.textContent = message;
}

function handSummary(take: PostureTake): string {
  const right = take.frames.filter((frame) => frame.hand === 'Right').length;
  const left = take.frames.length - right;
  if (right > 0 && left > 0) return `right ${right} / left ${left} frames`;
  return right > 0 ? 'right hand' : 'left hand';
}

function renderTakes(): void {
  takeCounts.innerHTML = '';
  for (const posture of POSTURES) {
    const total = allTakes().filter((take) => take.posture === posture).length;
    const added = newTakes.filter((take) => take.posture === posture).length;
    const cell = document.createElement('div');
    const count = document.createElement('b');
    count.textContent = String(total);
    const note = document.createElement('small');
    note.textContent = added > 0 ? ` (${added} new)` : '';
    cell.append(count, POSTURE_NAMES[posture], note);
    takeCounts.append(cell);
  }

  takeList.innerHTML = '';
  if (newTakes.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = 'None yet.';
    takeList.append(empty);
  }
  newTakes.forEach((take, index) => {
    const item = document.createElement('li');
    const description = document.createElement('span');
    description.textContent = `${POSTURE_NAMES[take.posture]} · ${take.frames.length} frames · ${handSummary(take)}`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Delete';
    remove.addEventListener('click', () => {
      newTakes.splice(index, 1);
      unsavedTakes = newTakes.length > 0;
      recordMessage.textContent = 'Take deleted.';
      renderTakes();
      updateControls();
    });
    item.append(description, remove);
    takeList.append(item);
  });
}

function downloadNewTakes(): void {
  if (newTakes.length === 0) return;
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const fileName = `posture-recordings-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
  const blob = new Blob([JSON.stringify(createRecordingFile(newTakes))], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  unsavedTakes = false;
  recordMessage.textContent = `Downloaded ${fileName} with ${newTakes.length} take${newTakes.length === 1 ? '' : 's'}.`;
}

// ——— Training and checking ———

const nextPaint = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => window.setTimeout(resolve, 0)));

async function train(): Promise<void> {
  const takes = allTakes();
  if (training || session || posturesNeedingTakes(takes).length > 0) return;

  training = true;
  trainingProgress = 'Testing…';
  updateControls();
  await nextPaint();
  try {
    const matrix = await crossValidateByTake(takes, async (done, total) => {
      trainingProgress = `Tested group ${done} of ${total}…`;
      updateControls();
      await nextPaint();
    });
    renderConfusion(matrix);

    trainingProgress = 'Training the final model on every take…';
    updateControls();
    await nextPaint();
    model = trainPostureModel(takes);
    modelSource = 'trained';

    const tested = matrix.counts.flat().reduce((sum, count) => sum + count, 0);
    const correct = matrix.counts.reduce((sum, row, index) => sum + row[index], 0);
    const frames = takes.reduce((sum, take) => sum + take.frames.length, 0);
    trainingSummary = `${correct} of ${tested} test frames correct (${Math.round((100 * correct) / tested)}%), tested in ${matrix.foldCount} groups. The live model was trained on all ${frames} frames from ${takes.length} takes.`;
  } catch (error) {
    trainingSummary = `Training failed: ${messageOf(error)}`;
  } finally {
    training = false;
    trainingProgress = '';
    updateControls();
  }
}

function renderConfusion(matrix: ConfusionMatrix | null): void {
  const labels = matrix?.labels ?? [...POSTURES];
  const header = `<tr><th>Recorded ↓ / Model said →</th>${labels.map((label) => `<th>${POSTURE_NAMES[label]}</th>`).join('')}<th>Correct</th></tr>`;
  const rows = labels
    .map((label, actual) => {
      const row = matrix?.counts[actual];
      const total = row?.reduce((sum, count) => sum + count, 0) ?? 0;
      const cells = labels
        .map((_, predicted) => {
          const count = row?.[predicted];
          const className = count === undefined ? (actual === predicted ? 'diagonal' : '') : actual === predicted ? 'diagonal' : count > 0 ? 'confused' : '';
          return `<td class="${className}">${count ?? '–'}</td>`;
        })
        .join('');
      const share = row && total > 0 ? `${Math.round((100 * row[actual]) / total)}%` : '–';
      return `<tr><th>${POSTURE_NAMES[label]}</th>${cells}<td>${share}</td></tr>`;
    })
    .join('');
  confusionTable.innerHTML = header + rows;
}

// ——— Live test ———

function showLiveReading(landmarks: NormalizedLandmark[] | null): void {
  const reading =
    model && landmarks
      ? readPosture(model, landmarks, video.videoWidth, video.videoHeight, GESTURE_SETTINGS.postureMinConfidence)
      : null;

  if (!model) seenNow.textContent = 'Seen now: —';
  else if (!landmarks) seenNow.textContent = 'Seen now: no hand';
  else if (!reading) seenNow.textContent = 'Seen now: hand cannot be measured';
  else if (reading.posture === 'none' && reading.confidence < GESTURE_SETTINGS.postureMinConfidence) {
    seenNow.textContent = 'Seen now: None (not sure)';
  } else seenNow.textContent = `Seen now: ${POSTURE_NAMES[reading.posture]}`;

  for (const posture of POSTURES) {
    const probability = reading?.probabilities[posture];
    bars[posture].fill.style.width = `${(probability ?? 0) * 100}%`;
    bars[posture].value.textContent = probability === undefined ? '–' : `${Math.round(probability * 100)}%`;
  }
}

// ——— Buttons and status ———

function updateControls(): void {
  const missing = posturesNeedingTakes(allTakes());
  recordButton.disabled = !handLandmarker || session !== null || training;
  for (const input of postureChoices.querySelectorAll<HTMLInputElement>('input')) input.disabled = session !== null;
  downloadButton.disabled = newTakes.length === 0 || session !== null;
  trainButton.disabled = training || session !== null || missing.length > 0;

  if (training) trainStatus.textContent = trainingProgress;
  else if (missing.length > 0) {
    trainStatus.textContent = `Record at least ${MIN_TAKES_PER_POSTURE} takes of: ${missing.map((posture) => POSTURE_NAMES[posture]).join(', ')}.`;
  } else trainStatus.textContent = trainingSummary || `Ready to train on ${allTakes().length} takes.`;

  if (modelSource === 'project') modelStatus.textContent = 'Model: the one saved in the project.';
  else if (modelSource === 'trained') modelStatus.textContent = 'Model: trained just now in this page (not saved in the project).';
  else modelStatus.textContent = `No model yet. Record at least ${MIN_TAKES_PER_POSTURE} takes of each posture, then press Train.`;
}

async function loadProjectData(): Promise<void> {
  const problems: string[] = [];
  for (const [path, load] of Object.entries(recordingFiles)) {
    try {
      committedTakes.push(...parseRecordingFile(await load()));
    } catch (error) {
      problems.push(`${path.split('/').pop()}: ${messageOf(error)}`);
    }
  }
  for (const load of Object.values(modelFiles)) {
    try {
      model = parseSoftmaxModel(await load());
      modelSource = 'project';
    } catch (error) {
      problems.push(`postureModel.json: ${messageOf(error)}`);
    }
  }
  if (problems.length > 0) recordMessage.textContent = `Could not read: ${problems.join('; ')}`;
  renderTakes();
  updateControls();
}

// ——— Events ———

cameraToggle.addEventListener('click', () => {
  if (cameraStream) disableCamera();
  else void enableCamera();
});
postureChoices.addEventListener('change', () => {
  postureTip.textContent = TIPS[selectedPosture()];
});
recordButton.addEventListener('click', startTake);
downloadButton.addEventListener('click', downloadNewTakes);
trainButton.addEventListener('click', () => void train());

window.addEventListener('beforeunload', (event) => {
  if (unsavedTakes) event.preventDefault();
});
window.addEventListener('pagehide', () => {
  if (cameraStream) disableCamera();
});

postureTip.textContent = TIPS[selectedPosture()];
renderConfusion(null);
renderTakes();
updateControls();
void loadProjectData();
