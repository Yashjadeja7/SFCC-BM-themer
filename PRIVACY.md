# Privacy policy: SFCC BM Companion

_Last updated: 2026-12-23_

SFCC BM Companion (called SFCC BM Themer up to version 2.4.1) is a browser
extension that adds a search, a field finder, colour themes and other tools to the
Salesforce Commerce Cloud Business Manager (BM). It does not collect, sell or
share any personal data, and it has no analytics, tracking or advertising.

## What the extension stores

Everything stays on your computer:

- **Your settings** — which BM domains you've added, the theme for each
  domain, saved themes, saved fixes and switches such as auto-fix contrast.
  These are kept in the browser's extension storage (`chrome.storage.local`).
  They are not synced to your Google account.
- **A copy of the current theme's CSS** in the BM site's own `localStorage`
  (keys that start with `sfccThemer.boot.` and end with the extension's ID), so the next BM page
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
- The popup remembers the colours it last had and a BM
  you switched from its own look to dark mode. When you do that with
  Alt+Shift+D, the tab's `sessionStorage` remembers it (`sfcc-was-own`).
- **A troubleshooting log, only if you turn it on.** Setting
  `sfccThemer.debug` to `1` in a BM site's `localStorage` makes the extension
  record how its last few page changes went (the screen name, such as
  `ViewProductList-Start`, and timings) under `sfccThemer.debuglog` in that
  site's `localStorage`. It holds no query string, page text or personal data,
  is off by default and never leaves your computer.

### Tools

*Search everything* and *Find a field* are on by default; the others store and
do nothing until you open them or turn them on. All of them are in the popup and work only on the BMs
you've added.

- **Search everything**: nothing is requested until you open the search. Then
  it asks the BM you're signed in to, through the API BM's own screens use and
  with your session, for the names and IDs of site preferences, attributes,
  promotions, campaigns, coupons, customer groups, source code groups, stores,
  catalogs and jobs. What you type is sent to that BM, and nowhere else, to
  find products, categories, content assets and pages. It doesn't look for
  customers or orders, and it only reads.
  These lists, and the products, categories, content assets and pages your
  searches found (up to 300 of each: name, ID and catalog), are kept in the browser's memory
  (`chrome.storage.session`) and are gone when you close the browser. They're kept under
  a short code made from the entries of your BM menu, so that someone who signs in with
  other rights doesn't get them. BM's short-lived access token stays in
  the open page and is never stored. The results you open (up to 40 for each
  BM: name, ID and where it is) are stored on your computer so they can be
  offered again. **The search also learns**: for the results you pick, it stores on
  your computer which letters you had typed, how often and when, with the
  result's name, ID and place (up to 200 for each BM; what you no longer use
  fades). It leaves out anything with an "@" in it, long numbers that aren't
  part of the result itself, and the name you type for something new. Shift+Delete on a
  result forgets it. *Forget what I searched for* in the popup (Tools, Search
  everything) removes all of this, and what the
  search keeps in memory. Results you mark as a favourite (up to 30 for each
  BM: name, ID, where it is and which site it's on) are stored the same way
  until you unmark them. Nothing else you
  type is written to disk. Two things are kept in that same memory: the
  search you last opened a result from, which is offered again for two minutes,
  and the text after a command ("new promotion Summer Sale"), which is used
  within 30 seconds or not at all. When you ask it something ("campaigns ending
  this week") or press → on a result, it asks that BM, with your session, for
  that site's campaigns, promotions, which promotion is in which campaign,
  coupons, the last week's failed jobs, offline categories or products, or that
  result's categories and products: only what the question needs. These are kept
  in the same memory for five minutes. The question itself is worked out on your
  computer and isn't stored, except as the last search above. Ctrl+C on a result puts its ID on your
  clipboard; the clipboard is never read.
- **Find a field**: the box reads the form on your screen to
  search it. It stores the searches you keep with Enter, the names or IDs of the
  fields you pick, and the sets you save under a name. They are matched against
  the form on your screen only; the form's values aren't stored. On customers
  and orders, a search that isn't part of a field's name (it could be someone's
  name or email) is kept for that page only and never stored. Elsewhere a
  search is stored as you typed it. What you type without Enter isn't stored.
- **Logs, jobs and files**: reads the log files, the job logs and the folders
  of the BM you're signed in to, over BM's own WebDAV address, and the
  list of job runs from its API, with your session. A file you download is saved to
  your computer. Files you drop on a folder or choose go to that folder of
  that BM, only when you press *Upload*, and nowhere else. If one replaces another, the old one is
  read first and kept in the open page (up to 50 MB) so that *Undo* can put it back; *Undo* also deletes
  the new files it added. The rest of the tool only lists and reads.
  The errors are read when you open the drawer, every ten seconds while it's
  open (not in a hidden tab, and not after five minutes without a mouse or
  key), and once when a BM page opens, at most every two minutes, to count new
  ones. Logs can hold customer data: what's read stays in the open page and is
  never stored or sent. Details of the request and the shopper's session are
  hidden until you ask for them and are left out of *Copy*, together with email
  addresses and long numbers; other text in an error is copied as BM wrote it,
  so read it before you share it. Stored on your computer: the time of the newest
  error you saw on each BM, and the drawer's height. In the browser's memory: how
  many new errors there were, and which of BM's top folders you can't open. In the tab's `sessionStorage`
  (`sfccThemer.logs`): which list was open, so the drawer is there on the next page.
- **Product images**: when you open it, it asks that BM for the online products
  of your site (ID, name and image addresses) and whether the first image of
  each is there. When you replace an image, it asks for the products that aren't
  online too, to see whether one of them shows the same file. Images load from where your catalog keeps them. When you open a
  product, it reads that product's page in BM to learn where BM's image manager
  saves. It does the same for each product you save images to from the image
  pool. Pictures you add, edit or put in the pool stay in the open page. Only when you press *Save
  to BM* (or *Undo* after it) are they uploaded to that BM, into your
  catalog's image folder, and the product's image list is saved, with your session
  and your rights. They go nowhere else. The list of products (ID, name and image
  addresses) and which files were found stay in the browser's memory
  (`chrome.storage.session`) for up to 15 minutes, so that opening the tool again
  doesn't ask BM for all of it again; nothing is written to disk. *Read again* asks
  BM at once.
  Downloads are put together in the page and saved to your computer. *Copy IDs*
  puts product IDs on your clipboard.
- **Kept in memory to ask BM less**: besides the lists named here, that same memory
  holds the names of your catalogs (30 minutes), which files in `Impex/src` are
  library exports, the words you searched in the last five minutes, and the ID of
  BM's own client, which is in a public file of BM. It's gone when the
  browser closes, and *Forget what I searched for* clears all of it.
- **Category map**: when you open it, it asks that BM for its catalogs and the
  categories of the one you look at, and for the products of the categories you
  open: ID, name, first image, whether it's online and which categories it's in.
  What you change waits in the open page. Only when you press *Save to BM* (or
  *Undo* after it) are the changed categories and product assignments sent to
  that BM, with your session and your rights, and nowhere else. *Import file*
  saves the same changes to your computer. Nothing is stored by the extension.
- **Pages**: when you open it, it looks in that BM's folder `Impex/src` for the
  newest export of a content library and reads it, or it reads the file you
  choose from your computer. It also asks that BM for the names of your Page
  Designer pages, when one was last changed and, when you ask which pictures
  aren't used or missing, for the list of files in the library's folder. It
  reads all this in the open page: nothing is changed in BM, written to disk or
  sent anywhere. For the search it keeps the pages' names, IDs, dates, the first
  words on them and what they point to in the browser's memory
  (`chrome.storage.session`), gone when you close the browser. Pictures load from that BM's own static files; those on other
  servers aren't loaded. *Download as list* saves a list to your computer.
- **Campaign calendar**: when you open it, it asks that BM for the site's campaigns,
  promotions, content slot configurations and which are in which campaign, with
  their dates, coupon IDs, customer group IDs and source code groups. No coupon
  codes from a list and no customers. The answers stay in the browser's
  memory for five minutes. It changes nothing. *Download as list* saves a list to
  your computer.
- **Translations**: when you open it, it asks that BM for the site's languages and
  for the names, descriptions and page titles of its online products, or of its
  categories or promotions, in every language. The texts stay in the open page
  and are gone when you close it; the list of languages (30 minutes) and the one you chose
  last stay in the browser's memory. A translated list you choose is read in the
  page and sent nowhere; for the products in it, BM is asked again for the
  texts it has now. The lists and import files are saved to your computer.
- **Export**: for metadata it reads the object types, attributes and attribute
  groups from the BM you're signed in to, when you open it and again when you
  download or copy. It changes nothing there. For orders it runs BM's own order
  export for the orders you chose, only when you press the button: BM writes an
  XML file into its folder `Impex/src/order`, and the extension saves a copy to
  your computer. That file holds customer data. The copy in BM stays until you or
  BM's clean-up remove it. The orders' export status and the inventory aren't
  changed. Nothing is stored by the extension or sent anywhere else.
- **Clocks**: the time zones of the instance and of the sites you work on, with
  each site's ID and name, are kept with that BM's settings. To find them, the
  extension opens BM's own *Instance Time Zone*, *Manage Sites* and site
  settings screens in the background, on the BM you're signed in to, with your
  session. It only reads them. That happens the first time you use a site,
  when BM's header shows a different offset, or once a month; at most once a
  day for each site unless you press *Read again*.
- **Quick preview**: the path of a site's stylesheet, if you change it, and the
  names of the content libraries a site's HTML refers to. The preview is a
  sandboxed frame with scripts off. It loads the stylesheet and images from
  that BM's own static files; files from other servers load only when you
  press the button for it.
- **Privacy blur**: whether blurring is on, until when a peek lasts, and the
  labels you chose to blur or show ("Order Status"), never the values next to
  them. While it's on, the BM site's `localStorage` holds
  `sfccThemer.boot.pv` = `1` so the next page starts blurred. The extension
  looks at the page's text on your computer to find what to blur and stores
  none of it. It's an aid for screen sharing, not a guarantee: check a screen
  before you share it.

These are kept in `chrome.storage.local` (keys `sfccThemer` and
`sfccThemerLabs`). CSS selectors you type under *Settings → When BM changes* are
kept there too (`sfccThemerParts`), and so are the results you open in the
search (`sfccThemerRecent`), what it learned (`sfccThemerTyped`) and your favourites there (`sfccThemerFavs`).

The extension never sends the content of BM pages, your
login, customer or order data, or your browsing history. The page check
("Scan page") measures text and background colours on the open BM screen and
shows the result only to you.

## Network requests

The extension contacts one server besides the BM you have open, and only if you
let it. When you turn on **Rule updates**
(off by default), the popup downloads
`https://raw.githubusercontent.com/Yashjadeja7/SFCC-BM-themer/main/rules/rules.json`
at most once a day, or when you click **Check now**. The request sends no
cookies, no referrer and no information about you or your BM. The file holds
colour rules (a selector plus a theme colour name) and the CSS selectors our
tools use to find things in BM, not code.

## Reports you make

**Report** (*Theme → Fix a page that's hard to read*) copies a text summary of the page check to your
clipboard, for you to paste into a GitHub issue if you choose. It contains the
BM release and screen name, colour values and CSS selectors. It contains no
host name, site id, query string or page text. Nothing is sent automatically.

**Share my changes** (*Settings → When BM changes*) opens a new GitHub issue in your
browser with the selectors you typed and the extension's version filled in. It
is posted only if you submit it there.

## Permissions

- `storage`: to save your settings and themes on your computer.
- `scripting`: when the extension is installed or updated, Business Manager
  tabs that are already open don't have its page script yet. The extension
  adds its own bundled script to those BM tabs once, so the theme shows
  without a page refresh. It never adds scripts to other sites and never runs
  code from the internet.
- Access to `*.demandware.net` and `*.commercecloud.salesforce.com`: to apply
  the theme and the tools to Business Manager pages. The extension only changes the BM
  domains you add in the popup.
- Keyboard shortcuts: Alt+Shift+B turns Privacy blur on or off, and you can set
  one that opens the search (both at `chrome://extensions/shortcuts`). The other
  tools' shortcuts work on the BM pages you added; every other key is ignored
  and none is kept. They're not permissions and do nothing unless that tool is on.

## Changes and contact

Changes to this policy are published in this file in the project repository.
Questions: open an issue at
<https://github.com/Yashjadeja7/SFCC-BM-themer/issues>.

SFCC BM Companion is an independent project and is not affiliated with or
endorsed by Salesforce, Inc.
