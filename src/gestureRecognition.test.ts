import { describe, expect, it } from 'vitest';
import { SwipeGestureRecognizer, type Landmark } from './gestureRecognition';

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
