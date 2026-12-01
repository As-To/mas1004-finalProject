# Notes for coding agents

README.md says what the student wants to build and why. PLAN.md gives
the steps with a check for each. This file says how to set things up
and run them, how to implement and test the application, how to make
changes, and what is the student's to decide.

The student works in VS Code with a coding agent. Run the commands
yourself, and tell the student only what they have to do with their
own hands, such as allowing camera access, opening a personal PDF,
performing a gesture or using the application while cooking.

Do not ask the student to write code, install dependencies, run
terminal commands or fix errors that you can handle yourself.

## Following the plan

Read README.md, PLAN.md and AGENTS.md before starting.

- Work on the step the student asks for, not on later steps.
- Run the relevant tests and fix failures.
- Tell the student what they need to check themselves.
- Wait for the student's confirmation when a manual check is required.
- Commit the completed step once its checks have passed.

A step is not done because you say it is done. It is done when
the check passes.

Do not change the requirements in README.md or PLAN.md without
asking the student.

## First setup

Each step checks first, so the setup can be started again after
VS Code is reopened.

1. Check the operating system, the available development tools
   and the contents of the project folder.
2. Check Git (`git --version`, `git status`) and GitHub CLI
   (`gh --version`, `gh auth status`). Install or log in as needed.
   Ask the student to complete the browser login if required.
3. Initialise the Git repository if needed. If there is no GitHub
   repository yet, ask the student for its name and visibility,
   then create and configure it.
4. Choose the technical stack, following the requirements below.
   Explain your choices to the student before implementing them.
5. Install the required tools and dependencies. Select compatible
   versions and keep a dependency lock file.
6. Create `.gitignore`, the minimal web application and the test
   environment. Keep the existing project documents.
7. Create `LOG.md` if it does not already exist.
8. Run the initial tests, build the application and start the
   development server. Tell the student which address to open.

Do not recreate files, reinstall tools or initialise repositories
that already exist and work.

## Technical approach

Build a client-side web application for desktop and laptop computers.

Use:

- PDF.js for PDF rendering and text extraction.
- MediaPipe Hand Landmarker for hand detection.
- The browser's `getUserMedia` API for webcam access.
- HTML, CSS and JavaScript or TypeScript.

TypeScript is preferred if it helps keep the code clear.
A frontend framework is not required. Use one only if it brings
a clear benefit to the project. A simple build tool such as Vite
is sufficient.

Check library and model compatibility before implementation.
Keep dependency versions reproducible and explain any necessary
updates.

There is no backend, database, authentication, cloud storage,
external AI API or custom model training pipeline.

Keep the code simple and separate the following responsibilities:

- User interface.
- PDF processing and rendering.
- Reader state and actions.
- Camera access and hand detection.
- Gesture recognition.

Gesture recognition receives hand landmarks and produces reader
actions. It should not depend on how the PDF or interface is rendered.

Manual controls and gesture controls must use the same reader actions.

Keep the gesture recognition logic testable without a physical webcam.
Choose the detailed folder structure yourself. Do not introduce
unnecessary abstractions or dependencies.

## Running the application

Provide commands to install dependencies, start the development
server, run tests, build the application and preview the build.

If using npm, use the usual scripts where possible:

```
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Configure these scripts before using them. During the first setup,
use `npm install` if there is no lock file yet.

Run commands yourself from the repository folder. Document the
actual commands in README.md.

Reuse the development server if it is already running.
The student should only need to open the browser address you give them.

The webcam requires localhost or HTTPS. Do not work around browser
security restrictions.

## PDF reader and camera

Implement the reader features described in README.md.

- Keep the current document and reading state in memory.
- Release the previous document's resources when it is closed
  or replaced.
- Render the pages needed for the current view, not the entire
  document at once.
- Preserve page proportions and page order.
- Handle single-page documents, odd page counts and invalid files.
- Keep page navigation and zoomed content within their boundaries.
- Clear the previous search results when a new document is opened.

Request camera access only when the student enables it.

Handle permission errors and unavailable cameras. Stop the video
tracks and the hand detection loop when the camera is disabled.
Release camera resources when the application is closed.

Do not create several video processing loops at the same time.

The reader must remain usable without the webcam, and manual
controls must remain available while gesture recognition is running.

Follow the interface description in README.md. Show the student
the interface and let them decide what should change.

## Hand detection and gesture recognition

Use the pre-trained MediaPipe Hand Landmarker model to detect
one hand and obtain its 21 landmarks.

Support both the left and the right hand. There is no dataset
to collect and no new model to train.

Recognise gestures from hand posture, distances between landmarks
and movement over time. Do not assume that Hand Landmarker directly
recognises the custom gestures in README.md.

Do not recognise a dynamic gesture from a single video frame.
Keep the application responsive while hand detection is running.

### Page turning

Recognise an open palm before accepting a swipe. Require a clear
horizontal movement.

A swipe to the student's left moves to the next pair of pages.
A swipe to the student's right moves to the previous pair.

Take the mirrored camera preview into account.

One intentional swipe produces one page-turning action.
Require the gesture to end before accepting another swipe.

### Zoom

Use the change in distance between the thumb and index finger
to recognise zoom gestures.

Normalise this distance using the size of the detected hand,
so that moving closer to the camera is not interpreted as a
zoom gesture by itself.

Distinguish the zoom posture from the pointing posture.
Keep the zoom level within reasonable limits.

### Movement

Recognise the pointing posture with the index finger extended
and the other fingers folded.

Use the movement of the hand to move around the zoomed document.
Only allow this action when the document is zoomed in and stop
it when the pointing posture is lost.

### Reset zoom

Recognise the V sign with the index and middle fingers extended
and the other fingers folded.

Require the posture to be held briefly. Do not repeatedly reset
the zoom while the same posture is held.

Only allow this action when the document is zoomed in.

### Preventing accidental actions

Natural cooking movements are not commands.

- Require a stable starting posture and sufficient movement.
- Reject incomplete, unstable or ambiguous gestures.
- Use a short cooldown where appropriate.
- Require a gesture to end before accepting another discrete action.
- Cancel unfinished gestures when hand detection is lost.
- Reset the gesture state when the camera is disabled or the
  document is closed or replaced.
- Do not produce reader actions when no PDF is open.

Keep gesture thresholds and timing parameters in one clearly
identified place, with names that explain what they control.

Choose reasonable initial values. These are starting values,
not values validated in real cooking conditions.

Do not add an activation gesture unless the student asks for one.

### Debugging

Provide a temporary debug mode showing the hand landmarks,
detected posture and recognised action.

Use it to help the student understand why a gesture works or fails.
Keep it available for troubleshooting but disabled by default.

Do not add visual or audio gesture notifications during normal use.

## Testing

Write tests as the application is built. Choose testing tools
that fit the technical stack.

Automate what can reasonably be automated, including:

- PDF navigation, search and document replacement.
- Zoom and movement boundaries.
- Gesture recognition from known landmark sequences.
- Prevention of repeated discrete actions.
- Cancellation of unfinished gestures.
- The connection between gestures and reader actions.

Use small test PDFs with known content. Create them yourself
or use files that can legally be included in the repository.

Use simulated landmarks or mocked camera input where appropriate.
A simulated gesture test checks the recognition logic. It does
not prove that the webcam recognises a real gesture correctly.

Real webcam tests and cooking tests require the student.

Run the relevant tests after each change and the existing tests
to check for regressions. Fix failures before moving on.

Do not delete, weaken or skip a test just to make the tests pass.
If the expected behaviour has changed, explain why the test
needs to change.

Report the actual test results. If a test cannot be run, say why.
Never claim that a manual check passed before the student confirms it.

Do not invent observations, recognition rates or performance
measurements.

## What the student decides

Do not decide these for the student. Do the work around them
once the student has decided.

- What the application should do and what it should look like.
- Which gestures are comfortable or difficult to perform.
- What happens when the application is used while cooking.
- Which problem to address and which change to try next.
- Whether a change improves the experience and should be kept.
- The reason for each change and the interpretation of its results.

Answer when the student asks for ideas, and explain what a change
would do, but let them choose.

Never make a product change the student did not ask for, even one
that their words seem to point to. Ask first.

Technical implementation details are yours to handle, as long as
they respect the agreed requirements.

Ask for observations with an open question, not with wordings
to choose from, and write down what the student says.
Do not make one up.

## Making a change

1. Understand what the student wants to change. Ask if unclear.
   If the student asks for ideas only, do not modify the code.
2. Check `git status` and identify the current working version.
3. Change only what the student asked for.
4. Show the relevant `git diff` and explain in a short sentence
   what the change does.
5. Run the relevant tests and check for regressions.
6. Ask the student to try the change if it affects the interface
   or gesture behaviour.
7. Record the student's reason and observations in `LOG.md`.
8. Commit the change once the checks have passed.

Do not combine several independent improvements in one change
or refactor unrelated code while fixing a problem.

If the student decides that a change does not help, ask whether
to undo it.

## Git and GitHub

Use Git throughout the project, not only at the end.

Make a commit after each completed step of PLAN.md, each tested
improvement and each separate validated bug fix.

Commit the current working version before starting a new change
if it contains validated changes that have not been committed.

Commit new observations in `LOG.md` separately when they are
not part of a code change.

Each commit should represent one understandable change or
one working milestone.

Use short, descriptive commit messages, for example:

```
Set up the web application
Add PDF loading and two-page rendering
Implement manual page navigation
Connect webcam controls
Integrate MediaPipe Hand Landmarker
Recognise swipe gestures
Connect gestures to reader actions
Reduce accidental page turns
Record first cooking test observations
```

Before committing, review the changes:

```
git status
git diff
```

Stage only the files that belong to the current change, then:

```
git diff --cached
git commit -m "<short description>"
```

Do not create empty commits or commit a step as completed
before its checks have passed.

Tell the student the commit message and its short hash.

Push completed milestones to GitHub once the remote repository
has been configured and the student has approved it.

Do not rewrite Git history, force push or discard the student's
changes without asking. Prefer a revert commit when undoing
a committed change.

## LOG.md

Keep a record of the development and improvement process.

For each completed step, record the date, what was implemented,
the actual checks and their results, and any remaining problems.

For each improvement based on the student's experience, use
the following format:

```
## YYYY-MM-DD — Short name of the change

Observation:
What the student observed before the change.

Reason:
Why the student wants to try this change.

Change:
What was changed in the application.

Checks:
The tests that were run and their actual results.

After the change:
What the student observed when trying the new version.

Decision:
Whether the student wants to keep the change.
```

The observation, reason, experience after the change and decision
come from the student. The technical changes and automated test
results come from the agent.

If the student has not tested a change yet, leave the corresponding
observation pending.

Keep the student's original meaning and do not remove earlier
observations because a later change worked better.

## Privacy and repository contents

Process PDF files, webcam images and hand landmarks locally
in the browser. Do not send them to an external service.

Downloading dependencies and pre-trained model assets is allowed.
Uploading the student's data is not.

Do not record webcam images, add analytics or telemetry, or
permanently store personal documents and reading positions.

Commit the source code, dependency configuration and lock files,
tests, non-private test files and project documentation.

Do not commit personal PDFs, private screenshots, credentials,
authentication tokens, installed dependencies, caches or generated
build folders.

Configure `.gitignore` accordingly and review the repository
contents before pushing.

## When something fails

Read the actual error message and find the cause of the problem.
Check library versions and documentation when needed.

Run the commands and fix technical errors yourself.

If the problem requires an action that only the student can perform,
tell them exactly what to do.

If a problem cannot be solved, explain what is blocking the step
and what has already been tried.

Do not silently replace an agreed technology or remove a feature
to get around a problem. Ask the student first.

## Preparing the final version

When the student asks to prepare the final version:

1. Review the application against README.md.
2. Run all tests and check the production build.
3. Complete the final manual checks in PLAN.md with the student.
4. Check that debug mode is disabled by default and that personal
   data is not stored or uploaded.
5. Complete the installation and usage instructions in README.md.
6. Check that the application can be installed and run from a
   clean copy of the repository.
7. Check LOG.md and document any remaining limitations.
8. Review the repository contents, commit and push to GitHub.

Tell the student which requirements are met, which checks passed
and which limitations remain.

Do not claim that the application is complete if a required check
has not passed.

Follow the actual academic submission instructions when the
student provides them.
