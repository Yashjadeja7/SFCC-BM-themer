# Chrome Web Store submission — SFCC BM Themer 2.2.0

Everything to paste into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole),
tab by tab. The upload is `sfcc-bm-themer-2.2.0.zip` (built from the repo root,
see the checklist at the end).

---

## Package

Upload `sfcc-bm-themer-2.2.0.zip`. The dashboard reads name, version,
summary and icon from `manifest.json`.

## Store listing tab

**Title** (from the manifest): `SFCC BM Themer`

**Summary** (from the manifest, 116/132 chars):
Dark mode, per-domain themes and smooth, flash-free page changes for the Salesforce Commerce Cloud Business Manager.

**Category:** Developer Tools

**Language:** English

**Description** (paste as is — plain text, the store shows no Markdown):

```
Make the Salesforce Commerce Cloud (SFCC) Business Manager easier on the eyes: real dark mode, no more white flash on every click, and a colour for each instance so you always know where you are.

NO MORE WHITE FLASH BETWEEN SCREENS
• Business Manager reloads the whole page on every click, so each click used to flash a bright white page. BM Themer opens every screen already themed, cross-fades from the old page to the new one, and shows a thin loading bar while BM works. No blank white or black frame in between.
• On by default; one switch turns it off. Respects your system's reduced-motion setting.

DARK MODE THAT COVERS BM
• Dark mode for the modern (SLDS 2 / BM 26.x) screens and the older legacy screens: tables, forms, tabs, pagers, dialogs, Page Designer lists and more.
• Light, Dark or Auto (follows your system).
• Readable by design: link, button and header text colours are picked by real contrast ratio, so every theme stays readable.

A THEME PER INSTANCE
• Give each sandbox, development, staging or production BM its own colour, so you always know where you are.
• 20 built-in themes, or build your own: accent colour, header gradient with angle, page tint or dark base, page wash and corner radius.
• Colour individual regions: header, icon rail, menu, page, cards and buttons.
• Save themes and share them with your team as a short code.

FIX HARD-TO-READ SCREENS YOURSELF
• Scan page lists any text that is still hard to read on the current screen and outlines it.
• Pick element lets you recolour anything on the page from your theme's colours, with a live preview. Fixes are saved per domain and can be undone.
• Auto-fix contrast (optional) repairs leftover low-contrast spots automatically.
• Rule updates (optional, off by default) download shared fixes for new BM screens once a day.

WORKS WITH YOUR TOOLS
• Plays well with other BM extensions such as Demandware With Ease (its smart search follows dark mode).

PRIVATE BY DEFAULT
• Only themes the BM domains you add. Every other site, and any BM you don't add, is left untouched.
• No analytics, no tracking, no account. Settings stay on your computer.
• One switch turns everything off instantly.

Open source: https://github.com/Yashjadeja7/SFCC-BM-themer

SFCC BM Themer is an independent project and is not affiliated with or endorsed by Salesforce, Inc. Salesforce and Commerce Cloud are trademarks of Salesforce, Inc.
```

**Graphic assets** (files in `store/`):

| Field | File | Size |
|---|---|---|
| Store icon | `icons/icon128.png` | 128×128 (96×96 artwork + 16 px padding) |
| Screenshots | `store/screenshot-1-dark.png` … `store/screenshot-5-domains.png` (upload in this order; #2 shows the flash-free page changes) | 1280×800 |
| Small promo tile | `store/promo-small-440x280.png` | 440×280 |
| Marquee promo tile (optional) | `store/promo-marquee-1400x560.png` | 1400×560 |

**Official URL:** none (needs a verified domain; leave empty).
**Homepage URL:** `https://github.com/Yashjadeja7/SFCC-BM-themer`
**Support URL:** `https://github.com/Yashjadeja7/SFCC-BM-themer/issues`
**Mature content:** No.

## Privacy tab

**Single purpose description:**

```
Restyles the Salesforce Commerce Cloud Business Manager so it is easier to read and use: dark mode, a colour theme per Business Manager domain, smooth page changes without a white flash, and tools to fix text on its screens that is hard to read.
```

**Permission justifications:**

- `storage`
  ```
  Saves the user's settings on their computer: which Business Manager domains to theme, the theme for each domain, saved themes and saved colour fixes.
  ```
- `scripting`
  ```
  When the extension is installed or updated, Business Manager tabs that are already open don't have the content script yet. The background script injects the extension's own content scripts (shared.js, content.js) into those Business Manager tabs once, so the theme shows without a page refresh. It never injects into other sites and never runs remote code.
  ```
- Host permissions (`https://*.demandware.net/*`, `https://*.commercecloud.salesforce.com/*`)
  ```
  Business Manager runs on these Salesforce Commerce Cloud domains. The content script injects the theme's CSS into Business Manager pages and, when the user asks, checks the page for low-contrast text. It only changes the domains the user adds in the popup. No page content is read out or sent anywhere.
  ```

**Are you using remote code?** No, I am not using remote code.

(If asked to explain: the optional "Rule updates" download is a JSON file of
colour rules — a CSS selector, a property name and a theme colour name — that
is validated and turned into CSS by the extension's own code. It never
contains or runs JavaScript.)

**Data usage:** tick **none** of the data types. The extension does not collect
personally identifiable information, health, financial, authentication,
personal communications, location, web history, user activity or website
content.

Tick all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:**
`https://github.com/Yashjadeja7/SFCC-BM-themer/blob/main/PRIVACY.md`

## Distribution tab

- **Visibility:** Public (or Unlisted, to share only by link first).
- **Regions:** All regions.
- **Pricing:** Free.

## Test instructions tab (for the reviewer)

Leave **Username** and **Password** empty (never share a client's BM login).
**Additional instructions** (max 500 characters; this is 465):

```
Runs only on Salesforce Commerce Cloud Business Manager (*.demandware.net, *.commercecloud.salesforce.com), which needs a customer Salesforce login, so no test account can be shared. On a BM domain the user adds in the popup, it injects one <style> element with the chosen colours; nothing else changes and no data leaves the browser. On other sites it does nothing. Only network request: optional, off by default, GitHub rules.json (colour rules as JSON, no code).
```

---

## Before each upload — checklist

1. Bump `version` in `manifest.json` (the store rejects a version it has seen).
2. Add the release to `CHANGELOG.md`.
3. Build the zip from the repo root (forward-slash paths; don't use PowerShell
   `Compress-Archive`, it writes backslashes the store rejects):
   ```
   tar.exe -a -c -f sfcc-bm-themer-<version>.zip manifest.json background.js shared.js content.js popup.html popup.css popup.js icons/icon16.png icons/icon32.png icons/icon48.png icons/icon128.png LICENSE
   ```
4. Load the unzipped folder with *Load unpacked* once and check a BM page.
5. Upload, then **Submit for review**. Reviews usually take a few days;
   changing permissions or the description can make them longer.
