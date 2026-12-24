/* Tools › Category map: a catalog's categories drawn as a map, from left to
   right. Press one to see its products as pictures; press a product and every
   category it's in lights up. Drag a category to another place, drag products
   to another category or into another order, paste a list of IDs, start a new
   category. BM shows one category at a time and moves nothing by dragging.

   Nothing changes in BM before you press Save. Every edit waits in the page and
   can be taken back. Save first looks whether somebody else changed one of the
   same categories meanwhile, then sends the changes one by one through BM's own
   API with your rights (L.send), reads the result again, and can undo it. When
   something fails halfway it stops: what's done is done, the rest still waits.
   Where BM doesn't allow it, the same changes can be downloaded as a file for
   BM's catalog import.

   Read: categories, products and catalogs from BM's API. Nothing is stored. The
   part without a page is in tree-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.tree || !L.images || !L.api) return;
  const T = L.tree, I = L.images, DATA = "data/v99_9/", enc = encodeURIComponent;
  const MOST = 2000, PART = 60, W = 196, GAP = 52, ROW = 40, TALL = 34, LOST = 10000;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const many = (n, one, more) => n.toLocaleString("en") + " " + (n === 1 ? one : more || one + "s");
  const said = (text) => Object.assign(new Error(text), { said: text });
  const ICONS = {
    lens: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", x: "M6 6l12 12|M18 6L6 18", plus: "M12 5v14|M5 12h14", minus: "M5 12h14", right: "M9.500 6l6 6-6 6",
    box: "M12 3.500 5 7.250v9.500l7 3.750 7-3.750v-9.500z|M5 7.250l7 3.750 7-3.750|M12 11v9.500", out: "M14 5h5v5|M19 5l-8 8|M17 14v5H5V7h5"
  };
  const icon = (name) => { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("class", "i"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); ICONS[name].split("|").forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }); return s; };

  const STYLE = `
    .tm { position: absolute; inset: 0; pointer-events: auto; background: var(--bg0); color: var(--fg); display: flex; flex-direction: column; font-size: 13px; line-height: 18px; }
    .tm [hidden] { display: none !important; }
    .tm svg.i { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .tm button { font: inherit; }
    .tm .btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; box-sizing: border-box; padding: 0 11px; border-radius: 7px; text-decoration: none; white-space: nowrap; }
    .tm .btn.only { width: 32px; padding: 0; justify-content: center; }
    .tm .flat { border-color: transparent; background: transparent; }
    .tm .flat:hover:not(:disabled) { background: var(--bg2); }
    .tm-link { border: 0; background: none; padding: 0; color: var(--acc); cursor: pointer; text-decoration: none; text-align: left; }
    .tm-link:hover { text-decoration: underline; }
    .tm-top { flex: none; background: var(--bg); border-bottom: 1px solid var(--line); padding: 0 12px 0 20px; position: relative; z-index: 3; }
    .tm-row { display: flex; align-items: center; gap: 10px; min-height: 56px; }
    .tm-row h2 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; }
    .tm-row select { height: 34px; max-width: 260px; margin-left: 8px; }
    .tm-find { position: relative; flex: 0 1 380px; margin-right: auto; }
    .tm-find > svg { position: absolute; left: 10px; top: 8px; color: var(--mut); }
    .tm-find input { width: 100%; box-sizing: border-box; height: 34px; padding: 0 12px 0 35px; border-radius: 8px; background: var(--bg0); }
    .tm-hits { position: absolute; left: 0; right: 0; top: 40px; max-height: 60vh; overflow: auto; padding: 5px; border-radius: 9px; background: var(--bg); border: 1px solid var(--line); box-shadow: var(--shadow); }
    .tm-hits h4 { margin: 7px 9px 3px; font-size: 12px; font-weight: 600; color: var(--mut); }
    .tm-hits button { display: flex; align-items: center; gap: 9px; width: 100%; border: 0; background: none; color: inherit; text-align: left; padding: 6px 9px; border-radius: 6px; cursor: pointer; }
    .tm-hits button:hover, .tm-hits button:focus-visible { background: var(--bg2); }
    .tm-hits button span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tm-hits button span + span { color: var(--mut); margin-left: auto; max-width: 50%; }
    .tm-hits img { width: 28px; height: 28px; object-fit: contain; background: #fff; border-radius: 4px; flex: none; }
    .tm-say { color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    .tm-say.bad { color: var(--warn); }
    .tm-what { display: flex; align-items: center; gap: 22px; min-height: 38px; }
    .tm-what > button { align-self: stretch; border: 0; border-bottom: 2px solid transparent; border-top: 2px solid transparent; background: none; padding: 0; color: var(--mut); cursor: pointer; white-space: nowrap; }
    .tm-what > button:hover { color: var(--fg); }
    .tm-what > button[aria-pressed=true] { color: var(--fg); font-weight: 600; border-bottom-color: var(--acc); }
    .tm-what > button b { margin-left: 5px; font-weight: 400; color: var(--mut); font-variant-numeric: tabular-nums; }
    .tm-what > button b.warn { color: var(--warn); font-weight: 600; }
    .tm-zoom { display: flex; align-items: center; gap: 2px; margin-left: auto; color: var(--mut); }
    .tm-zoom .btn { height: 28px; color: var(--mut); } .tm-zoom .btn.only { width: 28px; }
    .tm-zoom .btn:hover { color: var(--fg); }
    .tm-zoom output { min-width: 38px; text-align: center; font-variant-numeric: tabular-nums; font-size: 12px; }

    .tm-main { flex: 1; min-height: 0; display: flex; position: relative; }
    .tm-map { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; position: relative; }
    .tm-in { position: relative; margin: 24px 60px 80px 24px; }
    .tm-in > svg { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
    .tm-in > svg path { fill: none; stroke: var(--line); stroke-width: 1.5; transition: d .18s ease-out; }
    .tm-in > svg path.on { stroke: var(--acc); stroke-width: 2; }
    .tm-n { position: absolute; left: 0; top: 0; width: ${W}px; height: ${TALL}px; box-sizing: border-box; display: flex; align-items: center; gap: 7px; padding: 0 3px 0 11px; border-radius: 8px;
      background: var(--bg); border: 1px solid var(--line); cursor: pointer; user-select: none; transition: transform .18s ease-out, opacity .12s; }
    .tm-n:hover { border-color: var(--mut); }
    .tm-n:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
    .tm-n .t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tm-n .n { color: var(--mut); font-size: 12px; font-variant-numeric: tabular-nums; }
    .tm-n .n.none { color: var(--warn); }
    .tm-n .k { display: inline-flex; align-items: center; justify-content: center; align-self: stretch; min-width: 24px; margin: 3px 0; border-radius: 6px; color: var(--mut); }
    .tm-n .k:hover { background: var(--bg2); color: var(--fg); }
    .tm-n .k svg { width: 14px; height: 14px; transition: transform .15s; } .tm-n[aria-expanded=true] .k svg { transform: rotate(180deg); }
    .tm-n.off, .tm-n.shut { background: transparent; border-style: dashed; } .tm-n.off .t, .tm-n.shut .t { color: var(--mut); }
    .tm-n .f { font-size: 11px; color: var(--warn); }
    .tm-n .c { width: 7px; height: 7px; border-radius: 50%; background: var(--acc); flex: none; }
    .tm-n.way { border-color: var(--acc); }
    .tm-n[aria-selected=true] { background: var(--acc); border-color: var(--acc); border-style: solid; } .tm-n[aria-selected=true] :is(.t, .n, .f, .k) { color: var(--on); } .tm-n[aria-selected=true] .c { background: var(--on); }
    .tm-n[aria-selected=true] .k:hover { background: transparent; }
    .tm-n.lit { border-color: var(--acc); border-style: solid; box-shadow: 0 0 0 3px var(--tint); } .tm-n.lit .t { color: var(--fg); font-weight: 600; } .tm-n.lit[aria-selected=true] .t { color: var(--on); }
    .tm-n.near { border-color: var(--acc); }
    .tm-n.dim { opacity: .5; }
    .tm-n.held { opacity: .4; }
    .tm-n.into { box-shadow: 0 0 0 3px var(--acc); }
    .tm-n.over::before, .tm-n.under::after { content: ""; position: absolute; left: 0; right: 0; height: 3px; border-radius: 2px; background: var(--acc); } .tm-n.over::before { top: -5px; } .tm-n.under::after { bottom: -5px; }
    .tm-map.aim .tm-n { cursor: copy; } .tm-map.aim .tm-n:hover { box-shadow: 0 0 0 3px var(--acc); }
    .tm-none { padding: 60px 24px; color: var(--mut); max-width: 520px; }
    .tm-aim { position: absolute; left: 24px; bottom: 20px; z-index: 2; display: flex; align-items: center; gap: 14px; padding: 7px 8px 7px 14px; border-radius: 9px; background: var(--acc); color: var(--on); box-shadow: var(--shadow); font-weight: 600; }
    .tm-aim .btn { height: 28px; background: transparent; color: inherit; border-color: currentColor; }
    .tm-ask { position: fixed; z-index: 5; padding: 5px; border-radius: 9px; background: var(--bg); border: 1px solid var(--line); box-shadow: var(--shadow); min-width: 190px; }
    .tm-ask p { margin: 5px 9px 6px; color: var(--mut); font-size: 12px; max-width: 240px; }
    .tm-ask button { display: block; width: 100%; border: 0; background: none; color: inherit; text-align: left; padding: 7px 9px; border-radius: 6px; cursor: pointer; }
    .tm-ask button:hover, .tm-ask button:focus-visible { background: var(--bg2); }

    .tm-side { flex: none; width: min(460px, 44vw); display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); min-height: 0; outline: none; }
    .tm-body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 0 18px 18px; scrollbar-width: thin; }
    .tm-head { display: flex; align-items: flex-start; gap: 4px; padding: 13px 10px 10px 18px; }
    .tm-head > div { flex: 1; min-width: 0; }
    .tm-head .way { font-size: 12px; color: var(--mut); }
    .tm-head .way button { color: var(--mut); font-size: 12px; } .tm-head .way button:hover { color: var(--fg); }
    .tm-head h3 { margin: 1px 0 0; font-size: 16px; line-height: 22px; font-weight: 600; overflow-wrap: anywhere; }
    .tm-head .sub { display: flex; flex-wrap: wrap; gap: 2px 14px; margin-top: 2px; color: var(--mut); }
    .tm-set { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 9px 14px; padding: 4px 0 14px; }
    .tm-set input[type=text] { height: 30px; box-sizing: border-box; width: 100%; }
    .tm-tick { display: flex; align-items: center; gap: 7px; } .tm-tick input { margin: 0; accent-color: var(--acc); }
    .tm-set .two { display: flex; flex-wrap: wrap; gap: 6px 18px; }
    .tm-do { display: flex; flex-wrap: wrap; gap: 6px; }
    .tm-warn { color: var(--warn); margin: 0 0 12px; }
    .tm-bar { position: sticky; top: 0; z-index: 1; background: var(--bg); border-top: 1px solid var(--line); margin: 0 -18px; padding: 11px 18px 10px; }
    .tm-bar h4 { margin: 0 auto 0 0; font-size: 14px; line-height: 32px; font-weight: 600; } .tm-bar h4 span { font-weight: 400; color: var(--mut); margin-left: 6px; }
    .tm-also { margin: 9px 0 0; } .tm-also b { font-weight: 600; } .tm-also button + button::before { content: ", "; color: var(--mut); display: inline-block; white-space: pre; }
    .tm-goods { display: grid; grid-template-columns: repeat(auto-fill, minmax(116px, 1fr)); gap: 14px 12px; margin-top: 4px; align-items: start; }
    .tm-p { position: relative; min-width: 0; border: 0; padding: 0; background: none; color: inherit; text-align: left; cursor: pointer; }
    .tm-shot { position: relative; display: flex; align-items: center; justify-content: center; aspect-ratio: 1; background: #fff; color: #5c6570; border-radius: 8px; margin-bottom: 6px; overflow: hidden; text-align: center; font-size: 12px; box-shadow: 0 0 0 1px var(--line); }
    .tm-shot img { width: 100%; height: 100%; object-fit: contain; display: block; pointer-events: none; }
    .tm-shot.empty { background: var(--bg0); color: var(--mut); }
    .tm-p:hover .tm-shot { box-shadow: 0 0 0 2px var(--mut); }
    .tm-p[aria-pressed=true] .tm-shot { box-shadow: 0 0 0 3px var(--acc); }
    .tm-p:focus-visible { outline: none; } .tm-p:focus-visible .tm-shot { box-shadow: 0 0 0 3px var(--acc); }
    .tm-p.to::before { content: ""; position: absolute; left: -8px; top: 0; bottom: 0; width: 3px; border-radius: 2px; background: var(--acc); }
    .tm-p.held { opacity: .4; }
    .tm-p .nm { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12px; line-height: 16px; }
    .tm-p .id { display: flex; justify-content: space-between; gap: 6px; color: var(--mut); font-size: 12px; line-height: 16px; } .tm-p .id span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tm-p .id span + span { white-space: nowrap; }
    .tm-p .id .warn { color: var(--warn); }
    .tm-p .new { position: absolute; left: 6px; top: 6px; background: var(--acc); color: var(--on); font-size: 11px; line-height: 16px; padding: 0 6px; border-radius: 8px; }
    .tm-list { margin: 0; padding: 0; list-style: none; } .tm-list li { display: flex; align-items: center; gap: 10px; min-height: 40px; border-top: 1px solid var(--line); } .tm-list li > div { flex: 1; min-width: 0; } .tm-list small { color: var(--mut); font-size: 12px; margin-left: 8px; }
    .tm-big { height: min(30vh, 260px); margin-bottom: 14px; aspect-ratio: auto; }
    .tm textarea { width: 100%; box-sizing: border-box; min-height: 110px; resize: vertical; font: inherit; color: var(--fg); background: var(--bg0); border: 1px solid var(--line); border-radius: 7px; padding: 8px 10px; }
    .tm-form { padding: 2px 0 14px; } .tm-form label { display: block; margin: 0 0 4px; } .tm-form input[type=text] { width: 100%; box-sizing: border-box; height: 32px; margin-bottom: 10px; } .tm-form .tm-do { margin-top: 9px; }

    .tm-tray { flex: none; background: var(--bg); border-top: 1px solid var(--line); padding: 11px 14px 11px 20px; position: relative; z-index: 2; }
    .tm-tray .row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
    .tm-tray .row p { flex: 1; min-width: 240px; margin: 0; overflow-wrap: anywhere; } .tm-tray .row p b { font-weight: 600; } .tm-tray .row p small { display: block; font-size: 12px; color: var(--mut); } .tm-tray .bad { color: var(--bad); } .tm-tray small.warn, .tm-tray .row p small.warn { color: var(--warn); }
    .tm-tray ul { margin: 10px 0 2px; padding: 10px 0 0; list-style: none; border-top: 1px solid var(--line); max-height: 26vh; overflow: auto; } .tm-tray li { padding: 3px 0; }
    @media (max-width: 900px) { .tm-side { position: absolute; inset: 0 0 0 auto; width: min(460px, 100%); z-index: 2; box-shadow: var(--shadow); } }
    @media (prefers-reduced-motion: reduce) { .tm-n, .tm-in > svg path, .tm-n .k svg { transition: none; } }
  `;

  L.register({
    id: "tree",
    frames: "top",
    start(ctx) {
      const signal = ctx.signal;
      const WHAT = [["all", "All"], ["off", "Offline"], ["shut", "Hidden by a parent"], ["empty", "No products"], ["unlisted", "Not in the menu"], ["lost", "Products in no category"]];
      let box = null, style = null, els = {}, back = null, work = null, frame = 0, apps = {}, site = "";
      let catalogs = [], catalog = "", top = "", reading = false, problem = "", menus = false;
      let was = null, now = null, past = [];                 // as BM has it, as it's here, and the steps before that
      let counts = new Map(), counted = new Set();           // products in a category, and who was asked
      let load = new Map(), info = new Map(), asked = new Set(); // categories being read; products: name, picture, categories
      let open = new Set(), what = "all", zoom = 1, sel = null, picked = new Set(), last = "", shown = PART, form = "", typed = {};      // typed: what's in the form, as the panel is drawn again
      let held = null, aim = null, hitsFor = 0, trayKey = "", nodes = new Map(), lines = new Map(), sideKey = "", lost = null;
      let saving = null, note = null, undo = null, half = null, listed = false, goal = null; // half: where to go back to after a save that stopped halfway

      /* ---------- reading ---------- */
      const q1 = (f, v) => ({ term_query: { fields: [f], operator: "is", values: [v] } });
      const bad = (e) => e.said || (e.status === 401 ? "BM says you're signed out." : e.status === 403 ? "You don't have access to this in BM." : "BM didn't answer as expected" + (e.status ? " (" + e.status + ")" : "") + ".");
      async function first() {
        const go = (work = new AbortController()).signal;
        reading = true; problem = ""; paint();
        try {
          const [s, c] = await Promise.all([
            L.kept("catalog of " + site, 30 * 60e3, () => L.api(DATA + "sites/" + enc(site) + "?select=" + enc("(site_catalog_id)"), null, go)).catch((e) => { if (e.status === 401 || e.name === "AbortError") throw e; return {}; }),
            L.kept("catalogs", 30 * 60e3, () => L.api(DATA + "catalogs?count=200&select=" + enc("(total,data.(id,name,root_category,owned_product_count))"), null, go)).catch((e) => { if (e.status === 401 || e.name === "AbortError") throw e; return {}; })
          ]);
          catalogs = (c.data || []).filter((x) => x && x.id).map((x) => ({ id: String(x.id), name: T.text(x.name) || String(x.id), root: x.root_category ? String(x.root_category) : "", owns: x.owned_product_count || 0, mine: x.id === s.site_catalog_id }));
          if (s.site_catalog_id && !catalogs.some((x) => x.mine)) catalogs.unshift({ id: String(s.site_catalog_id), name: String(s.site_catalog_id), root: "", owns: 0, mine: true });
          catalogs.sort((a, b) => b.mine - a.mine || a.name.localeCompare(b.name));
          if (!catalogs.length) throw said("There's no catalog here that you may see.");
          els.catalog.replaceChildren(...catalogs.map((x) => { const o = h("option", "", x.name + (x.mine ? " (this site)" : "")); o.value = x.id; return o; }));
          els.catalog.hidden = catalogs.length < 2;
          await read((goal && catalogs.find((x) => x.id === goal.catalog) || catalogs[0]).id);
        } catch (e) { if (e.name === "AbortError") return; reading = false; problem = bad(e); paint(); }
      }
      async function categories(go) {
        const out = [], pick = (more) => "(id,name,parent_category_id,position,online" + more + ")";
        const search = (more) => async (start) => { const j = await L.api(DATA + "category_search", { query: q1("catalog_id", catalog), start, count: 200, sorts: [{ field: "id", sort_order: "asc" }], select: "(total,hits." + pick(more) + ")" }, go); return [j.hits || [], j.total || 0]; };
        const list = async (start) => { const j = await L.api(DATA + "catalogs/" + enc(catalog) + "/categories?start=" + start + "&count=200&select=" + enc("(total,data." + pick("") + ")"), null, go); return [j.data || [], j.total || 0]; };
        // An attribute this BM doesn't have, or a search it doesn't allow.
        let get = null, one = null, why = null;
        for (const way of [search(",c_showInMenu"), search(""), list]) { try { one = await way(0); get = way; break; } catch (e) { if (e.status === 401 || e.name === "AbortError") throw e; why = why || e; } }
        if (!get) throw why;
        out.push(one[0]);
        const rest = [];
        for (let n = 200; n < Math.min(one[1], 10000); n += 200) rest.push(get(n).then((r) => { out[n / 200] = r[0]; els.say.textContent = "Reading categories…"; }));
        await Promise.all(rest);
        return out.flat();
      }
      async function read(id, keep) {
        if (work) work.abort();
        const go = (work = new AbortController()).signal;
        catalog = id; reading = true; problem = ""; was = now = null; past = []; counts = new Map(); counted = new Set(); load = new Map(); info = new Map(); asked = new Set(); lost = null; note = undo = half = null; aim = null; form = ""; picked = new Set();
        nodes.forEach((n) => n.remove()); nodes = new Map(); lines.forEach((l) => l.remove()); lines = new Map();
        if (!keep) { sel = null; what = "all"; open = new Set(); }
        els.catalog.value = id; paint();
        try {
          const t = T.build(await categories(go), (catalogs.find((c) => c.id === id) || {}).root);
          top = t.top; was = now = { cats: t.cats, goods: new Map() };
          menus = [...t.cats.values()].some((c) => c.menu !== null);
          open.add(top);
          if (sel && !(sel.kind === "cat" && t.cats.has(sel.id))) sel = null;
        } catch (e) { if (e.name === "AbortError") return; problem = bad(e); }
        reading = false; paint();
        if (was && !keep) startAt();
        else if (was && sel && sel.kind === "cat" && sel.id !== top) need(sel.id).catch(() => {});
      }
      // Opened for a category from the search, or on its own screen in BM: begin there.
      function startAt() {
        if (goal) { const to = goal; goal = null; if (was.cats.has(to.id) && to.catalog === catalog) { go(to.id); return; } }
        const u = new URLSearchParams(location.search), id = u.get("category");
        if (id && was.cats.has(id) && (!u.get("catalog") || u.get("catalog") === catalog)) go(id);
      }
      const beyond = (id) => (load.get(id) || {}).more || 0;       // products of a category that has too many to read them all
      const count = (id) => now.goods.has(id) ? now.goods.get(id).ids.length + beyond(id) : counts.get(id);
      // How many products: only of those on the screen, or of all when that's asked.
      function askCounts(ids) {
        const go = work.signal, at = DATA + "catalogs/" + enc(catalog) + "/categories/";
        ids.filter((id) => id !== top && !counted.has(id) && was.cats.has(id)).forEach((id) => {
          counted.add(id);
          L.api(at + enc(id) + "/category_product_assignment_search", { query: { match_all_query: {} }, count: 1, select: "(total)" }, go)
            .catch((e) => { if (e.status === 401 || e.name === "AbortError") throw e; return L.api(DATA + "product_search", { query: { bool_query: { must: [q1("catalog_id", catalog), q1("category_id", id)] } }, count: 1, select: "(total)" }, go); })
            .then((j) => { counts.set(id, j.total || 0); paint(); }, () => {});
        });
      }
      // A category's products, all of them, before one of them can be moved.
      function need(id) {
        const l = load.get(id); if (l && !l.bad) return l.done;
        const go = work.signal, me = { bad: "", more: 0, order: true };
        load.set(id, me);
        const put = (g) => { counts.set(id, g.ids.length + me.more); const into = (s) => s.goods.has(id) ? s : { cats: s.cats, goods: new Map(s.goods).set(id, g) }; const at = past.map(into); was = into(was); now = into(now); past = at; };
        const all = async (ask) => { const [one, total] = await ask(0), parts = [one], rest = []; for (let n = 200; n < Math.min(total, MOST); n += 200) rest.push(ask(n).then((r) => { parts[n / 200] = r[0]; })); await Promise.all(rest); me.more = Math.max(0, total - MOST); return parts.flat(); };
        me.done = (async () => {
          try {
            if (!was.cats.has(id)) return;
            let g;
            try { g = T.goods(await all((start) => goodsPage(id, start, go))); }
            catch (e) {
              if (e.status === 401 || e.name === "AbortError") throw e;
              me.order = false;                                // known, but not in which order
              g = T.goods(await all(async (start) => { const j = await L.api(DATA + "product_search", { query: { bool_query: { must: [q1("catalog_id", catalog), q1("category_id", id)] } }, start, count: 200, sorts: [{ field: "id", sort_order: "asc" }], select: "(total,hits.(id))" }, go); return [(j.hits || []).map((x) => ({ product_id: x.id })), j.total || 0]; }));
            }
            if (me.more) me.order = false;
            put(g);
          } catch (e) { me.bad = bad(e); if (e.name !== "AbortError") throw e; } finally { paint(); }
        })();
        me.done.catch(() => {});
        return me.done;
      }
      // Of a category that has too many, only the first are known. Before products go
      // in or out, ask BM whether these are among the others: adding one that's there
      // already and then undoing that would take it out.
      async function sure(cat, ids) {
        const ask = beyond(cat) ? ids.filter((id) => was.goods.has(cat) && !was.goods.get(cat).ids.includes(id)) : [], go = work.signal, found = [];
        for (let i = 0; i < ask.length; i += 100) {
          const j = await L.api(DATA + "product_search", { query: { bool_query: { must: [q1("catalog_id", catalog), q1("category_id", cat), { term_query: { fields: ["id"], operator: "one_of", values: ask.slice(i, i + 100) } }] } }, count: 200, select: "(total,hits.(id))" }, go);
          (j.hits || []).forEach((x) => found.push(String(x.id)));
        }
        if (!found.length || !was) return;
        load.get(cat).more = Math.max(0, beyond(cat) - found.length);
        // In every state, or it would look like something the user did.
        const at = past.map((s) => T.add(s, cat, found)); was = T.add(was, cat, found); now = T.add(now, cat, found); past = at;
      }
      const goodsPage = async (id, start, go) => { const j = await L.api(DATA + "catalogs/" + enc(catalog) + "/categories/" + enc(id) + "/category_product_assignment_search", { query: { match_all_query: {} }, start, count: 200, sorts: [{ field: "product_id", sort_order: "asc" }], select: "(total,hits.(product_id,position))" }, go); return [j.hits || [], j.total || 0]; };
      // Names, pictures and categories, only of products that are shown.
      const FULL = "(total,hits.(id,name,online_flag,type.(**),image.(**),image_groups.(**),assigned_categories.(**),primary_categories.(**),primary_category_id))";
      const products = (query, start, n, go) => { const ask = (expand) => L.api(DATA + "product_search", { query, start, count: n, expand, sorts: [{ field: "id", sort_order: "asc" }], select: FULL }, go); return ask(["images", "categories"]).catch((e) => { if (e.status !== 400) throw e; return ask(["images"]); }); };
      function known(x) {
        const f = x.online_flag, on = f && typeof f === "object" ? (site in f ? f[site] : f.default) : f, p = I.product(Object.assign({}, x, { type: null }), location.origin), home = T.homes(x, catalog);
        const o = { id: String(x.id), name: p.name, small: p.small, file: p.file, on: on !== false, cats: home.cats, main: home.main, variant: !!(x.type && (x.type.variant || x.type.variation_group)) };
        info.set(o.id, o); asked.add(o.id); return o;
      }
      function askInfo(ids) {
        const list = ids.filter((id) => !asked.has(id)), go = work.signal;
        for (let i = 0; i < list.length; i += 100) {
          const some = list.slice(i, i + 100); some.forEach((id) => asked.add(id));
          products({ term_query: { fields: ["id"], operator: "one_of", values: some } }, 0, some.length, go).then((j) => { (j.hits || []).forEach(known); paint(); }, () => {});
        }
      }
      // Which categories a product is in, with the changes made here.
      function homesOf(id) {
        const i = info.get(id), out = new Set(i && i.cats || []);
        now.goods.forEach((g, c) => { if (g.ids.includes(id)) out.add(c); else if (!beyond(c) || was.goods.has(c) && was.goods.get(c).ids.includes(id)) out.delete(c); });
        return [...out].filter((c) => now.cats.has(c));
      }
      // Online products that are in no category of this catalog: nobody finds them.
      async function readLost(from) {
        const go = work.signal, me = lost = { from, list: [], done: 0, total: 0, busy: true, bad: "", says: false };
        paint();
        try {
          const query = { bool_query: { must: [q1("catalog_id", from), q1("online_flag", true)] } };
          const page = async (start) => { const j = await products(query, start, 200, go); if (lost !== me) return; me.total = j.total || 0; (j.hits || []).map(known).forEach((p) => { if (p.cats) me.says = true; if (!p.variant && !(p.cats && p.cats.length)) me.list.push(p.id); }); me.done += (j.hits || []).length; paint(); };
          await page(0);
          const rest = []; for (let n = 200; n < Math.min(me.total, LOST); n += 200) rest.push(page(n));
          await Promise.all(rest);
          if (me.done && !me.says) { me.bad = "BM didn't say which categories these products are in."; me.list = []; }
        } catch (e) { if (e.name === "AbortError") return; me.bad = bad(e); }
        me.busy = false; paint();
      }

      /* ---------- editing ---------- */
      const changed = () => !!was && T.steps(was, now).length > 0;
      function edit(next) { if (next === now || saving) return false; past.push(now); now = next; note = null; undo = null; paint(); return true; }
      function takeBack() { if (!past.length || saving) return; now = past.pop(); note = null; if (sel && sel.kind === "cat" && !now.cats.has(sel.id)) sel = null; paint(); }
      const name = (id) => now.cats.has(id) ? now.cats.get(id).name : id;
      function tell(text, isBad) { note = { t: text, bad: isBad }; paint(); }
      async function putGoods(ids, to, from) {
        if (to === top) { tell("Products can't be in the catalog itself. Choose a category.", true); return; }
        try { await Promise.all([to].concat(from ? [from] : []).map(async (id) => { await need(id); await sure(id, ids); })); if (!now.goods.has(to) || from && !now.goods.has(from)) throw said("Press Read again."); } catch (e) { tell("Couldn't read the products there, so nothing was changed. " + bad(e), true); return; }
        let next = T.add(now, to, ids); const n = now.goods.get(to), had = ids.filter((x) => n && n.ids.includes(x)).length;
        if (from && from !== to) next = T.take(next, from, ids);
        if (!edit(next)) { if (had) tell(had === 1 ? "It's in “" + name(to) + "” already." : "They're in “" + name(to) + "” already."); return; }
        picked = new Set();
      }
      async function takeOut(ids, from) { try { await need(from); await sure(from, ids); } catch (e) { tell(bad(e), true); return; } edit(T.take(now, from, ids)); picked = new Set(); paint(); }
      // Dragging isn't for everybody, or for a category far away: press the button, then the place.
      const point = (t, fn) => { aim = { t, fn }; paint(); els.map.focus(); };
      const hit = (id) => { if (!aim) return false; const a = aim; aim = null; a.fn(id); paint(); return true; };
      const things = (ids) => ids.length === 1 ? "“" + ((info.get(ids[0]) || {}).name || ids[0]) + "”" : ids.length + " products";
      function moveCat(id, to, before) { const next = T.move(now, id, to, before); if (next === now) { if (T.isUnder(now.cats, to, id)) tell("A category can't go into itself.", true); return; } open.add(to); edit(next); }

      /* ---------- saving ---------- */
      const ready = (c) => menus || !c ? c : Object.assign(c, { menu: null });
      const catNow = async (id) => { try { return ready(T.category(await L.api(DATA + "catalogs/" + enc(catalog) + "/categories/" + enc(id) + "?levels=0"))); } catch (e) { if (e.status === 404) return null; throw e; } };
      async function goodsNow(id) { const out = []; for (let n = 0, total = 1; n < Math.min(total, MOST); n += 200) { const [l, t] = await goodsPage(id, n); out.push(...l); total = t; } return T.goods(out); }
      const FAULT = [[/Lock/i, "It's locked by another user in BM."], [/NotFound/i, "BM can't find it any more."]];
      const why = (e) => (FAULT.find(([re]) => re.test(e.fault || "")) || [])[1] || (e.status === 403 ? "BM doesn't let you change this here. You can download the changes as an import file instead." : e.status === 401 ? "BM says you're signed out." : (e.said || bad(e)));
      async function save(force, isUndo) {
        if (saving || !changed()) return;
        const from = was, to = now, all = T.steps(from, to), t = T.touched(from, to), made = all.filter((s) => s.do === "create").map((s) => s.id), had = { cats: new Map(), goods: new Map() }, me = saving = { done: 0, all: all.length, t: "Looking whether it's still the same in BM…" };
        note = null; undo = null; paint();
        let back = from;
        const cat = catalog, stop = () => !box || catalog !== cat;
        try {
          // One that we made and now remove again mustn't have got anything meanwhile.
          const gone = all.filter((s) => s.do === "delete").map((s) => s.id);
          const other = [], orders = t.goods.concat(gone.filter((id) => from.goods.has(id))).filter((id) => !load.has(id) || load.get(id).order);
          await Promise.all(gone.map(async (id) => { const j = await L.api(DATA + "catalogs/" + enc(catalog) + "/categories/" + enc(id) + "?levels=1").catch((e) => { if (e.status === 404) return {}; throw e; }); if ((j.categories || []).some((x) => !from.cats.has(String(x.id)))) other.push(id); }));
          const taken = [];
          await Promise.all(t.cats.map(async (id) => { const c = await catNow(id); had.cats.set(id, c); if (!T.sameCat(c, from.cats.get(id))) other.push(id); })
            .concat(orders.map(async (id) => { const g = await goodsNow(id); had.goods.set(id, g); if (!T.sameGoods(g, from.goods.get(id))) other.push(id); }))
            // Making one that exists by now would replace it.
            .concat(made.map(async (id) => { if (await catNow(id)) taken.push(id); })));
          if (stop()) { saving = null; return; }
          if (taken.length) { saving = null; note = { t: "Somebody made a category with the ID “" + taken[0] + "” in BM since you opened this. Nothing was changed. Give yours another ID, or read BM again.", bad: true, ask: "read" }; paint(); return; }
          if (other.length && !force) { saving = null; note = { t: "Somebody changed " + [...new Set(other)].slice(0, 3).map((id) => "“" + from.cats.get(id).name + "”").join(", ") + " in BM since you opened this.", bad: true, ask: true }; paint(); return; }
          // Where others changed something, Undo leaves that as it is.
          back = T.base(from, had.cats, had.goods); if (half && !other.length) back = T.fill(half, back);
        } catch (e) { saving = null; note = { t: "Nothing was changed. " + why(e), bad: true }; paint(); return; }
        // One after the other. Products going in or out have no order: a few at once.
        let failed = null, at = from;
        for (let i = 0; i < all.length && !failed && !stop();) {
          const same = /^(add|take)$/.test(all[i].do) ? all.slice(i, i + 4).filter((s) => s.do === all[i].do) : [all[i]];
          me.t = "";
          await Promise.all(same.map(async (op) => {
            const r = T.request(op, cat);
            try { await L.send(r.method, DATA + r.path, r.body, op.do === "create" ? { "x-dw-validate-existing": "true" } : null); at = T.apply(at, op); me.done++; paint(); }
            catch (e) { if (op.do === "take" && e.status === 404) { at = T.apply(at, op); me.done++; } else failed = failed || { e, op }; }
          }));
          i += same.length;
        }
        if (stop()) return;
        // What does BM have now?
        me.t = "Reading what BM has now…"; paint();
        const odd = new Set(), not = new Set(), ok = all.slice(0, failed ? all.indexOf(failed.op) : all.length).filter((s) => /^(create|set)$/.test(s.do));
        try {
          const cats = new Map(at.cats), goods = new Map(at.goods);
          await Promise.all([...new Set(t.cats.concat([...to.cats.keys()].filter((id) => !from.cats.has(id))))].filter((id) => at.cats.has(id)).map(async (id) => { const c = await catNow(id); if (c) { cats.set(id, Object.assign(c, { parent: at.cats.has(c.parent) ? c.parent : at.cats.get(id).parent })); } })
            .concat([...goods.keys()].filter((id) => t.goods.includes(id) && (!load.has(id) || load.get(id).order)).map(async (id) => { const g = await goodsNow(id); if (!T.sameGoods(g, at.goods.get(id))) odd.add(id); goods.set(id, g); })));
          const a = T.kids(at.cats), b = T.kids(cats); a.forEach((l, id) => { if (l.join("\n") !== (b.get(id) || []).join("\n")) odd.add(id); });
          ok.forEach((s) => { if (cats.has(s.id) && !T.took(s, cats.get(s.id))) not.add(s.id); });
          at = { cats, goods };
        } catch (e) {}
        if (stop()) return;
        // Lists of products that were read while this was being saved.
        at = T.fill(at, was); const rest = T.fill(to, was), names = (ids) => [...ids].map((id) => "“" + (at.cats.get(id) || { name: id }).name + "”").join(", ");
        t.goods.forEach((id) => { if (at.goods.has(id)) counts.set(id, at.goods.get(id).ids.length + beyond(id)); });
        was = at; past = []; saving = null;
        if (failed) {
          now = rest;                                    // the rest still waits
          if (me.done && !isUndo) half = back;
          note = { bad: true, t: (me.done ? many(me.done, "change") + " saved, then it stopped" : "Nothing was changed") + " at “" + (at.cats.get(failed.op.cat || failed.op.id) || { name: failed.op.id }).name + "”. " + why(failed.e), more: failed.e.said && !/^BM /.test(why(failed.e)) ? "" : failed.e.said };
        } else {
          now = at;
          note = { t: (isUndo ? "Undone" : "Saved") + (not.size ? ", but not all of it." : "."), more: odd.size || not.size ? "" : "The shop shows it once the search index is up to date.", odd: names(odd), not: names(not) };
          if (!isUndo) undo = back;
          half = null;
        }
        paint();
      }
      function undoIt() { if (!undo || saving) return; const goods = new Map(was.goods); undo.goods.forEach((g, id) => goods.set(id, g)); [...goods.keys()].forEach((id) => { if (!undo.cats.has(id)) goods.delete(id); }); now = { cats: undo.cats, goods }; undo = null; save(false, true); }
      function file() {
        const a = h("a"); a.href = URL.createObjectURL(new Blob([T.importFile(was, now, catalog)], { type: "application/xml" })); a.download = catalog.replace(/[^\w-]+/g, "_") + "-changes.xml"; box.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
        tell("Downloaded. Import it under Products and Catalogs, Import & Export, with the mode Merge.");
      }

      /* ---------- the map ---------- */
      const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); };
      let bads = null, badsOf = "";
      function troubles() { const key = [now === null, counts.size]; if (!bads || bads.now !== now || badsOf !== key.join()) { const all = new Map(counts); now.goods.forEach((g, id) => all.set(id, g.ids.length)); bads = Object.assign(T.troubles(now.cats, top, all), { now }); badsOf = key.join(); } return bads; }
      function status() {
        const leaf = what === "empty" && now ? [...now.cats.keys()].filter((id) => id !== top && !(kidsOf().get(id) || []).length) : [], left = leaf.filter((id) => count(id) === undefined).length;
        els.say.classList.toggle("bad", !!problem);
        els.say.textContent = problem || (reading ? "Reading categories…" : what === "lost" && lost && lost.busy ? "Looking at products, " + lost.done.toLocaleString("en") + (lost.total ? " of " + Math.min(lost.total, LOST).toLocaleString("en") : "") + "…" : left ? "Counting products, " + (leaf.length - left) + " of " + leaf.length + "…" : now ? many(now.cats.size - 1, "category", "categories") : "");
      }
      let kidsAre = null, kidsFor = null;
      const kidsOf = () => { if (kidsFor !== now.cats) { kidsFor = now.cats; kidsAre = T.kids(now.cats); } return kidsAre; };
      function draw() {
        if (!box) return;
        status();
        els.what.forEach((b) => {
          const id = b.dataset.w, t = now && id !== "all" && id !== "lost" ? troubles()[id].size : 0, know = now && id !== "all" && !(id === "empty" && what !== "empty" && !t) && !(id === "lost" && !lost);
          const n = id === "lost" ? lost && lost.list.length : t;
          b.hidden = id === "unlisted" && !menus; b.setAttribute("aria-pressed", String(id === what));
          b.replaceChildren(WHAT.find((w) => w[0] === id)[1], ...(know ? [h("b", n && id !== "off" && id !== "unlisted" ? "warn" : "", n.toLocaleString("en"))] : []));
        });
        els.zoom.value = Math.round(zoom * 100) + "%";
        els.catalog.disabled = !!saving;
        els.aim.hidden = !aim; if (aim) els.aim.firstChild.textContent = aim.t;
        els.map.classList.toggle("aim", !!aim);
        els.none.hidden = !!now || reading; els.none.textContent = problem;
        els.inner.hidden = !now;
        if (now) map();
        side(); tray();
        // What had the focus may be gone: keep the keys in here.
        if (!ctx.ui.root.activeElement) (els.side.hidden ? els.map : els.side).focus({ preventScroll: true });
      }
      function map() {
        const t = troubles(), marked = /^(off|shut|empty|unlisted)$/.test(what) ? t[what] : null, only = marked ? T.withParents(now.cats, marked) : null, wide = only || open;
        const lay = T.layout(now.cats, top, wide, only), at = new Map(lay.nodes.map((n) => [n.id, n]));
        const lit = new Set(sel && sel.kind === "product" ? homesOf(sel.id) : picked.size ? [...picked].flatMap(homesOf) : []), way = new Set(sel && sel.kind === "cat" ? T.path(now.cats, sel.id) : []); if (way.size) way.add(top);
        const X = (n) => n.x * (W + GAP), Y = (n) => n.y * ROW;
        nodes.forEach((el, id) => { if (!at.has(id)) { el.remove(); nodes.delete(id); } });
        lines.forEach((el, id) => { if (!at.has(id)) { el.remove(); lines.delete(id); } });
        const mine = [];
        lay.nodes.forEach((n) => {
          const c = now.cats.get(n.id), up = c.parent && at.get(c.parent);
          let el = nodes.get(n.id);
          if (!el) { el = makeNode(n.id); nodes.set(n.id, el); if (up && nodes.has(c.parent)) { el.style.transition = "none"; el.style.transform = nodes.get(c.parent).style.transform; } }
          mine.push(el);
          const num = count(n.id), off = !c.online && n.id !== top, shut = t.shut.has(n.id), old = was.cats.get(n.id), touched = n.id !== top && (!old || !T.sameCat(old, c) || now.goods.has(n.id) && was.goods.has(n.id) && now.goods.get(n.id) !== was.goods.get(n.id) && !T.sameGoods(now.goods.get(n.id), was.goods.get(n.id)));
          const near = !n.open && !lit.has(n.id) && n.kids > 0 && [...lit].some((id) => T.isUnder(now.cats, id, n.id));
          el.className = "tm-n" + (off ? " off" : shut ? " shut" : "") + (way.has(n.id) ? " way" : "") + (lit.has(n.id) ? " lit" : "") + (near && n.id !== top ? " near" : "") + (marked && !marked.has(n.id) ? " dim" : "") + (held && held.cat === n.id ? " held" : "");
          const is = !!sel && sel.kind === "cat" && sel.id === n.id, focus = is || !(sel && sel.kind === "cat" && at.has(sel.id)) && n.id === top;
          el.setAttribute("aria-selected", String(is)); el.setAttribute("aria-level", n.x + 1); el.tabIndex = focus ? 0 : -1; el.draggable = n.id !== top && !saving;
          if (n.kids) el.setAttribute("aria-expanded", String(n.open)); else el.removeAttribute("aria-expanded");
          const label = n.id === top ? (catalogs.find((x) => x.id === catalog) || {}).name || c.name : c.name, key = [label, off, num, n.kids, touched].join("|");
          if (el.dataset.is !== key) {
            el.dataset.is = key; el.title = label + (n.id === top ? "" : "\n" + n.id);
            const k = h("span", "k"); if (n.kids) { k.append(icon("right")); k.title = many(n.kids, "category", "categories") + " in it"; } else k.style.visibility = "hidden";
            el.replaceChildren(...(touched ? [Object.assign(h("i", "c"), { title: "Changed, not saved" })] : []), h("span", "t", label), ...(off ? [h("span", "f", "Offline")] : []), ...(num === undefined || n.id === top || (num === 0 && n.kids) ? [] : [Object.assign(h("span", "n" + (num ? "" : " none"), num.toLocaleString("en")), { title: many(num, "product") })]), k);
          }
          const to = "translate(" + X(n) + "px," + Y(n) + "px)";
          if (el.style.transform !== to) { if (el.style.transition) { el.getBoundingClientRect(); el.style.transition = ""; } el.style.transform = to; }
          if (up) {
            const x1 = X(up) + W, y1 = Y(up) + TALL / 2, x2 = X(n), y2 = Y(n) + TALL / 2, m = (x1 + x2) / 2, d = 'path("M' + x1 + " " + y1 + " C" + m + " " + y1 + " " + m + " " + y2 + " " + x2 + " " + y2 + '")';
            let p = lines.get(n.id); if (!p) { p = document.createElementNS("http://www.w3.org/2000/svg", "path"); lines.set(n.id, p); els.lines.append(p); }
            if (p.style.d !== d) p.style.d = d;
            p.setAttribute("class", way.has(n.id) || lit.has(n.id) ? "on" : "");
            if (way.has(n.id)) els.lines.append(p);
          }
        });
        mine.forEach((el, i) => { if (els.nodes.children[i] !== el) els.nodes.insertBefore(el, els.nodes.children[i] || null); });
        els.inner.style.width = lay.cols * (W + GAP) + "px"; els.inner.style.height = lay.rows * ROW + "px"; els.inner.style.zoom = zoom;
        drawn = lay.nodes; askCounts(what === "empty" ? [...now.cats.keys()] : inView());
      }
      // Only what can be seen is counted, and a little around it.
      let drawn = [];
      const inView = () => { const m = els.map, a = m.scrollTop / zoom - 300, b = (m.scrollTop + m.clientHeight) / zoom + 300; return drawn.filter((n) => n.y * ROW > a && n.y * ROW < b).map((n) => n.id); };
      function makeNode(id) {
        const el = h("div", "tm-n"); el.dataset.id = id; el.setAttribute("role", "treeitem");
        return el;
      }
      const nodeOf = (e) => { const n = e.target.closest && e.target.closest(".tm-n"); return n && els.map.contains(n) ? n : null; };
      function go(id, focus) {
        if (!now || !now.cats.has(id)) return;
        T.path(now.cats, id).slice(0, -1).forEach((x) => open.add(x)); open.add(top); open.add(id);
        if (/^(off|shut|empty|unlisted)$/.test(what) && !troubles()[what].has(id)) what = "all"; if (what === "lost") what = "all";
        choose({ kind: "cat", id });
        requestAnimationFrame(() => requestAnimationFrame(() => { const n = nodes.get(id); if (n) { reveal(id); if (focus) n.focus({ preventScroll: true }); } }));
      }
      // From where it will be, not from where it is while it's still moving.
      function reveal(id) {
        const m = /translate\(([\d.]+)px,\s*([\d.]+)px/.exec(nodes.get(id).style.transform); if (!m) return;
        const x = (+m[1] + 24) * zoom, y = (+m[2] + 24) * zoom, v = els.map, w = (W + GAP * 2 + W) * zoom;
        const left = x < v.scrollLeft ? x - 24 : x + w > v.scrollLeft + v.clientWidth ? x + w - v.clientWidth : v.scrollLeft, up = y < v.scrollTop + 10 || y + TALL > v.scrollTop + v.clientHeight - 20 ? y - v.clientHeight / 3 : v.scrollTop;
        v.scrollTo({ left: Math.min(left, x - 24 < 0 ? 0 : Math.max(left, 0)), top: Math.max(0, up), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
      function choose(next) {
        sel = next; picked = new Set(); shown = PART; form = ""; typed = {}; last = "";
        if (sel && sel.kind === "cat" && sel.id !== top) need(sel.id).catch(() => {});
        if (sel && sel.kind === "product") askInfo([sel.id]);
        paint();
      }
      const flip = (id) => { if (open.has(id)) open.delete(id); else open.add(id); paint(); };
      function setZoom(z) { zoom = Math.max(0.3, Math.min(1.3, Math.round(z * 20) / 20)); paint(); }
      function fit() { const m = els.map, w = els.inner.offsetWidth, t = els.inner.offsetHeight; if (w && t) setZoom(Math.min(1, (m.clientWidth - 50) / w, (m.clientHeight - 60) / t)); m.scrollTo(0, 0); }

      function mapKeys(e) {
        const n = nodeOf(e), id = n && n.dataset.id; if (!id || e.ctrlKey || e.metaKey || e.altKey) return;
        const list = [...els.nodes.children].map((x) => x.dataset.id), i = list.indexOf(id), k = kidsOf().get(id) || [], to = (x) => { if (!x) return; if (aim) { nodes.get(x).focus(); return; } what === "all" ? go(x, true) : (choose({ kind: "cat", id: x }), nodes.get(x).focus()); };
        if (e.key === "Enter" || e.key === " ") { if (!hit(id)) go(id, true); }
        else if (e.key === "ArrowDown") to(list[i + 1]); else if (e.key === "ArrowUp") to(list[i - 1]);
        else if (e.key === "ArrowRight") { if (k.length && !open.has(id)) flip(id); else to(k.find((x) => nodes.has(x))); }
        else if (e.key === "ArrowLeft") { if (k.length && open.has(id) && id !== top) flip(id); else to(now.cats.get(id).parent); }
        else return;
        e.preventDefault();
      }

      /* ---------- dragging ---------- */
      let mark = null, wait = 0, waitFor = "";
      const unmark = () => { if (mark) mark.el.classList.remove("into", "over", "under"); mark = null; clearTimeout(wait); waitFor = ""; };
      function overMap(e) {
        if (!held) return;
        const n = nodeOf(e);
        if (!n) { if (mark) unmark(); return; }
        const id = n.dataset.id, r = n.getBoundingClientRect(), y = (e.clientY - r.top) / r.height, c = now.cats.get(id);
        let how = "into";
        if (held.cat && c.parent && y < 0.28) how = "over"; else if (held.cat && c.parent && y > 0.72 && !(open.has(id) && (kidsOf().get(id) || []).length)) how = "under";
        const to = how === "into" ? id : c.parent;
        if (held.cat ? T.isUnder(now.cats, to, held.cat) : id === top || id === held.from) { unmark(); return; }
        e.preventDefault(); e.dataTransfer.dropEffect = "move";
        if (!mark || mark.el !== n || mark.how !== how) { const keep = waitFor === id; if (mark) mark.el.classList.remove("into", "over", "under"); mark = { el: n, how, id }; n.classList.add(how); if (!keep) { clearTimeout(wait); waitFor = id; wait = setTimeout(() => { if (held && waitFor === id && !open.has(id)) flip(id); }, 700); } }
      }
      function dropMap(e) {
        if (!held || !mark) return;
        e.preventDefault();
        const { id, how } = mark, x = held; unmark(); held = null;
        if (x.cat) {
          if (how === "into") moveCat(x.cat, id); else { const up = now.cats.get(id).parent, l = (kidsOf().get(up) || []).filter((y) => y !== x.cat); moveCat(x.cat, up, how === "over" ? id : l[l.indexOf(id) + 1]); }
        } else if (x.from) askWhere(e.clientX, e.clientY, x.ids, x.from, id); else putGoods(x.ids, id);
        paint();
      }
      // Out of the old category, or in both? Only the user knows.
      function askWhere(x, y, ids, from, to) {
        closeAsk();
        const m = els.ask = h("div", "tm-ask"), one = (t, fn) => { const b = h("button", "", t); b.type = "button"; b.addEventListener("click", () => { closeAsk(); fn(); }); return b; }, it = ids.length === 1 ? "it" : "them";
        m.setAttribute("role", "menu");
        m.append(h("p", "", things(ids) + " and “" + name(to) + "”"), one("Move " + it + " here", () => putGoods(ids, to, from)), one("Add " + it + " here too", () => putGoods(ids, to)));
        box.append(m);
        m.style.left = Math.min(x, innerWidth - m.offsetWidth - 12) + "px"; m.style.top = Math.min(y, innerHeight - m.offsetHeight - 12) + "px";
        m.querySelector("button").focus();
      }
      const closeAsk = () => { if (els.ask) { els.ask.remove(); els.ask = null; } };

      /* ---------- the panel ---------- */
      const button = (text, fn, cls, tip) => { const b = h("button", "btn" + (cls ? " " + cls : ""), text); b.type = "button"; if (tip) b.title = tip; b.addEventListener("click", fn); return b; };
      const link = (text, fn) => { const b = h("button", "tm-link", text); b.type = "button"; b.addEventListener("click", fn); return b; };
      const toBM = (k, id) => { const a = L.search.address({ k, id, g: catalog }); if (!a || !apps.merchant) return null; const l = h("a", "tm-link", "Open in BM"); l.href = apps.merchant + a.path; l.target = "_blank"; l.rel = "noopener"; return l; };
      const tick = (text, on, fn) => { const l = h("label", "tm-tick"), i = h("input"); i.type = "checkbox"; i.checked = on; i.disabled = !!saving; i.addEventListener("change", () => fn(i.checked)); l.append(i, text); return l; };
      function side() {
        const show = !!now && (!!sel || what === "lost");
        if (els.side.hidden === show) els.side.hidden = !show;
        if (!show) { sideKey = ""; els.side.replaceChildren(); return; }
        const p = what === "lost" ? lostSide() : sel.kind === "product" ? productSide() : catSide();
        // The same as what's there: leave it, with its scroll place and the cursor in it.
        if (p.key === sideKey) return;
        const same = sideKey.split("|")[0] === p.key.split("|")[0], old = els.side.querySelector(".tm-body"), scroll = same && old ? old.scrollTop : 0, f = els.side.contains(active()) && active().dataset.k;
        sideKey = p.key; els.side.replaceChildren(...p.make());
        const b = els.side.querySelector(".tm-body"); if (b) { b.scrollTop = scroll; b.addEventListener("scroll", more, { passive: true }); }
        if (f) { const x = els.side.querySelector('[data-k="' + CSS.escape(f) + '"]'); if (x) x.focus({ preventScroll: true }); }
      }
      const active = () => ctx.ui.root.activeElement || document.body;
      function more() { const b = els.side.querySelector(".tm-body"); if (b && b.scrollTop + b.clientHeight > b.scrollHeight - 500 && b.querySelector("[data-more]")) { shown += PART; paint(); } }
      const closeX = (fn) => { const x = button("", fn, "only flat", "Close"); x.setAttribute("aria-label", "Close"); x.append(icon("x")); return x; };
      function headOf(way, title, sub, shut) {
        const d = h("div", "tm-head"), t = h("div"), w = h("div", "way");
        way.forEach((id, i) => { if (i) w.append(" › "); w.append(link(id === top ? "Catalog" : name(id), () => go(id))); });
        const s = h("div", "sub"); s.append(...sub.filter(Boolean)); t.append(w, h("h3", "", title), s); d.append(t, closeX(shut)); return d;
      }
      function catSide() {
        const id = sel.id, c = now.cats.get(id), g = now.goods.get(id), l = load.get(id) || {}, isTop = id === top, t = troubles(), below = (kidsOf().get(id) || []).length;
        const list = g ? g.ids.slice(0, shown) : [];
        askInfo(list);
        const key = ["cat:" + id, JSON.stringify(c), T.pathText(now.cats, id), g ? list.map((x) => tileKey(x, id)).join(";") + "#" + g.ids.length : l.bad || "…", form, shown, [...picked].join(), !!saving, was.cats.has(id), t.shut.has(id), below, sel.name || ""].join("|");
        return { key, make: () => {
          const body = h("div", "tm-body"), isNew = !was.cats.has(id);
          const head = headOf(isTop ? [] : [top].concat(T.path(now.cats, id).slice(0, -1)), isTop ? (catalogs.find((x) => x.id === catalog) || {}).name || catalog : c.name, [h("span", "", isTop ? many(now.cats.size - 1, "category", "categories") : id), isNew ? h("span", "", "New, not saved") : isTop ? toBM("catalog", catalog) : toBM("category", id)], () => choose(null));
          if (!isTop) {
            const set = h("div", "tm-set"), n = h("input"); n.type = "text"; n.value = c.name; n.maxLength = 200; n.disabled = !!saving; n.dataset.k = "name"; n.setAttribute("aria-label", "Name");
            n.addEventListener("change", () => { const v = n.value.trim(); if (v) edit(T.set(now, id, { name: v })); else n.value = c.name; });
            const two = h("div", "two"); two.append(tick("Online", c.online, (v) => edit(T.set(now, id, { online: v }))), ...(menus ? [tick("In the menu", c.menu === true, (v) => edit(T.set(now, id, { menu: v })))] : []));
            set.append(h("span", "mut", "Name"), n, h("span", "mut", "Shown"), two); body.append(set);
            if (t.shut.has(id)) { const dark = T.path(now.cats, id).slice(0, -1).find((x) => !now.cats.get(x).online); const w = h("p", "tm-warn", "It's online, but nobody sees it: “" + name(dark) + "” above it is offline. "); w.append(link("Show it", () => go(dark))); body.append(w); }
          }
          const acts = h("div", "tm-do"); acts.style.paddingBottom = "14px";
          acts.append(button("New category in it", () => { form = form === "new" ? "" : "new"; paint(); }));
          if (!isTop) acts.append(button("Move to…", () => point("Press the category that “" + c.name + "” goes into", (to) => moveCat(id, to))), ...(isNew ? [button("Remove", () => { edit(T.uncreate(now, was, id)); choose(null); })] : []));
          if (saving) acts.querySelectorAll("button").forEach((b) => { b.disabled = true; });
          if (form === "new") body.append(newForm(id)); else body.append(acts);
          if (isTop) return [head, body];
          const bar = h("div", "tm-bar"), row = h("div", "tm-do"), title = h("h4", "", "Products"); if (g) title.append(h("span", "", g.ids.length.toLocaleString("en") + (l.more ? " of " + (g.ids.length + l.more).toLocaleString("en") : "")));
          const p = [...picked].filter((x) => g && g.ids.includes(x));
          if (p.length) { title.textContent = many(p.length, "product") + " chosen"; row.append(title, ...pickedButtons(p, id)); }
          else row.append(title, button("Add products", () => { form = form === "ids" ? "" : "ids"; paint(); }));
          bar.append(row, ...(p.length === 1 ? [alsoIn(p[0], id)] : []));
          body.append(bar);
          if (form === "ids") body.append(idsForm(id));
          if (!g) body.append(h("p", "mut", l.bad || "Reading its products…"));
          else if (!g.ids.length) body.append(h("p", "mut", below ? "No products of its own. The shop shows those of the categories in it." : "No products yet. Drag some here, or press Add products."));
          else { if (l.more) body.append(h("p", "tm-warn", "Only the first " + MOST.toLocaleString("en") + " are here, so their order can't be changed.")); body.append(grid(list, id, g.ids.length > list.length, l.order !== false)); }
          return [head, body];
        } };
      }
      function pickedButtons(p, from) {
        const b = [button("Move to…", () => point("Press the category to move " + things(p) + " to", (to) => putGoods(p, to, from))), button("Also add to…", () => point("Press the category to add " + things(p) + " to", (to) => putGoods(p, to))), button("Take out", () => takeOut(p, from))];
        b.forEach((x) => { x.disabled = !!saving; }); return b;
      }
      function alsoIn(id, from) {
        const p = h("p", "tm-also"), i = info.get(id), other = homesOf(id).filter((x) => x !== from);
        if (!i || !i.cats) p.append(h("span", "mut", i ? "BM didn't say where else it is." : "Looking where else it is…"));
        else if (!other.length) p.append(h("span", "mut", "Only in this category."));
        else { p.append("Also in "); other.forEach((x) => { const b = link(T.pathText(now.cats, x), () => go(x)); if (i.main === x) b.title = "Its main category"; p.append(b); }); }
        p.append(" ", link("Everything about it", () => { choose({ kind: "product", id }); }));
        return p;
      }
      const tileKey = (x, cat) => { const i = info.get(x), w = cat && was.goods.get(cat); return x + (i ? "+" + homesOf(x).length + (i.main === cat ? "m" : "") : "") + (w && !w.ids.includes(x) ? "n" : ""); };
      function grid(list, cat, hasMore, canSort) {
        const g = h("div", "tm-goods"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "Products");
        list.forEach((id) => {
          const i = info.get(id), b = h("button", "tm-p"), shot = h("div", "tm-shot"), n = homesOf(id).length, line = h("div", "id"); b.type = "button"; b.dataset.p = id; b.dataset.k = "p:" + id; b.draggable = !saving; b.setAttribute("aria-pressed", String(picked.has(id)));
          if (i && i.small) { const img = h("img"); img.loading = "lazy"; img.alt = ""; img.draggable = false; img.addEventListener("error", () => { shot.classList.add("empty"); shot.textContent = "Picture doesn't load"; }, { once: true }); img.src = i.small; shot.append(img); } else { shot.classList.add("empty"); if (i) shot.textContent = "No image"; }
          line.append(h("span", "", id), ...(i && !i.on ? [h("span", "warn", "Offline")] : n > 1 ? [Object.assign(h("span", "", "in " + n), { title: "In " + n + " categories" })] : []));
          b.append(shot, h("span", "nm", i ? i.name : ""), line);
          if (cat && was.goods.has(cat) && !was.goods.get(cat).ids.includes(id)) b.append(h("span", "new", "New here"));
          b.title = (i ? i.name + "\n" : "") + id; g.append(b);
        });
        if (hasMore) { const m = h("div"); m.dataset.more = "1"; m.style.height = "60px"; g.append(m); }
        // Press for one, with Ctrl for more, with Shift for all in between.
        g.addEventListener("click", (e) => {
          const b = e.target.closest(".tm-p"); if (!b) return; const id = b.dataset.p;
          if (e.shiftKey && last && list.includes(last)) { const [x, y] = [list.indexOf(last), list.indexOf(id)].sort((p, q) => p - q); list.slice(x, y + 1).forEach((p) => picked.add(p)); }
          else if (e.ctrlKey || e.metaKey) { if (picked.has(id)) picked.delete(id); else picked.add(id); last = id; }
          else { const only = picked.size === 1 && picked.has(id); picked = new Set(only ? [] : [id]); last = id; }
          paint();
        });
        g.addEventListener("dragstart", (e) => { const b = e.target.closest(".tm-p"); if (!b || saving) return; const id = b.dataset.p, ids = picked.has(id) ? list.filter((x) => picked.has(x)) : [id]; held = { ids, from: cat }; e.dataTransfer.effectAllowed = "copyMove"; e.dataTransfer.setData("text/plain", ids.join("\n")); setTimeout(() => ids.forEach((x) => { const t = g.querySelector('[data-p="' + CSS.escape(x) + '"]'); if (t) t.classList.add("held"); }), 0); });
        let to = null; const off = () => { if (to) to.classList.remove("to"); to = null; };
        if (cat && canSort) {
          const next = (e) => { const b = e.target.closest(".tm-p"); if (!b) return e.target === g ? null : undefined; const r = b.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? b : b.nextElementSibling; };
          g.addEventListener("dragover", (e) => { if (!held || held.from !== cat) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; const n = next(e); if (n === to) return; off(); to = n && n.dataset.p ? n : null; if (to) to.classList.add("to"); });
          g.addEventListener("dragleave", (e) => { if (!g.contains(e.relatedTarget)) off(); });
          g.addEventListener("drop", (e) => { if (!held || held.from !== cat) return; e.preventDefault(); const n = next(e), ids = held.ids; off(); held = null; const all = now.goods.get(cat).ids; let before = n && n.dataset.p || (n && n.dataset.more ? all[list.length] : ""); while (before && ids.includes(before)) before = all[all.indexOf(before) + 1] || ""; if (!edit(T.sort(now, cat, ids, before))) paint(); });
        }
        return g;
      }
      function newForm(parent) {
        const f = h("form", "tm-form"), n = h("input"), i = h("input"), err = h("p", "tm-warn"); let own = false;
        [n, i].forEach((x) => { x.type = "text"; x.spellcheck = false; x.maxLength = 200; }); n.dataset.k = "new-name"; i.dataset.k = "new-id"; err.hidden = true;
        n.value = typed.name || ""; i.value = typed.id || ""; own = !!typed.own;
        const keep = () => { typed = { name: n.value, id: i.value, own }; };
        n.addEventListener("input", () => { if (!own) i.value = T.idFor(now.cats, top, parent, n.value); keep(); }); i.addEventListener("input", () => { own = !!i.value; keep(); });
        const line = (t, x) => { const l = h("label", "", t); l.append(x); return l; }, doit = button("Add category", () => {}, "primary"); doit.type = "submit";
        const acts = h("div", "tm-do"); acts.append(doit, button("Cancel", () => { form = ""; typed = {}; paint(); }));
        f.append(line("Name of the new category", n), line("ID, which can't be changed later", i), err, acts);
        f.addEventListener("submit", (e) => { e.preventDefault(); const id = i.value.trim(); err.hidden = true; const no = !n.value.trim() ? "Give it a name." : now.cats.has(id) ? "There's a category with this ID already." : !T.idOk(id) ? "An ID can't be empty or have spaces, slashes, quotes or any of ? # % & < >." : ""; if (no) { err.textContent = no; err.hidden = false; return; } form = ""; typed = {}; load.set(id, { done: Promise.resolve(), order: true, more: 0 }); open.add(parent); if (edit(T.create(now, id, n.value.trim(), parent))) go(id); });
        setTimeout(() => n.focus(), 0);
        return f;
      }
      // Paste a list. Only IDs that BM knows are added.
      function idsForm(cat) {
        const f = h("div", "tm-form"), a = h("textarea"), out = h("p", "mut"); a.dataset.k = "ids"; a.placeholder = "Paste product IDs: from a spreadsheet, one on each line, or with commas"; a.setAttribute("aria-label", "Product IDs"); a.spellcheck = false; a.value = typed.ids || ""; out.textContent = typed.say || ""; a.addEventListener("input", () => { typed.ids = a.value; });
        const go = button("Add them", async () => {
          const ids = T.readIds(a.value); if (!ids.length) { a.focus(); return; }
          go.disabled = true; out.textContent = "Looking them up…";
          const found = new Set();
          try { for (let n = 0; n < ids.length; n += 100) { const some = ids.slice(n, n + 100); ((await products({ term_query: { fields: ["id"], operator: "one_of", values: some } }, 0, some.length, work.signal)).hits || []).forEach((x) => found.add(known(x).id)); } } catch (e) { go.disabled = false; out.textContent = bad(e); return; }
          const no = ids.filter((x) => !found.has(x)); if (found.size) await putGoods(ids.filter((x) => found.has(x)), cat);
          typed = {};
          if (no.length) { typed.ids = a.value = no.join("\n"); go.disabled = false; typed.say = out.textContent = (found.size ? "Added " + found.size + ". " : "") + "BM has no product with " + (no.length === 1 ? "this ID" : "these " + no.length + " IDs") + "."; } else { form = ""; paint(); }
        }, "primary");
        const acts = h("div", "tm-do"); acts.append(go, button("Cancel", () => { form = ""; typed = {}; paint(); }));
        f.append(a, out, acts); setTimeout(() => a.focus(), 0); return f;
      }
      function productSide() {
        const id = sel.id, i = info.get(id), homes = homesOf(id);
        return { key: ["product:" + id, i ? i.name + i.main + i.on : "…", homes.map((x) => T.pathText(now.cats, x)).join(), !!saving].join("|"), make: () => {
          const body = h("div", "tm-body"), shot = h("div", "tm-shot tm-big");
          if (i && i.small) { const img = h("img"); img.alt = ""; img.src = i.small; shot.append(img); } else { shot.classList.add("empty"); shot.textContent = i ? "No image" : "…"; }
          const list = h("ul", "tm-list");
          homes.map((x) => [T.pathText(now.cats, x), x]).sort((a, b) => a[0].localeCompare(b[0])).forEach(([t, x]) => { const li = h("li"), d = h("div"); d.append(link(t, () => go(x))); if (i && i.main === x) d.append(h("small", "", "main category")); const b = button("Take out", () => takeOut([id], x), "flat"); b.disabled = !!saving; li.append(d, b); list.append(li); });
          const add = button("Add to a category…", () => point("Press the category to add " + things([id]) + " to", (to) => putGoods([id], to))); add.disabled = !!saving;
          const row = h("div", "tm-do"); row.append(Object.assign(h("h4", "", homes.length ? "In " + many(homes.length, "category", "categories") : i && i.cats ? "In no category" : ""), { style: "margin:0 auto 0 0;line-height:32px;font-size:14px" }), add); row.style.marginBottom = "8px";
          body.append(shot, row, list);
          if (i && i.variant) body.append(h("p", "mut", "This is a variation. The shop usually finds it through its main product."));
          return [headOf([], i ? i.name : id, [h("span", "", id), i && !i.on ? h("span", "", "Offline") : null, toBM("product", id)], () => choose(null)), body];
        } };
      }
      function lostSide() {
        const owners = catalogs.filter((c) => c.owns), list = lost ? lost.list.slice(0, shown) : [], p = [...picked];
        return { key: ["lost", lost && [lost.from, lost.busy ? "" : lost.list.length, lost.bad].join(), lost && lost.busy && list.length, list.map((x) => tileKey(x)).join(";"), p.join(), !!saving].join("|"), make: () => {
          const body = h("div", "tm-body"), head = h("div", "tm-head"), t = h("div"); t.append(h("h3", "", "Products in no category")); head.append(t, closeX(() => { what = "all"; picked = new Set(); paint(); }));
          body.append(h("p", "mut", "They're online, but not in any category of this catalog, so shoppers can't browse to them. Drag them onto the map."));
          if (owners.length > 1) { const s = h("select"); s.setAttribute("aria-label", "Products from"); owners.forEach((c) => { const o = h("option", "", c.name); o.value = c.id; o.selected = !!lost && lost.from === c.id; s.append(o); }); s.addEventListener("change", () => { picked = new Set(); readLost(s.value); }); const l = h("label", "tm-tick", "Products of "); l.append(s); l.style.marginBottom = "12px"; body.append(l); }
          if (p.length) { const bar = h("div", "tm-bar"), row = h("div", "tm-do"); const b = button("Add to…", () => point("Press the category to add " + things(p) + " to", (to) => putGoods(p, to))); b.disabled = !!saving; row.append(h("h4", "", many(p.length, "product") + " chosen"), b); bar.append(row); body.append(bar); }
          const left = list.filter((x) => !homesOf(x).length);
          if (lost && lost.bad) body.append(h("p", "tm-warn", lost.bad)); else if (left.length) body.append(grid(left, "", lost.list.length > list.length, false)); else if (lost && !lost.busy) body.append(h("p", "mut", lost.total > LOST ? "None among the first " + LOST.toLocaleString("en") + " of " + lost.total.toLocaleString("en") + " online products. The others weren't looked at." : "None. Every online product can be found."));
          if (left.length && lost.total > LOST) body.append(h("p", "mut", "Only the first " + LOST.toLocaleString("en") + " of " + lost.total.toLocaleString("en") + " online products were looked at."));
          return [head, body];
        } };
      }

      /* ---------- what waits to be saved ---------- */
      function tray() {
        const list = now ? T.changes(was, now) : [], n = list.length;
        els.tray.hidden = !n && !note && !saving;
        // Drawn again only when it says something else: a button that's replaced
        // while it's pressed doesn't work.
        const key = JSON.stringify([els.tray.hidden, list, note, saving, listed, past.length > 0, !!undo, info.size]);
        if (key === trayKey) return;
        trayKey = key;
        if (els.tray.hidden) return;
        const row = h("div", "row"), p = h("p"), prod = L.envShort(ctx.host) === "PROD";
        if (saving) p.append(h("b", "", saving.t || "Saving " + saving.done + " of " + saving.all + "…"));
        else if (note) { p.append(h("b", note.bad ? "bad" : "", note.t)); if (note.odd) p.append(h("small", "warn", "BM has another order now in " + note.odd + ". Have a look.")); if (note.not) p.append(h("small", "warn", "BM kept something else for " + note.not + ". Have a look.")); if (note.more) p.append(h("small", "", note.more)); if (n) p.append(h("small", "", many(n, "change") + " not saved")); }
        else {
          p.append(h("b", "", n === 1 ? list[0].t : n + " changes, not saved"));
          const main = T.steps(was, now).filter((s) => s.do === "take" && info.has(s.id) && info.get(s.id).main === s.cat).length;
          if (main) p.append(h("small", "warn", main === 1 ? "For one product this is its main category. BM forgets that when it's taken out." : "For " + main + " products this is their main category. BM forgets that when they're taken out."));
          if (prod) p.append(h("small", "warn", "This is Production. The next replication from Staging replaces what you change here."));
        }
        row.append(p);
        if (!saving) {
          if (n > 1) row.append(button(listed ? "Hide them" : "Show them", () => { listed = !listed; paint(); }, "flat"));
          if (n && note && note.ask) row.append(button("Read again", () => read(catalog, true), "", "Throws your changes away and reads BM again"), ...(note.ask === "read" ? [button("Keep them", () => { note = null; paint(); })] : [button("Save anyway", () => save(true), "primary")]));
          else if (n) row.append(...(past.length ? [button("Take back", takeBack, "", "Your last change (Ctrl+Z)")] : []), button("Discard", () => { past.push(now); now = was; note = { t: "Changes discarded.", more: half ? "What was saved before it stopped is still in BM. Undo takes that back too." : "" }; if (half) { undo = half; half = null; } if (sel && sel.kind === "cat" && !now.cats.has(sel.id)) sel = null; paint(); }), button("Import file", file, "", "Download the changes as XML for BM's catalog import"), button("Save to BM", () => save(), "primary"));
          else { if (undo) row.append(button("Undo", undoIt)); else if (past.length) row.append(button("Bring them back", takeBack)); row.append(button("OK", () => { note = null; undo = half = null; past = []; paint(); }, "flat")); }
        }
        const ul = h("ul"); if (listed && n > 1 && !saving) list.forEach((c) => { const li = h("li"); li.append(now.cats.has(c.id) ? link(c.t, () => go(c.id)) : c.t); ul.append(li); });
        els.tray.replaceChildren(row, ...(ul.childElementCount ? [ul] : []));
      }

      /* ---------- finding ---------- */
      let findT = 0;
      function search() {
        const q = els.find.value.trim(), me = ++hitsFor; clearTimeout(findT);
        if (!now || !q) { els.hits.hidden = true; return; }
        const cats = T.find(now.cats, top, q).slice(0, 8), row = (a, b, fn, pic) => { const x = h("button"); x.type = "button"; if (pic !== undefined) { const i = h("img"); i.alt = ""; if (pic) i.src = pic; x.append(i); } x.append(h("span", "", a), h("span", "", b)); x.addEventListener("click", () => { els.hits.hidden = true; fn(); }); return x; };
        const show = (goods, wait) => {
          const out = [];
          if (cats.length) out.push(h("h4", "", "Categories"), ...cats.map((id) => row(name(id), T.path(now.cats, id).slice(0, -1).map(name).join(" › "), () => go(id, true))));
          if (goods.length) out.push(h("h4", "", "Products, and where they are"), ...goods.map((p) => row(p.name, p.id, () => { what = "all"; choose({ kind: "product", id: p.id }); homesOf(p.id).forEach((c) => T.path(now.cats, c).slice(0, -1).forEach((x) => open.add(x))); }, p.small)));
          if (!out.length) out.push(h("h4", "", wait ? "Looking for products…" : "No category or product matches “" + q + "”."));
          els.hits.replaceChildren(...out); els.hits.hidden = false;
        };
        show([], true);
        if (q.length < 2) return;
        findT = setTimeout(() => products({ text_query: { fields: ["id", "name"], search_phrase: q } }, 0, 25, work.signal).then((j) => { if (me !== hitsFor || !box) return; const l = (j.hits || []).map(known); show(l.filter((p) => !p.variant || p.id.toLowerCase() === q.toLowerCase()).slice(0, 8)); }, () => { if (me === hitsFor && box) show([]); }), 250);
      }

      /* ---------- opening and closing ---------- */
      function build() {
        const ui = ctx.ui;
        style = style || ui.css(STYLE);
        box = h("div", "tm"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Category map");
        const head = h("div", "tm-top"), row = h("div", "tm-row"), w = h("div", "tm-what"), find = h("div", "tm-find"), main = h("div", "tm-main"), z = h("div", "tm-zoom");
        els = { what: WHAT.map(([id]) => { const b = h("button"); b.type = "button"; b.dataset.w = id; b.addEventListener("click", () => { if (!now) return; what = id; picked = new Set(); shown = PART; if (id === "lost") { sel = null; const o = catalogs.filter((c) => c.owns).sort((a, c) => c.owns - a.owns)[0]; if (!lost) readLost((o || { id: catalog }).id); } els.map.scrollTo(0, 0); paint(); }); return b; }) };
        els.catalog = h("select"); els.catalog.setAttribute("aria-label", "Catalog"); els.catalog.hidden = true; els.catalog.addEventListener("change", () => { const to = els.catalog.value; if (changed()) { els.catalog.value = catalog; tell("Save or discard your changes first.", true); } else read(to); });
        els.find = h("input"); els.find.type = "text"; els.find.placeholder = "Find a category or a product"; els.find.spellcheck = false; els.find.autocomplete = "off"; els.find.maxLength = 120; els.find.setAttribute("aria-label", els.find.placeholder);
        els.find.addEventListener("input", search); els.find.addEventListener("focus", () => { if (els.find.value.trim()) search(); });
        els.hits = h("div", "tm-hits"); els.hits.hidden = true; find.append(icon("lens"), els.find, els.hits);
        find.addEventListener("keydown", (e) => { const l = [...els.hits.querySelectorAll("button")], i = l.indexOf(e.target); if (els.hits.hidden || !l.length) return; if (e.key === "Enter" && i < 0) { e.preventDefault(); l[0].click(); } else if (e.key === "ArrowDown") { e.preventDefault(); (l[i + 1] || l[0]).focus(); } else if (e.key === "ArrowUp") { e.preventDefault(); (i > 0 ? l[i - 1] : els.find).focus(); } });
        els.say = h("span", "tm-say"); els.say.setAttribute("role", "status");
        row.append(L.title("tree", "Category map"), els.catalog, find, els.say, closeX(shut));
        const small = (t, ic, fn, tip) => { const b = button(t, fn, "flat" + (ic ? " only" : ""), tip); if (ic) { b.append(icon(ic)); b.setAttribute("aria-label", tip); } return b; };
        els.zoom = h("output"); z.append(small("Open all", "", () => { if (now) { now.cats.forEach((c) => open.add(c.id)); what = "all"; paint(); } }), small("Close all", "", () => { open = new Set([top]); what = "all"; paint(); }), small("", "minus", () => setZoom(zoom - 0.1), "Smaller"), els.zoom, small("", "plus", () => setZoom(zoom + 0.1), "Larger"), small("Fit", "", fit, "See all of it"));
        w.append(...els.what, z); head.append(row, w);
        els.map = h("div", "tm-map"); els.map.tabIndex = -1; els.map.style.outline = "none";
        els.inner = h("div", "tm-in"); els.lines = document.createElementNS("http://www.w3.org/2000/svg", "svg"); els.lines.setAttribute("aria-hidden", "true"); els.lines.setAttribute("width", "1"); els.lines.setAttribute("height", "1");
        els.nodes = h("div"); els.nodes.setAttribute("role", "tree"); els.nodes.setAttribute("aria-label", "Categories");
        els.none = h("div", "tm-none"); els.inner.append(els.lines, els.nodes); els.map.append(els.inner, els.none);
        els.aim = h("div", "tm-aim"); els.aim.append(h("span"), button("Cancel", () => { aim = null; paint(); })); els.aim.hidden = true; els.aim.setAttribute("role", "status");
        els.side = h("aside", "tm-side"); els.side.tabIndex = -1; els.side.hidden = true; els.side.setAttribute("aria-label", "Details");
        els.tray = h("section", "tm-tray"); els.tray.hidden = true; els.tray.setAttribute("aria-label", "Changes");
        main.append(els.map, els.aim, els.side); box.append(head, main, els.tray);

        els.map.addEventListener("click", (e) => { const n = nodeOf(e); if (!n) return; const id = n.dataset.id; if (e.target.closest(".k") && !aim) flip(id); else if (!hit(id)) { if (sel && sel.kind === "cat" && sel.id === id && open.has(id)) flip(id); else { open.add(id); if (what === "all" || what === "lost") go(id); else choose({ kind: "cat", id }); } } });
        els.map.addEventListener("scroll", () => { if (now && what !== "empty") askCounts(inView()); }, { passive: true });
        els.map.addEventListener("keydown", mapKeys);
        els.map.addEventListener("wheel", (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(zoom + (e.deltaY < 0 ? 0.05 : -0.05)); } }, { passive: false });
        els.map.addEventListener("dragstart", (e) => { const n = nodeOf(e); if (!n || saving) return; held = { cat: n.dataset.id }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", n.dataset.id); setTimeout(paint, 0); });
        els.map.addEventListener("dragover", overMap); els.map.addEventListener("drop", dropMap);
        els.map.addEventListener("dragleave", (e) => { if (!els.map.contains(e.relatedTarget)) unmark(); });
        box.addEventListener("dragend", () => { unmark(); if (held) { held = null; sideKey = ""; paint(); } });
        box.addEventListener("pointerdown", (e) => { const p = e.composedPath(); if (els.ask && !p.includes(els.ask)) closeAsk(); if (!els.hits.hidden && !p.includes(find)) els.hits.hidden = true; });
        // What misses its place mustn't open instead of BM.
        ["dragover", "drop"].forEach((t) => box.addEventListener(t, (e) => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); }));
        ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => {
          if (t === "keydown" && e.key === "Escape") { e.preventDefault(); if (els.ask) closeAsk(); else if (!els.hits.hidden) { els.hits.hidden = true; els.find.focus(); } else if (aim) { aim = null; paint(); } else if (form) { form = ""; paint(); } else if (picked.size) { picked = new Set(); paint(); } else if (sel) choose(null); else shut(); }
          if (t === "keydown" && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); takeBack(); }
          // Tab goes round inside, as the page behind can't be seen.
          if (t === "keydown" && e.key === "Tab") { const f = [...box.querySelectorAll("button, select, input, textarea, a[href], [tabindex='0']")].filter((y) => !y.disabled && y.tabIndex >= 0 && y.getClientRects().length), at = e.target; if (f.length && at === (e.shiftKey ? f[0] : f[f.length - 1])) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); } }
          e.stopPropagation();
        }));
        ui.layer.append(box);
      }
      function show_(which, to) {                          // to: { id, catalog }
        if (box) return;
        goal = to || null;
        site = L.siteId(); apps = L.bases(); back = document.activeElement;
        build();
        ctx.ui.dock.style.visibility = "hidden";
        if (!site || site === "Site") { problem = "Choose a site first, in the picker above BM's menu."; draw(); } else first();
        els.find.focus();
      }
      const busy = () => !!box && (!!saving || changed());
      function shut() { if (saving) return; if (changed()) { tell("Save or discard your changes first.", true); return; } close(); }
      function close() {
        if (!box) return;
        if (work) work.abort(); clearTimeout(findT); clearTimeout(wait);
        box.remove(); box = null; was = now = null; past = []; nodes = new Map(); lines = new Map(); info = new Map(); load = new Map(); els = {}; sel = held = aim = note = undo = half = saving = lost = null; bads = null; kidsFor = null; sideKey = trayKey = ""; zoom = 1; what = "all"; drawn = [];
        ctx.ui.dock.style.visibility = "";
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }
      // Closing the tab would lose them too.
      window.addEventListener("beforeunload", (e) => { if (busy()) { e.preventDefault(); e.returnValue = ""; } }, { signal });
      L.tools.tree = { open: show_, items: [{ id: "tree", t: "Category map", s: L.keyText("tree"), w: "categories catalog navigation tree hierarchy assign products move sort order menu merchandising relationship empty offline uncategorized" }] };
      return {
        update(c) { ctx = c; },
        busy,
        stop() { close(); if (style) style.remove(); delete L.tools.tree; },
        ask(msg) {
          if (msg.type === "toggle" && box) { if (!busy()) close(); return { ok: true }; }       // never away from unsaved work
          if (msg.type === "open" || msg.type === "toggle") { show_(); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();
