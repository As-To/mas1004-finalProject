# The plan

This is the plan I will follow for this project. I will give it to the coding
agent one step at a time, not all at once, and read each step myself first.

Each step says what I should ask for and how I know it worked. A step is not
done because the agent says it is done. It is done when the check passes.

The agent does all the coding, installs the dependencies, runs the
commands, writes and runs the tests, and fixes errors. I do not need
to use the terminal myself.

I will refer to README.md to understand what the application should do,
and to AGENTS.md to understand how the agent should work.

When something fails, I will give the agent the error text as it is,
not my summary of it.

I will not move to the next step until the current one works.

---

## Step 0. Set up

```
Read README.md, PLAN.md and AGENTS.md.

Set up the project. Choose a simple technical stack that meets the
requirements in README.md and AGENTS.md. Explain your choices before
implementing them.

Install the dependencies, initialise the repository, set up the test
environment and create a minimal web application.

Create LOG.md to keep track of my observations and decisions.

Start the application and tell me how to open it in my browser.
```

Check:
- The application opens in the browser.
- The agent ran the initial tests and they passed.
- The project dependencies and their versions are recorded.
- The project is tracked with Git.
- `LOG.md` exists.

## Step 1. Build the interface

```
Build the application interface described in README.md.


Create the main reading area, the manual reading controls and the
right sidebar with the PDF import button and camera controls.

Do not implement PDF processing or gesture recognition yet.
```

Open the application and look at the interface yourself.

Check:
- The interface follows the general layout of the reference image.
- The reading area is the main focus of the application.
- The manual controls are easy to find.
- You are happy with the interface before moving on.

If something needs to change, tell the agent exactly what you want
to change.

## Step 2. Open and display a PDF

```
Integrate PDF.js into the application.

Allow me to open a local PDF using the import button and display
its pages side by side, like an open book.

Allow me to close or replace the current document.

Handle invalid PDF files without crashing the application.

Write and run the tests for this step.
```

Open a PDF from your computer.

Check:
- The selected PDF appears in the reading area.
- The pages are displayed in the correct order.
- A document with an odd number of pages is displayed correctly.
- You can close the document and open another one.
- The application handles an invalid file without crashing.
- The tests pass.

## Step 3. Navigate through the document

```
Implement the manual page navigation controls.

Allow me to move to the next or previous pair of pages and go
directly to a given page number.

Display the current page numbers and the total number of pages.

Handle the beginning and the end of the document correctly.

Write and run the tests for this step.
```

Open a PDF with several pages and try the controls yourself.

Check:
- The next and previous buttons display the correct pages.
- Entering a valid page number displays that page.
- Navigation does not go beyond the beginning or end of the document.
- Invalid page numbers are handled correctly.
- The tests pass.

## Step 4. Zoom and move around the document

```
Implement the manual zoom and movement controls.

Allow me to zoom in, zoom out, move around the zoomed document
and reset the zoom to its initial view.

Make sure all parts of the zoomed document remain accessible.

Write and run the tests for this step.
```

Try reading a small piece of text in your PDF.

Check:
- Zooming in makes the text larger and readable.
- Zooming out works.
- You can move around the zoomed document in both directions.
- You cannot move the document completely out of the reading area.
- Resetting the zoom restores the initial view.
- The tests pass.

At this point, the reader should support the manual actions needed
for gesture control.

The priority is now to make these actions work without touching
the computer. Text search will be implemented later.

## Step 5. Connect the webcam

```
Implement the webcam controls.

Allow me to enable and disable the webcam from the interface.
Display the live camera preview and the current camera status.

Handle camera permission errors and unavailable cameras.

Stop the camera when it is disabled.

Do not implement hand detection yet.
```

Enable the webcam and allow access when the browser asks.

Check:
- The camera preview appears in the sidebar.
- The camera status is correct.
- Disabling the camera stops the video stream.
- You can enable the camera again.
- Denying camera permission does not prevent manual PDF reading.

## Step 6. Detect the hand

```
Integrate MediaPipe Hand Landmarker.

Detect one hand from the live webcam stream and obtain its
21 landmarks.

Add a temporary debug mode that displays the detected landmarks
on the camera preview.

Support both the left and the right hand.

Do not recognise gestures or control the PDF yet.
```

Enable the webcam and move your hand in front of it.

Try both hands, different hand positions and different distances
from the camera.

Check:
- The model loads successfully.
- The landmarks follow your hand.
- Both the left and the right hand are detected.
- The landmarks disappear when your hand leaves the camera view.
- The PDF reader remains usable while hand detection is running.

If the detection does not work well, tell the agent what you see
before moving on.

## Step 7. Recognise page-turning gestures

```
Implement the page-turning gestures described in README.md:

- Open palm, swipe left: next pair of pages.
- Open palm, swipe right: previous pair of pages.

Recognise the gestures using hand landmarks and movement over time.

Add simple mechanisms to reject accidental movements and prevent
a single swipe from triggering multiple actions.

Show the recognised action in the temporary debug mode.

Do not connect the gestures to the PDF reader yet.

Write and run tests for the gesture recognition logic.
```

Perform both gestures in front of the webcam.

Try them with your left hand and your right hand.

Check:
- A swipe to the left is recognised as the next-page action.
- A swipe to the right is recognised as the previous-page action.
- The directions match what you see in the camera preview.
- A single swipe produces a single action.
- Small movements and incomplete gestures do not produce an action.
- The tests pass.

## Step 8. Recognise zoom and movement gestures

```
Implement the remaining gestures described in README.md:

- Move the thumb and index finger apart: zoom in.
- Move the thumb and index finger together: zoom out.
- Raise the index finger and move the hand: move around the document.
- Hold a V sign: reset zoom.

Keep the existing page-turning gestures working.

Use hand posture and movement over time to distinguish the gestures.

Show the recognised actions in the temporary debug mode.

Do not connect the gestures to the PDF reader yet.

Write and run tests for the gesture recognition logic.
```

Try each gesture yourself, with both hands.

Check:
- Moving the thumb and index finger apart is recognised as zoom in.
- Moving them together is recognised as zoom out.
- Moving the raised index finger produces a movement action.
- Holding a V sign produces a reset action.
- Holding a V sign does not repeatedly produce reset actions.
- The gestures are not confused with one another during the check.
- The page-turning gestures still work.
- The tests pass.

## Step 9. Connect the gestures to the PDF reader

```
Connect the recognised gestures to the PDF reader actions.

Use the same reader actions for manual controls and gesture controls.

Only allow gestures to control the document when gesture recognition
is enabled and a PDF is open.

Only allow movement and zoom reset gestures when the document
is zoomed in.

Cancel an unfinished gesture when the hand is lost or the camera
is disabled.

Keep all manual controls working.

Write and run the integration tests.
```

Open a PDF, enable the webcam and try all the gestures.

Check:
- Swiping turns the pages.
- Moving the thumb and index finger changes the zoom.
- Moving the raised index finger moves the zoomed document.
- Holding a V sign restores the initial view.
- Manual controls still work while gesture recognition is enabled.
- No gesture controls the reader when the camera is disabled.
- The tests pass.

## Step 10. Check for accidental gestures

Not just a coding step. You need to try this yourself.

```
Review the gesture recognition logic and its mechanisms for
preventing accidental actions.

Make sure that incomplete gestures, small movements and unstable
hand positions do not trigger reader actions.

Make sure that a new page-turning gesture requires a new intentional
movement.

Run the existing tests and prepare the application for manual testing.
```

Open a PDF and enable gesture recognition.

Move your hands as you normally would while cooking. For example,
hold a spoon, mix ingredients, pick up an object or reach for
something near the computer.

Also try the intentional gestures again.

Check:
- Ordinary hand movements do not trigger unwanted actions during
  the check.
- Intentional gestures still work.
- Losing hand detection does not trigger an action.
- The existing tests pass.

If something goes wrong, describe what happened to the agent.
Ask for one specific correction at a time, then repeat the check.

Do not assume that the application will never make a mistake just
because this check passes.
## Step 11. Search inside the document

```
Implement text search using the text available in the PDF.

Allow me to enter a word or phrase, see the matching pages
and navigate to a result.

Handle searches with no results.

Do not add OCR or AI-based search.

Keep all existing manual and gesture controls working.

Write and run the tests for this step.
```

Open a cookbook and search for a recipe or an ingredient.

Check:
- Searching for text that exists in the PDF returns matching pages.
- Selecting a result displays the corresponding page.
- Searching for text that does not exist shows a clear message.
- Opening another PDF clears the previous search results.
- The manual and gesture controls still work.
- The tests pass.

At this point, the application should be ready to use while cooking.


## Step 12. Use the application while cooking

Do this step yourself.

Choose a recipe from a digital cookbook and use the application
while actually preparing it.

Try to use the gesture controls instead of touching the computer.

Pay attention to what happens:

- Which gestures feel natural?
- Which gestures are difficult to perform?
- When does the application fail to recognise a gesture?
- Do ordinary cooking movements trigger unwanted actions?
- Is the document comfortable to read while cooking?
- What would make the application more useful?

Write down what you observe in your own words.

You can ask the agent to record your observations:

```
Add the following observations to LOG.md without changing
their meaning:

[My observations]
```

Check: `LOG.md` contains your actual observations from using
the application while cooking.

The agent must not invent observations or decide what you
experienced.

## Step 13. One change at a time

Choose one problem from Step 12.

You can ask the agent for ideas before deciding what to change.

For example:

```
The application sometimes turns a page when I reach for an
ingredient. What could we change to prevent this?

Do not change anything yet.
```

Once you have decided, ask for one specific change.

For example:

```
Make the open-palm posture more stable before accepting a swipe.

Change nothing else.

Show me what you changed and run the tests.
```

Try the application again and compare the experience with the
previous version.

Check, for every change:
- The change is exactly the one you asked for.
- The existing features still work.
- The tests pass.
- You tried the application again yourself.
- `LOG.md` contains the problem, your reason for the change
  and what you observed after the change.

Do this as many times as you need, and keep what helps.

If continuous gesture recognition remains a problem, you may
consider adding an activation gesture. This is your decision,
not the agent's.

## Step 14. Final check

```
Review the application against README.md.

Run all the tests and check that the application builds and
starts correctly.

Check that PDF files and webcam images are processed locally
and are not uploaded to a server.

Disable the temporary debug mode in normal use.

Remove unused code and dependencies without changing the
application's behaviour.

Tell me which requirements are met and which are not.
```

Open the application and try it one last time.

Check:
- All the manual reading features work.
- All the gesture controls work.
- Both hands can be used.
- The camera can be enabled and disabled.
- The interface is clean and usable.
- No temporary debug information appears during normal use.
- The application builds successfully.
- All automated tests pass.
- Any remaining limitations are documented.

## Step 15. Prepare the final version

```
Prepare the final version of the project.

Make sure the repository contains everything needed to install
and run the application.

Add clear installation and usage instructions to README.md.

Check that LOG.md contains my observations and decisions.

Document any remaining limitations.

Do not include my personal PDF files, webcam recordings or
other private data in the repository.

Run all the tests again, commit the final version and push it
to GitHub.
```

Check:
- The final version is on GitHub.
- The installation and usage instructions are complete.
- The repository contains the application code and tests.
- The application can be installed and started from a clean copy
  of the repository.
- `LOG.md` records the actual development and improvement process.
- The final tests pass.
