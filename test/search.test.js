/* Tests for Search everything (labs/search-lib.js). No browser, no
   dependencies: node --test
   Menu entries, API answers and addresses are in the shapes BM uses. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const window = {};
const ctx = vm.createContext({ window, console });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs/search-lib.js"), "utf8"), ctx, { filename: "search-lib.js" });
const S = window.SFCCLABS.search;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a === undefined ? null : a)), b, m);

const entry = (app, section, name, id, pipe) => ({
  external: false, canonicalAppId: "__bm_" + app, canonicalAppDisplayName: app === "admin" ? "Administration" : "Merchant Tools",
  canonicalSectionDisplayName: section, name, id, url: "/on/demandware.store/Sites-Site/default%3bapp%3d__bm_" + app + "/" + pipe + "?SelectedMenuItem=" + id + "&csrf_token=SECRET"
});
const MENU = S.menuItems([
  entry("merchant", "Online Marketing", "Promotions", "marketing_promotions", "ViewApplication-BM"),
  entry("merchant", "Online Marketing", "Campaigns", "marketing_campaigns", "ViewApplication-BM"),
  entry("merchant", "Online Marketing", "Coupons", "marketing_coupons", "ViewApplication-BM"),
  entry("merchant", "Site Preferences", "Coupon Preferences", "site-prefs_couponprefs", "ViewCouponPreferences_52-Start"),
  entry("merchant", "Site Preferences", "Pricing and Promotion Preferences", "site-prefs_promotionprefs", "ViewPromotionPreferences_52-Start"),
  entry("merchant", "Products and Catalogs", "Price Books", "prod-cat_pricebooks", "ViewPriceBookList_52-ListAll"),
  entry("merchant", "Products and Catalogs", "Products", "prod-cat_products", "ViewProductList_52-List"),
  entry("merchant", "Content", "Content Assets", "library_content", "ViewLibraryContentList_52-Start"),
  entry("merchant", "Customers", "Customer Groups", "customers_groups", "ViewApplication-BM"),
  entry("merchant", "Search", "Search Indexes", "search_indexes", "ViewSearchIndexList_52-Start"),
  entry("merchant", "Search", "Search Preferences", "search_preferences", "ViewSearchPreferences-Start"),
  entry("merchant", "Site Preferences", "Search Preferences", "site-prefs_search", "ViewSearchPreferences-Start"),
  entry("merchant", "Site Preferences", "Sequence Numbers", "site-prefs_seriesnumbers", "ViewSeriesNumbers_52-Start"),
  entry("admin", "Global Preferences", "Sequence Numbers", "global-prefs_orders_seriesnumbers", "ViewGlobalSequenceNumbers-Start"),
  entry("admin", "Operations", "Jobs", "jobschedules", "ViewApplication-BM"),
  entry("admin", "Operations", "Jobs (Deprecated)", "operations_jobschedules", "SMCScheduler-DisplayAll"),
  entry("admin", "Site Development", "Open Commerce API Settings", "wapi_settings", "ViewWapiSettings-Start"),
  entry("admin", "Site Development", "Code Deployment", "studio_code_deployment", "ViewCodeDeployment-Start")
]);
const ALL = MENU.concat(S.commandItems(MENU),
  S.siteItems([{ id: "RefArch", displayName: "Reference" }, { id: "RefArchGlobal", displayName: "Reference Global" }], "RefArch"),
  S.prefItems([{ id: "Acmepay", display_name: { default: "Acmepay Payments" }, attribute_definitions: [{ id: "acmepayEnabled", display_name: { default: "Enable Acmepay" } }, { id: "maxTilesPLP" }] }]),
  S.fieldItems("Product", "Product", [{ id: "stickerColor1", display_name: { default: "Sticker Color 1" } }]),
  [{ id: "summer-sale", name: { default: "Summer Sale 20%" }, enabled: true }, { id: "old-sale", name: { default: "Old Sale" }, enabled: false }].map((h) => S.record("promo", h)),
  [S.record("coupon", { coupon_id: "SUMMER20", enabled: true }), S.record("product", { id: "2551870", name: { default: "Travel Mug" } })]);
const first = (q, o) => { const r = S.find(ALL, q, Object.assign({ app: "merchant" }, o)).flat[0]; return r && r.k + ":" + r.id; };

test("finds a menu entry by name, start of a name, initials, other words and with a typo", () => {
  assert.equal(first("promotions"), "menu:marketing_promotions");
  assert.equal(first("promo"), "menu:marketing_promotions");
  assert.equal(first("cg"), "menu:customers_groups");
  assert.equal(first("ocapi"), "menu:wapi_settings");
  assert.equal(first("reindex"), "menu:search_indexes");
  assert.equal(first("campiagns"), "menu:marketing_campaigns");
  assert.equal(first("go to the price books"), "menu:prod-cat_pricebooks");
  assert.equal(first("zzzz"), undefined);
});

test("doesn't have to be spelled right, or be BM's word for it", () => {
  assert.equal(first("custmer gruops"), "menu:customers_groups");
  assert.equal(first("contnet asets"), "menu:library_content");
  assert.equal(first("promosions"), "menu:marketing_promotions");
  assert.equal(first("sequnce numbrs"), "menu:site-prefs_seriesnumbers");
  assert.equal(first("vouchers"), "menu:marketing_coupons");
  assert.equal(first("shopper segments"), "menu:customers_groups");
  assert.equal(first("acmepay setting"), undefined, "every word has to mean something");
  assert.equal(first("sticker colour"), "field:stickerColor1");
  assert.equal(first("create new prmotion"), "cmd:new-promotion");
  assert.equal(first("new voucher"), "cmd:new-coupon");
  assert.equal(first("jib"), undefined, "short words aren't stretched into others");
});

test("the application you're in comes first", () => {
  assert.equal(first("sequence numbers"), "menu:site-prefs_seriesnumbers");
  assert.equal(first("sequence numbers", { app: "admin" }), "menu:global-prefs_orders_seriesnumbers");
  eq(S.find(ALL, "sequence", { app: "admin" }).sections.map((s) => s.name), ["Administration", "Merchant Tools"]);
  assert.equal(first("jobs"), "menu:jobschedules", "not the deprecated one, and from the other application");
});

test("commands: the text after the noun goes into the form", () => {
  const t = (q, id, scoped) => S.commandText(q, id, scoped);
  assert.equal(t("create new promotion Summer Sale", "new-promotion"), "Summer Sale");
  assert.equal(t("create a new promotoin summer sale 20%", "new-promotion"), "summer sale 20%");
  assert.equal(t("new promo called \"Offer 20\"", "new-promotion"), "Offer 20");
  assert.equal(t("new promotion offer 20", "new-promotion"), "offer 20");
  assert.equal(t("new promotion", "new-promotion"), "");
  assert.equal(t("promotion summer", "new-promotion"), "", "a search, not a command");
  assert.equal(t("promotion summer", "new-promotion", true), "summer", "only commands are searched");
  assert.equal(t("add coupon code SUMMER20", "new-coupon"), "SUMMER20");
  assert.equal(t("new price book winter-2027", "new-price-book"), "winter-2027");
  assert.equal(t("new pricebook winter", "new-price-book"), "winter");
  assert.equal(t("new content footer-links", "new-content"), "footer-links");
  assert.equal(t("new customer group VIP", "new-customer-group"), "VIP");
  assert.equal(t("new A/B test hero", "new-ab-test"), "hero");
  assert.equal(t("new ab test hero", "new-ab-test"), "hero");
  assert.equal(t("new redirect /old-page", "new-url-redirect"), "/old-page");
  assert.equal(t("new customer Jane", "new-customer"), "", "a person's name isn't carried");
});

test("commands: create something, whatever follows", () => {
  assert.equal(first("create new promotion"), "cmd:new-promotion");
  assert.equal(first("create new promotion summer sale 2027"), "cmd:new-promotion");
  assert.equal(first("new coupon"), "cmd:new-coupon");
  assert.equal(first("add a price book"), "cmd:new-price-book");
  assert.equal(first("make content"), "cmd:new-content");
  assert.equal(first("new customer group"), "cmd:new-customer-group");
  assert.equal(first("new"), "cmd:new-promotion");
  assert.equal(first("coupon"), "menu:marketing_coupons", "without a verb it's the list");
  assert.ok(!S.commandItems(MENU).some((c) => c.id === "new-store"), "no Stores in the menu, no command");
});

test("finds records, preferences, attributes and sites", () => {
  assert.equal(first("acmepay"), "pref:acmepayEnabled");
  assert.equal(first("max tiles"), "pref:maxTilesPLP");
  assert.equal(first("acmepayEnabled"), "pref:acmepayEnabled");
  assert.equal(first("stickerColor1"), "field:stickerColor1");
  assert.equal(first("2551870"), "product:2551870");
  assert.equal(first("summer sale"), "promo:summer-sale");
  assert.equal(first("summer20"), "coupon:SUMMER20", "an exact ID wins");
  assert.equal(first("switch to global"), "site:RefArchGlobal");
});

test("one kind at a time", () => {
  eq(S.readScope("pref: acmepay"), { k: "pref", rest: "acmepay" });
  eq(S.readScope("Content assets:home"), { k: "content", rest: "home" });
  assert.equal(S.readScope("https://x"), null);
  assert.equal(S.tabScope("pref"), "pref");
  assert.equal(S.tabScope("acmepay"), "");
  eq(S.find(ALL, "e", { scope: "pref" }).flat.map((x) => x.k), ["pref"]);
  assert.equal(S.find(ALL, "", { scope: "pref" }).flat.length, 2, "nothing typed: all of them");
  assert.equal(S.find(ALL, "", {}).flat.length, 0);
});

test("a kind can be named with a typing slip, another word or its start", () => {
  const named = (l, k) => l.forEach((q) => assert.equal(S.tabScope(q), k, q));
  named(["attributes", "aatributes", "atribute", "attrib", "all attributes", "custom atributes", "properties"], "field");
  named(["voucher", "vouchers", "vouchr", "cupons"], "coupon");
  named(["discounts", "promtions", "offers"], "promo");
  named(["settings", "prefrences", "site prefernces"], "pref");
  named(["segments", "customer gruops"], "group");
  named(["source code grups"], "source");
  named(["size", "sale", "summer", "price", "customer", "country", "create new promotion", "job import", "the", ""], "");
  S.KINDS.forEach((x) => x.as.concat(x.name).forEach((n) => assert.equal(S.tabScope(n, 1), x.k, n)));
  eq(S.readScope("aatributes: color"), { k: "field", rest: "color" });
  eq(S.readScope("voucher: summer"), { k: "coupon", rest: "summer" });
  assert.equal(S.readScope("size: L"), null);
});

test("a word that's found in BM isn't a slip for a kind", () => {
  const stone = [S.record("product", { id: "p1", name: { default: "Stone Washed Tee" } })];
  const tab = (list, q) => S.tabScope(q, Math.max(0, ...S.find(list, q, {}).sections.map((s) => s.fit)));
  assert.equal(tab([], "stone"), "store");
  assert.equal(tab(stone, "stone"), "", "Tab stays with the kind of the result");
  assert.equal(tab(ALL, "promotions"), "promo", "the name itself always counts");
});

test("another word for it can have a typing slip too", () => {
  const list = [S.record("campaign", { campaign_id: "c1", description: { default: "x" } }), S.record("promo", { id: "p1", name: { default: "Coupon days" } })];
  eq(S.find(list, "vouchr", {}).flat.map((x) => x.id), ["p1"]);
  assert.equal(first("new discuont"), "cmd:new-promotion");
  assert.ok(S.find(list, "vouchr", {}).sections[0].fit < 0.75, "a guess");
});

test("all of a kind, from A to Z, as many as asked for", () => {
  const many = S.fieldItems("Product", "Product", Array.from({ length: 150 }, (_, i) => ({ id: "f" + (150 - i), display_name: { default: "Field " + (150 - i) } })));
  const get = (per) => S.find(many, "", { scope: "field", per }).sections[0];
  assert.equal(get().items.length, 60);
  assert.equal(get().total, 150);
  eq(get().items.slice(0, 3).map((x) => x.t), ["Field 1", "Field 2", "Field 3"]);
  assert.equal(get(240).items.length, 150);
  eq(get(120).items.slice(0, 60).map((x) => x.id), get().items.map((x) => x.id), "more goes below what was there");
  eq(S.find(ALL, "", { scope: "menu" }).flat.slice(0, 2).map((x) => x.t), ["Promotions", "Campaigns"], "BM's menu keeps its order");
});

test("what you use often moves up, but doesn't beat an exact name", () => {
  const now = 1e12, recent = S.remember(S.remember([], ALL.find((x) => x.id === "site-prefs_couponprefs"), now), ALL.find((x) => x.id === "site-prefs_couponprefs"), now);
  eq(recent.map((r) => [r.id, r.n]), [["site-prefs_couponprefs", 2]]);
  assert.equal(first("coupons", { recent, now }), "menu:marketing_coupons");
  assert.equal(first("preferences", { recent, now }), "menu:site-prefs_couponprefs");
  eq(S.normalizeRecent([{ k: "nope", id: "a", t: "a", at: 1 }, null, { k: "promo", id: "a", t: "A", at: 1, u: "x?csrf_token=1" }]), [{ at: 1, n: 1, k: "promo", id: "a", t: "A" }]);
});

test("addresses, without BM's token", () => {
  const at = (k, o) => S.address(Object.assign({ k }, o)).path;
  assert.equal(at("promo", { id: "20% off & more" }), "BMPromotion-Edit?PromotionID=20%25%20off%20%26%20more");
  assert.equal(at("category", { id: "mens", g: "storefront" }), "VisualMerchandising-BrowseCategory?category=mens&catalog=storefront");
  const screen = (p) => new URL(p, "https://x/").searchParams.get("screen");
  assert.equal(screen(at("coupon", { id: "40% off Sales" })), "coupons#couponeditor!mode!edit!id!40%25%20off%20Sales");
  assert.equal(screen(at("pref", { id: "x", g: "A/B #1!" })), "preference#site_preference_group_attributes!id!" + encodeURIComponent("A//B /#1/!"), "an app's separators have a slash in front");
  eq(S.address({ k: "job", id: "Import", c: "Import", g: "Sites" }).app, "admin");
  assert.equal(S.address({ k: "cmd", id: "new-price-book" }), null, "no address: its button is pressed");
  S.COMMANDS.forEach((c) => assert.ok(!!c.press !== !!(c.go || c.app), c.id));
  assert.ok(!JSON.stringify(ALL).includes("SECRET"), "items don't hold the token");
});

test("BM's answers become items", () => {
  eq(S.record("promo", { id: "old", name: { default: "Old" }, enabled: false }), { k: "promo", id: "old", t: "Old", s: "old", off: true });
  eq(S.record("campaign", { campaign_id: "c1", description: { default: "<b>Hi</b>" }, enabled: true }), { k: "campaign", id: "c1", t: "c1", s: "Hi" });
  eq(S.record("category", { id: "mens", name: { default: "Mens" }, catalog_id: "sf", online: true }), { k: "category", id: "mens", t: "Mens", s: "mens in sf", g: "sf" });
  assert.equal(S.record("promo", {}), null);
  assert.equal(MENU.filter((m) => m.t === "Search Preferences").length, 1, "the same screen in two groups");
});

test("marks what matched", () => {
  eq(S.marks("Customer Groups", "gro cust"), [[0, 4], [9, 12]]);
  eq(S.marks("Jobs", "x"), []);
});

test("lists that arrive while someone is typing are found too", () => {
  // The words of a query are compared with each known word once. Words that
  // come later have to be compared as well.
  const some = [S.record("promo", { id: "zephyr-a", name: { default: "Zephyr early" } })];
  assert.equal(S.find(some, "zephyr quokka", {}).flat.length, 0);
  const more = some.concat(S.record("promo", { id: "q1", name: { default: "Zephyr Quokka days" } }));
  eq(S.find(more, "zephyr quokka", {}).flat.map((x) => x.id), ["q1"]);
  eq(S.find(more, "zephyr quoka", {}).flat.map((x) => x.id), ["q1"], "with a typo");
});

test("preparing ahead changes nothing about the results", () => {
  const make = () => ["Summer sale", "Winter sale", "Sale banner"].map((n, i) => S.record("campaign", { campaign_id: "c" + i, description: { default: n } }));
  const cold = make(), ready = make();
  assert.equal(S.warm(ready, 1000), true);
  const ids = (list) => S.find(list, "sale", {}).flat.map((x) => x.id);
  assert.deepEqual(ids(ready), ids(cold));
});

test("a guess is told from a match", () => {
  // Enter waits for BM's answer when what's there is only a guess.
  const fit = (q) => { const s = S.find(MENU.concat(S.commandItems(MENU)), q, { app: "merchant" }).sections; return s.length ? s[0].fit : 0; };
  ["promotions", "promo", "coupon", "create new promotion", "new coupon"].forEach((q) => assert.ok(fit(q) >= 0.75, q + " " + fit(q)));
  ["motion", "upon", "campagin"].forEach((q) => assert.ok(fit(q) < 0.75, q + " " + fit(q)));
});

test("a preference in several groups is listed once, in the smallest", () => {
  const a = (id) => ({ id, display_name: { default: "Name " + id } });
  const items = S.prefItems([{ id: "Everything", attribute_definitions: [a("one"), a("two"), a("three")] }, { id: "Acmepay", attribute_definitions: [a("two")] }]);
  eq(items.map((x) => [x.id, x.g]).sort(), [["one", "Everything"], ["three", "Everything"], ["two", "Acmepay"]]);
});

test("favourites", () => {
  const coupon = { k: "coupon", id: "SUMMER20", t: "SUMMER20", _: {} }, menu = MENU[0];
  let l = S.toggleFav([], coupon, "RefArch");
  l = S.toggleFav(l, menu, "RefArch");
  eq(l[0], { k: "coupon", id: "SUMMER20", t: "SUMMER20", site: "RefArch" });
  assert.equal(l[1].site, undefined, "a menu entry is the same on every site");
  assert.ok(!JSON.stringify(l).includes("SECRET"));
  assert.equal(S.toggleFav(l, coupon, "RefArchGlobal").length, 3, "the same code on another site is another coupon");
  eq(S.toggleFav(l, coupon, "RefArch").map((x) => x.id), [menu.id]);
  const full = Array.from({ length: 30 }, (_, i) => ({ k: "job", id: "j" + i, t: "j" + i }));
  assert.equal(S.toggleFav(full, coupon, ""), null, "never drops one by itself");
  assert.equal(S.toggleFav(full, full[3], "").length, 29);
  const two = [S.record("campaign", { campaign_id: "sale-a" }), S.record("campaign", { campaign_id: "sale-b" })];
  assert.equal(S.find(two, "sale", { favs: [{ k: "campaign", id: "sale-b", t: "" }] }).flat[0].id, "sale-b");
});

test("late answers go below what is on screen", () => {
  const s = (key, fit) => ({ key, fit }), keys = (l) => Array.from(l, (x) => x.key);
  eq(keys(S.settle([s("category", 1), s("promo", 0.9), s("campaign", 0.9)], ["promo", "campaign"])), ["promo", "campaign", "category"]);
  eq(keys(S.settle([s("product", 1.4), s("menu:merchant", 0.5)], ["menu:merchant"])), ["product", "menu:merchant"], "a guess gives way");
  eq(keys(S.settle([s("product", 1)], [])), ["product"]);
});

test("our own tools can be opened from the search", () => {
  const tools = S.toolItems({ logs: { items: [{ id: "errors", t: "New errors in the logs", w: "exception" }, { id: "files", t: "Files in Impex", w: "webdav export" }] }, images: { items: [{ id: "images", t: "Product images", w: "photo" }] } });
  eq(tools.map((t) => [t.k, t.g, t.id]), [["tool", "logs", "errors"], ["tool", "logs", "files"], ["tool", "images", "images"]]);
  const first = (q) => S.find(tools.concat(MENU), q, { app: "merchant" }).flat.find((x) => x.k === "tool").id;
  eq(["logs", "impex", "webdav", "product images", "photos"].map(first), ["errors", "files", "files", "images", "images"]);
  eq(S.toolItems(undefined), []);
});

/* ---------- learning ---------- */
const DAY = 864e5, item = (id) => ALL.find((x) => x.id === id);
const open = (list, text, id, now, site) => S.learn(list, text, item(id), now, site);

test("the letters you typed bring what you opened with them", () => {
  const now = 1e12, prefs = "site-prefs_couponprefs";
  assert.equal(first("cou", { now }), "menu:" + prefs);
  const once = open([], "cou", "marketing_coupons", now);
  eq(once.map((e) => [e.q, e.id, e.n]), [["cou", "marketing_coupons", 1]]);
  for (const t of ["cou", "co", "Cou", "coup"]) assert.equal(first(t, { now, typed: once }), "menu:marketing_coupons", t);
  assert.equal(first("coupons", { now, typed: open([], "coupons", prefs, now) }), "menu:marketing_coupons", "once doesn't beat the exact name");
  let l = []; for (let i = 0; i < 4; i++) l = open(l, "coupons", prefs, now);
  assert.equal(first("coupons", { now, typed: l }), "menu:" + prefs, "a habit does");
  assert.notEqual(first("s", { now }), "promo:summer-sale");
  assert.equal(first("s", { now, typed: open([], "s", "summer-sale", now) }), "promo:summer-sale", "also from another section");
  assert.equal(first("jobs", { now, typed: l }), first("jobs", { now }), "other letters: as before");
  assert.equal(first("cou", { now, typed: S.unlearn(once, item("marketing_coupons")) }), "menu:" + prefs, "forgotten");
});

test("a new habit wins from an old one", () => {
  const now = 1e12, a = "site-prefs_couponprefs", b = "customers_groups";
  let l = []; for (let i = 0; i < 5; i++) l = open(l, "cu", b, now - 200 * DAY);
  l = open(open(l, "cu", b, now - 200 * DAY), "cu", "studio_code_deployment", now);
  assert.ok(l.find((e) => e.id === b).n > 5);
  const faded = S.learn(l, "cu", item(b), now);
  assert.ok(faded.find((e) => e.id === b).n < 1.2, "old counts fade before the new one is added");
  let many = []; for (let i = 0; i < 230; i++) many = S.learn(many, "word" + String.fromCharCode(97 + i % 26) + i, item(a), now + i);
  assert.equal(many.length, 200, "and there's an end to it");
  eq(S.normalizeTyped([{ q: "a", k: "menu", id: "x", t: "X", n: 1, at: 1, url: "https://x?csrf_token=1" }, { q: "", k: "menu" }, null]), [{ q: "a", at: 1, n: 1, k: "menu", id: "x", t: "X" }]);
});

test("nothing that could be about a person or an order is learned", () => {
  const it = S.record("content", { id: "banner", name: { default: "Banner 10020030" } });
  for (const t of ["jane@example.com", "banner 0004512345", "", "   "]) eq(S.learn([], t, it, 1), [], t);
  assert.equal(S.learn([], "10020030", it, 1).length, 1, "its own number is fine");
  eq(S.learn([], "new promotion Gift for Jane", item("new-promotion") || S.commandItems(MENU)[0], 1), [], "what you call something new");
  // "New customer" has no field to fill in, and with only commands searched no "new" is needed.
  const cmd = (id) => ({ k: "cmd", id, t: "New " + S.COMMANDS.find((c) => c.id === id).noun });
  for (const [t, id] of [["new customer Jane Miller", "new-customer"], ["promotion Summer Sale", "new-promotion"], ["promo Jane", "new-promotion"]]) eq(S.learn([], t, cmd(id), 1), [], t);
  for (const [t, id] of [["new cust", "new-customer"], ["promo", "new-promotion"], ["create a promotion", "new-promotion"]]) assert.equal(S.learn([], t, cmd(id), 1).length, 1, t);
});

/* ---------- the user's own words ---------- */
const teach = (list, word, id, now) => S.teach(list, word, item(id), now || 1);

test("a word of your own finds what you taught it", () => {
  const job = "customers_groups", own = teach([], "Nightly", job);
  eq(own, [{ q: "Nightly", at: 1, k: "menu", id: job, t: "Customer Groups", s: item(job).s, app: item(job).app, appName: item(job).appName }]);
  assert.equal(S.find(ALL, "nightly", {}).flat.length, 0, "nothing without it");
  for (const t of ["nightly", "nigh", "NIGHTLY", "nihgtly", "nightly groups", "open nightly"]) assert.equal(first(t, { words: own }), "menu:" + job, t);
  const ids = (t, o) => S.find(ALL, t, o).flat.map((x) => x.id).join();
  for (const t of ["coupons", "jobs", "groups"]) assert.equal(ids(t, { words: own }), ids(t, {}), t + ": as before");
  // One word for two things, and two words for one.
  const two = teach(teach(own, "nightly", "marketing_coupons"), "vip", job);
  assert.equal(two.length, 3);
  assert.equal(S.find(ALL, "nightly", { words: two }).flat.length, 2);
  assert.equal(first("vip", { words: two }), "menu:" + job);
  assert.equal(teach(two, "night-ly", job, 5).length, 3, "the same word again");
  const less = S.unteach(two, two.find((e) => e.id === job && e.q === "Nightly"));
  eq(less.map((e) => e.q + ">" + e.id), ["vip>" + job, "nightly>marketing_coupons"]);
  let many = []; for (let i = 0; i < 130; i++) many = teach(many, "word " + String.fromCharCode(97 + i % 26) + i, job, i);
  assert.equal(many.length, 100);
  eq(S.normalizeWords([{ q: "?!", k: "menu", id: "x", t: "X", at: 1 }, { q: " a  b ", k: "menu", id: "x", t: "X", at: 1, url: "https://x?csrf_token=1" }, null, 7]), [{ q: "a b", at: 1, k: "menu", id: "x", t: "X" }]);
});

test("what other BMs taught it, only when it's the same everywhere", () => {
  const now = 1e12, prefs = "site-prefs_couponprefs";
  const all = { a: open([], "cou", "marketing_coupons", now), b: open(open([], "s", "summer-sale", now), "coup", "marketing_coupons", now), c: "broken" };
  const got = S.fromOthers(all, "a", S.normalizeTyped);
  eq(got.map((e) => e.q + ">" + e.id), ["coup>marketing_coupons"], "not its own, and no promotion");
  assert.equal(first("cou", { now }), "menu:" + prefs);
  assert.equal(first("cou", { now, typed: got }), "menu:marketing_coupons");
  eq(S.fromOthers({ b: teach(teach([], "nightly", "customers_groups"), "sommer", "summer-sale") }, "a", S.normalizeWords).map((e) => e.q), ["nightly"]);
  eq(S.fromOthers(undefined, "a", S.normalizeWords), []);
});

test("which word it asks about", () => {
  const it = item("customers_groups"), cmd = S.commandItems(MENU)[0];
  let miss = ""; for (const t of ["nig", "nigh", "nightly", "nightl", "nig"]) miss = S.missed(miss, t);
  assert.equal(miss, "nightly", "not what's left while deleting it");
  assert.equal(S.missed(miss, "vip"), "vip");
  assert.equal(S.toTeach("nightly", "groups", it), "nightly");
  assert.equal(S.toTeach(" nightly  run ", "", it), "nightly run", "picked from the start list");
  for (const [m, t] of [["", "groups"], ["ab", "groups"], ["grouqs", "groups"], ["custome", "customer groups"], ["groups xx", "groups"], ["???", "groups"]]) assert.equal(S.toTeach(m, t, it), "", m);
  for (const m of ["jane@example.com", "0004512345", "new Jane Miller", "create something"]) assert.equal(S.toTeach(m, "groups", it), "", m);
  assert.equal(S.toTeach("aktion", "new promotion Summer Sale", cmd), "", "not for commands");
  eq(S.teach([], "jane@example.com", it, 1), [], "nor kept if it's asked for anyway");
});

test("only letters, in their order, when nothing else matches", () => {
  assert.equal(first("cstgrp"), "menu:customers_groups");
  assert.equal(first("cdply"), "menu:studio_code_deployment");
  assert.equal(S.find(ALL, "xqzt", {}).flat.length, 0);
});
test("a menu's code tells other rights apart, not another order", () => {
  assert.equal(S.menuCode(["a", "b", "c"]), S.menuCode(["c", "a", "b", "a"]));
  assert.notEqual(S.menuCode(["a", "b"]), S.menuCode(["a", "b", "c"]));
  assert.match(S.menuCode(MENU.map((x) => x.id)), /^[0-9a-z]{1,7}$/);
});

test("Tab goes to what was meant, else to the kind of the row that's lit up", () => {
  const menu = [["Custom Preferences", "site-prefs_custom_prefs"], ["Custom Site Preference Groups", "site_pref_groups"], ["Promotions", "marketing_promotions"], ["Shipping Methods", "orders_shipmethods"]].map(([n, id]) => ({ k: "menu", id, t: n, s: "Site Preferences", app: "merchant", appName: "Merchant Tools" }));
  const list = menu.concat({ k: "pref", id: "shippingLimit", t: "Shipping limit", s: "Checkout" }, { k: "pref", id: "wishlistOn", t: "Wishlist enabled", s: "Account" }, { k: "cmd", id: "new-promotion", t: "New promotion", noun: "promotion", s: "", w: "create" });
  const tab = (q, n) => { const r = S.find(list, q, {}), t = S.tabTo(q, Math.max(0, ...r.sections.map((s) => s.fit)), r.flat[n || 0], n !== undefined); return t && [t.k, t.rest]; };
  ["cust", "custom", "custom p", "custom pref", "custom preference", "custom preferences", "Custom Site Preferences", "custom site preference"].forEach((q) => eq(tab(q), ["pref", ""], q));
  eq(tab("custom preference wishlist"), ["pref", "wishlist"]);
  eq(tab("custom site preference Wishlist on"), ["pref", "Wishlist on"]);
  eq(tab("wishlist preference"), ["pref", "wishlist"]);
  eq(tab("coupon SUMMER20"), ["coupon", "SUMMER20"]);
  eq(tab("customer group vip"), ["group", "vip"]);
  eq(tab("promo"), ["promo", ""]);
  eq(tab("shipping"), ["menu", "shipping"], "the menu's row is lit up"); eq(tab("shipping", 0), ["menu", "shipping"]);
  eq(tab("wishlist enabled"), ["pref", "wishlist enabled"]);
  eq(tab("new promotion summer"), ["cmd", "new promotion summer"]);
  assert.equal(tab("zzz"), null);
});
