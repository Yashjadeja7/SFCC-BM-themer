/* Tools › Search everything: → on a result shows what it's connected to (a
   coupon's campaigns and promotions, a product's categories), ← goes back.
   labs/search.js shows it; what belongs together is worked out in near-lib.js.

   It only reads, with the API BM's own screens use, and only once → is pressed.
   What it read is kept in chrome.storage.session for five minutes: in memory
   only, gone when the browser closes. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.near || !L.search || !L.api || L.nearby) return;
  const N = L.near, S = L.search, api = L.api, mem = L.mem, DATA = "data/v99_9/", FRESH = 5 * 60e3, enc = encodeURIComponent;

  const time = (t) => { const n = t ? Date.parse(t) : 0; return n > 0 ? n : 0; };
  const ids = (l) => (Array.isArray(l) ? l : []).map((x) => x && typeof x === "object" ? x.id || x.coupon_id || x.customer_group_id || "" : x).filter(Boolean).map(String);
  const is = (field, v) => ({ term_query: { fields: [field], operator: "is", values: [v] } });
  const terms = (h) => ({ coupons: ids(h.coupons), groups: ids(h.customer_groups), sources: ids(h.source_code_groups) });

  // Read whole, up to `most`: { say, path, pick, to: BM's record -> ours }.
  const SOURCES = {
    camps: { say: "campaigns", path: "campaign_search", pick: "campaign_id,description,enabled,start_date,end_date,coupons,customer_groups,source_code_groups", most: 2000,
      to: (h) => ({ id: h.campaign_id, note: S.text(h.description), on: h.enabled !== false, from: time(h.start_date), to: time(h.end_date), ...terms(h) }) },
    links: { say: "which promotions are in which campaigns", path: "promotion_campaign_assignment_search", pick: "campaign_id,promotion_id,coupons,coupons_based,customer_groups,customer_groups_based,source_code_groups,source_code_based", most: 4000,
      to: (h) => ({ promo: h.promotion_id, camp: h.campaign_id, ...terms(h), skip: [["coupons", h.coupons_based], ["groups", h.customer_groups_based], ["sources", h.source_code_based]].filter((x) => x[1] === false).map((x) => x[0]) }) },
    promos: { say: "promotions", path: "promotion_search", pick: "id,name,enabled", most: 4000, to: (h) => ({ id: h.id, name: S.text(h.name), on: h.enabled !== false }) },
    coupons: { say: "coupons", path: "coupon_search", pick: "coupon_id,description,enabled", most: 4000, to: (h) => ({ id: h.coupon_id, note: S.text(h.description), on: h.enabled !== false }) }
  };

  // host: { ctx, site(), changed() }.
  L.nearby = function (host) {
    let site = "", data = {}, asked = new Map(), path = [], stop = new AbortController();
    const key = (name) => ["sfccNear2", host.ctx.host, L.who(), site, name].join("|");
    // Another site, another set of campaigns.
    function here() { const s = host.site(); if (s !== site) { stop.abort(); stop = new AbortController(); site = s; data = {}; asked = new Map(); path = []; } }

    async function readAll(src, signal) {
      const page = (start) => api(DATA + "sites/" + enc(site) + "/" + src.path, { query: { match_all_query: {} }, start, count: 200, select: "(total,hits.(" + src.pick + "))" }, signal);
      const one = await page(0), total = one.total || 0, rest = [];
      for (let n = 200; n < Math.min(total, src.most); n += 200) rest.push(page(n));
      const all = [one].concat(await Promise.all(rest)).flatMap((j) => j.hits || []);
      return { rows: all.map(src.to), cut: total > all.length };
    }
    const why = (e, what) => e.status === 401 ? "BM says you're signed out." : e.status === 403 || e.status === 404 ? "BM doesn't let you read " + what + "." : "Couldn't read " + what + ".";
    // What's there now; what isn't is asked for, and `changed` is called when it comes.
    function want(name) {
      const d = data[name];
      if (d && (d.going || Date.now() - d.at < FRESH)) return d;
      const now = data[name] = { rows: d && d.rows, at: Date.now(), going: true, bad: "" }, signal = stop.signal, at = key(name);
      (async () => {
        const had = await mem.get(at);
        if (had && Array.isArray(had.rows) && Date.now() - had.at < FRESH) { Object.assign(now, { rows: had.rows, cut: had.cut, at: had.at }); return; }
        try { Object.assign(now, await readAll(SOURCES[name], signal), { at: Date.now() }); mem.set(at, { at: now.at, rows: now.rows, cut: now.cut }); }
        catch (e) { if (e.name !== "AbortError") { now.bad = why(e, SOURCES[name].say); now.at = Date.now() - FRESH + 30e3; } }
      })().finally(() => { now.going = false; if (data[name] === now) host.changed(); });
      return now;
    }

    const hits = async (what, query, pick, count, more) => { const j = await api(DATA + what, { query, start: 0, count, select: "(total,hits.(" + pick + "))", ...more }, stop.signal); return { items: j.hits || [], total: j.total || 0 }; };
    const CAT = "id,name,catalog_id,online", cat = (h) => S.record("category", h);
    // What BM has to be asked for, for this one. -> [{ name, items, total }]
    const ASK = {
      async product(it) {
        const p = (await hits("product_search", is("id", it.id), "id,name,type.(**),assigned_categories.(**)", 1, { expand: ["categories"] })).items[0], at = ((p || {}).assigned_categories || []).filter((c) => c && c.category_id);
        if (!at.length) return [{ name: "In these categories", items: [], total: 0, more: !p ? "BM didn't find this product." : p.type && p.type.variant ? "This is a variation: its main product has the categories." : p.assigned_categories ? "In no category." : "BM didn't give any category for it." }];
        const names = await hits("category_search", { term_query: { fields: ["id"], operator: "one_of", values: at.map((c) => c.category_id) } }, CAT, 200).catch(() => ({ items: [] }));
        const known = names.items.map(cat).filter(Boolean);
        const items = at.map((c) => known.find((x) => x.id === c.category_id && (!c.catalog_id || x.g === c.catalog_id)) || { k: "category", id: String(c.category_id), t: String(c.category_id), s: c.catalog_id ? "in " + c.catalog_id : "", g: c.catalog_id }).filter((x) => x.g);
        return [{ name: "In these categories", items, total: items.length }];
      },
      async category(it) {
        const inIt = { bool_query: { must: [is("catalog_id", it.g), is("category_id", it.id)] } }, at = "catalogs/" + enc(it.g) + "/category_search", none = (e) => { if (e.name === "AbortError" || e.status === 401) throw e; return { items: [], total: 0, bad: e }; }, lost = (r, what) => r.bad ? why(r.bad, what) : "";
        const [me, sub, goods] = await Promise.all([hits("category_search", { bool_query: { must: [is("catalog_id", it.g), is("id", it.id)] } }, CAT + ",parent_category_id", 1), hits(at, is("parent_category_id", it.id), CAT, 100, { sorts: [{ field: "position", sort_order: "asc" }] }).catch(none), hits("product_search", inIt, "id,name", 25).catch(none)]);
        const up = me.items[0] && me.items[0].parent_category_id, parent = up && up !== "root" ? (await hits("category_search", { bool_query: { must: [is("catalog_id", it.g), is("id", up)] } }, CAT, 1).catch(none)) : { items: [] };
        const own = (h) => cat(Object.assign({ catalog_id: it.g }, h)), map = L.tools && L.tools.tree;
        return [{ name: "Part of", items: parent.items.map(own), total: parent.items.length, more: lost(parent, "the category it's part of") }, { name: "Categories in it", items: sub.items.map(own), total: sub.total, more: lost(sub, "the categories in it") }, { name: "Products in it", items: goods.items.map((h) => S.record("product", h)).filter(Boolean), total: goods.total, more: goods.bad ? lost(goods, "its products") : goods.total > goods.items.length ? "The first " + goods.items.length + " of " + goods.total + "." + (map ? " The Category map has them all." : "") : "" }]
          .concat(map ? [{ name: "Tools", items: [{ k: "tool", id: "tree", g: "tree", t: "Show it in the Category map", s: "", goal: { id: it.id, catalog: it.g } }], total: 1 }] : []);
      }
    };
    // -> { out: [{ name, items, total, more }], busy, say }
    function around(it) {
      let out = [], busy = false, say = [];
      if (ASK[it.k]) {
        const k = it.k + "|" + it.id + "|" + (it.g || ""), now = Date.now();
        let n = asked.get(k);
        if (!n || !n.going && now - n.at > FRESH) {
          n = { at: now, going: true, list: [], bad: "" }; asked.set(k, n);
          ASK[it.k](it).then((l) => { n.list = l; }, (e) => { if (e.name !== "AbortError") n.bad = why(e, "what it's connected to"); }).finally(() => { n.going = false; if (asked.get(k) === n) host.changed(); });
        }
        out = n.list.filter((s) => s.items.length || s.more); busy = n.going; if (n.bad) say.push(n.bad);
      } else {
        const got = Object.keys(SOURCES).map((n) => [n, want(n)]), d = {};
        got.forEach(([n, x]) => { if (x.rows) d[n] = x.rows; if (x.bad) say.push(x.bad); });
        busy = got.some(([, x]) => x.going && !x.rows);
        if (!busy) { out = N.around(it, d, Date.now()).map((s) => ({ name: s.name, items: s.items, total: s.items.length })); if (got.some(([, x]) => x.cut)) say.push("There are more in BM than were read, so this may not be all."); }
      }
      if (busy) say = ["Looking in BM…"]; else if (!say.length && !out.some((s) => s.items.length || s.more)) say.push("Nothing found that it's connected to.");
      return { out, busy, say: [...new Set(say)].join(" ") };
    }

    return {
      // What the last one is connected to, narrowed down to what's typed.
      // -> { sections, busy }
      view(text) {
        here(); if (!path.length) return null;
        const a = around(path[path.length - 1].it), w = String(text).toLowerCase().split(/\s+/).filter(Boolean);
        const fit = (x) => w.every((v) => (x.t + " " + x.id + " " + (x.s || "")).toLowerCase().includes(v));
        const l = a.out.map((s, i) => { const items = s.items.filter(fit); return { key: "near" + i, name: s.name, items: items.slice(0, 100), total: w.length ? items.length : s.total, more: w.length ? "" : s.more || "", fit: 1 }; }).filter((s) => s.items.length || s.more);
        const none = w.length && !l.length && !a.busy ? "Nothing here matches “" + text.trim() + "”." : a.say;
        return { sections: none ? l.concat({ key: "near-end", name: "", items: [], total: 0, more: none, fit: 1 }) : l, busy: a.busy };
      },
      can: N.can,
      into(it, from) { here(); path.push({ it, from }); },
      back() { const p = path.pop(); return p ? p.from : null; },
      at: () => path.length ? path[path.length - 1].it : null,
      trail: () => path.map((p) => p.it.t),
      path: () => path.slice(),
      restore(l) { here(); path = (Array.isArray(l) ? l : []).filter((p) => p && p.it && p.from); },
      clear() { path = []; },
      stop() { stop.abort(); }
    };
  };
})();
