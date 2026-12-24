/* Tools › Search everything: Ctrl+K (Cmd+K) opens one search in the middle of
   the screen, for BM's menu, commands ("new promotion"), site preferences,
   attributes, and records such as promotions, coupons and products.

   Where the answers come from:
     - the menu: a list BM puts in every page (#bm-navigation-entries). It only
       has what this user may open, and needs no request;
     - small lists (preferences, promotions, coupons, jobs, …): read whole, the
       first time the search is opened, and kept in chrome.storage.session:
       in memory only, gone when the browser closes;
     - long ones (products, categories, content, pages): asked as you type.
   Lists come from the API BM's own screens use, with the user's own session,
   so BM decides what each user may see. This file only reads: the API is
   asked for lists and searches, nothing else. (A preference's values are read
   and changed by labs/prefs.js, which this file only shows.) Nothing is
   requested before the search is opened. What's found and how it's ranked is in
   search-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.search || !L.api) return;
  const S = L.search, api = L.api, signedIn = L.signedIn, mem = L.mem;
  const isKey = (e) => (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === "k" || e.key === "K" || e.code === "KeyK");
  // Text editors use Ctrl+K for links.
  const inEditor = () => { const a = document.activeElement; return !!(a && a.isContentEditable); };

  /* ---------- what is read, and how ---------- */
  const DATA = "data/v99_9/", MIN = 60e3;
  // Read whole. per: "site" lists differ by site. Up to 1000 records each;
  // a longer list is also asked as you type.
  const LISTS = [
    { k: "pref", keep: 240 * MIN, load: async () => S.prefItems((await api(DATA + "system_object_definitions/SitePreferences/attribute_groups?count=500&expand=definition&select=" +
        encodeURIComponent("(total,data.(id,display_name,attribute_definitions.(id,display_name)))"))).data) },
    { k: "promo", per: "site", keep: 5 * MIN, path: "sites/{site}/promotion_search", pick: "id,name,enabled,archived", ask: ["id", "name"] },
    { k: "campaign", per: "site", keep: 5 * MIN, path: "sites/{site}/campaign_search", pick: "campaign_id,description,enabled", ask: ["id", "description"] },
    { k: "coupon", per: "site", keep: 5 * MIN, path: "sites/{site}/coupon_search", pick: "coupon_id,description,enabled", ask: ["coupon_id", "description"] },
    { k: "group", per: "site", keep: 15 * MIN, path: "sites/{site}/customer_group_search", pick: "id,description", ask: ["id", "description"] },
    { k: "source", per: "site", keep: 15 * MIN, path: "sites/{site}/source_code_group_search", pick: "id,description,enabled", ask: ["id", "description"] },
    { k: "store", per: "site", keep: 60 * MIN, path: "sites/{site}/store_search", pick: "id,name,city", ask: ["id", "name"] },
    { k: "job", keep: 60 * MIN, path: "job_search", pick: "id,description,configuration_name,configuration_target_domain", ask: ["id"] },
    { k: "catalog", keep: 60 * MIN, load: async () => ((await api(DATA + "catalogs?count=200&select=" + encodeURIComponent("(total,data.(id,name))"))).data || []).map((h) => S.record("catalog", h)).filter(Boolean) },
    { k: "field", keep: 240 * MIN, load: async () => {
      const types = [["Product", "Product"], ["Category", "Category"], ["Content", "Content"], ["Promotion", "Promotion"], ["Campaign", "Campaign"], ["Coupon", "Coupon"], ["Order", "Order"], ["Profile", "Customer"], ["Store", "Store"]];
      let bad = null, got = 0;
      const all = await Promise.all(types.map(([t, name]) => api(DATA + "system_object_definitions/" + t + "/attribute_definitions?count=1000&select=" + encodeURIComponent("(total,data.(id,display_name))"))
        .then((j) => { got++; return S.fieldItems(t, name, j.data); }, (e) => { if (e.status === 401) throw e; bad = e; return []; })));
      if (!got) throw bad;
      return all.flat();
    } }
  ];
  // Asked as you type.
  const byWords = (path, ask, pick) => (q, site, signal, count) => api(DATA + path.replace("{site}", encodeURIComponent(site)),
    { query: { text_query: { fields: ask, search_phrase: q } }, count, select: "(total,hits.(" + pick + "))" }, signal);
  const BM1 = (path) => (q, site, signal, count) => api("bm/v1/sites/" + encodeURIComponent(site) + "/" + path + encodeURIComponent(q) + "&start=0&count=" + count + "&locale=default&display_locale=default", null, signal);
  const LIVE = [
    { k: "product", per: "site", ask: byWords("product_search", ["id", "name"], "id,name") },
    { k: "category", ask: byWords("category_search", ["id", "name"], "id,name,catalog_id,online") },
    { k: "content", per: "site", ask: BM1("content_assets?q=") },
    { k: "page", per: "site", ask: BM1("pages?search_term=") }
  ];

  const ICON = {
    cmd: "M12 5v14M5 12h14", menu: "M4 6h16M4 12h16M4 18h10", site: "M7 7h13l-3-3M17 17H4l3 3", pref: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
    promo: "M19 5 5 19M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", campaign: "M4 10v4l12 5V5zM16 9.5a3 3 0 0 1 0 5M7 15v4h3", coupon: "M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3zM14 7v10",
    product: "M12 3 4.5 7v10L12 21l7.5-4V7zM4.5 7 12 11l7.5-4M12 11v10", category: "M4 6h6l2 2h8v11H4z", catalog: "M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12",
    content: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6", page: "M4 5h16v14H4zM4 9h16M10 9v10", group: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.5-5 6-5s6 2 6 5M16 5.5a3 3 0 0 1 0 5M18 14.5c2 .7 3 2.3 3 4.5",
    source: "M9 7 4 12l5 5M15 7l5 5-5 5", store: "M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-6h4v6", tool: "M4 17l5-5-5-5M12 19h8", job: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2", field: "M4 6h16v5H4zM4 15h10M4 19h7"
  };
  const GEAR = "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4";
  const STAR = "m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z";
  const NS = "http://www.w3.org/2000/svg";
  function icon(d, cls) {
    const s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", cls || "ic");
    p.setAttribute("d", d); s.appendChild(p);
    return s;
  }
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // Glass: what's behind stays recognisable, the text on it stays readable
  // (the tint is strong enough for 4.5:1 over a white or a black screen).
  const STYLE = `
    .sp { position: absolute; inset: 0; pointer-events: auto; background: rgba(8,10,14,.22); animation: sp-in .12s ease-out; }
    .sp { --glass: rgba(250,251,253,.74); --edge: rgba(255,255,255,.9); --lit: #fff; --rim: rgba(15,20,30,.14); --sel: var(--tint); --hair: rgba(15,20,30,.1); --mut: #4a525d; }
    .wrap.dark .sp { --glass: rgba(30,33,40,.7); --edge: rgba(255,255,255,.2); --lit: rgba(255,255,255,.62); --rim: rgba(255,255,255,.12); --sel: var(--tint); --hair: rgba(255,255,255,.1); --mut: #b4bbc5; }
    .sp-box { position: absolute; left: 50%; top: min(17vh, 170px); width: min(680px, calc(100vw - 32px)); transform: translateX(-50%); overflow: hidden;
      display: flex; flex-direction: column; max-height: min(560px, calc(100vh - min(17vh, 170px) - 24px)); border-radius: 22px; color: var(--fg); font-size: 14px;
      background: var(--glass); -webkit-backdrop-filter: blur(28px) saturate(1.9); backdrop-filter: blur(28px) saturate(1.9);
      box-shadow: 0 0 0 1px var(--rim), inset 0 0 22px -6px var(--edge), 0 30px 80px rgba(0,0,0,.42), 0 4px 14px rgba(0,0,0,.2);
      animation: sp-box .16s cubic-bezier(.2,.9,.3,1); }
    /* The edge of the glass catches light at two corners. */
    .sp-box::after { content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1.2px; pointer-events: none;
      background: linear-gradient(135deg, var(--lit), transparent 32%, transparent 68%, var(--lit)); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; }
    .sp [hidden] { display: none; }
    @keyframes sp-in { from { opacity: 0; } }
    @keyframes sp-box { from { opacity: 0; transform: translateX(-50%) scale(.975); } }
    .sp-top { display: flex; align-items: center; gap: 10px; padding: 0 18px; height: 60px; flex: none; }
    .sp svg { fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .sp-lens { width: 22px; height: 22px; color: var(--mut); }
    .sp-top input, .sp-top input:focus-visible { flex: 1; min-width: 0; height: 60px; border: 0; padding: 0; outline: none; background: transparent; color: var(--fg); font-size: 21px; font-weight: 400; letter-spacing: -.01em; }
    .sp-top input::placeholder { color: var(--mut); opacity: 1; }
    .sp-scope { display: inline-flex; align-items: center; gap: 6px; flex: none; border: 0; border-radius: 9px; padding: 5px 6px 5px 10px; font: inherit; font-size: 13px; font-weight: 600; color: var(--fg); background: var(--sel); cursor: pointer; }
    .sp-scope svg { width: 14px; height: 14px; }
    .sp-name { max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sp-list { overflow-y: auto; overscroll-behavior: contain; padding: 2px 8px 8px; border-top: 1px solid var(--hair); scrollbar-width: thin; scrollbar-color: var(--rim) transparent; }
    .sp-list:empty { display: none; }
    .sp-h { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 9px 10px 3px; font-size: 12px; font-weight: 600; color: var(--mut); }
    .sp-h button { border: 0; background: none; padding: 0; font: inherit; font-weight: 500; color: var(--mut); cursor: pointer; }
    .sp-h button:hover { color: var(--fg); text-decoration: underline; }
    .sp-r { display: grid; grid-template-columns: 19px minmax(0, 1.3fr) minmax(0, 1fr) 44px 18px; align-items: center; column-gap: 12px; height: 36px; padding: 0 10px; box-sizing: border-box; border-radius: 11px; cursor: pointer; }
    /* Product names are long and their IDs short. */
    .sp-r.long { grid-template-columns: 19px minmax(0, 3fr) minmax(0, 1fr) 44px 18px; }
    .sp-r .ic { width: 19px; height: 19px; color: var(--mut); }
    .sp-r[aria-selected=true] { background: var(--sel); }
    .sp-r[aria-selected=true] .ic { color: var(--acc); }
    .sp-t, .sp-s { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 20px; }
    .sp-t:nth-last-child(3) { grid-column: span 2; }
    .sp-star { display: flex; margin: 0 -8px; padding: 9px 8px; visibility: hidden; color: var(--mut); }
    .sp-star svg { width: 18px; height: 18px; } .sp-star:hover { color: var(--fg); }
    .sp-r[aria-selected=true] .sp-star, .sp-star.on { visibility: visible; }
    .sp-star.on { color: var(--acc); } .sp-star.on svg { fill: currentColor; }
    /* Under Favourites every row is one: no need to say so on each. */
    .sp-favs .sp-r:not([aria-selected=true]) .sp-star { visibility: hidden; }
    .sp-s { font-size: 12px; color: var(--mut); }
    .sp-t b { font-weight: 700; } .sp-s b { font-weight: 600; color: var(--fg); }
    .sp-off { font-size: 12px; text-align: right; color: var(--warn); }
    .sp-more { padding: 8px 10px 4px; font-size: 12px; color: var(--mut); }
    .sp-none { padding: 22px 12px 18px; color: var(--mut); }
    .sp-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex: none; min-height: 36px; padding: 0 18px; border-top: 1px solid var(--hair); font-size: 12px; color: var(--mut); }
    .sp-foot .bad { color: var(--warn); }
    .sp-foot > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sp-keys { display: flex; gap: 14px; flex: none; }
    .sp-do { cursor: pointer; } .sp-do:hover { color: var(--fg); text-decoration: underline; }
    .sp kbd { font: inherit; font-weight: 600; color: var(--fg); }
    .sp-gear { display: flex; flex: none; border: 0; border-radius: 9px; margin-right: -6px; padding: 6px; background: none; color: var(--mut); cursor: pointer; }
    .sp-gear:hover { background: var(--sel); color: var(--fg); } .sp-gear svg { width: 18px; height: 18px; }
    /* The search's own settings, in its place. */
    .sp-top h2 { flex: 1; margin: 0; font-size: 17px; font-weight: 600; }
    .sp-done { border: 0; border-radius: 9px; padding: 6px 12px; font: inherit; font-size: 13px; font-weight: 600; color: var(--fg); background: var(--sel); cursor: pointer; }
    .sp-set { overflow-y: auto; padding: 16px 18px 18px; border-top: 1px solid var(--hair); }
    .sp-sw { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 20px; cursor: pointer; }
    .sp-sw + .sp-sw { margin-top: 16px; } .sp-sw b { font-weight: 600; } .sp-sw small { grid-row: 2; margin-top: 3px; font-size: 12.5px; line-height: 18px; color: var(--mut); }
    .sp-sw input { grid-row: 1 / 3; grid-column: 2; appearance: none; position: relative; width: 38px; height: 22px; margin: 0; padding: 0; border: 0; border-radius: 11px; background: var(--mut); cursor: pointer; transition: background .12s; }
    .sp-sw input::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: var(--bg); transition: transform .12s; }
    .sp-sw input:checked { background: var(--acc); } .sp-sw input:checked::after { transform: translateX(16px); background: var(--on); }
    .sp-set h3 { margin: 18px 0 4px; font-size: 12px; font-weight: 600; color: var(--mut); }
    .sp-set p { margin: 0; font-size: 12.5px; color: var(--mut); }
    .sp-w { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr) auto; align-items: center; column-gap: 14px; min-height: 34px; }
    .sp-w > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sp-w > span + span { color: var(--mut); }
    .sp-w button { border: 0; background: none; padding: 4px 0; font: inherit; font-size: 12.5px; color: var(--mut); cursor: pointer; } .sp-w button:hover { color: var(--fg); text-decoration: underline; }
    /* After you got there: keep that word? */
    .sp-ask { position: absolute; left: 50%; bottom: 20px; transform: translateX(-50%); box-sizing: border-box; max-width: min(620px, calc(100vw - 32px)); pointer-events: auto; display: flex; align-items: center; gap: 10px; padding: 9px 10px 9px 16px;
      border: 1px solid var(--line); border-radius: 14px; background: var(--bg); color: var(--fg); box-shadow: var(--shadow); font-size: 13px; animation: sp-in .16s ease-out; }
    .sp-ask > span { min-width: 0; margin-right: 6px; overflow-wrap: anywhere; } .sp-ask .btn { flex: none; border-radius: 9px; }
    @media (max-width: 620px) { .sp-keys { display: none; } .sp-top input { font-size: 18px; } }
    @media (prefers-reduced-motion: reduce) { .sp, .sp-box, .sp-ask { animation: none; } .sp-sw input, .sp-sw input::after { transition: none; } }
    @media (prefers-reduced-transparency: reduce) { .sp-box { background: var(--bg); -webkit-backdrop-filter: none; backdrop-filter: none; } }
  `;
  const CSS_ = STYLE + (L.prefStyle || "");
  const MARK = "data-sfcc-found";
  const pageCSS = (c) => `[${MARK}]{outline:2px solid ${c}!important;outline-offset:-2px!important;scroll-margin:120px}`;

  L.register({
    id: "search",
    frames: "all",
    start(ctx) {
      const signal = ctx.signal;
      if (!ctx.isTop) {
        // Page Designer and other frames: hand the shortcut to the page itself.
        window.addEventListener("keydown", (e) => {
          if (!isKey(e) || inEditor()) return;
          e.preventDefault(); e.stopImmediatePropagation();
          try { chrome.runtime.sendMessage({ sfccSearch: "open" }, () => void chrome.runtime.lastError); } catch (x) {}
        }, { capture: true, signal });
        return {};
      }

      let box = null, input, list, status, scopeEl, hints, style = null, back = null;
      const FIRST = 60;          // rows of one kind; more come when you scroll to them
      let limit = FIRST;
      let scope = "", sel = -1, moved = false, view = [], flat = [], recent = [], favs = [], shown = { on: "", keys: [] };
      let menu = [], urls = {}, bases = {}, site = "", fixed = [], failed = "", rights = "", note = null, want = null, down = null, pool = null, frame = 0, drawn = { key: "", end: "", n: 0 }, answer = null;   // answer: what the open result is connected to
      const lists = {};           // kind -> { items, at, more, loading }
      const live = {};            // kind -> { q, all, total, count }: the last question
      const asked = {};           // kind -> { site, l: the last questions, newest first }: not asked again for a while
      const found = {};           // kind -> { site, items }: what the answers brought, newest first
      const broke = {};           // kind -> when BM couldn't give it: left out, and left alone for half a minute
      const RECENT = "sfccThemerRecent", FAVS = "sfccThemerFavs", TYPED = "sfccThemerTyped", WORDS = "sfccThemerWords";
      let habits = [];            // which letters were typed for what: S.learn
      // The user's own words (S.teach), off until they switch it on. miss: what
      // found nothing since the search was opened.
      let own = [], miss = "", setEl, gear, tops, card = null;
      let face = 0;               // what the box shows. 0: the search, 1: its settings, 2: a preference's values
      const learnsWords = () => !!(ctx.state && ctx.state.searchWords === true);
      // What the search learned on the user's other BMs, read along when they
      // switch that on. theirs: what of it is in the menu here.
      let others = { typed: [], words: [] }, theirs = others;
      const shares = () => !!(ctx.state && ctx.state.searchShare === true);
      // What a result is connected to: labs/near.js.
      const near = L.nearby({ ctx, site: () => site, changed });
      const deep = () => !!near.at();                   // looking at what one thing is connected to
      // A preference's values, to change them here: labs/prefs.js. Off until it's switched on.
      let ed = null, edEl, edTop, about = null, warned = false, st = {};
      const canSet = (it) => !!it && it.k === "pref" && !!L.prefEditor && !!ctx.state && ctx.state.searchPrefs === true;

      /* ---------- the page's own data ---------- */
      const json = (part) => { try { return JSON.parse(document.querySelector(L.part(part)).textContent); } catch (e) { return null; } };
      function readPage() {
        const entries = json("menu.data") || []; st = json("page.state") || {};
        menu = S.menuItems(entries.length ? entries : fromLinks());
        urls = {}; bases = {};
        (entries.length ? entries : fromLinks()).forEach((e) => {
          let u; try { u = new URL(e.url, location.href); } catch (x) { return; }
          if (!/^https?:$/.test(u.protocol)) return;
          urls[e.id] = urls[e.id] || u.href;
          const app = L.bmPath(u.pathname).app;
          if (app && !bases[app] && u.origin === location.origin) bases[app] = u.pathname.replace(/[^/]+$/, "");
        });
        site = st.siteId || ctx.place.site || "";
        rights = entries.length ? S.menuCode(entries.map((e) => e.id)) : "";
        fixed = menu.concat(S.commandItems(menu), S.toolItems(L.tools), S.siteItems(st.availableSites, site)); pool = null;
      }
      // The classic look has no such list: take the links of its menu.
      const fromLinks = () => [...document.querySelectorAll('a[href*="SelectedMenuItem="]')].map((a) => {
        const u = new URL(a.href, location.href), id = u.searchParams.get("SelectedMenuItem"), app = L.bmPath(u.pathname).app;
        return { id, name: (a.textContent || "").replace(/\s+/g, " ").trim(), url: a.href, canonicalAppId: "__bm_" + app, canonicalAppDisplayName: app === "admin" ? "Administration" : "Merchant Tools" };
      }).filter((e, i, all) => e.id && e.name && e.name.length < 60 && all.findIndex((x) => x.id === e.id) === i);

      /* ---------- lists ---------- */
      // The menu only has what this user may open. Someone who signs in with other
      // rights has another one, and gets lists of their own.
      const cacheKey = (src) => ["sfccSearch", ctx.host, rights, src.per === "site" ? site : "*", src.k].join("|");
      async function readList(src) {
        if (src.load) return { items: await src.load(), more: false };
        const page = (start) => api(DATA + src.path.replace("{site}", encodeURIComponent(site)), { query: { match_all_query: {} }, start, count: 200, select: "(total,hits.(" + src.pick + "))" });
        const one = await page(0), total = one.total || 0, rest = [];
        for (let start = 200; start < Math.min(total, 1000); start += 200) rest.push(page(start));
        const items = [one].concat(await Promise.all(rest)).flatMap((j) => j.hits || []).map((x) => S.record(src.k, x)).filter(Boolean);
        return { items, more: total > items.length + 5 };
      }
      // First what's in memory, all in one go; then BM, for what's missing or old.
      async function fillLists() {
        const srcs = LISTS.filter((s) => s.per !== "site" || site), now = site;
        const cold = srcs.filter((s) => !lists[s.k] || lists[s.k].site !== site);
        const ask = LIVE.filter((s) => !found[s.k] || found[s.k].site !== site);
        if (cold.length || ask.length) {
          cold.forEach((s) => { lists[s.k] = { items: [], at: 0, more: false, loading: false, site }; });
          const had = await mem.all(cold.concat(ask).map(cacheKey).concat(ask.map((s) => cacheKey(s) + "|asked")));
          if (site !== now) return;
          cold.forEach((s) => { const h = had[cacheKey(s)]; if (h && Array.isArray(h.items)) Object.assign(lists[s.k], { items: h.items, at: h.at, more: h.more, refused: !!h.refused }); });
          ask.forEach((s) => { const l = had[cacheKey(s) + "|asked"]; if (Array.isArray(l) && !asked[s.k]) asked[s.k] = { site, l }; });
          ask.forEach((s) => { const h = had[cacheKey(s)]; found[s.k] = { site, items: h && Array.isArray(h.items) && Date.now() - h.at < 60 * MIN ? h.items : [] }; });
        }
        const old = srcs.filter((s) => !lists[s.k].loading && Date.now() - lists[s.k].at >= s.keep);
        old.forEach(fill);
        changed();
        // Nothing to read: still sign in now, so the first search doesn't wait for it.
        if (!old.length) signedIn().catch((e) => { trouble(e); changed(); });
      }
      async function fill(src) {
        const l = lists[src.k];
        l.loading = true;
        try {
          const got = await readList(src);
          Object.assign(l, got, { at: Date.now(), refused: false }); delete broke[src.k];
          mem.set(cacheKey(src), { at: l.at, more: l.more, items: got.items.map(bare) });
        } catch (e) {
          trouble(e, src.k);
          // Don't ask again on every page, but access can be given any moment.
          if (refused(e)) { Object.assign(l, { at: Date.now() - src.keep + 5 * MIN, more: false, items: [], refused: true }); mem.set(cacheKey(src), { at: l.at, more: false, items: [], refused: true }); }
        }
        l.loading = false;
        changed();
      }
      const bare = (it) => { const o = Object.assign({}, it); delete o._; return o; };      // without what search-lib prepared
      // Products and the like are kept once found: next time they're there at once.
      function keep(k, items) {
        const f = found[k] = found[k] && found[k].site === site ? found[k] : { site, items: [] }, ids = new Set(items.map((x) => x.id + "|" + (x.g || "")));
        const all = items.concat(f.items.filter((x) => !ids.has(x.id + "|" + (x.g || ""))));
        f.items = all.slice(0, 600);
        if (all.length > 600 && asked[k]) asked[k].l = [];           // some of what they found is gone
        const src = LIVE.find((s) => s.k === k);
        if (src) mem.set(cacheKey(src), { at: Date.now(), items: f.items.map(bare) });
      }
      // Something new to show. Lists arrive in bursts: draw once for each frame,
      // and prepare the items for searching while nothing else is going on.
      function changed() {
        pool = null;
        if (!box) return;
        if (!frame) frame = requestAnimationFrame(() => { frame = 0; render(); });
        idle();
      }
      const idle = () => requestIdleCallback(() => { if (box && !S.warm(everything(), 6)) idle(); });
      const refused = (e) => !!e && (e.status === 403 || e.status === 404 || e.status === 400);
      const NOTHING = "Couldn't read BM's records. Only the menu is searched.";
      // A list this user may not read is simply left out. Anything else is said.
      // One that went wrong is left out too: the others go on. k: its kind, if it's one.
      function trouble(e, k) {
        if (e && e.name === "AbortError" || refused(e)) return;
        if (e && e.status === 401) failed = "BM says you're signed out. Only the menu is searched.";
        else if (k) broke[k] = Date.now();
        else failed = NOTHING;
      }
      // Why nothing can be asked, or "".
      const dead = () => failed || (LISTS.every((s) => broke[s.k] || s.per === "site" && !site) ? NOTHING : "");

      /* ---------- asked as you type ---------- */
      const askable = () => LIVE.concat(LISTS.filter((s) => s.path && lists[s.k] && lists[s.k].more).map((s) => ({ k: s.k, per: s.per, ask: byWords(s.path, s.ask, s.pick) })));
      let timer = 0, going = null, waiting = 0;
      // Backspace, the same words again or on the next page: BM answered that
      // already, and what it found was kept.
      const ASKED = 5 * MIN;
      const known = (k, q, count) => { const a = asked[k]; return a && a.site === site ? a.l.find((x) => Date.now() - x.at < ASKED && (x.all ? q.startsWith(x.q) : x.q === q && x.count >= count)) : null; };
      function note_(k) {
        const a = asked[k] = asked[k] && asked[k].site === site ? asked[k] : { site, l: [] }, x = Object.assign({ at: Date.now() }, live[k]);
        a.l = [x].concat(a.l.filter((y) => y.q !== x.q && Date.now() - y.at < ASKED)).slice(0, 40);
        const src = LIVE.find((s) => s.k === k); if (src) mem.set(cacheKey(src) + "|asked", a.l);
      }
      function askLive() {
        clearTimeout(timer); timer = 0;
        if (going) { going.abort(); going = null; waiting = 0; }
        const q = input.value.trim();
        if (q.length < 2 || dead() || deep()) return;
        const words = S.words(q);
        if (!scope && /^(new|create|add|make|switch)$/.test(words[0] || "")) return;      // a command, not a search
        timer = setTimeout(() => {
          timer = 0;
          const ac = going = new AbortController();
          askable().filter((s) => (!scope || s.k === scope) && !(Date.now() - broke[s.k] < 30e3)).forEach((s) => {
            const was = known(s.k, q, scope ? 50 : 12) || live[s.k];
            // All of "sum" is known, so "summer" is in there already.
            const count = scope ? 50 : 12;
            if (was && was.site === site && (was.all ? q.startsWith(was.q) : was.q === q && was.count >= count)) { live[s.k] = was; return; }
            waiting++;
            s.ask(q, site, ac.signal, count).then((j) => {
              const items = (j.hits || []).map((x) => S.record(s.k, x)).filter(Boolean);
              live[s.k] = { q, site, count, total: j.total || 0, all: (j.total || 0) <= (j.hits || []).length }; delete broke[s.k];
              if (items.length) keep(s.k, items);
              note_(s.k);
            }).catch((e) => { if (e.name !== "AbortError") { trouble(e, s.k); live[s.k] = { q, site, count, total: 0, all: refused(e), refused: refused(e) }; } })
              .finally(() => { if (going === ac) { waiting--; changed(); } });
          });
          render();
        }, 180);
      }

      /* ---------- results ---------- */
      const OWN = { menu: 1, cmd: 1, site: 1, tool: 1 };                  // these are in `fixed`
      const here = (x) => !x.site || x.site === site;
      // How many there are, also of those BM has and we didn't read.
      const totalOf = (s) => { const l = live[s.k], q = input.value.trim(); return l && l.site === site && l.q === q && !l.all ? Math.max(s.total, l.total) : s.total; };
      function everything() {
        if (pool) return pool;
        const out = fixed.slice(), seen = new Set();
        const add = (it) => { const key = it.k + "|" + it.id + "|" + (it.g || ""); if (!seen.has(key)) { seen.add(key); out.push(it); } };
        Object.values(lists).forEach((l) => { if (l.site === site) l.items.forEach(add); });
        Object.values(found).forEach((l) => { if (l.site === site) l.items.forEach(add); });
        favs.concat(recent, habits, learnsWords() ? own : []).forEach((x) => { if (!OWN[x.k] && here(x)) add(x); });
        const known = new Set(shares() ? fixed.map((x) => x.k + "|" + x.id) : []), inMenu = (l) => l.filter((x) => known.has(x.k + "|" + x.id));
        theirs = { typed: inMenu(others.typed), words: inMenu(others.words) };
        return pool = out;
      }
      // As they are now, and only what's in this user's menu and on this site.
      const offered = (l) => l.filter(here).map((r) => OWN[r.k] ? fixed.find((x) => x.k === r.k && x.id === r.id) : r).filter(Boolean);
      function start() {                         // nothing typed yet
        const mine = offered(favs), known = offered(recent).filter((r) => !isFav(r)).slice(0, mine.length ? 4 : 6);
        const cmds = fixed.filter((x) => x.k === "cmd" && !isFav(x)).slice(0, known.length || mine.length ? 4 : 6);
        const out = [];
        if (mine.length) out.push({ key: "favs", name: "Favourites", items: mine, total: mine.length });
        if (known.length) out.push({ key: "recent", name: "Recent", items: known, total: known.length });
        if (cmds.length) out.push({ key: "cmd", k: "cmd", name: "Commands", items: cmds, total: fixed.filter((x) => x.k === "cmd").length });
        return out;
      }
      const same = S.sameItem;
      const isFav = (it) => favs.some((f) => here(f) && same(f, it));
      const reading = () => LISTS.filter((s) => lists[s.k] && lists[s.k].loading && (!scope || s.k === scope));
      // Kinds of which not all are read: BM has to be asked for the others.
      const partial = (k) => LIVE.some((s) => s.k === k) || !!(lists[k] && lists[k].more);
      const pending = () => !dead() && !!(timer || waiting || !answer && reading().length || answer && answer.busy);
      function render() {
        if (!box) return;
        const q = input.value, was = flat[sel], items = everything();
        answer = near.view(q);
        view = answer ? answer.sections : q.trim() || scope ? S.find(items, q, { scope, app: ctx.place.app, recent, favs, typed: habits.filter(here).concat(theirs.typed), words: learnsWords() ? own.filter(here).concat(theirs.words) : [], per: scope ? limit : 0 }).sections : start();
        const on = scope + "|" + q;
        if (q.trim() && shown.on === on) view = S.settle(view, shown.keys);
        shown = { on, keys: view.map((s) => s.key) };
        flat = view.flatMap((s) => s.items);
        if (learnsWords() && q.trim() && !scope && !answer && !flat.length && !dead() && !pending()) miss = S.missed(miss, q);
        // Answers arrive while you look: what you chose stays chosen.
        const at = moved ? flat.findIndex((x) => same(x, was)) : -1;
        sel = at >= 0 ? at : flat.length ? 0 : -1;
        if (at < 0) moved = false;
        // Enter came before the answer did.
        if (want && (sure() || !pending())) { const w = want; want = null; if (flat.length) { open(w.newTab); return; } }
        draw(q);
      }
      // Only one kind, and there's more of it than is shown: show more.
      function grow() {
        if (!box || !scope || !view.some((s) => s.items.length < s.total)) return false;
        limit += 100; render();
        return true;
      }
      // The line under a list of one kind, when that isn't all of it.
      function rest(s, q) {
        if (!scope || s.items.length < s.total) return "";
        if (!q.trim()) return partial(scope) ? "There are more in BM. Type to search them all." : "";
        return totalOf(s) > s.total ? "The first " + s.total + " of " + totalOf(s) + ". Type more to narrow it down." : "";
      }
      // A kind of record that this user may not read: that's not the same as "none".
      const closed = (k) => [lists[k], live[k]].some((l) => l && l.site === site && l.refused);
      function draw(q) {
        let n = 0;
        const empty = flat.length || answer || !(q.trim() || scope) ? "" : pending() ? "Looking in BM…" : scope && closed(scope) ? "BM doesn't let you read " + S.kind(scope).name.toLowerCase() + "." : scope && !q.trim() && partial(scope) ? "Type to search " + S.kind(scope).name.toLowerCase() + "." : scope ? "No " + S.kind(scope).one + (q.trim() ? " matches “" + q.trim() + "”." : " to show.") : "Nothing in BM matches “" + q.trim() + "”." + (miss && miss === S.missed("", q) ? " Open it by another name, and you can keep this word for it." : "");
        // The same as what's there: leave it alone. The same and more of it, in
        // a list of one kind: put the new rows under it.
        const under = (s) => { const m = s.more || rest(s, q); return m ? [h("div", "sp-more", m)] : []; };
        const key = JSON.stringify([q, scope, empty, view.map((s) => [s.key, s.name, s.more, totalOf(s), view.length > 1 ? s.items.length : 0]), flat.map((x) => [x.k, x.id, x.g, x.t, x.s, x.off, isFav(x)])]);
        const was = drawn, end = view.map((s) => rest(s, q)).join();
        drawn = { key, end, n: flat.length };
        if (scope && view.length === 1 && !was.end && was.n && key.startsWith(was.key.slice(0, -2) + ",")) {
          list.firstChild.append(...flat.slice(was.n).map((it, i) => row(it, was.n + i, q)), ...under(view[0]));
        } else if (key !== was.key || end !== was.end) {
          const scroll = list.scrollTop;
          list.replaceChildren(...view.map((s) => {
            const g = h("div", s.key === "favs" ? "sp-favs" : ""), total = totalOf(s); g.setAttribute("role", "group"); g.setAttribute("aria-label", s.name);
            const head = h("div", "sp-h"); head.append(h("span", "", s.name)); head.hidden = !s.name;
            if (!scope && s.k && total > s.items.length) {
              const more = h("button", "", "All " + total); more.type = "button"; more.tabIndex = -1; more.dataset.k = s.k;
              head.append(more);
            } else if (answer) { if (total > 5) head.append(h("span", "", String(total))); } else if (scope && !(partial(scope) && !q.trim())) head.append(h("span", "", String(total)));
            g.append(head);
            s.items.forEach((it) => g.append(row(it, n++, q)));
            g.append(...under(s));
            return g;
          }), ...(empty ? [h("div", "sp-none", empty)] : []));
          list.scrollTop = scroll;
        }
        say();
        choose(sel, false);
      }
      // The line at the bottom: what's going on, or what went wrong.
      function say() {
        const some = (l) => { const n = l.map((k) => S.kind(k).name.toLowerCase()); return n[0] + (n.length > 1 ? " and " + (n.length - 1) + " more" : ""); };
        const now = reading().filter((s) => !lists[s.k].items.length).map((s) => s.k), off = Object.keys(broke);
        const doing = want ? "Opening it when it's found…" : now.length ? "Reading " + some(now) + "…" : waiting ? "Looking in products and content…" : "";
        const wrong = dead() || !doing && off.length > 0 && "Couldn't read " + some(off) + ". Everything else is searched.";
        status.className = (note ? note.bad : wrong) ? "bad" : "";
        status.textContent = note ? note.text : wrong || doing;
      }
      const marked = (el, text, ranges) => { let at = 0; ranges.forEach(([a, b]) => { el.append(text.slice(at, a), h("b", "", text.slice(a, b))); at = b; }); el.append(text.slice(at)); return el; };
      function row(it, i, q) {
        const r = h("div", it.k === "product" ? "sp-r long" : "sp-r"); r.id = "sp-" + i; r.dataset.n = i; r.setAttribute("role", "option");
        const hit = S.marks(it.t, q), text = it.k === "cmd" ? S.commandText(q, it.id, scope === "cmd") : "";
        r.append(icon(ICON[it.k] || ICON.menu), marked(h("span", "sp-t"), it.t, hit));
        if (it.t.length > 40) r.title = it.t;                 // may be cut off
        const where = it.k === "menu" ? [it.appName, it.s].filter(Boolean).join(" › ") : text ? it.into + ": " + text : it.s;
        // Found by its ID or group rather than its name: show that.
        if (where) r.append(marked(h("span", "sp-s"), where, it.k === "menu" || it.k === "cmd" || hit.length >= S.words(q).length ? [] : S.marks(where, q)));
        r.append(h("span", "sp-off", !it.off ? "" : it.k === "category" ? "Offline" : "Off"));
        if (it.goal) { r.append(h("span")); return r; }
        const star = h("span", "sp-star" + (isFav(it) ? " on" : "")); star.append(icon(STAR, "")); star.title = isFav(it) ? "Remove from favourites" : "Add to favourites";
        r.append(star);
        return r;
      }
      const copyable = (it) => !!it && !/^(menu|cmd|tool)$/.test(it.k);
      let lit = null;
      function choose(i, scroll) {
        sel = i;
        const r = i < 0 ? null : list.querySelector("#sp-" + i), it = flat[i];
        if (lit && lit !== r) lit.setAttribute("aria-selected", "false");
        lit = r;
        if (r) { r.setAttribute("aria-selected", "true"); input.setAttribute("aria-activedescendant", r.id); if (scroll) { if (i === 0) list.scrollTop = 0; else r.scrollIntoView({ block: "nearest" }); } }
        else input.removeAttribute("aria-activedescendant");
        // What Tab will do. It says so before you press it.
        const to = tab();
        hints.tab.hidden = !to;
        if (to) hints.tab.lastChild.data = (to.all && !partial(to.k) ? " All " : " Only ") + S.kind(to.k).name.toLowerCase();
        hints.copy.hidden = !copyable(it);
        hints.tabbed.hidden = hints.fav.hidden = !it;
        hints.near.hidden = !near.can(it) && !canSet(it);
        hints.near.lastChild.data = canSet(it) ? " Values" : " Connections";
        hints.back.hidden = !deep();
        if (it) hints.fav.lastChild.data = isFav(it) ? " Unfavourite" : " Favourite";
      }
      const tab = () => scope || deep() ? null : S.tabTo(input.value, Math.max(0, ...view.map((s) => s.fit || 0)), flat[sel], moved);
      function narrow(k, keep) {
        scope = k; moved = false; sel = -1; want = null; limit = FIRST;
        if (!keep) input.value = "";
        scopeEl.replaceChildren();
        scopeEl.hidden = !k;
        if (k) { scopeEl.append(h("span", "", S.kind(k).name), icon("M7 7l10 10M17 7 7 17", "")); scopeEl.setAttribute("aria-label", "Stop searching only " + S.kind(k).name); }
        input.placeholder = k ? "Search " + S.kind(k).name.toLowerCase() : "Search Business Manager";
        list.scrollTop = 0;
        askLive(); render(); input.focus();
      }

      /* ---------- what it's connected to (labs/near.js) ---------- */
      function trail() {
        const it = near.at();
        scopeEl.replaceChildren(); scopeEl.hidden = !it;
        if (it) { const t = near.trail(); scopeEl.append(icon(ICON[it.k] || ICON.menu, ""), h("span", "sp-name", it.t), icon("M7 7l10 10M17 7 7 17", "")); scopeEl.title = t.join(" › "); scopeEl.setAttribute("aria-label", "Connected to " + it.t + ". Go back."); }
        input.placeholder = it ? "What it's connected to" : scope ? "Search " + S.kind(scope).name.toLowerCase() : "Search Business Manager";
      }
      function into(it) {
        if (!near.can(it)) return false;
        near.into(bare(it), { q: input.value, scope, it: bare(it) });
        scope = ""; moved = false; sel = -1; note = want = null; limit = FIRST; input.value = ""; list.scrollTop = 0;
        askLive(); trail(); render();
        return true;
      }
      function outOf() {
        const from = near.back(); if (!from) return;
        note = want = null; limit = FIRST; list.scrollTop = 0;
        input.value = from.q;
        if (near.at()) { scope = ""; trail(); } else narrow(from.scope, true);
        askLive(); render();
        const i = flat.findIndex((x) => same(x, from.it)); if (i >= 0) { moved = true; choose(i, true); }
        input.focus();
      }

      /* ---------- a preference's values (labs/prefs.js) ---------- */
      function turn(n) {
        face = n; warned = false;
        tops.forEach((t, i) => { t.hidden = i !== n; });
        list.hidden = status.parentNode.hidden = n !== 0; setEl.hidden = n !== 1; edEl.hidden = edTop.foot.hidden = n !== 2;
      }
      const onward = (it) => canSet(it) ? values(it) : into(it);
      function values(got) {
        const it = about = bare(got);
        keepOpened(it, deep() ? "" : input.value);
        edTop.name.textContent = edTop.name.title = it.t;
        turn(2); ed.open(it);
      }
      const held = () => face === 2 && (ed.busy() || ed.dirty());
      const nag = () => { warned = true; ed.warn(); };
      // With changes that aren't saved it takes a second Escape.
      function leave_() {
        if (ed.busy()) return;
        if (ed.dirty() && !warned) { warned = true; ed.warn(true); return; }
        ed.close(); about = null; turn(0); render(); input.focus();
      }
      function valuesKey(e) {
        if (e.key === "Escape") { e.preventDefault(); leave_(); return; }
        warned = false;
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ed.save(); }
        else if (e.key === "Tab") cycle(e);
      }

      /* ---------- going there ---------- */
      function target(it) {
        if (it.k === "menu") return urls[it.id] || "";
        const base = bases.merchant || bases.admin;
        if (it.k === "site") return base ? base + "ViewApplication-BM?SelectedSiteID=" + encodeURIComponent(it.id) + "&screen=" : "";
        if (it.k === "cmd") { const c = S.COMMANDS.find((x) => x.id === it.id); if (c && c.press) return urls[c.menu] || ""; }
        if (it.k === "field") return urls.studio_system_obj || "";
        const a = S.address(it);
        return a && bases[a.app] ? bases[a.app] + a.path : "";
      }
      const opensTab = (it) => it.k === "menu" && !!(menu.find((m) => m.id === it.id) || {}).ext;
      async function open(newTab, chosen) {
        const it = chosen || flat[sel], typed = box ? input.value : "";
        if (!it) return;
        const letters = deep() ? "" : typed;               // what's typed there isn't a name for it
        const word = learnsWords() && !deep() ? S.toTeach(miss, typed, it) : "", away = !opensTab(it);
        if (it.k === "tool") {                             // ours, on this page
          const t = L.tools[it.g];
          if (!it.goal) keepOpened(it, letters);
          close();
          if (t) t.open(it.id, it.goal);
          if (word) askWord(word, it, site);
          return;
        }
        const url = target(it);
        if (!url) { note = { bad: true, text: it.k === "field" ? "Attributes are under Administration, which isn't in your menu." : "You don't have the screen for this in your menu." }; say(); return; }
        // What to do on arrival: show the preference, find the attribute, press
        // New, put the text in the form.
        const c = it.k === "cmd" && S.COMMANDS.find((x) => x.id === it.id);
        const then = it.k === "pref" ? { do: "pref", id: it.id } : it.k === "field" ? { do: "type", type: it.g, id: it.id } : c ? { do: "new", id: c.id, text: S.commandText(typed, c.id, scope === "cmd"), path: new URL(url, location.href).pathname } : null;
        keepOpened(it, letters);
        if (it.k !== "cmd" && it.k !== "site" && (typed.trim() || scope || deep())) mem.set(LAST, { at: Date.now(), q: typed, scope, path: deep() ? near.path() : undefined }); else mem.drop(LAST);
        // The page it leads to asks. Another program's page can't, so then this one does.
        if (word && away) mem.set(ASK, { at: Date.now(), word, site, it: bare(it) });
        if (then) await leave(then); else if (word) await new Promise((ok) => setTimeout(ok, 40));
        close();
        if (newTab || opensTab(it)) window.open(url, "_blank", "noopener");
        else location.assign(url);
        if (word && !away) askWord(word, it, site);
      }
      const readRecent = (then) => { try { chrome.storage.local.get([RECENT, FAVS, TYPED, WORDS], (r) => {
        own = S.normalizeWords(r && r[WORDS] && r[WORDS][ctx.host]);
        others = { typed: S.fromOthers(r && r[TYPED], ctx.host, S.normalizeTyped), words: S.fromOthers(r && r[WORDS], ctx.host, S.normalizeWords) };
        habits = S.normalizeTyped(r && r[TYPED] && r[TYPED][ctx.host]);
        recent = S.normalizeRecent(r && r[RECENT] && r[RECENT][ctx.host]); favs = S.normalizeFavs(r && r[FAVS] && r[FAVS][ctx.host]);
        pool = null; if (then) then();
      }); } catch (e) {} };
      // Read again first: another tab may have changed the list.
      function favour(got) {
        const it = plainly(got);
        try { chrome.storage.local.get(FAVS, (r) => {
          const all = Object.assign({}, r && r[FAVS]), was = S.normalizeFavs(all[ctx.host]), now = S.toggleFav(was, it, site);
          if (!now) { note = { bad: true, text: "30 favourites is the most. Remove one first." }; if (box) say(); return; }
          favs = all[ctx.host] = now; pool = null;
          chrome.storage.local.set({ [FAVS]: all });
          if (!box) return;
          note = { text: now.length > was.length ? "Added to favourites" : "Removed from favourites" };
          moved = true;                                     // stay on this one
          render();
        }); } catch (e) {}
      }
      readRecent();                                        // there when the search opens
      // What was opened, and the letters it took. Read again first: another tab
      // may have added to them.
      const change = (fn) => { try { chrome.storage.local.get([RECENT, TYPED], (r) => {
        const all = Object.assign({}, r && r[RECENT]), known = Object.assign({}, r && r[TYPED]);
        const now = fn(S.normalizeRecent(all[ctx.host]), S.normalizeTyped(known[ctx.host]));
        recent = all[ctx.host] = now[0]; habits = known[ctx.host] = now[1]; pool = null;
        chrome.storage.local.set({ [RECENT]: all, [TYPED]: known });
        if (box) render();
      }); } catch (e) {} };
      // Without what an answer said about it ("Ends today"): that isn't so tomorrow.
      const plainly = (it) => !answer || OWN[it.k] ? it : everything().find((x) => same(x, it)) || Object.assign({}, it, { s: it.w || (it.k === "job" ? "" : it.s) });
      const keepOpened = (got, text) => { const it = plainly(got), at = Date.now(), on = site; change((l, t) => [it.k === "cmd" ? l : S.remember(l, it, at, on), S.learn(t, text, it, at, on)]); };
      function forget(it) {
        change((l, t) => [l.filter((x) => !same(x, it)), S.unlearn(t, it)]);
        if (own.concat(theirs.words).some((e) => same(e, it))) dropWords(it, (l) => l.filter((e) => !same(e, it)));
        // Shared: what the other BMs know of it would still put it first.
        if (shares() && S.common(it)) try { chrome.storage.local.get(TYPED, (r) => {
          const all = Object.assign({}, r && r[TYPED]);
          Object.keys(all).forEach((x) => { all[x] = S.unlearn(S.normalizeTyped(all[x]), it); });
          others.typed = S.fromOthers(all, ctx.host, S.normalizeTyped); pool = null;
          chrome.storage.local.set({ [TYPED]: all });
          if (box) render();
        }); } catch (e) {}
        note = { text: "Forgotten. It no longer goes first." };
      }

      /* ---------- the user's own words ---------- */
      const saveWords = (fn, everywhere) => { try { chrome.storage.local.get(WORDS, (r) => {
        const all = Object.assign({}, r && r[WORDS]);
        (everywhere ? Object.keys(all) : [ctx.host]).forEach((x) => { all[x] = fn(S.normalizeWords(all[x])); });
        own = S.normalizeWords(all[ctx.host]); others.words = S.fromOthers(all, ctx.host, S.normalizeWords); pool = null;
        chrome.storage.local.set({ [WORDS]: all });
        if (box) { render(); if (face === 1) drawSetup(); }
      }); } catch (e) {} };
      // Shared words are gone everywhere, or they'd come right back.
      const dropWords = (it, fn) => saveWords(fn, shares() && S.common(it));
      const ASK = "sfccSearchAsk|" + ctx.host;
      // "Remember “nightly” for Jobs?" Nothing is kept without a yes, and it goes
      // by itself after 15 seconds in view.
      function askWord(word, it, on) {
        const ui = ctx.ui; style = style || ui.css(CSS_);
        if (card) card.remove();
        const c = card = h("div", "sp-ask"), text = h("span"), yes = h("button", "btn primary", "Remember"), no = h("button", "btn", "No");
        let left = 15;
        const tick = setInterval(() => { if (!document.hidden && !c.matches(":hover, :focus-within") && --left <= 0) end(); }, 1000);
        const end = () => { clearInterval(tick); signal.removeEventListener("abort", end); c.remove(); if (card === c) card = null; };
        signal.addEventListener("abort", end);
        c.setAttribute("role", "status"); yes.type = no.type = "button";
        text.append("Remember “" + word + "” for ", h("b", "", it.t), "?");
        no.addEventListener("click", end);
        yes.addEventListener("click", () => {
          saveWords((l) => S.teach(l, word, it, Date.now(), on));
          text.replaceChildren("“" + word + "” now finds ", h("b", "", it.t), "."); yes.remove(); no.remove(); left = 3;
        });
        c.append(text, yes, no);
        ui.layer.append(c);
      }
      // Some screens are reached through others, which go on by themselves: only
      // a page that stays asks.
      async function askHere() {
        await new Promise((ok) => setTimeout(ok, 1200));
        const a = signal.aborted ? null : await mem.get(ASK);
        if (!a || signal.aborted) return;
        mem.drop(ASK);
        if (learnsWords() && Date.now() - a.at < 30e3) askWord(a.word, a.it, a.site);
      }
      function setUp(on) {
        turn(on ? 1 : 0);
        if (on) { drawSetup(); setEl.querySelector("input").focus(); } else { render(); input.focus(); }
      }
      // One switch. A change shows at once; ctx has it only after storage answers.
      function toggle(key, name, text) {
        const r = h("label", "sp-sw"), i = h("input"), about = h("small", "", text);
        about.id = "sp-" + key; i.type = "checkbox"; i.checked = !!(ctx.state && ctx.state[key] === true); i.dataset.key = key;
        [["role", "switch"], ["aria-label", name], ["aria-describedby", about.id]].forEach(([k, v]) => i.setAttribute(k, v));
        i.addEventListener("change", () => {
          const now = { [key]: i.checked };
          ctx.setState(now); ctx.state = Object.assign({}, ctx.state, now);
          miss = ""; pool = null; everything(); drawSetup();
        });
        r.append(h("b", "", name), about, i);
        return r;
      }
      function drawSetup() {
        const on = learnsWords(), at = ctx.ui.root.activeElement, held = setEl.contains(at) ? at.dataset.key || "searchWords" : "";
        const rows = own.concat(theirs.words.filter((e, i, l) => !own.some((o) => S.sameWord(o, e)) && l.findIndex((o) => S.sameWord(o, e)) === i)).map((e) => {
          const r = h("div", "sp-w"), off = h("button", "", "Remove"), what = h("span", "", e.t); off.type = "button"; off.setAttribute("aria-label", "Remove “" + e.q + "” for " + e.t);
          if (e.site || !own.includes(e)) what.append(" · " + (own.includes(e) ? e.site : "from another BM"));
          off.addEventListener("click", () => dropWords(e, (l) => S.unteach(l, e)));
          r.append(h("span", "", "“" + e.q + "”"), what, off);
          return r;
        });
        setEl.replaceChildren(
          toggle("searchWords", "Learn my own words", "When a word finds nothing and you then open something by another name, you’re asked whether to remember the word for it. Your words stay on this computer."),
          toggle("searchShare", "Share between my BMs", "What the search learns on one BM also counts on your others: for menu screens, commands and tools. Products, promotions and other records stay with their own BM."),
          ...(L.prefEditor ? [toggle("searchPrefs", "Change site preferences here", "Press → on a site preference to see its value on every site, and change it for one, a few or all of them. Nothing changes in BM until you press Save, and Undo puts it back.")] : []),
          ...(on || rows.length ? [h("h3", "", "Your words")] : []), ...(rows.length ? rows : on ? [h("p", "", "None yet.")] : []), ...(rows.length && !on ? [h("p", "", "Not used while Learn my own words is off.")] : []));
        if (held) setEl.querySelector('[data-key="' + held + '"]').focus();
      }
      function setupKey(e) {
        if (e.key === "Escape") { e.preventDefault(); setUp(false); return; }
        if (e.key === "Tab") cycle(e);
      }
      // Tab stays in the box, which is on top of the page.
      function cycle(e) {
        const all = [...box.querySelectorAll("button, input, select, textarea")].filter((x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length), at = all.indexOf(ctx.ui.root.activeElement);
        e.preventDefault(); if (all.length) all[at < 0 ? e.shiftKey ? all.length - 1 : 0 : (at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
      }
      // The search you opened something from is back for two minutes, selected:
      // press Down for the next result, or just type a new one.
      const LAST = "sfccSearchLast|" + ctx.host;
      async function again() {
        const l = await mem.get(LAST);
        if (!l || Date.now() - l.at > 2 * MIN || !box || face || input.value || scope || moved) return;
        input.value = l.q;
        if (l.path) { near.restore(l.path); trail(); render(); return; }
        if (l.scope) narrow(l.scope, true); else { askLive(); render(); }
        input.select();
      }
      const NEXT = "sfccSearchNext|" + ctx.host;
      const leave = (then) => { mem.set(NEXT, Object.assign({ at: Date.now() }, then)); return new Promise((ok) => setTimeout(ok, 40)); };

      // The page we came to: finish what was chosen. Only for 30 seconds, once.
      async function arrive() {
        const n = await mem.get(NEXT);
        if (!n || signal.aborted) return;
        if (Date.now() - n.at > 30e3) { mem.drop(NEXT); return; }
        const until = (fn, ms) => new Promise((ok) => {
          const end = Date.now() + ms;
          (function look() { if (signal.aborted) return ok(null); const x = fn(); if (x || Date.now() > end) ok(x || null); else setTimeout(look, 150); })();
        });
        if (n.do === "pref") {
          if (!/ViewApplication-BM/.test(location.pathname)) return;
          const el = await until(() => document.querySelector('[class~="bm-attribute-id-' + CSS.escape(n.id) + '"]'), 15e3);
          mem.drop(NEXT);
          if (el) show(() => { const x = document.querySelector('[class~="bm-attribute-id-' + CSS.escape(n.id) + '"]'); return x && (x.closest(L.part("prefs.row")) || x); });
        } else if (n.do === "new") {
          const c = S.COMMANDS.find((x) => x.id === n.id);
          // The form can be another screen of the same pipeline (…List-Dispatch).
          const pipeline = (p) => p.split("/").pop().split("-")[0];
          if (!c || pipeline(location.pathname) !== pipeline(n.path)) return;
          mem.drop(NEXT);
          if (c.press && !n.pressed) {
            // The list's own New button: it opens an empty form or a dialog.
            const app = c.press === "app";
            const b = await until(() => { const x = document.querySelector(app ? L.part("app.new") : 'button[name="' + CSS.escape(c.press) + '"]'); return x && !x.disabled && x.getClientRects().length ? x : null; }, app ? 15e3 : 1000);
            if (!b) return;
            if (!app && n.text) await leave(Object.assign({}, n, { pressed: true }));
            b.click();
            if (!app) return;
          }
          if (n.text && c.fill) fillIn(c.fill, n.text, until);
        } else if (n.do === "type") {
          // Object types and attributes have no address by name: follow BM's own
          // links, list of types -> attributes of the type -> its search box.
          const here = L.bmPath(location.pathname).screen;
          if (here === "ViewSystemObjectTypeList-Start") {
            const a = [...document.querySelectorAll('a[href*="ObjectTypeDefinitionUUID="]')].find((x) => x.textContent.trim() === n.type);
            const id = a && new URL(a.href).searchParams.get("ObjectTypeDefinitionUUID");
            if (id) location.assign(location.pathname.replace(/[^/]+$/, "") + "ViewObjectTypeAttributeList-Init?ObjectTypeDefinitionUUID=" + encodeURIComponent(id));
            else mem.drop(NEXT);
          } else if (here === "ViewObjectTypeAttributeList-Init") {
            const f = document.querySelector('input[name="AttrDefSearchForm_SearchTerm"]'), go = document.querySelector('button[name="find"], input[name="find"]');
            if (f && go) { f.value = n.id; go.click(); } else mem.drop(NEXT);
          } else if (here === "ViewObjectTypeAttributeList-Dispatch") {
            mem.drop(NEXT);
            const a = [...document.querySelectorAll('a[href*="AttributeDefinitionUUID="]')].find((x) => x.textContent.trim() === n.id);
            if (a) show(() => a.closest("tr") || a);
          }
        }
      }
      // Put the text in the form's empty fields, as if typed. Never saves, and
      // never touches a field that has something in it.
      const inputs = (root, sel) => {
        const out = [...root.querySelectorAll(sel)];
        root.querySelectorAll("*").forEach((e) => { if (e.shadowRoot) out.push(...inputs(e.shadowRoot, sel)); });
        return out;
      };
      const usable = (e) => e.getClientRects().length > 0 && !e.disabled && !e.readOnly;
      function formField(spec) {
        if (spec[0] !== "@") return inputs(document, 'input[name="' + CSS.escape(spec) + '"]').find(usable) || null;
        // A classic form: the row that has this attribute's label, and no other's.
        const label = [...document.querySelectorAll(L.part("form.id"))].find((x) => x.getAttribute("data-dw-tooltip") === spec.slice(1));
        for (let tr = label && label.closest("tr"); tr && tr.querySelectorAll(L.part("form.id")).length === 1; tr = tr.parentElement.closest("tr")) {
          const f = [...tr.querySelectorAll("input[type=text], input:not([type])")].find(usable);
          if (f) return f;
        }
        return null;
      }
      async function fillIn(specs, text, until) {
        const first = await until(() => formField(specs[0]), 15e3);
        if (!first) return;
        const put = () => specs.forEach((s) => {
          const f = formField(s);
          if (!f || f.value) return;
          f.value = f.maxLength > 0 ? text.slice(0, f.maxLength) : text;
          ["input", "change"].forEach((t) => f.dispatchEvent(new Event(t, { bubbles: true, composed: true })));
        });
        put();
        // The ID can't be changed once saved: leave it selected, ready to retype.
        first.focus(); first.select();
        // A form that was still loading may have emptied its fields again.
        setTimeout(() => { if (!signal.aborted && first.isConnected && !first.value && first.matches(":focus")) { put(); first.select(); } }, 700);
      }
      function show(find) {
        ctx.pageCSS("sfcc-search-found", pageCSS(ctx.dark ? "#6aaef0" : "#0b6bcb"));
        // BM's grids draw their rows short and then let them grow, which pushes
        // the row away again: hold it in the middle until the page is still, or
        // until the user takes over.
        const hands = new AbortController(), end = Date.now() + 10e3;
        ["wheel", "pointerdown", "keydown", "touchstart"].forEach((t) => window.addEventListener(t, () => hands.abort(), { capture: true, passive: true, signal: hands.signal }));
        let el = null, top = null, still = 0;
        const off = () => { hands.abort(); if (el) el.removeAttribute(MARK); };
        signal.addEventListener("abort", off, { once: true });
        (function hold() {
          if (signal.aborted) return;
          const now = find();
          if (now && now !== el) { if (el) el.removeAttribute(MARK); el = now; el.setAttribute(MARK, ""); top = null; }
          if (el && !hands.signal.aborted) {
            const t = el.getBoundingClientRect().top;
            if (top === null || Math.abs(t - top) > 2) { el.scrollIntoView({ block: "center" }); top = el.getBoundingClientRect().top; still = 0; } else still++;
          }
          if (hands.signal.aborted || still > 15 || Date.now() > end) setTimeout(off, 5000);
          else setTimeout(hold, 150);
        })();
      }

      /* ---------- the box ---------- */
      function build() {
        const ui = ctx.ui;
        style = style || ui.css(CSS_);
        box = h("div", "sp");
        const b = h("div", "sp-box"); b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true"); b.setAttribute("aria-label", "Search Business Manager");
        const top = h("div", "sp-top");
        scopeEl = h("button", "sp-scope"); scopeEl.type = "button"; scopeEl.hidden = true;
        scopeEl.addEventListener("click", () => deep() ? outOf() : narrow("", true));
        input = h("input"); input.type = "text"; input.placeholder = "Search Business Manager"; input.spellcheck = false; input.autocomplete = "off"; input.maxLength = 100;
        [["role", "combobox"], ["aria-expanded", "true"], ["aria-controls", "sp-list"], ["aria-autocomplete", "list"], ["aria-label", "Search Business Manager"]].forEach(([k, v]) => input.setAttribute(k, v));
        gear = h("button", "sp-gear"); gear.type = "button"; gear.title = "Search settings"; gear.setAttribute("aria-label", "Search settings"); gear.append(icon(GEAR, ""));
        gear.addEventListener("click", () => setUp(true));
        top.append(icon("M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", "sp-lens"), scopeEl, input, gear);
        const top2 = h("div", "sp-top"), done = h("button", "sp-done", "Done"); done.type = "button"; done.addEventListener("click", () => setUp(false));
        top2.append(h("h2", "", "Search settings"), done); top2.hidden = true;
        const top3 = h("div", "sp-top"), go = h("button", "sp-chev"), name = h("h2", "long"), there = h("button", "sp-done", "Open in BM"); top3.hidden = true;
        go.type = there.type = "button"; go.title = "Back to the search"; go.setAttribute("aria-label", go.title); go.append(icon("M15 5l-7 7 7 7", ""));
        go.addEventListener("click", leave_); there.addEventListener("click", () => { if (held()) nag(); else open(false, about); });
        top3.append(go, name, there); edTop = { name, foot: h("div", "sp-foot sp-act") }; edTop.foot.hidden = true; tops = [top, top2, top3];
        edEl = h("div", "sp-ed"); edEl.tabIndex = -1; edEl.hidden = true;
        ed = L.prefEditor ? L.prefEditor({ body: edEl, foot: edTop.foot, sites: () => Array.isArray(st.availableSites) ? st.availableSites : [], site: () => site, production: () => st.isProductionInstance }) : null;
        setEl = h("div", "sp-set"); setEl.hidden = true;
        list = h("div", "sp-list"); list.id = "sp-list"; list.setAttribute("role", "listbox"); list.setAttribute("aria-label", "Results");
        const foot = h("div", "sp-foot"), keys = h("div", "sp-keys");
        status = h("span"); status.setAttribute("role", "status");
        const mac = /Mac/.test(navigator.platform);
        hints = {};
        [["back", "←", "Back"], ["near", "→", "Connections"], ["tab", "Tab", "Only this kind"], ["copy", mac ? "⌘ C" : "Ctrl C", "Copy ID"], ["tabbed", mac ? "⌘ Enter" : "Ctrl Enter", "New tab"], ["fav", mac ? "⌘ D" : "Ctrl D", "Favourite"]].forEach(([id, k, t]) => { const s = hints[id] = h("span"); s.append(h("kbd", "", k), " " + t); keys.append(s); });
        foot.append(status, keys);
        // With the mouse too.
        [[hints.near, () => { if (flat[sel]) onward(flat[sel]); }], [hints.back, outOf]].forEach(([el, fn]) => { el.className = "sp-do"; el.addEventListener("click", fn); });
        // One set of listeners for all rows. A row can be redrawn between press
        // and release, so what was pressed is what opens.
        const rowAt = (e) => { const r = e.target.closest && e.target.closest(".sp-r"); return r ? +r.dataset.n : -1; };
        // A mouse that only lies where the box opens doesn't choose anything.
        let mouse = "";
        list.addEventListener("mousemove", (e) => { const at = e.clientX + "," + e.clientY, still = !mouse || mouse === at; mouse = at; if (still) return; const i = rowAt(e); if (i >= 0 && i !== sel) { moved = true; choose(i, false); } });
        list.addEventListener("scroll", () => { if (list.scrollHeight - list.scrollTop - list.clientHeight < 400) grow(); }, { passive: true });
        list.addEventListener("mousedown", (e) => { const i = rowAt(e); down = i >= 0 ? flat[i] : null; });
        list.addEventListener("click", (e) => {
          const more = e.target.closest && e.target.closest("button[data-k]");
          if (more) narrow(more.dataset.k, true);
          else if (down && e.target.closest(".sp-star")) favour(down);
          else if (down) open(e.ctrlKey || e.metaKey, down);
        });
        list.addEventListener("auxclick", (e) => { if (e.button === 1 && down) open(true, down); });
        b.append(top, top2, top3, list, setEl, edEl, foot, edTop.foot);
        box.append(b);
        box.addEventListener("mousedown", (e) => { if (e.target === box) { e.preventDefault(); if (held()) nag(); else close(); } else if (face !== 2 && e.target !== input) e.preventDefault(); });
        input.addEventListener("input", () => {
          const s = !scope && !deep() && S.readScope(input.value);
          moved = false; note = want = null; limit = FIRST;
          if (s) { input.value = s.rest; narrow(s.k, true); return; }
          list.scrollTop = 0;
          askLive(); render();
        });
        // BM's and other extensions' shortcuts stay out of it.
        ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => { if (t === "keydown") [key, setupKey, valuesKey][face](e); e.stopPropagation(); }));
        ui.layer.append(box);
      }
      function key(e) {
        if (e.isComposing) return;
        // On to the results: Ctrl+C is about them now, not about selected text.
        const leaveText = () => { if (input.selectionStart !== input.selectionEnd) input.setSelectionRange(input.value.length, input.value.length); };
        const step = (d) => { want = null; leaveText(); if (sel + d >= flat.length) grow(); if (flat.length) { moved = true; choose((sel + d + flat.length) % flat.length, true); } };
        const jump = (d) => { want = null; leaveText(); if (sel + d >= flat.length) grow(); if (flat.length) { moved = true; choose(Math.max(0, Math.min(flat.length - 1, sel + d)), true); } };
        if (e.key === "Escape") close();
        else if (e.key === "ArrowDown") step(1);
        else if (e.key === "ArrowUp") step(-1);
        else if (e.key === "PageDown") jump(8);
        else if (e.key === "PageUp") jump(-8);
        else if (e.key === "Enter") enter(e.ctrlKey || e.metaKey);
        else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "c" || e.key === "C") && input.selectionStart === input.selectionEnd && copyable(flat[sel])) copy(flat[sel].id);
        else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "d" || e.key === "D")) { if (flat[sel]) favour(flat[sel]); }
        else if (e.key === "Delete" && e.shiftKey && input.selectionStart === input.value.length) { if (flat[sel]) forget(flat[sel]); }
        // At the end of what's typed, Right goes on to what this is connected to.
        else if (e.key === "ArrowRight" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && input.selectionStart === input.value.length && flat[sel] && (near.can(flat[sel]) || canSet(flat[sel]))) onward(flat[sel]);
        else if (deep() && (e.key === "ArrowLeft" || e.key === "Backspace") && !input.selectionEnd && !input.selectionStart) outOf();
        else if (e.key === "Tab" && deep()) { if (e.shiftKey) outOf(); }
        else if (e.key === "Tab") {
          const to = tab();
          if (e.shiftKey) { if (scope) narrow("", true); }
          else if (to) { input.value = to.rest; narrow(to.k, true); }
        } else if (e.key === "Backspace" && scope && !input.value) narrow("", true);
        else return;
        e.preventDefault();
      }
      // Enter right after pasting an ID: BM's answer is still on its way. When
      // what's there is no more than a guess, wait for it.
      const sure = () => flat.length > 0 && (moved || !input.value.trim() || view[0].fit >= 0.75);
      function enter(newTab) {
        if (sure() || !pending()) { if (flat.length) open(newTab); return; }
        want = { newTab }; note = null; say();
      }
      async function copy(id) {
        try { await navigator.clipboard.writeText(id); note = { text: "Copied " + id }; } catch (e) { note = { bad: true, text: "The browser didn't allow copying." }; }
        if (box) say();
      }
      function show_() {
        if (box) { if (!face) { input.select(); input.focus(); } return; }
        back = document.activeElement;
        failed = ""; Object.keys(broke).forEach((k) => delete broke[k]); note = want = down = lit = null; drawn = { key: "", end: "", n: 0 }; limit = FIRST; shown = { on: "", keys: [] }; scope = ""; sel = -1; moved = false; miss = ""; face = 0; about = null;
        readPage(); answer = null; near.clear();
        build(); render();
        input.focus();
        requestAnimationFrame(() => { if (box && !face) input.focus(); });
        readRecent(render);
        fillLists();
        again();
      }
      function close() {
        if (!box) return;
        clearTimeout(timer); timer = 0; want = null;
        if (going) { going.abort(); going = null; waiting = 0; }
        if (frame) { cancelAnimationFrame(frame); frame = 0; }
        if (ed) ed.close();
        box.remove(); box = ed = null; face = 0;
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }

      // First in line for the key: BM opens its app launcher with it.
      window.addEventListener("keydown", (e) => {
        if (!isKey(e) || (!box && inEditor())) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (held()) nag(); else if (box) close(); else show_();
      }, { capture: true, signal });
      window.addEventListener("beforeunload", (e) => { if (held()) { e.preventDefault(); e.returnValue = ""; } }, { signal });
      ctx.ready(arrive);
      ctx.ready(askHere);
      L.tools.search = { open: () => { show_(); setUp(true); }, items: [{ id: "settings", t: "Search settings", w: "options learn teach remember my own words synonyms change edit site preferences" }] };

      return {
        update(c) { ctx = Object.assign(ctx, { dcfg: c.dcfg, settings: c.settings, dark: c.dark, state: c.state }); },
        busy: held,
        stop() { close(); near.stop(); if (style) style.remove(); delete L.tools.search; },
        ask(msg) {
          if (msg.type === "open") { show_(); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();
