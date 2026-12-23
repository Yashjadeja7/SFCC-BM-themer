# Chrome Web Store submission — SFCC BM Companion 3.2.1

Everything to paste into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole),
tab by tab. The upload is `sfcc-bm-themer-3.2.1.zip` (built from the repo root,
see the checklist at the end).

---

## Package

Upload `sfcc-bm-themer-3.2.1.zip`. The dashboard reads name, version,
summary and icon from `manifest.json`.

## Store listing tab

**Title** (from the manifest, 60/75 chars): `SFCC BM Companion: Business Manager Dark Mode & Field Search`

**Summary** (from the manifest, 124/132 chars):
Search everything, find any field, dark mode and no white flash for Salesforce Commerce Cloud Business Manager. Open source.

**Category:** Developer Tools

**Language:** English

**Description** (paste as is — plain text, the store shows no Markdown):

```
Search all of Salesforce Commerce Cloud's (SFCC) Business Manager from one box, find any field on its long forms, work in a real dark mode, and stop the white flash on every click. Free and open source.

SFCC BM Companion was called SFCC BM Themer. Your settings carry over.

SEARCH EVERYTHING
• Press Ctrl+K on any BM screen: menu entries, site preferences, promotions, campaigns, coupons, products, categories, content assets, customer groups, jobs, attributes and more, from Merchant Tools and Administration together.
• Type "new promotion Summer Sale" and Enter opens the form with the ID and name filled in. Saving is up to you.
• Type "attributes" or "coupons" and press Tab to see all of them.
• Typing slips and other words for the same thing still find it.
• It learns which result you mean by the letters you type. That stays on your computer.
• Favourites keep what you use most at the top.

FIND A FIELD
• A search box at the top of BM's long forms: products, categories, content assets, customers, custom site preferences and Page Designer components.
• Search by a field's name, ID or value, then tick the ones you need.
• Save them under a name, like a ticket number. Every product you open then shows only those fields.
• See only the fields that are filled in.
• Other fields are only hidden from view. They stay in the form, with their values.

DARK MODE AND THEMES
• Dark mode for the modern (SLDS 2 / BM 26.x) screens and the older legacy screens.
• Give each sandbox, development, staging or production BM its own colour, so you always know where you are.
• 12 built-in themes, each made for light and dark, or build your own: pick the colours in light and they fit dark too. Share it with your team as a short code.

NO MORE WHITE FLASH
• Business Manager reloads the whole page on every click. SFCC BM Companion opens every screen already themed, fades from the old page to the new one, and shows a thin loading bar while BM works.
• Like BM's own look? Keep it and use only the smooth page changes.

MORE TOOLS (off until you turn them on, most with a shortcut)
• Logs and jobs: the errors from all log files in one list, and each job with its last run.
• Files: BM's folders as folders. Look into a file, download it, or drop files in to upload them, with Undo.
• Product images: find products with no image or a missing file, crop, replace and reorder images, and download them. Nothing changes in BM until you press Save.
• Export: only the attributes and object types you tick, filtered by system or custom, as one metadata XML, and the orders you searched for or ticked as BM's order XML.
• Clocks: what BM's dates mean in your own time zone.
• Quick preview: a content asset's HTML with your site's own styles, before saving.
• Privacy blur: hides customer data while you share your screen.

FIX IT YOURSELF
• Salesforce changes BM with every release. Scan page finds text that is hard to read, and Pick element recolours it.
• If a tool stops finding something, point it at the new place in the popup. No need to wait for an update.

PRIVATE
• Works only on the BM domains you add. Every other site is left untouched.
• No analytics, no tracking, no account. Your settings stay on your computer.
• Works alongside Demandware With Ease.

Open source: https://github.com/Yashjadeja7/SFCC-BM-themer

SFCC BM Companion is an independent project and is not affiliated with or endorsed by Salesforce, Inc. Salesforce and Commerce Cloud are trademarks of Salesforce, Inc.
```

**Graphic assets** (files in `store/`):

| Field | File | Size |
|---|---|---|
| Store icon | `icons/icon128.png` | 128×128 (96×96 artwork + 16 px padding) |
| Screenshots | `store/screenshot-1-search.png` … `store/screenshot-5-images.png` (upload in this order, and remove the old ones) | 1280×800 |
| Small promo tile | `store/promo-small-440x280.png` | 440×280 |
| Marquee promo tile (optional) | `store/promo-marquee-1400x560.png` | 1400×560 |

**Official URL:** none (needs a verified domain; leave empty).
**Homepage URL:** `https://github.com/Yashjadeja7/SFCC-BM-themer`
**Support URL:** `https://github.com/Yashjadeja7/SFCC-BM-themer/issues`
**Mature content:** No.

## Privacy tab

**Single purpose description:**

```
Makes the Salesforce Commerce Cloud Business Manager easier to read and work in: it searches its screens and records, finds and filters fields on its long forms, applies dark mode and colour themes, removes the white flash between its screens, and shows, previews, edits or exports what is in them.
```

**Permission justifications:**

- `storage`
  ```
  Saves the user's settings on their computer: which Business Manager domains to theme, the theme for each domain, saved themes, saved colour fixes, which tools are on, the field searches they save, the search results they open or mark as favourites, and which letters led to which result. Lists of names and IDs for the search are kept in memory until the browser closes.
  ```
- `scripting`
  ```
  When the extension is installed or updated, Business Manager tabs that are already open don't have the content script yet. The background script injects the extension's own content scripts (the files listed under content_scripts in the manifest) into those Business Manager tabs once, so the theme shows without a page refresh. It never injects into other sites and never runs remote code.
  ```
- Host permissions (`https://*.demandware.net/*`, `https://*.commercecloud.salesforce.com/*`)
  ```
  Business Manager runs on these Salesforce Commerce Cloud domains. The content script injects the theme's CSS into Business Manager pages, adds a search and a field finder and, when the user asks, checks the page for low-contrast text. The search and the tools read from the Business Manager the user has open, on that same domain and with the user's own session, so they show only what the user may see. Product images and files are changed there only when the user presses Save or Upload, and orders are exported only when the user presses the button; the file is saved on the user's computer. It only works on the domains the user adds in the popup. Nothing is sent to us or to anyone else.
  ```

**Are you using remote code?** No, I am not using remote code.

(If asked to explain: the optional "Rule updates" download is a JSON file of
colour rules (a CSS selector, a property name and a theme colour name) and CSS
selectors that is validated and turned into CSS by the extension's own code. It never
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
**Additional instructions** (max 500 characters; this is 482):

```
Runs only on Salesforce Commerce Cloud Business Manager (*.demandware.net, *.commercecloud.salesforce.com), which needs a customer Salesforce login, so no test account can be shared. On a BM the user adds in the popup, it applies a theme and adds a search (Ctrl+K) and a field finder. Other tools are off by default. It talks only to that BM, with the user's session. On other sites it does nothing. Only outside request: optional, off by default, GitHub rules.json (JSON, no code).
```

---

## Before each upload — checklist

1. Bump `version` in `manifest.json` (the store rejects a version it has seen).
2. Add the release to `CHANGELOG.md`.
3. Push the tag `v<version>`. The release workflow builds
   `sfcc-bm-themer-<version>.zip` from the files the manifest names; download it
   from the [Releases](https://github.com/Yashjadeja7/SFCC-BM-themer/releases) page.
4. Load the unzipped folder with *Load unpacked* once and check a BM page.
5. Upload, then **Submit for review**. Reviews usually take a few days;
   changing permissions or the description can make them longer.
