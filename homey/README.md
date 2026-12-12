# DomusVox for Homey

The Homey app `de.domusvox` shows what DomusVox works out about the home: the house status, whether something is open, open and tilted windows, open doors and gates, lights on, unreachable devices, maintenance that is due and the next maintenance date. Each room can be added as its own device with "open", "lights on", airing advice and mould risk, and each wall tablet with "online", its battery and where it opens.

## Install on your Homey

Test versions are in the Homey App Store behind a test link: open it and choose **Install**. This works for a Homey Pro and for Homey Self-Hosted Server.

New versions go there without a command line: a pull request raises the version in `.homeycompose/app.json` and adds its changelog to `.homeychangelog.json` (en, de). Once it is merged, the workflow *Publish Homey app* uploads the build. In the [Homey Developer Tools](https://tools.developer.homey.app) choose **Release to Test** for the test link; **Release to Live** goes through Athom's review. The workflow needs the secret `HOMEY_PAT`, the personal access token of the app's owner from <https://tools.developer.homey.app/me>.

For development, the Homey CLI installs it directly:

```sh
npm install --global homey
homey login
homey select          # choose your Homey or Self-Hosted Server
cd homey
homey app install
```

The text in the App Store comes from `README.txt` and `README.de.txt`.

## Pair

1. In Homey, add a device: **DomusVox → House**. Homey offers the DomusVox it found in the network; choose it.
2. In DomusVox, open the **Workbench → Tablets → Share with the smart home**. Under **Waiting to connect**, choose *Read* or *Read and act* and **Let in**. The page in Homey goes on by itself.
3. Then add **DomusVox → Room** for each room and **DomusVox → Tablet** for each tablet you want.

Finding DomusVox needs mDNS: in Docker, DomusVox runs with `network_mode: host`. If Homey finds nothing, choose **Enter the address by hand**: the address alone waits to be let in the same way, or add a code from **Show code** in the Workbench (also for DomusVox before #749).

The hub gets a role in the Workbench, like a tablet. With *View* Homey only reads. *Switch* also allows marking maintenance done and sending tablets a command, and *Set up* also allows changing a tablet's start view.

If the hub is removed in the Workbench, the devices say so; **repair** the house device and let Homey in again.

## Flows

- When: *The house status changed* (token: status), *Maintenance became due* (token: number due), *Airing is advised* (room), *Mould risk appeared* (room, token: level)
- And: *The house status is …*, *Something is open*, *Airing is advised* (room)
- Then: *Mark … done today* (house; pick the maintenance entry), *Send the tablet a command* (wake, reload, back to start)
- The house device's capabilities (open windows, lights on …) can be used in Advanced Flows and Insights as usual.

## Development

```sh
npm test                               # node --test, no packages needed
npx homey app validate --level publish
homey app run                          # runs it on your Homey with logs
```

Edit `.homeycompose/`, not `app.json`; the Homey CLI writes `app.json` from it (commit both).
