# Labs: status

_Saved 2026-12-17, branch `claude/quirky-mendel-r0zcyp`._

This branch holds the experiments ("Labs") work. It isn't released yet: the
version in `manifest.json` is still 2.4.1 and the changes are listed under
`[Unreleased]` in `CHANGELOG.md`.

The work was meant to go on a branch named `experiments`. Moving it there
needs the owner's OK, so it's still on the branch above.

## Done

| Piece | Files | Tests |
| --- | --- | --- |
| Storefront pages and the Page Designer canvas are left unthemed | `shared.js`, `content.js` | `core` |
| Header dropdowns readable in light gradient themes | `shared.js` | `core` |
| BM simulator (sandbox, development, staging, production; Cosmos and classic) | `dev/simulator/` | used by all |
| Test runner (Playwright, real extension, shared browser) | `dev/test.js`, `dev/tests/` | 42 passing |
| BM field notes | `docs/bm-notes.md` | – |
| Labs framework: switches, per-BM state, shared shadow UI | `labs/lib.js`, `labs/core.js` | `core`, `lib` |
| Labs tab in the popup, with options per experiment | `popup-labs.js`, `popup.html`, `popup.css`, `popup.js` | `popup-labs` |
| Where am I: title prefix, favicon dot, top line, production label | `labs/env.js` | `labs-env` |
| Clocks: corner chip, zones panel, converter with DST gap/overlap, date tooltips, save zone from settings pages | `labs/clocks.js` | `labs-clocks` |
| Privacy blur: emails, phones, cards (Luhn), IPs, secrets, PII columns; boot blur; peek; Alt+Shift+B | `labs/privacy.js`, `background.js` | `labs-privacy` |
| Safety net: confirm danger buttons on production, unsaved-changes warning, logout timer | `labs/safety.js` | `labs-safety` |
| Quick preview: sandboxed HTML preview at 3 widths, notes, JSON check and format, colour swatches | `labs/preview.js` | `labs-preview` |
| Calm mode: pick and hide parts of BM, per BM; show again, peek | `labs/calm.js` | `labs-calm` |
| Docs: README Labs section, PRIVACY (new stored data, shortcut), CHANGELOG | – | – |

All experiments are off by default. They only run on BMs added in the popup,
with the extension switched on, and never on storefront pages.

## How to run

```sh
cd dev
npm install          # Playwright only; uses the browser already on the machine
npm test             # all tests, about 40 s
node test.js calm    # tests whose file name contains "calm"
npm run launch       # a visible browser with the extension and the simulator
```

Hosts, controls (`/__sim/reset`, `/__sim/age?sec=`) and how to add a screen
are in `dev/README.md`.

## Next

1. **Popup lists that scale.** Theme edit mode (a visible delete, hide
   built-in themes, rename). Domains list: show the short name from
   Labs, group by realm, search, and a maximum height with scrolling.
2. **Try Labs on a real BM.** The simulator follows `docs/bm-notes.md`.
   Check these things the simulator can't prove:
   - where the site selector and its time zone show in the Cosmos header;
   - the date formats BM uses in each locale;
   - which buttons count as dangerous;
   - whether the logout timer matches the real 15 minutes.

   Write down what you find in `docs/bm-notes.md`.
3. **Before a release:**
   - bump the version;
   - check the store listing text;
   - make sure the release zip has `popup-labs.js` and `labs/` (`.github/workflows/release.yml`).

## Ideas for later

These haven't been started.

- Campaign and promotion badges: live now, starts in 2 h, ended.
- Ctrl+K to jump to any BM module, with synonyms ("coupon" finds
  Promotions). Later, a local search over the screens you've opened.
- Copy a BM table as a spreadsheet.
- Show in the popup when the current tab is that BM's storefront.
- On-device AI to explain a screen or a job log.
- An MCP bridge so an assistant can read what the user has open.

## Known limits

- Privacy blur uses patterns, so it can miss data or blur too much. It is an
  aid for screen sharing, not a guarantee.
- Calm mode saves selectors. A BM release can change the page so that a
  hidden part shows again. The user can hide it again.
- Clocks reads the site's time zone only when a page shows it, or after the
  user saves it.
