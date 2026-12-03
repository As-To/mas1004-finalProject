import { describe, expect, it } from 'vitest';
import { formatGestureDebug } from './gestureDebug';

describe('formatGestureDebug', () => {
  it('shows the posture, the finger states, the status and the last action', () => {
    const text = formatGestureDebug(
      {
        posture: 'open-palm',
        fingers: { index: 'extended', middle: 'extended', ring: 'unclear', pinky: 'folded' },
        thumb: 'out',
        pinchDistance: 1.234,
        status: 'swipe: moving',
      },
      { action: { type: 'next-pages' }, timeMs: 1000 },
      3500,
    );

    expect(text).toContain('posture: open-palm');
    expect(text).toContain('fingers: thumb out, index up, middle up, ring ?, pinky folded');
    expect(text).toContain('thumb to index: 1.23 hand sizes');
    expect(text).toContain('status: swipe: moving');
    expect(text).toContain('last action: next-pages (2.5 s ago)');
  });

  it('describes a movement action with its direction', () => {
    const text = formatGestureDebug(
      { posture: 'pointing', fingers: null, thumb: null, pinchDistance: null, status: 'move: following the hand' },
      { action: { type: 'move', dx: -0.031, dy: 0.012 }, timeMs: 0 },
      100,
    );

    expect(text).toContain('last action: move left 0.03, down 0.01 (0.1 s ago)');
  });

  it('says why a recognised action was not sent to the reader', () => {
    const text = formatGestureDebug(
      { posture: 'v-sign', fingers: null, thumb: null, pinchDistance: null, status: 'reset: recognised reset-zoom' },
      { action: { type: 'reset-zoom' }, timeMs: 0, ignoredBecause: 'document not zoomed in' },
      300,
    );

    expect(text).toContain('last action: reset-zoom, ignored: document not zoomed in (0.3 s ago)');
  });

  it('says so when there is no hand and no action yet', () => {
    const text = formatGestureDebug(
      { posture: 'no-hand', fingers: null, thumb: null, pinchDistance: null, status: 'no hand' },
      null,
      0,
    );

    expect(text).toContain('posture: no-hand');
    expect(text).toContain('fingers: none');
    expect(text).toContain('thumb to index: none');
    expect(text).toContain('last action: none yet');
  });
});
