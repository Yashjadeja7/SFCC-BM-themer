# SFCC BM Themer

> A tiny, local, cosmetic-only Chrome extension that recolors the Salesforce Commerce Cloud Business Manager.

Give the SFCC **Business Manager** a custom accent color, preset themes, gradient headers, corner rounding, and a proper **dark mode** — so Dev/Staging stops being a wall of gray. And **no more white flash on every click**: each BM screen opens already themed and cross-fades from the last one, with a thin loading bar while BM works. Each BM domain you add keeps its own look, and you can save and share your own themes.

Everything runs locally in your browser. It only injects CSS and never changes or transmits your BM data or session. The page check reads colours on the screen, locally, only when you click it. The one network request is the optional rule-update download (off by default), a plain file fetch that sends nothing.

**Manifest V3 · no dependencies · no build step · [MIT](LICENSE)** · see the [changelog](CHANGELOG.md).

> This is an independent, unofficial tool and is not affiliated with or endorsed by Salesforce.

---

## What's new in 2.2.0 — smooth page changes

- **No more white flash between screens.** Each BM screen opens already themed, the old page fades into the new one, and a thin loading bar in your header colour shows while the next screen loads. Toggle it under **Fix → Smooth page changes**.
- Dark mode: hovered tabs on order/product/customer screens and hovered options in dropdowns were light grey under light text; they're now dark and readable.
- Works with the **Demandware With Ease** extension: its smart search (Alt+S) panel follows dark mode instead of showing light grey text on white.

## What's new in 2.1.0 — dark mode for BM 26.x

Business Manager 26.x moved more screens onto SLDS 2, whose colours are now `light-dark()` pairs. 2.1.0 catches up:

- **Dark mode uses *your* dark base everywhere.** Newer screens (e.g. Page Designer lists) were falling back to Salesforce's own pure-black surfaces; they now follow the theme.
- **Campaigns, Site Preferences, Jobs**: readable column headers, dark row-menu and pager buttons, readable red/amber status text.
- **Older screens**: no more light-grey table/tab/pager borders, white spacer bars on product/content pages, the light-green Development frame, or near-black page titles on Orders.
- Dropdowns and flyouts inside the header, icon rail and module menu keep their own readable text colour, even with custom section colours.
- **Readable accents.** Button text, links, focus rings and header text are now chosen by real contrast ratio, so bright themes (Sunset, Mango, Matrix…) stay readable. A few presets were nudged slightly for contrast.
- **A new popup.** A live preview of your BM in the current theme, picture tiles for every theme, and three tabs (Theme / Fix / Domains) instead of one long page. It follows your system light/dark setting, and removing a domain or theme can be undone.
- Imported theme codes are validated before use.

### Keeping up with BM updates

Salesforce changes Business Manager screens with every release, so 2.1.0 adds ways to fix a new screen yourself, without waiting for an extension update:

- **Fix → Scan page** finds text that's still hard to read on the current screen. **Show** outlines it, and **Save all** keeps those spots fixed on that domain.
- **Pick element** lets you click anything on the page and pick its text, background or border colour from your theme, with a live preview. Saved fixes can be undone from the popup.
- **Report** copies what the scan found plus ready-made fix rules, to paste into a GitHub issue. No host name, site id or page text is included.
- **Rule updates** (off by default, in the *Fix* tab) downloads shared fixes for new BM screens from [`rules/rules.json`](rules/README.md) once a day.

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

Click the toolbar icon to open the control panel. First, on a BM tab, click **Theme this Business Manager** — theming only applies to domains you add. The preview at the top shows your BM in the current theme, and the switch in the top-right turns the whole extension on or off. Then:

**Theme tab**
- **Mode** — Light / Dark / Auto (Auto follows your OS setting).
- **Themes** — 13 built-in presets plus any you've saved, shown as small pictures (hover for the name). Click one to apply it to the current domain. The **+** tile saves your current settings (accent + gradient + mode + sections) as a named theme; hover a saved theme for its ✕ to delete it (with Undo).
- **Customize** — **Accent**, **Header gradient** (two colours and an **angle**), **Page tint** (light) / **Dark base** (dark), **Page wash** (a faint gradient behind the content), and **Corners** (0–20px).
- **Section colours** — paint individual regions your own colour: **Header**, **Icon rail**, **Menu**, **Page**, **Cards**, **Buttons**. Contrast is handled for you.

**Fix tab**
- **Scan page** lists hard-to-read spots, then **Show**, **Save all** or **Report**. **Pick element** lets you click something on the page and recolour it from your theme. Saved fixes apply to that domain; the undo and bin icons remove the last one or all of them.
- **Auto-fix contrast** — a catch-all that repairs leftover unreadable spots in dark mode (off by default).
- **Rule updates** — the daily download of shared fixes (off by default).
- **Smooth page changes** — no white flash between BM screens: pages fade into each other and a thin loading bar shows while the next one loads (on by default).

**Domains tab**
- See or remove your added BMs, add one by host name, and **Copy code** / **Import** to share saved themes with teammates.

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
- `content.js` — injects/updates the style, live, in every frame; runs the page check and the click-to-fix picker.
- `popup.html` / `popup.css` / `popup.js` — the control panel.
- `rules/` — the optional shared rule pack (`rules.json`) and how to add to it.

Saved fixes and downloaded rules are data, not CSS: a selector, which colour to set (text, background or border) and a colour name from your theme. The extension writes the CSS itself, so a rule can't load anything or change other properties.

Settings, saved fixes and the downloaded rule pack are stored in `chrome.storage.local`. To avoid a white flash on each page load, a copy of the current domain's generated theme CSS (nothing else) is also kept in that BM site's own `localStorage`, so the first frame is already themed. It's cleared the next time you open that BM with theming off (domain removed or the main switch off).

---

## Notes & limits

- It's cosmetic only. If a screen ever looks off, flip the switch in the popup's top-right off and it's instantly back to stock.
- BM has hundreds of screens; the common ones (dashboard, list views, forms, tables, modals, Page Designer chrome) are covered well. A rare legacy popup might not be fully themed — that's harmless, and **Page check** can usually fix it.
- To update later, edit the files and hit the **reload** icon on the extension card in `chrome://extensions`.
