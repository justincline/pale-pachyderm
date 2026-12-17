import { describe, expect, it } from 'vitest';
import { qrPath } from './qr';

describe('qrPath', () => {
  it('makes a valid-sized square path for a display URL', () => {
    const { size, d } = qrPath('http://192.168.1.20:3000/display');
    expect(size).toBeGreaterThanOrEqual(21);
    expect((size - 17) % 4).toBe(0); // QR sizes are 4·version + 17
    expect(d.startsWith('M4 4h1v1h-1z')).toBe(true); // top-left finder corner is dark, offset by the quiet zone
  });
  it('changes when the text changes', () => {
    expect(qrPath('http://a/display').d).not.toBe(qrPath('http://b/display').d);
  });
});
