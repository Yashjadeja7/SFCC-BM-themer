# SFCC BM Themer

> A tiny, local, cosmetic-only Chrome extension that recolors the Salesforce Commerce Cloud Business Manager.

Give the SFCC **Business Manager** a custom accent color, preset themes, gradient headers, corner rounding, and a proper **dark mode** — so Dev/Staging stops being a wall of gray. Each BM domain you add keeps its own look, and you can save and share your own themes.

Everything runs locally in your browser. It only injects CSS; it never reads, changes, or transmits your data, your session, or anything over the network.

**Manifest V3 · no dependencies · no build step · [MIT](LICENSE)** · see the [changelog](CHANGELOG.md).

> This is an independent, unofficial tool and is not affiliated with or endorsed by Salesforce. It's meant for **Dev/Staging** — keep it out of your Production browser profile.

---

## What's new in 2.0.0 — per-domain themes & sharing

The big one. The themer no longer styles *every* BM automatically — now **you add each Business Manager you want themed**, and each one keeps **its own theme**. So your different environments (and different clients' instances) never get mixed up.

- **Per-domain profiles.** Open a BM, click **＋ Add this Business Manager**, and theme it. Every added domain remembers its own look. Domains you haven't added stay completely untouched.
- **Custom themes you can save.** Dial in an accent + a **custom gradient** (now with an **angle** control), dark mode, sections — then **＋ Save current look as a theme**. It joins the preset row and can be applied to any domain, or deleted later.
- **Share with your team.** In *Manage domains & sharing*, **Copy themes** puts your saved themes on the clipboard as a short code; a teammate pastes it into **Import**. Your domain list is *not* shared — everyone adds their own BMs.
- **Manage everything in one place.** See all your added domains (with their theme + auto-contrast status), remove them, or add another BM by host name.

**On update:** your current BM is added automatically using your existing look, so nothing visually changes for it. Your other BMs will be unstyled until you add them.

## What's new in 1.2.0

- **Auto-fix contrast** toggle (new, in the popup): a catch-all that automatically repairs any leftover unreadable / light-on-dark spots on *every* page in dark mode — no need to fix pages one at a time. It only touches genuinely low-contrast greyscale text and stray light backgrounds, so it leaves your links, status colours, and images alone. Off by default; flip it on if you hit a screen the presets don't fully cover.
- Fixed the header icon buttons (favourites star + its dropdown) that showed as blank **white blobs** on coloured/gradient headers.
- Fixed legacy detail-table cells (`table_detail2/4/…`) that stayed **white** in dark mode (category lists, sort columns, etc.), and inverted the small sort/action arrow icons so they're visible on dark.

## What's new in 1.1.1

Dark-mode readability pass across the older/legacy BM screens:

- Fixed the light "section header" bands (Credentials, Profile Attributes, etc.) that stayed white on form/detail pages — they're now dark with light text.
- Fixed the top header bar icons + app-name being dark-on-dark when the gradient header is turned **off** in dark mode.
- Fixed dark-on-dark page titles (e.g. "My Profile", "Jobs"), table sort headers, and legacy white buttons (Apply/Reset).
- Neutral/disabled buttons and legacy `table_header` / `aldi` tables now themed.
- Text sitting on coloured status banners (info/warning) no longer washed out.

---

## Updating from an earlier version

Already have it loaded? Replace the old `sfcc-bm-themer` folder's files with these, then open `chrome://extensions` and click the **reload** (↻) icon on the SFCC BM Themer card. On the 2.0 update your current BM is added automatically with your existing look, so it keeps its theme; other BMs are unstyled until you add them.

---

## Install (Load unpacked — 60 seconds)

1. Unzip `sfcc-bm-themer.zip` somewhere you'll keep it (e.g. a `chrome-extensions` folder). Don't delete this folder later — Chrome loads the extension from here.
2. Open **`chrome://extensions`** in the Chrome profile you use for Dev/Staging.
3. Turn on **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the unzipped **`sfcc-bm-themer`** folder.
5. Pin it: click the puzzle-piece icon in the toolbar → pin **SFCC BM Themer**.
6. Open any Business Manager tab and click the icon to theme it.

That's it. Changes apply **live** — no page reload needed.

---

## Using it

Click the toolbar icon to open the control panel. First, on a BM tab, click **＋ Add this Business Manager** — theming only applies to domains you add. Then:

- **Master switch** (top-right) — turn the whole extension on/off.
- **Themes** — 13 built-in presets plus any you've saved. Click one to apply it to the current domain. **＋ Save current look as a theme** stores your current settings (accent + gradient + mode + sections) as a named theme; saved themes show in the row with a ✕ to delete.
- **Mode** — Light / Dark / Auto (Auto follows your OS setting).
- **Accent colour** — the main highlight color (links, buttons, active items, checkboxes, focus rings).
- **Gradient header bar** — paints the top bar with a two-color gradient; pick the two stops and the **angle**, with a live preview.
- **Page tint** (light) / **Dark base** (dark) — the background shade.
- **Subtle page wash** — a faint gradient behind the content area.
- **Corner rounding** — 0–20px on buttons, cards, inputs, modals.
- **Custom section colours** — paint individual regions your own colour: **Header bar**, **Icon rail**, **Module menu**, **Content background**, **Cards & panels**, **Primary buttons**. Contrast is handled for you.
- **Auto-fix contrast** — a catch-all that repairs leftover unreadable spots in dark mode (off by default).
- **Manage domains & sharing** — see/remove all your added BMs, add one by host name, and **Copy / Import** themes to share with teammates.

Everything you change applies live to the current domain and saves automatically. Each domain remembers its own theme.

---

## Where it runs

The extension has permission to run on Business Manager hosts (`*.commercecloud.salesforce.com`, `*.demandware.net`), but it only **themes the specific domains you add** in the popup. Every other BM stays visually stock even though the extension is present.

Since your **Production** work is a separate Chrome profile, this extension isn't installed there at all — and even in this profile, a prod instance you never add stays untouched.

---

## How it works (for the curious)

Business Manager is built on Salesforce Lightning Design System 2, which exposes color "styling hooks" as CSS custom properties (`--slds-g-color-*`, `--ldsbm-*`, `--palette-*`). The extension injects one `<style>` block that overrides those tokens plus a set of element-level fallbacks (links, brand buttons, tables, inputs, the global header). Dark mode also flips `color-scheme` and remaps surface/neutral tokens. Legacy gray BM screens (which lack the LDS markup) get a separate lighter-touch rule set.

- `manifest.json` — MV3 config + host matches.
- `shared.js` — color math + presets + the CSS generator (used by both the page and the popup).
- `content.js` — injects/updates the style, live, in every frame.
- `popup.html` / `popup.css` / `popup.js` — the control panel.

Settings are stored in `chrome.storage.local`.

---

## Notes & limits

- It's cosmetic only. If a screen ever looks off, flip the **Master switch** off and it's instantly back to stock.
- BM has hundreds of screens; the common ones (dashboard, list views, forms, tables, modals, Page Designer chrome) are covered well. A rare legacy popup might not be fully themed — that's harmless.
- To update later, edit the files and hit the **reload** icon on the extension card in `chrome://extensions`.
