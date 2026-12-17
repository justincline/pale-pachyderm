import { describe, expect, it } from 'vitest';
import { screenUrls } from './screenUrls';

const at = (hostname: string, port = '3000') => ({ protocol: 'http:', hostname, port });

describe('screenUrls', () => {
  it('uses LAN addresses instead of localhost', () => {
    expect(screenUrls(['192.168.1.20'], at('localhost'), '/display')).toEqual(['http://192.168.1.20:3000/display']);
  });
  it('puts the address the admin is already using first', () => {
    expect(screenUrls(['10.0.0.5', '192.168.1.20'], at('192.168.1.20'), '/admin'))
      .toEqual(['http://192.168.1.20:3000/admin', 'http://10.0.0.5:3000/admin']);
  });
  it('keeps the page port, so the Vite dev server works', () => {
    expect(screenUrls(['192.168.1.20'], at('localhost', '5173'), '/display')).toEqual(['http://192.168.1.20:5173/display']);
  });
  it('falls back to the current address when there is no LAN address', () => {
    expect(screenUrls([], at('localhost'), '/display')).toEqual(['http://localhost:3000/display']);
  });
  it('omits an empty port', () => {
    expect(screenUrls(['192.168.1.20'], at('localhost', ''), '/display')).toEqual(['http://192.168.1.20/display']);
  });
});
