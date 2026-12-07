import { LiveDevice } from '../../lib/live-device.js';
import { hasRoom, roomValues } from '../../lib/model.js';

export default class RoomDevice extends LiveDevice {
  get room() {
    return this.getStore().room;
  }

  valuesFrom(entries) {
    return roomValues(entries, this.room);
  }

  stillShared(entries) {
    return hasRoom(entries, this.room);
  }
}
