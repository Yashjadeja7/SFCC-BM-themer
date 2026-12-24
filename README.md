# SFCC BM Companion

Search everything, dark mode and no white flash for the Salesforce Commerce Cloud **Business Manager**.

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/bmhchmgoahnmgadlghdjcegnipgcemla?label=Chrome%20Web%20Store)](https://chromewebstore.google.com/detail/sfcc-bm-themer/bmhchmgoahnmgadlghdjcegnipgcemla)
[![Latest release](https://img.shields.io/github/v/release/Yashjadeja7/SFCC-BM-themer?label=release)](https://github.com/Yashjadeja7/SFCC-BM-themer/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4)

![Search all of Business Manager with Ctrl+K](store/screenshot-1-search.png)

Finding a screen in Business Manager takes a lot of clicks, its product form can have hundreds
of fields, every click flashes a white page, and every instance looks the same. SFCC BM
Companion fixes that in your browser. It's free, open source, and sends nothing to us.

> Independent, unofficial tool. Not affiliated with or endorsed by Salesforce.
> Called *SFCC BM Themer* up to version 2.4.1.

## Search everything

Press **Ctrl+K** (⌘K on a Mac) on any BM screen.

- **Go anywhere.** Merchant Tools and Administration in one search, with the one you're in
  first: menu entries, site preferences, promotions, campaigns, coupons, products, categories,
  content assets, Page Designer pages, customer groups, stores, catalogs, jobs, attributes and
  sites.
- **Do things.** Type *create new promotion Summer Sale* or *new coupon SUMMER20* and Enter
  opens the form with the ID and name filled in. Saving is up to you.
- **Search one kind.** *pref: wishlist* looks only in site preferences. Or press Tab on a
  result to stay with its kind. Type *attributes* and press Tab to list all of them, from A
  to Z; *aatributes* and *properties* work too. *custom preference wishlist* and Tab searches the
  preferences for *wishlist*. The line at the bottom says what Tab will do.
- **Spelling doesn't have to be right.** *prefrences* and *voucher* find what you meant. There's
  no AI in it: the word list is in [`labs/search-lib.js`](labs/search-lib.js), one line for each
  meaning, and additions are welcome.
- **Favourites.** Ctrl+D or the star on a result keeps it at the top when you open the search:
  screens, preferences, coupons, commands, anything.
- **It learns what you mean.** Pick a result a few times after typing the same letters and it
  comes first for them, after one letter if that's enough. What you stop using fades. This stays
  on your computer; Shift+Delete on a result forgets it.
- **Go through results.** Open one, press Ctrl+K again, and the same search is back for two
  minutes. Ctrl+Enter opens a result in a new tab, Ctrl+C copies its ID.
- **Ask it something** (being tried out). *Campaigns ending this week*, *promotions in no
  campaign*, *failed jobs today*, *offline categories*, *pages with no link*. *What needs
  attention* puts together what you'd otherwise notice too late. There's no AI in this either:
  the words it knows are in [`labs/ask-lib.js`](labs/ask-lib.js).
- **Follow the connections** (being tried out). Press → on a result to see what it's connected
  to: a product's categories, a category's products, a campaign's promotions, coupons and
  customer groups. → again goes on from there, ← goes back.
- **Find a page by the words on it** (being tried out), after the tool *Pages* has read them.

It reads through your own BM session, so it finds what you may see and nothing else. Orders,
customers, price books and content slots aren't searched yet.

## Find a field

A search box at the top of BM's long forms: products, categories, content assets, customers,
order attributes, custom site preferences and Page Designer components.

- **Search** by a field's name, ID or value, and tick the ones you need. The list shows what's
  in each field. Several searches work together.
- **Save** them under a name, like a ticket number. Every product you open then shows only
  those fields, until you press *Show all*.
- **Filled in** shows only the fields that have a value.
- Alt+Shift+F jumps to the box; arrow keys and Enter do the rest.

Other fields are only hidden from view. They stay in the form, with their values.

![Find any field on a long form, and tick the ones you need](store/screenshot-2-fields.png)

## Themes and dark mode

- **Dark mode** for both the Lightning (SLDS 2) screens and the older ones. Light, Dark or
  Auto (follows your system).
- **No white flash between screens.** Each BM screen opens already themed and fades in from
  the previous one, with a thin loading bar while BM loads. Want only this? Choose
  *Tools only* and BM keeps its own look.
- **A theme per instance.** 12 built-in themes, each made for light and for dark. Delete the
  ones you don't want.
- **Your own theme.** Point at a part (header, menu, cards, buttons) and it's outlined on the
  BM page, so you see what you're about to change. Colours change on the page as you pick them
  and are saved as you go. Pick them in light or in dark: the other one is made to match, and
  you can change it too. Share your themes with your team as a short code.

![Dark mode, and a theme for each BM](store/screenshot-3-themes.png)

## Fix it yourself

Salesforce changes BM with every release, and that breaks tools like this one. You don't
have to wait for us:

- **A screen is hard to read:** popup → **Theme** → *Fix a page that's hard to read* → *Scan page* finds the text, *Pick element*
  recolours anything, and *Report* drafts a GitHub issue.
- **A tool stopped finding something:** popup → **Settings** → *When BM changes* lists every place
  in BM's pages our tools look for, and how many are on the open screen. Type the new CSS
  selector and it works again. *Share my changes* sends it to us as an issue.
- **For everyone, without a new version:** a one-line pull request to
  [`rules/rules.json`](rules/README.md) reaches people who turned on *Rule updates*.

## More tools

In the popup, off until you open them or turn them on. Each but *Quick preview* has a shortcut, shown next to its
name:

- **Logs, jobs and files**: Ctrl+J (⌘J) opens a drawer at the bottom of any BM screen.
  BM keeps logs as dozens of files; this shows the errors in them, the same error once,
  the ones since your last look on top. Each job is listed by its last run, failed ones
  first, and a run shows its steps, its own log and the Impex files that changed while it
  ran. On a job's page it opens at that job. Copying an error leaves out the request and the shopper's session.
  *Files* shows BM's folders (Impex, Temp, Static, Cartridges, Logs and what else you may see) as
  folders. Look into a file, download it with one click, or drop files on a folder to upload
  them. Before anything is sent you see the list, with the files that would replace one marked,
  and *Undo* puts back what was there.

  ![The errors from all log files in one list](store/screenshot-4-logs.png)

- **Product images**: the online products of your site as pictures, with the ones that have
  no image, only one, or a file that isn't on the server a click away. Open a product to
  download its images, crop, trim, rotate or resize them, replace them, drop in new ones, or put
  them in another order. Your changes wait until you press *Save to BM*; it then does what
  BM's own image manager does, with your rights, and *Undo* puts the old images back while the
  product is open. The arrow on a product downloads all its images; *Download* at the top gets
  those of every product, or of the ones you've filtered, as a ZIP with a folder for each.
  The *Image pool* is for new images of many products: drop files or whole folders in, and those
  with a product ID in their name find their product. Drag the others to theirs, then save them
  all in one go. Open it from Ctrl+K.

  ![Products with no image or a missing file stand out](store/screenshot-5-images.png)

- **Category map** (new, still being tried out): a catalog's categories drawn as a map. Press
  one to see its products as pictures; press a product and every category it's in lights up.
  Drag a category to another place, and products to another category or into another order,
  paste a list of product IDs, or start a new category. It also shows which categories are
  offline, hidden by an offline parent or empty, and which online products are in no category
  at all. Everything waits until you press *Save to BM*, which first looks whether somebody
  else changed the same categories, and *Undo* puts it back. If BM doesn't let you save there,
  the same changes can be downloaded as a file for BM's catalog import.
- **Pages** (new, still being tried out): your Page Designer pages as small pictures of what's
  on them, so you recognise them without opening each one. Search the words on them, and find
  those that are offline, over, nearly the same as another one, empty, or not linked from
  anywhere. A picture, content block or content asset shows which pages it's on. It reads the
  newest library export in Impex, or a file from your computer, and changes nothing. *Download
  as list* gives you a list to tidy up with your team.
- **Campaign calendar** (new, still being tried out): campaigns, promotions and content slots
  as bars on one calendar, in the site's time zone. See what runs now, what ends or starts in the
  next two weeks, what has no end, and days on which no promotion runs. Press a promotion
  to see why it doesn't run (switched off, in no campaign, its campaign is over or starts later, its own
  dates never meet the campaign's), who gets it, and which promotions it can't be combined
  with. Press a day to see only what runs then. It changes nothing.
- **Translations** (new, still being tried out): which products, categories and promotions have no
  text in a language. A text in *de* counts for *de-AT* too, as on the storefront.
  *List to translate* downloads what's missing for Excel or a translator. *Read translated list*
  takes it back, leaves out what would break something (changed HTML, an original that isn't the
  same any more) and gives you a file for BM's catalog import. Nothing is in BM until you import
  that file. Variants aren't listed, and promotions only have the list.

- **Export**: two things BM only exports with a detour.
  *Metadata*: tick the attributes you need, across object types, or a whole system or custom
  object type, and get one XML file for BM's import. The last changed ones are on top. The
  attribute groups they're in come along complete, because an import replaces a group with what's
  in the file. If a group lists attributes that aren't in your file, it says so and adds them
  with a click. Show only system or only custom object types, and filter by group, by kind of
  value or by when it changed. Open it from an object type's page, *Import & Export* or Ctrl+K.
  *Orders*: a button above the list on the *Orders* screen exports everything you searched for, or
  the orders you ticked, as BM's order XML, and an order's own page has one too. BM's own
  export writes the file, without changing the orders' export status or the inventory.
- **Clocks**: BM doesn't say which time zone its dates are in. The instance
  name in BM's header shows the time there; click it for every zone and a
  converter. Under a campaign's start and end fields you see the same moment
  in your time. Job and order lists show your time under each date.
- **Quick preview**: see a content asset's HTML with your site's own
  stylesheet and images, at desktop, tablet and phone width, before saving.
  JSON in text boxes is checked.
- **Privacy blur**: hides customer data and keys while you share your screen.
  It goes by BM's labels ("Phone:", "Email"), and you can click any value to
  blur or show it. What it hides (names, email and phone, addresses, passwords) is set right on
  its tile.

| Shortcut | |
| --- | --- |
| Ctrl+K | Search everything |
| Ctrl+J | Logs, jobs and files |
| Alt+Shift+F | Find a field |
| Alt+Shift+I | Product images |
| Alt+Shift+C | Category map |
| Alt+Shift+P | Pages |
| Alt+Shift+K | Campaign calendar |
| Alt+Shift+T | Translations |
| Alt+Shift+E | Export |
| Alt+Shift+H | Clocks |
| Alt+Shift+B | Privacy blur on or off |
| Alt+Shift+D | Dark mode on or off |

On a Mac it's ⌘K, ⌘J and ⌥⇧ with the letter. A shortcut does nothing while its tool is off.

It works alongside **Demandware With Ease**, including its smart search.

## Install

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/sfcc-bm-themer/bmhchmgoahnmgadlghdjcegnipgcemla)** (recommended: updates install automatically).

**From a release (manual install, any Chromium browser: Chrome, Edge, Brave, Arc):**

1. Download `sfcc-bm-themer-<version>.zip` from the
   [latest release](https://github.com/Yashjadeja7/SFCC-BM-themer/releases/latest) and unzip
   it to a folder you will keep (Chrome loads the extension from there).
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped folder.
4. Pin **SFCC BM Companion** from the puzzle-piece menu.

Use one copy at a time: if you also have the Chrome Web Store version, turn that one off.

**From source:** clone this repository and *Load unpacked* the repository folder. There is
no build step and no dependencies.

To update a manual install, replace the folder's files and click the reload icon on the
extension's card in `chrome://extensions`. Your settings are kept.

## Usage

Open a Business Manager tab, click the toolbar icon, and choose **Tools and a theme** or
**Tools only, keep BM's look**. Changes apply live and save automatically.

| Where | What it does |
| --- | --- |
| **Home** | The search, *BM's own* look, *Light*, *Dark* or *Auto*, *Privacy blur* with what it hides, *Logs*, *Images*, *Export* and *Smooth page changes*. A tool that's off is an outline; press it to use it. |
| **Theme** | The look and the themes. The pencil and the bin next to the theme you're using edit and delete it; *New* makes one. *Fix a page that's hard to read* has *Scan page*, *Pick element* and *Auto-fix contrast* (off by default). *Share* gives you your own themes as a code. |
| **Tools** | Every tool with its switch, and its shortcut if it has one. Press one for what it does and its options. *Search everything* and *Find a field* are on, the others are off until you open them or switch them on. |
| **Settings** | A switch that turns everything off at once, your Business Managers, *When BM changes* with *Rule updates* (off by default), and *Open in a tab*, where all four pages are side by side. |

Swipe between the pages, drag with the mouse, or press a name.

## Supported sites

The extension can run on `*.commercecloud.salesforce.com` and `*.demandware.net`, but it
only changes the domains you add in the popup. It needs Chrome 105 or later.

## How it works

Business Manager uses the Salesforce Lightning Design System 2, which exposes its colours as
CSS custom properties. The extension injects one `<style>` element that overrides those
tokens, plus fallbacks for the legacy screens. Page changes use Chrome's cross-document view
transitions.

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (MV3) |
| `shared.js` | Colour maths, presets and the CSS generator, shared by page and popup |
| `content.js` | Injects and updates the theme in every frame; page scan and element picker |
| `background.js` | Adds the theme to BM tabs that were already open when the extension was installed or updated |
| `labs/` | The tools: one file each, `core.js` starts and stops them and has the shortcuts, `api.js` is how they talk to BM, and `lib.js` holds the list of places in BM they use (`BM_PARTS`) |
| `popup.html` / `.css` / `.js`, `popup-theme.js`, `popup-labs.js` | The popup: its pages and Settings, themes and the theme editor, Home and Tools |
| `icons/` | The logo (`icon.svg`, `icon-small.svg` for 16 pixels) and the PNGs made from it |
| `rules/` | The optional shared rule pack and how to contribute to it |
| `test/` | Tests for the logic (`node --test`) |
| `store/` | Chrome Web Store listing text and images |

Saved fixes and downloaded rules are data (a selector, a property and a theme colour name),
never raw CSS, so a rule can't load anything or change other properties.

## Privacy

Everything runs locally. Settings are stored in `chrome.storage.local`, and a copy of the
current domain's theme CSS is cached in that BM site's `localStorage` so the first frame is
already themed. The search, the logs, the images, the category map, the pages, the campaign calendar, the translations, the export and Clocks talk to the BM you're signed in to, and nothing else. The only
other network request is the optional rule-update download (off by default), which sends nothing. Full details in [PRIVACY.md](PRIVACY.md).

## Contributing

`node --test` runs the tests for the logic behind the tools and the settings (Node
20 or later, nothing to install). What we know about how Business Manager
behaves is in [docs/bm-notes.md](docs/bm-notes.md). AI agents: start with
[AGENTS.md](AGENTS.md).

Bug reports, broken-screen reports and pull requests are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md). A screen that's hard to read, or a tool that stopped finding its place, can often be fixed for
everyone with a one-line entry in [`rules/rules.json`](rules/README.md), without a new release.

## Support the project

SFCC BM Companion is free and open source. If it saves you time, you can help by starring the
repository, reporting screens that look wrong, or telling other SFCC developers about it.

## Changelog and releases

See [CHANGELOG.md](CHANGELOG.md) for what changed in each version. Every version is
available as a zip on the [Releases](https://github.com/Yashjadeja7/SFCC-BM-themer/releases)
page.

## License

[MIT](LICENSE)
