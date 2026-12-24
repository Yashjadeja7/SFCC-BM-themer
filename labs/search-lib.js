/* SFCC BM Companion — Tools › Search everything: the part without a page.
   What can be found (KINDS), what can be done (COMMANDS), where each thing
   lives in BM (address) and how results are ranked (find). No side effects;
   tested by test/search.test.js. Exposes window.SFCCLABS.search.

   An item is { k: kind, id, t: title, s: where it is, w: other words that
   should find it, off: true when it's switched off } plus what its address
   needs. Items never hold a URL with BM's security token. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.search) return;

  /* ---------- what can be found ---------- */
  // In the order sections are shown. `as`: what people type before a colon,
  // or before Tab, to search only this ("pref: acmepay"). Plurals, typing
  // slips and the words in SAME are understood without being listed here.
  const KINDS = [
    { k: "cmd", name: "Commands", one: "command", as: ["command", "commands", "new", "create"] },
    { k: "tool", name: "Tools", one: "tool", as: ["tool", "tools"] },
    { k: "menu", name: "Menu", one: "menu", as: ["menu", "screen", "module"] },
    { k: "pref", name: "Site preferences", one: "site preference", as: ["pref", "prefs", "prf", "preference", "preferences", "site preferences", "custom preferences", "custom site preferences"] },
    { k: "promo", name: "Promotions", one: "promotion", as: ["promo", "promos", "promotion", "promotions"] },
    { k: "campaign", name: "Campaigns", one: "campaign", as: ["campaign", "campaigns", "cmp"] },
    { k: "coupon", name: "Coupons", one: "coupon", as: ["coupon", "coupons"] },
    { k: "product", name: "Products", one: "product", as: ["product", "products", "sku", "prd", "item"] },
    { k: "category", name: "Categories", one: "category", as: ["category", "categories", "cat"] },
    { k: "content", name: "Content assets", one: "content asset", as: ["content", "asset", "assets", "content assets"] },
    { k: "page", name: "Page Designer pages", one: "page", as: ["page", "pages", "page designer", "pd"] },
    { k: "group", name: "Customer groups", one: "customer group", as: ["group", "groups", "customer groups", "customer segments"] },
    { k: "source", name: "Source code groups", one: "source code group", as: ["source", "source codes", "source code groups"] },
    { k: "store", name: "Stores", one: "store", as: ["store", "stores", "shop"] },
    { k: "catalog", name: "Catalogs", one: "catalog", as: ["catalog", "catalogs"] },
    { k: "job", name: "Jobs", one: "job", as: ["job", "jobs", "schedule"] },
    { k: "field", name: "Attributes", one: "attribute", as: ["field", "fields", "attribute", "attributes", "attr", "custom attributes", "object attributes", "attribute definitions"] },
    { k: "site", name: "Sites", one: "site", as: ["site", "sites", "switch"] }
  ];
  const kind = (k) => KINDS.find((x) => x.k === k);
  const ORDER = Object.fromEntries(KINDS.map((x, i) => [x.k, i]));

  /* ---------- what can be done ----------
     A command opens BM's own empty form and nothing else; saving is up to the
     user. `menu` is the entry it belongs to: without it in their menu, a user
     may not do it, so it isn't offered. `go` is the screen, `app` a script
     app's route, `press` the button to press on the list, for forms that have
     no address of their own ("app": the New button of a script app, which
     opens a dialog; anything else: the name of a classic button).
     `fill` is where the text after the noun goes ("new promotion summer sale"):
     fields by name, or "@Object.attribute" for classic forms, whose fields
     have hashed names but say which attribute they are. `into` tells the user. */
  const COMMANDS = [
    { id: "new-promotion", noun: "promotion", w: "promo discount offer", menu: "marketing_promotions", go: "BMPromotion-Create", fill: ["PromotionID", "@Promotion.name"], into: "ID and name" },
    { id: "new-campaign", noun: "campaign", menu: "marketing_campaigns", go: "Campaign-newCampaign?localeID=default&pipelineName=new", fill: ["CampaignId"], into: "ID" },
    { id: "new-coupon", noun: "coupon", w: "code voucher", tail: "code", menu: "marketing_coupons", press: "app", fill: ["coupon_id"], into: "ID" },
    { id: "new-content", noun: "content asset", menu: "library_content", press: "new", fill: ["@Content.ID", "@Content.name"], into: "ID and name" },
    { id: "new-product", noun: "product", w: "sku item", menu: "prod-cat_products", go: "ViewProduct_52-New", fill: ["@Product.ID", "@Product.name"], into: "ID and name" },
    { id: "new-price-book", noun: "price book", w: "pricebook", menu: "prod-cat_pricebooks", press: "new", fill: ["PriceBookForm_PriceBookID", "PriceBookForm_Name"], into: "ID and name" },
    { id: "new-inventory-list", noun: "inventory list", w: "stock", menu: "prod-cat_inventory", go: "ViewInventoryList-New", fill: ["Form_ID"], into: "ID" },
    { id: "new-customer-group", noun: "customer group", w: "segment", menu: "customers_groups", press: "app", fill: ["id"], into: "ID" },
    { id: "new-customer", noun: "customer", w: "shopper account", menu: "customers_manage", go: "ViewCustomer-New" },
    { id: "new-ab-test", noun: "A/B test", w: "ab abtest experiment", menu: "marketing_abtests", go: "ViewAbTest-GetCreateView", fill: ["ABTestId"], into: "ID" },
    { id: "new-source-code-group", noun: "source code group", menu: "sourcecode", go: "ViewSourceCodeGroup_52-New", fill: ["NewSourceCodeGroupId"], into: "ID" },
    { id: "new-store", noun: "store", w: "shop location", menu: "marketing_storelocations", app: "Store#Storeeditor!mode!new", fill: ["id", "name"], into: "ID and name" },
    { id: "new-shipping-method", noun: "shipping method", w: "delivery", menu: "orders_shipmethods", press: "new", fill: ["ShippingMethodID", "@ShippingMethod.displayName"], into: "ID and name" },
    { id: "new-url-redirect", noun: "URL redirect", w: "301 302", menu: "seo_url-redirects", press: "new", fill: ["RedirectForm_Uri"], into: "Source" }
  ];
  // Other words for BM's menu entries.
  const ALSO = {
    marketing_promotions: "discount offer", marketing_coupons: "voucher code", library_content: "html", content_pages: "pd layout",
    search_indexes: "reindex rebuild index", studio_code_deployment: "code version activate cartridge deploy", studio_setup: "webdav logs log files",
    sites_manage: "cartridge path cache invalidate clear", wapi_settings: "ocapi", studio_commerce_api: "scapi", instance_setup: "archive",
    "seo_url-redirects": "301 302", customer_service_center_module: "csc", operations_services: "credentials http profile", jobschedules: "schedule cron run",
    jobmonitor: "runs executions", orders_shipmethods: "delivery", studio_system_obj: "attributes metadata definitions extend", studio_custom_obj: "metadata definitions",
    "global-data-rep-processes": "replicate publish staging production", "global-code-rep-processes": "replicate publish staging production",
    "site-prefs_custom_prefs": "settings configuration", orders_taxation: "vat", feature_switch_manager: "toggles", customers_groups: "segments", operations_customlogging: "logs logging"
  };

  /* ---------- where it is ---------- */
  const enc = encodeURIComponent;
  // Script apps keep their place as "app#screen!key!value"; in a value, their
  // own separators have a slash in front.
  const spaceId = (id) => enc(String(id).replace(/[/&#!]/g, "/$&"));
  // `screen` makes BM add its own fresh security token on the way.
  const appRoute = (route, menu) => "ViewApplication-BM?" + (menu ? "SelectedMenuItem=" + enc(menu) + "&" : "") + "screen=" + enc(route);
  // The address of an item relative to its application ("merchant" / "admin"),
  // or null when it has none (menu entries bring their own).
  function address(it) {
    const M = (path) => ({ app: "merchant", path }), id = it.id;
    switch (it.k) {
      case "cmd": { const c = COMMANDS.find((x) => x.id === id); return !c || c.press ? null : M(c.app ? appRoute(c.app, c.menu) : c.go); }
      case "pref": return M(appRoute("preference#site_preference_group_attributes!id!" + spaceId(it.g), "site-prefs_custom_prefs"));
      case "promo": return M("BMPromotion-Edit?PromotionID=" + enc(id));
      case "campaign": return M("Campaign-Start?CampaignID=" + enc(id));
      case "coupon": return M(appRoute("coupons#couponeditor!mode!edit!id!" + spaceId(id), "marketing_coupons"));
      case "product": return M("BMCatalog-EditProduct?sku=" + enc(id));
      case "category": return M("VisualMerchandising-BrowseCategory?category=" + enc(id) + "&catalog=" + enc(it.g));
      case "catalog": return M("VisualMerchandising-BrowseCatalog?catalog=" + enc(id));
      case "content": return M("ViewLibraryContent_52-Start?ContentID=" + enc(id));
      case "page": return M("ViewLdsBusinessManagerScreen-PageDesigner?SelectedMenuItem=content_pages&CurrentMenuItemId=content#/edit/page/" + enc(id));
      case "group": return M(appRoute("CustomerGroup#CustomerGroupEditor!mode!edit!id!" + spaceId(id), "customers_groups"));
      case "source": return M("ViewSourceCodeGroup_52-Edit?SourceCodeGroupId=" + enc(id));
      case "store": return M(appRoute("Store#Storeeditor!mode!edit!id!" + spaceId(id), "marketing_storelocations"));
      case "job": return { app: "admin", path: appRoute("job#editor!id!" + spaceId(id) + "!config!" + spaceId(it.c || id) + "!domain!" + spaceId(it.g || "Sites"), "jobschedules") };
      default: return null;
    }
  }

  /* ---------- words ---------- */
  const strip = (s) => { s = String(s == null ? "" : s); return /^[\x00-\x7f]*$/.test(s) ? s : s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); };
  // "maxTilesPLP" and "Max Tiles (PLP)" are the same three words.
  function words(s) {
    return strip(s).replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  }
  const joined = (s) => strip(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const stem = (w) => w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + "y" : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w;
  // Slips of the finger (a wrong, missing, extra or swapped letter): one in a
  // word of four letters or more, two from eight. "prefrences", "catagories".
  const R = [new Uint8Array(66), new Uint8Array(66), new Uint8Array(66)];
  function near(a, b) {
    const max = a.length > 7 ? 2 : 1, la = a.length, lb = b.length;
    if (la > 64 || lb > 64 || Math.abs(la - lb) > max || (max === 1 && a[0] !== b[0] && a[1] !== b[1] && a[0] !== b[1])) return false;
    let two = R[0], one = R[1], row = R[2];
    for (let j = 0; j <= lb; j++) one[j] = j;
    for (let i = 1; i <= la; i++) {
      const c = a.charCodeAt(i - 1); let low = row[0] = i;
      for (let j = 1; j <= lb; j++) {
        const e = b.charCodeAt(j - 1);
        let d = one[j - 1] + (c === e ? 0 : 1);
        if (one[j] + 1 < d) d = one[j] + 1;
        if (row[j - 1] + 1 < d) d = row[j - 1] + 1;
        if (i > 1 && j > 1 && c === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === e && two[j - 2] + 1 < d) d = two[j - 2] + 1;
        row[j] = d; if (d < low) low = d;
      }
      if (low > max) return false;
      const t = two; two = one; one = row; row = t;
    }
    return one[lb] <= max;
  }
  // Words people use for the same thing. A match through one counts for less
  // than the word itself. Add to it freely: one line is one meaning.
  const SAME = `promotion promo discount offer deal
coupon voucher
customer shopper client buyer
inventory stock warehouse
preference setting config configuration option pref
shipping delivery freight
category collection
catalog catalogue
order purchase
image picture photo img
locale language translation
role permission access
user account login
payment pay card
schedule cron
credential password secret key
email mail
url link
color colour
gray grey
tax vat
import upload
export download
enable enabled active
quantity qty
description desc
attribute field property
redirect forward
segment group
search find
report analytics statistics
deployment deploy release
replication replicate publish`.split("\n").map((l) => l.split(" "));
  const GROUPS = new Map();
  SAME.forEach((l) => l.forEach((x) => { const k = stem(x); GROUPS.set(k, (GROUPS.get(k) || []).concat(l)); }));
  const alike = (w) => { const k = stem(w); return (GROUPS.get(k) || []).filter((x) => stem(x) !== k); };
  // The same for a word that's in no line as typed, but nearly: "vouchr".
  const alikeNear = (w) => {
    const k = stem(w);
    if (k.length < 5 || GROUPS.has(k)) return [];
    return [...new Set([...GROUPS.keys()].filter((x) => near(k, x)).flatMap((x) => GROUPS.get(x)))];
  };

  // How well a typed word fits one word: 0-1.
  function fitWord(q, w, qs, ws) {
    if (w === q) return 1;
    if (ws === qs) return 0.97;
    if (w.startsWith(q)) return 0.78 + 0.17 * q.length / w.length;
    if (q.length > 2 && w.includes(q)) return 0.55;
    if (q.length > 3 && w.length > 2 && (near(q, w) || (w.length > q.length && near(q, w.slice(0, q.length))))) return 0.42;
    return 0;
  }
  const fit = (q, list) => { const qs = stem(q); let best = 0; for (const w of list) best = Math.max(best, fitWord(q, w, qs, stem(w))); return best; };

  // A BM has thousands of items but they share a few thousand words. Each
  // word gets a number, and a typed word is compared with each word once, not
  // once for every item it's in. Words only get added, so what was worked out
  // for "summer" is still good while "sale" is being typed.
  const NUMBER = new Map(), WORD = [], STEM = [];
  const numbers = (list) => list.map((w) => {
    let n = NUMBER.get(w);
    if (n === undefined) { NUMBER.set(w, n = WORD.length); WORD.push(w); STEM.push(stem(w)); }
    return n;
  });
  const FITS = new Map();
  function fitsOf(q) {
    let f = FITS.get(q);
    if (f) FITS.delete(q); else f = [];
    FITS.set(q, f);                                       // last used goes last
    if (FITS.size > 120) FITS.delete(FITS.keys().next().value);
    if (f.length < WORD.length) { const qs = stem(q); for (let n = f.length; n < WORD.length; n++) f.push(fitWord(q, WORD[n], qs, STEM[n])); }
    return f;
  }
  const bestOf = (fits, list) => { let best = 0; for (let i = 0; i < list.length; i++) { const s = fits[list[i]]; if (s > best) best = s; } return best; };

  /* ---------- what was typed ---------- */
  const FILLER = new Set(["a", "an", "the", "to", "go", "open", "show", "find", "me", "my", "please", "in", "of", "for", "with"]);
  const VERBS = new Set(["new", "create", "add", "make"]);
  // Which kind of thing the whole text names: by one of its names, the start
  // of one ("attrib"), another word for it ("voucher") or with a typing slip
  // ("aatributes"). -> { k, sure }, or null. Not sure: a slip could also be a
  // word of its own. Short words aren't stretched: "size" isn't Sites. In a
  // name of more words they are: "source code grups".
  const EVERY = new Set(["all", "every", "only", "just"]);
  const NAMES = KINDS.map((x) => ({ k: x.k, as: x.as.concat(x.name).map((a) => words(a).map(stem)) }));
  function sameName(q, n, min) {
    if (q === n) return 4;
    if (alike(q).some((a) => stem(a) === n)) return 3;
    if (q.length > 4 && n.startsWith(q)) return 2;
    if (q.length > min && n.length > 3 && (near(q, n) || alikeNear(q).some((a) => stem(a) === n))) return 1;
    return 0;
  }
  function kindNamed(text) {
    const all = words(text), some = all.filter((w) => !FILLER.has(w) && !EVERY.has(w)), q = (some.length ? some : all).map(stem);
    if (!q.length || q.length > 3) return null;
    let k = "", best = 0;
    for (const x of NAMES) for (const a of x.as) {
      if (a.length !== q.length) continue;
      const s = Math.min(...q.map((w, i) => sameName(w, a[i], q.length > 1 ? 3 : 4)));
      if (s > best) { best = s; k = x.k; }
    }
    return k ? { k, sure: best > 1 } : null;
  }
  // "pref: acmepay" searches one kind.
  function readScope(text) {
    const m = /^\s*([\p{L} ]{2,30}):\s*(.*)$/u.exec(String(text || ""));
    const x = m && kindNamed(m[1]);
    return x ? { k: x.k, rest: m[2] } : null;
  }
  // What Tab narrows to: the kind just typed ("pref"), keeping nothing. fit:
  // how well the best result fits. When the word itself is found in BM, it
  // isn't a slip for something else.
  function tabScope(text, fit) { const x = kindNamed(text); return x && (x.sure || !(fit >= 0.75)) ? x.k : ""; }

  // Menu entries that are the list of a kind: Tab on "Promotions" is for the
  // promotions, not for the menu.
  const LISTED = { "site-prefs_custom_prefs": "pref", marketing_promotions: "promo", marketing_campaigns: "campaign", marketing_coupons: "coupon", "prod-cat_products": "product", "prod-cat_catalogs": "catalog",
    library_content: "content", content_pages: "page", customers_groups: "group", sourcecode: "source", marketing_storelocations: "store", jobschedules: "job", studio_system_obj: "field" };
  const RECORDS = (k) => !/^(?:menu|cmd|tool|site|ask)$/.test(k);
  /* What Tab does with what's typed: { k: the kind to search, rest: the text to
     keep, all: it's about the kind itself }, or null.
       - a kind by name: "custom preferences", all of them;
       - a kind and more: "custom preference wishlist", or the other way round;
       - else the kind of the row that's lit up, and for a screen that lists a kind
         ("Promotions") that kind. Nothing cleverer: what else was found depends on which
         lists have arrived, and then Tab would go somewhere else each time.
     fit: how well the best result fits. */
  function tabTo(text, fit, it, chosen) {
    const raw = String(text || "").trim(), whole = tabScope(raw, fit);
    if (whole && !chosen) return { k: whole, rest: "", all: true };
    const t = [...raw.matchAll(/\S+/g)];
    if (!chosen && !(fit >= 0.95) && t.length > 1 && !VERBS.has(t[0][0].toLowerCase())) for (let n = Math.min(3, t.length - 1); n; n--) {
      const front = kindNamed(raw.slice(0, t[n].index)), end = kindNamed(raw.slice(t[t.length - n].index));
      if (front && front.sure && RECORDS(front.k)) return { k: front.k, rest: raw.slice(t[n].index) };
      if (end && end.sure && RECORDS(end.k)) return { k: end.k, rest: raw.slice(0, t[t.length - n].index).trim() };
    }
    if (!it) return null;
    return it.k === "menu" && LISTED[it.id] ? { k: LISTED[it.id], rest: "", all: true } : { k: it.k, rest: raw };
  }

  const meant = (text) => { const ws = words(text), q = ws.filter((w) => !FILLER.has(w)); return q.length ? q : ws; };
  function readQuery(text) {
    const q = meant(text);
    const verb = q.length > 0 && VERBS.has(q[0]);
    return { raw: joined(text), q, also: q.map(alike), maybe: q.map(alikeNear), verb, rest: verb ? q.filter((w) => !VERBS.has(w)) : q };
  }

  /* ---------- ranking ---------- */
  // Prepare an item once; searching happens on every key.
  function prep(it) {
    const t = words(it.t), id = it.id === it.t ? t : words(it.id), T = numbers(t);
    it._ = { t: T, tj: joined(it.t), id: id === t ? T : numbers(id), ij: joined(it.id), w: numbers(words(it.w)), s: numbers(words(it.s)), ini: t.map((x) => x[0]).join("") };
    return it._;
  }
  // Prepare items ahead of the first key, for `ms` at most. True when all are.
  function warm(items, ms) {
    const end = Date.now() + ms;
    for (let i = 0; i < items.length; i++) if (!items[i]._) { prep(items[i]); if ((i & 31) === 0 && Date.now() > end) return false; }
    return true;
  }
  // Menu IDs ("prod-cat_products") are BM's own business; don't match on them.
  const OWN_ID = { menu: 1, cmd: 1 };
  // Q.fits: per typed word, how well it fits each known word; Q.near: the same
  // for the other words for it; Q.far: for those of a word it nearly is.
  function look(Q) {
    Q.fits = Q.q.map(fitsOf);
    Q.near = Q.also ? Q.also.map((l) => l.map(fitsOf)) : null;
    Q.far = Q.maybe ? Q.maybe.map((l) => l.map(fitsOf)) : null;
    Q.stem = stem(Q.raw);
    return Q;
  }
  function score(it, Q) {
    const p = it._ || prep(it), q = Q.q, own = !OWN_ID[it.k];
    let sum = 0;
    for (let i = 0; i < q.length; i++) {
      const w = q[i], f = Q.fits[i];
      let s = bestOf(f, p.t);
      if (s < 0.6 && w.length > 3 && p.tj.includes(w)) s = 0.6;
      if (s < 1 && own && p.id !== p.t) {
        let d = bestOf(f, p.id);
        if (d < 0.6 && w.length > 3 && p.ij.includes(w)) d = 0.6;
        if (0.97 * d > s) s = 0.97 * d;
      }
      if (s < 0.85 && p.w.length) s = Math.max(s, 0.82 * bestOf(f, p.w));
      if (s < 0.5 && p.s.length) s = Math.max(s, 0.5 * bestOf(f, p.s));
      if (s < 0.6 && Q.near) for (const a of Q.near[i]) s = Math.max(s, 0.62 * bestOf(a, p.t));
      if (s < 0.4 && Q.far) for (const a of Q.far[i]) s = Math.max(s, 0.4 * bestOf(a, p.t));
      if (!s) { sum = 0; break; }
      sum += s;
    }
    let out = sum / q.length;
    if (Q.raw.length > 1) {
      if (p.tj === Q.raw || (own && p.ij === Q.raw)) out = Math.max(out, 1) + 0.45;
      else if (p.tj.length - Q.raw.length < 3 && stem(p.tj) === Q.stem) out = Math.max(out, 1) + 0.4;       // "coupon" is Coupons
      else if (p.tj.startsWith(Q.raw)) out = Math.max(out, 0.8) + 0.18;
      // "cg" is Customer Groups.
      else if (q.length === 1 && Q.raw.length < 5 && p.ini.length > 1 && p.ini === Q.raw) out = Math.max(out, 0.9);
    }
    if (!out) return 0;
    return out - Math.min(0.1, 0.012 * Math.max(0, p.t.length - q.length));
  }
  // "create new promotion summer sale": the noun counts, what follows doesn't
  // have to match. More of the noun is better: "price book" isn't "book".
  function scoreCommand(it, Q) {
    if (!Q.verb) { const s = score(it, Q); return s ? s - 0.25 : 0; }
    if (!Q.rest.length) return 0.9 - 0.001 * (it.n || 0);    // most used first, as listed
    const noun = words(it.noun), also = words(it.w);
    const first = Math.max(fit(Q.rest[0], noun), 0.85 * fit(Q.rest[0], also), ...alike(Q.rest[0]).concat(alikeNear(Q.rest[0])).map((a) => 0.7 * fit(a, noun)));
    if (first < 0.4) return 0;
    const hit = noun.filter((n) => Q.rest.some((r) => fit(r, [n]) > 0.4)).length;
    return 1.2 + 0.4 * first + 0.3 * hit / noun.length + 0.05 * hit;
  }

  // What was typed after the noun, as typed: "create new promotion Summer Sale"
  // -> "Summer Sale". `scoped`: only commands are searched, so no verb needed.
  function commandText(typed, id, scoped) {
    const c = COMMANDS.find((x) => x.id === id), raw = String(typed || "").trim();
    if (!c || !c.fill) return "";
    const tokens = [...raw.matchAll(/\S+/g)], noun = words(c.noun), also = words(c.w).concat(noun.flatMap(alike)), tail = words(c.tail);
    let i = 0, verb = !!scoped, synonym = false;
    const is = (set) => words(tokens[i][0]).length > 0 && words(tokens[i][0]).every((w) => set.has(w));
    while (i < tokens.length && (is(VERBS) || is(FILLER))) { if (is(VERBS)) verb = true; i++; }
    if (!verb) return "";
    const left = noun.slice(), from = i;
    for (; i < tokens.length; i++) {
      const ws = words(tokens[i][0]);
      if (!ws.length) break;
      const at = ws.map((w) => left.findIndex((n) => fit(w, [n]) > 0.4));
      if (at.every((x) => x >= 0)) { at.forEach((x) => { left[x] = ""; }); continue; }
      if (i === from && ws.length === 1 && fit(ws[0], also) > 0.4) { synonym = true; if (noun.length === 1) left[0] = ""; continue; }
      break;
    }
    if (i === from) return "";
    if (!synonym && i < tokens.length && tail.includes(tokens[i][0].toLowerCase())) i++;
    if (i < tokens.length && /^(called|named|for|:|-)$/i.test(tokens[i][0])) i++;
    return i < tokens.length ? raw.slice(tokens[i].index).replace(/^(["'“])(.*)(["'”])$/, "$2").trim().slice(0, 100) : "";
  }

  // Small nudges, never enough to beat a clearly better match.
  const BASE = { cmd: 0, menu: 0.1, pref: 0, field: -0.12, site: -0.05 };
  const keyOf = (x) => x.k + "|" + x.id + "|" + (x.g || "");
  function used(recent, it, now) {
    const r = recent && recent.get(keyOf(it));
    if (!r) return 0;
    const days = Math.max(0, (now - r.at) / 864e5);
    return Math.min(0.16, 0.06 + 0.02 * (r.n || 1)) * Math.pow(0.5, days / 14);
  }

  /* ---------- learned: which letters mean what ----------
     Each time something is opened, the letters typed for it are counted. Next
     time those letters, or the first few of them, bring it first. What counts is
     its share of all that was opened for them, so one slip changes little and a
     new habit wins from an old one: half of a count is gone in 30 days. */
  const HALF = 30 * 864e5, LEARNED = 200;
  const left = (e, now) => e.n * Math.pow(0.5, Math.max(0, now - e.at) / HALF);
  // Only words for the command itself: anything else may be the new one's name.
  function onlyNames(text, it) {
    const c = COMMANDS.find((x) => x.id === it.id), own = c ? words(it.t).concat(words(c.noun), words(c.w), words(c.tail)) : [];
    return words(text).every((w) => VERBS.has(w) || FILLER.has(w) || own.some((o) => o.startsWith(w)));
  }
  // The letters to keep, or "". Not what could be about a person or an order: an
  // address, a long number that isn't the item's own, the name typed for something new.
  function letters(text, it) {
    const q = joined(text), own = joined(it.t) + " " + joined(it.id);
    if (!q || q.length > 40 || /@/.test(text) || it.k === "cmd" && !onlyNames(text, it)) return "";
    return (String(text).match(/\d{5,}/g) || []).every((d) => own.includes(d)) ? q : "";
  }
  function normalizeTyped(list) {
    return (Array.isArray(list) ? list : []).filter((r) => r && kind(r.k) && typeof r.q === "string" && r.q && typeof r.id === "string" && typeof r.t === "string" && r.n > 0 && Number.isFinite(r.at)).map((r) => {
      const o = { q: r.q.slice(0, 40), at: r.at, n: Math.min(99, r.n) };
      KEEP.forEach((f) => { if (typeof r[f] === "string") o[f] = r[f].slice(0, 200); });
      return o;
    }).slice(0, LEARNED);
  }
  function learn(list, text, it, now, site) {
    const l = normalizeTyped(list), q = letters(text, it), me = bare(it, site);
    if (!q) return l;
    const was = l.find((e) => e.q === q && sameItem(e, me)), o = Object.assign({ q, at: now, n: Math.round((was ? left(was, now) + 1 : 1) * 100) / 100 }, me);
    // Full: what has faded most goes.
    return normalizeTyped([o].concat(l.filter((e) => e !== was).sort((a, b) => left(b, now) - left(a, now))));
  }
  const unlearn = (list, it) => list.filter((e) => !sameItem(e, it));
  // -> for each item that was opened for these letters, how likely it is: 0-1. Or null.
  function habits(typed, text, now) {
    const q = joined(text), by = new Map();
    let all = 0;
    if (q) for (const e of typed || []) {
      // Fewer letters than last time; or more, and then the first ones weren't enough.
      const like = e.q === q ? 1 : e.q.startsWith(q) ? 0.4 + 0.5 * q.length / e.q.length : e.q.length > 1 && q.startsWith(e.q) ? 0.5 : 0;
      if (!like) continue;
      const v = like * left(e, now), key = keyOf(e);
      all += v; by.set(key, (by.get(key) || 0) + v);
    }
    by.forEach((v, key) => by.set(key, v / (all + 1)));
    return by.size ? by : null;
  }

  /* ---------- taught: the user's own words ----------
     Off until it's switched on in the search's settings. A word that found
     nothing, for what was opened after it. It can be anything, also somebody's
     name, so it's only kept when the user says so: labs/search.js asks. */
  const TAUGHT = 100;
  const tidy = (text) => String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  function normalizeWords(list) {
    return (Array.isArray(list) ? list : []).filter((r) => r && kind(r.k) && typeof r.q === "string" && joined(r.q) && typeof r.id === "string" && typeof r.t === "string" && Number.isFinite(r.at)).map((r) => {
      const o = { q: tidy(r.q).slice(0, 60), at: r.at };
      KEEP.forEach((f) => { if (typeof r[f] === "string") o[f] = r[f].slice(0, 200); });
      return o;
    }).slice(0, TAUGHT);
  }
  // What found nothing so far, key by key: the longest of it, not what's left
  // while it's being deleted.
  const missed = (was, text) => was && joined(was).startsWith(joined(text)) ? was : tidy(text);
  // The word to ask about, or "". `typed` is what then found `it`.
  function toTeach(miss, typed, it) {
    const q = joined(miss), then = joined(typed);
    if (q.length < 3 || VERBS.has(words(miss)[0]) || !letters(miss, it)) return "";
    // Typing on, or putting a slip right, is still the same word.
    return then && (then.startsWith(q) || q.startsWith(then) || near(q, then)) ? "" : tidy(miss);
  }
  const sameWord = (a, b) => joined(a.q) === joined(b.q) && sameItem(a, b);
  function teach(list, text, it, now, site) {
    const l = normalizeWords(list);
    if (!letters(text, it)) return l;
    const o = Object.assign({ q: tidy(text), at: now }, bare(it, site));
    return normalizeWords([o].concat(l.filter((e) => !sameWord(e, o))));
  }
  const unteach = (list, word) => list.filter((e) => !sameWord(e, word));

  /* ---------- shared: between the BMs somebody works in ----------
     Off until it's switched on too. Each BM keeps a list of its own; the others'
     are only read along, and only what's the same in every BM: a product or a
     promotion belongs to one customer. all: { host: list }. */
  const COMMON = { menu: 1, cmd: 1, tool: 1 };
  const common = (it) => !!it && !!COMMON[it.k];
  const fromOthers = (all, host, clean) => Object.keys(all || {}).filter((x) => x !== host).flatMap((x) => clean(all[x]).filter(common));
  // Each word is scored like a second title of its item, so the start of it or
  // a typing slip will do, and so does the word next to the real name.
  const TITLES = new WeakMap();
  function taught(list) {
    const by = new Map();
    for (const e of list) {
      let x = TITLES.get(e);
      if (!x) { TITLES.set(e, x = { k: "menu", id: "", t: e.q, w: e.t }); prep(x); }
      by.set(keyOf(e), (by.get(keyOf(e)) || []).concat(x));
    }
    return by;
  }

  // Nothing matches as words: then the letters in their order, from the start of
  // a word and close together. "cstgrp" is Customer Groups.
  function inOrder(it, q) {
    const p = it._, t = p.tj;
    let best = 0, at = 0;
    for (const n of p.t) {
      if (t[at] === q[0]) {
        let i = at + 1, j = 1;
        for (; i < t.length && j < q.length; i++) if (t[i] === q[j]) j++;
        if (j === q.length && i - at <= 3 * q.length) best = Math.max(best, 0.25 + 0.2 * q.length / (i - at));
      }
      at += WORD[n].length;
    }
    return best;
  }

  // All of a kind, with nothing typed, goes from A to Z, except where the order
  // says something: BM's menu, most used first, last found first.
  const AS_IS = { menu: 1, cmd: 1, product: 1, category: 1, content: 1, page: 1 };
  const ABC = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
  // items: everything known. o: { scope, app, recent, favs, typed, words, now, per };
  // words: the user's own; per: how many of a kind, 5 or, when only one kind is
  // searched, 60.
  // -> { flat, sections: [{ key, name, items, total, k, fit }] }, best section first
  // within a fixed order: where you are now, commands, the rest of the menu,
  // then records. The single best match goes on top when it clearly wins.
  function find(items, text, o) {
    o = o || {};
    const Q = readQuery(text), now = o.now || Date.now(), per = o.per || (o.scope ? 60 : 5);
    if (o.scope === "cmd" && !Q.verb && Q.q.length) { Q.verb = true; Q.rest = Q.q; }
    const pool = o.scope ? items.filter((it) => it.k === o.scope) : items;
    if (!Q.q.length) {
      if (!o.scope) return { sections: [], flat: [] };
      const list = (AS_IS[o.scope] ? pool : pool.slice().sort((a, b) => ABC.compare(a.t, b.t))).slice(0, per);
      return pack(list.length ? [{ key: o.scope, k: o.scope, name: kind(o.scope).name, items: list, total: pool.length }] : []);
    }
    const hits = [], recent = o.recent && o.recent.length ? new Map(o.recent.map((x) => [keyOf(x), x])) : null;
    const favs = o.favs && o.favs.length ? new Set(o.favs.map(keyOf)) : null, habit = habits(o.typed, text, now);
    for (const it of pool) if (!it._) prep(it);       // first, so that every word has its number
    const own = o.words && o.words.length ? taught(o.words) : null;
    look(Q);
    const to = Q.q[0] === "switch" && Q.q.length > 1 ? look({ q: Q.q.slice(1), raw: Q.q.slice(1).join("") }) : null;
    for (const it of pool) {
      let s = it.k === "cmd" ? scoreCommand(it, Q) : score(it, Q);
      if (!s && to && it.k === "site") s = score(it, to);
      const also = own && own.get(keyOf(it));
      if (also) for (const x of also) s = Math.max(s, score(x, Q));
      if (s < 0.2) continue;
      const sure = habit && habit.get(keyOf(it)) || 0;
      const fit = sure >= 0.5 ? Math.max(s, 0.75) : s;       // how well it matches, without the nudges
      s += 0.85 * sure;
      s += (BASE[it.k] || 0) + Math.max(used(recent, it, now), favs && favs.has(keyOf(it)) ? 0.14 : 0);
      if (it.k === "menu" && o.app) s += it.app === o.app ? 0.12 : 0;
      if (it.old) s -= 0.2;
      hits.push({ it, s, fit, known: sure >= 0.5 });
    }
    if (!hits.length && Q.q.length === 1 && Q.raw.length > 2) for (const it of pool) { const s = inOrder(it, Q.raw); if (s) hits.push({ it, s, fit: s }); }
    hits.sort((a, b) => b.s - a.s || a.it.t.length - b.it.t.length || (a.it.t < b.it.t ? -1 : 1));
    // Weak matches (one letter off, only in the path) are noise next to good ones.
    const top = hits.length ? hits[0].s : 0, keep = hits.filter((h) => h.s > (top > 0.9 ? 0.45 : 0.2));
    const by = new Map();
    for (const h of keep) {
      const key = h.it.k === "menu" ? "menu:" + h.it.app : h.it.k;
      if (!by.has(key)) by.set(key, { key, k: h.it.k, name: h.it.k === "menu" ? h.it.appName || "Menu" : kind(h.it.k).name, items: [], total: 0, best: h.s, fit: h.fit, known: h.known, app: h.it.app });
      const sec = by.get(key);
      sec.total++;
      if (sec.items.length < per) sec.items.push(h.it);
    }
    const rank = (s) => s.k === "cmd" ? (Q.verb ? -2 : 1.5) : s.k === "menu" ? (s.app === o.app ? 0 : 1) : s.k === "tool" ? 1.2 : 2 + ORDER[s.k];
    const sections = [...by.values()].sort((a, b) => rank(a) - rank(b));
    // An exact name or ID, or what these letters usually mean, beats the usual order.
    if (sections.length > 1) {
      const lead = sections.reduce((a, b) => b.best > a.best + (b.known ? 0 : 0.15) ? b : a);
      if (lead !== sections[0]) { sections.splice(sections.indexOf(lead), 1); sections.unshift(lead); }
    }
    return pack(sections);
  }
  const pack = (sections) => ({ sections, flat: sections.flatMap((s) => s.items) });

  // Which letters of `title` to mark for this search: [[from, to], …].
  function marks(title, text) {
    const low = strip(title).toLowerCase(), out = [];
    if (low.length !== String(title).length) return out;
    meant(text).forEach((w) => {
      let i = low.search(new RegExp("(?<![\\p{L}\\p{N}])" + w, "u"));
      if (i < 0) i = low.indexOf(w);
      if (i >= 0 && w.length > 1) out.push([i, i + w.length]);
    });
    out.sort((a, b) => a[0] - b[0]);
    return out.filter((r, i) => !i || r[0] >= out[i - 1][1]);
  }

  /* ---------- from BM's data to items ---------- */
  // BM's menu, as the page itself has it: every entry this user may open.
  function menuItems(entries) {
    const out = [], seen = new Set();
    (Array.isArray(entries) ? entries : []).forEach((e) => {
      if (!e || typeof e.url !== "string" || typeof e.name !== "string" || !e.name) return;
      const app = String(e.canonicalAppId || e.appId || "").replace(/^__bm[_-]/, "") || "menu";
      const key = app + "|" + e.name + "|" + e.url.split("?")[0];
      // The same screen can be in two groups (Search Preferences).
      if (/-Start$|-List$|-View$/.test(e.url.split("?")[0]) && !/ViewLds/.test(e.url) && seen.has(key)) return;
      seen.add(key);
      out.push({ k: "menu", id: String(e.id || e.name), t: e.name, s: e.canonicalSectionDisplayName || "", w: ALSO[e.id] || "", app,
        appName: e.canonicalAppDisplayName || e.appDisplayName || "", old: /\(deprecated\)|^deprecated /i.test(e.name) || undefined, ext: e.external === true || undefined });
    });
    return out;
  }
  function commandItems(menu) {
    return COMMANDS.filter((c) => menu.some((m) => m.id === c.menu))
      .map((c, n) => ({ k: "cmd", n, id: c.id, t: "New " + c.noun, noun: c.noun, s: "", into: c.into, w: "create add make " + (c.w || "") }));
  }
  // Our own tools that open on the page: { logs: { items: [{ id, t, w }] }, … }.
  const toolItems = (tools) => Object.entries(tools || {}).flatMap(([g, x]) => x.items.map((i) => ({ k: "tool", id: i.id, g, t: i.t, s: i.s || "", w: i.w || "" })));
  // BM's API gives names per language.
  function text(v) {
    if (v && typeof v === "object") v = v.default || Object.values(v).find((x) => typeof x === "string") || "";
    return String(v == null ? "" : v).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
  }
  const named = (k, id, name, more) => Object.assign({ k, id: String(id), t: text(name) || String(id), s: "" }, text(name) && text(name) !== String(id) ? { s: String(id) } : {}, more);
  const RECORD = {
    promo: (h) => named("promo", h.id, h.name, { off: h.enabled === false || undefined, old: h.archived === true || undefined }),
    campaign: (h) => ({ k: "campaign", id: h.campaign_id, t: h.campaign_id, s: text(h.description), off: h.enabled === false || undefined }),
    coupon: (h) => ({ k: "coupon", id: h.coupon_id, t: h.coupon_id, s: text(h.description), off: h.enabled === false || undefined }),
    group: (h) => ({ k: "group", id: h.id, t: h.id, s: text(h.description) }),
    source: (h) => ({ k: "source", id: h.id, t: h.id, s: text(h.description), off: h.enabled === false || undefined }),
    store: (h) => named("store", h.id, h.name, { w: text(h.city) }),
    catalog: (h) => named("catalog", h.id, h.name),
    job: (h) => ({ k: "job", id: h.id, t: h.id, s: text(h.description), c: h.configuration_name || h.id, g: h.configuration_target_domain || "Sites" }),
    product: (h) => named("product", h.id, h.name),
    category: (h) => named("category", h.id, h.name, { g: h.catalog_id, s: String(h.id) + (h.catalog_id ? " in " + h.catalog_id : ""), off: h.online === false || undefined }),
    content: (h) => named("content", h.id, h.name),
    page: (h) => named("page", h.id, h.name)
  };
  function record(k, hit) { const it = hit && RECORD[k] && RECORD[k](hit); return it && it.id && it.id !== "undefined" ? it : null; }
  function prefItems(groups) {
    // A preference can be in several groups, and many BMs have one that holds
    // them all. It's one preference with one value: list it once, in its
    // smallest group, which says most and opens fastest.
    const out = new Map(), size = (g) => (g.attribute_definitions || []).length;
    (groups || []).slice().sort((a, b) => size(a) - size(b)).forEach((g) => (g.attribute_definitions || []).forEach((a) => {
      if (out.has(a.id)) return;
      const name = text(a.display_name) || a.id, group = text(g.display_name) || g.id;
      out.set(a.id, { k: "pref", id: a.id, t: name, s: group + (name === a.id ? "" : " · " + a.id), g: g.id });
    }));
    return [...out.values()];
  }
  function fieldItems(type, typeName, defs) {
    return (defs || []).map((a) => {
      const name = text(a.display_name) || a.id;
      return { k: "field", id: a.id, t: name, s: typeName + (name === a.id ? "" : " · " + a.id), g: type };
    });
  }
  function siteItems(sites, current) {
    return (Array.isArray(sites) ? sites : []).filter((s) => s && s.id && s.id !== current)
      .map((s) => ({ k: "site", id: String(s.id), t: "Switch to " + (s.displayName || s.id), s: String(s.id), w: "site change" }));
  }

  /* ---------- recently opened ---------- */
  const KEEP = ["k", "id", "t", "s", "g", "c", "app", "appName", "site"];
  // Records that belong to a site: the same ID on another site is another one.
  const SITED = { promo: 1, campaign: 1, coupon: 1, group: 1, source: 1, store: 1, content: 1, page: 1 };
  const sameItem = (a, b) => !!a && !!b && a.k === b.k && a.id === b.id && (a.g || "") === (b.g || "") && (!a.site || !b.site || a.site === b.site);
  const bare = (it, site) => {
    const o = {};
    KEEP.forEach((f) => { if (it[f] != null) o[f] = it[f]; });
    if (site && SITED[it.k]) o.site = site;
    return o;
  };
  function normalizeRecent(list) {
    return (Array.isArray(list) ? list : []).filter((r) => r && kind(r.k) && typeof r.id === "string" && typeof r.t === "string" && Number.isFinite(r.at)).map((r) => {
      const o = { at: r.at, n: Math.min(99, Math.max(1, r.n | 0)) };
      KEEP.forEach((f) => { if (typeof r[f] === "string") o[f] = r[f].slice(0, 200); });
      return o;
    }).slice(0, 40);
  }
  function remember(list, it, now, site) {
    const l = normalizeRecent(list), me = bare(it, site);
    const was = l.find((r) => sameItem(r, me)), o = Object.assign({ at: now, n: was ? was.n + 1 : 1 }, me);
    return normalizeRecent([o].concat(l.filter((r) => !sameItem(r, me))));
  }

  // Favourites: the user's own list, in the order they were added.
  const FAVS = 30;
  function normalizeFavs(list) {
    return (Array.isArray(list) ? list : []).filter((r) => r && kind(r.k) && typeof r.id === "string" && typeof r.t === "string").map((r) => {
      const o = {};
      KEEP.forEach((f) => { if (typeof r[f] === "string") o[f] = r[f].slice(0, 200); });
      return o;
    }).slice(0, FAVS);
  }
  // In if it was out, out if it was in. null: the list is full.
  function toggleFav(list, it, site) {
    const l = normalizeFavs(list), me = bare(it, site);
    if (l.some((r) => sameItem(r, me))) return l.filter((r) => !sameItem(r, me));
    return l.length < FAVS ? normalizeFavs(l.concat(me)) : null;
  }

  // An answer that comes late goes below what's already there, so that Enter
  // or a click doesn't hit something else. before: the keys of the sections
  // on screen. Only when those were real matches: a guess gives way.
  function settle(sections, before) {
    const first = before && before.length && sections.find((s) => s.key === before[0]);
    if (!first || !(first.fit >= 0.75)) return sections;
    return before.map((k) => sections.find((s) => s.key === k)).filter(Boolean).concat(sections.filter((s) => !before.includes(s.key)));
  }

  // A short code for a menu: which entries it has, not in which order.
  function menuCode(ids) {
    let n = 5381;
    for (const c of [...new Set(ids.map(String))].sort().join("|")) n = (n * 33 ^ c.codePointAt(0)) >>> 0;
    return n.toString(36);
  }

  L.search = { menuCode, KINDS, COMMANDS, kind, words, address, appRoute, readScope, tabScope, tabTo, find, warm, commandText, marks, menuItems, commandItems, toolItems, siteItems, prefItems, fieldItems, record, text, sameItem, normalizeRecent, remember, normalizeFavs, toggleFav, normalizeTyped, learn, unlearn, normalizeWords, missed, toTeach, teach, unteach, sameWord, common, fromOthers, settle };
})(typeof window !== "undefined" ? window : this);
