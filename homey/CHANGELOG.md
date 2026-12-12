# Changelog

## 0.3.0

- Homey finds DomusVox in the network by itself (mDNS `_domusvox._tcp`). Choosing it asks to be let in; the pairing page waits until someone lets Homey in from the DomusVox Workbench and chooses what it may do.
- By hand, the code is optional: an address alone waits to be let in as well.
- Needs DomusVox with pairing requests (motom001/domusvox#749); older versions still pair with a code.

## 0.2.1

- Store listing follows Athom's guidelines: short tagline, plain README without links or lists, tags in English and German.
- House, room and tablet drivers each have their own line icon and device images.
- A manifest test checks the listing before every publish.

## 0.2.0

- First test version: house, rooms and tablets from DomusVox, with flows for status, maintenance, airing and mould.
