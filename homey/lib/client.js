/**
 * Talks to a DomusVox server: pair once, then read and subscribe.
 * Uses Node's own fetch, so the app needs no packages.
 */
import { EventEmitter } from 'node:events';

import { applyChanged, entriesByKey, normalizeCode, SseParser } from './model.js';

const RETRY_FIRST_MS = 1_000;
const RETRY_MAX_MS = 60_000;
/** The stream sends a keep-alive every 25 s; nothing for this long means it is gone. */
const STALE_MS = 90_000;

export class DomusVoxError extends Error {
  constructor(code, message) {
    super(message ?? code);
    this.code = code; // cannot_connect | invalid_code | auth_failed | no_such_home | forbidden | offline | not_found
  }
}

function checked(res) {
  if (res.status === 401 || res.status === 403) throw new DomusVoxError('auth_failed');
  if (res.status === 400 || res.status === 404) throw new DomusVoxError('no_such_home');
  if (!res.ok) throw new DomusVoxError('cannot_connect', `HTTP ${res.status}`);
  return res;
}

async function request(url, init) {
  try {
    return await fetch(url, init);
  } catch (err) {
    throw new DomusVoxError('cannot_connect', err?.cause?.message ?? err?.message);
  }
}

/** Sends the code from the Workbench once; returns the hub's key. */
export async function pair(url, code, home) {
  const res = await request(`${url}/api/pair/hub`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: normalizeCode(code), ...(home && { home }) }),
    signal: AbortSignal.timeout(15_000),
  });
  if ([400, 403, 404, 409, 410].includes(res.status)) throw new DomusVoxError('invalid_code');
  if (!res.ok) throw new DomusVoxError('cannot_connect', `HTTP ${res.status}`);
  const data = await res.json();
  if (typeof data?.key !== 'string' || !data.key) throw new DomusVoxError('cannot_connect', 'No key');
  return data.key;
}

/**
 * Asks DomusVox to let this Homey in, without a code: the request waits in
 * DomusVox's Workbench until someone lets it in. Returns { id, token }.
 * Throws DomusVoxError no_request when DomusVox is too old for this.
 */
export async function requestPairing(url, name) {
  const res = await request(`${url}/api/pair/hub/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 404 || res.status === 405) throw new DomusVoxError('no_request');
  if (res.status === 429) throw new DomusVoxError('busy');
  if (!res.ok) throw new DomusVoxError('cannot_connect', `HTTP ${res.status}`);
  const data = await res.json();
  if (typeof data?.id !== 'string' || typeof data?.token !== 'string') {
    throw new DomusVoxError('cannot_connect', 'No request');
  }
  return { id: data.id, token: data.token };
}

/**
 * What became of a request: { state: 'pending' }, { state: 'approved', key,
 * home } (the key comes once), or { state: 'denied' | 'expired' }.
 */
export async function pairingState(url, { id, token }) {
  const res = await request(`${url}/api/pair/hub/request/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 202) return { state: 'pending' };
  if (res.status === 403) return { state: 'denied' };
  if (res.status === 404 || res.status === 410) return { state: 'expired' };
  if (!res.ok) throw new DomusVoxError('cannot_connect', `HTTP ${res.status}`);
  const data = await res.json();
  if (typeof data?.key !== 'string' || !data.key) throw new DomusVoxError('cannot_connect', 'No key');
  return { state: 'approved', key: data.key, home: data.tablet?.home };
}

/** Everything DomusVox shares right now: { home, entries }. */
export async function exportNow({ url, key, home }) {
  const query = home ? `?home=${encodeURIComponent(home)}` : '';
  const res = checked(
    await request(`${url}/api/export${query}`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15_000),
    }),
  );
  const data = await res.json();
  return { home: String(data.home ?? home ?? ''), entries: entriesByKey(data.entries) };
}

/**
 * Asks DomusVox to do something (#537): mark maintenance done, send a tablet
 * a command, set where a tablet opens. Throws DomusVoxError with the code
 * forbidden (the hub's role does not allow it), offline, not_found,
 * auth_failed or cannot_connect.
 */
export async function act({ url, key, home }, body) {
  const query = home ? `?home=${encodeURIComponent(home)}` : '';
  const res = await request(`${url}/api/export/actions${query}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 401) throw new DomusVoxError('auth_failed');
  if (res.status === 403) throw new DomusVoxError('forbidden');
  if (res.status === 404) throw new DomusVoxError('not_found');
  if (res.status === 409) throw new DomusVoxError('offline');
  if (!res.ok) throw new DomusVoxError('cannot_connect', `HTTP ${res.status}`);
  return res.json();
}

/**
 * Keeps the stream open and tries again when it breaks.
 * Events: "entries" (Map by key), "available", "unavailable" (reason), "auth_failed".
 */
export class DomusVoxClient extends EventEmitter {
  #config;
  #abort = null;
  #stopped = false;
  #retry = null;
  entries = new Map();
  connected = false;

  constructor(config) {
    super();
    this.#config = config;
  }

  start() {
    this.#stopped = false;
    void this.#run(RETRY_FIRST_MS);
  }

  stop() {
    this.#stopped = true;
    clearTimeout(this.#retry);
    this.#abort?.abort();
  }

  #set(entries) {
    this.entries = entries;
    this.emit('entries', entries);
  }

  #down(reason) {
    if (this.connected) {
      this.connected = false;
      this.emit('unavailable', reason);
    }
  }

  async #run(wait) {
    if (this.#stopped) return;
    let next = wait;
    try {
      const got = await this.#stream();
      if (got) next = RETRY_FIRST_MS;
      this.#down('The stream ended');
    } catch (err) {
      if (err?.code === 'auth_failed') {
        this.#down('DomusVox no longer knows this Homey');
        this.emit('auth_failed');
        return;
      }
      this.#down(err?.message ?? String(err));
    }
    if (this.#stopped) return;
    this.#retry = setTimeout(() => void this.#run(Math.min(next * 2, RETRY_MAX_MS)), next);
  }

  /** Reads the stream until it ends; returns whether anything came. */
  async #stream() {
    const { url, key, home } = this.#config;
    const query = home ? `?home=${encodeURIComponent(home)}` : '';
    this.#abort = new AbortController();
    let stale = setTimeout(() => this.#abort.abort(), STALE_MS);
    const res = checked(
      await request(`${url}/api/export/events${query}`, {
        headers: { Authorization: `Bearer ${key}`, Accept: 'text/event-stream' },
        signal: this.#abort.signal,
      }),
    );
    const parser = new SseParser();
    const decoder = new TextDecoder();
    let rest = '';
    let got = false;
    try {
      for await (const chunk of res.body) {
        clearTimeout(stale);
        stale = setTimeout(() => this.#abort.abort(), STALE_MS);
        rest += decoder.decode(chunk, { stream: true });
        const lines = rest.split(/\r?\n/u);
        rest = lines.pop() ?? '';
        for (const line of lines) {
          const done = parser.feed(line);
          if (!done) continue;
          let data;
          try {
            data = JSON.parse(done.data);
          } catch {
            continue;
          }
          got = true;
          if (!this.connected) {
            this.connected = true;
            this.emit('available');
          }
          if (done.event === 'entries') this.#set(entriesByKey(data.entries));
          else if (done.event === 'changed') this.#set(applyChanged(this.entries, data));
        }
      }
    } catch (err) {
      if (!this.#stopped) throw new DomusVoxError('cannot_connect', err?.message);
    } finally {
      clearTimeout(stale);
    }
    return got;
  }
}
