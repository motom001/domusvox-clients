/**
 * DomusVox for Homey: what DomusVox works out about the home, as devices.
 *
 * Only DomusVox's own results come in: house status, open windows and doors,
 * lights on per room, maintenance that is due. Sensors DomusVox reads from
 * Homey stay Homey's (one device, one source); DomusVox recognises this app's
 * devices by its id de.domusvox and skips them when it reads Homey.
 */
import Homey from 'homey';

import { act, DomusVoxClient, exportNow, pair, pairingState, requestPairing } from './lib/client.js';
import { languageOf, maintenanceOf, normalizeUrl } from './lib/model.js';

export default class DomusVoxApp extends Homey.App {
  /** @type {DomusVoxClient | null} */
  client = null;

  async onInit() {
    this.homey.flow.getConditionCard('status_is').registerRunListener(
      async ({ device, status }) => device.getCapabilityValue('domusvox_status') === status,
    );
    this.homey.flow.getConditionCard('something_open').registerRunListener(
      async ({ device }) => device.getCapabilityValue('alarm_contact') === true,
    );
    this.homey.flow.getConditionCard('airing_advised').registerRunListener(
      async ({ device }) => device.getCapabilityValue('domusvox_airing') === 'air_now',
    );
    const maintenanceDone = this.homey.flow.getActionCard('maintenance_done');
    maintenanceDone.registerArgumentAutocompleteListener('entry', async (query) => {
      const wanted = String(query ?? '').toLowerCase();
      return maintenanceOf(this.client?.entries ?? new Map(), this.language)
        .filter((entry) => entry.name.toLowerCase().includes(wanted))
        .map((entry) => ({
          id: entry.id,
          name: entry.name,
          ...(entry.next && { description: entry.next }),
        }));
    });
    maintenanceDone.registerRunListener(async ({ entry }) => {
      await this.act({ action: 'maintenance_done', entry: entry.id }, 'switch');
    });
    this.homey.flow.getActionCard('tablet_command').registerRunListener(async ({ device, command }) => {
      await this.act({ action: 'tablet_command', tablet: device.tablet, command }, 'switch');
    });
    const config = this.config();
    if (config) this.connect(config);
    this.log('DomusVox has been initialized');
  }

  async onUninit() {
    this.client?.stop();
  }

  get language() {
    return languageOf(this.homey.i18n.getLanguage());
  }

  /** The saved connection, or null before pairing. */
  config() {
    const url = this.homey.settings.get('url');
    const key = this.homey.settings.get('key');
    const home = this.homey.settings.get('home');
    return url && key ? { url, key, home } : null;
  }

  connect(config) {
    this.client?.stop();
    this.client = new DomusVoxClient(config);
    this.client.setMaxListeners(200);
    this.client.on('auth_failed', () => this.error('DomusVox no longer knows this Homey; pair the house again'));
    this.client.start();
    this.emit('client');
  }

  /**
   * Asks DomusVox to do something; a refusal becomes an error in Homey's
   * language. `role` is the role the hub needs, for the hint.
   */
  async act(body, role) {
    const config = this.config();
    if (!config) throw new Error(this.homey.__('pair.notPaired'));
    try {
      return await act(config, body);
    } catch (err) {
      const code = err?.code ?? 'cannot_connect';
      throw new Error(this.homey.__(`action.error.${code}`, { role: this.homey.__(`role.${role}`) }));
    }
  }

  /**
   * Pairs with DomusVox using the code from its Workbench, reads once to learn
   * the home, and keeps the connection. Returns the home id and the entries.
   */
  async pairWith(url, code, home) {
    const address = normalizeUrl(url);
    const key = await pair(address, code, home || undefined);
    return this.keep(address, key, home || undefined);
  }

  /**
   * Asks DomusVox to let this Homey in, without a code (found by itself, or
   * an address without a code). Returns the request for askAgain().
   */
  async askToPair(url) {
    const address = normalizeUrl(url);
    let name = 'Homey';
    try {
      name = (await this.homey.cloud.getHomeyName()) || name;
    } catch {
      // Older Homeys do not say their name; "Homey" is enough to recognise it.
    }
    const request = await requestPairing(address, name);
    return { url: address, ...request };
  }

  /**
   * Asks once what became of a request. Once DomusVox let this Homey in,
   * keeps the key and connects: { state: 'approved', home, entries }.
   */
  async askAgain({ url, id, token }) {
    const answer = await pairingState(url, { id, token });
    if (answer.state !== 'approved') return answer;
    return { state: 'approved', ...(await this.keep(url, answer.key, answer.home)) };
  }

  /** Reads once to learn the home, keeps the connection and starts listening. */
  async keep(address, key, home) {
    const now = await exportNow({ url: address, key, home });
    this.homey.settings.set('url', address);
    this.homey.settings.set('key', key);
    this.homey.settings.set('home', now.home);
    this.connect({ url: address, key, home: now.home });
    return now;
  }
}
