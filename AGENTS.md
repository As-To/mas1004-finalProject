# Notes for coding agents

README.md says what the student wants to build and why. PLAN.md gives
the steps with a check for each. This file says how to set things up,
how to build and run the application, how to test it, how to make
changes, and what is the student's to decide.

The student works in VS Code with a coding agent. Run the commands
yourself, and tell the student only what they have to do with their
own hands, such as allowing camera access, performing a gesture,
opening a personal PDF or using the application while cooking.

Do not ask the student to write code, install dependencies, run
terminal commands or fix technical errors that you can handle yourself.

## Following the plan

Follow PLAN.md one step at a time.

- Read README.md, PLAN.md and AGENTS.md before starting.
- Work only on the step the student asks for.
- Do not implement later steps in advance.
- Run the relevant tests before saying that a step is done.
- Tell the student what they need to check themselves.
- Wait for the student's confirmation when a step requires a manual
  check.
- Commit the completed step once its checks have passed.

A step is not done because you say it is done. It is done when
the check passes.

If a check fails, fix the problem before moving on.

Do not change the requirements in README.md or PLAN.md without
asking the student.

## First setup

Each step checks first, so the setup can be started again after
VS Code is reopened.

1. Check the operating system and the development tools available
   on the computer.
2. Check the current project folder and its contents. Keep the
   existing README.md, PLAN.md, AGENTS.md and reference image.
3. Check Git with `git --version` and `git status`. Initialise
   the repository if needed. Do not initialise another repository
   inside an existing one.
4. Check GitHub CLI with `gh --version` and `gh auth status`.
   Install it or prepare the login if needed. Ask the student
   to complete the login in their browser if required.
5. Ask the student for the repository name and visibility if
   a GitHub repository does not already exist.
6. Choose a simple technical stack that meets the requirements
   below. Explain the choices to the student before implementing
   them.
7. Install the required development tools and dependencies.
   Select compatible versions and keep a dependency lock file.
8. Create a `.gitignore` before adding files to Git.
9. Create the minimal web application and set up the test
   environment.
10. Create `LOG.md` if it does not already exist.
11. Check that `docs/ui-reference.png` exists. If it is missing,
    ask the student for the reference image. Do not invent a
    replacement.
12. Run the initial tests, build the application and start the
    development server.
13. Tell the student which address to open in their browser.

Keep the setup reproducible. Do not reinstall tools or recreate
files that already exist and work.

## Technical approach

Build a client-side web application for desktop and laptop
computers.

Use:

- PDF.js for PDF processing, page rendering and text extraction.
- MediaPipe Hand Landmarker for hand detection.
- The browser's camera API (`getUserMedia`) for webcam access.
- HTML and CSS for the interface.
- JavaScript or TypeScript for the application logic.

TypeScript is preferred if it helps keep the code clear and
maintainable.

A frontend framework is not required. Use one only if it brings
a clear benefit to this project. Explain why before adding it.

Choose a simple development and build tool, such as Vite.

Do not introduce:

- A backend.
- A database.
- User authentication.
- Cloud storage.
- External AI APIs.
- A custom model training pipeline.
- Unnecessary frameworks or dependencies.

Check that the selected libraries and model assets are compatible
with the browser and with each other.

Do not change dependency versions without a reason. If an update
is needed, explain why and run the tests afterwards.

## Running the application

Provide simple commands to:

- Install the dependencies.
- Start the development server.
- Run the automated tests.
- Build the application for production.
- Preview the production build.

If using npm, use the usual scripts where possible:

```
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Create and configure the scripts before using them. During the
initial setup, use `npm install` to install the dependencies and
generate the lock file if one does not exist.

Run the commands yourself from the repository folder.

Document the actual commands in README.md once the technical
stack has been chosen.

The student should only need to open the browser address you
give them.

If the development server is already running, reuse it when
possible. Do not start several servers unnecessarily.

If the server stops or a command fails, inspect the error and
fix the problem yourself.

The webcam requires a secure browser context, such as localhost
or HTTPS. Do not work around browser security restrictions.

## Organising the code

Keep the application simple, but separate the parts that have
different responsibilities.

The main parts are:

- The user interface.
- PDF loading, rendering and text extraction.
- Reader state and actions.
- Camera access and video processing.
- Hand landmark detection.
- Gesture recognition.
- Automated tests.

Keep gesture recognition separate from the PDF reader.

The gesture recognition code receives hand landmarks and produces
reader actions. It should not need to know how PDF pages are
rendered or how the interface is organised.

Manual controls and gesture controls must use the same reader
actions. Do not implement two separate ways of changing a page
or changing the zoom.

Keep gesture recognition logic testable without requiring a
physical webcam.

Choose the detailed folder structure yourself. Do not create
unnecessary layers of abstraction for a small application.

## The PDF reader

Use PDF.js to load and render local PDF files.

- Keep only one document open at a time.
- Keep the document and its reading state in memory.
- Release the resources of the previous document when it is
  closed or replaced.
- Render the pages needed for the current view. Do not render
  the entire document at once.
- Preserve the correct page order and page proportions.
- Handle documents with one page or an odd number of pages.
- Handle invalid files and PDF loading errors.
- Keep page navigation within the document's boundaries.
- Keep the zoomed content accessible within the reading area.
- Extract text for search using PDF.js.
- Clear the previous document's search results when another
  document is opened.

Ask the student if a reader behaviour is not specified in
README.md and requires a product decision.

Do not add OCR, semantic search, PDF editing or annotation.

The reader must work without a webcam.

## The webcam

Use the browser's camera API to access the webcam.

- Request camera access only when the student enables it.
- Display the live preview and the camera status.
- Handle permission errors and unavailable cameras.
- Stop the video tracks when the camera is disabled.
- Stop the hand detection loop when the camera is disabled.
- Release camera resources when the application is closed.
- Do not create several video processing loops at the same time.

The PDF reader must remain usable when camera access fails.

Do not record, save or upload webcam images.

## Hand detection

Use MediaPipe Hand Landmarker with a pre-trained model.

Detect one hand at a time and obtain its 21 landmarks.

Support both the left and the right hand.

Use the landmarks to recognise hand postures and movements
over time. Do not assume that the model directly recognises
the custom gestures described in README.md.

There is no training dataset to collect and no new model
to train.

Keep hand detection separate from gesture recognition so that
the two parts can be tested independently.

Avoid running the model more often than necessary. The PDF
reader and its manual controls should remain responsive while
the model is running.

Handle missing or unstable hand detections without triggering
reader actions.

## Gesture recognition

Implement the gestures described in README.md.

| Gesture | Reader action |
| --- | --- |
| Open palm, swipe left | Next pair of pages |
| Open palm, swipe right | Previous pair of pages |
| Thumb and index finger move apart | Zoom in |
| Thumb and index finger move together | Zoom out |
| Raised index finger moves | Move around the zoomed document |
| Hold a V sign | Reset zoom |

Recognise the gestures from the hand landmarks, using hand
posture, distances between landmarks and movement over time.

Do not use a single video frame to recognise a dynamic gesture.

### Page turning

Recognise an open palm before accepting a swipe.

Require a clear horizontal movement in the intended direction.

A swipe to the student's left must move to the next pair of
pages, and a swipe to the student's right must move to the
previous pair of pages.

Take the mirrored camera preview into account. The direction
must be correct from the student's point of view.

One intentional swipe must produce only one page-turning action.

Require the gesture to end before accepting another swipe.

### Zoom

Use the distance between the thumb and index finger to
recognise zoom gestures.

Normalise the distance using the size of the detected hand
where appropriate, so that moving closer to the camera is
not interpreted as a zoom gesture by itself.

Distinguish zoom gestures from the pointing gesture.

Keep the zoom level within reasonable limits.

### Movement

Recognise the pointing posture with the index finger extended
and the other fingers folded.

Use the movement of the hand to move around the zoomed
document.

Only allow this action when the document is zoomed in.

Stop the movement when the pointing posture is lost.

### Reset zoom

Recognise the V sign with the index and middle fingers
extended and the other fingers folded.

Require the posture to be held briefly before resetting
the zoom.

Do not repeatedly reset the zoom while the same posture
is held.

Only allow this action when the document is zoomed in.

## Preventing accidental actions

The student will use the application while cooking. Natural
hand movements are not commands.

Start with simple mechanisms:

- Require a stable hand posture before accepting a gesture.
- Require sufficient movement for dynamic gestures.
- Reject incomplete or ambiguous gestures.
- Use a short cooldown where appropriate.
- Require a gesture to end before accepting another discrete
  action.
- Cancel an unfinished gesture when hand detection is lost.
- Reset the gesture state when the camera is disabled or
  the document is closed or replaced.
- Do not produce reader actions when no PDF is open.

Keep the gesture thresholds and timing parameters in one
clearly identified place, rather than spreading them across
the code.

Give them clear names and document what they control.

Choose reasonable initial values. These are starting values,
not values that have been validated in real cooking conditions.

The student may ask to adjust them after testing.

Do not add an activation gesture unless the student asks
for one.

## Debugging gestures

During development, provide a temporary debug mode that
shows:

- The detected hand landmarks.
- The detected hand posture, when available.
- The recognised gesture or reader action.

Use this mode to help the student understand why a gesture
works or fails.

Do not show this information during normal use of the
application.

The final interface should not display gesture notifications
or play sounds when gestures are recognised.

Keep the debug mode available for later troubleshooting,
but disabled by default.

Do not save camera frames or landmark sequences unless the
student explicitly requests a recording for a specific test.

## The user interface


Keep the general layout described in README.md:

- A large reading area.
- Two PDF pages displayed side by side.
- A right sidebar with the webcam preview, camera controls
  and PDF import controls.
- Accessible manual reading controls.

The document is the main focus of the interface.

Do not add unnecessary menus, screens, animations or
decorative elements.

Show the student the interface and let them decide what
should change.

Do not redesign an interface that the student has already
approved unless they ask for it.

## Testing

Write tests as the application is built, not only at the end.

Choose testing tools that fit the selected technical stack.

Automate what can reasonably be automated, including:

- Page navigation and document boundaries.
- Zoom limits and reset behaviour.
- Movement boundaries.
- PDF search and document replacement.
- Gesture recognition from known landmark sequences.
- Prevention of repeated discrete actions.
- Cancellation of unfinished gestures.
- The connection between gesture actions and reader actions.

Use small test PDF files with known content and page numbers.
Create them yourself or use files that can legally be included
in the repository.

Do not use the student's personal cookbooks as committed
test files.

Use simulated hand landmarks or mocked camera input when
appropriate.

A simulated gesture test checks the recognition logic.
It does not prove that the webcam and model recognise a real
gesture correctly.

Real webcam tests and cooking tests require the student.

For each step:

1. Run the relevant automated tests.
2. Fix any failures.
3. Run the existing tests to check for regressions.
4. Tell the student which manual checks to perform.
5. Wait for the student's observations when a manual check
   is required.

Never delete a test, weaken its assertions or skip a failing
test just to make the test suite pass.

If a test must change because the expected behaviour has
changed, explain why.

Report the actual test results. Do not claim that a test
passed if it was not run.

If a test cannot be run, explain why.

Do not invent recognition rates, performance measurements
or results from manual tests.

## What the student decides

Do not decide these for the student. Do the work around them
once the student has decided.

- What the application should do.
- What the interface should look like.
- Which gestures are comfortable or difficult to perform.
- What happens when the application is used while cooking.
- Which problems are important enough to fix.
- Which change to try next.
- Whether a change improves the experience.
- Whether to keep or undo a change.

Answer when the student asks for ideas, and explain what a
change would do, but let the student choose.

Never make a product change the student did not ask for,
even one that their words seem to point to. Ask first.

Technical implementation details are yours to handle, as
long as they respect the agreed requirements.

The student's observations, reasons for changes and
interpretation of results must come from the student.

Ask with an open question, not with wordings to choose from,
and write down what the student says. Do not make one up.

## Making a change

1. Understand exactly what the student wants to change.
   Ask if the request is unclear.
2. Check the current Git status and identify the working
   version before making the change.
3. If the student asks for ideas only, explain the possible
   changes without modifying the code.
4. Change only what the student asked for.
5. Show the student the relevant `git diff` and say in a
   short explanation what the change does.
6. Run the relevant tests and fix any failures.
7. Run the existing tests to check for regressions.
8. Ask the student to try the change if it affects the
   interface or gesture behaviour.
9. Record the student's reason and observations in `LOG.md`.
10. Commit the change once the checks have passed.

Do not combine several independent improvements in one
change.

Do not refactor unrelated code while fixing a problem.

If the student decides that a change does not help, ask
whether to undo it. Keep the Git history.

## Keeping track of the project

Use Git throughout the project, not only at the end.

Make a commit:

- After the initial setup works.
- After each completed step of PLAN.md.
- After each tested improvement.
- After a separate bug fix, when appropriate.
- Before starting a change if the current working version
  contains validated changes that have not been committed.
- When new observations or decisions are added to LOG.md
  separately from a code change.

Each commit should represent one understandable change
or one working milestone.

Use short, descriptive commit messages.

For example:

```
Set up the web application
Build the initial reader interface
Add PDF loading and two-page rendering
Implement manual page navigation
Add PDF text search
Connect webcam controls
Integrate MediaPipe Hand Landmarker
Recognise swipe gestures
Recognise zoom and movement gestures
Connect gestures to reader actions
Reduce accidental page turns
Record first cooking test observations
```

Before committing:

```
git status
git diff
```

Review the changes. Stage only the files that belong to
the current change.

Review the staged changes before committing:

```
git diff --cached
git commit -m "<short description>"
```

Do not commit unrelated files, secrets, personal documents,
temporary files or generated build files.

Do not create empty commits.

Do not commit a step as completed if its checks have not
passed.

Tell the student the commit message and its short hash
after each completed commit.

Push completed milestones to GitHub once the remote repository
has been configured and the student has approved it.

Do not rewrite Git history, force push, delete branches or
discard the student's changes without asking first.

If a change needs to be undone, prefer a new commit that
reverts the change rather than rewriting history.

## LOG.md

Keep a simple record of the development and improvement
process.

Create `LOG.md` during the first setup if it does not
already exist.

For each completed development step, record:

- The date.
- The step.
- What was implemented.
- The actual test results.
- Any remaining problems.
- The commit reference, when available.

For each improvement based on the student's experience,
use the following format:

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

Commit:
The commit reference.
```

The observation, reason, experience after the change and
decision must come from the student.

The agent can write down the technical changes and test
results itself.

If the student has not tested a change yet, leave the
corresponding observation pending. Do not fill it in with
an expected result.

Keep the student's original meaning when recording their
observations.

Do not remove earlier observations because a later change
worked better.

## Privacy and repository contents

Process PDF files and webcam images locally in the browser.

Do not send PDF contents, webcam images or hand landmarks
to an external service.

Do not add analytics or telemetry.

Downloading application dependencies and pre-trained model
assets is allowed. Sending the student's data to those
services is not.

Do not store personal PDF files or reading positions
permanently.

The repository should contain:

- Application source code.
- Dependency configuration and lock files.
- Tests and non-private test files.
- README.md, PLAN.md, AGENTS.md and LOG.md.
- The interface reference image, if it is safe to share.
- The configuration needed to build and run the application.

Do not commit:

- Personal PDF files.
- Webcam recordings or screenshots containing private data.
- Authentication tokens or credentials.
- Installed dependency folders such as `node_modules/`.
- Temporary files, caches or generated build folders.

Configure `.gitignore` accordingly.

Check the repository contents before pushing to GitHub.

## When something fails

Read the actual error message before making changes.

Find the cause of the problem rather than trying unrelated
fixes.

Check the installed library versions and their documentation
when necessary.

If a command fails, do not ask the student to run the same
command themselves.

If the problem requires an action that only the student
can perform, tell them exactly what to do.

For example:

- Allow camera access in the browser.
- Open a local PDF.
- Complete the GitHub login.
- Perform a specific gesture in front of the webcam.
- Restart VS Code if a newly installed tool requires it.

If a problem cannot be solved, explain what is blocking
the step and what has already been tried.

Do not silently replace an agreed technology or remove a
feature to get around a problem. Ask the student first.

## Preparing the final version

When the student asks to prepare the final version:

1. Review the application against README.md.
2. Run all automated tests.
3. Build the application and check that the production
   build starts correctly.
4. Ask the student to perform the final manual checks
   in PLAN.md.
5. Check that the temporary debug mode is disabled by
   default.
6. Check that personal data is not stored or uploaded.
7. Check that the installation and usage instructions
   in README.md are complete.
8. Check that the project can be installed and run from
   a clean copy of the repository.
9. Check that LOG.md contains the actual observations,
   changes and decisions.
10. Document any remaining limitations.
11. Review the repository contents and Git status.
12. Commit and push the final version to GitHub.

Tell the student which requirements are met, which checks
passed and which limitations remain.

Do not claim that the application is complete if a required
check has not passed.

Do not invent academic submission requirements. Follow
the actual final project instructions when the student
provides them.
