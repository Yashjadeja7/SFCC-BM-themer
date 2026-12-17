# SFCC BM Themer

Dark mode, colour themes and flash-free page changes for the Salesforce Commerce Cloud **Business Manager**.

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/bmhchmgoahnmgadlghdjcegnipgcemla?label=Chrome%20Web%20Store)](https://chromewebstore.google.com/detail/sfcc-bm-themer/bmhchmgoahnmgadlghdjcegnipgcemla)
[![Latest release](https://img.shields.io/github/v/release/Yashjadeja7/SFCC-BM-themer?label=release)](https://github.com/Yashjadeja7/SFCC-BM-themer/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4)

![SFCC BM Themer in dark mode](store/screenshot-1-dark.png)

Business Manager is bright, grey, and flashes a white page on every click. SFCC BM Themer
restyles it in your browser: a real dark mode, a theme per instance so you can tell
Dev, Staging and each client apart at a glance, and smooth page changes with no white flash.

> Independent, unofficial tool. Not affiliated with or endorsed by Salesforce.

## Features

- **No white flash between screens.** Each BM screen opens already themed and fades in from
  the previous one, with a thin loading bar while BM loads. Want only this? Choose
  *Only smooth page changes* and BM keeps its own look.
- **Dark mode** for both the Lightning (SLDS 2) screens and the older legacy screens.
  Light, Dark or Auto (follows your system).
- **A theme per instance.** 20 built-in themes, custom accents, gradient headers, corner
  rounding and per-region colours. Each BM domain you add keeps its own look; domains you
  don't add are never touched.
- **Fix screens yourself.** *Scan page* finds hard-to-read text, *Pick element* recolours
  anything from your theme, and *Report* drafts a GitHub issue for screens that need a fix.
- **Share themes** with your team as a short code.
- **Works with Demandware With Ease**, including its smart search.
- **Private.** No accounts, no analytics, no tracking. See [PRIVACY.md](PRIVACY.md).

![Smooth page changes: before and after](store/screenshot-2-smooth.png)

## Labs (experiments)

The popup's **Labs** tab has opt-in experiments for the BMs you've added, all
off by default: **Where am I** (production in red in the tab title and on the
page), **Clocks** (site, instance and your time; convert BM dates),
**Safety net** (confirm twice on production, unsaved-changes warning, logout
timer), **Privacy blur** (for screen sharing), **Quick preview** (HTML and
JSON in text boxes) and **Calm mode** (hide parts of BM you never use). They
may change or go away; tell us what works in the issues.

## Install

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/sfcc-bm-themer/bmhchmgoahnmgadlghdjcegnipgcemla)** (recommended: updates install automatically).

**From a release (manual install, any Chromium browser: Chrome, Edge, Brave, Arc):**

1. Download `sfcc-bm-themer-<version>.zip` from the
   [latest release](https://github.com/Yashjadeja7/SFCC-BM-themer/releases/latest) and unzip
   it to a folder you will keep (Chrome loads the extension from there).
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped folder.
4. Pin **SFCC BM Themer** from the puzzle-piece menu.

**From source:** clone this repository and *Load unpacked* the repository folder. There is
no build step and no dependencies.

To update a manual install, replace the folder's files and click the reload icon on the
extension's card in `chrome://extensions`. Your settings are kept.

## Usage

Open a Business Manager tab, click the toolbar icon, and choose **Theme this Business
Manager** (or *Only smooth page changes, keep BM's look*). Changes apply live and save
automatically.

| Tab | What it does |
| --- | --- |
| **Theme** | *Restyle Business Manager* (turn off to keep BM's own look with only smooth page changes), mode (Light / Dark / Auto), theme tiles, *Customize* (accent, gradient and angle, page tint, corners) and *Section colours* (header, icon rail, menu, page, cards, buttons). The **+** tile saves your current look as a theme. |
| **Fix** | *Scan page*, *Pick element* and saved fixes; *Auto-fix contrast* (off by default); *Rule updates* (off by default); *Smooth page changes* (on by default). |
| **Domains** | Your added BMs, add one by host name, and copy or import shared themes. |

The switch at the top right of the popup turns all theming off at once.

## Supported sites

The extension can run on `*.commercecloud.salesforce.com` and `*.demandware.net`, but it
only styles the domains you add in the popup. It needs Chrome 105 or later.

## How it works

Business Manager uses the Salesforce Lightning Design System 2, which exposes its colours as
CSS custom properties. The extension injects one `<style>` element that overrides those
tokens, plus fallbacks for the legacy screens. Page changes use Chrome's cross-document view
transitions.

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (MV3) |
| `shared.js` | Colour maths, presets and the CSS generator, shared by page and popup |
| `content.js` | Injects and updates the theme in every frame; page scan and element picker |
| `background.js` | Adds the theme to BM tabs that were already open when the extension was installed or updated |
| `popup.html` / `.css` / `.js` | The control panel |
| `rules/` | The optional shared rule pack and how to contribute to it |
| `store/` | Chrome Web Store listing text and images |

Saved fixes and downloaded rules are data (a selector, a property and a theme colour name),
never raw CSS, so a rule can't load anything or change other properties.

## Privacy

Everything runs locally. Settings are stored in `chrome.storage.local`, and a copy of the
current domain's theme CSS is cached in that BM site's `localStorage` so the first frame is
already themed. The only network request is the optional rule-update download (off by
default), which sends nothing. Full details in [PRIVACY.md](PRIVACY.md).

## Contributing

Try changes without a real instance: `dev/` has a BM simulator and browser
tests (`cd dev && npm install && npm test`, or `npm run launch` to click
around). See [dev/README.md](dev/README.md) and
[docs/bm-notes.md](docs/bm-notes.md). Where the Labs work stands:
[docs/labs-status.md](docs/labs-status.md).


Bug reports, broken-screen reports and pull requests are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md). A screen that's hard to read can often be fixed for
everyone with a one-line entry in [`rules/rules.json`](rules/README.md), without a new release.

## Support the project

SFCC BM Themer is free and open source. If it saves your eyes, you can help by starring the
repository, reporting screens that look wrong, or telling other SFCC developers about it.

## Changelog and releases

See [CHANGELOG.md](CHANGELOG.md) for what changed in each version. Every version is
available as a zip on the [Releases](https://github.com/Yashjadeja7/SFCC-BM-themer/releases)
page.

## License

[MIT](LICENSE)
