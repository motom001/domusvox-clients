# DomusVox for Homey

The Homey app `de.domusvox` shows what DomusVox works out about the home: the house status, whether something is open, open and tilted windows, open doors and gates, lights on, unreachable devices, maintenance that is due and the next maintenance date. Each room can be added as its own device with "open" and "lights on".

## Install on your Homey

Until the app is in the Homey App Store, install it with the Homey CLI. This works for a Homey Pro and for Homey Self-Hosted Server:

```sh
npm install --global homey
homey login
homey select          # choose your Homey or Self-Hosted Server
cd homey
homey app install
```

## Pair

1. In DomusVox, open the **Workbench → Tablets → Share with the smart home**, enter a name (for example "Homey") and choose **Show code**.
2. In Homey, add a device: **DomusVox → House**. Enter DomusVox's address (for example `http://192.168.1.20:8080`) and the code. The code works once; Homey gets its own key.
3. Then add **DomusVox → Room** for each room you want.

If the hub is removed in the Workbench, the devices say so; **repair** the house device with a new code.

## Flows

- When: *The house status changed* (token: status), *Maintenance became due* (token: number due)
- And: *The house status is …*, *Something is open*
- The house device's capabilities (open windows, lights on …) can be used in Advanced Flows and Insights as usual.

## Development

```sh
npm test                               # node --test, no packages needed
npx homey app validate --level publish
homey app run                          # runs it on your Homey with logs
```

Edit `.homeycompose/`, not `app.json`; the Homey CLI writes `app.json` from it (commit both).
