# Privacy policy: SFCC BM Themer

_Last updated: 2026-12-17_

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

### Labs (experiments, off by default)

Only if you turn an experiment on in the popup's *Labs* tab:

- **Where am I**: the instance type you choose for a BM and its short name
  (for example "ACME EU") are kept with that BM's settings.
- **Clocks**: the instance and site time zones you save for a BM are kept
  with its settings. When a BM page shows a time-zone dropdown, the extension
  reads the selected zone to offer saving it; it saves only when you press
  Save. The site you pin in the clock panel is kept for that tab only
  (`sessionStorage`, key `sfccThemer.clockSite`).
- **Privacy blur**: whether blurring is on, and until when a peek lasts
  (`chrome.storage.local`, key `sfccThemerLabs`). While it's on, the BM site's
  `localStorage` holds `sfccThemer.boot.pv` = `1` so the next page starts
  blurred. To find what to blur, the extension looks at the page's text on
  your computer; it only marks elements and stores none of that text.
- **Safety net**: the time of the last request this browser made to a BM
  (`localStorage`, key `sfccThemer.lastReq`), to estimate BM's 15-minute
  logout. With the troubleshooting log on, `sfccThemer.debugSkewMin` makes
  the timer pretend that time has passed (for testing).
- **Quick preview**: nothing is stored. The preview shows the HTML of the text
  box you choose in a sandboxed frame with scripts off. It requests nothing
  until you press **Load images**; then images in that HTML load from the
  addresses written in it, like they would on your storefront.
- **Calm mode**: the parts of BM you chose to hide, as CSS selectors plus up
  to 48 characters of the element's own text so you can recognise it
  (`chrome.storage.local`, key `sfccThemerHide`). A text that looks like
  personal data is never kept as a label.

The extension never sends the content of BM pages, your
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
- Keyboard shortcut (Alt+Shift+B, changeable at `chrome://extensions/shortcuts`):
  turns Privacy blur on or off. It's not a permission and does nothing unless
  that experiment is on.

## Changes and contact

Changes to this policy are published in this file in the project repository.
Questions: open an issue at
<https://github.com/Yashjadeja7/SFCC-BM-themer/issues>.

SFCC BM Themer is an independent project and is not affiliated with or
endorsed by Salesforce, Inc.
