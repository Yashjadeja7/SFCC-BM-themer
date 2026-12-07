# Privacy policy: SFCC BM Themer

_Last updated: 2026-12-07_

SFCC BM Themer is a browser extension that changes the colours of the
Salesforce Commerce Cloud Business Manager (BM). It does not collect, sell or
share any personal data, and it has no analytics, tracking or advertising.

## What the extension stores

Everything stays on your computer:

- **Your settings** — which BM domains you've added, the theme for each
  domain, saved themes, saved fixes and switches such as auto-fix contrast.
  These are kept in the browser's extension storage (`chrome.storage.local`).
  They are not synced to your Google account.
- **A copy of the current theme's CSS** in the BM site's own `localStorage`
  (key `sfccThemer.boot.top` / `sfccThemer.boot.frame`), so the next BM page
  can be painted in your theme straight away instead of flashing white. It
  contains only colours and style rules. It is cleared the next time that BM
  loads with theming off.
- **Whether the Demandware With Ease extension runs on that BM** (key
  `sfccThemer.dwe`, value `1`), so page changes can wait for its toolbar.
- **Which kinds of BM link only redirect** (key `sfccThemer.redirects`), such
  as the Customer Groups menu link, so the extension can go straight to the
  screen they lead to. Each entry is a screen name, a menu item and the names
  of the link's parameters (for example
  `ViewApplication-BM|customers_groups|CurrentMenuItemId,SelectedMenuItem,…`),
  never their values or security tokens.
- The popup remembers which tab and which folded sections you last had open.
- **A troubleshooting log, only if you turn it on.** Setting
  `sfccThemer.debug` to `1` in a BM site's `localStorage` makes the extension
  record how its last few page changes went (the screen name, such as
  `ViewProductList-Start`, and timings) under `sfccThemer.debuglog` in that
  site's `localStorage`. It holds no query string, page text or personal data,
  is off by default and never leaves your computer.

The extension never reads, stores or sends the content of BM pages, your
login, customer or order data, or your browsing history. The page check
("Scan page") measures text and background colours on the open BM screen and
shows the result only to you.

## Network requests

The extension makes one optional request. When you turn on **Rule updates**
(off by default), the popup downloads
`https://raw.githubusercontent.com/Yashjadeja7/SFCC-BM-themer/main/rules/rules.json`
at most once a day, or when you click **Check now**. The request sends no
cookies, no referrer and no information about you or your BM. The file holds
colour rules (a selector plus a theme colour name), not code.

## Reports you copy

**Report** in the *Fix* tab copies a text summary of the page check to your
clipboard, for you to paste into a GitHub issue if you choose. It contains the
BM release and screen name, colour values and CSS selectors. It contains no
host name, site id, query string or page text. Nothing is sent automatically.

## Permissions

- `storage`: to save your settings and themes on your computer.
- `scripting`: when the extension is installed or updated, Business Manager
  tabs that are already open don't have its page script yet. The extension
  adds its own bundled script to those BM tabs once, so the theme shows
  without a page refresh. It never adds scripts to other sites and never runs
  code from the internet.
- Access to `*.demandware.net` and `*.commercecloud.salesforce.com`: to apply
  the theme to Business Manager pages. The extension only changes the BM
  domains you add in the popup.

## Changes and contact

Changes to this policy are published in this file in the project repository.
Questions: open an issue at
<https://github.com/Yashjadeja7/SFCC-BM-themer/issues>.

SFCC BM Themer is an independent project and is not affiliated with or
endorsed by Salesforce, Inc.
