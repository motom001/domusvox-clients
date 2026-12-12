import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';

import { act, DomusVoxClient, exportNow, pair, pairingState, requestPairing } from './client.js';
import { ENTRIES } from './fixtures.js';

/** A tiny stand-in for DomusVox: pairing, export and the stream. */
async function fakeDomusVox() {
  const streams = new Set();
  const server = createServer((req, res) => {
    const auth = req.headers.authorization;
    if (req.method === 'POST' && req.url === '/api/pair/hub') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const ok = JSON.parse(body).code === 'ABCDEFGH';
        res.writeHead(ok ? 201 : 404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(ok ? { tablet: { id: 't1' }, key: 'dvx_key' } : { error: 'No such code.' }));
      });
      return;
    }
    if (auth !== 'Bearer dvx_key') {
      res.writeHead(401).end();
      return;
    }
    if (req.method === 'POST' && req.url === '/api/export/actions') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const data = JSON.parse(body);
        const status =
          data.action === 'maintenance_done' ? (data.entry === 'smoke' ? 200 : 404)
          : data.action === 'tablet_command' ? (data.command === 'wake' ? 202 : 409)
          : 403;
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(status < 300 ? { ok: data.action } : { error: 'No.' }));
      });
      return;
    }
    if (req.url === '/api/export') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ home: 'demo', entries: ENTRIES }));
      return;
    }
    if (req.url === '/api/export/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(': keep-alive\n\n');
      res.write(`event: entries\ndata: ${JSON.stringify({ home: 'demo', entries: ENTRIES })}\n\n`);
      streams.add(res);
      req.on('close', () => streams.delete(res));
      return;
    }
    res.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  const send = (event, data) => {
    for (const res of streams) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const close = () => {
    for (const res of streams) res.destroy();
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  };
  return { url, send, close };
}

test('pairs with the code and reads once', async () => {
  const dv = await fakeDomusVox();
  try {
    assert.equal(await pair(dv.url, 'abcd-efgh'), 'dvx_key');
    await assert.rejects(pair(dv.url, 'WRONG'), { code: 'invalid_code' });
    const now = await exportNow({ url: dv.url, key: 'dvx_key' });
    assert.equal(now.home, 'demo');
    assert.equal(now.entries.size, ENTRIES.length);
    await assert.rejects(exportNow({ url: dv.url, key: 'dvx_wrong' }), { code: 'auth_failed' });
  } finally {
    await dv.close();
  }
});

test('no answer is cannot_connect', async () => {
  await assert.rejects(pair('http://127.0.0.1:9', 'ABCDEFGH'), { code: 'cannot_connect' });
});

test('follows the stream: everything first, then changes', async () => {
  const dv = await fakeDomusVox();
  const client = new DomusVoxClient({ url: dv.url, key: 'dvx_key' });
  try {
    const first = once(client, 'entries');
    client.start();
    const [entries] = await first;
    assert.equal(entries.size, ENTRIES.length);
    assert.ok(client.connected);
    const next = once(client, 'entries');
    dv.send('changed', { entries: [{ ...ENTRIES[1], value: false }], removed: ['room.hall.open'] });
    const [after] = await next;
    assert.equal(after.get('house.something_open').value, false);
    assert.ok(!after.has('room.hall.open'));
    const gone = once(client, 'unavailable');
    await dv.close();
    await gone;
    assert.ok(!client.connected);
  } finally {
    client.stop();
  }
});

test('a removed hub reports auth_failed and stops trying', async () => {
  const dv = await fakeDomusVox();
  const client = new DomusVoxClient({ url: dv.url, key: 'dvx_removed' });
  try {
    const failed = once(client, 'auth_failed');
    client.start();
    await failed;
  } finally {
    client.stop();
    await dv.close();
  }
});

test('asks DomusVox to act and names why it refused (#537)', async () => {
  const dv = await fakeDomusVox();
  const config = { url: dv.url, key: 'dvx_key' };
  try {
    assert.deepEqual(await act(config, { action: 'maintenance_done', entry: 'smoke' }), {
      ok: 'maintenance_done',
    });
    await assert.rejects(act(config, { action: 'maintenance_done', entry: 'nope' }), { code: 'not_found' });
    assert.deepEqual(await act(config, { action: 'tablet_command', tablet: 't1', command: 'wake' }), {
      ok: 'tablet_command',
    });
    await assert.rejects(act(config, { action: 'tablet_command', tablet: 't1', command: 'reload' }), {
      code: 'offline',
    });
    await assert.rejects(act(config, { action: 'tablet_start_view', tablet: 't1', view: '3d' }), {
      code: 'forbidden',
    });
    await assert.rejects(act({ ...config, key: 'dvx_wrong' }, { action: 'maintenance_done' }), {
      code: 'auth_failed',
    });
  } finally {
    await dv.close();
  }
});

/** A stand-in for DomusVox's pairing requests: let in after the second question. */
async function fakeRequests({ answer = 'approve', old = false } = {}) {
  let asked = 0;
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const send = (status, data) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data));
      };
      if (old) return send(404, {});
      if (req.url === '/api/pair/hub/request') {
        assert.equal(JSON.parse(body).name, 'Homey Pro');
        return send(202, { id: 'r1', token: 'secret', expires: '2026-12-12T13:00:00Z' });
      }
      if (req.url === '/api/pair/hub/request/r1') {
        if (JSON.parse(body).token !== 'secret') return send(404, { state: 'unknown' });
        asked += 1;
        if (asked < 2) return send(202, { state: 'pending' });
        if (answer === 'deny') return send(403, { state: 'denied' });
        return send(201, { state: 'approved', tablet: { id: 'h1', kind: 'hub', home: 'zuhause' }, key: 'dvx_new' });
      }
      return send(404, {});
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

test('a request waits until DomusVox lets Homey in, then brings the key and the home', async () => {
  const { server, url } = await fakeRequests();
  try {
    const request = await requestPairing(url, 'Homey Pro');
    assert.deepEqual(request, { id: 'r1', token: 'secret' });
    assert.deepEqual(await pairingState(url, request), { state: 'pending' });
    assert.deepEqual(await pairingState(url, request), { state: 'approved', key: 'dvx_new', home: 'zuhause' });
    assert.deepEqual(await pairingState(url, { id: 'r1', token: 'wrong' }), { state: 'expired' });
  } finally {
    server.close();
  }
});

test('a request that was turned away says so', async () => {
  const { server, url } = await fakeRequests({ answer: 'deny' });
  try {
    const request = await requestPairing(url, 'Homey Pro');
    await pairingState(url, request);
    assert.deepEqual(await pairingState(url, request), { state: 'denied' });
  } finally {
    server.close();
  }
});

test('an older DomusVox without requests asks for a code', async () => {
  const { server, url } = await fakeRequests({ old: true });
  try {
    await assert.rejects(requestPairing(url, 'Homey Pro'), { code: 'no_request' });
  } finally {
    server.close();
  }
});
