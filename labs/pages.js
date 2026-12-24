/* Tools › Pages: every Page Designer page as a small picture of what's on it.
   BM lists pages by name only, so nobody knows any more which one is which. Here
   you recognise them, find them by the words and pictures on them, and see which
   ones are offline, over, nearly the same as another one, empty, or not linked
   from anywhere. The same for content blocks, content assets and pictures.

   BM has no address that gives a page's contents, but its library export has
   everything. So this reads the newest one in Impex/src, or a file from your
   computer, and says how old it is. Next to it, it asks BM for the pages' names,
   to show the ones made since.

   It only reads: nothing is changed in BM. The words on the pages are kept in
   the browser's memory (chrome.storage.session) for Search everything, and are
   gone when it closes. The part without a page is in pages-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.pages || !L.api) return;
  const P = L.pages, DATA = "data/v99_9/", enc = encodeURIComponent, DAY = 864e5;
  const PART = 60, LOOK = 60, BIG = 300 * 1024 * 1024, OLD = 7 * DAY;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const many = (n, one, more) => n.toLocaleString("en") + " " + (n === 1 ? one : more || one + "s");
  const said = (text) => Object.assign(new Error(text), { said: text });
  const ICONS = { lens: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", x: "M6 6l12 12|M18 6L6 18", file: "M7 3h7l5 5v13H7z|M14 3v5h5", again: "M19 12a7 7 0 1 1-2.2-5.1|M19 4v4h-4" };
  const icon = (name) => { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("class", "i"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); ICONS[name].split("|").forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }); return s; };

  const STYLE = `
    .pg { position: absolute; inset: 0; pointer-events: auto; background: var(--bg0); color: var(--fg); display: flex; flex-direction: column; font-size: 13px; line-height: 18px; }
    .pg [hidden] { display: none !important; }
    .pg svg.i { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .pg button { font: inherit; }
    .pg .btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; box-sizing: border-box; padding: 0 11px; border-radius: 7px; text-decoration: none; white-space: nowrap; }
    .pg .btn.only { width: 32px; padding: 0; justify-content: center; }
    .pg .flat { border-color: transparent; background: transparent; }
    .pg .flat:hover:not(:disabled) { background: var(--bg2); }
    .pg-link { border: 0; background: none; padding: 0; color: var(--acc); cursor: pointer; text-decoration: none; text-align: left; overflow-wrap: anywhere; }
    .pg-link:hover { text-decoration: underline; }
    .pg-top { flex: none; background: var(--bg); border-bottom: 1px solid var(--line); padding: 0 12px 0 20px; }
    .pg-row { display: flex; align-items: center; gap: 10px; min-height: 56px; }
    .pg-row h2 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; }
    .pg-find { position: relative; flex: 0 1 400px; margin: 0 auto 0 18px; }
    .pg-find svg { position: absolute; left: 10px; top: 8px; color: var(--mut); }
    .pg-find input { width: 100%; box-sizing: border-box; height: 34px; padding: 0 12px 0 35px; border-radius: 8px; background: var(--bg0); }
    .pg-say { color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    .pg-say.bad { color: var(--warn); }
    .pg-what { display: flex; align-items: center; gap: 22px; min-height: 38px; }
    .pg-what > [data-k] { align-self: stretch; border: 0; border-bottom: 2px solid transparent; border-top: 2px solid transparent; background: none; padding: 0; color: var(--mut); cursor: pointer; white-space: nowrap; }
    .pg-what > [data-k]:hover { color: var(--fg); }
    .pg-what > [data-k][aria-pressed=true] { color: var(--fg); font-weight: 600; border-bottom-color: var(--acc); }
    .pg-what > [data-k] b { margin-left: 5px; font-weight: 400; color: var(--mut); font-variant-numeric: tabular-nums; }
    .pg-what select { height: 28px; max-width: 220px; } .pg-what .push { margin-left: auto; }
    .pg-main { flex: 1; min-height: 0; display: flex; }
    .pg-list { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; padding: 14px 20px 40px; scrollbar-width: thin; outline: none; }
    .pg-only { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 6px; margin: 0 -9px 14px; }
    .pg-only button { border: 0; background: none; color: var(--mut); padding: 4px 9px; border-radius: 6px; cursor: pointer; }
    .pg-only button:hover { color: var(--fg); background: var(--bg2); }
    .pg-only button[aria-pressed=true] { color: var(--fg); background: var(--bg2); font-weight: 600; }
    .pg-only button b { font-weight: 400; margin-left: 4px; font-variant-numeric: tabular-nums; }
    .pg-note { margin: -4px 0 16px; color: var(--mut); max-width: 72ch; }
    .pg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 24px 20px; align-items: start; }
    .pg-c { display: block; min-width: 0; border: 0; padding: 0; background: none; color: inherit; text-align: left; cursor: pointer; }
    .pg-grid.names { grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 2px; } .names .pg-c { padding: 7px 10px; margin-left: -10px; border-radius: 6px; } .names .pg-c:hover, .names .pg-c:focus-visible, .names .pg-c[aria-current=true] { background: var(--bg2); }
    .pg-c:focus-visible { outline: none; }
    /* A sheet of paper, also in a dark theme: a storefront is nearly always light. */
    .pg-p { display: block; position: relative; aspect-ratio: 4 / 5; border-radius: 6px; background: #fff; color: #23282e; margin-bottom: 9px; overflow: hidden; box-shadow: 0 0 0 1px var(--line); }
    .pg-c:hover .pg-p { box-shadow: 0 0 0 2px var(--mut); }
    .pg-c[aria-current=true] .pg-p, .pg-c:focus-visible .pg-p { box-shadow: 0 0 0 3px var(--acc); }
    .pg-p.dull > * { opacity: .38; }
    .pg-p.none { background: transparent; color: var(--mut); display: flex; align-items: center; justify-content: center; text-align: center; padding: 14px; box-sizing: border-box; font-size: 12px; line-height: 17px; }
    .pg-p img { display: block; width: 100%; height: 38%; object-fit: cover; background: #eef0f2; }
    .pg-p .lost { display: block; height: 12%; background: #eef0f2; }
    .pg-p .two { display: flex; gap: 4px; height: 25%; padding: 5px 8px 0; box-sizing: border-box; } .pg-p .two > * { flex: 1; min-width: 0; height: 100%; }
    .pg-p em, .pg-p i { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; font-style: normal; padding: 0 9px; overflow-wrap: anywhere; }
    .pg-p em { font-size: 11px; line-height: 13px; font-weight: 700; -webkit-line-clamp: 2; margin: 7px 0 2px; }
    .pg-p i { font-size: 8px; line-height: 10.5px; color: #69717b; -webkit-line-clamp: 3; margin: 2px 0 5px; }
    .pg-pic { aspect-ratio: 1; background: #fff; } .pg-pic img { height: 100%; object-fit: contain; background: none; }
    .pg-n { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
    .pg-s { display: block; color: var(--mut); font-size: 12px; line-height: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pg-s.warn { color: var(--warn); }
    .pg-s.hit { white-space: normal; overflow-wrap: anywhere; } .pg-s mark { background: var(--tint); color: var(--fg); font-weight: 600; border-radius: 2px; }
    .pg-none { color: var(--mut); padding: 30px 0; max-width: 62ch; } .pg-none h3 { margin: 0 0 6px; color: var(--fg); font-size: 16px; line-height: 22px; font-weight: 600; } .pg-none ol { padding-left: 20px; margin: 10px 0 16px; } .pg-none li { margin: 5px 0; } .pg-none .do { display: flex; flex-wrap: wrap; gap: 8px; }

    .pg-side { flex: none; width: min(440px, 44vw); display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); min-height: 0; outline: none; }
    .pg-head { display: flex; align-items: flex-start; gap: 4px; padding: 14px 10px 10px 18px; } .pg-head > div { flex: 1; min-width: 0; }
    .pg-head h3 { margin: 0; font-size: 16px; line-height: 22px; font-weight: 600; overflow-wrap: anywhere; } .pg-head p { margin: 2px 0 0; color: var(--mut); overflow-wrap: anywhere; }
    .pg-body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 0 18px 24px; scrollbar-width: thin; }
    .pg-do { display: flex; flex-wrap: wrap; gap: 6px; margin: 2px 0 14px; }
    .pg-facts { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; margin: 0 0 18px; } .pg-facts dt { color: var(--mut); } .pg-facts dd { margin: 0; min-width: 0; overflow-wrap: anywhere; } .pg-facts dd.warn { color: var(--warn); } .pg-facts dd > button { display: block; }
    .pg-body h4 { margin: 0 0 4px; font-size: 14px; font-weight: 600; }
    .pg-out { list-style: none; margin: 0; padding: 0; } .pg-out li { display: flex; gap: 10px; padding: 9px 0; border-top: 1px solid var(--line); }
    .pg-out div { flex: 1; min-width: 0; } .pg-out span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; } .pg-out small { display: block; font-size: 12px; line-height: 16px; color: var(--mut); } .pg-out small.warn { color: var(--warn); }
    .pg-out img { width: 56px; height: 56px; object-fit: cover; border-radius: 5px; background: #fff; flex: none; }
    .pg-big { display: block; width: 100%; max-height: 300px; object-fit: contain; background: #fff; border-radius: 8px; margin-bottom: 14px; box-shadow: 0 0 0 1px var(--line); }
    .pg.drop::after { content: "Drop the library file here"; position: absolute; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 600; background: var(--bg0); opacity: .94; box-shadow: inset 0 0 0 4px var(--acc); }
    @media (max-width: 900px) { .pg-side { position: absolute; inset: 0 0 0 auto; width: min(440px, 100%); z-index: 2; box-shadow: var(--shadow); } }
  `;

  L.register({
    id: "pages",
    frames: "top",
    start(ctx) {
      const signal = ctx.signal;
      const KINDS = [["page", "Pages"], ["block", "Content blocks"], ["content", "Content assets"], ["pic", "Pictures"]];
      const HOW = {                                         // [name, which, a word about it]
        page: [["all", "All", () => true], ["off", "Offline", (s) => s.state === "off"], ["soon", "Starts later", (s) => s.state === "soon"], ["ended", "Ended", (s) => s.state === "ended", "Their schedule is over: nobody sees them any more."],
          ["copies", "Much like another", (s) => s.copies.length > 0, "At least 60% of what's on them is also on another page. Often a copy that was only a try-out."],
          ["alone", "No link found", (s) => s.alone, "Nothing in this library links to them and they aren't assigned to a category. A menu, a slot, a redirect, an email or a home page setting still may: look before you delete one."],
          ["empty", "Nothing on it", (s) => s.empty], ["old", "Parts that ended", (s) => s.old > 0, "These pages still hold components whose schedule is over."], ["fresh", "Newer than the file", (s) => s.fresh]],
        block: [["all", "All", () => true], ["alone", "On no page", (s) => s.alone], ["copies", "On several pages", (s) => s.on.length > 1, "A change to one of these shows on all its pages."]],
        content: [["all", "All", () => true], ["off", "Offline", (s) => s.state === "off"], ["alone", "No link found", (s) => s.alone, "No page or other asset in this library uses them. Slots, categories and the storefront's code often do, by ID: look before you delete one."]],
        pic: [["all", "On pages and assets", () => true], ["several", "In several places", (s) => s.on.length > 1], ["gone", "File missing", (s) => s.gone, "The page asks for them, but there's no such file in the library's folder."],
          ["spare", "Not used", (s) => s.spare, "Files in the library's folder that no page or content asset in the export shows. Slots, styles and code may still use them."]]
      };
      let box = null, style = null, els = {}, back = null, work = null, frame = 0, apps = {}, site = "";
      let files = [], from = null, busy = "", problem = "", w = null, lib = null, names = null;   // from: { name, at, path } what's being shown
      let kind = "page", how = "all", folder = "", sort = "name", shown = PART, sel = "", rows = [], pics = [], folderFiles = null, reading = null;
      let dates = new Map(), dated = null, sideKey = "";

      /* ---------- reading ---------- */
      const bad = (e) => e.said || (e.status === 401 ? "BM says you're signed out." : e.status === 403 ? "You don't have access to this in BM." : "BM didn't answer as expected" + (e.status ? " (" + e.status + ")" : "") + ".");
      async function first() {
        const go = (work = new AbortController()).signal;
        busy = "Looking for a library export in Impex…"; paint();
        askNames(go);
        try {
          files = await exportsIn(go);
          if (files.length) return await open(files[0], go);
        } catch (e) { if (go.aborted) return; if (e.status !== 403 && e.status !== 404) problem = bad(e); }
        busy = ""; paint();
      }
      // The newest few files that are a library, whatever they're called.
      let kept = null;                                        // the last export that was read
      let sniffed = new Map();                                // path + date -> is it a library?
      async function exportsIn(go) {
        if (!sniffed.size) sniffed = new Map(await L.mem.get("sfccLibraries|" + ctx.host) || []);
        const all = P.order((await L.dav.list("Impex/src/", true, go)).filter((f) => !f.dir)).slice(0, LOOK), out = [];
        for (let i = 0; i < all.length && out.length < 1; i += 12) {
          const some = await Promise.all(all.slice(i, i + 12).map((f) => sniffed.has(f.path + f.at) ? (sniffed.get(f.path + f.at) ? f : null) : /\.gz$/i.test(f.path) ? (/librar/i.test(f.path) ? f : null) : L.dav.read(f.path, 0, 3000, go).then((r) => { const is = P.isLibrary(r.text); sniffed.set(f.path + f.at, is); return is ? f : null; }, (e) => { if (e.status === 401 || go.aborted) throw e; return null; })));
          out.push(...some.filter(Boolean));
        }
        L.mem.set("sfccLibraries|" + ctx.host, [...sniffed].slice(-300));
        return out.sort((a, b) => b.at - a.at);
      }
      async function open(f, go) {
        // Closed and opened again: it was read already. The names are asked anyway.
        if (kept && kept.site === site && kept.f.path === f.path && kept.f.at === f.at && Date.now() - kept.t < 3600e3) { lib = kept.lib; use(kept.f, go); return; }
        busy = "Reading " + f.name + "…"; problem = ""; paint();
        if (f.size > BIG) throw said(f.name + " is too big to read here (" + Math.round(f.size / 1048576) + " MB).");
        await show(f, await L.dav.blob(f.path, go), go);
      }
      async function mine(file) {
        if (!file) return;
        if (work) work.abort();
        const go = (work = new AbortController()).signal;
        if (!names) askNames(go);
        busy = "Reading " + file.name + "…"; problem = ""; paint();
        try {
          if (/\.zip$/i.test(file.name)) throw said("That's a ZIP file. Unpack it first and choose the library's XML file in it.");
          if (file.size > BIG) throw said("That file is too big to read here (" + Math.round(file.size / 1048576) + " MB).");
          await show({ name: file.name, at: file.lastModified, own: true }, file, go);
        } catch (e) { if (go.aborted) return; busy = ""; problem = bad(e); paint(); }
      }
      async function show(f, blob, go) {
        if (/\.gz$/i.test(f.name)) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).blob();
        if (!P.isLibrary(await blob.slice(0, 5000).text())) throw said("“" + f.name + "” isn't a content library export.");
        const text = await blob.text(); if (go.aborted) return;
        const it = P.reading(text);
        for (let t = performance.now(); ;) {                   // a moment at a time, so BM stays usable
          const r = it.next(); if (r.done) { lib = r.value; break; }
          if (performance.now() - t > 30) { busy = "Reading " + f.name + ", " + Math.round(r.value * 100) + "%"; status(); await new Promise((ok) => setTimeout(ok)); if (go.aborted) return; t = performance.now(); }
        }
        if (!lib.items.size) throw said("“" + f.name + "” has no content in it.");
        use(f, go);
      }
      function use(f, go) {
        kept = f.own ? null : { site, f, lib, t: kept && kept.lib === lib ? kept.t : Date.now() };
        lib.id = lib.library || site; w = P.look(lib, Date.now(), site); from = f; busy = ""; problem = ""; folderFiles = null; reading = null; dates = new Map(); dated = null; folder = ""; how = "all"; shown = PART; sel = ""; pics = [...w.pics.values()].sort((a, b) => a.path.localeCompare(b.path));
        const here = /#\/edit\/page\/([^/?#]+)/.exec(location.hash); if (here && w.by.has(decodeURIComponent(here[1]))) sel = decodeURIComponent(here[1]);
        merge(); tryDates(go); paint();
        // For the search: the words on these pages. In memory, gone with the browser.
        L.mem.set("sfccPages|" + ctx.host + "|" + site, { at: f.at, items: P.index(w.list) });
      }
      // Only their names, but as they are now. Not documented, so nothing depends on it.
      async function askNames(go) {
        try {
          const page = (start) => L.api("bm/v1/sites/" + enc(site) + "/pages?search_term=&start=" + start + "&count=200&locale=default&display_locale=default", null, go), out = new Map();
          for (let start = 0; start < 5000; start += 200) {
            const j = await page(start), l = j.hits || j.data || [];
            l.forEach((x) => { if (x && x.id && !out.has(String(x.id))) out.set(String(x.id), named(x.name) || String(x.id)); });
            if (l.length < 200 || start + 200 >= (j.total || 0)) break;
          }
          names = out; merge(); paint();
        } catch (e) { if (!names) names = null; }
      }
      const named = (v) => String(v && typeof v === "object" ? v.default || Object.values(v).find((x) => typeof x === "string") || "" : v || "").trim();
      function merge() {
        const known = w ? w.list : [];
        const fresh = names ? [...names].filter(([id]) => !w || !w.by.has(id)).map(([id, name]) => ({ id, name, kind: "page", fresh: true, state: "", hay: (name + "\n" + id).toLowerCase(), words: [], pics: [], parts: [], copies: [], back: [], on: [], cats: [], folders: [], it: null })) : [];
        rows = known.concat(fresh).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
      }
      const get = (id) => rows.find((s) => s.id === id);

      // When was it made, and last changed? The file doesn't say; the API may.
      const dateOf = (id, go) => { if (!dates.has(id)) dates.set(id, L.api(DATA + "libraries/" + enc(lib.id) + "/content/" + enc(id) + "?select=" + enc("(creation_date,last_modified)"), null, go).then((j) => { const d = { made: Date.parse(j.creation_date) || 0, last: Date.parse(j.last_modified) || 0 }; dates.set(id, d); return d; }, () => { dates.set(id, null); return null; })); return Promise.resolve(dates.get(id)); };
      async function tryDates(go) {
        const no = "sfccNoDates|" + ctx.host + "|" + L.who(); if (Date.now() - (await L.mem.get(no) || 0) < 3600e3 || go.aborted) return;
        const some = w.list.filter((s) => s.kind === "page").slice(0, 3);
        for (const s of some) { const d = await dateOf(s.id, go); if (d && d.last) { dated = { ok: true, all: false }; paint(); return; } }
        if (some.length && !go.aborted) L.mem.set(no, Date.now());
      }
      async function allDates() {
        if (!dated || dated.all) return;
        dated.all = true; const go = work.signal, l = rows.filter((s) => s.kind === "page"); let n = 0;
        await Promise.all(l.map((s) => dateOf(s.id, go).then(() => { n++; if (n % 10 === 0) { dated.n = n; paint(); } })));
        dated.n = 0; paint();
      }

      // The library's own files, for "not used" and "file missing".
      function askFiles() {
        if (reading || !w) return;
        const go = work.signal, me = reading = { bad: "" };
        L.dav.list("Libraries/" + lib.id + "/", true, go).then((l) => {
          if (reading !== me) return;
          const at = "Libraries/" + lib.id + "/", had = l.filter((f) => !f.dir && f.path.startsWith(at)).map((f) => f.path.slice(at.length).replace(/^[^/]+\//, ""));
          if (!had.length) { me.bad = "The library's folder is empty, or its files are elsewhere."; return paint(); }
          const low = new Set(had.map((p) => p.toLowerCase()));
          pics.forEach((p) => { p.gone = !/^(?:https?:)?\/\//.test(p.path) && !low.has(p.path.toLowerCase()); });
          folderFiles = [...new Set(P.unused(had, w.pics))].sort().map((path) => ({ path, on: [], spare: true })); paint();
        }, (e) => { if (go.aborted) return; me.bad = e.status === 403 || e.status === 404 ? "You can't read the library's folder, so this can't be told." : bad(e); paint(); });
      }

      /* ---------- drawing ---------- */
      const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); };
      const day = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      const moment = (t) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
      const src = (path, spare) => /^(?:https?:)?\/\//.test(path) ? "" : "/on/demandware.static/-/" + (spare ? "Sites-" + lib.id + "-Library" : "Library-Sites-" + lib.id) + "/default/" + path.split("/").map(enc).join("/");
      // A private library's files may be at another address than a shared one's.
      function pic(path, cls, gone) {
        const u = src(path); if (!u) return null;                                 // from another server: BM doesn't need to tell them
        const i = h("img", cls); i.loading = "lazy"; i.decoding = "async"; i.alt = ""; i.draggable = false; let tries = 0;
        i.addEventListener("error", () => { if (!tries++) i.src = src(path, true); else if (gone) gone(i); else i.replaceWith(h("span", "lost")); });
        i.src = u; return i;
      }
      const button = (text, fn, cls, tip) => { const b = h("button", "btn" + (cls ? " " + cls : ""), text); b.type = "button"; if (tip) b.title = tip; b.addEventListener("click", fn); return b; };
      const link = (text, fn) => { const b = h("button", "pg-link", text); b.type = "button"; b.addEventListener("click", fn); return b; };
      function status() {
        if (!box) return;
        const age = from ? Date.now() - from.at : 0;
        els.say.classList.toggle("bad", !!problem || !busy && !!from && age > OLD);
        els.say.textContent = problem && w ? problem : busy || (dated && dated.n ? "Asking for dates, " + dated.n + "…" : from ? "As in " + (from.own ? "your file" : "the export") + " of " + day(from.at) : "");
        els.say.title = from ? from.name + ", " + moment(from.at) : "";
      }
      const base = () => kind === "pic" ? pics : rows.filter((s) => s.kind === kind);
      function list() {
        const q = els.find.value.trim(), f = HOW[kind].find((x) => x[0] === how) || HOW[kind][0];
        let l = kind === "pic" && how === "spare" ? folderFiles || [] : base().filter(f[2]);
        if (kind === "pic") { const words = q.toLowerCase().split(/\s+/).filter(Boolean); return l.filter((p) => words.every((x) => p.path.toLowerCase().includes(x))); }
        if (folder) l = l.filter((s) => folder === "\n" ? !s.folders.length : s.folders.includes(folder));
        if (sort !== "name") { const t = (s) => { const d = dates.get(s.id); return d && d[sort] || 0; }; l = l.slice().sort((a, b) => t(b) - t(a)); }
        return P.find(l, q);
      }
      function draw() {
        if (!box) return;
        status();
        const q = els.find.value.trim(), all = base();
        els.kinds.forEach((b) => { const k = b.dataset.k, n = k === "pic" ? pics.length : rows.filter((s) => s.kind === k).length; b.hidden = !w && k !== "page" || !n && k !== "page"; b.setAttribute("aria-pressed", String(k === kind)); b.replaceChildren(KINDS.find((x) => x[0] === k)[1], ...(n ? [h("b", "", n.toLocaleString("en"))] : [])); });
        els.kinds[0].parentNode.hidden = !rows.length;
        els.save.hidden = !w; els.source.lastChild.textContent = w ? "Other file" : "Choose a file";
        const folders = kind === "pic" ? [] : [...new Set(all.flatMap((s) => s.folders))].sort((a, b) => a.localeCompare(b));
        els.folder.hidden = !folders.length;
        const fk = kind + folders.join("\n"); if (els.folder.dataset.is !== fk) { els.folder.dataset.is = fk; els.folder.replaceChildren(...[["", "All folders"], ["\n", "In no folder"]].concat(folders.map((f) => [f, f])).map(([v, t]) => { const o = h("option", "", t); o.value = v; return o; })); }
        els.folder.value = folder;
        els.sort.hidden = !dated || kind !== "page"; els.sort.value = sort;
        if (!rows.length) { els.list.replaceChildren(...nothing()); els.side.hidden = true; return; }

        const only = h("div", "pg-only");
        if (w) HOW[kind].forEach(([id, t, fn]) => {
          const wait = kind === "pic" && (id === "gone" || id === "spare") && !folderFiles, n = wait ? 0 : id === "spare" ? folderFiles.length : all.filter(fn).length;
          if (!n && id !== "all" && !wait && how !== id) return;
          const b = h("button", "", t); b.type = "button"; b.dataset.h = id; b.setAttribute("aria-pressed", String(how === id)); if (!wait) b.append(h("b", "", n.toLocaleString("en")));
          b.addEventListener("click", () => { how = id; shown = PART; els.list.scrollTop = 0; if (wait) askFiles(); paint(); }); only.append(b);
        });
        const f = HOW[kind].find((x) => x[0] === how) || HOW[kind][0], l = list(), out = [only];
        const waiting = kind === "pic" && (how === "gone" || how === "spare") && !folderFiles;
        if (waiting) out.push(h("div", "pg-none", reading && reading.bad || "Looking in the library's folder…"));
        else {
          if (f[3] && l.length) out.push(h("p", "pg-note", f[3]));
          if (!w) out.push(...nothing());
          if (l.length) { const g = h("div", w ? "pg-grid" : "pg-grid names"); g.append(...l.slice(0, shown).map((s) => kind === "pic" ? picCard(s) : card(s, q))); out.push(g); }
          else out.push(h("div", "pg-none", q ? "Nothing here has “" + q + "” in its name, words or pictures." : "None."));
        }
        els.more = l.length > shown;
        const a = active(), key = a && els.list.contains(a) && (a.dataset.id ? '[data-id="' + CSS.escape(a.dataset.id) + '"]' : a.dataset.h ? '[data-h="' + a.dataset.h + '"]' : ""), top = els.list.scrollTop;
        els.list.replaceChildren(...out); els.list.scrollTop = top;
        if (key) { const x = els.list.querySelector(key); if (x) x.focus({ preventScroll: true }); }
        side();
        // What had the focus may be gone: keep the keys in here.
        if (!active()) (els.side.hidden ? els.list : els.side).focus({ preventScroll: true });
      }
      const active = () => ctx.ui.root.activeElement;
      // One line that says what's out of the ordinary; the ID when nothing is.
      function line(s) {
        if (s.fresh) return ["Made after this file", 0];
        if (s.kind !== "page" && s.kind !== "content") return [s.on.length ? "On " + many(s.on.length, "page") : "On no page", 0];
        if (s.state === "off") return ["Offline", 1]; if (s.state === "ended") return ["Ended " + day(s.to), 1]; if (s.state === "soon") return ["Starts " + day(Math.min(...s.it.rules.map((r) => r.from).filter((t) => t > Date.now()))), 1];
        return [s.to ? "Until " + day(s.to) : s.some ? "Only for some" : s.id, 0];
      }
      function card(s, q) {
        const b = h("button", "pg-c"); b.type = "button"; b.dataset.id = s.id; b.setAttribute("aria-current", String(sel === s.id)); b.title = s.name + "\n" + s.id;
        if (!w) { b.append(h("span", "pg-n", s.name), h("span", "pg-s", s.id)); b.addEventListener("click", () => choose(sel === s.id ? "" : s.id)); return b; }
        b.append(paper(s), h("span", "pg-n", s.name));
        const [t, warn] = line(s), hit = q && P.where(s, q), d = sort !== "name" && dates.get(s.id);
        if (hit) { const x = h("span", "pg-s hit"); x.append(hit[0], h("mark", "", hit[1]), hit[2]); b.append(x); } else b.append(h("span", "pg-s" + (warn ? " warn" : ""), t));
        if (d && d[sort]) b.append(h("span", "pg-s", (sort === "made" ? "Made " : "Changed ") + day(d[sort])));
        b.addEventListener("click", () => choose(sel === s.id ? "" : s.id));
        return b;
      }
      // The page in small: its components' own pictures and words, from the top.
      function paper(s) {
        const p = h("span", "pg-p" + (s.state === "off" || s.state === "ended" ? " dull" : ""));
        if (!s.it || s.empty) { p.className = "pg-p none"; p.textContent = s.it ? "Nothing on it" : "Not in the file yet"; return p; }
        let room = 9, small = [];
        const flush = () => { if (!small.length) return; if (small.length === 1) p.append(small[0]); else for (let i = 0; i < small.length && i < 6; i += 3) { const r = h("span", "two"); r.append(...small.slice(i, i + 3)); p.append(r); } small = []; };
        for (const { it } of [{ it: s.it }].concat(s.parts)) {
          if (room < 1) break;
          const imgs = [...it.pics].slice(0, 3).map((x) => pic(x)).filter(Boolean), title = it.title, text = it.words.find((x) => x !== title && x.length > 2);
          if (imgs.length) { small.push(...imgs); room -= 1; if (title || text) flush(); }
          if (title || text) { flush(); if (title) p.append(h("em", "", title.slice(0, 120))); if (text) p.append(h("i", "", text.slice(0, 260))); room -= title ? 1.5 : 1; }
        }
        flush();
        if (!p.childNodes.length) { p.className = "pg-p none"; p.textContent = many(s.parts.length, "component") + ", without words or pictures"; }
        return p;
      }
      function picCard(s) {
        const b = h("button", "pg-c"); b.type = "button"; b.dataset.id = s.path; b.title = s.path; b.setAttribute("aria-current", String(sel === s.path));
        const shot = h("span", "pg-p pg-pic"), lost = (t) => { shot.className = "pg-p pg-pic none"; shot.textContent = t; }, i = pic(s.path, "", () => lost("Doesn't load"));
        if (i) shot.append(i); else lost("On another server");
        const n = s.on.filter((id) => (w.by.get(id) || {}).kind === "page").length, rest = s.on.length - n;
        b.append(shot, h("span", "pg-n", s.path.split("/").pop()), h("span", "pg-s", s.spare ? s.path.split("/").slice(0, -1).join("/") : [n ? "On " + many(n, "page") : "", rest ? (n ? "" : "In ") + many(rest, "asset") : ""].filter(Boolean).join(", ")));
        b.addEventListener("click", () => choose(sel === s.path ? "" : s.path));
        return b;
      }
      // Nothing to show yet: how to get the file.
      function nothing() {
        const d = h("div", "pg-none"); if (busy) return [d];
        d.append(h("h3", "", problem || (rows.length ? "Only the names so far" : "It needs a library export")), h("div", "", "BM only tells what's on a page in an export of the content library. Make one, and this shows every page with its pictures and words."));
        const ol = h("ol"), menu = impex(), a = h("li", "", "Go to "), do_ = h("div", "do");
        if (menu) { const x = h("a", "pg-link", "Import & Export"); x.href = menu; x.target = "_blank"; x.rel = "noopener"; a.append(x); } else a.append("Merchant Tools › Content › Import & Export");
        a.append(", and under Library press Export."); ol.append(a, h("li", "", "Give it a name and wait until its status says it's done."), h("li", "", "Come back here and press Look again."));
        do_.append(button("Look again", () => { problem = ""; first(); }, "primary"), button("Choose a file", () => els.file.click()));
        d.append(ol, do_); return [d];
      }
      // From BM's own menu, for this session only: it's never stored.
      function impex() {
        try { const l = JSON.parse(document.querySelector(L.part("menu.data")).textContent), e = l.find((x) => /ViewLibrary\w*Impex|LibraryImpex/i.test(x.url || "")) || l.find((x) => /^content_impex|content.*impex/i.test(x.id || "")); const u = e && new URL(e.url, location.href); return u && u.origin === location.origin ? u.href : ""; } catch (e) { return ""; }
      }

      /* ---------- the panel ---------- */
      function choose(id) { sel = id; paint(); }
      function jump(id) { const s = get(id); if (!s) return; if (s.kind !== kind) { kind = s.kind; how = "all"; folder = ""; els.find.value = ""; shown = PART; } choose(id); }
      const places = (l) => l.map((id) => get(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
      function side() {
        const s = kind === "pic" ? pics.concat(folderFiles || []).find((p) => p.path === sel) : sel && get(sel), d = s && dates.get(s.id);
        els.side.hidden = !s; if (!s) { sideKey = ""; els.side.replaceChildren(); return; }
        const key = kind + "|" + sel + "|" + !!w + (d && d.last || ""); if (key === sideKey) return;
        sideKey = key;
        const head = h("div", "pg-head"), t = h("div"), body = h("div", "pg-body"), dl = h("dl", "pg-facts"), x = button("", () => choose(""), "only flat", "Close"); x.append(icon("x")); x.setAttribute("aria-label", "Close");
        const fact = (k, v, warn) => { const dd = h("dd", warn ? "warn" : ""); dd.append(...[].concat(v)); dl.append(h("dt", "", k), dd); };
        const links = (l, tail) => { const show = l.slice(0, 12).map((p) => link(p.name + (tail ? tail(p) : ""), () => jump(p.id))); if (l.length > 12) show.push("and " + (l.length - 12) + " more"); return show; };
        head.append(t, x);
        if (kind === "pic") {
          t.append(h("h3", "", s.path.split("/").pop()), h("p", "", s.path));
          const i = pic(s.path, "pg-big", (e) => e.remove()); if (i) body.append(i);
          const l = places(s.on); fact("Used on", l.length ? links(l) : "Nothing in this library"); body.append(dl);
          els.side.replaceChildren(head, body); return;
        }
        t.append(h("h3", "", s.name), h("p", "", s.id));
        const go = h("div", "pg-do"), a = kind === "page" || kind === "content" ? L.search.address({ k: kind, id: s.id }) : null;
        if (a && apps[a.app || "merchant"]) { const o = h("a", "btn primary", kind === "page" ? "Open in Page Designer" : "Open in BM"); o.href = apps[a.app || "merchant"] + a.path; o.target = "_blank"; o.rel = "noopener"; go.append(o); }
        const c = button("Copy ID", () => navigator.clipboard.writeText(s.id).then(() => { c.textContent = "Copied"; setTimeout(() => { c.textContent = "Copy ID"; }, 1200); }, () => {})); go.append(c); body.append(go);
        if (!s.it) { body.append(h("p", "mut", (w ? "It was made after this file, so only its name is known." : "Only its name is known.") + " A new export shows the rest.")); els.side.replaceChildren(head, body); return; }
        if (kind !== "block") {
          const st = { off: "To nobody: it's offline", soon: "Not yet", ended: "No longer", on: s.some ? "Only when one of these fits" : "To everybody" }[s.state];
          const rules = s.it.rules.map((r) => [r.from && r.to ? day(r.from) + " to " + day(r.to) : r.from ? "From " + day(r.from) : r.to ? "Until " + day(r.to) : "", r.groups.length ? "customers in " + r.groups.join(", ") : "", r.locales.length ? "in " + r.locales.join(", ") : "", r.campaign ? "campaign " + r.campaign : "", r.promo ? "promotion " + r.promo : ""].filter(Boolean).join(", ")).filter(Boolean);
          fact("Shown", [h("span", "", st), ...rules.map((r) => h("div", "", r))], s.state !== "on");
        }
        if (d && d.last) fact("Changed", moment(d.last)); if (d && d.made) fact("Made", moment(d.made));
        if (s.type) fact("Type", s.type + (s.dynamic ? ", chosen by category or product" : ""));
        if (s.folders.length) fact("Folder", s.folders.join(", "));
        if (s.cats.length) fact(s.cats.every((y) => y.type === "product") ? "Products" : "Categories", s.cats.slice(0, 20).map((y) => y.id).join(", ") + (s.cats.length > 20 ? " and " + (s.cats.length - 20) + " more" : ""));
        if (s.it.langs.length) fact("Also in", s.it.langs.join(", "));
        const on = places(s.on), by = places(s.back); if (kind === "page") fact("Linked from", by.length ? links(by) : "Nothing in this library"); else fact("On", on.length ? links(on) : by.length ? links(by) : "No page in this library");
        if (s.copies.length) fact("Much like", links(s.copies.map((y) => Object.assign({ share: y.share }, get(y.id))), (p) => ", " + Math.round(p.share * 100) + "% the same"));
        body.append(dl);
        if (!s.empty) {
          const ul = h("ul", "pg-out"), all = (s.it.words.length || s.it.pics.size ? [{ it: s.it, deep: 1 }] : []).concat(s.parts);
          all.slice(0, 200).forEach(({ it, deep }) => {
            const li = h("li"), m = h("div"), st = it === s.it ? "on" : P.stateOf(it, Date.now(), site), words = it.words.filter((y) => y !== it.title).join(" · ").slice(0, 300), shared = it.kind === "block" && it !== s.it;
            li.style.paddingLeft = Math.min(deep - 1, 5) * 16 + "px";
            m.append(h("small", "", (shared ? "Content block: " : "") + (it.name || P.typeName(it.type) || "Text"))); if (it.title) m.append(h("span", "", it.title)); if (words) { const y = h("span", it.title ? "mut" : "", words); m.append(y); }
            if (st === "ended" || st === "soon") m.append(h("small", "warn", st === "ended" ? "No longer shown" : "Not shown yet")); else if (it !== s.it && P.some(it)) m.append(h("small", "", "Only for some"));
            if (shared) m.append(link("See where else it is", () => jump(it.id)));
            li.append(m); const i = [...it.pics].map((y) => pic(y, "", (e) => e.remove())).find(Boolean); if (i) li.append(i); ul.append(li);
          });
          body.append(h("h4", "", "What's on it"), ul); if (all.length > 200) body.append(h("p", "mut", "and " + (all.length - 200) + " more"));
        }
        els.side.replaceChildren(head, body);
        if (dated && kind === "page" && !dates.has(s.id)) dateOf(s.id, work.signal).then(paint);
      }

      /* ---------- the list as a file ---------- */
      // For tidying up together: a cell that a spreadsheet would run is made plain.
      const cell = (v) => { v = String(v == null ? "" : v).replace(/\s+/g, " "); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      function download() {
        const l = list(), t = (n) => n ? new Date(n).toISOString().slice(0, 10) : "", see = { off: "Offline", soon: "Starts later", ended: "Ended", on: "Shown" };
        const lines = kind === "pic" ? [["Picture", "Used on"]].concat(l.map((p) => [p.path, places(p.on).map((s) => s.name).join(" | ")])) :
          [["Name", "ID", "Type", "Shown", "From", "Until", "Folders", "Categories", "Linked from", "On pages", "Much like", "Components", "First words"]].concat(l.map((s) => [s.name, s.id, s.type, see[s.state] || "", t(s.from), t(s.to), s.folders.join(" | "), s.cats.map((c) => c.id).join(" | "), s.back.join(" | "), s.on.join(" | "), s.copies.map((c) => c.id).join(" | "), s.parts.length, (s.words[0] || "").slice(0, 120)]));
        const a = h("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" })); a.download = KINDS.find((k) => k[0] === kind)[1].toLowerCase().replace(" ", "-") + ".csv"; box.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
      }

      /* ---------- opening and closing ---------- */
      function build() {
        style = style || ctx.ui.css(STYLE);
        box = h("div", "pg"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Pages");
        const head = h("div", "pg-top"), row = h("div", "pg-row"), what = h("div", "pg-what"), find = h("div", "pg-find"), main = h("div", "pg-main"), pick = (label, opts, fn) => { const s = h("select"); s.setAttribute("aria-label", label); opts.forEach(([v, t]) => { const o = h("option", "", t); o.value = v; s.append(o); }); s.addEventListener("change", () => { fn(s.value); shown = PART; els.list.scrollTop = 0; paint(); }); return s; };
        els = { kinds: KINDS.map(([k]) => { const b = h("button"); b.type = "button"; b.dataset.k = k; b.addEventListener("click", () => { kind = k; how = "all"; folder = ""; sel = ""; shown = PART; els.list.scrollTop = 0; paint(); }); return b; }) };
        els.find = h("input"); els.find.type = "text"; els.find.placeholder = "Find by name, or by words and pictures on it"; els.find.spellcheck = false; els.find.autocomplete = "off"; els.find.maxLength = 120; els.find.setAttribute("aria-label", els.find.placeholder);
        els.find.addEventListener("input", () => { shown = PART; els.list.scrollTop = 0; paint(); }); find.append(icon("lens"), els.find);
        els.say = h("span", "pg-say"); els.say.setAttribute("role", "status");
        els.file = h("input"); els.file.type = "file"; els.file.accept = ".xml,.gz,.zip"; els.file.hidden = true; els.file.addEventListener("change", () => { mine(els.file.files[0]); els.file.value = ""; });
        els.source = button("", () => els.file.click(), "", "Read a library export from your computer"); els.source.append(icon("file"), h("span"));
        const x = button("", close, "only flat", "Close"); x.setAttribute("aria-label", "Close"); x.append(icon("x"));
        row.append(h("h2", "", "Pages"), find, els.say, els.source, els.file, x);
        els.sort = pick("Order", [["name", "By name"], ["last", "Last changed first"], ["made", "Newest first"]], (v) => { sort = v; if (v !== "name") allDates(); }); els.folder = pick("Folder", [], (v) => { folder = v; });
        els.sort.hidden = els.folder.hidden = true;
        els.save = button("Download as list", download, "flat", "What's shown below, for Excel"); els.save.hidden = true;
        const gap = h("span", "push"); what.append(...els.kinds, gap, els.folder, els.sort, els.save); head.append(row, what);
        els.list = h("div", "pg-list"); els.list.tabIndex = -1; els.side = h("aside", "pg-side"); els.side.tabIndex = -1; els.side.hidden = true; els.side.setAttribute("aria-label", "Details");
        els.list.addEventListener("scroll", () => { if (els.more && els.list.scrollTop + els.list.clientHeight > els.list.scrollHeight - 800) { shown += PART; els.more = false; paint(); } }, { passive: true });
        main.append(els.list, els.side); box.append(head, main);
        box.addEventListener("dragover", (e) => { e.preventDefault(); if ([...(e.dataTransfer.types || [])].includes("Files")) box.classList.add("drop"); });
        box.addEventListener("dragleave", (e) => { if (!e.relatedTarget || !box.contains(e.relatedTarget)) box.classList.remove("drop"); });
        box.addEventListener("drop", (e) => { e.preventDefault(); box.classList.remove("drop"); mine(e.dataTransfer.files[0]); });
        ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => {
          if (t === "keydown" && e.key === "Escape") { e.preventDefault(); if (sel) choose(""); else if (els.find.value) { els.find.value = ""; paint(); } else close(); }
          if (t === "keydown" && /^Arrow/.test(e.key) && e.target.classList.contains("pg-c")) arrows(e);
          if (t === "keydown" && e.key === "Tab") { const f = [...box.querySelectorAll("button, select, input, a[href]")].filter((y) => !y.disabled && y.getClientRects().length), at = e.target; if (f.length && at === f[e.shiftKey ? 0 : f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
          e.stopPropagation();
        }));
        ctx.ui.layer.append(box);
      }
      function arrows(e) {
        const l = [...els.list.querySelectorAll(".pg-c")], i = l.indexOf(e.target), wide = Math.max(1, l.findIndex((x) => x.offsetTop > l[0].offsetTop)), n = l[i + { ArrowRight: 1, ArrowLeft: -1, ArrowDown: wide, ArrowUp: -wide }[e.key]];
        if (n) { e.preventDefault(); n.focus(); if (sel) choose(n.dataset.id); }
      }
      function open_() {
        if (box) return;
        site = L.siteId(); apps = L.bases(); back = document.activeElement;
        build();
        ctx.ui.dock.style.visibility = "hidden";
        if (!site || site === "Site") { problem = "Choose a site first, in the picker above BM's menu."; draw(); } else first();
        els.find.focus();
      }
      function close() {
        if (!box) return;
        if (work) work.abort();
        box.remove(); box = null; els = {}; files = []; rows = []; pics = []; w = lib = from = names = folderFiles = reading = dated = null; dates = new Map(); busy = problem = sel = folder = sideKey = ""; kind = "page"; how = "all"; sort = "name"; shown = PART;
        ctx.ui.dock.style.visibility = "";
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }
      L.tools.pages = { open: open_, items: [{ id: "pages", t: "Pages", s: L.keyText("pages"), w: "page designer content assets blocks library landing unused orphan duplicate copy pictures images where used overview" }] };
      signal.addEventListener("abort", close);
      return {
        update(c) { ctx = c; },
        busy: () => false,
        stop() { close(); if (style) style.remove(); delete L.tools.pages; },
        ask(msg) {
          if (msg.type === "toggle" && box) { close(); return { ok: true }; }
          if (msg.type === "open" || msg.type === "toggle") { open_(); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();
