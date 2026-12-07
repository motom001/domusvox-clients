import { LiveDevice } from '../../lib/live-device.js';
import { houseValues } from '../../lib/model.js';

export default class HouseDevice extends LiveDevice {
  valuesFrom(entries) {
    return houseValues(entries, this.homey.app.language);
  }

  stillShared(entries) {
    return entries.size > 0;
  }

  async changed(capability, value, before) {
    if (capability === 'domusvox_status' && value) {
      await this.homey.flow
        .getDeviceTriggerCard('status_changed')
        .trigger(this, { status: this.homey.__(`status.${value}`) }, { status: value })
        .catch(this.error);
    }
    if (capability === 'domusvox_maintenance_due' && typeof value === 'number' && value > (before ?? 0)) {
      await this.homey.flow
        .getDeviceTriggerCard('maintenance_became_due')
        .trigger(this, { due: value })
        .catch(this.error);
    }
  }
}
