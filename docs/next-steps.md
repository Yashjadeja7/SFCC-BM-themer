# Next steps

What's still open for the unreleased work, in the order that makes sense. Tick things off
here, and write what you learn about BM in [bm-notes.md](bm-notes.md).

Everything below was only tried on a made-up BM. Use a sandbox.

## 1. Merge

- [ ] [Pull request 2](https://github.com/Yashjadeja7/SFCC-BM-themer/pull/2), the fixes from the
      code review. Pull request 3 includes it, so merge it first.
- [ ] [Pull request 3](https://github.com/Yashjadeja7/SFCC-BM-themer/pull/3), after the checks in 2.

## 2. Check on a sandbox

Load the extension unpacked, switch the new tools on in the popup (*Tools*), refresh the BM tab.

**Search**
- [ ] *custom preference wishlist* and Tab searches the site preferences for *wishlist*.
- [ ] *custom* and Tab lists the site preferences, not the menu.

**Product images** (Alt+Shift+I)
- [ ] The second time it opens at once, also on another page. *Read again* reads it anew.
- [ ] Saving still works after the list came from memory, and so does *Undo*. Use a made-up product.

**Category map** (Alt+Shift+C)
- [ ] Move a made-up category and a made-up product, *Save to BM*, look in BM, then *Undo*.
- [ ] Saving stops when somebody else changed the same category meanwhile.

**Pages** (Alt+Shift+P)
- [ ] It finds the newest library export in Impex, and reads one from your computer.

**Campaign calendar** (Alt+Shift+K)
- [ ] BM lets a normal user read campaigns, promotions, slots and which are in which campaign.
- [ ] The dates are the same as in BM, in the site's time zone.
- [ ] For a promotion that isn't running, the reason is right.

**Translations** (Alt+Shift+T)
- [ ] BM gives the site's languages, and the texts in all of them.
- [ ] A list goes out to Excel and comes back.
- [ ] The file imports as a catalog in the mode *Merge*, and the other languages are still there.

## 3. Decide

- [ ] The search experiment, on the branch `claude/fervent-bell-ozfais-search`: questions
      (*campaigns ending this week*), what a thing is connected to, and words inside pages. It has
      everything from pull request 3 too. Keep it (open a pull request) or delete the branch.
- [ ] Which of the new tools merchandisers really use. The others can go.

## 4. Release

- [ ] Take "new, still being tried out" out of the README for what works.
- [ ] Set the version in `manifest.json`, and give *Unreleased* in the changelog that number.
- [ ] New screenshots and text for the store, if the tools stay.

## Ideas, not started

- Translations of content assets and Page Designer pages.
- An import file for translated promotions. A promotion's file may need more than its texts.
- Page Designer pages on the campaign calendar, next to the campaigns they belong to.
