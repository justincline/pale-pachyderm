import type { BroadcastPayload } from '../shared/types';

const PIN_KEY = 'adminPin';

/** Sends one write. Asks for the admin PIN only if the server requires it, then remembers it. */
export async function api(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<BroadcastPayload> {
  const pin = localStorage.getItem(PIN_KEY);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(pin ? { 'x-admin-pin': pin } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Nothing was saved.');
  }
  if (res.status === 401) {
    const entered = window.prompt('Admin PIN');
    if (entered) {
      localStorage.setItem(PIN_KEY, entered);
      return api(method, path, body);
    }
    localStorage.removeItem(PIN_KEY);
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.message ?? `The server said ${res.status}.`);
  return json;
}
