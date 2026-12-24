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
  user can repair it without a new version. It has to fail quietly. A button a tool
  presses gets `press: true`: the rule pack can't change that one.
- BM decides what a user may see. A 403 means leave it out, not work around it.
- Logic without a page goes in a file of its own with tests (`labs/lib.js`,
  `labs/search-lib.js`, `labs/near-lib.js`, `labs/prefs-lib.js`, `labs/logs-lib.js`, `labs/images-lib.js`,
  `labs/export-lib.js`, `labs/tree-lib.js`, `labs/plan-lib.js`, `labs/own-lib.js`, `labs/errors-lib.js`, `labs/code-lib.js`,
  `labs/syntax-lib.js`, `labs/review-lib.js`). Run `node --test`.
- Read and write BM's folders with `L.dav`, not with a `fetch` of your own: signed out,
  they answer 401 with `Basic`, and the browser would show a password box.
  `L.dav` first asks whether you're still signed in. Not from `background.js`
  either: BM answers an extension's own requests with a 403.
- Log text can hold customer data. Show it, never store it, and copy it only
  through `report()` in `labs/logs-lib.js`.
- The search runs on every key. `search-lib.js` compares a typed word with each
  known word once (`fitsOf`), not with every item: keep it that way, and time it
  with a few thousand items after changing `score`.
- BM takes about 0.3 s for each request; our own code takes 3-4 ms for a whole page. So to
  make something faster, ask BM less: `L.kept` for what hardly changes, `L.mem` with `L.who()`
  in the key for lists. Never keep what a save is checked against, and give people a way to
  read it again.
- Nothing is saved in BM without the user pressing Save. In forms we fill in and
  they press BM's button. Four tools write to BM themselves: *Product images* (all
  through `commit` in `labs/images.js`), *Files* (`send` and `undo` in
  `labs/files.js`, with `L.dav.write` and `L.dav.remove`), *Category map* (all through
  `save` in `labs/tree.js`, with `L.send`) and the search's site preferences (all through
  `commit` in `labs/prefs.js`, with `L.send`). Changes wait in the page
  until their own Save or Upload button, they check first that nobody else changed
  it meanwhile, and they can undo. Files never go to the log folders (`ROOTS` in
  `labs/logs-lib.js`). Keep it so, and try them on a made-up product, category or file, with
  the user's explicit OK.
- *Category map* keeps two states, what BM has and what the user made of it. What to save
  is their difference (`steps` in `labs/tree-lib.js`) and Undo is the same the other way
  round. Don't add a second way to write. A product is added to its new category before
  it leaves the old one, so stopping halfway never loses it.
- *Campaign calendar* only reads. So does *Code*: nothing in it writes to `Cartridges`, and that stays so.
- *Code* reads through `labs/source.js` only: it keeps lists for a while, asks for the same file once, and reads many
  files only after the user said so (`MANY` in `labs/code.js`). What the code says about itself is in `syntax-lib.js` and
  `review-lib.js`, with tests.
- The BM's code is somebody's property. It's in the open page only. On the disk only with *Keep copies on this computer*,
  off by default for each BM, in the extension's own IndexedDB through `labs/keep.js` (background), never in BM's page storage
  or `chrome.storage`. A note keeps its own line's text and nothing else.
- Notes and ticks are written one change at a time (`change` in `labs/review-lib.js`), into what's stored right then:
  people have two tabs open. Without a site's cartridge path (`C.anywhere`) never say which file runs, or that one is never reached.
- Code is drawn with `textContent`, never as HTML. Saving to a folder (`labs/code-out.js`) writes and removes only files on
  its own list there (`.sfcc-code.json`).
- What an error usually means is one line in `ERRORS` in `labs/errors-lib.js`, a risky piece of code one in `RULES` in
  `labs/review-lib.js`. Say what to look at, and don't claim more than the text shows.
- *Your own tools* runs code that anybody wrote. That code only ever runs in the worker inside the sealed box
  (`box.js`), never on BM's page, in the popup or in `background.js`, and the box's rules in `manifest.json`
  (`content_security_policy.sandbox`) allow no connection: don't loosen them. What comes out of the box is not
  trusted: a question goes through `request` and an answer through `table` in `labs/own-lib.js`, and it's drawn with
  `textContent`. No picture and no link to anywhere but BM's own screens, because an address can carry data out.
- What such a tool may read is the list `AREAS` there. Nothing with customers, orders, BM's users, site preferences
  or jobs goes in: they hold personal data and keys. It only reads; saving would need a window of ours
  with Save, a check for changes by others, and Undo.
- Whoever changes what a tool can do changes the guide, `tools/README.md`, too: people give it to their AI. Try each
  address in it on a real BM.
- *Pages* is parked on the branch `parked/pages`, one commit that adds only that. Leave it there
  until the user asks for it.
- When BM doesn't let a tool read something, say that; never "none" or "nothing runs".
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
- What a result is connected to (`labs/near.js`, `labs/near-lib.js`) comes only from what BM
  gave. When a list couldn't be read, say so, not "None".
- Site preferences in the search (`labs/prefs.js`): off until switched on (`searchPrefs`). BM keeps
  a value for each type of instance: when the address and the badge don't agree on which one this
  is (`instance` in `labs/prefs-lib.js`), nothing can be changed. Send only the sites that change,
  read everything again afterwards, and say what BM really has. Never show a password, and never
  offer a field for a value that wouldn't come back the same (`fits`).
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
  `TOOLS` in `popup-labs.js`. `home` and `open` there give it a tile on *Home*
  while it's on: for every tool that opens on the page. *Tools* is only for switching them on and
  off and their options. *Home* has to fit without scrolling.
- A tool for *Your own tools* that comes with the extension: one file in `tools/`, its name in `tools/index.json`,
  as [tools/README.md](tools/README.md) says. When somebody asks for a report or a check that only reads, make that,
  not a new entry in `EXPERIMENTS`.
- A switch in the popup has to give back what was there when it's pressed again (`flipDark` in
  `shared.js`). Nobody should lose their theme by trying a button.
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
- A tool that fills the screen gets its heading from `L.title(id, name)` in `labs/core.js`: that's the way to the other tools.
- A file that only `background.js` loads must be in its `importScripts`: the release takes it from there.
- A new command: one entry in `COMMANDS` there. Check on a real BM that the
  form's required fields can be typed in, not only that it opens.
- A new kind of record: `KINDS`, `RECORD` and `address` there, then `LISTS`
  (read whole) or `LIVE` (asked as you type) in `labs/search.js`.
- After changing `manifest.json` or a content script, reload the extension at
  `chrome://extensions` and refresh the BM tab.
