/**
 * What DomusVox sends, as plain JavaScript, without Homey.
 *
 * DomusVox serves its own results (house status, maintenance, planning
 * values) as a list of entries: GET /api/export and the stream
 * GET /api/export/events. This module reads them and works out the values of
 * the Homey devices: one for the house, one per room. It imports nothing from
 * Homey, so `node --test` runs it.
 */

/** House values → capabilities of the house device. */
export const HOUSE_CAPABILITIES = {
  'house.status': 'domusvox_status',
  'house.something_open': 'alarm_contact',
  'house.open_windows': 'domusvox_open_windows',
  'house.tilted_windows': 'domusvox_tilted_windows',
  'house.open_doors': 'domusvox_open_doors',
  'house.open_gates': 'domusvox_open_gates',
  'house.lights_on': 'domusvox_lights_on',
  'house.unavailable': 'domusvox_unavailable',
  'house.maintenance_due': 'domusvox_maintenance_due',
  'house.rooms_to_air': 'domusvox_rooms_to_air',
  'house.mould_risk_rooms': 'domusvox_mould_risk_rooms',
};

/** Room values ("room.<id>.<quantity>") → capabilities of a room device. */
export const ROOM_CAPABILITIES = {
  open: 'domusvox_open',
  lights_on: 'domusvox_lights_on',
  airing: 'domusvox_airing',
  mould: 'domusvox_mould',
};

/** Tablet values ("tablet.<id>.<quantity>") → capabilities of a tablet device. */
export const TABLET_CAPABILITIES = {
  online: 'domusvox_online',
  battery: 'measure_battery',
  start_view: 'domusvox_start_view',
};

/** What a hub may send to a tablet (POST /api/export/actions, tablet_command). */
export const TABLET_COMMANDS = ['reload', 'start', 'wake'];
export const TABLET_VIEWS = ['plan', '3d', 'list'];

/** The entries of an "entries" event or of GET /api/export, by key. */
export function entriesByKey(raw) {
  const map = new Map();
  for (const entry of raw ?? []) {
    if (entry && typeof entry.key === 'string') map.set(entry.key, entry);
  }
  return map;
}

/** The entries after a "changed" event: { entries, removed }. */
export function applyChanged(current, data) {
  const after = new Map(current);
  for (const [key, entry] of entriesByKey(data?.entries)) after.set(key, entry);
  for (const key of data?.removed ?? []) after.delete(key);
  return after;
}

/** A name in the wanted language, else English, else any. */
export function nameIn(name, language) {
  if (typeof name === 'string') return name;
  if (name && typeof name === 'object') {
    return name[language] ?? name.en ?? Object.values(name).find((v) => typeof v === 'string') ?? '';
  }
  return '';
}

/** "de" for a German Homey, "en" for everything else. */
export const languageOf = (homeyLanguage) => (String(homeyLanguage ?? '').startsWith('de') ? 'de' : 'en');

/** The rooms DomusVox shares values about, by name. */
export function roomsOf(entries, language) {
  const rooms = new Map();
  for (const entry of entries.values()) {
    if (entry.subject?.kind === 'room' && !rooms.has(entry.subject.id)) {
      rooms.set(entry.subject.id, nameIn(entry.subject.name, language) || entry.subject.id);
    }
  }
  return [...rooms].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, language));
}

/** A capability's value: null when DomusVox does not know it right now. */
function valueOf(entry) {
  if (!entry || entry.value === null || entry.value === undefined) return null;
  return entry.value;
}

/** The soonest maintenance date, e.g. "Smoke alarm, 2027-03-01"; null without one. */
export function nextMaintenance(entries, language) {
  let soonest = null;
  for (const entry of entries.values()) {
    if (entry.quantity !== 'maintenance_next' || typeof entry.value !== 'string') continue;
    if (!soonest || entry.value < soonest.value) soonest = entry;
  }
  if (!soonest) return null;
  const date = new Date(`${soonest.value}T12:00:00Z`);
  const shown = Number.isNaN(date.getTime())
    ? soonest.value
    : date.toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { timeZone: 'UTC' });
  return `${nameIn(soonest.subject?.name, language)}, ${shown}`;
}

/** The capability values of the house device. */
export function houseValues(entries, language) {
  const values = {};
  for (const [key, capability] of Object.entries(HOUSE_CAPABILITIES)) {
    values[capability] = valueOf(entries.get(key));
  }
  values.domusvox_next_maintenance = nextMaintenance(entries, language);
  return values;
}

/** The capability values of a room device. */
export function roomValues(entries, roomId) {
  const values = {};
  for (const [quantity, capability] of Object.entries(ROOM_CAPABILITIES)) {
    values[capability] = valueOf(entries.get(`room.${roomId}.${quantity}`));
  }
  return values;
}

/** The tablets DomusVox shares, by name. */
export function tabletsOf(entries) {
  const tablets = new Map();
  for (const entry of entries.values()) {
    if (entry.subject?.kind === 'tablet' && !tablets.has(entry.subject.id)) {
      tablets.set(entry.subject.id, String(entry.subject.name ?? '') || entry.subject.id);
    }
  }
  return [...tablets].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** The capability values of a tablet device. */
export function tabletValues(entries, tabletId) {
  const values = {};
  for (const [quantity, capability] of Object.entries(TABLET_CAPABILITIES)) {
    values[capability] = valueOf(entries.get(`tablet.${tabletId}.${quantity}`));
  }
  return values;
}

/** Whether DomusVox still shares this tablet. */
export const hasTablet = (entries, tabletId) => entries.has(`tablet.${tabletId}.online`);

/** The maintenance entries, soonest first: { id, name, next, status }. */
export function maintenanceOf(entries, language) {
  const found = [];
  for (const entry of entries.values()) {
    if (entry.quantity !== 'maintenance_next' || entry.subject?.kind !== 'maintenance') continue;
    const id = entry.subject.id;
    found.push({
      id,
      name: nameIn(entry.subject.name, language) || id,
      next: typeof entry.value === 'string' ? entry.value : null,
      status: entries.get(`maintenance.${id}.status`)?.value ?? null,
    });
  }
  return found.sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999') || a.name.localeCompare(b.name));
}

/** Whether DomusVox still shares anything about this room. */
export const hasRoom = (entries, roomId) =>
  [...entries.values()].some((e) => e.subject?.kind === 'room' && e.subject.id === roomId);

/** Reads Server-Sent Events line by line: "event:", "data:", a blank line ends one. */
export class SseParser {
  #event = 'message';
  #data = [];

  /** Feeds one line without its line break; returns { event, data } when one is complete. */
  feed(line) {
    if (line === '') {
      if (this.#data.length === 0) {
        this.#event = 'message';
        return null;
      }
      const done = { event: this.#event, data: this.#data.join('\n') };
      this.#event = 'message';
      this.#data = [];
      return done;
    }
    if (line.startsWith(':')) return null;
    const colon = line.indexOf(':');
    const name = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (name === 'event') this.#event = value;
    else if (name === 'data') this.#data.push(value);
    return null;
  }
}

/** "domusvox.local:4173/" → "http://domusvox.local:4173". */
export function normalizeUrl(url) {
  let clean = String(url ?? '').trim();
  // Trim trailing slashes without a regex: /\/+$/ backtracks quadratically on long slash runs.
  let end = clean.length;
  while (end > 0 && clean[end - 1] === '/') end -= 1;
  clean = clean.slice(0, end);
  if (!clean.includes('://')) clean = `http://${clean}`;
  return clean;
}

/** The pairing code as DomusVox wants it: "abcd-efgh" → "ABCDEFGH". */
export const normalizeCode = (code) => String(code ?? '').toUpperCase().replace(/[\s-]/gu, '');
