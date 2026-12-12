import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ENTRIES } from './fixtures.js';
import {
  applyChanged,
  entriesByKey,
  hasRoom,
  houseValues,
  hasTablet,
  languageOf,
  maintenanceOf,
  nextMaintenance,
  normalizeCode,
  normalizeUrl,
  roomsOf,
  roomValues,
  SseParser,
  tabletsOf,
  tabletValues,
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
  assert.deepEqual(roomValues(entries, 'kitchen'), {
    domusvox_open: 1,
    domusvox_lights_on: 0,
    domusvox_airing: 'air_now',
    domusvox_mould: 'watch',
  });
  assert.deepEqual(roomValues(entries, 'hall'), {
    domusvox_open: 0,
    domusvox_lights_on: null,
    domusvox_airing: null,
    domusvox_mould: null,
  });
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
  assert.equal(normalizeUrl('http://dv.example///'), 'http://dv.example');
  assert.equal(normalizeUrl('/'.repeat(100000) + 'x'), `http://${'/'.repeat(100000)}x`);
  assert.equal(normalizeCode('abcd-efgh '), 'ABCDEFGH');
  assert.equal(languageOf('de'), 'de');
  assert.equal(languageOf('nl'), 'en');
});

test('rooms show airing advice and mould risk, the house counts them (#537)', () => {
  assert.equal(roomValues(entries, 'kitchen').domusvox_airing, 'air_now');
  assert.equal(roomValues(entries, 'kitchen').domusvox_mould, 'watch');
  assert.equal(roomValues(entries, 'hall').domusvox_airing, null);
  assert.equal(houseValues(entries, 'en').domusvox_rooms_to_air, 1);
  assert.equal(houseValues(entries, 'en').domusvox_mould_risk_rooms, 0);
});

test('each tablet is its own device (#537)', () => {
  assert.deepEqual(tabletsOf(entries), [{ id: 't1', name: 'Hall tablet' }]);
  assert.deepEqual(tabletValues(entries, 't1'), {
    domusvox_online: true,
    measure_battery: 42,
    domusvox_start_view: 'plan',
  });
  assert.equal(hasTablet(entries, 't1'), true);
  assert.equal(hasTablet(entries, 't2'), false);
});

test('maintenance entries for the action card, soonest first', () => {
  assert.deepEqual(maintenanceOf(entries, 'de'), [
    { id: 'smoke', name: 'Rauchmelder', next: '2027-03-01', status: 'soon' },
    { id: 'boiler', name: 'Boiler', next: '2027-09-15', status: null },
  ]);
});
