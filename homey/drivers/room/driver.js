import Homey from 'homey';

import { roomsOf } from '../../lib/model.js';

export default class RoomDriver extends Homey.Driver {
  /** Lists the rooms DomusVox shares; the house has to be added first. */
  async onPairListDevices() {
    const { client } = this.homey.app;
    const home = this.homey.settings.get('home');
    if (!client || !home) throw new Error(this.homey.__('pair.houseFirst'));
    return roomsOf(client.entries, this.homey.app.language).map((room) => ({
      name: room.name,
      data: { id: `${home}:${room.id}` },
      store: { room: room.id },
    }));
  }
}
