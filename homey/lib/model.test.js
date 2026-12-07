import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ENTRIES } from './fixtures.js';
import {
  applyChanged,
  entriesByKey,
  hasRoom,
  houseValues,
  languageOf,
  nextMaintenance,
  normalizeCode,
  normalizeUrl,
  roomsOf,
  roomValues,
  SseParser,
} from './model.js';

const entries = entriesByKey(ENTRIES);

test('the house device shows the house values; unknown stays null', () => {
  const values = houseValues(entries, 'de');
  assert.equal(values.domusvox_status, 'attention');
  assert.equal(values.alarm_contact, true);
  assert.equal(values.domusvox_open_windows, 1);
  assert.equal(values.domusvox_unavailable, null);
  assert.equal(values.domusvox_tilted_windows, null);
  assert.equal(values.domusvox_maintenance_due, 0);
  assert.equal(values.domusvox_next_maintenance, 'Rauchmelder, 1.3.2027');
});

test('rooms, sorted by name in the language of Homey', () => {
  assert.deepEqual(roomsOf(entries, 'de'), [
    { id: 'hall', name: 'Hall' },
    { id: 'kitchen', name: 'Küche' },
  ]);
  assert.deepEqual(roomValues(entries, 'kitchen'), { domusvox_open: 1, domusvox_lights_on: 0 });
  assert.deepEqual(roomValues(entries, 'hall'), { domusvox_open: 0, domusvox_lights_on: null });
  assert.ok(hasRoom(entries, 'hall'));
  assert.ok(!hasRoom(entries, 'attic'));
});

test('changes replace and remove values', () => {
  const after = applyChanged(entries, {
    entries: [{ ...ENTRIES[1], value: false }],
    removed: ['room.hall.open'],
  });
  assert.equal(houseValues(after, 'en').alarm_contact, false);
  assert.ok(!hasRoom(after, 'hall'));
  assert.equal(houseValues(entries, 'en').alarm_contact, true);
});

test('next maintenance in English, and none without dates', () => {
  assert.equal(nextMaintenance(entries, 'en'), 'Smoke alarm, 01/03/2027');
  assert.equal(nextMaintenance(new Map(), 'en'), null);
});

test('server-sent events', () => {
  const parser = new SseParser();
  const lines = [': keep-alive', '', 'event: entries', 'data: {"entries":[]}', '', 'data: x', ''];
  const events = lines.map((l) => parser.feed(l)).filter(Boolean);
  assert.deepEqual(events, [
    { event: 'entries', data: '{"entries":[]}' },
    { event: 'message', data: 'x' },
  ]);
});

test('address, code and language', () => {
  assert.equal(normalizeUrl(' domusvox.local:4173/ '), 'http://domusvox.local:4173');
  assert.equal(normalizeUrl('https://dv.example'), 'https://dv.example');
  assert.equal(normalizeCode('abcd-efgh '), 'ABCDEFGH');
  assert.equal(languageOf('de'), 'de');
  assert.equal(languageOf('nl'), 'en');
});
