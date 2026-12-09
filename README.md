# DomusVox clients

Apps that bring [DomusVox](https://github.com/motom001/domusvox) into other systems. Each one pairs with DomusVox like a hallway tablet, reads what DomusVox works out (house status, open windows and doors, lights on, airing advice and mould risk per room, maintenance that is due, the wall tablets) and keeps it up to date over DomusVox's stream. Only DomusVox's own results come in; sensors DomusVox reads from these systems stay theirs (one device, one source).

| Folder | What | Install |
| --- | --- | --- |
| [`homey/`](homey/) | Homey app `de.domusvox` | `homey app install` for now; App Store later |

Home Assistant has its own repository, because HACS needs one: [domusvox-clients-homeassistant](https://github.com/motom001/domusvox-clients-homeassistant).

Licence: Apache-2.0.
