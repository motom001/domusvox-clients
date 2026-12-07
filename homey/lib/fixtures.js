/** What DomusVox sends for a small house: a kitchen, a hall, a smoke alarm. */
const kitchen = { kind: 'room', id: 'kitchen', name: { en: 'Kitchen', de: 'Küche' } };
const hall = { kind: 'room', id: 'hall', name: 'Hall' };

export const ENTRIES = [
  { key: 'house.status', quantity: 'status', subject: { kind: 'house' }, group: 'status', type: 'enum', value: 'attention', options: ['ok', 'attention'], basis: 'measured' },
  { key: 'house.something_open', quantity: 'something_open', subject: { kind: 'house' }, group: 'status', type: 'binary', value: true, basis: 'measured' },
  { key: 'house.open_windows', quantity: 'open_windows', subject: { kind: 'house' }, group: 'status', type: 'number', value: 1, basis: 'measured' },
  { key: 'house.unavailable', quantity: 'unavailable', subject: { kind: 'house' }, group: 'status', type: 'number', value: null, basis: 'measured' },
  { key: 'room.kitchen.open', quantity: 'open', subject: kitchen, group: 'status', type: 'number', value: 1, basis: 'measured' },
  { key: 'room.kitchen.lights_on', quantity: 'lights_on', subject: kitchen, group: 'status', type: 'number', value: 0, basis: 'measured' },
  { key: 'room.hall.open', quantity: 'open', subject: hall, group: 'status', type: 'number', value: 0, basis: 'measured' },
  { key: 'maintenance.smoke.next', quantity: 'maintenance_next', subject: { kind: 'maintenance', id: 'smoke', name: { en: 'Smoke alarm', de: 'Rauchmelder' }, roomId: 'kitchen' }, group: 'maintenance', type: 'date', value: '2027-03-01', basis: 'planned' },
  { key: 'maintenance.boiler.next', quantity: 'maintenance_next', subject: { kind: 'maintenance', id: 'boiler', name: 'Boiler' }, group: 'maintenance', type: 'date', value: '2027-09-15', basis: 'planned' },
  { key: 'house.maintenance_due', quantity: 'maintenance_due', subject: { kind: 'house' }, group: 'maintenance', type: 'number', value: 0, basis: 'planned' },
];
