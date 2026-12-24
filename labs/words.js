/* Tools › Translations: which products, categories and promotions have no text in
   a language, on one screen. BM shows one record in one language at a time.

   Opened with Alt+Shift+T, from the popup or from the search. Choose a language
   and it lists what's missing. "List to translate" downloads that as a table for
   Excel or a translator; "Read translated list" takes it back, says what it would
   change, and makes a file for BM's own catalog import. This tool saves nothing in
   BM itself.

   Read: the site's languages, and the texts of the products, categories or
   promotions being looked at, from BM's API. They stay in the page and are gone
   when you close it. The thinking is in labs/words-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.words || !L.api) return;
  const W = L.words, DATA = "data/v99_9/", enc = encodeURIComponent, PART = 100, MOST = 10000;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const many = (n, one, more) => n.toLocaleString("en") + " " + (n === 1 ? one : more || one + "s");
  const ICONS = { lens: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", x: "M6 6l12 12|M18 6L6 18" };
  const icon = (name) => { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("class", "i"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); ICONS[name].split("|").forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }); return s; };

  const STYLE = `
    .tw { position: absolute; inset: 0; pointer-events: auto; background: var(--bg0); color: var(--fg); display: flex; flex-direction: column; font-size: 13px; line-height: 18px; }
    .tw [hidden] { display: none !important; }
    .tw svg.i { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .tw button { font: inherit; }
    .tw .btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; box-sizing: border-box; padding: 0 11px; border-radius: 7px; text-decoration: none; white-space: nowrap; }
    .tw .btn.only { width: 32px; padding: 0; justify-content: center; }
    .tw .flat { border-color: transparent; background: transparent; } .tw .flat:hover:not(:disabled) { background: var(--bg2); }
    .tw-top { flex: none; background: var(--bg); border-bottom: 1px solid var(--line); padding: 0 12px 0 20px; }
    .tw-row { display: flex; align-items: center; gap: 10px; min-height: 56px; }
    .tw-row h2 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; }
    .tw-row > select { height: 34px; max-width: 300px; margin-left: 12px; font-weight: 600; }
    .tw-find { position: relative; flex: 0 1 320px; margin: 0 auto 0 0; } .tw-find svg { position: absolute; left: 10px; top: 8px; color: var(--mut); }
    .tw-find input { width: 100%; box-sizing: border-box; height: 34px; padding: 0 12px 0 35px; border-radius: 8px; background: var(--bg0); }
    .tw-say { color: var(--mut); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tw-say.bad { color: var(--warn); }
    .tw-what { display: flex; align-items: center; gap: 22px; min-height: 38px; }
    .tw-what > [data-k] { align-self: stretch; border: 0; border-bottom: 2px solid transparent; border-top: 2px solid transparent; background: none; padding: 0; color: var(--mut); cursor: pointer; white-space: nowrap; }
    .tw-what > [data-k]:hover { color: var(--fg); } .tw-what > [data-k][aria-pressed=true] { color: var(--fg); font-weight: 600; border-bottom-color: var(--acc); }
    .tw-files { margin-left: auto; display: flex; gap: 6px; } .tw-files .btn { height: 28px; }
    .tw-main { flex: 1; min-height: 0; display: flex; }
    .tw-list { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; padding: 0 20px 40px; scrollbar-width: thin; outline: none; }
    .tw-only { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin: 0 -9px; padding: 12px 0 10px; }
    .tw-only button { border: 0; background: none; color: var(--mut); padding: 4px 9px; border-radius: 6px; cursor: pointer; } .tw-only button:hover { color: var(--fg); background: var(--bg2); }
    .tw-only button[aria-pressed=true] { color: var(--fg); background: var(--bg2); font-weight: 600; } .tw-only button b { font-weight: 400; margin-left: 4px; font-variant-numeric: tabular-nums; }
    .tw-only select { height: 28px; margin-left: auto; }
    .tw-note { margin: 0 0 12px; color: var(--mut); max-width: 80ch; }
    .tw table { width: 100%; border-collapse: collapse; table-layout: fixed; } .tw th { position: sticky; top: 0; z-index: 1; background: var(--bg0); text-align: left; font-weight: 600; font-size: 12px; color: var(--mut); padding: 6px 12px 6px 0; box-shadow: 0 1px 0 var(--line); } .tw th:first-child { width: 27%; }
    .tw td { padding: 7px 12px 7px 0; border-bottom: 1px solid var(--line); vertical-align: top; } .tw tr[data-id] { cursor: pointer; } .tw tr[data-id]:hover td { background: var(--bg2); } .tw tr[data-sel] td { background: var(--tint); }
    .tw td > button { display: block; width: 100%; border: 0; background: none; color: inherit; padding: 0; text-align: left; cursor: pointer; } .tw td span, .tw td small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tw td small { font-size: 12px; line-height: 16px; color: var(--mut); }
    .tw td .no { color: var(--warn); } .tw td .dim { color: var(--mut); }
    .tw-none { color: var(--mut); padding: 26px 0; max-width: 62ch; } .tw-none h3 { margin: 0 0 6px; color: var(--fg); font-size: 16px; line-height: 22px; font-weight: 600; } .tw-none p { margin: 0 0 12px; }
    .tw-side { flex: none; width: min(420px, 44vw); display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); min-height: 0; }
    .tw-head { display: flex; align-items: flex-start; gap: 4px; padding: 14px 10px 10px 18px; } .tw-head > div { flex: 1; min-width: 0; } .tw-head h3 { margin: 0; font-size: 16px; line-height: 22px; font-weight: 600; overflow-wrap: anywhere; } .tw-head p { margin: 2px 0 0; color: var(--mut); overflow-wrap: anywhere; }
    .tw-in { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 0 18px 24px; scrollbar-width: thin; } .tw-in h4 { margin: 20px 0 6px; font-size: 14px; font-weight: 600; } .tw-in p { margin: 0 0 10px; overflow-wrap: anywhere; white-space: pre-line; }
    .tw-in dl { display: grid; grid-template-columns: 74px 1fr; gap: 6px 12px; margin: 0; } .tw-in dt { color: var(--mut); } .tw-in dd { margin: 0; min-width: 0; overflow-wrap: anywhere; } .tw-in dd.no { color: var(--warn); }
    .tw-in ul { list-style: none; margin: 0 0 14px; padding: 0; } .tw-in li { padding: 8px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; } .tw-in li small { display: block; color: var(--mut); font-size: 12px; line-height: 17px; } .tw-in .btn { margin: 0 6px 6px 0; }
    @media (max-width: 900px) { .tw-side { position: absolute; inset: 0 0 0 auto; width: min(420px, 100%); z-index: 4; box-shadow: var(--shadow); } }
  `;

  L.register({
    id: "words",
    frames: "top",
    start(ctx) {
      const KINDS = [["product", "Products", "product"], ["category", "Categories", "category", "categories"], ["promo", "Promotions", "promotion"]];
      const word = (k, n) => { const x = KINDS.find((y) => y[0] === k); return many(n, x[2], x[3]); };
      let box = null, style = null, els = {}, back = null, work = null, frame = 0, apps = {}, site = "", mine = true;
      let catalog = "", locales = null, loc = "", kind = "product", how = "missing", field = "", sel = "", shown = PART, problem = "", from = null;   // from: a translated list that was read
      let sets = {};                                          // kind -> { items, total, done, bad, langs, tally }

      /* ---------- reading ---------- */
      const bad = (e) => e.status === 401 ? "BM says you're signed out." : e.status === 403 ? "You don't have access to these in BM." : "BM didn't answer as expected" + (e.status ? " (" + e.status + ")" : "") + ".";
      const is = (f, l) => ({ term_query: { fields: [f], operator: l.length > 1 ? "one_of" : "is", values: l } });
      const pick = (kind, more) => "(total,hits.(id," + W.FIELDS[kind].map((f) => f[0]).concat(more || []).join(",") + "))";
      // Only online products, and no variants: those use the main product's texts.
      const ASK = {
        product: (start, ids) => [DATA + "product_search", { query: { bool_query: { must: ids ? [is("id", ids)] : [is("catalog_id", [catalog]), is("online_flag", [true])] } }, start, count: 200, sorts: [{ field: "id", sort_order: "asc" }], select: pick("product", ["owning_catalog_id", "type.(**)"]) }],
        category: (start, ids) => [DATA + "category_search", { query: { bool_query: { must: [is("catalog_id", [catalog])].concat(ids ? [is("id", ids)] : []) } }, start, count: 200, sorts: [{ field: "id", sort_order: "asc" }], select: pick("category", ["catalog_id"]) }],
        promo: (start) => [DATA + "sites/" + enc(site) + "/promotion_search", { query: { match_all_query: {} }, start, count: 200, sorts: [{ field: "id", sort_order: "asc" }], select: pick("promo", ["archived"]) }]
      };
      const itemsOf = (kind, j) => (j.hits || []).filter((x) => !(x.type && x.type.variant) && !x.archived && !(kind === "category" && x.id === "root")).map((x) => W.item(kind, x, catalog)).filter(Boolean);
      async function first() {
        const go = (work = new AbortController()).signal; problem = ""; paint();
        try {
          const [s, l] = await Promise.all([
            L.kept("catalog of " + site, 30 * 60e3, () => L.api(DATA + "sites/" + enc(site) + "?select=" + enc("(site_catalog_id)"), null, go)),
            L.kept("languages of " + site, 30 * 60e3, () => L.api(DATA + "sites/" + enc(site) + "/locale_info/locales?count=200", null, go).then((j) => (j.hits || j.data || []).filter((x) => x && x.id && x.active !== false).map((x) => String(x.id)))).catch((e) => { if (e.status === 401 || e.name === "AbortError") throw e; return []; })]);
          if (go.aborted) return;
          catalog = String(s.site_catalog_id || ""); locales = [...new Set(l.map(W.lang))].filter((x) => x !== "default").sort((a, b) => named(a).localeCompare(named(b)));
          if (locales.length) loc = await remembered() || locales[0];
          await read(kind);
        } catch (e) { if (go.aborted) return; problem = bad(e); paint(); }
      }
      // The language you chose last, for this site and as long as the browser is open.
      const memory = () => "sfccWords|" + ctx.host + "|" + site;
      const remembered = async () => { const l = await L.mem.get(memory()); return locales.includes(l) ? l : ""; };
      async function read(k) {
        if (sets[k]) return;
        const go = work.signal, me = sets[k] = { items: [], total: 0, got: 0, done: false, bad: "" }; paint();
        try {
          if (k !== "promo" && !catalog) throw { status: 403 };
          const one = await L.api(...ASK[k](0), go), more = [], parts = [itemsOf(k, one)];
          me.total = one.total || 0; me.got = (one.hits || []).length; me.items = parts[0]; paint();
          for (let s = 200, i = 1; s < Math.min(me.total, MOST); s += 200, i++) more.push(L.api(...ASK[k](s), go).then((j) => { parts[i] = itemsOf(k, j); me.got += (j.hits || []).length; paint(); }));
          await Promise.all(more); if (go.aborted) return;
          me.items = parts.flat(); me.done = true;
          if (!locales.length) { locales = W.langs(me.items); if (locales.length && !loc) loc = locales[0]; }
        } catch (e) { if (go.aborted) return; me.bad = bad(e); }
        me.tally = {}; paint();
      }

      /* ---------- what's shown ---------- */
      const names = (() => { try { return new Intl.DisplayNames(["en"], { type: "language" }); } catch (e) { return null; } })();
      const named = (l) => { try { return names && names.of(l) || l; } catch (e) { return l; } };
      const set = () => sets[kind];
      const tally = (s, l, f) => s.tally ? s.tally[l + "|" + f] || (s.tally[l + "|" + f] = W.tally(s.items, l, f)) : W.tally(s.items, l, f);
      const HOWS = () => [["missing", "Missing", "There's no text in this language. The storefront then normally shows the original."], ["same", "Same as the original", "The text is there, but word for word the original. That can be right, for a brand name for example."], ["all", "All"]];
      function list() {
        const s = set(), q = els.find.value.trim().toLowerCase().split(/\s+/).filter(Boolean); if (!s || !loc) return [];
        if (q.length) return s.items.filter((it) => { const hay = (it.id + "\n" + Object.values(it.vals).map((v) => (v.default || "") + "\n" + (v[loc] || "")).join("\n")).toLowerCase(); return q.every((w) => hay.includes(w)); });
        return how === "all" ? s.items : s.items.filter((it) => W.has(it, loc, how, field));
      }

      /* ---------- drawing ---------- */
      const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); };
      const button = (text, fn, cls, tip) => { const b = h("button", "btn" + (cls ? " " + cls : ""), text); b.type = "button"; if (tip) { b.title = tip; if (!text) b.setAttribute("aria-label", tip); } b.addEventListener("click", fn); return b; };
      function draw() {
        if (!box) return;
        const s = set(), root = box.getRootNode();
        els.say.className = "tw-say" + (s && s.done && s.total > MOST ? " bad" : "");
        els.say.textContent = s && !s.done && !s.bad ? s.total > 200 ? "Reading " + s.got.toLocaleString("en") + " of " + Math.min(s.total, MOST).toLocaleString("en") + "…" : "Reading…" : s && s.total > MOST ? "Only the first " + MOST.toLocaleString("en") + " of " + s.total.toLocaleString("en") : "";
        els.kinds.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === kind)));
        els.loc.hidden = !locales || !locales.length;
        // The languages, with how much is missing in each. Drawn again only when that changes.
        const key = locales ? locales.join() + kind + (s && s.done) : ""; if (key !== els.loc.dataset.key) { els.loc.dataset.key = key; els.loc.replaceChildren(...(locales || []).map((l) => { const n = s && s.done ? tally(s, l, "").missing : 0, o = h("option", "", named(l) + (s && s.done ? n ? " · " + word(kind, n) + " incomplete" : " · complete" : "")); o.value = l; return o; })); els.loc.value = loc; }
        els.out.hidden = !(s && s.done && loc); els.take.hidden = !(s && s.done && loc && kind !== "promo");
        const top = els.list.scrollTop, had = els.list.contains(root.activeElement) ? root.activeElement.dataset.f : "";
        els.list.replaceChildren(...body(s)); els.list.scrollTop = top;
        if (had) { const f = [...els.list.querySelectorAll("[data-f]")].find((y) => y.dataset.f === had); if (f) f.focus({ preventScroll: true }); }
        side();
      }
      function body(s) {
        const none = h("div", "tw-none"), say = (t, p, ...more) => { none.append(h("h3", "", t), h("p", "", p), ...more); return [none]; };
        const wrong = problem || s && s.bad;
        if (wrong) return say("The texts can't be shown", wrong, ...(mine ? [button("Try again", () => { if (work) work.abort(); sets = {}; first(); })] : []));
        if (!s || !s.items.length && !s.done) return say("Reading…", "The texts of all " + KINDS.find((x) => x[0] === kind)[1].toLowerCase() + ", in every language.");
        if (!loc) return s.done ? say("There's only one language here", "This site has no other language than the original, or BM doesn't let you see which ones it has.") : [none];
        const only = h("div", "tw-only"), q = els.find.value.trim(), t = tally(s, loc, field), n = { missing: t.missing, same: t.same, all: s.items.length };
        HOWS().forEach(([k, name]) => { if (k === "same" && !n.same && how !== "same") return; const b = h("button", "", name); b.type = "button"; b.dataset.f = "how:" + k; b.setAttribute("aria-pressed", String(!q && how === k)); b.append(h("b", "", n[k].toLocaleString("en"))); b.addEventListener("click", () => { how = k; els.find.value = ""; shown = PART; els.list.scrollTop = 0; paint(); }); only.append(b); });
        const pickField = h("select"); pickField.setAttribute("aria-label", "Which text"); pickField.dataset.f = "field"; [["", "Every text"]].concat(W.fields(kind)).forEach(([v, name]) => { const o = h("option", "", name); o.value = v; pickField.append(o); }); pickField.value = field; pickField.addEventListener("change", () => { field = pickField.value; shown = PART; els.list.scrollTop = 0; paint(); }); only.append(pickField);
        const out = [only], note = HOWS().find((x) => x[0] === how)[2], l = list(); if (note && !q && l.length) out.push(h("p", "tw-note", note));
        if (!l.length) { if (!s.done) say("Reading…", "Nothing so far."); else if (q) say("Nothing found", "None has these words in its ID or texts."); else say(how === "missing" ? "Nothing is missing" : "Nothing here", how === "missing" ? "Every " + (field ? W.fields(kind).find((f) => f[0] === field)[1].toLowerCase() : "text") + " here has a " + named(loc) + " one." : ""); out.push(none); return out; }
        const cols = W.fields(kind).filter((f) => !field || f[0] === field), table = h("table"), hr = h("tr"), tb = h("tbody"), th = h("thead"); hr.append(h("th", "", "Original"), ...cols.map((f) => h("th", "", f[1]))); th.append(hr); table.append(th, tb);
        l.slice(0, shown).forEach((it) => {
          const r = h("tr"), a = h("td"), b = h("button"), go = () => { sel = sel === it.id ? "" : it.id; from = null; paint(); }; r.dataset.id = it.id; if (sel === it.id) r.dataset.sel = "";
          b.type = "button"; b.dataset.f = "i:" + it.id; b.append(h("span", "", it.name)); if (it.name !== it.id) b.append(h("small", "", it.id)); a.append(b); r.addEventListener("click", go); r.append(a);
          cols.forEach(([f]) => { const x = W.look(it.vals[f], loc), td = h("td"); if (x.state === "missing") td.append(h("span", "no", "Missing"), h("small", "", W.plain(x.orig).slice(0, 90))); else if (x.state) { td.append(h("span", x.state === "own" ? "" : "dim", W.plain(x.text).slice(0, 90))); if (x.state === "from") td.append(h("small", "", "From " + named(x.from))); if (x.state === "same") td.append(h("small", "", "Same as the original")); } else td.append(h("span", "dim", "–")); r.append(td); });
          tb.append(r);
        });
        out.push(table); els.more = l.length > shown; return out;
      }

      function side() {
        const s = set(), it = s && s.items.find((x) => x.id === sel); els.side.hidden = !(it || from); if (!it && !from) return;
        const head = h("div", "tw-head"), words = h("div"), b = h("div", "tw-in"), shut = button("", () => { sel = ""; from = null; paint(); }, "only flat", "Close details"); shut.append(icon("x"));
        if (from) translated(words, b); else {
          words.append(h("h3", "", it.name), h("p", "", it.id));
          const go = L.search ? L.search.address({ k: it.kind, id: it.id, g: it.catalog }) : null, to = go && apps[go.app]; if (to) { const a = h("a", "btn", "Open in BM"); a.href = to + go.path; b.append(a); }
          W.fields(it.kind).forEach(([f, name]) => { const x = W.look(it.vals[f], loc); if (!x.state) return; const dl = h("dl"), others = Object.keys(it.vals[f] || {}).filter((l) => l !== "default" && l !== loc).sort(); dl.append(h("dt", "", "Original"), h("dd", "", W.plain(x.orig) || "None"), h("dt", "", loc), h("dd", x.state === "missing" ? "no" : "", x.state === "missing" ? "Missing" : W.plain(x.text) + (x.state === "from" ? " (from " + named(x.from) + ")" : ""))); if (others.length) dl.append(h("dt", "", "Also in"), h("dd", "", others.join(", "))); b.append(h("h4", "", name), dl); });
        }
        head.append(words, shut); els.side.replaceChildren(head, b);
      }

      /* ---------- a list out, and back in ---------- */
      function save(name, text, type) { const a = h("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; box.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
      function download() {
        const q = els.find.value.trim(), rows = W.sheet(list(), loc, how === "all" || q ? ["missing", "same", "own", "from"] : [how], field);
        save(KINDS.find((k) => k[0] === kind)[1].toLowerCase() + "-" + (how === "missing" && !q ? "to-translate" : "texts") + "-" + loc + ".csv", W.csv(rows), "text/csv");
      }
      async function take(file) {
        if (!file) return;
        const s = set(), go = work.signal, k = kind; from = { name: file.name, busy: true }; sel = ""; paint();
        const me = from, fail = (t) => { if (from !== me) return; from = { name: file.name, bad: t }; paint(); };
        try {
          if (file.size > 40e6) return fail("That file is too big.");
          if (/\.xlsx?$/i.test(file.name)) return fail("That's an Excel workbook. In Excel, choose “Save as” and “CSV UTF-8”, and choose that file here.");
          const list = W.rows(W.decode(await file.arrayBuffer())), known = locales, look = W.back(list, s.items, known);
          if (!look) return fail("This isn't a list from “List to translate”: it needs the columns ID, Field, Original and one with the language, like " + loc + ".");
          // What's in the file goes to BM as a whole, so ask BM what's there now.
          const ids = [...new Set(look.changes.map((c) => c.it.id))], fresh = [];
          for (let i = 0; i < ids.length; i += 100) fresh.push(L.api(...ASK[k](0, ids.slice(i, i + 100)), go).then((j) => itemsOf(k, j)));
          const now = (await Promise.all(fresh)).flat(); if (go.aborted || from !== me) return;
          from = Object.assign({ name: file.name, kind: k }, W.back(list, s.items.map((it) => now.find((x) => x.id === it.id) || it), known)); paint();
        } catch (e) { if (!go.aborted) fail(e.status ? bad(e) : "That file can't be read."); }
      }
      const LEFT = { id: "not among the ones shown here", field: "no such field", old: "the original has changed since", tags: "its HTML isn't the same as the original's", twice: "it's in the list twice" };
      function translated(words, b) {
        const f = from; words.append(h("h3", "", "Translated list"), h("p", "", f.name));
        if (f.busy) return b.append(h("p", "", "Reading it, and what BM has now…"));
        if (f.bad) return b.append(h("p", "", f.bad));
        const n = f.changes.length, over = f.changes.filter((c) => c.had), of = new Set(f.changes.map((c) => c.it.id)).size;
        b.append(h("p", "", n ? many(n, "text") + " in " + named(f.loc) + " for " + word(f.kind, of) + "." + (over.length ? " " + many(over.length, "replaces a text", "replace a text") + " that BM has now." : "") : "There's nothing new in it."));
        const quiet = [f.empty ? many(f.empty, "row") + " without a translation" : "", f.same ? many(f.same, "text") + " that BM has already" : ""].filter(Boolean); if (quiet.length) b.append(h("p", "mut", "Not counted: " + quiet.join(", ") + "."));
        if (n) {
          const files = W.files(f.changes, f.loc);
          files.forEach((x) => b.append(button("Download file for " + x.catalog, () => save(x.catalog + "-" + f.loc + ".xml", x.xml, "application/xml"), "primary")));
          b.append(h("p", "mut", "Nothing is in BM yet. Upload " + (files.length > 1 ? "these files" : "this file") + " in Merchant Tools, Products and Catalogs, Import & Export, and import " + (files.length > 1 ? "them" : "it") + " as a catalog in the mode Merge. Try it on a sandbox first."));
        }
        if (f.left.length) { const ul = h("ul"); f.left.slice(0, 50).forEach((x) => { const li = h("li", "", (x.id || "No ID") + ", " + (x.field || "no field")); li.append(h("small", "", "Left out: " + LEFT[x.why])); ul.append(li); }); if (f.left.length > 50) ul.append(h("li", "", "and " + (f.left.length - 50) + " more")); b.append(h("h4", "", many(f.left.length, "row") + " left out"), ul); }
        if (n) { const ul = h("ul"); f.changes.slice(0, 50).forEach((c) => { const li = h("li", "", W.plain(c.text).slice(0, 200)); li.append(h("small", "", c.it.name + ", " + c.label + (c.had ? ". Now: " + W.plain(c.had).slice(0, 120) : ""))); ul.append(li); }); if (n > 50) ul.append(h("li", "", "and " + (n - 50) + " more")); b.append(h("h4", "", "What's in it"), ul); }
      }

      /* ---------- opening and closing ---------- */
      function build() {
        style = style || ctx.ui.css(STYLE);
        box = h("div", "tw"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Translations");
        const head = h("div", "tw-top"), row = h("div", "tw-row"), what = h("div", "tw-what"), find = h("div", "tw-find"), main = h("div", "tw-main"), files = h("div", "tw-files");
        els = { kinds: KINDS.map(([k, name]) => { const b = h("button", "", name); b.type = "button"; b.dataset.k = k; b.addEventListener("click", () => { kind = k; field = sel = ""; from = null; shown = PART; els.list.scrollTop = 0; if (locales && !problem) read(k); paint(); }); return b; }) };
        els.loc = h("select"); els.loc.setAttribute("aria-label", "Language"); els.loc.hidden = true; els.loc.addEventListener("change", () => { loc = els.loc.value; L.mem.set(memory(), loc); from = null; shown = PART; els.list.scrollTop = 0; paint(); });
        els.find = h("input"); els.find.type = "text"; els.find.placeholder = "Find by ID or text"; els.find.spellcheck = false; els.find.autocomplete = "off"; els.find.maxLength = 120; els.find.setAttribute("aria-label", els.find.placeholder); els.find.addEventListener("input", () => { shown = PART; els.list.scrollTop = 0; paint(); }); find.append(icon("lens"), els.find);
        els.say = h("span", "tw-say"); els.say.setAttribute("role", "status"); const x = button("", close, "only flat", "Close"); x.append(icon("x"));
        row.append(h("h2", "", "Translations"), els.loc, find, els.say, x);
        els.file = h("input"); els.file.type = "file"; els.file.accept = ".csv,.txt,.tsv"; els.file.hidden = true; els.file.addEventListener("change", () => { take(els.file.files[0]); els.file.value = ""; });
        els.out = button("List to translate", download, "flat", "What's shown below, for Excel or a translator"); els.take = button("Read translated list…", () => els.file.click(), "flat", "Makes a file for BM's catalog import"); files.append(els.out, els.take, els.file); what.append(...els.kinds, files); head.append(row, what);
        els.list = h("div", "tw-list"); els.list.tabIndex = -1; els.side = h("aside", "tw-side"); els.side.hidden = true; els.side.setAttribute("aria-label", "Details"); main.append(els.list, els.side); box.append(head, main);
        els.list.addEventListener("scroll", () => { if (els.more && els.list.scrollTop + els.list.clientHeight > els.list.scrollHeight - 800) { shown += PART; els.more = false; paint(); } }, { passive: true });
        ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => {
          if (t === "keydown" && e.key === "Escape") { e.preventDefault(); if (sel || from) { sel = ""; from = null; paint(); } else if (els.find.value) { els.find.value = ""; paint(); } else close(); }
          if (t === "keydown" && /^Arrow(Up|Down)$/.test(e.key) && e.target.matches("td > button")) { const l = [...els.list.querySelectorAll("td > button")], n = l[l.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1)]; if (n) { e.preventDefault(); n.focus(); if (sel) n.click(); } }
          if (t === "keydown" && e.key === "Tab") { const f = [...box.querySelectorAll("button, select, input, a[href]")].filter((y) => !y.disabled && y.getClientRects().length); if (f.length && e.target === f[e.shiftKey ? 0 : f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
          e.stopPropagation();
        }));
        ctx.ui.layer.append(box);
      }
      function open() {
        if (box) return;
        site = L.siteId(); apps = L.bases(); back = document.activeElement; build();
        ctx.ui.dock.style.visibility = "hidden";
        if (!site || site === "Site") { mine = false; problem = "Choose a site first, in the picker above BM's menu."; draw(); } else { mine = true; first(); }
        els.find.focus();
      }
      function close() {
        if (!box) return;
        if (work) work.abort();
        box.remove(); box = null; els = {}; sets = {}; locales = from = null; loc = catalog = problem = sel = field = ""; kind = "product"; how = "missing"; shown = PART;
        ctx.ui.dock.style.visibility = "";
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }
      L.tools.words = { open, items: [{ id: "words", t: "Translations", s: L.keyText("words"), w: "missing translation languages locales localization localisation untranslated texts names descriptions translate" }] };
      ctx.signal.addEventListener("abort", close);
      return {
        update(c) { ctx = c; },
        busy: () => false,
        stop() { close(); if (style) style.remove(); delete L.tools.words; },
        ask(msg) {
          if (msg.type === "toggle" && box) { close(); return { ok: true }; }
          if (msg.type === "open" || msg.type === "toggle") { open(); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();
