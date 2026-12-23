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
  replicate. Opening an empty form is fine. Leave customers and orders alone.
- Changing the site changes it for the user's whole session. Ask first.
- Don't keep a session alive: BM's idle logout is a security control.

## In the code

- Never store or send a BM address whole: it carries `csrf_token`. Keep the
  screen's name and build the address again.
- Anything that depends on BM's markup goes in `BM_PARTS` in `labs/lib.js`, so a
  user can repair it without a new version. It has to fail quietly.
- BM decides what a user may see. A 403 means leave it out, not work around it.
- Logic without a page goes in a file of its own with tests (`labs/lib.js`,
  `labs/search-lib.js`). Run `node --test`.
- The search runs on every key. `search-lib.js` compares a typed word with each
  known word once (`fitsOf`), not with every item: keep it that way, and time it
  with a few thousand items after changing `score`.
- Nothing is saved in BM for the user. We fill in, they press Save.
- Don't copy code from other extensions.
- Words in the interface are plain and about the user's task. Badges only for
  what's out of the ordinary.

## Common jobs

- A word that should find something in the search: one line in `SAME` (general)
  or `ALSO` (a menu entry) in `labs/search-lib.js`.
- A new command: one entry in `COMMANDS` there. Check on a real BM that the
  form's required fields can be typed in, not only that it opens.
- A new kind of record: `KINDS`, `RECORD` and `address` there, then `LISTS`
  (read whole) or `LIVE` (asked as you type) in `labs/search.js`.
- After changing `manifest.json` or a content script, reload the extension at
  `chrome://extensions` and refresh the BM tab.
