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
