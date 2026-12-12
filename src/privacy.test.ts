/**
 * Guards for the privacy requirements: documents, camera images and hand
 * landmarks stay in the browser.
 */
import { describe, expect, it } from 'vitest';
import page from '../index.html?raw';
import { MEDIAPIPE_WASM_PATH } from './handDetection';

/** The text of every source file of the application, tests left out. */
const sourceTexts = import.meta.glob<string>(['./*.ts', '!./*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('network access', () => {
  const policy = page.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1] ?? '';
  const allowed = policy.replace(/^connect-src\s+/, '').split(/\s+/);

  it('lets the page connect only to itself and to the MediaPipe runtime', () => {
    expect(policy.startsWith('connect-src ')).toBe(true);
    expect(allowed.sort()).toEqual(["'self'", 'blob:', 'data:', 'https://cdn.jsdelivr.net']);
  });

  it('still allows the address the MediaPipe runtime is downloaded from', () => {
    expect(allowed).toContain(new URL(MEDIAPIPE_WASM_PATH).origin);
  });

  it('does not allow the address the MediaPipe library sends usage statistics to', () => {
    expect(policy).not.toContain('googleapis');
    expect(policy).not.toContain('*');
  });
});

describe('application source', () => {
  const sources = Object.entries(sourceTexts).map(([name, text]) => ({ name, text }));

  it('does not send or store personal data or record camera media', () => {
    const forbidden = [
      'fetch(',
      'XMLHttpRequest',
      'WebSocket',
      'sendBeacon',
      'sessionStorage',
      'indexedDB',
      'document.cookie',
      'MediaRecorder',
      'toDataURL',
      'toBlob',
    ];

    expect(sources.length).toBeGreaterThan(5);
    for (const { name, text } of sources) {
      for (const api of forbidden) {
        expect(text.includes(api), `${name} uses ${api}`).toBe(false);
      }
    }
  });

  it('uses local storage only for pointer calibration settings', () => {
    const main = sourceTexts['./main.ts'];
    expect(main).toContain("const TRACKING_CALIBRATION_KEY = 'hands-free-cookbook.pointer-calibration'");
    expect(main).toContain('localStorage.getItem(TRACKING_CALIBRATION_KEY)');
    expect(main).toContain('localStorage.setItem(TRACKING_CALIBRATION_KEY');
  });

  it('asks for the camera image only, never for sound', () => {
    const main = sourceTexts['./main.ts'];

    expect(main).toContain('getUserMedia({ video: true, audio: false })');
    expect(main.match(/getUserMedia\(/g)).toHaveLength(1);
  });
});
