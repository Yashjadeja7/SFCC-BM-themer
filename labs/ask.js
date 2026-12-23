/* Tools › Search everything, tried out: what labs/search.js shows besides its
   own results. Three things:

     - questions: "campaigns ending this week", "promotions in no campaign",
       "what needs attention". Answered from BM's own lists, by the rules in
       ask-lib.js. No AI, and nothing leaves the browser;
     - connections: Right on a result shows what it's connected to (a product's
       categories, a campaign's promotions and coupons), Left goes back;
     - words on pages, from what the tool Pages read.

   It only reads, with the API BM's own screens use, and only once such a
   question is asked. What it read is kept in chrome.storage.session for five
   minutes: in memory only, gone when the browser closes.

   To take this out again: delete ask.js, ask-lib.js and their test, their two
   lines in manifest.json, and what says "asker" in search.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.ask || !L.search || !L.api || L.asker) return;
  const A = L.ask, S = L.search, api = L.api, mem = L.mem, DATA = "data/v99_9/", FRESH = 5 * 60e3, DAY = 864e5, enc = encodeURIComponent;

  const time = (t) => { const n = t ? Date.parse(t) : 0; return n > 0 ? n : 0; };
  const ids = (l) => (Array.isArray(l) ? l : []).map((x) => x && typeof x === "object" ? x.id || x.coupon_id || x.customer_group_id || "" : x).filter(Boolean).map(String);
  const is = (field, v) => ({ term_query: { fields: [field], operator: "is", values: [v] } });
  const every = { match_all_query: {} };
  const dates = (h) => ({ changed: time(h.last_modified), made: time(h.creation_date) });

  // Read whole, up to `most`: { say, path, pick, to: BM's record -> ours }.
  const SOURCES = {
    camps: { say: "campaigns", path: "sites/{s}/campaign_search", pick: "campaign_id,description,enabled,start_date,end_date,last_modified,creation_date,coupons,customer_groups,source_code_groups", most: 2000,
      to: (h) => ({ id: h.campaign_id, note: S.text(h.description), on: h.enabled !== false, from: time(h.start_date), to: time(h.end_date), coupons: ids(h.coupons), groups: ids(h.customer_groups), sources: ids(h.source_code_groups), ...dates(h) }) },
    links: { say: "which promotions are in which campaigns", path: "sites/{s}/promotion_campaign_assignment_search", pick: "campaign_id,promotion_id,enabled,schedule.(**),coupons,customer_groups,source_code_groups", most: 4000,
      to: (h) => ({ promo: h.promotion_id, camp: h.campaign_id, on: h.enabled !== false, from: time((h.schedule || {}).start_date), to: time((h.schedule || {}).end_date), coupons: ids(h.coupons), groups: ids(h.customer_groups), sources: ids(h.source_code_groups) }) },
    promos: { say: "promotions", path: "sites/{s}/promotion_search", pick: "id,name,enabled,archived,last_modified,creation_date", most: 4000,
      to: (h) => h.archived ? null : { id: h.id, name: S.text(h.name), on: h.enabled !== false, ...dates(h) } },
    coupons: { say: "coupons", path: "sites/{s}/coupon_search", pick: "coupon_id,description,enabled,last_modified,creation_date", most: 4000,
      to: (h) => ({ id: h.coupon_id, note: S.text(h.description), on: h.enabled !== false, ...dates(h) }) },
    // As in logs.js: BM is slow with these, so only the failed ones of a week.
    fails: { say: "jobs", path: "job_execution_search", pick: "job_id,start_time", most: 50, step: 50, sorts: [{ field: "start_time", sort_order: "desc" }],
      query: () => ({ bool_query: { must: [{ term_query: { fields: ["status"], operator: "one_of", values: ["ERROR"] } }, { term_query: { fields: ["start_time"], operator: "greater", values: [new Date(Date.now() - 7 * DAY).toISOString()] } }] } }),
      to: (h) => ({ job: h.job_id, at: time(h.start_time) }) },
    cats: { say: "categories", path: "category_search", pick: "id,name,catalog_id,online", most: 400, query: () => is("online", false), to: (h) => S.record("category", h) },
    goods: { say: "products", path: "product_search", pick: "id,name", most: 200, query: () => is("online", false), to: (h) => { const it = S.record("product", h); return it && Object.assign(it, { off: true }); } }
  };

  // host: { ctx, site(), changed() }.
  L.asker = function (host) {
    let site = "", data = {}, near = new Map(), path = [], last = { q: null, ask: null }, stop = new AbortController();
    const key = (name) => ["sfccAsk", host.ctx.host, site, name].join("|");
    // Another site, another set of campaigns.
    function here() { const s = host.site(); if (s !== site) { stop.abort(); stop = new AbortController(); site = s; data = {}; near = new Map(); path = []; } }

    async function readAll(src, signal) {
      const step = src.step || 200, page = (start) => api(DATA + src.path.replace("{s}", enc(site)), { query: src.query ? src.query() : every, start, count: step, ...(src.sorts ? { sorts: src.sorts } : {}), select: "(total,hits.(" + src.pick + "))" }, signal);
      const one = await page(0), total = one.total || 0, rest = [];
      for (let n = step; n < Math.min(total, src.most); n += step) rest.push(page(n));
      const all = [one].concat(await Promise.all(rest)).flatMap((j) => j.hits || []);
      return { rows: all.map(src.to).filter(Boolean), cut: total > all.length ? total : 0 };
    }
    const why = (e, what) => e.status === 401 ? "BM says you're signed out." : e.status === 403 || e.status === 404 ? "BM doesn't let you read " + what + "." : "Couldn't read " + what + ".";
    // What's there now; what isn't is asked for, and `changed` is called when it comes.
    function want(name) {
      const d = data[name];
      if (d && (d.going || Date.now() - d.at < FRESH)) return d;
      const now = data[name] = { rows: d && d.rows, at: Date.now(), going: true, bad: "" }, signal = stop.signal;
      (async () => {
        const had = await mem.get(name === "pages" ? "sfccPages|" + host.ctx.host + "|" + site : key(name));
        if (name === "pages") { now.rows = had && Array.isArray(had.items) ? had.items : null; return; }
        if (had && Array.isArray(had.rows) && Date.now() - had.at < FRESH) { Object.assign(now, { rows: had.rows, cut: had.cut, at: had.at }); return; }
        try { Object.assign(now, await readAll(SOURCES[name], signal), { at: Date.now() }); mem.set(key(name), { at: now.at, rows: now.rows, cut: now.cut }); }
        catch (e) { if (e.name !== "AbortError") { now.bad = why(e, SOURCES[name].say); now.at = Date.now() - FRESH + 30e3; } }
      })().finally(() => { now.going = false; if (data[name] === now) host.changed(); });
      return now;
    }
    function gather(names) {
      const got = names.map((n) => [n, want(n)]), d = {};
      got.forEach(([n, x]) => { if (x.rows) d[n] = x.rows; });
      const wait = got.filter(([, x]) => x.going && !x.rows).map(([n]) => n === "pages" ? "pages" : SOURCES[n].say);
      return { d, wait, bad: [...new Set(got.map(([, x]) => x.bad).filter(Boolean))], cut: got.filter(([, x]) => x.cut).map(([n]) => SOURCES[n].say) };
    }

    /* ---------- questions ---------- */
    const strong = { campaign: /^campaigns?$/, promo: /^promo(?:tion)?s?$/, coupon: /^(?:coupons?|vouchers?)$/, category: /^categor(?:y|ies)$/, product: /^products?$/, page: /^pages?$/, job: /^jobs?$/ };
    function readText(text) {
      if (last.q !== text) {
        // The plain name first: "sale campaigns" is about campaigns, though a sale is a promotion too.
        const plain = String(text).toLowerCase().split(/[^\p{L}]+/u).map((w) => Object.keys(strong).find((k) => strong[k].test(w))).find(Boolean);
        last = { q: text, ask: A.read(text, Date.now(), (w) => { const k = Object.keys(strong).find((x) => strong[x].test(w)); return k || (plain ? "" : S.tabScope(w, w.length > 5 ? 0 : 1)); }) };
      }
      return last.ask;
    }
    const reading = (l) => "Reading " + l[0] + (l.length > 1 ? " and " + (l.length - 1) + " more" : "") + "…";
    function answers(q) {
      const g = gather(q.need), now = Date.now(), tail = (list) => list.concat(g.bad, g.cut.length ? ["There are more " + g.cut[0] + " than were read, so this may not be all."] : []).filter(Boolean).join(" ");
      if (q.brief) {
        const l = A.brief(g.d, now).map((s, i) => ({ key: "ask" + i, name: s.name, items: s.items, total: s.total, q: s.q, fit: 1 }));
        const more = g.wait.length ? reading(g.wait) : tail([l.length || g.bad.length ? "" : "Nothing stands out. No campaign ends within 3 days, and no job failed since yesterday."]);
        return { sections: more || !l.length ? l.concat({ key: "ask-end", name: l.length ? "" : "What needs attention", items: [], total: 0, more, fit: 1 }) : l, busy: g.wait.length > 0 };
      }
      if (q.k === "product" && q.is === "lost" || q.k === "category" && q.is === "bare") {
        const on = L.tools && L.tools.tree;
        return { sections: [{ key: "ask", name: q.name, items: on ? [{ k: "tool", id: "tree", g: "tree", t: "Category map", s: "Shows these" }] : [], total: 0, more: on ? "" : "Turn on the tool Category map: it shows these.", fit: 1 }] };
      }
      if (g.wait.length) return { sections: [{ key: "ask", name: q.name, items: [], total: 0, more: reading(g.wait), fit: 1 }], busy: true };
      const missing = q.need.filter((n) => n !== "pages" && !g.d[n]);
      const a = missing.length ? { items: [], note: "" } : A.answer(q, g.d, now), items = a.items.slice(0, 100);
      return { sections: [{ key: "ask", name: q.name, items, total: a.items.length, more: tail([a.note, items.length < a.items.length ? "The first 100 of " + a.items.length + "." : !items.length && !a.note && !missing.length ? "None." : ""]), fit: 1 }] };
    }

    /* ---------- connections ---------- */
    const hits = async (what, query, pick, count, more) => { const j = await api(DATA + what, { query, start: 0, count, select: "(total,hits.(" + pick + "))", ...more }, stop.signal); return { items: j.hits || [], total: j.total || 0 }; };
    const CAT = "id,name,catalog_id,online", cat = (h) => S.record("category", h);
    // What BM has to be asked for, for this one. -> [{ name, items, total }]
    const ASK = {
      async product(it) {
        const p = (await hits("product_search", is("id", it.id), "id,name,assigned_categories.(**)", 1, { expand: ["categories"] })).items[0], at = ((p || {}).assigned_categories || []).filter((c) => c && c.category_id);
        if (!at.length) return [{ name: "In these categories", items: [], total: 0, more: "In no category." }];
        const names = await hits("category_search", { term_query: { fields: ["id"], operator: "one_of", values: at.map((c) => c.category_id) } }, CAT, 200).catch(() => ({ items: [] }));
        const known = names.items.map(cat).filter(Boolean);
        const items = at.map((c) => known.find((x) => x.id === c.category_id && (!c.catalog_id || x.g === c.catalog_id)) || { k: "category", id: String(c.category_id), t: String(c.category_id), s: c.catalog_id ? "in " + c.catalog_id : "", g: c.catalog_id }).filter((x) => x.g);
        return [{ name: "In these categories", items, total: items.length }];
      },
      async category(it) {
        const inIt = { bool_query: { must: [is("catalog_id", it.g), is("category_id", it.id)] } }, at = "catalogs/" + enc(it.g) + "/category_search", none = () => ({ items: [], total: 0 });
        const [me, sub, goods] = await Promise.all([hits("category_search", { bool_query: { must: [is("catalog_id", it.g), is("id", it.id)] } }, CAT + ",parent_category_id", 1), hits(at, is("parent_category_id", it.id), CAT, 100, { sorts: [{ field: "position", sort_order: "asc" }] }).catch(none), hits("product_search", inIt, "id,name", 25).catch(none)]);
        const up = me.items[0] && me.items[0].parent_category_id, parent = up && up !== "root" ? (await hits("category_search", { bool_query: { must: [is("catalog_id", it.g), is("id", up)] } }, CAT, 1).catch(none)).items : [];
        const own = (h) => cat(Object.assign({ catalog_id: it.g }, h));
        return [{ name: "Part of", items: parent.map(own), total: parent.length }, { name: "Categories in it", items: sub.items.map(own), total: sub.total }, { name: "Products in it", items: goods.items.map((h) => S.record("product", h)).filter(Boolean), total: goods.total, more: goods.total > goods.items.length ? "The first " + goods.items.length + " of " + goods.total + "." + (L.tools && L.tools.tree ? " The Category map has them all." : "") : "" }]
          .concat(L.tools && L.tools.tree ? [{ name: "Tools", items: [{ k: "tool", id: "tree", g: "tree", t: "Show it in the Category map", s: "", goal: { id: it.id, catalog: it.g } }], total: 1 }] : []);
      }
    };
    function around(it) {
      const now = Date.now(), k = it.k + "|" + it.id + "|" + (it.g || ""), pages = /^(?:product|category|page|content)$/.test(it.k), g = gather(pages ? ["pages"] : ["camps", "links", "promos", "coupons"]);
      let out = [], busy = g.wait.length > 0, say = g.bad.slice();
      if (ASK[it.k]) {
        let n = near.get(k);
        if (!n || !n.going && now - n.at > FRESH) {
          n = { at: now, going: true, list: [], bad: "" }; near.set(k, n);
          ASK[it.k](it).then((l) => { n.list = l; }, (e) => { if (e.name !== "AbortError") n.bad = why(e, "what it's connected to"); }).finally(() => { n.going = false; if (near.get(k) === n) host.changed(); });
        }
        out = n.list.filter((s) => s.items.length || s.more); busy = busy || n.going; if (n.bad) say.push(n.bad);
      }
      const more = pages ? A.pagesAround(it, g.d.pages) : A.around(it, g.d, now);
      out = out.concat(more.map((s) => ({ name: s.name, items: s.items, total: s.items.length })));
      if (pages && !g.d.pages && !busy && L.tools && L.tools.pages) say.push("Open the tool Pages once, and the pages it's on are here too.");
      if (busy) say = ["Looking in BM…"]; else if (!say.length && !out.some((s) => s.items.length)) say.push("Nothing found that it's connected to.");
      return { out, busy, say: say.join(" ") };
    }
    function connected(text) {
      const at = path[path.length - 1], a = around(at.it), w = String(text).toLowerCase().split(/\s+/).filter(Boolean);
      const fit = (x) => w.every((v) => (x.t + " " + x.id + " " + (x.s || "")).toLowerCase().includes(v));
      const l = a.out.map((s, i) => { const items = s.items.filter(fit); return { key: "near" + i, name: s.name, items: items.slice(0, 100), total: w.length ? items.length : s.total, more: w.length ? "" : s.more || "", fit: 1 }; }).filter((s) => s.items.length || s.more);
      const none = w.length && !l.length ? "Nothing here matches “" + text.trim() + "”." : a.say;
      return { sections: none ? l.concat({ key: "near-end", name: "", items: [], total: 0, more: none, fit: 1 }) : l, busy: a.busy, only: true };
    }

    return {
      // What to show for this text, or null when it isn't for us.
      // -> { sections, busy, only: true when nothing else belongs with it }
      view(text) {
        here();
        if (path.length) return connected(text);
        const q = readText(text);
        return q ? answers(q) : null;
      },
      // The text is a question: no need to search records for its words.
      asks: (text) => { here(); return path.length > 0 || !!readText(text); },
      // Pages that have these words on them, without those that are listed already.
      words(text, had, only) {
        here();
        const d = want("pages"); if (!d.rows) return null;
        const seen = new Set(had.map((x) => x.k + "|" + x.id)), r = A.onPages(d.rows.filter((p) => !seen.has(p.k + "|" + p.id) && (!only || p.k === only)), text, only ? 20 : 4);
        return r.items.length ? { key: "onpages", name: r.items.every((x) => x.k === "content") ? "Content with these words" : "Pages with these words", items: r.items, total: r.total, more: "", fit: 0.5 } : null;
      },
      examples: (n) => [["What needs attention", "Ending soon, failed or doing nothing"], ["Campaigns ending this week", ""], ["Promotions in no campaign", ""]].slice(0, n).map(([t, s]) => ({ k: "ask", id: t, t, s })),
      can: (it) => A.connected(it) && (it.k !== "category" || !!it.g),
      into(it, from) { here(); path.push({ it, from }); },
      back() { const p = path.pop(); return p ? p.from : null; },
      at: () => path.length ? path[path.length - 1].it : null,
      trail: () => path.map((p) => p.it.t),
      path: () => path.slice(),
      restore(l) { here(); path = (Array.isArray(l) ? l : []).filter((p) => p && p.it && p.from); },
      clear() { path = []; last = { q: null, ask: null }; },
      stop() { stop.abort(); }
    };
  };
})();
