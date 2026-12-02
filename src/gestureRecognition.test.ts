import { describe, expect, it } from 'vitest';
import {
  GestureRecognizer,
  SwipeGestureRecognizer,
  type Landmark,
} from './gestureRecognition';

function openPalm(x: number): Landmark[] {
  const landmarks = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  landmarks[0] = { x, y: 0.8 };
  landmarks[5] = { x, y: 0.55 };
  landmarks[9] = { x, y: 0.5 };
  landmarks[4] = { x: x - 0.25, y: 0.6 };

  for (const [tip, joint] of [[8, 6], [12, 10], [16, 14], [20, 18]]) {
    landmarks[joint] = { x, y: 0.4 };
    landmarks[tip] = { x, y: 0.15 };
  }

  return landmarks;
}

function pinch(distanceFromThumb: number): Landmark[] {
  const landmarks = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  landmarks[0] = { x: 0.5, y: 0.8 };
  landmarks[9] = { x: 0.5, y: 0.5 };
  landmarks[4] = { x: 0.5, y: 0.5 };
  landmarks[8] = { x: 0.5 + distanceFromThumb, y: 0.5 };
  for (const [tip, joint] of [[12, 10], [16, 14], [20, 18]]) {
    landmarks[joint] = { x: 0.5, y: 0.4 };
    landmarks[tip] = { x: 0.5, y: 0.6 };
  }
  return landmarks;
}

function pointing(x: number, y: number): Landmark[] {
  const landmarks = pinch(0.5);
  landmarks[8] = { x, y };
  landmarks[6] = { x, y: y + 0.2 };
  landmarks[4] = { x: x - 0.4, y: y + 0.1 };
  landmarks[5] = { x: x - 0.1, y: y + 0.1 };
  return landmarks;
}

function extendedPinch(distanceFromThumb: number): Landmark[] {
  const landmarks = pinch(distanceFromThumb);
  landmarks[8] = { x: 0.5 + distanceFromThumb, y: 0.2 };
  landmarks[6] = { x: 0.5 + distanceFromThumb, y: 0.45 };
  return landmarks;
}

function vSign(): Landmark[] {
  const landmarks = pinch(0.2);
  landmarks[8] = { x: 0.35, y: 0.2 };
  landmarks[6] = { x: 0.35, y: 0.45 };
  landmarks[12] = { x: 0.65, y: 0.2 };
  landmarks[10] = { x: 0.65, y: 0.45 };
  return landmarks;
}

describe('SwipeGestureRecognizer', () => {
  it('recognizes a mirrored left swipe as the next-pages action', () => {
    const recognizer = new SwipeGestureRecognizer();
    recognizer.update(openPalm(0.5), 0);
    recognizer.update(openPalm(0.5), 30);
    recognizer.update(openPalm(0.5), 60);

    expect(recognizer.update(openPalm(0.72), 180).action).toBe('next-pages');
  });

  it('recognizes a mirrored right swipe as the previous-pages action', () => {
    const recognizer = new SwipeGestureRecognizer();
    recognizer.update(openPalm(0.5), 0);
    recognizer.update(openPalm(0.5), 30);
    recognizer.update(openPalm(0.5), 60);

    expect(recognizer.update(openPalm(0.28), 180).action).toBe('previous-pages');
  });

  it('requires open-palm stability and enough movement', () => {
    const recognizer = new SwipeGestureRecognizer();
    expect(recognizer.update(openPalm(0.5), 0).action).toBeNull();
    expect(recognizer.update(openPalm(0.5), 30).action).toBeNull();
    expect(recognizer.update(openPalm(0.58), 60).action).toBeNull();
  });

  it('fires once until the open palm ends', () => {
    const recognizer = new SwipeGestureRecognizer();
    recognizer.update(openPalm(0.5), 0);
    recognizer.update(openPalm(0.5), 30);
    recognizer.update(openPalm(0.5), 60);
    expect(recognizer.update(openPalm(0.72), 180).action).toBe('next-pages');
    expect(recognizer.update(openPalm(0.95), 240).action).toBeNull();

    recognizer.update(null, 300);
    recognizer.update(openPalm(0.5), 400);
    recognizer.update(openPalm(0.5), 430);
    recognizer.update(openPalm(0.5), 460);
    expect(recognizer.update(openPalm(0.28), 600).action).toBe('previous-pages');
  });

  it('cancels an unfinished swipe when detection is lost', () => {
    const recognizer = new SwipeGestureRecognizer();
    recognizer.update(openPalm(0.5), 0);
    recognizer.update(openPalm(0.5), 30);
    recognizer.update(openPalm(0.5), 60);
    recognizer.update(openPalm(0.58), 100);
    expect(recognizer.update(null, 120).action).toBeNull();
    expect(recognizer.update(openPalm(0.72), 180).action).toBeNull();
  });
});

describe('GestureRecognizer', () => {
  it('recognizes pinch apart and together as zoom actions', () => {
    const recognizer = new GestureRecognizer();
    recognizer.update(pinch(0.05), 0);
    recognizer.update(pinch(0.05), 30);
    recognizer.update(pinch(0.05), 60);
    expect(recognizer.update(pinch(0.2), 180).action).toBe('zoom-in');

    recognizer.update(null, 220);
    recognizer.update(pinch(0.2), 300);
    recognizer.update(pinch(0.2), 330);
    recognizer.update(pinch(0.2), 360);
    expect(recognizer.update(pinch(0.05), 480).action).toBe('zoom-out');
  });

  it('recognizes pointing movement and a held V sign once', () => {
    const recognizer = new GestureRecognizer();
    recognizer.update(pointing(0.5, 0.4), 0);
    expect(recognizer.update(pointing(0.6, 0.4), 150).action).toBe('move-document');

    recognizer.update(null, 200);
    recognizer.update(vSign(), 300);
    expect(recognizer.update(vSign(), 550).action).toBeNull();
    expect(recognizer.update(vSign(), 850).action).toBe('reset-zoom');
    expect(recognizer.update(vSign(), 900).action).toBeNull();
  });

  it('keeps an active pinch when the fingers separate into the pointing distance', () => {
    const recognizer = new GestureRecognizer();
    recognizer.update(pinch(0.05), 0);
    recognizer.update(pinch(0.05), 30);
    recognizer.update(pinch(0.05), 60);

    expect(recognizer.update(extendedPinch(0.05), 180).action).toBe('zoom-in');
  });
});
