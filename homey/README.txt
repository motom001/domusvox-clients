DomusVox shows what it works out about your home, right in Homey: whether something is still open before you leave, which maintenance is due, which rooms should be aired and where mould could grow.

DomusVox is an open-source digital twin of the home (https://github.com/motom001/domusvox). It runs in your own network; this app pairs with it like a hallway tablet, with a one-time code from DomusVox's Workbench.

What you get:
- A house device: house status, something open, open and tilted windows, open doors and gates, lights on, unreachable devices, maintenance due and the next maintenance.
- A device per room: open, lights on, airing advice and mould risk.
- A device per wall tablet: online, battery and where it opens.
- Flows: house status changed, maintenance became due, airing is advised, mould risk appeared; mark maintenance done; send a tablet a command.

Only DomusVox's own results come in. Sensors DomusVox reads from Homey stay Homey's, so nothing shows twice. Values update the moment they change, nothing is polled.
