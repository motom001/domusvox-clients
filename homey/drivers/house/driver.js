import Homey from 'homey';

/** Homey's own mDNS search for `_domusvox._tcp` (.homeycompose/discovery/domusvox.json). */
const STRATEGY = 'domusvox';

export default class HouseDriver extends Homey.Driver {
  /**
   * The DomusVox servers Homey found in the network: [{ id, name, url }].
   * Not linked to the driver, so Homey never marks the house unavailable
   * by what mDNS says; the event stream decides that.
   */
  found() {
    let results = {};
    try {
      results = this.homey.discovery.getStrategy(STRATEGY).getDiscoveryResults();
    } catch (err) {
      this.error('mDNS search not available', err);
    }
    return Object.values(results)
      .filter((r) => r?.address)
      .map((r) => {
        const host = r.address.includes(':') ? `[${r.address}]` : r.address;
        return { id: r.id, name: r.name ?? 'DomusVox', url: `http://${host}:${r.port ?? 8080}` };
      });
  }

  /**
   * Handlers shared by pairing and repair (pair/start.html): what was found,
   * a code, or a request that waits to be let in from DomusVox's Workbench.
   * `onPaired(home)` learns the home once Homey is in.
   */
  handlers(session, onPaired, wantedHome) {
    const failed = (err) => ({
      ok: false,
      error: this.homey.__(`pair.error.${err?.code ?? 'cannot_connect'}`),
    });
    session.setHandler('found', async () => this.found());
    session.setHandler('pair', async ({ url, code, home }) => {
      try {
        const now = await this.homey.app.pairWith(url, code, home || wantedHome);
        onPaired(now.home);
        return { ok: true };
      } catch (err) {
        return failed(err);
      }
    });
    session.setHandler('ask', async ({ url }) => {
      try {
        return { ok: true, request: await this.homey.app.askToPair(url) };
      } catch (err) {
        return failed(err);
      }
    });
    session.setHandler('ask_again', async (request) => {
      try {
        const answer = await this.homey.app.askAgain(request);
        if (answer.state === 'approved') onPaired(answer.home);
        if (answer.state === 'denied' || answer.state === 'expired') {
          return { ok: false, state: answer.state, error: this.homey.__(`pair.error.${answer.state}`) };
        }
        return { ok: true, state: answer.state };
      } catch (err) {
        return failed(err);
      }
    });
  }

  async onPair(session) {
    let home = null;
    this.handlers(session, (now) => {
      home = now;
    });
    session.setHandler('list_devices', async () =>
      home ? [{ name: this.homey.__('device.houseName', { home }), data: { id: home } }] : [],
    );
  }

  /** Repair: DomusVox forgot this Homey (removed in the Workbench); let it in again. */
  async onRepair(session, device) {
    this.handlers(session, () => undefined, device.getData().id);
  }
}
