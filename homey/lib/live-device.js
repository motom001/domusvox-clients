/**
 * The common part of the house and room devices: follow the client's
 * entries, and show "unavailable" while DomusVox is out of reach.
 */
import Homey from 'homey';

export class LiveDevice extends Homey.Device {
  #listeners = [];
  #refollow = () => {
    this.#unfollow();
    this.#follow();
  };

  async onInit() {
    // Devices added before an update get the capabilities the update brought.
    for (const capability of this.driver.manifest?.capabilities ?? []) {
      if (!this.hasCapability(capability)) await this.addCapability(capability).catch(this.error);
    }
    // A new pairing makes a new client: follow that one.
    this.homey.app.on('client', this.#refollow);
    this.#follow();
  }

  async onUninit() {
    this.#stop();
  }

  async onDeleted() {
    this.#stop();
  }

  #stop() {
    this.homey.app.off('client', this.#refollow);
    this.#unfollow();
  }

  /** The values of this device from the entries; null leaves a capability unknown. */
  valuesFrom() {
    return {};
  }

  /** Whether DomusVox still shares this device. */
  stillShared() {
    return true;
  }

  #follow() {
    const { client } = this.homey.app;
    if (!client) {
      void this.setUnavailable(this.homey.__('pair.notPaired'));
      return;
    }
    const on = (event, handler) => {
      client.on(event, handler);
      this.#listeners.push([client, event, handler]);
    };
    on('entries', (entries) => void this.update(entries));
    on('unavailable', () => void this.setUnavailable(this.homey.__('device.unreachable')));
    on('auth_failed', () => void this.setUnavailable(this.homey.__('device.pairAgain')));
    if (client.connected) void this.update(client.entries);
    else void this.setUnavailable(this.homey.__('device.unreachable'));
  }

  #unfollow() {
    for (const [client, event, handler] of this.#listeners) client.off(event, handler);
    this.#listeners = [];
  }

  async update(entries) {
    if (!this.stillShared(entries)) {
      await this.setUnavailable(this.homey.__('device.notShared'));
      return;
    }
    await this.setAvailable();
    const values = this.valuesFrom(entries);
    for (const [capability, value] of Object.entries(values)) {
      if (!this.hasCapability(capability)) continue;
      const before = this.getCapabilityValue(capability);
      if (before === value) continue;
      await this.setCapabilityValue(capability, value).catch(this.error);
      await this.changed(capability, value, before);
    }
  }

  /** Called after a capability changed; flows hook in here. */
  async changed() {}
}
