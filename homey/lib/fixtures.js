/** What DomusVox sends for a small house: a kitchen, a hall, a smoke alarm, a tablet in the hall. */
const kitchen = { kind: 'room', id: 'kitchen', name: { en: 'Kitchen', de: 'Küche' } };
const hall = { kind: 'room', id: 'hall', name: 'Hall' };
const hallTablet = { kind: 'tablet', id: 't1', name: 'Hall tablet' };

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
  { key: 'maintenance.smoke.status', quantity: 'maintenance_status', subject: { kind: 'maintenance', id: 'smoke', name: { en: 'Smoke alarm', de: 'Rauchmelder' }, roomId: 'kitchen' }, group: 'maintenance', type: 'enum', value: 'soon', options: ['ok', 'soon', 'due'], basis: 'planned' },
  { key: 'room.kitchen.airing', quantity: 'airing', subject: kitchen, group: 'climate', type: 'enum', value: 'air_now', options: ['none', 'air_now', 'fan_running', 'fan_helping'], basis: 'measured' },
  { key: 'room.kitchen.mould', quantity: 'mould', subject: kitchen, group: 'climate', type: 'enum', value: 'watch', options: ['none', 'watch', 'risk'], basis: 'assumed' },
  { key: 'house.rooms_to_air', quantity: 'rooms_to_air', subject: { kind: 'house' }, group: 'climate', type: 'number', value: 1, basis: 'measured', attributes: { rooms: ['kitchen'] } },
  { key: 'house.mould_risk_rooms', quantity: 'mould_risk_rooms', subject: { kind: 'house' }, group: 'climate', type: 'number', value: 0, basis: 'assumed', attributes: { rooms: [] } },
  { key: 'tablet.t1.online', quantity: 'online', subject: hallTablet, group: 'tablets', type: 'binary', value: true, basis: 'measured' },
  { key: 'tablet.t1.battery', quantity: 'battery', subject: hallTablet, group: 'tablets', type: 'number', unit: '%', value: 42, basis: 'measured', attributes: { charging: false } },
  { key: 'tablet.t1.start_view', quantity: 'start_view', subject: hallTablet, group: 'tablets', type: 'enum', value: 'plan', options: ['plan', '3d', 'list'], basis: 'measured' },
  { key: 'house.maintenance_due', quantity: 'maintenance_due', subject: { kind: 'house' }, group: 'maintenance', type: 'number', value: 0, basis: 'planned' },
];
