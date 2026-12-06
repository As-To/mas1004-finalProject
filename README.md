# Hands-Free Digital Cookbook

Data & AI - Final Project

## Why this project

I enjoy cooking and baking, and I often use digital cookbooks
on my computer. However, when I cook, my hands are often dirty
or covered with flour. Turning a page or zooming in requires
touching the keyboard or the trackpad, which is inconvenient.

The goal of this project is to build a PDF reader that can be
controlled with hand gestures using the computer's webcam.

The application is mainly designed for cooking, but it should
work with any PDF document.

## What the application does

The application is a web application for desktop and laptop
computers.

The user opens a PDF from their computer, finds the recipe
they want to follow, and enables gesture control. They can
then read and interact with the document without touching
their computer.

The usual mouse and keyboard controls remain available,
even when gesture control is enabled.

## Opening a PDF

- Open a local PDF using an import button.
- Keep only one document open at a time.
- Close or replace the current document without restarting
  the application.
- Do not keep the document or the reading position after
  the application is closed.

There is no personal library and no user account.

## Reading a PDF

The reader should allow the user to:

- View two pages side by side, like an open book.
- Move to the next or previous pair of pages.
- Go directly to a given page number.
- Zoom in and out.
- Move around the document when zoomed in.
- Reset the zoom to the initial view.
- Search for a word or a recipe in the document and go to
  the corresponding page.

The search is based on the text available in the PDF.
Recognition of text in scanned pages is not required.

All these actions must work with the usual manual controls,
without using the webcam.

## Controlling the reader with hand gestures

The user should be able to perform the following actions
without touching the computer:

| Gesture | Action |
| --- | --- |
| Open palm, swipe left | Next pair of pages |
| Open palm, swipe right | Previous pair of pages |
| Move the thumb and index finger apart | Zoom in |
| Move the thumb and index finger together | Zoom out |
| Raise the index finger and move the hand | Move around the zoomed document |
| Hold a V sign with the index and middle fingers | Reset zoom |

Every gesture must work with one hand, either the left
or the right hand.

The user can enable or disable gesture control manually.
Once enabled, gesture recognition runs continuously.

No additional visual or audio feedback is required when
a gesture is recognised. The change in the document itself
provides feedback to the user.

## Accidental gestures

The user will be moving their hands naturally while cooking.
These movements should not be interpreted as commands.

For example, mixing ingredients, holding a spoon or picking
up food should not turn a page or change the zoom.

A gesture should be recognised only when its posture and
movement meet the required conditions. A single swipe
should turn only one pair of pages.

The first version should include simple mechanisms to
prevent accidental actions. These mechanisms can be
adjusted after testing the application while cooking.

If continuous gesture recognition causes too many accidental
actions, an additional activation gesture may be considered
later.

## The AI component

Use a pre-trained hand detection model, MediaPipe Hand
Landmarker, to detect the hand and its 21 landmarks from
the webcam.

The application uses these landmarks to recognise hand
postures and movements over time, and translates them into
reader actions.

There is no need to collect a training dataset or train
a new model.

The PDF and webcam images should be processed locally in
the browser. They should not be uploaded to a server.

## User interface

Keep the interface simple and minimal.

The interface should have:

- A large reading area displaying two pages side by side.
- A right sidebar with the webcam preview, camera status,
  camera controls and PDF import button.
- Easily accessible manual reading controls.

The document should remain the main focus of the interface.

## Using the application in real life

A working application is not necessarily a useful one.

Once the first version works, I will use it while actually
cooking and observe what happens.

In particular:

- Are the gestures easy and comfortable to perform?
- Does the application recognise the gestures I intend
  to perform?
- Do natural cooking movements trigger unwanted actions?
- Can I comfortably read and navigate the document without
  touching my computer?

I will write down the problems I encounter, decide what
to change, and ask the agent to implement the changes.

After each change, I will use the application again to see
whether it improves the experience.

Keep these observations and decisions in `LOG.md`.

## What is not part of this project

- User accounts.
- A personal cookbook library.
- Permanent document storage.
- Reading history or saved reading positions.
- A backend or a database.
- A mobile or tablet version.
- Guaranteed offline use.
- PDF editing or annotation.
- AI-based recipe generation or semantic search.

## Working with the coding agent

The coding agent does all the implementation work,
including setting up the project, writing the code,
installing dependencies, running tests and fixing errors.

I decide what the application should do, test it in real
conditions, and decide which improvements to make.

`PLAN.md` gives the implementation steps and a check
for each step.

`AGENTS.md` gives the technical instructions and the
rules the coding agent must follow.

Follow the plan one step at a time. A step is not done
because the agent says it is done. It is done when
the check passes.

## Development commands

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Run the automated tests:

```bash
npm test
```

Build the application:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Installation

You need:

- Node.js 22.13 or later. The project was last checked with
  Node.js 26.14.
- A recent desktop browser. The automated browser checks were
  run in Google Chrome.
- A webcam, for the gestures only.

```bash
git clone https://github.com/As-To/mas1004-finalProject.git
cd mas1004-finalProject
npm ci
npm run dev
```

Open the address shown in the terminal, usually
`http://localhost:5173/`. Browsers only give access to the webcam
on `localhost` or over HTTPS.

The first time the camera is enabled, the browser downloads the
MediaPipe runtime from `cdn.jsdelivr.net`, so an internet
connection is needed at that moment. The hand model itself is
in the repository (`public/models/hand_landmarker.task`).

## Using the application

1. Click **Import PDF** and choose a PDF on the computer.
   **Close document** closes it. Importing another PDF replaces it.
2. Read with the controls under the pages: previous and next
   pair of pages, page number, zoom out, zoom in, **Reset view**,
   and four arrows to move around the document when it is
   zoomed in.
3. To find a recipe, type a word or a phrase in **Search** and
   press Enter. The pages that contain it are listed. Click a
   result to display that page.
4. Click **Enable camera** and allow access to the webcam.
   Gesture control stays on until **Disable camera** is clicked.
   The buttons keep working while it is on.

## How to perform the gestures

Keep one hand in view of the webcam. Every gesture starts with
a short pause in its posture, so that ordinary movements are
not taken for commands.

| Action | How to do it |
| --- | --- |
| Next pair of pages | Raise an open hand, fingers up. Hold it still for a moment, then swipe to your left. |
| Previous pair of pages | The same, swiping to your right. |
| Zoom in | Fold the middle, ring and little fingers. Bring the thumb and index fingertips together, hold still for a moment, then move them apart. |
| Zoom out | The same posture, starting with thumb and index finger apart, then bringing them together. |
| Move around the document | Raise the index finger alone, thumb folded in, then move the hand. The view follows the hand. Only when zoomed in. |
| Reset zoom | Hold a V sign for a little over half a second. Only when zoomed in. |

A few things to know:

- After a swipe, lower or close the hand before the next one.
  Moving the open hand back does nothing.
- One zoom gesture goes in one direction. The further the
  fingers move, the more it zooms. Open or lower the hand
  before zooming the other way.
- For the zoom, the fingertips must be visible beside the palm.
  Fingertips hidden in front of the palm look like a fist.
- Gestures do nothing when no PDF is open or when the camera
  is disabled.

### When a gesture does not work

Tick **Debug mode** under the camera preview. It draws the hand
landmarks on the preview and shows the detected posture, the
state of each finger, what the application is waiting for, and
the last recognised action. If an action was recognised but not
applied, it says why. Debug mode is off by default.

### Adjusting the gestures

All thresholds and timings are in `src/gestureConfig.ts`, with a
comment for each. They are starting values.

## Privacy

- The PDF is read by the browser and is never uploaded. Nothing
  is kept after the page is closed: no cookies and no browser
  storage.
- The webcam images are analysed in the browser by the MediaPipe
  Hand Landmarker model. They are not recorded and not sent
  anywhere. Sound is never requested.
- The page is only allowed to connect to itself and to
  `cdn.jsdelivr.net`, where the MediaPipe runtime is downloaded.
  This is a rule in `index.html` that the browser enforces.
- The MediaPipe library tries to send usage statistics to Google
  about once a minute (counters and timings, no images). The
  rule above blocks it. The browser console then shows a
  "refused to connect" message, which is expected.

## How the code is organised

| File | Role |
| --- | --- |
| `src/main.ts`, `src/style.css` | The interface. |
| `src/pdfReader.ts` | Loading and drawing PDF pages with PDF.js. |
| `src/pdfSearch.ts` | Text search in the open document. |
| `src/reader.ts` | Reader state and reader actions, shared by the buttons and the gestures. |
| `src/camera.ts`, `src/handDetection.ts` | Webcam and MediaPipe Hand Landmarker. |
| `src/handPosture.ts` | Reading one frame of landmarks: finger states and posture. |
| `src/gestureRecognizer.ts` | Recognising gestures from postures and movement over time. |
| `src/gestureConfig.ts` | Gesture thresholds and timings. |
| `src/gestureControl.ts` | Deciding which recognised gestures may act on the reader. |
| `src/gestureDebug.ts` | The text shown in debug mode. |
| `src/testing/` | Simulated hands, real hand landmarks and small PDFs used by the tests. |

## Tests

`npm test` runs the automated tests. They cover page navigation,
zoom and movement limits, search, replacing a document, gesture
recognition from simulated landmark sequences, protection
against repeated or accidental actions, and the link between
gestures and reader actions.

The gesture tests use a simulated hand and landmarks detected on
photographs of real hands. They check the recognition logic.
They do not show that a webcam recognises a real gesture, or
what happens while cooking.

## Known limitations

- The gesture thresholds are starting values. They have not
  been adjusted from real use while cooking. See `LOG.md` for
  what has and has not been checked.
- One hand at a time. If two hands are visible, gestures in
  progress may be cancelled.
- The zoom posture needs the middle, ring and little fingers
  folded. A pinch with those fingers extended is not accepted.
- A raised open hand that pauses and then moves sideways turns
  the page, whether it was meant or not. There is no activation
  gesture.
- After a zoom change, the view goes back to the top left
  corner of the pages.
- Search only finds text that the PDF contains. Scanned pages
  are not searchable, and matches are not highlighted on the
  page.
- When the camera cannot start, the status shows "Error"
  without explaining the reason.
- The first use of the camera needs an internet connection.
- Desktop and laptop browsers only.

