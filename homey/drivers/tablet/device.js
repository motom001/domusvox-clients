import { LiveDevice } from '../../lib/live-device.js';
import { hasTablet, tabletValues } from '../../lib/model.js';

export default class TabletDevice extends LiveDevice {
  get tablet() {
    return this.getStore().tablet;
  }

  async onInit() {
    await super.onInit();
    // Where the tablet opens; DomusVox lets only a hub that may set up change it.
    this.registerCapabilityListener('domusvox_start_view', async (view) => {
      await this.homey.app.act({ action: 'tablet_start_view', tablet: this.tablet, view }, 'setup');
    });
  }

  valuesFrom(entries) {
    return tabletValues(entries, this.tablet);
  }

  stillShared(entries) {
    return hasTablet(entries, this.tablet);
  }
}
