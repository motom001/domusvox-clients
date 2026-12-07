/**
 * DomusVox for Homey: what DomusVox works out about the home, as devices.
 *
 * Only DomusVox's own results come in: house status, open windows and doors,
 * lights on per room, maintenance that is due. Sensors DomusVox reads from
 * Homey stay Homey's (one device, one source); DomusVox recognises this app's
 * devices by its id de.domusvox and skips them when it reads Homey.
 */
import Homey from 'homey';

import { DomusVoxClient, exportNow, pair } from './lib/client.js';
import { languageOf, normalizeUrl } from './lib/model.js';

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
   * Pairs with DomusVox using the code from its Workbench, reads once to learn
   * the home, and keeps the connection. Returns the home id and the entries.
   */
  async pairWith(url, code, home) {
    const address = normalizeUrl(url);
    const key = await pair(address, code, home || undefined);
    const now = await exportNow({ url: address, key, home: home || undefined });
    this.homey.settings.set('url', address);
    this.homey.settings.set('key', key);
    this.homey.settings.set('home', now.home);
    this.connect({ url: address, key, home: now.home });
    return now;
  }
}
