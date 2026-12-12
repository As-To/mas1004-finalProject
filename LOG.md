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

## 2026-12-03 — Allow a taller scrollable reading area

Observation:
The reading area still needed more height, even if the overall web page had to scroll vertically.

Reason:
Give the PDF more vertical room without changing the current width or column layout.

Change:
Removed the application’s fixed viewport-height cap and gave the workspace additional vertical height. The page can now scroll vertically while the reader keeps the same width and sidebar column.

Checks:
Pending visual check; automated functionality is unchanged.

After the change:
Pending student visual check.

Decision:
Pending student confirmation.

## 2026-12-03 — Increase reading-area height

Observation:
The beige PDF display area needed more vertical space while its width, layout, colors, and functionality were already suitable.

Reason:
Make the PDF easier to read by giving the flexible reading area more of the available browser height.

Change:
Reduced only vertical spacing around the reader: app top/bottom padding, top-bar margin, reader-panel padding, heading spacing, and control offset. The reading area now receives the recovered height without changing the column widths, palette, layout structure, or behavior.

Checks:
Pending visual check; automated functionality is unchanged.

After the change:
Pending student visual check.

Decision:
Pending student confirmation.

## 2026-12-03 — Refresh cooking-app visual design

Observation:
The interface needed a stronger cooking-app visual identity with clearer typography, spacing, alignment, and a warmer color palette.

Reason:
Make the PDF reader feel polished and cooking-oriented while keeping the document as the main focus and preserving all existing controls.

Change:
Refreshed the interface styling with white, cream (`#FFF8F0`), orange (`#EA580C`), and charcoal (`#292524`). Improved heading hierarchy, control spacing, borders, shadows, focus states, sidebar cards, camera preview styling, and responsive layout without changing the TypeScript behavior or DOM functionality.

Checks:
`npm test` passed with 4 test files and 14 tests. `npm run build` passed.

After the change:
Pending student visual check at the running development server.

Decision:
Pending student confirmation.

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

## 2026-12-03 — Gesture lab for training a posture classifier

Observation:
The student asked: "create some sort of demo page to verify whether the hand gestures are correctly recognized by the model." The application could detect hand landmarks but did not recognise any gesture yet.

Reason:
The student wanted to train a gesture recognition model ("i want to brainnstorm on how to traoin a gesture recognition model"). After comparing options, the student chose to train a posture classifier on hand landmarks while hand movement stays rule-based ("go with option 1"), and asked: "make the page use the camera so that i can styart training".

Student decisions recorded during the discussion:
- Zoom posture: "ok to open" (thumb and index pinch, the other three fingers raised).
- Landmark recordings are committed to the public GitHub repository ("commit them").
- Training runs in the lab page ("in the lab page"); `npm run train` will rebuild the model from the committed recordings.
- The lab page layout follows the mockup ("the layout is fine").

Change:
Added a separate gesture lab page (`gesture-lab.html`, not linked from the reader) with camera and landmarks, recording of 5-second takes per posture (open palm, pointing, V sign, OK zoom, none), download of the recorded takes as JSON, training of a softmax-regression posture classifier in the browser, a results table from cross-validation by take, and a live test showing the probability of each posture. Only landmark positions are recorded, never camera images. Added the posture feature extraction (wrist-relative, rotation and hand-size normalised, aspect-corrected, mirrored copies for both hands), the classifier, the recording file format, training and cross-validation code, and a single gesture settings file (posture confidence threshold 0.7, a starting value). README.md, AGENTS.md and PLAN.md have not been updated yet; they still say there is no training, pending the student's approval of the wording.

Checks:
`npm test` passed with 8 test files and 44 tests (30 new tests for features, classifier, recording files, training and cross-validation, using made-up synthetic hands). `npm run build` passed and includes both pages. The lab page loaded in headless Chrome without errors, before any camera use. Real camera recording and training have not been tried yet.

After the change:
Pending student check: open the lab page, enable the camera, record takes, train and try the live test.

Decision:
Pending student check.
## 2026-12-03 — Step 7: recognise page-turning swipes

Implemented:
- `src/handPosture.ts` reads one frame of landmarks: hand size, palm centre, and whether each finger is extended, folded or unclear. An open palm is four extended fingers, whatever the thumb does. It works for either hand and does not depend on the hand pointing up.
- `src/gestureRecognizer.ts` follows the open palm over time. The palm must first be held still (200 ms), then travel at least 1.2 hand sizes sideways within 600 ms. Distances are measured in hand sizes, so they do not depend on the distance to the camera.
- A swipe to the student's left gives `next-pages`, a swipe to the right gives `previous-pages`. The camera image is not mirrored, so the direction is the one seen in the mirrored preview.
- One swipe gives one action. After it, the open palm has to disappear (hand lowered, closed or out of view) and a 700 ms cooldown has to pass before another swipe is accepted. Moving the open hand back does nothing.
- Rejected: movements that are too short, too slow, vertical or diagonal, a hand that is already moving when it appears, a closed or half-closed hand, a one-frame jump of the detected hand. Losing the hand cancels the swipe.
- All thresholds are in `src/gestureConfig.ts`.
- Debug mode (the "Debug mode" checkbox, off by default) now also shows the posture, the finger states, what the recogniser is waiting for and the last recognised action. The gestures are not connected to the PDF reader.

Checks:
- `npm test`: 7 test files, 55 tests passed. The gesture tests use simulated landmark sequences, plus landmarks that MediaPipe detected on 11 real photographs of hands (open hands, fist, pointing, V sign, thumb up, pinches).
- `npm run build` passed.
- Run by the agent in headless Chrome, with the webcam replaced by a real photograph of an open hand moved across a canvas: the model loaded, the open palm was detected, sliding it gave `next-pages`, sliding it back with the palm open gave nothing, and after the hand left and came back the opposite slide gave `previous-pages`. A photograph of a fist moved the same way gave nothing.

Remaining problems:
- None of this has been tried with a real hand in front of a real webcam. A photograph sliding across the image has no motion blur and no natural hand movement.
- The thresholds are starting values. They have not been checked while cooking.
- Node.js was not installed on the computer used for this step. Node.js 26.14.0 was installed to run the tests.

Student check:
Pending. Enable the camera, tick "Debug mode", and try both swipes with each hand: raise an open palm, hold it still for a moment, then swipe.

## 2026-12-03 — Step 8: recognise zoom, movement and reset gestures

Implemented:
- Three more postures in `src/handPosture.ts`. Pointing: index extended, the other three fingers folded, thumb tucked in. V sign: index and middle extended, ring and little fingers folded. Zoom posture: the other three fingers folded, with thumb and index either touching or both stretched out. Pointing and the zoom posture differ only by the thumb. A thumb halfway between the two is not recognised as either.
- Zoom: the zoom posture must first be held with the fingers not moving (250 ms). Then each change of the thumb-to-index distance gives one `zoom-in` or `zoom-out` step (0.25 hand sizes for the first step, 0.15 for each further one). The distance is divided by the hand size, so moving the hand towards the camera does not zoom. One gesture zooms in one direction only: relaxing the fingers afterwards does not undo the zoom. The other direction is accepted once the posture has been released.
- Movement: after the pointing posture has been held for 150 ms, the movement of the palm gives `move` actions. Moving the hand to the student's right shows what is further right, moving it down shows what is further down (the same directions as the manual buttons). Small trembling is ignored and the movement stops when the posture is lost.
- Reset: a V sign held for 600 ms gives one `reset-zoom`. It cannot repeat until the V sign has been released.
- The page-turning swipes are unchanged.
- Debug mode also shows the thumb state, the thumb-to-index distance and the new actions. The gestures are still not connected to the PDF reader.

Checks:
- `npm test`: 7 test files, 111 tests passed. `npm run build` passed.
- Each protection was switched off in turn (steady start, single direction, two-frame confirmation, one reset per hold, dead zone, jump filter, pointing delay) and each time at least one test failed, so the tests do depend on them.
- Run by the agent in headless Chrome with real photographs as the camera image: a pointing hand moved left and down gave `move` actions in the matching directions, a V sign gave nothing after 0.45 s and exactly one `reset-zoom` over 3 s, a fist gave nothing, and an open palm still gave `next-pages`.

Remaining problems:
- The zoom gesture has only been checked with simulated landmarks. I found no usable real footage of a thumb and index finger moving apart, so the first real check of zooming is the student's.
- The zoom posture needs the middle, ring and little fingers folded. A pinch made with those fingers extended (an "OK" sign) is not accepted, because opening it would end in an open palm.
- Touching fingertips hidden in front of the palm look like a fist in the image and are not accepted. The pinch has to be visible beside the palm.
- A real photograph of a hand gripping an object, thumb on a curled index finger, was first read as the zoom posture. The rule was tightened so that it is not. Holding a utensil may still come close to this posture.
- Nothing has been tried with a real hand in front of a real webcam.

Student check:
Pending. With "Debug mode" on, try each gesture with both hands: thumb and index apart and together (other fingers folded, hold still first), raised index finger moving, V sign held, and the swipes again.

## 2026-12-03 — Step 9: connect the gestures to the PDF reader

Implemented:
- `src/reader.ts` holds the reader state (pages, current pair, zoom) and the reader actions: `next-pages`, `previous-pages`, `go-to-page`, `zoom-in`, `zoom-out`, `reset-zoom` and `move`. The page-pair and zoom helpers moved there from `src/pdfReader.ts`, which now only loads and draws PDFs.
- Every manual control and every gesture now goes through one `dispatch` function in `src/main.ts`, so they use exactly the same actions.
- `src/gestureControl.ts` decides which recognised gestures may act: none without an open PDF, and `move` and `reset-zoom` only when the document is zoomed in. Debug mode shows when an action was ignored and why.
- Gestures in progress are cancelled when the hand is lost, when the camera is disabled, and when the document is closed or replaced.
- Page renders are now queued. PDF.js cannot draw twice on the same canvas at once, and several zoom steps in a second would have collided.
- The movement buttons still move by 180 pixels per click. Movement stays inside the zoomed document.
- If the hand model cannot be loaded, the camera status now reads "Hand model failed" instead of staying on "On".

Checks:
- `npm test`: 9 test files, 151 tests passed, including integration tests that send simulated hand movements through recognition and into the reader state. `npm run build` passed.
- Run by the agent in headless Chrome on `Bowls-Foods-Booklet.pdf` (11 pages), 35 checks, all passed. Manual: next, previous, go to page, invalid page number, six quick zoom clicks, movement and its limits, reset. Gestures, with real photographs as the camera image: a swipe turned to the next pair and another back; pointing and a V sign did nothing at 100% and were reported as ignored; at 200% pointing moved the view right and down and could not push it past the corner; a held V sign restored 100%. With the camera disabled a swipe did nothing. With no document a swipe was recognised and ignored. An invalid file gave the error message and the application kept working.

Remaining problems:
- The zoom gesture reached the reader only in the simulated tests, not with real images (see Step 8).
- After any zoom change the view goes back to the top left corner of the pages. This was already the behaviour of the zoom buttons, so gestures inherit it.
- Nothing has been tried with a real hand in front of a real webcam.

Student check:
Pending. Open a PDF, enable the camera and try every gesture, then check that the buttons still work while the camera is on and that nothing happens when it is off.

## 2026-12-03 — Step 10: review of the protections against accidental gestures

Review:
The recognition logic was read again with ordinary kitchen movements in mind. What was already in place: every gesture needs a stable starting posture (palm held still, fingers steady, pointing or V sign held), enough movement, and no gesture is recognised from a single frame. A page turn needs the open palm to disappear and a cooldown before the next one. Losing the hand cancels the gesture in progress. Nothing reaches the reader without an open PDF.

Three gaps were found and closed:
- An open hand in any direction could start a swipe, for example a hand reaching in sideways, pausing, then pulling back. The open hand must now be raised, fingers up within 60 degrees, while it is held still. It may lean over once the swipe has started.
- When two hands are visible, the detection can jump from one to the other, which looked like a very fast movement. A hand "moving" faster than 30 hand sizes per second now cancels the gesture in progress.
- If no video frame arrives for more than 400 ms (browser tab in the background, computer busy), the gesture in progress is cancelled instead of continuing from old positions.

All three values are in `src/gestureConfig.ts` (`swipe.maxTiltDegrees`, `general.maxHandSpeed`, `general.maxFrameGapMs`).

Checks:
- `npm test`: 10 test files, 167 tests passed. `npm run build` passed. The new file `src/accidentalGestures.test.ts` simulates stirring, reaching across and taking something, an open hand resting sideways or fingers down, waving, opening and closing the hand, postures that only pass by, a hand held still, detection jumping between two hands, flickering detection, missing frames and a hand too far away. None of them sends an action to the reader, and an intentional swipe still works afterwards.
- Switching each of the three new protections off made at least one test fail.
- Run by the agent in headless Chrome with real photographs: a real open hand with the fingers down, held then slid sideways, did not turn the page (debug status: "raise the open hand, fingers up"); a fist moved in circles, an open hand crossing the view without stopping, and an open hand jumping between two places did not turn the page; an intentional swipe afterwards did.
- Across four camera off/on cycles the hand detection restarted each time (first detection about 0.3 s after enabling) and ran at 29 to 47 detections per second on this computer, which was busy with other work at the time.

Remaining problems:
- These are simulations and still photographs. They do not show what happens with real hands while cooking. That is Step 10's manual check and Step 12, which only the student can do.
- A raised open hand that pauses and then moves sideways is a swipe, whether it was meant or not. So is thumb and index finger held steady and then moved apart with the other fingers folded.
- When the computer is very busy and frames arrive late, gestures are cancelled rather than recognised. On a slow computer this may make gestures harder to perform.

Student check:
Pending. Open a PDF, enable the camera and move your hands as you would while cooking: hold a spoon, mix, pick something up, reach past the computer. Then try the intentional gestures again.

## 2026-12-03 — Step 11: search inside the document

Implemented:
- `src/pdfSearch.ts` reads the text of each page with PDF.js the first time a search is made, and keeps it in memory until the document is closed. There is no OCR and no AI: only the text that the PDF contains.
- The search ignores upper and lower case and accents ("creme brulee" finds "Crème brûlée"), and finds a phrase that continues on the next line.
- A new "Search" card in the sidebar, between the document card and the camera card: a field, a button, a message and the list of matching pages. Each result shows the page number, the number of matches and the text around the first match. Selecting a result sends the same `go-to-page` action as the page number field.
- Messages: how many pages contain the text, "No page contains …" when nothing is found, and "This document has no text to search. It may be a scan." for a document made only of images.
- The search field and the results are emptied whenever a document is opened or closed. An answer that arrives after the document changed is ignored.
- `src/testing/testPdf.ts` writes small PDF files with known text for the tests, so no outside document is needed.

Checks:
- `npm test`: 11 test files, 186 tests passed. `npm run build` passed. The search tests include real PDF files (a 6-page cookbook, a 3-page document, a document without text) opened with PDF.js, and cover opening, searching, going to a result and replacing the document.
- Run by the agent in headless Chrome, 30 checks, all passed: "lemon cake" gave pages 2 and 5 and selecting page 5 displayed pages 5-6; "creme brulee" gave pages 2 and 6; "chocolate" gave the "No page contains" message; opening another PDF emptied the field and the results, and the previous document was no longer searched; a PDF without text gave the scan message; in `Bowls-Foods-Booklet.pdf` "chicken" gave 5 pages; after a search a swipe still turned the page and the buttons still worked; closing the document emptied the results.

Remaining problems:
- When results are listed, the camera card moves down the sidebar and may be partly below the visible part of the window. The position of the search card is the student's decision.
- Matches are not highlighted on the page itself, only listed in the sidebar.

Student check:
Pending. Open a cookbook, search for a recipe or an ingredient, select a result, search for something that is not there, then open another PDF.

## 2026-12-03 — Steps 12 and 13: not done

Step 12 (using the application while cooking) and Step 13 (one change at a time, chosen from what was observed) are the student's. They have not been done. There are no cooking observations in this log yet, and none of the gesture thresholds has been adjusted from real use.

## 2026-12-03 — Step 14: final check

Review against README.md:

| Requirement | Status |
| --- | --- |
| Open a local PDF with an import button, one document at a time, close or replace it | Met in the automated tests and the browser checks. |
| Nothing kept after the application is closed | Met: the source uses no storage (guarded by a test). |
| Two pages side by side, next and previous pair, go to a page | Met in the automated tests and the browser checks. |
| Zoom in, zoom out, move around when zoomed, reset the zoom | Met in the automated tests and the browser checks. |
| Search for a word and go to the page | Met in the automated tests and the browser checks. |
| All of this with manual controls, without the webcam | Met. |
| Six gestures, with either hand | Recognition logic met in the tests with simulated hands. Swipe, pointing and V sign also worked in the browser with photographs of real hands. Zoom was only checked with simulated hands. Not checked with a real webcam. |
| Enable and disable gesture control manually | Met in the browser checks. |
| No visual or audio feedback for gestures in normal use | Met: debug mode is off by default and shows nothing until it is ticked. |
| Natural movements are not commands; one swipe turns one pair | Protections are in place and tested with simulated movements. Whether they are enough while cooking is not known. |
| MediaPipe Hand Landmarker, 21 landmarks, no training | Met. |
| PDF and webcam images processed locally, not uploaded | Met, after a correction (see below). |
| Large reading area, right sidebar with preview, status, camera controls and import button, accessible manual controls | Present. Whether the student is happy with it, including the new search card, is the student's to say. |
| Observations and decisions from real use kept in LOG.md | Not done yet: Steps 12 and 13. |

Found and corrected during this review:
- The MediaPipe library (`@mediapipe/tasks-vision` 1.2.3) sends usage statistics to Google while hand detection runs. With the camera on for 100 seconds, the browser made two POST requests to `https://odml.pa.googleapis.com/v1/log`. One captured request held 190 bytes: the library version and a few counters and timings, no image, no landmarks, no document data and no cookies. The library's README says that it sends "metrics about the performance and utilization of the APIs" and gives no option to turn this off. A Content Security Policy in `index.html` now lets the page connect only to itself and to `cdn.jsdelivr.net`. After this change, in the same 100-second session on the production build, the browser reported the request as blocked, no request carrying data left the computer, and a swipe still turned the page afterwards. The browser console shows a "refused to connect" message when this happens.
- The number beside the page field stayed on a dash instead of the total number of pages, and a last page shown alone was labelled "Pages 5-5 of 5". Both corrected.
- A file name containing HTML was inserted into the page as markup. It is now inserted as text.
- Removed code that wrote camera messages to a paragraph that no longer exists in the interface.

Checks:
- `npm test`: 12 test files, 193 tests passed. `npm run build` passed.
- Production build served with `npm run preview` and driven in headless Chrome: 34 of 35 checks passed. The 35th was the check that the console stays empty; it now contains the expected message about the blocked statistics request.
- Network requests during a full session (open a PDF, search, camera on for 75 seconds, a swipe, camera off): only two downloads from `cdn.jsdelivr.net` (the MediaPipe runtime) left the computer.
- Clean copy: a fresh clone of the repository, `npm ci` (42 packages), `npm test` (193 passed) and `npm run build` all succeeded.
- Debug mode is off by default.
- All four dependencies are used: `pdfjs-dist`, `@mediapipe/tasks-vision`, `typescript`, `vite`, plus `vitest` for the tests.

Not met or not checked:
- No check has been made with a real webcam: every manual check of Steps 7 to 11 and of this step is still pending.
- Steps 12 and 13 have not been done.
- `getCameraErrorMessage` in `src/camera.ts` is no longer used by the interface. It is kept, with its test, in case the explanation of camera errors is wanted back: at the moment a camera that cannot start only shows "Error".

Remaining limitations are listed in README.md under "Known limitations".

For the student to decide:
- `Bowls-Foods-Booklet.pdf` is a published booklet and the GitHub repository is public. Whether it may be shared there has not been checked.
- The search card sits between the document card and the camera card. With results listed, the camera preview moves down.
- A swipe now needs the open hand raised, fingers up, while it is held still.

## 2026-12-03 — Step 15: final version

Done:
- README.md has installation and usage instructions, how to perform each gesture, a privacy section, the organisation of the code and the known limitations. The sections describing what the application should do were not changed.
- The repository contains the source, the tests, the lock file and the hand model. `.gitignore` excludes `node_modules`, `dist`, PDFs and media files. No webcam recording or personal document was added.
- All tests were run again (see Step 14).

## 2026-12-12 — Add finger-tracking feedback overlay

Observation:
Pending. The student requested visual feedback to evaluate finger tracking.

Reason:
Show where the application sees the index fingertip while pointing, and show the thumb/index relationship during the existing zoom posture.

Change:
Added a non-interactive SVG overlay over the PDF reading area. It shows a red index-fingertip pointer for the existing `pointing` posture, and red thumb/index points connected by a line for the existing `pinch` posture. The overlay uses the same mirrored horizontal orientation as the camera preview and does not change gesture recognition or reader actions.

Checks:
`npm test`: 16 test files, 223 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual check with a real camera and an open PDF.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Re-enable pointing gesture

Observation:
The student reported that zoom and swipe gestures were working well and requested reactivation of the temporarily disabled pointing gesture.

Reason:
Restore pointing-based document movement while leaving the other gesture behavior unchanged.

Change:
Set the pointing gesture dispatch flag back to enabled. Visual fingertip tracking and all existing gesture recognition remain unchanged.

Checks:
`npm test`: 16 test files, 226 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation of pointing movement with a zoomed PDF.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Track swipes from the first open-palm frame

Observation:
The student requested removal of the remaining steadying phase, still-radius resets and strict movement deadline, while retaining brief posture confirmation and gesture safety protections.

Reason:
Ensure movement made while the open-palm posture is being confirmed is not discarded.

Change:
Swipe candidates now capture their origin immediately on the first open-palm frame and track smoothed movement throughout confirmation. The steadying phase, still-radius reset, tilt gate and movement deadline were removed. Recognition requires confirmed open-palm posture, horizontal displacement and two consecutive qualifying frames. Posture grace, hand-jump cancellation, release waiting and one-swipe-one-page protection remain.

Checks:
`npm test`: 16 test files, 226 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with a real camera, including swipes that begin immediately when the open palm appears and slow horizontal swipes.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Improve open-palm page-turn swipes

Observation:
The student reported that the open-palm posture was recognized, but horizontal swipes often failed to turn pages.

Reason:
Make page-turn recognition more tolerant of natural movement, camera jitter and brief posture fluctuations while preserving protection against accidental turns.

Change:
Added swipe-specific posture grace, smoothed palm movement, a configurable arming-speed check, a shorter distance and arming requirement, a wider diagonal tolerance, a longer movement window, and faster safe reactivation. Added swipe phase and displacement details to debug output. The arming timestamp is no longer reset by small movement, preventing slow drift from becoming a swipe.

Checks:
`npm test`: 16 test files, 226 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with a real camera, including horizontal swipes in both directions and consecutive page turns.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Preserve the final zoom preview viewport

Observation:
The student reported that the final high-resolution rendering sometimes differed slightly from the last CSS-scaled view.

Reason:
Make the final rendering preserve the exact zoom level, visible area and targeted anchor shown at gesture release.

Change:
The gesture release now passes an immutable render snapshot containing the preview zoom, base zoom, anchor and actual pre-render book dimensions. Final scroll restoration uses the committed book dimensions and that snapshot rather than mutable gesture state.

Checks:
`npm test`: 16 test files, 226 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with a real camera and an open PDF.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Keep CSS zoom visible during final rendering

Observation:
The student clarified that the CSS-scaled PDF should remain visible and usable while the sharper final rendering is prepared, including when a new zoom begins during that preparation.

Reason:
Remove the perceived rendering interruption without giving up high-resolution PDF output.

Change:
The existing CSS preview now remains mounted throughout background PDF.js rendering. The zoomed layout state changes only when both buffered pages are ready. Reader-change and zoom-gesture generations prevent an older render from restoring an obsolete anchor or clearing a newer preview.

Checks:
`npm test`: 16 test files, 226 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with a real camera and an open PDF, including starting a second zoom while the first final render is pending.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Freeze zoom release and commit pages atomically

Observation:
The student reported a small unwanted zoom change while releasing the pinch and a visual jump when the final PDF rendering replaced the CSS preview.

Reason:
Keep the intended zoom value fixed during release and make the transition to the high-resolution rendering seamless.

Change:
Added a releasing phase that freezes the zoom preview during the posture-release grace period. Final PDF pages are now rendered into buffers together and committed after both pages are ready. Targeted anchor restoration uses the actual rendered book dimensions.

Checks:
`npm test`: 16 test files, 226 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with a real camera and an open PDF.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Temporarily disable pointing movement

Observation:
The student requested that pointer gesture recognition be disabled temporarily.

Reason:
Stop raised-index-finger document movement while retaining visual fingertip tracking and the other controls.

Change:
Blocked only gesture-generated `move` actions in `src/main.ts`. The red fingertip overlay, pinch zoom, page turns, reset gesture and manual movement controls remain available.

Checks:
`npm test`: 16 test files, 225 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual confirmation that pointing no longer moves the document and the visual pointer remains visible.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Clarify pinch activation and release

Observation:
The student reported that initial pinch activation was inconsistent and that moving fingers after reaching the desired zoom continued to change the PDF.

Reason:
Provide a clear zoom lifecycle while keeping a stationary valid pinch active and allowing reactivation without removing the hand.

Change:
The pinch classifier now tolerates one unclear supporting finger while continuing to reject extended supporting fingers. Zoom now ends only after a clearly non-pinch posture is held for the configured release time; holding a valid pinch at any distance does not end it. After release, the committed zoom remains locked until a new pinch is detected.

Checks:
`npm test`: 16 test files, 225 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation: hold a valid pinch still, zoom, change to a relaxed non-pinch posture, move the hand freely, then pinch again without leaving the camera view.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Improve continuous zoom gesture recognition

Observation:
The student reported inconsistent zoom recognition, unreliable direction switching, difficulty repeating zoom gestures, and a need to remove the hand from view.

Reason:
Make zoom recognition more reliable while preserving protection against accidental actions.

Change:
Added configurable pinch-distance smoothing, multi-frame threshold confirmation, zoom-specific posture grace, explicit release after holding the fingers wide, and natural direction switching within one active pinch. A released pinch can re-arm while the hand remains visible. Other gestures, targeted zooming and PDF rendering were not changed.

Checks:
`npm test`: 16 test files, 225 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with the camera: zoom in, reverse to zoom out, release and start another zoom without removing the hand.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Anchor gesture zoom to the fingertip

Observation:
The student requested that zoom target the calibrated index fingertip rather than the centre of the PDF.

Reason:
Keep the intended recipe area stable while the existing pinch gesture changes zoom.

Change:
Captured the calibrated, smoothed index position when the existing pinch posture begins. Gesture zoom actions now preserve the corresponding document coordinate after each PDF render. Manual zoom continues using its previous top-left reset behaviour. Gesture recognition and zoom thresholds were not changed.

Checks:
`npm test`: 16 test files, 224 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with an open PDF: begin a pinch over a target, zoom in and out, and verify that the target remains beneath the fingertip.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Set pointer calibration defaults

Observation:
The student supplied preferred calibration values from interactive testing.

Reason:
Use the tested pointer mapping as the default while retaining adjustable controls.

Change:
Set the source defaults to horizontal sensitivity `2.25`, vertical sensitivity `1.3`, horizontal offset `0`, and vertical offset `-0.45`.

Checks:
`npm test`: 16 test files, 224 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending confirmation that the default mapping is correct in a fresh browser storage state.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Smooth fingertip tracking

Observation:
The student reported that the fingertip pointers jittered while the fingers were stationary.

Reason:
Make the visual tracking steadier while retaining responsive movement, without changing gesture recognition or zoom behaviour.

Change:
Applied a visual-only exponential smoothing filter to the calibrated thumb and index positions. The same smoothed positions drive both fingertip markers and the connecting line. Smoothing resets when tracking is lost.

Checks:
`npm test`: 16 test files, 224 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with a real camera and an open PDF.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Add pointer calibration controls

Observation:
The student reported that the pointer needed excessive hand movement, was offset from the intended target, and could not reach some PDF areas.

Reason:
Adjust the visual fingertip mapping interactively without changing gesture recognition or zoom behaviour.

Change:
Added a debug-only calibration panel with horizontal and vertical sensitivity, horizontal and vertical offset sliders, and a reset button. Changes apply immediately to both fingertips and their connecting line. Calibration values are saved locally under a dedicated settings key and remain active when Debug mode is hidden. The thumb/index line is always rendered from raw detected landmarks, independent of posture recognition.

Checks:
`npm test`: 16 test files, 224 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with a real camera and an open PDF.

Decision:
Pending the student's manual evaluation.

## 2026-12-12 — Make fingertip feedback independent

Observation:
The student requested that tracking feedback remain visible even when a gesture or posture is not recognised.

Reason:
Evaluate the spatial tracking itself before tuning targeted and smoother zoom behaviour.

Change:
The PDF overlay now uses raw hand landmarks whenever a hand is detected. It continuously shows the index fingertip in red, the thumb in blue, the index fingertip in blue, and a blue line connecting the thumb and index. It no longer checks the recognised posture.

Checks:
`npm test`: 16 test files, 223 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation with a real camera and an open PDF.

Decision:
Pending the student's manual evaluation.

Not done:
- This log does not yet contain the student's observations and decisions (Steps 12 and 13).
- The final version is not on the main branch of `As-To/mas1004-finalProject`. The account used for this work can only read that repository. On 2026-12-04 the branch `jdasam/fable-one-shot` was pushed to the fork `jdasam/mas1004-finalProject` and proposed as pull request 2: https://github.com/As-To/mas1004-finalProject/pull/2

## 2026-12-12 — Continuous gesture zoom preview

Observation:
The student reported that discrete zoom actions made the PDF disappear and reappear, and that small finger movements triggered zoom too easily.

Reason:
Provide proportional, continuous zoom while preserving targeted zooming and direction switching.

Change:
The pinch recognizer now exposes a smoothed tracking phase and distance instead of emitting repeated discrete zoom actions. The reader applies a configurable deadband, sensitivity and preview smoothing to a CSS scale of the existing rendered pages. The exact zoom is committed once when the gesture ends, followed by one high-resolution PDF.js render. PDF pages now render into temporary canvases before replacing the visible canvas so completed content remains visible during redraw.

Checks:
`npm test`: 16 test files, 225 tests passed. `npm run build` passed. `git diff --check` passed.

After the change:
Pending manual evaluation of proportional zoom, direction switching and targeted anchor stability.

Decision:
Pending the student's manual evaluation.

