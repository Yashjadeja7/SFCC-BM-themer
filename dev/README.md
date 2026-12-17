# BM simulator and tests

Nothing in `dev/` ships in the extension: the release zip only contains the
files `manifest.json` names.

## The simulator

`simulator/server.js` is a small fake Business Manager: Node built-ins only,
HTTPS with a self-signed certificate that `openssl` makes on first run. It is
**not** a copy of BM. It reproduces what the extension depends on, as
written down in [`docs/bm-notes.md`](../docs/bm-notes.md):

| Behaviour | Where |
| --- | --- |
| Host names per instance type (sandbox, development, staging, production) | `simulator/data.js` `HOSTS` |
| `/on/demandware.store/Sites-Site/default/<Pipeline>` URLs with `csrf_token` | every BM link |
| Cosmos UI: hidden first frame (`<ccbm class="is-loading">`), header bar, icon rail (`.cc-utility-bar`), module menu (`.uda-leftside`) | `page()` in `server.js`, `assets/sim.js` |
| Classic UI (tables, `td.table_header`, `#bm_content_column`) | *Classic UI* link in the header |
| Redirect-only menu link (`<meta http-equiv=refresh content=0>`) | Customer Groups |
| Script app that renders late in `#bm-root` with a loading mask | Customer Groups |
| Storefront on the same host, Page Designer canvas frame | `/s/RefArch/home`, Page Designer |
| Site and instance time zones, dates shown as wall-clock times | Manage Sites, Global Preferences, Campaigns, Promotions, Jobs |
| Personal data and secrets in lists | Customers, Orders |
| HTML and JSON in text areas, hex colours in fields | Content Assets, Products |
| Risky buttons with BM's own `confirm()` | Delete, Start, Run Now, Activate, Invalidate |
| 15-minute idle logout (`SIM_IDLE_MIN` to change) | any BM request counts as activity |

The data is made up (example.com emails, 555 numbers, documentation IP ranges,
test card numbers).

Test-only controls, not part of BM: `/__sim/state`, `/__sim/reset`,
`/__sim/age?sec=600` (pretend the session has been idle that long).

## Run it

```sh
cd dev
npm install          # Playwright, once
npm run launch       # Chromium with the extension and the simulator
npm test             # all tests, headless (about 40 s)
```

`node launch.js production` opens the production host. Click the extension
icon on a simulator tab to add it, as on a real BM.

Without Playwright: `node simulator/server.js`, then start Chrome with the
flags `launch.js` prints (`--host-resolver-rules` maps the simulator's hosts
to 127.0.0.1, `--load-extension` loads this folder).

## Tests

`tests/*.test.js` call `test(name, async (t) => …)`; see the top of
`test.js` for what `t` offers. `node test.js labs` runs the files or tests
whose name contains "labs"; `HEADED=1 node test.js` shows the browser. A
failing test leaves a screenshot in `dev/.failures/`.

When you learn something new about how BM behaves, write it in
`docs/bm-notes.md` and, if the extension depends on it, add it to the
simulator and a test.
