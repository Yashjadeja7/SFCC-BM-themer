# For agents working on this repository

SFCC BM Companion is a Chrome extension (Manifest V3, plain JavaScript, no build
step, no dependencies) for Salesforce B2C Commerce Business Manager (BM).

## Read first

- [docs/bm-notes.md](docs/bm-notes.md): everything we know about how BM works:
  addresses, its API, forms, selectors, time zones, quirks. Look here before
  exploring BM again, and add what you learn, with how sure you are (Seen,
  Docs, Unverified) and the BM release.
- [README.md](README.md), *How it works*: which file does what.
- [PRIVACY.md](PRIVACY.md): what we promise users. Change it together with any
  code that stores or requests something new.
- [CONTRIBUTING.md](CONTRIBUTING.md) and [rules/README.md](rules/README.md).

## This repository is public

- Never write down whose BM you looked at: no customer, company or site names,
  hosts, realm or pod IDs, user names, emails, record IDs, attribute or
  preference IDs that a customer made, screenshots or copied page text. This
  goes for code, comments, tests, docs, commit messages and pull requests.
- In examples use Salesforce's reference names (`RefArch`) or invented ones
  (`SUMMER20`, `Reference Global`). BM's own names (`Product.manufacturerSKU`,
  `BMPromotion-Create`) are fine.
- Before a commit, search the diff for the names you saw while exploring.

## In a live BM

- Look, don't change: never save, submit, delete, run a job, clear a cache or
  replicate. Opening an empty form is fine. Leave customers and orders alone:
  even opening a *New* order's page sets it to *Open*, and a `fetch` of it may too.
- Changing the site changes it for the user's whole session. Ask first.
- Don't keep a session alive: BM's idle logout is a security control.

## In the code

- Never store or send a BM address whole: it carries `csrf_token`. Keep the
  screen's name and build the address again.
- Anything that depends on BM's markup goes in `BM_PARTS` in `labs/lib.js`, so a
  user can repair it without a new version. It has to fail quietly.
- BM decides what a user may see. A 403 means leave it out, not work around it.
- Logic without a page goes in a file of its own with tests (`labs/lib.js`,
  `labs/search-lib.js`, `labs/logs-lib.js`, `labs/images-lib.js`,
  `labs/export-lib.js`). Run `node --test`.
- Read and write BM's folders with `L.dav`, not with a `fetch` of your own: signed out,
  they answer 401 with `Basic`, and the browser would show a password box.
  `L.dav` first asks whether you're still signed in. Not from `background.js`
  either: BM answers an extension's own requests with a 403.
- Log text can hold customer data. Show it, never store it, and copy it only
  through `report()` in `labs/logs-lib.js`.
- The search runs on every key. `search-lib.js` compares a typed word with each
  known word once (`fitsOf`), not with every item: keep it that way, and time it
  with a few thousand items after changing `score`.
- Nothing is saved in BM without the user pressing Save. In forms we fill in and
  they press BM's button. Two tools write to BM themselves: *Product images* (all
  through `commit` in `labs/images.js`) and *Files* (`send` and `undo` in
  `labs/files.js`, with `L.dav.write` and `L.dav.remove`). Changes wait in the page
  until their own Save or Upload button, they check first that nobody else changed
  it meanwhile, and they can undo. Files never go to the log folders (`ROOTS` in
  `labs/logs-lib.js`). Keep it so, and try them on a made-up product or file, with
  the user's explicit OK.
- *Export* changes nothing in BM, but its order export makes BM write a file with
  customer data into Impex. Only from the user's click, only the orders that were
  chosen (`X.chosen`), and never with the box that updates the export status and
  the inventory. Its product export makes BM write a file too: only the products that
  were ticked and what belongs to them (`X.chosenProducts`), never *Export Search Result*
  or the entire catalog. A real run of either needs the user's OK.
- The product export has a switch for each extra. One that changes more in the other BM than
  the products themselves, such as *Categories*, starts switched off.
- Go easy on BM. A list that takes many requests is kept in the browser's memory (`L.mem`), with
  a cheap way to notice changes and a limit on its age: `marks`, `usable` and `touched` in
  `labs/export-lib.js`. Only for showing it: what goes into a file or is saved is read again.
- A metadata file must hold a group or a list of values whole or not at all: an
  import replaces it with what's in the file.
- The search learns from what's picked (`learn` in `labs/search-lib.js`). What it
  stores goes through `letters`: nothing with an "@", no long numbers, no names
  typed for a new record. Keep that filter in front of anything new it stores.
- A word that found nothing can be anybody's name: `teach` runs only after the user pressed
  *Remember* (`askWord` in `labs/search.js`). Between BMs only what `COMMON` lists is shared.
  Both are off until switched on in the search's settings (`searchWords`, `searchShare`).
- Don't copy code from other extensions.
- Words in the interface are plain and about the user's task. Badges only for
  what's out of the ordinary.

## Common jobs

- A word that should find something in the search: one line in `SAME` (general)
  or `ALSO` (a menu entry) in `labs/search-lib.js`.
- A new tool: one entry in `EXPERIMENTS` in `labs/lib.js`, its shortcut in `KEYS` there,
  its id in `LAB_IDS` in `shared.js`, and its icon and a few words about it in
  `TOOLS` in `popup-labs.js`. `home` there gives it a tile on *Home*: only for
  what people open every day. *Home* has to fit without scrolling.
- The popup has four pages side by side in `#pager` (*Home*, *Theme*, *Tools*, *Settings*).
  *Home* looks like a phone's notification shade; the others each have a shape that suits
  what's on them, on purpose: don't make them all the same cards. The comment at the top of
  `popup.css` says which is which. Its colours come from the BM's theme (`popupColors` in
  `shared.js`): use the variables, never a colour of your own (the colour picker is the
  exception). The name is always *SFCC BM Companion*, in full.
- The logo is `icons/icon.svg` (`icon-small.svg` for 16 pixels). After changing it, draw the
  PNGs again; `icon128.png` has 16 pixels of room around it, as the store wants.
- A new built-in theme: one line in `PRESETS` in `shared.js`, for light and dark.
  `test/themes.test.js` checks that it's readable. Never reuse an old id
  (`OLD_PRESETS`): people's BMs still point at them.
- A new command: one entry in `COMMANDS` there. Check on a real BM that the
  form's required fields can be typed in, not only that it opens.
- A new kind of record: `KINDS`, `RECORD` and `address` there, then `LISTS`
  (read whole) or `LIVE` (asked as you type) in `labs/search.js`.
- After changing `manifest.json` or a content script, reload the extension at
  `chrome://extensions` and refresh the BM tab.
