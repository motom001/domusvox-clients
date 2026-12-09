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

  async changed(capability, value) {
    if (capability === 'domusvox_airing' && value === 'air_now') {
      await this.homey.flow.getDeviceTriggerCard('airing_advised').trigger(this).catch(this.error);
    }
    if (capability === 'domusvox_mould' && (value === 'watch' || value === 'risk')) {
      await this.homey.flow
        .getDeviceTriggerCard('mould_risk')
        .trigger(this, { level: this.homey.__(`mould.${value}`) })
        .catch(this.error);
    }
  }
}
