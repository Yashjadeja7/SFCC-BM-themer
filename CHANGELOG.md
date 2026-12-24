# Changelog

All notable changes to SFCC BM Companion (SFCC BM Themer up to 2.4.1). This project follows
[Semantic Versioning](https://semver.org/).

## [Unreleased]

New tools for reading code, merchandising and your own ideas, all off until you turn them on (popup,
*Tools*). They haven't been used on many BMs yet, so try them on a sandbox first.

### Added
- **Code** (Alt+Shift+S): read the code on your BM like in an editor, without a repository. Folders, tabs, colours,
  a search through all files, Ctrl+P to go anywhere, and Ctrl+click to where a name is made. Point at a name to see
  what it is. Every file says in plain words what it's for and which cartridge's copy runs.
  - Give it a page's address and see what answers it, step by step, down to the template. Also for controllers from
    before SFRA. When BM doesn't give the site's cartridge path, it says so instead of guessing which one runs.
  - Compare it line by line with another code version, or see which files differ on another BM, tick off what you've reviewed, leave notes on lines, and copy
    the review or a patch. Changed lines that are worth a look say why.
  - Let it keep copies on this computer, and it tells you which files changed since you last looked, with each file's
    history. Off by default.
  - Copy a file, or a page with everything it runs, for an AI. Or save the code to a folder for your editor or an
    agent: saving again only brings what changed.
  - A check for missing cartridges, hooks and job steps without a script, and controllers that lose routes.
- **Logs say what an error means.** What it usually comes from, what to look at, and the lines of code it names. *New
  since … went live* lists what began with the last release. *Quotas* shows which of BM's limits are nearly reached.
  Jobs say how long they usually take and what ran at the same time.
- **Paste any time.** In *Clocks*, a line of a log, an order's date or the seconds since 1970 becomes the time in every
  zone, also with *GMT+01:00* or *EST* in it, ready to copy, with a button for the errors at that moment. The filter in *Logs* takes a time too.
- **Compare metadata with another BM.** *Export* shows which attributes the other one doesn't have or has differently,
  so you can tick just those.
- **Go from one tool to another**: press the name at the top of a tool's window. Unsaved work stays open underneath.
- **Your own tools** (Alt+Shift+O): anybody can make a tool now. It's one JavaScript file. Drop it in or paste
  its code, see what it wants to read, and add it: it gets a tile on *Home* and a place in the search. *Copy the
  guide* gives Claude or another AI everything it needs to write one. Tools run in a sealed box: they only read what you
  allowed, never customers, orders or site preferences, can't change anything in BM and can't send anything
  anywhere. Good ones can come with the extension, through a pull request. The first is *Ready for the site?*: paste
  product IDs and see which ones shoppers can't see yet, and why. Off by default.
- **Category map** (Alt+Shift+C): a catalog's categories as a map, with their products as
  pictures. Drag categories and products to where they belong, paste a list of IDs, start a
  new category, and find what's offline, hidden by a parent, empty or in no category at all.
  Nothing changes in BM before you press *Save to BM*. It stops if somebody else changed the
  same categories meanwhile, and *Undo* puts everything back.
- **Change site preferences from the search.** Press → on a preference to see its value on every
  site, side by side, and change it for one site, a few or all of them. Nothing changes in BM
  before you press *Save*; it stops if somebody else changed the same value meanwhile, and *Undo*
  puts it back. Off by default: switch it on in the search's settings.
- **Follow the connections in the search.** Press → on a result for everything it's connected to: a
  product's categories, a coupon's campaigns, a campaign's promotions. ← goes back.
- **Campaign calendar** (Alt+Shift+K): campaigns, promotions and content slots as bars over
  time. What runs now, what ends soon, what has no end, and why a promotion doesn't run, who
  gets it and which others it can't be combined with. It only reads.
- **The search can learn your own words.** When a word finds nothing and you then open something
  by another name, it asks whether to remember the word for it. Off by default: switch it on in
  the search's new settings, the sliders next to what you type.
- **Share what the search learns between your BMs**, for menu screens, commands and tools. Off by
  default, in the same place.
- **Export products with their images.** Tick products in *Export*, or paste a list of IDs, and
  get one ZIP with BM's own product data and the image files, for *Site Import & Export* in
  another BM. Variations, and the products in sets and bundles, come along. *Categories*, off by
  default, adds which of the site's categories they're in.

### Changed
- **Less waiting for BM.** *Product images* opens at once the second time, also on another
  page: what it read stays in the browser's memory for 15 minutes, and *Read again* asks BM for
  it anew. Files that were there in the last half hour aren't checked again either. For 400
  products that's no request instead of over 400.
  *Category map* opens with fewer steps, and the search doesn't ask BM again for words it just
  looked up, or for its sign-in details on each page.
- **Export and Product images ask BM for much less.** Opening the list of all attributes again
  takes 3 requests instead of about 100: BM says in one go how many attributes each object type
  has, and only what changed is read again. The list says how old it is, with *Read again*. A
  type you open or tick, and the file you download, always come fresh from BM.
- **Open every tool from the popup's first page.** Each tool you switched on that opens on the page
  has a tile there. *Tools* is now only for switching them on and off, and for their options.
- **Your theme can't get lost any more.** Four big buttons on the first page are now one switch,
  *Dark mode*. Press it twice and BM looks as before, also when it had its own look or followed
  your computer. *BM's own* look is the switch *Use a theme* on the *Theme* page, which keeps your
  theme for later. Alt+Shift+D does the same as the switch.
- **Privacy blur moved from the popup's first page to *Tools***, with what it hides and a button to
  stop it for a while. Alt+Shift+B works as before.

### Fixed
- **Category map**: products that were read while a save was running aren't lost from the map, *Undo* goes by
  what BM had just before, and a save that stopped halfway can be undone. An ID that's already taken is noticed.
- **Campaign calendar**: archived promotions, promotions that can never run, and ones that only run on certain days say
  so. Who gets a promotion is shown for each campaign it's in.
- **"BM doesn't let you read this" instead of "none"** in the search's lists, its connections and the product check.
- **More site preferences count as secrets** and stay covered.
- **The popup stays on the page you pressed.** With a busy browser it could slide one page too far.
- **Tab in the search does the same each time.** On a row of BM's menu it went to the kind that happened to be
  found first, so *order* and Tab led somewhere else depending on what had arrived from BM. Now it stays with the row
  that's lit up.
- **Tab in the search goes to what you meant.** *custom* and Tab searched only the menu, because
  BM's *Custom Preferences* came first. Now it lists the site preferences. *custom preference
  wishlist* and Tab searches the preferences for *wishlist*, and so on for every kind.
- **Product images**
  - Nothing can be saved while dropped images are still being added. Before, images could end
    up on the product without their file.
  - When BM's answer to a save gets lost, it looks what BM has now, and says so when it can't
    tell. *Save* again or *Undo* works either way.
  - Replacing an image that a product that isn't online shows too no longer changes it there:
    yours gets a file of its own. The same when there are too many products to tell.
- **Export**: a group that BM lists twice is written once, never empty.
- **Unsaved work stays** when *Rule updates* brings new selectors: tools with unsaved work
  start again once it's saved.
- **Quick preview**: HTML you preview can't request or open any BM address but static files,
  clicking a link in it does nothing, and a file that was missing is looked for again.
- *Rule updates* can no longer change which button the extension presses in BM.
- **Search everything**: one list that can't be read no longer turns off the search for
  products and content, and the line at the bottom says which one it was. When you're given
  access to something, it's found within five minutes. The folders in *Files* too.
- **Logs, jobs and files**
  - *Jobs* shows all runs since you last looked, a job that ends while you look at it is no
    longer "running", and runs that couldn't be read say so, with *Try again*.
  - A log that has grown is shown up to its end.
  - Errors no longer disappear when you open the drawer right after a page.
  - A file that was uploaded is no longer reported as missing.
- **Popup**: settings you change somewhere else while the theme editor is open are kept.
- **Privacy blur**: pages no longer open blurred for a few seconds after you switched it off on
  another BM.
- *Auto-fix contrast* leaves no dark boxes when your system switches to light.

## [3.2.1] — 2026-12-23

### Fixed
- *Errors* and *Jobs* in the drawer have their full height again. An empty part of *Files*
  took the bottom third.

## [3.2.0] — 2026-12-23

**A popup built around the tools.** It has four pages, *Home*, *Theme*, *Tools* and
*Settings*. BM's folders are now a tree you can drop files on, and the search learns
which result you mean. Your settings, themes and saved fixes carry over.

### Added
- **BM's folders as folders.** *Logs, jobs and files* shows Impex, Temp, Static, Cartridges
  and what else you may see as a folder tree. Look into a file, download it with one click,
  or drop files on a folder to upload them. You see the list first, with the files that
  would replace one marked, and nothing is sent before you press *Upload*. If someone changed
  one of them meanwhile, it asks again, and *Undo* puts back what was there.
- **The search learns what you mean.** Pick a result after typing a few letters, and it comes
  first the next time you type them. What you stop using fades. It stays on your computer;
  Shift+Delete on a result forgets it.
- **Shortcuts for the tools**, shown next to their names: Alt+Shift+I (Product images),
  Alt+Shift+E (Export), Alt+Shift+H (Clocks) and Alt+Shift+D (dark mode) are new. They
  work inside BM's frames too.
- **Filters in Export**: only system or only custom object types, the kind of value, and
  attributes that are in no group.
- **A theme editor that shows what you're changing.** Press a part of a small BM (header,
  page, cards, icon rail, menu, buttons), then a colour. The part is outlined on the BM page
  while you point at it. Any other colour works too, picked or typed as a code. Themes save
  themselves, with Undo.
- **A theme you make in light fits dark too**, and the other way round: the other one is made
  from it, and you can change it.
- **Delete any theme**, built-in ones too, with Undo. *Bring back* restores the built-in ones.

### Changed
- **A new popup** with four pages you swipe between: *Home*, *Theme*, *Tools* and *Settings*.
  *Home* has the search, the look, *Logs*, *Images* and *Export*. *Privacy blur* has what it
  hides right on it. In a tab of its own all four are side by side.
- **A new logo**: a B made of two switches.
- **Find a field looks better**: a small pill that grows when you use it, and a list that shows what's
  in each field.
- **The popup takes its colours from the BM you're in**, light or dark, so you see at a
  glance which one it is. It grows with Chrome's font size.
- **New built-in themes.** Twelve, each made for light and for dark and checked for
  readable text: Classic, Ink, Harbor, Lagoon, Pine, Saffron, Ember, Cherry, Berry, Iris,
  Nord and Solarized. They replace the 20 old ones. If a Business Manager uses an old
  one, it keeps its look, and that theme is now in your list as your own.
- **Privacy blur starts when you switch it on.** Before, that only made it ready, and
  nothing was blurred until you pressed Alt+Shift+B. Its switch in the popup now shows
  whether something is being blurred.
- **Light, Dark or Auto is yours.** Picking a theme no longer changes it, and changing it
  no longer turns your theme into a "custom look".

### Removed
- **Tab names.** BM's tabs have BM's own titles again.
- The large preview at the top of the popup: the BM page behind it shows the real thing.

## [3.1.0] — 2026-12-23

**From a theme to a companion.** This began as a dark mode. Now one search takes
you anywhere in Business Manager, and its tools do the work that used to need
many screens: finding the errors in the logs, fixing product images, exporting
only the metadata you changed. BM still decides what you may see and do, and
nothing changes there until you press the button for it.

Coming from 2.4.1, the last version in the Chrome Web Store? You also get
everything in 3.0.0 below: the new name, *Find a field*, and tools you can repair
yourself when Salesforce changes BM. Your settings, themes and saved fixes carry
over.

### Added
- **Search everything** (on by default): Ctrl+K (⌘K on a Mac) opens one search
  in the middle of any BM screen, for Merchant Tools and Administration
  together. It finds menu entries, site preferences, promotions, campaigns,
  coupons, products, categories, content assets, Page Designer pages, customer
  groups, source code groups, stores, catalogs, jobs, attributes and sites.
  The application you're in comes first.
  - **Commands**: type "create new promotion" or "new coupon" and Enter opens
    BM's empty form. What you type after it ("create new promotion Summer
    Sale") is put in the ID and name fields. Nothing is saved for you.
  - **One kind only**: "pref: wishlist", or Tab on a result. Type the kind itself
    and press Tab to list all of it: "attributes", "coupons". A typing slip
    ("aatributes") or another word for it ("vouchers", "settings") will do.
  - Typing slips and other words for the same thing ("voucher", "discount")
    still find it. No AI: the word list is in `labs/search-lib.js`.
  - **Favourites**: Ctrl+D (⌘D) or the star keeps any result, a screen, a
    preference, a coupon, a command, at the top when you open the search.
  - Open a result, press Ctrl+K again, and the same search is back for two
    minutes, to go on with the next one.
  - Ctrl+C copies the ID of the chosen result, Ctrl+Enter opens it in a new tab.
  - Enter right after pasting an ID waits for BM's answer and then opens it.
  - Results that come late go below what's already there, so Enter never hits
    something that just moved in.
  - Fast on a large BM: what was read or found stays in memory between pages,
    and each key takes a few milliseconds with thousands of records.
  - BM decides what you may see; a list you have no access to is left out.
  - It takes the place of BM's own Ctrl+K (the app launcher), which still
    opens from its button.

- **Logs, jobs and files** (experiment, off until you turn it on): Ctrl+J (⌘J)
  opens a drawer at the bottom of any BM screen.
  - **Errors** from all log files in one list, the same error once with how often
    it happened, where, and the line in your cartridge. What's new since you last
    looked is on top, and new ones come in while it's open. Bars show when they
    happened; click one to see only those. *Copy* leaves out the
    request's parameters and the shopper's session.
  - **Jobs** by their last run, failed ones first. A run shows its first error,
    its steps, its log, and the Impex files that changed while it ran. On a job's
    page it opens at that job.
  - **Files**: everything in Impex, newest first, by folder if you like, with a
    look inside. Also the log files themselves, and links to BM's other folders.
  - A small *Logs* button says when there are new errors.
- **Product images** (experiment, off until you turn it on): the site's online
  products as pictures. Filter by no image, only one, or a missing file, and by
  view type.
  - Open a product to download, replace, add, remove or reorder its images, also
    by dropping files on it.
  - **Edit**: crop (free or to a shape), trim the empty edges, rotate, flip, fill
    up to a square, add a margin, resize, and change the format.
  - Nothing changes in BM until you press *Save to BM*. It stops if someone else
    changed the product meanwhile, and *Undo* puts the old images back. If a save
    fails halfway, the old files are put back by themselves.
  - You see the images as they are now. BM's own addresses give the old picture
    for up to 30 days after a file was replaced.
  - The arrow on a product downloads all its images. *Download* gets the images of
    all products, or of the filtered ones, or only the first of each: a ZIP with
    a folder for each product, in several ZIPs of 1 GB when it's a lot.
  - **Image pool**: drop in new images or whole folders. A file or folder with a
    product ID in its name finds its product by itself; drag the others to theirs.
    Then save them all in one go. What BM refuses stays in the pool and says why,
    and *Undo last save* puts the image lists back.
- **Export** (experiment, off until you turn it on):
  - **Metadata**: only the attributes you tick, from any number of object types, or
    whole system and custom object types, as one XML file (or copied). BM's own
    export has one box for all system types and one for all custom ones.
  - Newest changes first, over all object types; search by name or ID, filter by
    group or by when it was changed.
  - The attribute groups come along complete, so an import doesn't empty them.
    Leave one out, add another, or add the attributes a group lists that aren't in
    the file yet.
  - It's read from BM again when you download. If something can't be read in full,
    there's no file instead of half a one.
  - **Orders**: a button above the list on *Orders* exports all orders you searched
    for or the ones you ticked (up to 1,000), and *Export this order* is on an
    order's page. The XML is saved to your computer. The export status and the
    inventory stay as they are, and it says which orders BM left out.
- The tools have the colours of your theme.
- They can be opened from Ctrl+K ("logs", "job runs", "impex", "product images",
  "export metadata").

### Fixed
- After an update or a reload of the extension, BM tabs that were still open kept
  the old copy of the tools next to the new one: two drawers, two searches. The
  old one now goes, unless it has unsaved images.
- The tools sign in to BM's API again when one of its servers stops accepting
  the token, instead of saying you're signed out.
- Dark themes: no more bright lines around the row under the mouse in site
  preferences, no white block behind the tiles of overview screens (Site
  Preferences, Ordering, …), and no bright outline around Demandware With
  Ease's toolbar.

## [3.0.0] — 2026-12-22

**SFCC BM Themer is now SFCC BM Companion.** It does more than themes. Your
settings, themes and saved fixes carry over.

### Added
- **Find a field** (on by default): a search box at the top of BM's long forms
  (products, categories, content assets, customers, order attributes, custom
  site preferences, Page Designer components). Search by field name, ID or
  value and tick the fields you need, or pick them by clicking on the page.
  Save them under a name, like a ticket number: they stay on for the next
  product until you press *Show all*. *Filled in* shows only fields with a
  value. Alt+Shift+F jumps to the box. Other fields are only hidden from view.
- **When BM changes** (popup, *Fix* tab): the list of places in BM's pages our
  tools depend on, whether each is on the open screen, and a box to type a new
  selector when a Salesforce release moves one. *Share my changes* drafts a
  GitHub issue. The optional rule pack can carry the same corrections, so a
  broken tool can be repaired for everyone without a new version.
- **Tools**: a fourth tab in the popup, with four more tools that are off until
  you turn them on.
  - **Clocks**: the time next to the instance name in BM's header, and a panel
    with every zone and a converter. Date and time fields have a line under
    them with the same moment in your time, which follows your changes and
    points out times that are exactly midnight UTC. Job and order lists show
    your time under each date; campaign and promotion schedules say "Ended 21
    days ago", "Ends in 3 days" or "Starts in 2 h". Nothing to set up: the
    zones are read from BM's own settings.
  - **Tab names**: tabs are named after their screen, and *Copy a link to this
    screen* leaves out BM's security token.
  - **Quick preview**: the HTML in a text box with the site's own stylesheet
    and library images, at desktop, tablet or phone width, updated as you
    type, with notes (missing images, alt text, unclosed tags). Checks and
    formats JSON.
  - **Privacy blur**: blurs customer data and keys for screen sharing, by BM's
    own labels and column names. *Choose* on the page to blur or show any
    value. Alt+Shift+B turns it on and off.
- **BM field notes** (`docs/bm-notes.md`): what we know about how Business
  Manager behaves, and how sure we are.

### Fixed
- **Every second page opened without its theme when two copies of the
  extension were installed** (the Store version next to one loaded from a
  folder), even with one of them switched off: they emptied each other's saved
  first paint. Each copy now keeps its own.
- A page still hidden by BM or another extension after 3 seconds no longer
  fades in empty.
- Content Slots, and other screens built with BM's old panels and trees, had
  white boxes and unreadable text in dark mode. So did the component names in
  Page Designer's Page Structure and the table header of site preferences.
- **Storefront pages on a themed host were themed too.** On sandboxes and
  development / staging instances the storefront shares the Business Manager
  host (`/s/<SiteID>/…`, `/on/demandware.store/Sites-<SiteID>-Site/…`), so it
  got BM's dark mode, the page-change fade and the loading bar, and so did
  the storefront inside Page Designer's canvas. Storefront pages are now left
  alone.
- A native dropdown in the header bar (light theme with a gradient header)
  had white text on a white box.

## [2.4.1] — 2026-12-07

### Fixed
- **Customer Groups still showed a blank (black in dark mode) screen.** Its
  menu link opens an empty page that only redirects to the real screen, and
  Chrome takes about half a second to follow it, so every page change went
  through that empty page. The extension now follows such redirects at once
  and remembers which links do it; from the second click on, it resolves the
  redirect in the background while the current screen stays up and goes
  straight to the real one.
- App screens such as Customer Groups first show their frame with a loading
  table; the fade now also waits for the rows (up to 8 s).

## [2.4.0] — 2026-12-07

### Added
- **Smooth page changes only.** Keep Business Manager's own look and get just
  the fade between screens and the loading bar: choose *Only smooth page
  changes, keep BM's look* when adding a BM, or turn off *Restyle Business
  Manager* at the top of the Theme tab. Set per BM.
- **AMOLED Black** theme: true black (#000) dark mode for OLED screens, with a soft blue accent.
- **No refresh needed after installing or updating.** Business Manager tabs
  that were already open get the theme straight away (new `scripting`
  permission; the extension only adds its own bundled script to BM tabs).
- Troubleshooting log for page changes, off by default: set
  `localStorage["sfccThemer.debug"] = "1"` on the BM site and the last few page
  changes are recorded under `sfccThemer.debuglog` (screen name and timings
  only).

### Fixed
- **Blank page between screens with Demandware With Ease (mostly in
  Catalogs).** DWE hides the page until its toolbar is ready, but its style
  can arrive just *after* Business Manager shows the page, so the fade ran
  into a page DWE had hidden again. Once the extension has seen DWE on a BM
  site, it now also waits for DWE's toolbar before fading (still released
  after 3 s at the latest; it forgets DWE again if it goes away).
- **Blank page on app screens such as Customer Groups.** These screens
  (`ViewApplication-BM`) draw their content with a script about a second
  after the page itself has loaded, so the fade showed an empty card. The
  fade now waits until that content has appeared (up to 8 s).
- A theme change made while a BM page was still starting up could be undone
  by the page's own (older) settings read, leaving the page unthemed until
  the next reload.
- After an update, the copy of the extension left running in already-open
  tabs no longer repaints the previous theme (for example when the system
  switches between light and dark).

## [2.3.0] — 2026-12-07

### Added
- Six new built-in themes (19 in all): **Graphite**, **Nord**, **Solarized**,
  **Spruce**, **Plum** and **Terracotta**.

### Fixed
- **Blank page between screens, mostly in Catalogs.** Business Manager 26.x
  ships its own page-transition CSS (`animation: none` on the old and new
  page), and it could override the extension's fade when the next page
  painted before the extension's settings had loaded. The new page then
  appeared at once while BM was still hiding it, so the screen went blank
  until BM finished loading. The fade and its "wait until BM shows the page"
  hold now always win.

## [2.2.0] — 2026-12-04

### Added
- **Smooth page changes** (popup → *Fix*, on by default). BM screens are full
  page loads, so every click used to flash a white page. Now the next page opens
  already themed, the old page fades into the new one (Chrome's cross-document
  view transitions), and a thin loading bar in your header colour shows while
  the next screen loads. Turned off when your system asks for reduced motion.
  To paint the first frame before the extension's settings load, the generated
  theme CSS is cached in the BM page's own `localStorage`
  (`sfccThemer.boot.*`); it is cleared the next time that BM loads with
  theming off. BM hides its whole screen while its scripts start, and the
  Demandware With Ease extension keeps the page at `opacity:0` until its
  toolbar has loaded, so the fade starts paused on the old page and only runs
  once the new page is really visible (no blank white or black frame in
  between; released after 3 s at the latest). On a refresh, where the browser
  has nothing to fade from, the themed background shows the loading bar until
  the page appears.
- About row at the bottom of the popup's *Domains* tab: the extension
  version, a link to the source code and a link to report a problem.
- Privacy policy (`PRIVACY.md`), Chrome Web Store listing material
  (`store/`), contributing guide, security policy, issue templates, and a
  release workflow that publishes each version's zip on GitHub Releases.

### Changed
- **New icon**: a Business Manager window, half dark and half light, on a blue
  tile (replaces the purple/pink dots). Adds a 32 px size for high-DPI toolbars.
- **Fewer permissions**: the `tabs` permission is gone (and with it the "Read
  your browsing history" install warning). The popup only needs the address
  of BM tabs, which the BM host permissions already cover.
- Requires Chrome 105 or later (`:has()` selectors).

### Fixed
- Dark mode: hovered tabs on legacy screens (order, product, customer detail)
  turned light grey with light text, so the label vanished; the active tab
  label was dark blue on dark.
- Dark mode: hovered and focused options in search/combobox dropdowns and menus
  used SLDS's light `#f3f3f3` / `#cde8fe` surfaces under light text. Neutral
  buttons on classic screens had the same light hover.
- Works with the **Demandware With Ease** extension: its smart search
  (Alt+S) results panel is dark in dark mode, and the header's light text no
  longer leaks onto its white panel (light grey on white).

## [2.1.0] — 2026-12-03

### Added
- **Scan page** (popup → *Fix*). Lists the spots that are still hard to read
  on the current BM screen (contrast ratio and where they are). *Show* outlines
  them on the page; *Save all* keeps them fixed on that domain. Spots that
  auto-fix contrast is already repairing can be saved too, so they stay fixed
  without auto-fix.
- **Pick element.** Click any element on the page and choose its text,
  background or border colour from your theme's colours, with a live preview.
  Saved fixes can be undone or cleared from the *Fix* tab.
- **Report.** Copies the scan result plus suggested fix rules, to paste
  into a GitHub issue. It includes the BM release and the screen's pipeline
  name, but no host name, site id, query string or page text.
- **Rule updates (opt-in, off by default).** Downloads a small list of fixes
  for new BM screens from this repository's `rules/rules.json` at most once a
  day, so a broken screen can be fixed for everyone without a new release.
  Rules are data (selector + theme colour name), not CSS, and are checked
  before use; nothing is sent with the download. See `rules/README.md`.

### Fixed
- **Dark mode on BM 26.x.** Business Manager now ships SLDS 2 `light-dark()`
  colour tokens, so dark mode was picking up Salesforce's own pure-black
  surfaces (e.g. Page Designer list rows). Those tokens are now pinned to your
  theme's dark base; accent text/borders are dark-aware.
- Campaigns / Site Preferences / Jobs grids: unreadable dark-blue column
  headers, white row-menu and pager buttons, too-dark red "No" / "job invalid"
  text.
- Legacy screens: light-grey table/tab/pager borders, the white spacer bar under
  the product/content lock banner, low-contrast active "Simple" search tab.
- Text colours from the header bar, icon rail and module menu (incl. custom
  section colours) no longer leak into their dropdowns, popovers and flyouts.
- Classic (non-LDS) screens now honour the gradient angle.
- Header search box was dark text on a dark field with a gradient header in
  dark mode.
- Status banners: SLDS toasts keep their own white text; the light scoped
  notification becomes a dark panel instead of dark-on-dark text.
- Light mode pins `color-scheme: light`, so BM's `light-dark()` tokens can't flip.
- Auto-fix contrast picks light or dark text by real contrast ratio (mid-tone
  backgrounds used to get the wrong one).

### Changed
- **Popup redesign.** Neutral look that follows your system light/dark setting,
  with one blue accent. A live preview at the top shows your BM in the current
  theme (header, rail, menu, card, link, button, section colours). Three tabs:
  *Theme* (mode, picture tiles for every theme, Customize and Section colours
  folded away), *Fix* (scan, pick, saved fixes, auto-fix, rule updates) and
  *Domains* (your BMs and theme sharing). Far less text: explanations moved
  into hover tips. Keyboard: tabs and the theme grid use arrow keys; Delete
  removes a saved theme. Removing a domain or deleting a theme shows an Undo
  toast instead of a confirm dialog.
- **Readable accents everywhere.** Button text is picked by WCAG contrast
  (orange, amber, green and light accents now get dark text), links and focus
  rings are nudged until they reach 4.5:1 / 3:1 on the page, and brand-button
  hover always moves away from the text colour. Header text is checked along
  the whole gradient, not just its two ends.
- Preset tweaks for contrast: Grape and Forest gradients end darker, Sunset
  uses deeper orange → pink, Cotton Candy is a pastel pink → lavender with dark
  text, Ocean / Forest / Midnight / Cyberpunk accents are slightly deeper, and
  light page tints separate cards from the page more clearly. Domains keep
  their saved look until you re-pick a preset.
- Dark mode surfaces follow Salesforce's own hierarchy (card, page and modal
  headers share the card colour; table headers sit one step down), borders
  and form-field edges are more visible, selected rows use a soft accent tint,
  and disabled buttons look disabled.
- Row hover/stripes skip legacy layout rows that wrap a whole nested table.
- Badges and pills keep their pill shape; button groups keep square inner edges.

### Security
- Theme values (incl. imported share codes) are validated — colours must be
  `#rrggbb`, enums/numbers are clamped — before they reach the generated CSS.
- The popup no longer builds HTML from theme names or host names.

## [2.0.0] — 2026-08-24

### Added
- **Per-domain themes.** Theming is now opt-in per Business Manager: add each BM
  you want styled, and each domain keeps its own theme profile. Domains you
  haven't added stay untouched.
- **Save custom themes**, including custom gradients with an adjustable **angle**
  and live preview. Saved themes sit alongside the built-in presets and can be
  applied to any domain or deleted.
- **Share with your team** — Copy your saved themes to the clipboard as a code
  and Import them elsewhere. Domain lists are not shared.
- **Manage domains** panel: list/remove added BMs, add one by host name.

### Changed
- Replaced the old blocklist ("disable on this site") with an allowlist model.
- On upgrade, the current BM is auto-added with the previous look so it keeps its
  theme; other BMs are unstyled until added.

## [1.2.0] — 2026-08-24

### Added
- **Auto-fix contrast** toggle: an opt-in DOM pass that repairs leftover
  low-contrast greyscale text and stray light backgrounds in dark mode, on any
  page — leaving links, status colours, and images alone.

### Fixed
- Header icon buttons (favourites star + dropdown) showing as blank white blobs
  on coloured/gradient headers.
- Legacy detail-table cells (`table_detail2/4/…`) staying white in dark mode;
  small sort/action arrow icons now inverted for visibility.

## [1.1.1] — 2026-08-24

### Fixed
- Light "section header" bands (Credentials, Profile Attributes, …) staying white
  on legacy form/detail pages in dark mode.
- Header icons/app-name dark-on-dark when the gradient header is off in dark mode.
- Dark-on-dark page titles, table sort headers, and legacy white buttons.
- Neutral/disabled buttons and legacy `table_header` / `aldi` tables.
- Text washed out on coloured status banners.

## [1.1.0] — 2026-08-24

### Added
- **Custom section colours**: per-region overrides for the header bar, icon rail,
  module menu, content background, cards, and primary buttons.

## [1.0.0] — 2026-08-24

### Added
- Initial release: accent recolouring, 13 presets, gradient header, corner
  rounding, dark mode, and a live-applying popup, built on SLDS 2 styling hooks.

[2.4.1]: https://github.com/Yashjadeja7/SFCC-BM-themer/compare/v2.4.0...v2.4.1
[2.4.0]: https://github.com/Yashjadeja7/SFCC-BM-themer/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/Yashjadeja7/SFCC-BM-themer/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/Yashjadeja7/SFCC-BM-themer/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/Yashjadeja7/SFCC-BM-themer/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/Yashjadeja7/SFCC-BM-themer/releases/tag/v2.0.0
