import Homey from 'homey';

export default class HouseDriver extends Homey.Driver {
  /** Pairing: the address of DomusVox and the code from its Workbench (pair/start.html). */
  async onPair(session) {
    let home = null;
    session.setHandler('pair', async ({ url, code, home: wanted }) => {
      try {
        const now = await this.homey.app.pairWith(url, code, wanted);
        home = now.home;
        return { ok: true };
      } catch (err) {
        return { ok: false, error: this.homey.__(`pair.error.${err?.code ?? 'cannot_connect'}`) };
      }
    });
    session.setHandler('list_devices', async () =>
      home ? [{ name: this.homey.__('device.houseName', { home }), data: { id: home } }] : [],
    );
  }

  /** Repair: DomusVox forgot this Homey (removed in the Workbench); pair again with a new code. */
  async onRepair(session, device) {
    session.setHandler('pair', async ({ url, code }) => {
      try {
        await this.homey.app.pairWith(url, code, device.getData().id);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: this.homey.__(`pair.error.${err?.code ?? 'cannot_connect'}`) };
      }
    });
  }
}
