/* Before a launch: which of these products can shoppers not see yet, and why?
   A tool for SFCC BM Companion. How tools work: tools/README.md */
tool({
  id: "ready-for-the-site",
  name: "Ready for the site?",
  about: "Paste product IDs and see which ones shoppers can't see yet, and why: offline, hidden from search, in no category, without a picture or a description.",
  by: "SFCC BM Companion",
  version: "2",
  reads: ["products", "categories", "sites"],
  ask: [
    { id: "ids", label: "Product IDs", kind: "list", hint: "One on each line, up to 2,000. Leave it empty for this site's 200 products that changed last, without variations." },
    { id: "ready", label: "Show the ones that are ready too", kind: "switch" }
  ],

  async run(bm, answers) {
    const WANT = "(total,hits.(id,name,type.(**),online_flag,searchable,valid_from,valid_to,short_description,long_description,image_groups.(**),assigned_categories.(catalog_id,category_id),last_modified))";
    const EXPAND = ["images", "categories"];
    const byIds = async (ids) => {
      const parts = [];
      for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
      const lists = await Promise.all(parts.map((p) => bm.search("product_search", { query: { term_query: { fields: ["id"], operator: "one_of", values: p } }, count: 200, expand: EXPAND, select: WANT })));
      return new Map(lists.flatMap((r) => r.hits || []).map((p) => [p.id, p]));
    };

    const some = (l) => (l || []).length > 0;
    // The site's own catalog has the categories shoppers click through.
    const site = await bm.get(["sites", bm.site], { select: "(id,site_catalog_id)" }), home = site && site.site_catalog_id;
    if (!home) return "This site has no catalog, so nothing can be on it yet.";
    bm.say("Reading the categories");
    const categories = new Map((await bm.all("category_search", { query: { term_query: { fields: ["catalog_id"], operator: "is", values: [home] } }, select: "(total,hits.(id,online,parent_category_id))" }, 10000)).map((c) => [c.id, c]));
    // Shoppers only get there when everything above it is online too.
    const reachable = (id) => {
      for (let c = categories.get(id), n = 0; c && n < 30; c = categories.get(c.parent_category_id), n++) if (c.id !== "root" && c.online === false) return false;
      return categories.has(id);
    };

    bm.say("Reading the products");
    const ids = answers.ids.slice(0, 2000);
    let products = new Map();
    if (ids.length) products = await byIds(ids);
    else {
      // What's in this site's categories, and what's in no category anywhere: that may be new.
      // Products that only other sites sell would hide the rest.
      const last = (query) => bm.search("product_search", { query, sorts: [{ field: "last_modified", sort_order: "desc" }], count: 200, expand: EXPAND, select: WANT });
      const [here, any] = await Promise.all([last({ term_query: { fields: ["catalog_id"], operator: "is", values: [home] } }), last({ match_all_query: {} })]);
      const found = [...(here.hits || []), ...(any.hits || []).filter((p) => !some(p.assigned_categories) && !(p.type && p.type.variant))];
      const newest = [...new Map(found.map((p) => [p.id, p])).values()].sort((a, b) => Date.parse(b.last_modified) - Date.parse(a.last_modified)).slice(0, 200);
      products = new Map(newest.map((p) => [p.id, p]));
    }

    // A variation is shown on the page of its main product, which has the categories.
    // The list doesn't say which one that is, so ask for each.
    const variations = [...products.values()].filter((p) => p.type && p.type.variant), main = new Map();
    let asked = 0;
    await Promise.all(variations.slice(0, 300).map(async (p) => {
      const full = await bm.get(["products", p.id], { expand: "all", select: "(id,master.(**))" });
      if (full && full.master) main.set(p.id, full.master.master_id);
      bm.say("Reading variation " + ++asked + " of " + Math.min(variations.length, 300));
    }));
    const missing = [...new Set(main.values())].filter((id) => !products.has(id));
    const mains = new Map([...products, ...(missing.length ? await byIds(missing) : [])]);

    const now = Date.now();
    const picture = (p) => some((p.image_groups || []).flatMap((g) => g.images || []));
    const words = (p) => !!(bm.text(p.long_description) || bm.text(p.short_description));
    function wrong(p) {
      const out = [], m = main.has(p.id) ? mains.get(main.get(p.id)) : null, page = m || p, from = Date.parse(bm.here(p.valid_from)), to = Date.parse(bm.here(p.valid_to));
      if (bm.here(p.online_flag) !== true) out.push("Offline");
      else if (from > now) out.push("Not online yet");
      else if (to < now) out.push("No longer online");
      if (m && bm.here(m.online_flag) !== true) out.push("Main product offline");
      if (bm.here(page.searchable) === false) out.push("Hidden from search");
      const inside = (page.assigned_categories || []).filter((c) => c.catalog_id === home);
      if (p.type && p.type.variant && !m) return ["Not checked"];
      else if (!inside.length) out.push(some(page.assigned_categories) ? "Not in this site's catalog" : "In no category");
      else if (!inside.some((c) => reachable(c.category_id))) out.push("Category offline");
      if (!picture(p) && !(m && picture(m))) out.push("No picture");
      if (!words(p) && !(m && words(m))) out.push("No description");
      return out;
    }

    const kind = (p) => { const t = p.type || {}; return t.variant ? "Variation" : t.master ? "With variations" : t.set ? "Set" : t.bundle ? "Bundle" : "Product"; };
    let ready = 0;
    const rows = [], list = ids.length ? ids : [...products.keys()];
    for (const id of list) {
      const p = products.get(id);
      if (!p) { rows.push({ id, name: "", why: bm.bad("Not in BM"), kind: "", changed: "" }); continue; }
      const why = wrong(p);
      if (!why.length) { ready++; if (!answers.ready) continue; }
      rows.push({ id: bm.link("product", id), name: bm.text(p.name), why: why.length ? why : bm.quiet("Ready"), kind: kind(p), changed: bm.when(p.last_modified) });
    }
    const open = rows.filter((r) => r.why[0] === "Not checked").length;
    return {
      note: ready + " of " + list.length + " products are ready for " + bm.siteName + "." + (open ? " " + open + (open === 1 ? " variation isn't" : " variations aren't") + " checked: BM didn't say which product they belong to, or it was more than 300." : "") + " Prices and stock aren't checked.",
      columns: { id: "Product", name: "Name", why: "What's in the way", kind: "Kind", changed: "Last change" },
      group: "why",
      rows
    };
  }
});
