import { describe, expect, it, vi } from 'vitest';
import { getCameraErrorMessage, stopCameraStream } from './camera';

describe('camera helpers', () => {
  it('describes common camera permission and availability errors', () => {
    expect(getCameraErrorMessage(new DOMException('denied', 'NotAllowedError'))).toContain('permission');
    expect(getCameraErrorMessage(new DOMException('missing', 'NotFoundError'))).toContain('No camera');
    expect(getCameraErrorMessage(new DOMException('busy', 'NotReadableError'))).toContain('unavailable');
  });

  it('stops every track when the camera is released', () => {
    const firstTrack = { stop: vi.fn() };
    const secondTrack = { stop: vi.fn() };
    const stream = { getTracks: () => [firstTrack, secondTrack] } as unknown as MediaStream;

    stopCameraStream(stream);

    expect(firstTrack.stop).toHaveBeenCalledOnce();
    expect(secondTrack.stop).toHaveBeenCalledOnce();
  });
});
