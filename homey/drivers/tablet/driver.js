import Homey from 'homey';

import { tabletsOf } from '../../lib/model.js';

export default class TabletDriver extends Homey.Driver {
  /** Lists the tablets DomusVox shares; the house has to be added first. */
  async onPairListDevices() {
    const { client } = this.homey.app;
    const home = this.homey.settings.get('home');
    if (!client || !home) throw new Error(this.homey.__('pair.houseFirstTablets'));
    return tabletsOf(client.entries).map((tablet) => ({
      name: tablet.name,
      data: { id: `${home}:tablet:${tablet.id}` },
      store: { tablet: tablet.id },
    }));
  }
}
