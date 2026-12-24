# Make a tool for SFCC BM Companion

SFCC BM Companion is a Chrome extension for Salesforce B2C Commerce Business Manager (BM). Anybody
can make a tool for it: **one JavaScript file** that reads something from BM and shows the answer as
a table. No build step, no libraries, no set-up.

This page has everything you need. If you are an AI: write the whole file, and nothing that isn't
described here.

**To use a tool:** switch on *Your own tools* in the popup, open it on a BM page (`Alt+Shift+O`),
then drop the file in or copy the code and paste it. Change the file and bring it again to replace it.

## An example

```js
tool({
  id: "empty-categories",
  name: "Empty categories",
  about: "Finds categories that are online but have no products of their own.",
  reads: ["categories", "sites"],
  ask: [
    { id: "word", label: "Only categories with this in the name", kind: "text", hint: "Leave it empty for all of them." }
  ],

  async run(bm, answers) {
    const site = await bm.get(["sites", bm.site]);
    const catalog = site.site_catalog_id;
    const all = await bm.all("category_search", {
      query: { term_query: { fields: ["catalog_id"], operator: "is", values: [catalog] } },
      select: "(total,hits.(id,name,online))"
    });
    const word = answers.word.trim().toLowerCase();
    const online = all.filter((c) => c.online && bm.text(c.name).toLowerCase().includes(word));

    const rows = [];
    for (const c of online) {
      bm.say("Looking into " + bm.text(c.name));
      const inside = await bm.search(["catalogs", catalog, "categories", c.id, "category_product_assignment_search"], { count: 1, select: "(total)" });
      if (!inside.total) rows.push({ id: bm.link("category", c.id, c.id, catalog), name: bm.text(c.name) });
    }
    return {
      note: rows.length + " of " + online.length + " categories are empty.",
      columns: { id: "Category", name: "Name" },
      rows
    };
  }
});
```

## The file

It calls `tool({ … })` once, with:

| | |
| --- | --- |
| `id` | Small letters, digits and hyphens. The same `id` again replaces the tool. |
| `name` | Up to 60 characters, plain words. |
| `about` | What it does, in a sentence or two. The user reads this before adding it. |
| `reads` | What it reads from BM: names from the table below. Anything else is refused. Ask for no more than you use. |
| `ask` | Questions for the user, up to 12. Leave it out and the tool runs as soon as it's opened. |
| `run` | `async run(bm, answers)`: does the work and returns what to show. |
| `by`, `version` | Optional. |

### Questions

`{ id, label, kind, hint, value }`. `value` is what's filled in at first. `answers` has an entry for
each `id`:

| `kind` | The user sees | `answers.<id>` is |
| --- | --- | --- |
| `"text"` | A line of text | A string |
| `"list"` | A box to paste IDs into, one on each line or with commas | An array of strings, no doubles, up to 5,000 |
| `"number"` | A number | A number or `null` |
| `"switch"` | A tick box | `true` or `false` |
| `"choice"` | A list to choose from: `options: ["a", ["b", "Shown as B"]]` | One of the options' values |

## Reading from BM

Tools read through BM's own [OCAPI Data API](https://developer.salesforce.com/docs/commerce/b2c-commerce/references/ocapi-data-api).
Addresses start after `data/v…/`.

- `await bm.get(address, parameters)` reads one thing. `null` when BM doesn't have it.
  Parameters: `select`, `expand`, `start`, `count`, `levels`, `locale`.
- `await bm.search(address, body)` searches. Gives `{ total, hits: […] }`.
  In the body: `query`, `select`, `expand`, `start`, `count`, `sorts`.
- `await bm.all(address, body, most)` gives all hits of a search as one array, up to `most` (2,000 when you
  leave it out, 20,000 at the most).

Write an address as a list, `["products", id]`, when a part comes from data: IDs can have a `/` in them.

| In `reads` | `bm.get` | `bm.search` and `bm.all` |
| --- | --- | --- |
| `products` | `products/{id}` | `product_search` |
| `categories` | `catalogs`, `catalogs/{id}`, `catalogs/{id}/categories/{id}` | `category_search`, `catalogs/{id}/category_search`, `catalogs/{id}/categories/{id}/category_product_assignment_search` |
| `stock` | `inventory_lists`, `inventory_lists/{id}/product_inventory_records/{product}` | `inventory_list_search` |
| `promotions` | `sites/{site}/campaigns/{id}`, `sites/{site}/promotions/{id}` | `sites/{site}/campaign_search`, `…/promotion_search`, `…/promotion_campaign_assignment_search`, `…/slot_configuration_search`, `…/slot_configuration_campaign_assignment_search` |
| `coupons` | `sites/{site}/coupons/{id}` | `sites/{site}/coupon_search` |
| `content` | `libraries/{id}/content/{id}`, `libraries/{id}/folders/{id}`, `libraries/{id}/folders/{id}/content`. A site's own library is called like the site | |
| `groups` | `sites/{site}/customer_groups/{id}` | `sites/{site}/customer_group_search` |
| `sources` | `sites/{site}/source_code_groups/{id}` | `sites/{site}/source_code_group_search` |
| `stores` | `sites/{site}/stores/{id}` | `sites/{site}/store_search` |
| `sites` | `sites`, `sites/{id}` | |
| `attributes` | `system_object_definitions/{type}/attribute_definitions`, `…/attribute_groups`, the same for `custom_object_definitions` | `system_object_definitions/{type}/attribute_definition_search` |

**Go easy on BM.** Each request takes about 0.3 seconds. At most three run at once and 500 in one run, and
one gives 200 things at the most. So search for many things at once (`one_of`) instead of reading them one by
one, and ask for only the fields you use with `select`:
`"(total,hits.(id,name,online_flag,image_groups.(**)))"`. A field that holds a list or an object with parts needs
`.(**)` or its own list of fields. Leave `select` out and you get every field, which is slow for many.

**Good to know**

- What a site can have for itself comes as `{ default: true, "default@RefArch": false }`: use `bm.here(value)`.
  That goes for a product's `online_flag`, `searchable`, `valid_from` and `valid_to`.
- Texts come for each language: use `bm.text(value)`. It also leaves out HTML.
- `product_search` gives pictures and categories only with `expand: ["images", "categories"]`.
- A variation has no categories of its own, and a search doesn't say which product it belongs to:
  `products/{id}` with `expand: "all"` has `master.master_id`.
- Several IDs at once: `{ query: { term_query: { fields: ["id"], operator: "one_of", values: ids.slice(0, 100) } }, count: 200 }`.
- BM decides what the user may read. When it refuses, `bm.get` and the others throw an error with a `status`
  (403). Say so in the result. Never show "none" for something you couldn't read.

## What `run` returns

A text, or a table:

```js
return {
  note: "3 of 40 products have no picture.",        // above the table
  columns: { id: "Product", why: "What's missing" }, // up to 12
  rows: [{ id: bm.link("product", "P1"), why: ["No picture", "Offline"] }],   // up to 5,000
  group: "why"                                       // optional: the column to choose from above the table
};
```

Users can already sort, search in the rows, copy the IDs of the first column with links, and download
it all for Excel. Don't build that.

A cell can be a text, a number, `true` or `false`, a list of texts, or one of these:

- `bm.link(kind, id, text, catalog)` opens it in BM. Kinds: `product`, `category` (needs its `catalog`), `catalog`,
  `promotion`, `campaign`, `coupon`, `content`, `group`, `source`, `store`.
- `bm.when(date)` shows a date in the user's own time.
- `bm.bad(cell)`, `bm.good(cell)`, `bm.quiet(cell)` set its tone. Use them for what needs attention, not for everything.

## Also there

- `bm.site` is the ID of the site the user is on, `bm.siteName` its name, `bm.production` is `true` on Production.
- `bm.say("Reading the categories")` tells the user what's going on.

## What a tool can't do

It runs in a sealed box, away from BM's page. There's no page (`document`), no `fetch`, no storage, no `import`, and no
way to send anything anywhere. It can't change anything in BM. It never gets customers, orders, BM's users,
site preferences or jobs, because those can hold personal data and keys. It can't change how BM's
own screens look. If that's what you need, say so instead of writing a tool that won't work.

## Writing for the user

Short, plain words about their task: "In no category", not "category assignment missing". Show what
needs attention, not everything that was read, and say in `note` what was looked at and what wasn't.

## Share it with everybody

1. Put the file in the folder `tools/`, called like its `id`: `tools/empty-categories.js`.
2. Add its name to `tools/index.json`.
3. Run `node --test` and open a pull request. Say what it's for and what you tried it on.

A person reads the code before it's taken in. Use invented names in examples (`RefArch`, `SUMMER20`), never
those of a real shop, its products or its people. After that it comes with the next version, for everybody to add.
