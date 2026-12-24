# Next steps

What's still open for the unreleased work, in the order that makes sense. Tick things off
here, and write what you learn about BM in [bm-notes.md](bm-notes.md).

What's ticked was seen on a real BM (26.10), looking only: nothing was saved there. The rest was only
tried on a made-up one. Use a sandbox.

## 1. Merge

- [ ] The branch `combine-night-work` has everything: the product export, pull requests
      [2](https://github.com/Yashjadeja7/SFCC-BM-themer/pull/2) and
      [3](https://github.com/Yashjadeja7/SFCC-BM-themer/pull/3), the connections and the site
      preferences. Merge that one and close the two.

## 2. Check on a sandbox

Load the extension unpacked, switch the new tools on in the popup (*Tools*), refresh the BM tab.

**Search**
- [x] *custom preference wishlist* and Tab searches the site preferences for *wishlist*.
- [ ] *custom* and Tab lists the site preferences, not the menu.
- [x] *order* and Tab stays in the menu, also while the lists are still arriving.
- [x] → shows what a campaign, coupon, product and category are connected to.
- [x] BM gives the values of a site preference on all sites (it was a 500 for every one with a value).
- [x] → on a site preference shows its value on every site, and a key or password stays covered.
- [ ] → on a site preference (switched on in the search's settings): save one site, look in BM, *Undo*.
      BM must leave the sites alone that weren't sent, and take `null` for "back to the default".

**Code** (Alt+Shift+S). All of it was only tried on a made-up BM, also one with 1,500 files.
- [ ] It opens: BM lists the versions, says which is active, gives the site's cartridge path and the files. How long
      does the list take on a big code base?
- [ ] *Page*, with the address of a real page: the steps, cartridges and template are right.
- [ ] Two versions compared; a tick and a note are there again after closing the tab.
- [ ] *Keep copies on this computer*: upload a file, press *Read the list again*, and it says one file changed.
- [ ] *Save the code to your computer* offers *Choose a folder*, not only the ZIP. Saving again writes only what changed.
- [ ] Without rights to `Cartridges` it says so.

**Logs** (Ctrl+J)
- [ ] The lines of code at an error are the right ones. *New since … went live* has the time of the last release.
- [ ] *Quotas* reads BM's quota logs.

**Clocks**, **Export**
- [ ] A line of a log pasted into *Clocks*, then *Errors at that time*.
- [ ] *Compare with another BM*, after opening *Export* on both.

**Product images** (Alt+Shift+I)
- [x] The second time it opens at once on the same page.
- [ ] It does on another page too. *Read again* reads it anew.
- [ ] Saving still works after the list came from memory, and so does *Undo*. Use a made-up product.

**Category map** (Alt+Shift+C)
- [x] It opens with a few hundred categories, their products and pictures, and *Products in no category*.
- [ ] Move a made-up category and a made-up product, *Save to BM*, look in BM, then *Undo*.
- [ ] Saving stops when somebody else changed the same category meanwhile.

**Campaign calendar** (Alt+Shift+K)
- [x] BM lets a user with rights to them read campaigns, promotions, slots and which are in which campaign.
- [ ] The dates are the same as in BM, in the site's time zone.
- [ ] For a promotion that isn't running, the reason is right.

**Your own tools** (Alt+Shift+O)
- [x] The sealed box, tried in a Chrome of its own with a made-up BM: a tool that tried fetch, XHR, WebSocket, WebRTC, fonts,
      scripts from elsewhere, workers of its own, BM's page, storage and other people's data got nothing out and nothing in.
- [x] BM answers what *Ready for the site?* asks, and the addresses in the guide exist. Not tried: one inventory record,
      one content asset.
- [x] The box starts on a real BM page, and a tool can be added, run, and its links open the product.
- [x] *Ready for the site?*: online, hidden from search and the categories are the same as on BM's product pages, for
      seven products. Not compared: dates, pictures and descriptions.
- [ ] A tool that came with the extension shows its new questions after an update (tried on the made-up BM only).
- [ ] Give the guide to an AI, ask for a tool, and paste what it wrote.

## 3. Decide

- [x] Out: *Translations* (it needs sites with more than one language) and questions in the search
      (*campaigns ending this week*), not useful enough. They're only on the old branch
      `claude/fervent-bell-ozfais-search`.
- [x] Parked: *Pages*, on the branch `parked/pages`. It needs a library export in Impex.
- [ ] *Campaign calendar*: on its own, or as a part of *Promotions* (below).

## 4. Release

- [ ] Take "new, still being tried out" out of the README for what works.
- [ ] Set the version in `manifest.json`, and give *Unreleased* in the changelog that number.
- [ ] New screenshots and text for the store, if the tools stay.
- [ ] The store asks about code that isn't in the package. *Your own tools* runs what the user adds, only in a sandboxed page,
      which its [rules](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements) allow: say so there.

## Proposals

Nothing of this is built.

**Your own tools, the next step: saving.** Built is a tool that only reads. To let one change something:
- A tool never changes anything itself. It hands over what it wants to change, our window shows it row by row, you
  press Save, and there's a check for changes by others and Undo, like in our own tools.
- Start with one kind of change that's easy to undo, such as a product's *online*, with a limit on how many at once.
- On Production a tool that can save is off until you allow it there.
- Orders by number in the search, or as a tool, would need customer data to stay out: only the number, the date
  and the state.

**Doing the work in one place** instead of adding tools:

**Products**, one window for *Product images*, *Category map* and the product part of *Export*. All
three read the same product list from BM, each for itself, and none knows what you picked in another.
1. Hand over first: ticked products in *Product images* or a category go to *Export*, and a product in
   the map opens its images. Little work, and most of the use.
2. Then one window: categories on the left, products in the middle, the product on the right with its
   images and categories. Tick products once, then move, export or add images. One list from BM.
3. More that fits there: online or offline for the ticked products, products without a price or
   stock, a list of IDs pasted once for everything.

*Theme*, *Search* and *Logs* stay on their own: they aren't about products.

**Promotions**, instead of *Campaign calendar*.
1. A list with what needs attention first: not running and why, ends this week, no end date, a
   coupon that's off. Press one for its campaigns, coupons, customer groups and what it can't be
   combined with. The calendar is one way to look at it.
2. Then changing: on and off, dates, which campaign, for several at once, with Save, a check for
   changes by others, and Undo. BM's API allows it (see bm-notes). The discount itself stays
   in BM's own form.
3. Most useful on Production, so that needs an extra look before each save.

## Ideas, not started

- *Code*: read a Git repository's folder too and compare it with what's on the BM. Reviews shared as a file.
- The log as it's written (live), site preferences compared between two BMs, and why a product has the price it has.
- *Pages* again, from the branch `parked/pages`, and those pages next to the campaigns they belong to.
