# Development log

## 2026-12-02 — Project setup

Observation:
Initial project setup requested; no application implementation existed yet.

Reason:
Set up a reproducible client-side foundation before building the reader features.

Change:
Created a Vite + TypeScript application with Vitest, PDF.js, and MediaPipe Tasks Vision dependencies. Added the initial test environment, a minimal browser application, `.gitignore`, and npm scripts.

Checks:
Dependencies installed with npm and recorded in `package-lock.json`. `npm test` passed with 1 test file and 1 test. `npm run build` passed with Vite 8.4.0. The Vite development server returned HTTP 200 at `http://localhost:5174/` and served the application title.

After the change:
Pending student browser check: open the development-server address and confirm the minimal setup page appears.

Decision:
Pending student browser check.

## 2026-12-02 — Open and display a PDF

Observation:
The confirmed interface had no PDF processing yet.

Reason:
Add the first reader capability while keeping documents local to the browser.

Change:
Integrated PDF.js with a local file picker, two-page rendering, document replacement and closing, odd-page handling, and readable invalid-file feedback. The PDF manager releases the previous document before keeping the replacement and keeps the current document if a replacement fails to load.

Checks:
`npm test` passed with 2 test files and 6 tests. `npm run build` passed. The build includes the PDF.js worker. Manual PDF checks are pending.

After the change:
Pending student check with valid, odd-page, replacement, close, and invalid PDF files.

Decision:
Pending student check.

## 2026-12-02 — Enlarge PDF pages in the reading area

Observation:
The PDF pages were too small compared with the available reading area, with excessive empty space around them.

Reason:
Make both pages as large as possible while preserving their original proportions and keeping the two-page layout and sidebar unchanged.

Change:
Reduced the page-slot padding and kept the center seam minimal. The PDF renderer now calculates its maximum width and height from each page slot's actual inner space before choosing a proportional scale, so content is not stretched or cropped.

Checks:
`npm test` passed with 2 test files and 6 tests. `npm run build` passed.

After the change:
Pending student visual comparison with an opened PDF.

Decision:
Pending student confirmation.

## 2026-12-02 — Experiment: recognize page-turning swipes

Observation:
Step 6 detected landmarks, but no custom gesture recognition had been added.

Reason:
Experiment with the Step 7 open-palm swipe behavior while keeping it separate from PDF actions until the gesture is manually checked.

Change:
Added a testable swipe recognizer with a stable open-palm start, clear horizontal movement threshold, mirrored-preview direction mapping, one-action-per-swipe arming, cooldown, and cancellation when the hand is lost. Connected its posture, phase, and recognized action to the optional debug readout only. The recognizer does not control page navigation on this branch.

Checks:
`npm test` passed with 5 test files and 19 tests. `npm run build` passed.

After the change:
Pending student check with both hands: enable debug mode and perform left and right open-palm swipes.

Decision:
Pending experimental branch check.

## 2026-12-02 — Fix pinch direction recognition

Observation:
The model showed the `pinch` posture, but pinch-in and pinch-out actions were not being recognized reliably.

Reason:
Keep an already-started pinch gesture active while its thumb-index distance changes, even when the separated fingers temporarily resemble the pointing posture.

Change:
Preserved active pinch state before applying pointing classification. Added a regression test covering a valid pinch transitioning into the separated-finger distance used by pinch-out.

Checks:
`npm test` passed with 5 test files and 22 tests. `npm run build` passed.

After the change:
Pending student check of pinch apart and pinch together in debug mode.

Decision:
Pending experimental branch check.

## 2026-12-02 — Experiment: recognize zoom, movement, and reset gestures

Observation:
The experimental branch recognized open-palm swipes, but the remaining custom gestures were not yet classified.

Reason:
Recognize pinch zoom, pointing movement, and a held V-sign reset while keeping all gesture output disconnected from the PDF reader for separate validation.

Change:
Added normalized thumb-index pinch tracking for zoom in/out, pointing-posture movement detection, and a held V-sign reset with one action per hold. The recognizer distinguishes pinch from pointing, uses stable posture timing, cooldowns, and end-of-gesture re-arming. Debug mode now reports all gesture actions; no reader action is triggered.

Checks:
`npm test` passed with 5 test files and 21 tests. `npm run build` passed.

After the change:
Pending student experimental check of pinch apart/together, pointing movement, held V-sign, and existing swipes.

Decision:
Pending experimental branch check.

## 2026-12-02 — Detect hand landmarks

Observation:
The camera preview worked, but hand detection and landmark visualization were not yet implemented.

Reason:
Integrate the pre-trained MediaPipe Hand Landmarker so one hand can be detected locally from the live camera stream before gesture recognition is added.

Change:
Added the official local Hand Landmarker model, MediaPipe Tasks Vision setup in `VIDEO` mode with one hand, a single cancellable video-frame loop, and cleanup when the camera is disabled or the page closes. Added an optional debug checkbox that overlays the detected 21-point hand landmarks and connections on the mirrored preview. No gesture classification or PDF control was added.

Checks:
`npm test` passed with 4 test files and 14 tests. `npm run build` passed. The build includes the local model path and MediaPipe runtime integration.

After the change:
Pending student check: enable the camera, wait for the model, move either hand in view, toggle debug landmarks, and remove the hand.

Decision:
Pending student confirmation.

## 2026-12-02 — Connect webcam controls

Observation:
The camera card was only a disabled placeholder and did not request or display a webcam stream.

Reason:
Allow the student to enable and disable the webcam manually while keeping PDF reading usable without camera access.

Change:
Connected the camera button to browser `getUserMedia` with video-only access. Added a local mirrored video preview, camera status messages, permission and unavailable-camera error handling, stream-track cleanup on disable, re-enable support, and page-unload cleanup. No hand detection loop was added.

Checks:
`npm test` passed with 3 test files and 13 tests. `npm run build` passed.

After the change:
Pending student check: enable the camera, allow or deny permission, disable it, and enable it again.

Decision:
Pending student confirmation.

## 2026-12-02 — Improve PDF rendering resolution

Observation:
The PDF appeared slightly blurry at its displayed size.

Reason:
Render each page with enough internal canvas pixels for the display size, including high-density screens, instead of enlarging a low-resolution canvas with CSS.

Change:
Separated the canvas CSS dimensions from its internal pixel dimensions. PDF.js now renders at the fitted display scale multiplied by `window.devicePixelRatio` (bounded to a practical maximum), while CSS dimensions remain unchanged. The same calculation is repeated during zoom and reading-area resize re-renders.

Checks:
`npm test` passed with 2 test files and 11 tests. `npm run build` passed.

After the change:
Pending student visual check of text sharpness at 100% and after zooming.

Decision:
Pending student confirmation.

## 2026-12-02 — Add manual zoom and document movement

Observation:
The reader had a fitted 100% view but no working manual zoom or movement controls.

Reason:
Allow text to be enlarged, move around all parts of the zoomed document, and return to the fitted view without allowing content to move beyond the document bounds.

Change:
Added bounded zoom controls from 100% to 300%, a reset control, and directional movement controls. At 100%, the existing proportional fit is used. Above 100%, each page expands its layout width and the book shell scrolls to expose the full zoomed document; movement controls scroll by bounded browser amounts and remain disabled at the fitted view.

Checks:
`npm test` passed with 2 test files and 10 tests. `npm run build` passed.

After the change:
Pending student check of zooming, movement in both directions, boundaries, and reset.

Decision:
Pending student confirmation.

## 2026-12-02 — Add manual page navigation

Observation:
The reader displayed the first PDF spread but did not yet provide working manual navigation.

Reason:
Allow movement through consecutive two-page spreads, direct page access, and safe handling at document boundaries.

Change:
Connected the previous and next controls to the reader state, enabled the page input for open documents, mapped direct page requests to the spread containing that page, displayed the current spread and total page count, and restored the previous value for invalid page numbers. Added boundary tests for navigation.

Checks:
`npm test` passed with 2 test files and 9 tests. `npm run build` passed.

After the change:
Pending student check with a multi-page PDF, including first/last spread navigation and invalid page numbers.

Decision:
Pending student confirmation.

## 2026-12-02 — Maximise the viewport reading area

Observation:
The reader used a fixed-height book area and had more header, margin, padding, and control spacing than necessary around the PDF.

Reason:
Use the available browser viewport more effectively while keeping both pages fully visible at 100% zoom and reserving scrolling for zoomed content.

Change:
Made the application and workspace fill the dynamic viewport height. The reader panel now uses a flexible book stage, with compact reader-only spacing and controls. Sidebar styles and functionality were unchanged.

Checks:
`npm test` passed with 2 test files and 6 tests. `npm run build` passed.

After the change:
Pending student visual check at the default browser size and a resized viewport.

Decision:
Pending student confirmation.

## 2026-12-02 — Fit both PDF pages at 100 percent

Observation:
At the default zoom level, the two PDF pages could require horizontal or vertical scrolling inside the reading area.

Reason:
Make both pages fully visible at 100% while preserving their original proportions.

Change:
Changed PDF.js page rendering to calculate a fit scale from each page's available half-width and the reading area's height. The page canvases remain aspect-ratio preserving, and the book shell can still scroll if a later display state exceeds its available area.

Checks:
`npm test` passed with 2 test files and 6 tests. `npm run build` passed.

After the change:
Pending student visual check at the default zoom level.

Decision:
Pending student confirmation.

## 2026-12-02 — Hide the empty state when a PDF is open

Observation:
The “Import a PDF to begin reading” placeholder remained visible above the PDF after a document was imported.

Reason:
Ensure the placeholder and the rendered PDF pages are mutually exclusive and that the hidden element does not occupy layout space.

Change:
Added explicit hidden-state CSS for the `.book` and `.book-empty-state` elements so their `hidden` attributes override their display styles. Loading a PDF now hides the placeholder; closing it shows the placeholder again.

Checks:
`npm test` passed with 2 test files and 6 tests. `npm run build` passed.

After the change:
Pending student check of import and close behavior.

Decision:
Pending student confirmation.

## 2026-12-02 — Adapt the prototype book renderer

Observation:
The attached prototype achieved the desired PDF layout with a flex `.book`, equal `.page` elements, and canvases sized with `width: 100%` and `height: auto`.

Reason:
Use the prototype's simpler rendering approach so two adjacent PDF pages fill the reading width, preserve their proportions, and scroll vertically when necessary.

Change:
Adapted the current TypeScript PDF viewer to use `.book-shell > .book > .page > canvas`. PDF.js renders each canvas at a stable rendering scale, while the page canvas CSS fills its equal-width page and keeps automatic height. The existing PDF manager, page-pair logic, sidebar, and unrelated features were kept.

Checks:
`npm test` passed with 2 test files and 6 tests. `npm run build` passed.

After the change:
Pending student visual check against the attached prototype layout.

Decision:
Pending student confirmation.

## 2026-12-02 — Simplify the open-book PDF display

Observation:
The PDF viewer still had extra page containers, beige backgrounds, empty margins, and visual gaps around the rendered pages.

Reason:
Display consecutive PDF pages directly side by side as the open book, using a simpler rendering structure while leaving the rest of the interface unchanged.

Change:
Replaced the page-container and center-seam structure with two direct canvas elements in the book stage. The empty state is shown only when no PDF is open; loaded canvases retain their PDF proportions without CSS stretching.

Checks:
`npm test` passed with 2 test files and 6 tests. `npm run build` passed.

After the change:
Pending student visual check with an opened PDF.

Decision:
Pending student confirmation.
