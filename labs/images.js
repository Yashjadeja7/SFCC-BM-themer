/* Tools › Product images: every online product of the site you're on, as
   pictures. Download the images of one or of all of them. Open one to edit,
   replace, add, remove and reorder its images. Or collect new images in the
   pool, give each to a product, and save them in one go. BM does this one
   product, one dialog and one folder tree at a time.

   Nothing changes in BM before you press Save. Then it does what BM's own image
   manager does, through the same addresses (ViewImageManager-…) and with your
   rights: it uploads the files, and sends the product's image list back whole.
   It first makes sure nobody changed that list meanwhile, keeps the old files in
   memory for Undo, and looks afterwards what BM really has. If something goes
   wrong halfway, it puts the old files back.

   Read: the site's products from BM's API, whether each first image is there
   (HEAD), and BM's product page for the addresses above. Nothing is stored on
   the computer; which files were there stays in the browser's memory for half an
   hour. The part without a page is in images-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.images || !L.api) return;
  const I = L.images, DATA = "data/v99_9/", enc = encodeURIComponent;
  const MOST = 5000, HIDDEN = 5000, CHECKED = 1500, PART = 120, ZIP_SIZE = 1e9, ZIP_FILES = 60000, POOL = 500, KEPT = 31 * 864e5, STILL = 15 * 60e3, FRESH = 2 * 60e3, UPLOAD = 100 * 1024 * 1024;
  const OK = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const said = (text) => Object.assign(new Error(text), { said: text });
  const copyOf = (o) => JSON.parse(JSON.stringify(o));
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const many = (n, one, more) => n.toLocaleString("en") + " " + (n === 1 ? one : more || one + "s");
  const ICONS = {
    lens: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", x: "M6 6l12 12|M18 6L6 18", left: "M14.5 6l-6 6 6 6", right: "M9.5 6l6 6-6 6", plus: "M12 5v14|M5 12h14",
    down: "M12 4v11|M7.5 11l4.5 4.5 4.5-4.5|M5 20h14", up: "M12 16V5|M7.5 9L12 4.500l4.500 4.500|M5 20h14", crop: "M7 3v14h14|M3 7h14v14", bin: "M5 7h14|M10 7V4.500h4V7|M7 7l1 13h8l1-13",
    turn: "M19 12a7 7 0 1 1-2.200-5.100|M19 4v4h-4", pool: "M12 4l8 4-8 4-8-4z|M4 12l8 4 8-4|M4 16l8 4 8-4", flip: "M12 4v16|M9 7l-5 10h5z|M15 7l5 10h-5z"
  };
  const icon = (name) => { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); ICONS[name].split("|").forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }); return s; };

  const STYLE = `
    .pi { position: absolute; inset: 0; pointer-events: auto; background: var(--bg0); color: var(--fg); display: flex; flex-direction: column; font-size: 13px; line-height: 18px; }
    .pi [hidden] { display: none !important; }
    .pi svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .pi button { font: inherit; }
    .pi .btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; box-sizing: border-box; padding: 0 11px; border-radius: 7px; text-decoration: none; white-space: nowrap; }
    .pi .btn.only { width: 32px; padding: 0; justify-content: center; }
    .pi .flat { border-color: transparent; background: transparent; }
    .pi .flat:hover:not(:disabled) { background: var(--bg2); }
    .pi-top { flex: none; background: var(--bg); border-bottom: 1px solid var(--line); padding: 0 12px 0 20px; }
    .pi-row { display: flex; align-items: center; gap: 10px; min-height: 56px; }
    .pi-row h2 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; }
    .pi-find { position: relative; flex: 0 1 380px; margin: 0 auto 0 18px; }
    .pi-find svg { position: absolute; left: 10px; top: 8px; color: var(--mut); }
    .pi-find input { width: 100%; box-sizing: border-box; height: 34px; padding: 0 12px 0 35px; border-radius: 8px; background: var(--bg0); }
    .pi-what { display: flex; align-items: center; gap: 22px; min-height: 38px; }
    .pi-what button { align-self: stretch; border: 0; border-bottom: 2px solid transparent; border-top: 2px solid transparent; background: none; padding: 0; color: var(--mut); cursor: pointer; white-space: nowrap; }
    .pi-what button:hover { color: var(--fg); }
    .pi-what button[aria-pressed=true] { color: var(--fg); font-weight: 600; border-bottom-color: var(--acc); }
    .pi-what button b { margin-left: 5px; font-weight: 400; color: var(--mut); font-variant-numeric: tabular-nums; }
    .pi-what button b.warn { color: var(--warn); font-weight: 600; }
    .pi-what select { height: 28px; margin-left: auto; }
    .pi-say { color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    .pi-say.bad { color: var(--warn); }
    .pi-menu { position: absolute; right: 0; top: 38px; z-index: 3; min-width: 250px; padding: 5px; border-radius: 9px; background: var(--bg); border: 1px solid var(--line); box-shadow: var(--shadow); }
    .pi-menu button { display: flex; justify-content: space-between; gap: 24px; width: 100%; border: 0; background: none; color: inherit; text-align: left; white-space: nowrap; padding: 7px 9px; border-radius: 6px; cursor: pointer; }
    .pi-menu button:hover, .pi-menu button:focus-visible { background: var(--bg2); }
    .pi-menu span { color: var(--mut); }
    .pi-main { flex: 1; min-height: 0; display: flex; }
    .pi-grid { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; padding: 20px; display: grid; grid-template-columns: repeat(auto-fill, minmax(176px, 1fr)); gap: 22px 18px; align-content: start; align-items: start; scrollbar-width: thin; }
    .pi-grid.drop { box-shadow: inset 0 0 0 3px var(--acc); }
    .pi-w { position: relative; min-width: 0; }
    .pi-p { width: 100%; display: block; border: 0; padding: 0; background: none; color: inherit; text-align: left; min-width: 0; cursor: pointer; }
    .pi-p:focus-visible { outline: none; }
    /* Product shots are made for a white page, also in a dark theme. */
    .pi-shot { position: relative; display: flex; align-items: center; justify-content: center; aspect-ratio: 1; background: #fff; border-radius: 8px; margin-bottom: 9px; overflow: hidden; text-align: center; }
    .pi-shot img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .pi-shot.empty { background: transparent; box-shadow: inset 0 0 0 1px var(--line); color: var(--mut); flex-direction: column; gap: 6px; }
    .pi-shot.gone { background: transparent; box-shadow: inset 0 0 0 1px var(--line); color: var(--warn); flex-direction: column; gap: 4px; padding: 14px; box-sizing: border-box; }
    .pi-shot.gone small { font-size: 12px; color: var(--mut); overflow-wrap: anywhere; }
    .pi-p:hover .pi-shot { box-shadow: 0 0 0 2px var(--line); }
    .pi-p[aria-current=true] .pi-shot, .pi-p:focus-visible .pi-shot, .pi-w.drop .pi-shot { box-shadow: 0 0 0 3px var(--acc); }
    .pi .pi-dl { position: absolute; top: 8px; right: 8px; background: var(--bg); opacity: 0; }
    .pi-w:hover .pi-dl, .pi .pi-dl:focus-visible { opacity: 1; }
    @media (hover: none) { .pi .pi-dl { opacity: 1; } }
    .pi-shot i { position: absolute; left: 0; right: 0; bottom: 0; background: var(--acc); color: var(--on); font-style: normal; font-size: 12px; line-height: 20px; }
    .pi-n { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .pi-id { display: flex; justify-content: space-between; gap: 8px; color: var(--mut); font-size: 12px; }
    .pi-id span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pi-id span + span { white-space: nowrap; }
    .pi-none { grid-column: 1 / -1; color: var(--mut); padding: 40px 0; text-align: center; }

    .pi-side { flex: none; width: min(520px, 46vw); display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); min-height: 0; }
    .pi-head { display: flex; align-items: flex-start; gap: 4px; padding: 14px 10px 12px 18px; }
    .pi-head > div { flex: 1; min-width: 0; }
    .pi-head h3 { margin: 0; font-size: 15px; line-height: 20px; font-weight: 600; overflow-wrap: anywhere; }
    .pi-head .sub { display: flex; gap: 14px; margin-top: 2px; }
    .pi-link { border: 0; background: none; padding: 0; color: var(--acc); cursor: pointer; text-decoration: none; }
    .pi-link:hover { text-decoration: underline; }
    .pi-body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 0 18px 18px; scrollbar-width: thin; }
    .pi-stage { display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 10px; height: min(46vh, 440px); border-radius: 10px; overflow: hidden; background: #fff; color: #4a525d; }
    .pi-stage.off { background: var(--bg0); color: var(--mut); text-align: center; padding: 20px; box-sizing: border-box; }
    .pi-stage img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
    .pi-stage:not(.drop) { box-shadow: 0 0 0 1px var(--line); }
    .pi-stage.drop, .pi-thumbs.drop { box-shadow: 0 0 0 3px var(--acc); }
    .pi-cap { display: flex; justify-content: space-between; gap: 14px; margin: 9px 0 10px; color: var(--mut); font-size: 12px; }
    .pi-cap span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg); }
    .pi-cap span + span { white-space: nowrap; font-variant-numeric: tabular-nums; }
    .pi-do { display: flex; flex-wrap: wrap; gap: 6px; }
    .pi-do .gap { flex: 1; }
    .pi-g { margin-top: 20px; }
    .pi-g h4 { display: flex; gap: 6px; margin: 0 0 8px; font-size: 13px; font-weight: 600; }
    .pi-g h4 span { font-weight: 400; color: var(--mut); }
    .pi-thumbs { display: flex; flex-wrap: wrap; gap: 9px; border-radius: 9px; }
    .pi-t { position: relative; width: 76px; height: 76px; padding: 0; border: 0; border-radius: 7px; background: #fff; outline: 1px solid var(--line); outline-offset: -1px; overflow: hidden; cursor: pointer; }
    .pi-t img { width: 100%; height: 100%; object-fit: contain; display: block; pointer-events: none; }
    .pi-t.lost { background: var(--bg0); color: var(--warn); font-size: 12px; line-height: 15px; }
    .pi-t[aria-pressed=true] { box-shadow: 0 0 0 3px var(--bg), 0 0 0 5px var(--acc); }
    .pi-t.to { box-shadow: -5px 0 0 -1px var(--acc); }
    .pi-t i { position: absolute; left: 0; right: 0; bottom: 0; background: var(--acc); color: var(--on); font-style: normal; font-size: 11px; line-height: 16px; text-align: center; }
    .pi-t.add { display: flex; align-items: center; justify-content: center; background: transparent; color: var(--mut); border: 1px dashed var(--line); outline: none; }
    .pi-t:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
    .pi-t.add:hover { color: var(--fg); border-color: var(--mut); }
    .pi-foot { flex: none; border-top: 1px solid var(--line); padding: 12px 18px; display: flex; align-items: center; gap: 8px; }
    .pi-foot p { flex: 1; min-width: 0; margin: 0; overflow-wrap: anywhere; }
    .pi-foot p small { display: block; font-size: 12px; color: var(--mut); }
    .pi-foot.bad p { color: var(--bad); }

    .pi-tray { flex: none; background: var(--bg); border-top: 1px solid var(--line); padding: 10px 14px 10px 20px; }
    .pi-tray.drop { box-shadow: inset 0 0 0 3px var(--acc); }
    .pi-tray .row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-height: 34px; }
    .pi-tray h3 { margin: 0 4px 0 0; font-size: 14px; font-weight: 600; }
    .pi-tray p { flex: 1; min-width: 200px; margin: 0; color: var(--mut); overflow-wrap: anywhere; }
    .pi-tray p.now { color: var(--fg); }
    .pi-tray p.bad { color: var(--bad); }
    .pi-tray select { height: 32px; }
    .pi-tray .primary { margin-left: auto; }
    .pi-strip { display: flex; gap: 12px; overflow-x: auto; overscroll-behavior: contain; padding: 10px 5px 4px; margin: 0 -5px; scrollbar-width: thin; }
    .pi-i { position: relative; flex: none; width: 84px; font-size: 12px; line-height: 16px; text-align: center; }
    .pi-i .pi-t { display: block; width: 84px; height: 84px; margin-bottom: 7px; }
    .pi-i span { display: block; color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pi-i.free span { color: var(--fg); }
    .pi-i.bad span { color: var(--bad); }
    .pi .pi-x { position: absolute; top: 4px; right: 4px; width: 24px; height: 24px; background: var(--bg); opacity: 0; }
    .pi-i:hover .pi-x, .pi .pi-x:focus-visible { opacity: 1; }

    .pi-edit { position: absolute; inset: 0; z-index: 4; display: flex; background: var(--bg0); }
    .pi-canvas { flex: 1; min-width: 0; position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .pi-pic { position: relative; touch-action: none; }
    .pi-pic canvas { display: block; width: 100%; height: 100%; background: repeating-conic-gradient(#d5d8dc 0 25%, #fff 0 50%) 0 0 / 18px 18px; }
    .pi-cut { position: absolute; box-sizing: border-box; cursor: move; outline: 1.500px solid #fff; touch-action: none; }
    .pi-dim { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
    .pi-dim div { position: absolute; box-shadow: 0 0 0 9999px rgba(10,12,16,.62); }
    .pi-cut:focus-visible { outline: 2px solid var(--acc); }
    .pi-cut u { position: absolute; width: 22px; height: 22px; margin: -11px; touch-action: none; }
    .pi-cut u::after { content: ""; position: absolute; inset: 6px; background: #fff; border-radius: 2px; box-shadow: 0 0 0 1px rgba(10,12,16,.55); }
    .pi-tools { flex: none; width: 300px; box-sizing: border-box; display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); padding: 16px 18px; overflow: auto; }
    .pi-tools h3 { margin: 0 0 14px; font-size: 16px; line-height: 22px; font-weight: 600; overflow-wrap: anywhere; }
    .pi-tools h4 { margin: 16px 0 7px; font-size: 13px; font-weight: 600; }
    .pi-seg { display: flex; flex-wrap: wrap; gap: 6px; }
    .pi-seg .btn[aria-pressed=true] { background: var(--tint); border-color: var(--acc); font-weight: 600; }
    .pi-tools label { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 34px; }
    .pi-tools label.tick { justify-content: flex-start; }
    .pi-tools select, .pi-tools input[type=number] { height: 30px; width: 130px; box-sizing: border-box; }
    .pi-tools input[type=range] { width: 130px; padding: 0; accent-color: var(--acc); }
    .pi-tools input[type=checkbox] { margin: 0; accent-color: var(--acc); }
    .pi-out { margin: 18px 0; color: var(--mut); }
    .pi-out img { display: block; max-width: 150px; max-height: 150px; margin-bottom: 9px; box-shadow: 0 0 0 1px var(--line); background: repeating-conic-gradient(#d5d8dc 0 25%, #fff 0 50%) 0 0 / 18px 18px; }
    .pi-out b { display: block; color: var(--fg); font-weight: 600; }
    .pi-tools .end { margin-top: auto; display: flex; gap: 8px; }
    .pi-tools .end .btn { flex: 1; justify-content: center; }
    @media (max-width: 900px) { .pi-side { position: absolute; inset: 0; width: auto; border-left: 0; z-index: 2; } }
  `;

  L.register({
    id: "images",
    frames: "top",
    start(ctx) {
      const signal = ctx.signal;
      const WHAT = [["all", "All"], ["gone", "File missing"], ["none", "No image"], ["one", "Only one image"], ["pool", "From the pool"]];
      let box = null, style = null, els = {}, back = null, work = null, frame = 0, apps = {}, pickFile = null;
      let hidden = null, newer = null, reads = null, catalog = ""; // products that aren't online, and the online ones read again: see othersOf()
      let list = [], gone = new Set(), site = "", total = 0, reading = false, checked = 0, toCheck = 0, problem = "", what = "all", view = "", q = "", shown = 0, drawn = "";
      let P = null, E = null;                      // the open product, the open editor
      let zipping = null, line = [], told = "", tellT = 0; // the download that's running, those after it, what became of it
      let fresh = new Map();                       // path -> { n, blob, url }: files we changed ourselves, see seen()
      let changed = new Map();                     // path -> when its file was changed, or 0 when that's longer ago than a cache keeps it
      let pool = [], waiting = new Map(), held = null, T = null; // the image pool, how many a product gets, what's being dragged, its strip

      /* ---------- reading the products ---------- */
      const found = (online, start, go) => {
        const is = (f, v) => ({ term_query: { fields: [f], operator: "is", values: [v] } });
        return L.api(DATA + "product_search", { query: { bool_query: { must: [is("catalog_id", catalog), is("online_flag", online)] } }, start, count: 200, expand: ["images"], sorts: [{ field: "id", sort_order: "asc" }], select: "(total,hits.(id,name,type.(**),image.(**),image_groups.(**)))" }, go);
      };
      const productsOf = (j) => (j.hits || []).map((x) => I.product(x, location.origin)).filter(Boolean);
      // What was read and checked stays in the browser's memory for a while (STILL),
      // so opening this again asks BM nothing. Saving always asks BM first.
      const memory = (what) => ["sfccImages", ctx.host, L.who(), site, what].join("|");
      let readAt = 0, checkedAll = false, keepT = 0;
      function remember(all) {
        if (!readAt || reading || problem) return;
        if (all) { const v = { at: readAt, total, catalog, list: I.pack(list) }; if (JSON.stringify(v).length < 3.5e6) L.mem.set(memory("list"), v); else L.mem.drop(memory("list")); }
        L.mem.set(memory("files"), { at: readAt, gone: [...gone], changed: [...changed], all: checkedAll });
      }
      const rememberSoon = () => { if (!keepT) keepT = setTimeout(() => { keepT = 0; if (box) remember(false); }, 1500); };
      async function restore(go) {
        const l = memory("list"), f = memory("files"), had = await L.mem.all([l, f]), x = had[l], y = had[f];
        if (go.aborted) return true;
        if (!x || !x.list || Date.now() - x.at > STILL) return false;
        try { list = I.unpack(x.list); } catch (e) { list = []; return false; }
        readAt = x.at; total = x.total; catalog = x.catalog; reading = false;
        if (y && y.at === x.at) { gone = new Set(y.gone); changed = new Map(y.changed); checkedAll = !!y.all; }
        toCheck = Math.min(CHECKED, list.length); if (checkedAll) checked = toCheck;
        match(); paint(); if (!checkedAll) check(go);
        return true;
      }
      async function read(again) {
        const ac = work = new AbortController(), go = ac.signal; hidden = newer = null;
        list = []; gone = new Set(); fresh.forEach((f) => URL.revokeObjectURL(f.url)); fresh = new Map(); changed = new Map(); tiles = new Map(); total = checked = toCheck = 0; problem = ""; reading = true; readAt = 0; checkedAll = false;
        paint();
        if (!again && await restore(go)) return;
        try {
          const s = await L.api(DATA + "sites/" + enc(site) + "?select=" + enc("(site_catalog_id)"), null, go);
          if (!s.site_catalog_id) throw said("This site has no catalog.");
          catalog = s.site_catalog_id;
          const parts = [];
          const page = async (start) => {
            const j = await found(true, start, go);
            total = j.total || 0;
            parts[start / 200] = productsOf(j);
            list = parts.flat().filter(Boolean);
            paint();
          };
          await page(0);
          const rest = [];
          for (let n = 200; n < Math.min(total, MOST); n += 200) rest.push(page(n));
          await Promise.all(rest);
        } catch (e) {
          if (e.name === "AbortError") return;
          problem = e.said || (e.status === 401 ? "BM says you're signed out." : e.status === 403 ? "You don't have access to this site's products." : "Couldn't read the products.");
        }
        reading = false; if (!problem) { readAt = Date.now(); remember(true); } match(); paint();
        if (!problem) check(go, again);
      }
      // All products that are online, or that aren't. -> null when there are too many
      // of them or BM didn't say.
      const everyOne = async (online, most) => {
        const go = work.signal, one = await found(online, 0, go), rest = [];
        if (one.total > most) return null;
        for (let n = 200; n < one.total; n += 200) rest.push(found(online, n, go));
        return [one].concat(await Promise.all(rest)).flatMap(productsOf);
      };
      // Products that aren't online aren't in the list, but a file can be theirs too.
      // Read once, and only when a file is about to be replaced.
      const offline = () => hidden = hidden || everyOne(false, HIDDEN).catch(() => { hidden = null; return null; });
      // The list on the screen can be from a while ago. Before saying that nobody else
      // shows a file, look at it as it is now.
      function online() {
        if (Date.now() - readAt < FRESH) return Promise.resolve(list);
        if (!newer || Date.now() - newer.at > FRESH) { const me = newer = { at: Date.now() }; me.list = everyOne(true, MOST).catch(() => { if (newer === me) newer = null; return null; }); }
        return newer.list;
      }
      // How many other products show this file. -> a number, or null: can't tell.
      async function othersOf(path, id) {
        await reads;
        const n = I.usedBy(list, path, id);
        if (n || problem || total > MOST) return n || null;
        const [on, off] = await Promise.all([online(), offline()]);
        return on && off && I.usedBy(on, path, id) + I.usedBy(off, path, id);
      }
      // Look at a file itself, past the caches. -> its status. The CDN then gets
      // the whole file from BM, so only for pictures you see, never for a list.
      async function look(file, path, go) {
        const r = await fetch(I.dated(file, Date.now()), { method: "HEAD", signal: go, cache: "no-store" }), t = Date.parse(r.headers.get("last-modified"));
        if (r.ok) changed.set(path, Date.now() - t < KEPT ? t : 0);
        return r.status;
      }
      // Its address, or that of its scaled copy, so that you see it as it is now.
      const turn = L.queue(6);
      const looked = (s) => {
        if (!s.here || fresh.has(s.path) || changed.has(s.path)) return;
        const go = work.signal;
        turn(async () => { if (!go.aborted && !changed.has(s.path) && await look(s.file, s.path, go) === 200) { rememberSoon(); if (changed.get(s.path)) paint(); } }).catch(() => {});
      };
      const at = (url, path) => changed.get(path) ? I.dated(url, changed.get(path)) : url;
      // BM knows the name of an image, not whether its file was ever uploaded.
      // A file that was there half an hour ago isn't asked for again, unless you
      // press Read again; one that was missing always is.
      async function check(go, again) {
        const todo = list.filter((p) => p.file.startsWith(location.origin + "/")).slice(0, CHECKED), name = (p) => p.file.slice(location.origin.length);
        const key = "sfccFiles|" + ctx.host, had = again ? {} : I.recent(await L.mem.get(key), Date.now()), found = {};
        if (go.aborted) return;
        // The ones you see are looked at anyway (looked): leave those for last.
        const ask = todo.slice(PART).concat(todo.slice(0, PART)).filter((p) => !had[name(p)]);
        toCheck = todo.length; checked = toCheck - ask.length; paint();
        const next = ask.values();
        await Promise.all([1, 2, 3, 4, 5, 6].map(async () => {
          for (const p of next) {
            if (!changed.has(p.path)) try { const r = await fetch(p.file, { method: "HEAD", signal: go }); if (r.status === 404) gone.add(p.id); else if (r.ok) found[name(p)] = Date.now(); } catch (e) { if (go.aborted) return; }
            if (++checked % 40 === 0 || checked === toCheck) paint();
          }
        }));
        if (Object.keys(found).length) L.mem.set(key, Object.assign(I.recent(await L.mem.get(key), Date.now()), found));
        if (go.aborted) return;
        checkedAll = true; remember(false);
      }

      /* ---------- the sheet ---------- */
      const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); };
      const pick = (id) => id === "pool" ? I.pick(list.filter((p) => waiting.has(p.id)), "all", "", gone, q) : I.pick(list, id, view, gone, q);
      const now = () => pick(what);
      const ago = () => { const n = readAt ? Math.round((Date.now() - readAt) / 60e3) : 0; return n ? "As of " + n + (n === 1 ? " minute" : " minutes") + " ago" : ""; };
      // What's going on, next to the buttons. By itself, as it changes with every file.
      function status() {
        if (!box) return;
        els.stop.hidden = !zipping;
        els.say.classList.toggle("bad", !!problem);
        els.say.textContent = problem || (zipping ? "Downloading " + zipping.done.toLocaleString("en") + " of " + zipping.all.toLocaleString("en") + (zipping.sum > 1e6 ? ", " + I.size(zipping.sum) : "") + (line.length ? ", then " + line.length + " more" : "") + "…" : told || (reading ? "Reading products" + (total ? ", " + list.length + " so far" : "") + "…" : checked < toCheck ? "Checking files, " + checked + " of " + toCheck + "…"
          : total > MOST ? "The first " + MOST + " of " + total + " products" : toCheck === CHECKED && list.length > CHECKED ? "Files checked for the first " + CHECKED : ago()));
        els.again.hidden = reading || !ago();
      }
      function draw() {
        if (!box) return;
        if (what === "pool" && !waiting.size) what = "all";
        els.what.forEach((b) => {
          const id = b.dataset.w, n = pick(id).length, know = list.length && !(id === "gone" && !checked);
          b.setAttribute("aria-pressed", String(id === what)); b.hidden = id === "pool" && !waiting.size;
          const c = h("b", n && (id === "gone" || id === "none") ? "warn" : "", String(n));
          b.replaceChildren(WHAT.find((w) => w[0] === id)[1], ...(know ? [c] : []));
        });
        const types = I.viewTypes(list), had = [...els.view.options].slice(1).map((o) => o.value);
        els.view.hidden = types.length < 2;
        if (types.join() !== had.join()) { els.view.replaceChildren(...[""].concat(types).map((t) => { const o = h("option", "", t || "Any view type"); o.value = t; o.selected = t === view; return o; })); }
        const hits = now();
        els.copy.disabled = !hits.length; els.get.disabled = !list.length;
        status();
        const key = [what, view, q, hits.map(stateOf).join(), problem, reading && !hits.length, checked < toCheck].join("|");
        if (key !== drawn) {
          const same = drawn.split("|").slice(0, 3).join("|") === [what, view, q].join("|");
          drawn = key;
          const top = same ? els.grid.scrollTop : 0;
          shown = Math.min(hits.length, same ? Math.max(shown, PART) : PART);
          els.grid.replaceChildren(...hits.slice(0, shown).map(tile));
          if (!hits.length) els.grid.append(h("div", "pi-none", problem || (reading || what === "gone" && checked < toCheck ? "Looking…" : q ? "No product matches “" + q + "”."
            : what === "none" ? "Every online product has " + (view ? "a “" + view + "” image." : "an image.") : what === "gone" ? "Every image file is there." : what === "one" ? "No product has only one image." : "This site has no online products.")));
          els.grid.scrollTop = top;
        }
        els.grid.querySelectorAll(".pi-p").forEach((t) => t.setAttribute("aria-current", String(!!P && t.dataset.id === P.p.id)));
      }
      function more() {
        const hits = now();
        if (shown >= hits.length || els.grid.scrollTop + els.grid.clientHeight < els.grid.scrollHeight - 600) return;
        els.grid.append(...hits.slice(shown, shown + PART).map(tile)); shown = Math.min(hits.length, shown + PART);
      }
      // A tile stays the same element while nothing about it changes, so its
      // picture doesn't load again.
      const stateOf = (p) => [view, p.id, gone.has(p.id) ? "!" : "", p.n, ...p.shots.slice(0, 40).map((s) => s.path + (fresh.has(s.path) ? fresh.get(s.path).n : changed.get(s.path) || "")), "+" + (waiting.get(p.id) || 0)].join(" ");
      let tiles = new Map();
      function tile(p) { const is = stateOf(p), was = tiles.get(p.id); if (was && was.is === is) return was.el; const el = makeTile(p); tiles.set(p.id, { is, el }); return el; }
      function makeTile(p) {
        const w = h("div", "pi-w"), b = h("button", "pi-p"), name = h("div", "pi-n", p.name), s = h("div", "pi-shot"), mine = filesOf(p, true), new_ = waiting.get(p.id), first = view ? p.shots.find((x) => x.view === view) : p.shots[0] || p;
        b.type = "button"; b.dataset.id = p.id; name.title = p.name;
        const say = (cls, ...what) => { s.className = "pi-shot " + cls; s.replaceChildren(...what); };
        if (!first || !first.file) say("empty", icon("plus"), h("span", "", view ? "No “" + view + "” image" : "No image"));
        else if (gone.has(p.id) && first.path === p.path) say("gone", h("span", "", "File missing"), h("small", "", I.nameOf(p.path)));
        else {
          const img = h("img"); img.loading = "lazy"; img.decoding = "async"; img.alt = ""; img.draggable = false;
          const own = fresh.get(first.path), file = own ? own.url : at(first.file, first.path); let tries = 0;
          img.addEventListener("error", () => { if (!tries++ && file !== img.src) img.src = file; else say("gone", h("span", "", "Doesn't load"), h("small", "", I.nameOf(first.path))); });
          img.addEventListener("load", () => looked(first));
          img.src = own ? file : at(first.small, first.path); s.append(img);
        }
        if (new_) s.append(h("i", "", "+" + new_ + " not saved"));
        const id = h("div", "pi-id"); id.append(h("span", "", p.id), ...(p.n > 1 ? [h("span", "", p.n + " images")] : []));
        b.append(s, name, id);
        b.addEventListener("click", () => { const on = pool.filter((x) => x.on); if (on.length) give(on, p); else leave(() => show(p)); });
        w.append(b);
        if (mine.length) {
          const g = h("button", "btn only pi-dl"); g.type = "button"; g.dataset.get = p.id; g.title = mine.length === 1 ? "Download its image" : "Download all its images, " + mine.length + " files"; g.setAttribute("aria-label", g.title + ": " + p.name); g.append(icon("down"));
          g.addEventListener("click", () => getAll(p)); w.append(g);
        }
        drops(w, (dt) => { const files = [...dt.files]; leave(() => show(p, files)); }, null, (items) => give(items, p));
        return w;
      }
      // Pictures dropped from the desktop or another program (fn), or from the pool (got).
      function drops(el, fn, only, got) {
        let n = 0;
        const files = (e) => held ? !!got : !!fn && e.dataTransfer && [...e.dataTransfer.types].includes("Files") && (!only || only());
        el.addEventListener("dragenter", (e) => { if (files(e)) { e.preventDefault(); e.stopPropagation(); n++; el.classList.add("drop"); } });
        el.addEventListener("dragover", (e) => { if (files(e)) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = "copy"; } });
        el.addEventListener("dragleave", (e) => { if (files(e)) e.stopPropagation(); if (n && !--n) el.classList.remove("drop"); });
        el.addEventListener("drop", (e) => { n = 0; el.classList.remove("drop"); if (files(e)) { e.preventDefault(); e.stopPropagation(); if (held) got(held); else fn(e.dataTransfer); } });
      }

      /* ---------- downloads ---------- */
      function keep(blob, name) {
        const a = h("a"); a.href = URL.createObjectURL(blob); a.download = name; box.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
      }
      const latest = (f) => changed.has(f.path) ? at(f.url, f.path) : I.dated(f.url, Date.now());
      const load = async (address, go) => { const r = await fetch(address, { signal: go, cache: "no-cache" }); if (!r.ok) throw Object.assign(new Error("file"), { status: r.status }); return r.blob(); };
      // files: [{ name, url, blob }], in one ZIP, or in several of 1 GB when it's a
      // lot: the pictures wait on disk, not in memory. One after the other.
      function download(files, name) { if (files.length) { line.push({ files, name }); if (!zipping) nextZip(); else status(); } }
      async function nextZip() {
        const { files, name } = line.shift(), ac = new AbortController(), z = zipping = { done: 0, all: files.length, sum: 0, stop: () => { line = []; ac.abort(); } }, next = files.values();
        let part = [], weight = 0, nth = 0, got = 0, lost = 0;
        const flush = (last) => { if (part.length) { nth++; keep(new Blob(I.zip(part), { type: "application/zip" }), last && nth === 1 ? name : name.replace(/\.zip$/, "-" + nth + ".zip")); } part = []; weight = 0; };
        told = ""; status();
        await Promise.all([1, 2, 3, 4, 5, 6].map(async () => {
          for (const f of next) {
            if (ac.signal.aborted) return;
            try {
              const blob = f.blob || await load(latest(f), ac.signal), crc = I.crc32(new Uint8Array(await blob.arrayBuffer()));
              if (ac.signal.aborted) return;
              if (part.length && (weight + blob.size > ZIP_SIZE || part.length >= ZIP_FILES)) flush();
              part.push({ name: f.name, blob, crc }); weight += blob.size; z.sum += blob.size; got++;
            } catch (e) { lost++; }
            z.done++; status();
          }
        }));
        zipping = null;
        if (box && !ac.signal.aborted) {
          flush(true);
          tellFor(!got ? "None of these files could be read." : lost || nth > 1 ? many(got, "file") + (nth > 1 ? " in " + nth + " ZIPs" : " in the ZIP") + (lost ? ", " + lost + " couldn't be read" : "") + "." : "");
        }
        if (box && line.length) nextZip(); else status();
      }
      function tellFor(text) { told = text; clearTimeout(tellT); tellT = setTimeout(() => { told = ""; status(); }, 8000); status(); }
      // One folder for each product; the same file in two view types goes in once.
      const safeName = (id) => id.replace(/[\\/:*?"<>|]/g, "_");
      const filesOf = (p, all) => { const got = new Set(), out = []; (all ? p.shots : p.shots.slice(0, 1)).forEach((s) => { if (s.here && !got.has(s.path) && !(gone.has(p.id) && s.path === p.path)) { got.add(s.path); out.push({ name: (all ? safeName(p.id) + "/" : "") + I.nameOf(s.path), path: s.path, url: s.file, blob: fresh.has(s.path) ? fresh.get(s.path).blob : null }); } }); return out; };
      const oneEach = (files) => { const n = new Map(); return files.map((f) => { const c = n.get(f.name) || 0; n.set(f.name, c + 1); return c ? Object.assign({}, f, { name: f.name.replace(/(\.\w+)?$/, "-" + (c + 1) + "$1") }) : f; }); };
      // All images of one product: a ZIP, or the file itself when there's only one.
      async function getAll(p) {
        const files = filesOf(p, true);
        if (files.length !== 1) { download(oneEach(files), safeName(p.id) + ".zip"); return; }
        try { keep(files[0].blob || await load(latest(files[0])), I.nameOf(files[0].name)); } catch (e) { tellFor("Couldn't read " + I.nameOf(files[0].name) + "."); }
      }
      function menu() {
        if (els.menu) { els.menu.remove(); els.menu = null; return; }
        const m = els.menu = h("div", "pi-menu"), hits = now(), some = hits.length < list.length, which = (l, all) => (all ? "all " : "these ") + many(l.length, "product");
        const row = (text, files, name) => { const b = h("button"); b.type = "button"; b.append(text, h("span", "", many(files.length, "file"))); b.disabled = !files.length; b.addEventListener("click", () => { menu(); download(oneEach(files), name); }); m.append(b); };
        if (some && hits.length) {
          row("All images of " + (hits.length === 1 ? "this product" : which(hits)), hits.flatMap((p) => filesOf(p, true)), "product-images.zip");
          if (hits.length > 1) row("Only the first image of each", hits.flatMap((p) => filesOf(p)), "product-images-first.zip");
        }
        row("All images of " + which(list, true), list.flatMap((p) => filesOf(p, true)), "all-product-images.zip");
        if (!some) row("Only the first image of each", list.flatMap((p) => filesOf(p)), "product-images-first.zip");
        els.get.parentNode.append(m); m.firstChild.focus();
      }
      async function copy() {
        const ids = now().slice(0, 1000).map((p) => p.id), b = els.copy;
        try { await navigator.clipboard.writeText(ids.join("\n")); b.textContent = ids.length === 1 ? "1 ID copied" : ids.length + " IDs copied"; } catch (e) { b.textContent = "Couldn't copy"; }
        setTimeout(() => { b.textContent = "Copy IDs"; }, 1800);
      }

      /* ---------- one product ---------- */
      const productPage = (p) => { const to = L.search && L.search.address({ k: "product", id: p.id }); return apps.merchant && to ? apps.merchant + to.path : ""; };
      const json = async (r) => I.answer(await r.text());
      async function readSpec(m, go) { const s = await json(await fetch(m.spec, { signal: go, cache: "no-store" })); if (!I.isSpec(s)) throw said("BM didn't give this product's image list. You can still download."); return s; }
      // Where BM keeps this product's images. -> { m, root, spec }, or an error that says why not.
      async function connect(p, go) {
        const page = productPage(p);
        if (!page) throw said("BM's product page isn't in your menu, so images can't be changed here.");
        const r = await fetch(page, { signal: go, cache: "no-store" }), m = I.manager(r.ok ? await r.text() : "", location.origin);
        if (!m) throw said("BM's product page has no image manager here, so you can only download.");
        if (!m.base) throw said("This catalog's images are kept on another server. BM can't change them, so neither can this.");
        const spec = await readSpec(m, go), top = await json(await fetch(m.folders, { signal: go, cache: "no-store" })), root = Array.isArray(top) && top[0];
        if (!m.write || !m.save || !m.upload || !root || !root.id || root.attributes && root.attributes.hasWritePermission === false) throw said("You may look at this catalog's images but not change them.");
        return { m, root: String(root.id), spec };
      }
      function show(p, files) {
        drop();
        const ac = new AbortController();
        P = { p, ac, m: null, spec: null, work: null, root: "", lv: 0, at: null, blobs: new Map(), swap: new Set(), lost: new Set(), note: "", bad: "", busy: "", undo: null, ready: null, stamp: Date.now(), why: "Asking BM what you may change…" };
        const me = P;
        side(); draw();
        Promise.all(p.shots.filter((s) => s.here && !fresh.has(s.path)).slice(0, 60).map((s) => { const was = changed.get(s.path) || 0; return look(s.file, s.path, ac.signal).then(() => was !== (changed.get(s.path) || 0), () => false); }))
          .then((l) => { if (P === me && l.includes(true)) { side(); draw(); } });
        me.ready = connect(p, ac.signal).then((t) => { Object.assign(me, t, { work: copyOf(t.spec), why: "" }); })
          .catch((e) => { if (e.name !== "AbortError") me.why = e.said || "Couldn't ask BM about this product's images."; })
          .then(() => { if (P !== me) return; me.at = null; side(); if (files && files.length) { if (me.work) add(null, files); else { me.bad = me.why; side(); } } });
      }
      // Its view types, from BM's own list once that's there.
      function groups() {
        if (P.work) return I.levels(P.work)[P.lv].views.map((v) => ({ id: String(v.id), items: v.children, view: v }));
        const by = new Map();
        P.p.shots.forEach((s) => { if (!by.has(s.view)) by.set(s.view, []); by.get(s.view).push({ path: s.path }); });
        return [...by].map(([id, items]) => ({ id, items }));
      }
      const safePath = (path) => path.split("/").map(enc).join("/");
      function source(path, small) {
        const b = P.blobs.get(path); if (b) return b.url;
        const s = P.p.shots.find((x) => x.path === path), own = fresh.get(path);
        return own ? own.url : s ? at(small ? s.small : s.file, path) : P.m ? I.dated(P.m.base + safePath(path), P.stamp) : "";
      }
      const current = () => { const g = groups(); let a = P.at; if (!a || !g[a.g] || !g[a.g].items[a.i]) { const n = g.findIndex((x) => x.items.length); a = P.at = n < 0 ? null : { g: n, i: 0 }; } return a ? { g: g[a.g], i: a.i, path: g[a.g].items[a.i].path } : null; };
      const dirty = () => !!P && !!P.work && (P.blobs.size > 0 || !I.sameLayout(P.spec, P.work));
      function changes() {
        const flat = (s) => I.levels(s).map((l) => l.views.map((v) => v.children.map((i) => i.path))).flat(), a = flat(P.spec), b = flat(P.work), old = new Set(a.flat()), swapped = new Set([...P.blobs.keys()].filter((x) => old.has(x))); let plus = 0, minus = 0, order = false;
        b.forEach((v, n) => {
          const was = a[n] || [], add = v.filter((x) => !was.includes(x)), gone = was.filter((x) => !v.includes(x)), swap = add.filter((x) => P.swap.has(x)); swap.forEach((x) => swapped.add(x));
          plus += add.length - swap.length; minus += Math.max(0, gone.length - swap.length); if (!add.length && !gone.length && was.join("|") !== v.join("|")) order = true;
        });
        const n = swapped.size, out = [];
        if (n) out.push(n + (n === 1 ? " image replaced" : " images replaced"));
        if (plus) out.push(plus + " added");
        if (minus) out.push(minus + " removed");
        if (order) out.push("new order");
        return out.join(", ").replace(/^n/, "N");
      }

      function side() {
        if (!P || !box) return;
        const key = box.getRootNode().activeElement, had = key && key.dataset && key.dataset.k, top = els.side.querySelector(".pi-body"), scroll = top ? top.scrollTop : 0;
        const p = P.p, can = !!P.work && !P.busy, cur = current(), gs = groups();
        const btn = (k, ic, text, fn, o) => { const b = h("button", "btn" + (o && o.cls ? " " + o.cls : "")); b.type = "button"; b.dataset.k = k; if (ic) b.append(icon(ic)); if (text) b.append(text); if (o && o.tip) { b.title = o.tip; b.setAttribute("aria-label", o.tip); } b.disabled = !!(o && o.off); b.addEventListener("click", fn); return b; };

        const head = h("div", "pi-head"), t = h("div"), sub = h("div", "sub"), hits = now(), at = hits.findIndex((x) => x.id === p.id);
        const id = h("button", "pi-link", p.id); id.type = "button"; id.title = "Copy the ID"; id.dataset.k = "id";
        id.addEventListener("click", async () => { try { await navigator.clipboard.writeText(p.id); id.textContent = "Copied"; setTimeout(() => { id.textContent = p.id; }, 1200); } catch (e) {} });
        sub.append(id); if (productPage(p)) { const a = h("a", "pi-link", "Open in BM"); a.href = productPage(p); a.target = "_blank"; a.rel = "noopener"; sub.append(a); }
        const every = filesOf(p, true);
        if (every.length > 1) { const b = h("button", "pi-link", "Download all " + every.length + " images"); b.type = "button"; b.dataset.k = "all"; b.addEventListener("click", () => getAll(p)); sub.append(b); }
        t.append(h("h3", "", p.name), sub);
        const go = (n) => () => leave(() => { const to = hits[at + n]; if (to) { show(to); const e = els.grid.querySelector('[aria-current="true"]'); if (e) e.scrollIntoView({ block: "nearest" }); } });
        head.append(t, btn("prev", "left", "", go(-1), { cls: "only flat", tip: "Previous product", off: at < 1 }), btn("next", "right", "", go(1), { cls: "only flat", tip: "Next product", off: at < 0 || at >= hits.length - 1 }), btn("shut", "x", "", away, { cls: "only flat", tip: "Close (Esc)" }));

        const body = h("div", "pi-body"), stage = h("div", "pi-stage"), cap = h("div", "pi-cap"), acts = h("div", "pi-do");
        if (cur) {
          const mine = P.blobs.get(cur.path) || fresh.get(cur.path), img = h("img"), facts = h("span"), lost = () => { P.lost.add(cur.path); stage.className = "pi-stage off"; stage.replaceChildren(h("span", "", "The file isn't there"), h("small", "", cur.path)); const e = acts.querySelector('[data-k="edit"]'), g = acts.querySelector('[data-k="get"]'), r = acts.querySelector('[data-k="swap"]'); if (e) e.disabled = true; if (g) g.disabled = true; if (r) r.lastChild.textContent = "Upload the file…"; };
          img.alt = ""; img.addEventListener("error", lost);
          img.addEventListener("load", () => { facts.textContent = img.naturalWidth + " × " + img.naturalHeight + (mine ? ", " + I.size(mine.blob.size) : ""); });
          img.src = source(cur.path); stage.append(img);
          const f = h("span", "", I.nameOf(cur.path)); f.title = cur.path; cap.append(f, facts);
          if (!mine && img.src.startsWith(location.origin + "/")) fetch(img.src, { method: "HEAD", signal: P.ac.signal }).then((r) => { const n = +r.headers.get("content-length"); if (n) img.decode().then(() => { facts.textContent = img.naturalWidth + " × " + img.naturalHeight + ", " + I.size(n); }, () => {}); }, () => {});
          const n = cur.g.items.length;
          acts.append(btn("edit", "crop", "Edit", () => edit(cur), { off: !can || !/\.(jpe?g|png|webp)$/i.test(cur.path) }), btn("swap", "up", "Replace…", () => choose(false, (f) => replace(cur, f[0], f[0].type)), { off: !can }),
            btn("get", "down", "Download", async () => { try { keep(mine ? mine.blob : P.m ? await must(P.m, cur.path) : await load(source(cur.path)), I.nameOf(cur.path)); } catch (e) { window.open(source(cur.path), "_blank", "noopener"); } }), h("span", "gap"),
            ...(n > 1 ? [btn("back", "left", "", () => move(cur, cur.i - 1), { cls: "only", tip: "Move to the front", off: !can || !cur.i }), btn("on", "right", "", () => move(cur, cur.i + 1), { cls: "only", tip: "Move back", off: !can || cur.i >= n - 1 })] : []),
            btn("bin", "bin", "", () => remove(cur), { cls: "only", tip: "Take it off this product. The file stays in the catalog.", off: !can }));
          drops(stage, ({ files: f }) => { if (f.length) replace(cur, f[0], f[0].type); }, () => can);
        } else { stage.className = "pi-stage off"; stage.append(P.work ? "No image yet. Drop one here." : "No image yet."); drops(stage, (dt) => add(gs[0], [...dt.files]), () => can); }
        body.append(stage, cap, acts);

        const lv = P.work ? I.levels(P.work) : [];
        if (lv.length > 1) {
          const s = h("select"); s.setAttribute("aria-label", "Images of"); s.dataset.k = "lv"; s.style.marginTop = "18px";
          lv.forEach((l, n) => { const o = h("option", "", l.name || "Whole product"); o.value = n; o.selected = n === P.lv; s.append(o); });
          s.addEventListener("change", () => { P.lv = +s.value; P.at = null; side(); }); body.append(s);
        }
        gs.forEach((g, gi) => {
          const sec = h("div", "pi-g"), title = h("h4", "", g.id), row = h("div", "pi-thumbs");
          title.append(h("span", "", String(g.items.length)));
          g.items.forEach((it, i) => {
            const b = h("button", "pi-t"), img = h("img"), on = !!P.at && P.at.g === gi && P.at.i === i; let tries = 0;
            b.type = "button"; b.dataset.k = "t" + gi + "." + i; b.title = I.nameOf(it.path); b.setAttribute("aria-label", g.id + " " + (i + 1) + ", " + I.nameOf(it.path)); b.setAttribute("aria-pressed", String(on));
            img.alt = ""; img.addEventListener("error", () => { const full = source(it.path); if (!tries++ && full && img.src !== full) img.src = full; else { b.classList.add("lost"); b.replaceChildren("File missing"); } });
            img.src = source(it.path, true); b.append(img);
            if (P.blobs.has(it.path)) b.append(h("i", "", "not saved"));
            b.addEventListener("click", () => { P.at = { g: gi, i }; side(); });
            if (can) {
              b.draggable = true;
              b.addEventListener("dragstart", (e) => { P.drag = { gi, i }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", ""); });
              b.addEventListener("dragend", () => { if (P) P.drag = null; });
              b.addEventListener("dragover", (e) => { if (P.drag && P.drag.gi === gi) { e.preventDefault(); b.classList.add("to"); } });
              b.addEventListener("dragleave", () => b.classList.remove("to"));
              b.addEventListener("drop", (e) => { if (P.drag && P.drag.gi === gi) { e.preventDefault(); move({ g, i: P.drag.i }, i, gi); } });
            }
            row.append(b);
          });
          if (can) {
            const b = h("button", "pi-t add"); b.type = "button"; b.dataset.k = "add" + gi; b.title = "Add images to “" + g.id + "”"; b.setAttribute("aria-label", b.title); b.append(icon("plus"));
            b.addEventListener("click", () => choose(true, (f) => add(g, f))); row.append(b);
            drops(row, (dt) => add(g, [...dt.files]));
          }
          if (g.items.length || can) { sec.append(title, row); body.append(sec); }
        });

        const foot = h("div", "pi-foot"), msg = h("p"), d = dirty();
        foot.setAttribute("role", "status");
        if (P.busy) { msg.append(P.busy); foot.append(msg); }
        else if (P.bad || d) {
          foot.classList.toggle("bad", !!P.bad);
          msg.append(P.bad || changes() + "."); if (!P.bad && (P.note || P.asked)) msg.append(h("small", "", P.asked ? "Save or discard this first." : P.note));
          foot.append(msg, ...(d ? [btn("undo", "", "Discard", discard), btn("save", "", "Save to BM", () => save(), { cls: "primary" })] : []));
        } else if (P.undo) { msg.append(P.note || "Saved in BM."); foot.append(msg, btn("undo", "", "Undo", undo, { tip: "Put the images back as they were" })); }
        else if (P.why) { msg.className = "mut"; msg.append(P.why); foot.append(msg); }
        els.side.hidden = false;
        els.side.replaceChildren(head, body, ...(foot.childNodes.length ? [foot] : []));
        body.scrollTop = scroll;
        if (had) { const e = els.side.querySelector('[data-k="' + had + '"]'); if (e && !e.disabled) e.focus({ preventScroll: true }); else els.side.focus({ preventScroll: true }); }
      }
      function drop() {
        if (!P) return;
        P.ac.abort(); P.blobs.forEach((b) => URL.revokeObjectURL(b.url)); P = null;
        els.side.hidden = true; els.side.replaceChildren(); draw();
      }
      // Close the panel and go on from the product's tile: keys need a place to land.
      const away = () => leave(() => { const id = P.p.id; drop(); ([...els.grid.querySelectorAll(".pi-p")].find((t) => t.dataset.id === id) || els.find).focus({ preventScroll: true }); });
      // Not away from a product with changes that aren't saved.
      function leave(go) {
        if (P && P.busy || T.busy) return;
        if (!dirty()) { go(); return; }
        P.asked = true; P.bad = ""; side();
        const s = els.side.querySelector('[data-k="save"]'); if (s) s.focus();
      }

      /* ---------- changes, until you save them ---------- */
      function choose(many, fn) {
        const i = pickFile = h("input"); i.type = "file"; i.accept = OK.join(); i.multiple = many;
        i.addEventListener("change", () => { if (i.files.length) fn([...i.files]); }); i.click();
      }
      const wrong = (f) => !OK.includes(f.type) ? "“" + f.name + "” isn't a JPG, PNG, WebP or GIF." : f.size > UPLOAD ? "“" + f.name + "” is larger than 100 MB, more than BM takes." : !f.size ? "“" + f.name + "” is empty." : "";
      const put = (path, blob) => { const was = P.blobs.get(path); if (was) URL.revokeObjectURL(was.url); P.blobs.set(path, { blob, url: URL.createObjectURL(blob) }); };
      const paths = (s) => I.levels(s).flatMap((l) => l.views.flatMap((v) => v.children.map((i) => i.path)));
      // t: where BM keeps them, see connect(). The number keeps "isn't there" out of BM's cache.
      const taken = (t, folder, more) => async (name) => {
        const path = I.join(folder, name);
        if (more(path) || paths(t.spec).includes(path)) return true;
        try { return (await fetch(t.m.base + safePath(path) + "?v=" + Date.now(), { method: "HEAD", cache: "no-store" })).status !== 404; } catch (e) { return true; }
      };
      const mineToo = (path) => P.blobs.has(path) || paths(P.work).includes(path);
      const folderFor = (p, v) => { const some = p.shots.find((s) => s.view === String(v.id) && s.here); return v.children.length ? I.folderOf(v.children[0].path) : some ? I.folderOf(some.path) : I.usualFolder(list, String(v.id)) || (p.shots[0] ? I.folderOf(p.shots[0].path) : ""); };
      const touched = (note) => { P.bad = ""; P.note = note || ""; P.asked = false; P.undo = null; tidy(); side(); };
      // Forget files that nothing shows any more.
      const tidy = () => { const used = new Set(paths(P.work)); [...P.blobs].forEach(([k, b]) => { if (!used.has(k)) { URL.revokeObjectURL(b.url); P.blobs.delete(k); } }); };
      // While BM is asked for names, the list and the files don't belong together yet.
      // busy: until then nothing can be saved, discarded or added.
      const tellOf = (me) => (text) => { if (P === me) { me.busy = text; side(); } };
      async function replace(cur, file, type) {
        const me = P, tell = tellOf(me); if (me.busy) return;
        const no = wrong(file); if (no) { P.bad = no; side(); return; }
        const mine = P.blobs.has(cur.path) || P.lost.has(cur.path);
        let note = "", others = 0;
        if (!mine) { tell("Looking which other products show this image…"); others = await othersOf(cur.path, me.p.id); if (P !== me) return; }
        if (I.typeOf(cur.path) === type && others === 0) put(cur.path, file);
        else {
          // Another kind of file, or one that other products show too: a file of its own.
          tell("Looking for a free name…");
          const folder = I.folderOf(cur.path), path = I.join(folder, await I.freeName(I.fileName(I.nameOf(cur.path), type), taken(P, folder, mineToo)));
          if (P !== me) return;
          I.levels(P.work).forEach((l) => l.views.forEach((v) => v.children.forEach((i) => { if (i.path === cur.path) i.path = path; })));
          put(path, file); if (paths(P.spec).includes(cur.path) || P.swap.has(cur.path)) P.swap.add(path);
          if (others !== 0) note = I.nameOf(cur.path) + (others ? " is also on " + others + (others === 1 ? " other product" : " other products") : " may be on other products too") + ", so this one gets " + I.nameOf(path) + ".";
        }
        me.busy = ""; touched(note);
      }
      async function add(g, files) {
        const me = P, tell = tellOf(me), gs = groups(); if (!me.work || me.busy) return; g = g || gs.find((x) => x.items.length) || gs[0];
        if (!g || !g.view) return;
        const folder = folderFor(P.p, g.view);
        let bad = "", n = 0;
        for (const f of files) {
          tell("Adding " + (files.length > 1 ? ++n + " of " + files.length : f.name) + "…");
          const no = wrong(f); if (no) { bad = no; continue; }
          const path = I.join(folder, await I.freeName(I.fileName(f.name, f.type), taken(P, folder, mineToo)));
          if (P !== me) return;
          put(path, f); g.view.children.push(I.image(path));
          P.at = { g: gs.indexOf(g) < 0 ? groups().findIndex((x) => x.view === g.view) : gs.indexOf(g), i: g.view.children.length - 1 };
        }
        me.busy = ""; touched(); if (bad) { P.bad = bad; side(); }
      }
      function remove(cur) { cur.g.items.splice(cur.i, 1); if (P.at) P.at.i = Math.max(0, cur.i - 1); touched(); }
      function move(cur, to, gi) { const [x] = cur.g.items.splice(cur.i, 1); cur.g.items.splice(to, 0, x); P.at = { g: gi == null ? P.at.g : gi, i: to }; touched(); }
      function discard() { P.blobs.forEach((b) => URL.revokeObjectURL(b.url)); P.blobs.clear(); P.work = copyOf(P.spec); P.note = !P.undo ? "" : P.undo.unsure ? "BM may have the new images all the same. Undo puts the old ones back." : "BM still has the new file. Undo puts the old one back."; P.bad = ""; P.asked = false; P.at = null; side(); }

      /* ---------- saving, the way BM's image manager does ---------- */
      const errorOf = (j) => { const e = j && (j.error || j.errors && Object.values(j.errors)[0]); return typeof e === "string" ? " It said: " + e.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").replace(/ ([.,!])/g, "$1").trim().slice(0, 200).replace(/([^.!?])$/, "$1.") : ""; };
      const fileNow = async (m, path) => { const r = await fetch(m.base + safePath(path) + "?v=" + Date.now(), { cache: "no-store" }); if (!r.ok && r.status !== 404) throw Object.assign(new Error("file"), { status: r.status }); return r.ok ? r.blob() : null; };
      const must = async (m, path) => { const b = await fileNow(m, path); if (!b) throw new Error("file"); return b; };
      const isFile = async (m, path, blob) => {
        try {
          const now = await fileNow(m, path); if (!now || now.size !== blob.size) return false;
          const [a, b] = (await Promise.all([now.arrayBuffer(), blob.arrayBuffer()])).map((x) => new Uint8Array(x)); return a.every((x, n) => x === b[n]);
        } catch (e) { return false; }
      };
      // Put a file where it belongs. What counts is what BM has afterwards, not what
      // it answers. For a second or two its servers don't agree, and one can give the
      // old file or half of the new one: ask again. -> false when it stays the old one.
      async function send(t, path, blob) {
        const form = new FormData(), folder = I.folderOf(path); form.append("path", t.root + (folder ? "/" + folder : "")); form.append("file", blob, I.nameOf(path));
        const r = await fetch(t.m.upload, { method: "POST", body: form }), j = await json(r), took = r.ok && !!j && j.success === true;
        for (let n = took ? 6 : 1; n; n--) { if (await isFile(t.m, path, blob)) return true; if (n > 1) await wait(700); }
        if (!took) throw said("BM didn't take " + I.nameOf(path) + "." + errorOf(j));
        return false;
      }
      // Save a product's images. t: see connect(). files: [{ path, blob }]. work: the
      // list as it should be. -> { spec, old, slow }: the list as BM has it now, the
      // files that were replaced. When it goes wrong halfway the old files go back;
      // those that couldn't are the error's lost. sent: the files that did arrive.
      // unsure: the answer got lost, and BM may have saved it. Then nothing goes back.
      // t remembers what was tried (tried) and the files from before it (kept), so
      // saving again or Undo works whichever it was.
      async function commit(t, files, work, tell) {
        const old = [], sent = []; let n = 0, slow = false, listed = false;
        try {
          const cur = await readSpec(t.m); let spec = cur;
          if (![t.spec, t.tried].some((s) => s && I.sameLayout(cur, s))) throw said("Someone changed this product's images meanwhile. Nothing was saved. Close it and open it again.");
          for (const f of files) {
            tell("Uploading " + I.nameOf(f.path) + (files.length > 1 ? ", " + ++n + " of " + files.length : "") + "…");
            const own = fresh.get(f.path); let was;
            try { was = t.kept && t.kept.get(f.path) || (own && Date.now() - own.n < 60e3 ? own.blob : await fileNow(t.m, f.path)); } catch (e) { throw said("Couldn't keep a copy of " + I.nameOf(f.path) + ", so it wasn't replaced."); }
            if (was) old.push({ path: f.path, blob: was });
            if (!await send(t, f.path, f.blob)) slow = true;
            sent.push(f.path);
          }
          if (!I.sameLayout(work, cur)) {
            tell("Saving the image list…"); listed = cur;
            // The list as BM has it now, with our images in it: BM gives its parts new IDs each time.
            const body = copyOf(cur), mine = I.levels(work); I.levels(body).forEach((l, a) => l.views.forEach((v, b) => { v.children = copyOf(mine[a].views[b].children); }));
            const r = await fetch(t.m.save, { method: "POST", body: new URLSearchParams({ imageMatrixFormJSON: JSON.stringify(body) }) }), j = await json(r);
            spec = await readSpec(t.m);
            if (!I.sameLayout(spec, work)) throw said("BM didn't save the image list." + errorOf(j));
          }
          return { spec, old, slow };
        } catch (e) {
          let text = e.said || (e.status === 401 ? "BM says you're signed out." : "Couldn't save.");
          // The list was on its way: what counts is what BM has now.
          if (listed) {
            let now = null;
            for (let n = 2; n && !now; n--) try { now = await readSpec(t.m); } catch (x) { if (n > 1) await wait(1500); }
            if (now && I.sameLayout(now, work)) return { spec: now, old, slow };
            if (!now || !I.sameLayout(now, listed)) { t.tried = copyOf(work); t.kept = new Map(old.map((f) => [f.path, f.blob])); throw Object.assign(said(text + " BM may have saved it all the same."), { lost: old, sent, unsure: true }); }
          }
          // Not half of it: put back what was replaced before it went wrong.
          const lost = [];
          if (old.length) tell("That didn't work. Putting the old files back…");
          for (const f of old) try { if (!await isFile(t.m, f.path, f.blob) && !await send(t, f.path, f.blob)) lost.push(f); } catch (x) { lost.push(f); }
          if (lost.length) text += " " + lost.map((f) => I.nameOf(f.path)).join(", ") + (lost.length === 1 ? " is" : " are") + " already replaced in BM.";
          else if (old.length || listed) text += " The product is as it was.";
          throw Object.assign(said(text), { lost, sent });
        }
      }
      async function save(back) {
        const me = P; if (me.busy) return;
        const before = P.spec, list = copyOf(P.work), files = [...P.blobs].map(([path, b]) => ({ path, blob: b.blob })), tell = tellOf(me);
        me.bad = me.note = ""; me.asked = false; tell("Saving…");
        try {
          const r = await commit(me, files, list, tell);
          me.tried = me.kept = null; me.spec = r.spec; me.undo = back && back.unsure ? null : { spec: before, files: r.old };
          me.note = r.slow ? "Saved. BM still shows the old file; that can take a few minutes." : back ? "The old images are back." : "";
          me.blobs.forEach((b) => URL.revokeObjectURL(b.url)); me.blobs.clear(); me.work = copyOf(me.spec);
          seen(me.p, me, files);
        } catch (e) {
          me.bad = e.said || "Couldn't save."; const lost = e.lost || [];
          if (e.unsure) { me.undo = { spec: before, files: lost, unsure: true }; me.bad += " Save again, or Discard and then Undo to go back."; }
          else if (lost.length) { me.undo = { spec: before, files: lost }; me.bad += " Discard, then press Undo to put " + (lost.length === 1 ? "it" : "them") + " back."; }
        }
        me.busy = "";
        if (P === me) side();
        draw();
      }
      // Show the product as BM has it now. The files we just sent are shown from
      // here: BM's cache can give the old one for the same address for weeks.
      function seen(p, t, files) {
        const stamp = Date.now(), was = p.shots;
        files.forEach((f) => { const o = fresh.get(f.path); if (o) URL.revokeObjectURL(o.url); fresh.set(f.path, { n: stamp, blob: f.blob, url: URL.createObjectURL(f.blob) }); changed.set(f.path, stamp); });
        p.shots = []; p.views = {};
        I.levels(t.spec).forEach((l) => l.views.forEach((v) => {
          const id = String(v.id); if (v.children.length) p.views[id] = Math.max(p.views[id] || 0, v.children.length);
          v.children.forEach((i) => { if (!p.shots.some((s) => s.view === id && s.path === i.path)) { const file = I.dated(t.m.base + safePath(i.path), stamp); p.shots.push(was.find((s) => s.view === id && s.path === i.path) || { view: id, file, here: true, path: i.path, small: file }); } });
        }));
        const first = p.shots[0]; p.n = Math.max(0, ...Object.values(p.views)); p.file = first ? first.file : ""; p.path = first ? first.path : ""; p.small = first ? first.small : "";
        gone.delete(p.id); remember(true);
        if (first && !fresh.has(first.path)) fetch(first.file, { method: "HEAD", cache: "no-store" }).then((r) => { if (r.status === 404) { gone.add(p.id); paint(); } }, () => {});
      }
      function undo() {
        const u = P.undo; P.undo = null; P.work = copyOf(u.spec);
        u.files.forEach((f) => put(f.path, f.blob)); save(u);
      }

      /* ---------- the pool: new images for many products ---------- */
      // An image: { id, file, path, to, on, off, bad, thumb, up }. to: its product.
      // on: selected. off: taken back from a product, so don't match it again.
      // up: where it already is in the catalog, after an Undo or a save that failed.
      let ids = 0;
      const mind = () => { waiting = new Map(); pool.forEach((x) => { if (x.to) waiting.set(x.to.id, (waiting.get(x.to.id) || 0) + 1); }); tray(); draw(); };
      function match() { if (!pool.length || !list.length) return; const find = I.matcher(list); pool.forEach((x) => { if (!x.to && !x.off) x.to = find(x.path); }); mind(); }
      function give(items, p) { if (T.busy) return; items.forEach((x) => { x.to = p; x.off = !p; x.on = false; x.bad = ""; }); held = null; T.note = ""; mind(); }
      // What was dropped, with folders opened. -> [{ file, path }]
      async function unpack(dt) {
        const roots = [...dt.items].filter((i) => i.kind === "file").map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()), files = [...dt.files], out = [];
        if (!roots.some((e) => e && e.isDirectory)) return files.map((file) => ({ file, path: file.name }));
        const walk = async (e) => {
          if (!e || out.length > POOL * 2) return;
          if (e.isFile) { const file = await new Promise((ok) => e.file(ok, () => ok(null))); if (file && !file.name.startsWith(".")) out.push({ file, path: e.fullPath.replace(/^\//, "") }); return; }
          const all = e.createReader();
          for (;;) { const some = await new Promise((ok) => all.readEntries(ok, () => ok([]))); if (!some.length) return; for (const x of some) await walk(x); }
        };
        for (const e of roots) await walk(e);
        return out;
      }
      async function fill(found) {
        if (T.busy) return;
        const all = await found, added = [], out = [], tell = () => { T.bad = out.length ? out[0] + (out.length > 1 ? " " + (out.length - 1) + " more left out." : "") : ""; };
        if (!box) return;
        T.open = true; T.asked = false; T.note = "";
        all.sort((a, b) => a.path.localeCompare(b.path, "en", { numeric: true })).forEach(({ file, path }) => {
          if (pool.some((x) => x.path === path && x.file.size === file.size && x.file.lastModified === file.lastModified)) return;
          const no = pool.length >= POOL ? "The pool holds " + POOL + " images. Save these first." : wrong(file);
          if (no) { out.push(no); return; }
          const x = { id: ++ids, file, path, to: null, on: false, off: false, bad: "", thumb: "", up: "" }; pool.push(x); added.push(x);
        });
        tell(); match(); mind();
        // Small copies for the strip. What can't be drawn isn't a picture.
        const next = added.values();
        await Promise.all([1, 2, 3].map(async () => {
          for (const x of next) {
            try {
              const b = await createImageBitmap(x.file), k = Math.min(1, 168 / Math.max(b.width, b.height)), c = h("canvas"); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
              c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); b.close();
              x.thumb = URL.createObjectURL(await new Promise((ok) => c.toBlob(ok)));
              const img = box && els.tray.querySelector('[data-i="' + x.id + '"] img'); if (img) img.src = x.thumb;
            } catch (e) { if (pool.includes(x)) { pool = pool.filter((y) => y !== x); out.push("“" + x.file.name + "” can't be opened as a picture."); tell(); mind(); } }
          }
        }));
      }
      function empty() { pool.forEach((x) => URL.revokeObjectURL(x.thumb)); pool = []; T.asked = false; T.bad = T.note = ""; mind(); }
      // Each product by itself, one after the other: what fails stays in the pool and says why.
      async function savePool() {
        const jobs = new Map(); pool.forEach((x) => { if (x.to) { x.bad = ""; jobs.set(x.to, (jobs.get(x.to) || []).concat(x)); } });
        if (!jobs.size || T.busy) return;
        const undo = [], to = T.view, first = T.first; let n = 0, ok = 0, bad = 0, why = "";
        T.asked = T.stop = false; T.bad = T.note = "";
        for (const [p, items] of jobs) {
          if (T.stop || !box) break;
          const at = (text) => { T.busy = "Product " + (n + 1) + " of " + jobs.size + ", " + p.name + ". " + text; tray(); };
          const files = []; at("Asking BM…");
          try {
            const t = await connect(p), work = copyOf(t.spec), views = I.levels(work)[0].views, v = to ? views.find((x) => String(x.id) === to) : views[0];
            if (!v) throw said("BM has no “" + to + "” view type for this product.");
            const folder = folderFor(p, v);
            for (const x of items) files.push({ path: x.up || I.join(folder, await I.freeName(I.fileName(x.file.name, x.file.type), taken(t, folder, (path) => files.some((f) => f.path === path)))), blob: x.file });
            // Not twice, when BM had saved an earlier try after all.
            v.children[first ? "unshift" : "push"](...files.filter((f) => !v.children.some((c) => c.path === f.path)).map((f) => I.image(f.path)));
            const r = await commit(t, files, work, at);
            items.forEach((x, i) => { x.up = files[i].path; });
            undo.push({ p, items, before: t.spec, after: r.spec }); ok += items.length;
            pool = pool.filter((x) => !items.includes(x)); seen(p, { m: t.m, spec: r.spec }, files);
          } catch (e) { why = e.said || "Couldn't save."; bad += items.length; items.forEach((x, i) => { x.bad = why; if (e.sent && files[i] && e.sent.includes(files[i].path)) x.up = files[i].path; }); }
          n++; mind();
        }
        T.busy = "";
        if (undo.length) T.undo = undo;
        if (ok) T.note = many(ok, "image") + " saved to " + many(undo.length, "product") + ".";
        if (bad) T.bad = (ok ? T.note + " " : "") + many(bad, "image") + " couldn't be saved. " + why;
        mind();
      }
      // The lists as they were. The images come back to the pool; their files stay in the catalog.
      async function undoPool() {
        const todo = T.undo, left = []; let n = 0, why = ""; T.undo = null; T.bad = T.note = ""; T.stop = false;
        for (const x of todo) {
          if (T.stop || !box) { left.push(x); continue; }
          T.busy = "Putting back product " + ++n + " of " + todo.length + "…"; tray();
          try {
            const t = await connect(x.p); if (!I.sameLayout(t.spec, x.after) && !I.sameLayout(t.spec, x.before)) throw said("Someone changed " + x.p.name + " meanwhile, so it stays as it is.");
            const r = await commit(t, [], x.before, () => {}); seen(x.p, { m: t.m, spec: r.spec }, []); pool.push(...x.items);
          } catch (e) { left.push(x); why = e.said || "Couldn't undo it all."; }
        }
        T.busy = ""; if (left.length) T.undo = left; if (why) T.bad = why; else if (!left.length) T.note = "The products are as they were."; mind();
      }
      function tray() {
        if (!box) return;
        const el = els.tray, had = box.getRootNode().activeElement, key = had && el.contains(had) && had.dataset.k, strip = el.querySelector(".pi-strip"), left = strip ? strip.scrollLeft : 0;
        els.pool.setAttribute("aria-expanded", String(T.open)); el.hidden = !T.open;
        if (!T.open) { el.replaceChildren(); return; }
        const btn = (k, ic, text, fn, cls) => { const b = h("button", "btn" + (cls ? " " + cls : "")); b.type = "button"; b.dataset.k = k; if (ic) b.append(icon(ic)); if (text) b.append(text); b.addEventListener("click", fn); return b; };
        const select = (label, options, value, fn) => { const s = h("select"); s.setAttribute("aria-label", label); s.dataset.k = label; options.forEach(([v, t]) => { const o = h("option", "", t); o.value = v; o.selected = v === value; s.append(o); }); s.addEventListener("change", () => fn(s.value)); return s; };
        const row = h("div", "row"), msg = h("p"), put = pool.filter((x) => x.to), on = pool.filter((x) => x.on), free = pool.length - put.length, n = new Set(put.map((x) => x.to)).size;
        msg.setAttribute("role", "status"); row.append(h("h3", "", "Image pool"), msg);
        const say = (text, cls) => { msg.className = cls || ""; msg.textContent = text; };
        if (T.busy) { say(T.busy, "now"); row.append(btn("stop", "", T.stop ? "Stopping…" : "Stop", () => { T.stop = true; tray(); })); }
        else {
          if (on.length) say(many(on.length, "image") + " selected. Click the product " + (on.length === 1 ? "it's" : "they're") + " for, or drag " + (on.length === 1 ? "it" : "them") + " there.", "now");
          else if (T.asked) say("These images aren't in BM yet. Save them, or empty the pool.", "bad");
          else if (T.bad) say(T.bad, "bad");
          else if (T.note) say(T.note, "now");
          else say(!pool.length ? "Drop images or whole folders here. A file or folder with a product ID in its name finds its product by itself." : free ? many(free, "image") + " without a product. Drag " + (free === 1 ? "it" : "them") + " to one, or select and then click the product." : "Every image has a product.");
          if (T.undo) row.append(btn("undo", "", "Undo last save", undoPool));
          const types = I.viewTypes(list);
          if (pool.length) {
            if (types.length > 1) row.append(select("View type for the new images", types.map((t) => [t, "Into “" + t + "”"]), T.view = types.includes(T.view) ? T.view : view || I.usualView(list), (v) => { T.view = v; }));
            else T.view = types[0] || "";
            row.append(select("Where the new images go", [["", "After the others"], ["1", "Before the others"]], T.first, (v) => { T.first = v; }));
          }
          row.append(btn("add", "plus", pool.length ? "Add" : "Choose images…", () => choose(true, (f) => fill(f.map((file) => ({ file, path: file.name }))))));
          if (pool.length) { row.append(btn("empty", "", "Empty", empty)); const b = btn("save", "", put.length ? "Save " + many(put.length, "image") + " to " + many(n, "product") : "Save to BM", () => leave(() => { drop(); savePool(); }), "primary"); b.disabled = !put.length; row.append(b); }
          else { const b = btn("hide", "x", "", () => { T.open = false; T.note = T.bad = ""; tray(); els.pool.focus(); }, "only flat"); b.title = "Hide the pool"; b.setAttribute("aria-label", b.title); row.append(b); }
        }
        const line_ = h("div", "pi-strip");
        // What still needs a product comes first; then product by product.
        [...pool].sort((a, b) => !a.to !== !b.to ? a.to ? 1 : -1 : a.to && a.to !== b.to ? a.to.id < b.to.id ? -1 : 1 : a.path.localeCompare(b.path, "en", { numeric: true })).forEach((x) => {
          const d = h("div", "pi-i" + (x.bad ? " bad" : x.to ? "" : " free")), b = h("button", "pi-t"), img = h("img"), name = h("span", "", x.bad ? "Not saved" : x.to ? x.to.id : "No product");
          d.dataset.i = x.id; b.type = "button"; b.dataset.k = "i" + x.id; b.title = x.file.name + ", " + I.size(x.file.size); b.setAttribute("aria-label", x.file.name + (x.to ? ", for " + x.to.name : ", no product yet")); b.setAttribute("aria-pressed", String(x.on)); b.disabled = !!T.busy;
          name.title = x.bad || (x.to ? x.to.name : x.path); img.alt = ""; if (x.thumb) img.src = x.thumb; b.append(img); d.append(b, name);
          b.addEventListener("click", () => { x.on = !x.on; T.note = T.bad = ""; T.asked = false; tray(); });
          b.draggable = !T.busy;
          b.addEventListener("dragstart", (e) => { held = x.on ? pool.filter((y) => y.on) : [x]; e.dataTransfer.effectAllowed = "copyMove"; e.dataTransfer.setData("text/plain", ""); });
          b.addEventListener("dragend", () => { held = null; });
          if (!T.busy) { const o = btn("x" + x.id, "x", "", () => { URL.revokeObjectURL(x.thumb); pool = pool.filter((y) => y !== x); mind(); }, "only pi-x"); o.title = "Take it out of the pool"; o.setAttribute("aria-label", o.title + ": " + x.file.name); d.append(o); }
          line_.append(d);
        });
        el.replaceChildren(row, ...(pool.length ? [line_] : [])); line_.scrollLeft = left;
        if (key) { const e = el.querySelector('[data-k="' + key + '"]'); if (e && !e.disabled) e.focus({ preventScroll: true }); else if (box) els.pool.focus({ preventScroll: true }); }
      }
      // Not away from images that aren't saved.
      const shut = () => leave(() => { if (!pool.length) { close(); return; } T.asked = true; pool.forEach((x) => { x.on = false; }); tray(); const b = els.tray.querySelector('[data-k="save"]:not(:disabled), [data-k="empty"]'); if (b) b.focus(); });

      /* ---------- the editor ---------- */
      const SHAPES = [["Free", 0], ["1:1", 1], ["4:5", 4 / 5], ["3:4", 3 / 4], ["16:9", 16 / 9]], SIDES = [["nw", 0, 0], ["n", 50, 0], ["ne", 100, 0], ["e", 100, 50], ["se", 100, 100], ["s", 50, 100], ["sw", 0, 100], ["w", 0, 50]];
      async function edit(cur) {
        const me = P, had = P.blobs.get(cur.path) || fresh.get(cur.path); let blob, bmp;
        try { blob = had ? had.blob : await must(P.m, cur.path); bmp = await createImageBitmap(blob); } catch (e) { if (P === me) { P.bad = "This file can't be opened as a picture."; side(); } return; }
        if (P !== me || E || !box) { bmp.close(); return; }
        const c = h("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = bmp.width; c.height = bmp.height; g.drawImage(bmp, 0, 0); bmp.close();
        const type = OK.includes(blob.type) ? blob.type : I.typeOf(cur.path);
        E = { cur, c, was: { w: c.width, h: c.height, n: blob.size }, cut: { x: 0, y: 0, w: c.width, h: c.height }, ratio: 0, square: false, margin: 0, max: 0, type, kind: type, quality: 0.9, out: null, el: h("div", "pi-edit"), timer: 0, turn: 0 };
        E.el.setAttribute("role", "dialog"); E.el.setAttribute("aria-label", "Edit image"); E.el.tabIndex = -1;
        box.append(E.el); stageEdit(); E.el.focus();
        const see = new ResizeObserver(() => { if (E) place(); }); see.observe(E.el); E.see = see;
      }
      function shutEdit() { if (!E) return; E.see.disconnect(); clearTimeout(E.timer); URL.revokeObjectURL(E.seen.src); E.el.remove(); E = null; const b = els.side.querySelector('[data-k="edit"]'); if (b) b.focus(); }
      // Put the picture and the cut-out where there's room for them.
      function place() {
        const { c, cut, pic, area, frame: f } = E, k = E.k = Math.max(0.01, Math.min((area.clientWidth - 64) / c.width, (area.clientHeight - 64) / c.height, 1));
        pic.style.width = c.width * k + "px"; pic.style.height = c.height * k + "px";
        for (const e of [f, E.dim]) Object.assign(e.style, { left: cut.x * k + "px", top: cut.y * k + "px", width: cut.w * k + "px", height: cut.h * k + "px" });
      }
      // The picture's own background, for the margins of a square.
      function ground() { const d = E.c.getContext("2d").getImageData(0, 0, 1, 1).data; return d[3] > 250 ? "rgb(" + d[0] + "," + d[1] + "," + d[2] + ")" : E.type === "image/jpeg" ? "#fff" : ""; }
      const roundCut = () => { const { c, cut } = E, x = Math.round(cut.x), y = Math.round(cut.y); return { x, y, w: Math.max(1, Math.min(c.width - x, Math.round(cut.w))), h: Math.max(1, Math.min(c.height - y, Math.round(cut.h))) }; };
      function render() {
        const cut = roundCut(), o = I.outcome(cut, E.square, E.max, E.margin), c = h("canvas"), g = c.getContext("2d"), bg = ground();
        c.width = o.w; c.height = o.h; g.imageSmoothingQuality = "high";
        if (bg && (E.square || E.margin || E.type === "image/jpeg")) { g.fillStyle = bg; g.fillRect(0, 0, o.w, o.h); }
        g.drawImage(E.c, cut.x, cut.y, cut.w, cut.h, o.dx, o.dy, o.dw, o.dh);
        return new Promise((ok) => c.toBlob((b) => ok(b && { blob: b, w: o.w, h: o.h }), E.type, E.type === "image/png" ? undefined : E.quality));
      }
      // Say what comes out: size and weight, a moment after the last change.
      function weigh() {
        const me = E, turn = ++me.turn, o = I.outcome(roundCut(), E.square, E.max, E.margin);
        me.out = null; me.saysB.textContent = o.w + " × " + o.h; clearTimeout(me.timer);
        me.timer = setTimeout(async () => { const r = await render(); if (E !== me || turn !== me.turn || !r) return; me.out = r; URL.revokeObjectURL(me.seen.src); me.seen.src = URL.createObjectURL(r.blob); me.saysB.textContent = r.w + " × " + r.h + ", " + I.size(r.blob.size); }, 200);
      }
      function stageEdit() {
        const btn = (text, fn, o) => { const b = h("button", "btn" + (o && o.cls || "")); b.type = "button"; if (o && o.ic) b.append(icon(o.ic)); b.append(text); if (o && o.tip) b.title = o.tip; b.addEventListener("click", fn); return b; };
        const area = E.area = h("div", "pi-canvas"), pic = E.pic = h("div", "pi-pic"), f = E.frame = h("div", "pi-cut"), tools = h("div", "pi-tools");
        f.tabIndex = 0; f.setAttribute("role", "group"); f.setAttribute("aria-label", "The part to keep. Arrow keys move it, with Shift they resize it.");
        SIDES.forEach(([how, x, y]) => { const u = h("u"); u.dataset.how = how; u.style.left = x + "%"; u.style.top = y + "%"; u.style.cursor = how + "-resize"; f.append(u); });
        const drag = (how, dx, dy, from) => { E.cut = I.dragCut(from || E.cut, how, dx, dy, E.c.width, E.c.height, E.ratio); place(); weigh(); };
        f.addEventListener("pointerdown", (e) => {
          if (e.button) return; e.preventDefault(); f.focus({ preventScroll: true }); f.setPointerCapture(e.pointerId);
          const how = e.target.dataset.how || "move", from = E.cut, x = e.clientX, y = e.clientY, go = (m) => { if (E) drag(how, (m.clientX - x) / E.k, (m.clientY - y) / E.k, from); }, end = () => { ["pointermove", "pointerup", "pointercancel"].forEach((t) => f.removeEventListener(t, t === "pointermove" ? go : end)); };
          f.addEventListener("pointermove", go); f.addEventListener("pointerup", end); f.addEventListener("pointercancel", end);
        });
        f.addEventListener("keydown", (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const n = Math.max(1, Math.round(E.c.width / 200)); drag(e.shiftKey ? "se" : "move", d[0] * n, d[1] * n); });
        E.dim = h("div"); const dim = h("div", "pi-dim"); dim.append(E.dim); pic.append(E.c, dim, f); area.append(pic);

        const turned = (sw, fn, cut) => { const s = E.c, c = h("canvas"); c.width = sw ? s.height : s.width; c.height = sw ? s.width : s.height; const g = c.getContext("2d", { willReadFrequently: true }); fn(g, s); g.drawImage(s, 0, 0); E.cut = cut(E.cut, s); if (sw && E.ratio) E.cut = I.shapeCut(E.cut, E.ratio); s.replaceWith(c); E.c = c; place(); weigh(); };
        const seg = (...b) => { const d = h("div", "pi-seg"); d.append(...b); return d; };
        const shapes = SHAPES.map(([name, r]) => { const b = btn(name, () => { E.ratio = r; if (r) E.cut = I.shapeCut(E.cut, r); shapes.forEach((x, i) => x.setAttribute("aria-pressed", String(SHAPES[i][1] === r))); place(); weigh(); }); b.setAttribute("aria-pressed", String(!r)); return b; });
        const free = () => { E.ratio = 0; shapes.forEach((x, i) => x.setAttribute("aria-pressed", String(!i))); };
        const line = (text, el, cls) => { const l = h("label", cls || ""); if (cls) l.append(el, text); else l.append(text, el); return l; };
        const sq = h("input"); sq.type = "checkbox"; sq.addEventListener("change", () => { E.square = sq.checked; weigh(); });
        const mg = h("select"); [[0, "None"], [0.02, "2 %"], [0.05, "5 %"], [0.1, "10 %"], [0.15, "15 %"]].forEach(([v, n]) => { const o = h("option", "", n); o.value = v; mg.append(o); }); mg.addEventListener("change", () => { E.margin = +mg.value; weigh(); });
        const max = h("input"); max.type = "number"; max.min = 16; max.max = 10000; max.placeholder = String(Math.max(E.was.w, E.was.h)); max.addEventListener("input", () => { E.max = Math.max(0, Math.min(10000, Math.round(+max.value) || 0)); weigh(); });
        const kind = h("select"); [["image/jpeg", "JPG"], ["image/png", "PNG"], ["image/webp", "WebP"]].forEach(([v, n]) => { const o = h("option", "", n); o.value = v; o.selected = v === E.type; kind.append(o); });
        const ql = h("input"); ql.type = "range"; ql.min = 40; ql.max = 100; ql.value = 90; ql.addEventListener("input", () => { E.quality = ql.value / 100; weigh(); });
        const qLine = line("Quality", ql); qLine.hidden = E.type === "image/png";
        kind.addEventListener("change", () => { E.type = kind.value; qLine.hidden = E.type === "image/png"; weigh(); });
        const out = h("div", "pi-out"); E.saysB = h("b"); E.seen = h("img"); E.seen.alt = "What you get"; out.append(E.seen, E.saysB, "Was " + E.was.w + " × " + E.was.h + ", " + I.size(E.was.n));
        const end = h("div", "end");
        const use = btn("Use this image", async () => { const me = E, r = me.out || await render(); if (E !== me) return; if (!r) { shutEdit(); P.bad = "The browser couldn't write this picture."; side(); return; } const cur = me.cur, type = r.blob.type || me.type; shutEdit(); replace(cur, new File([r.blob], I.nameOf(cur.path), { type }), type); }, { cls: " primary" });
        end.append(btn("Cancel", shutEdit), use);
        tools.append(h("h3", "", "Edit image"), h("h4", "", "Shape"), seg(...shapes),
          h("h4", "", "Picture"), seg(btn("Trim edges", () => { free(); const { c } = E; E.cut = I.trimBox(c.getContext("2d").getImageData(0, 0, c.width, c.height).data, c.width, c.height); place(); weigh(); }, { tip: "Cut away the empty background around the product" }), btn("Rotate", () => turned(true, (g, s) => { g.translate(s.height, 0); g.rotate(Math.PI / 2); }, (t, s) => ({ x: s.height - t.y - t.h, y: t.x, w: t.h, h: t.w })), { ic: "turn" }), btn("Flip", () => turned(false, (g, s) => { g.translate(s.width, 0); g.scale(-1, 1); }, (t, s) => ({ x: s.width - t.x - t.w, y: t.y, w: t.w, h: t.h })), { ic: "flip" })),
          line("Fill up to a square", sq, "tick"), line("Margin", mg), h("h4", "", "File"), line("Longest side, px", max), line("Format", kind), qLine, out, end);
        E.el.append(area, tools); place(); weigh();
      }

      /* ---------- opening and closing ---------- */
      function build() {
        const ui = ctx.ui;
        style = style || ui.css(STYLE);
        box = h("div", "pi"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Product images");
        const top = h("div", "pi-top"), row = h("div", "pi-row"), w = h("div", "pi-what"), find = h("div", "pi-find"), get = h("div"), main = h("div", "pi-main");
        els = { what: WHAT.map(([id]) => { const b = h("button"); b.type = "button"; b.dataset.w = id; b.addEventListener("click", () => { what = id; draw(); if (P) side(); }); return b; }) };
        els.find = h("input"); els.find.type = "text"; els.find.placeholder = "Find a product by name or ID"; els.find.spellcheck = false; els.find.autocomplete = "off"; els.find.maxLength = 120; els.find.setAttribute("aria-label", els.find.placeholder);
        els.find.addEventListener("input", () => { q = els.find.value.trim(); draw(); });
        find.append(icon("lens"), els.find);
        els.view = h("select"); els.view.setAttribute("aria-label", "View type"); els.view.addEventListener("change", () => { view = els.view.value; draw(); });
        els.say = h("span", "pi-say"); els.say.setAttribute("role", "status");
        els.stop = h("button", "btn", "Stop"); els.stop.type = "button"; els.stop.hidden = true; els.stop.addEventListener("click", () => { if (zipping) zipping.stop(); });
        els.again = h("button", "btn", "Read again"); els.again.type = "button"; els.again.title = "Ask BM for the products and their images as they are now"; els.again.addEventListener("click", () => { if (!reading) leave(() => { drop(); reads = read(true); }); });
        els.copy = h("button", "btn", "Copy IDs"); els.copy.type = "button"; els.copy.title = "One on each line, for the search on BM's Products screen"; els.copy.addEventListener("click", copy);
        els.get = h("button", "btn"); els.get.type = "button"; els.get.append(icon("down"), "Download"); els.get.setAttribute("aria-haspopup", "true"); els.get.addEventListener("click", menu);
        get.style.position = "relative"; get.append(els.get);
        const x = h("button", "btn only flat"); x.type = "button"; x.title = "Close (Esc)"; x.setAttribute("aria-label", "Close"); x.append(icon("x")); x.addEventListener("click", shut);
        els.pool = h("button", "btn"); els.pool.type = "button"; els.pool.dataset.k = "pool"; els.pool.append(icon("pool"), "Image pool"); els.pool.title = "Add new images to many products at once"; els.pool.addEventListener("click", () => { if (T.busy || pool.length) T.open = true; else T.open = !T.open; tray(); });
        els.tray = h("section", "pi-tray"); els.tray.hidden = true; els.tray.setAttribute("aria-label", "Image pool");
        row.append(L.title("images", "Product images"), find, els.say, els.stop, els.again, els.copy, get, els.pool, x);
        w.append(...els.what, els.view);
        top.append(row, w);
        els.grid = h("div", "pi-grid"); els.grid.addEventListener("scroll", more, { passive: true });
        els.side = h("aside", "pi-side"); els.side.hidden = true; els.side.tabIndex = -1; els.side.style.outline = "none";
        main.append(els.grid, els.side);
        box.append(top, main, els.tray);
        drops(els.grid, (dt) => fill(unpack(dt)));
        drops(els.tray, (dt) => fill(unpack(dt)), null, (items) => give(items, null));
        drops(els.side, null, null, (items) => { if (P) give(items, P.p); });
        box.addEventListener("pointerdown", (e) => { if (els.menu && !e.composedPath().includes(els.menu) && !e.composedPath().includes(els.get)) menu(); });
        // A picture that misses its place mustn't open instead of BM.
        ["dragover", "drop"].forEach((t) => box.addEventListener(t, (e) => e.preventDefault()));
        ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => {
          if (t === "keydown" && e.key === "Escape") { e.preventDefault(); if (els.menu) { menu(); els.get.focus(); } else if (E) shutEdit(); else if (P) away(); else if (pool.some((x) => x.on)) { pool.forEach((x) => { x.on = false; }); tray(); } else shut(); }
          // Left and right go to the next product, from anywhere in its panel.
          if (t === "keydown" && /^Arrow(Left|Right)$/.test(e.key) && P && !E && els.side.contains(e.target) && !/^(INPUT|SELECT)$/.test(e.target.tagName)) { const b = els.side.querySelector('[data-k="' + (e.key === "ArrowLeft" ? "prev" : "next") + '"]'); e.preventDefault(); if (!b.disabled) b.click(); }
          // Tab goes round inside, as the page behind can't be seen.
          if (t === "keydown" && e.key === "Tab") {
            const f = [...(E ? E.el : box).querySelectorAll("button, select, input, a[href], [tabindex='0']")].filter((y) => !y.disabled && y.getClientRects().length), at = e.target;
            if (f.length && at === (e.shiftKey ? f[0] : f[f.length - 1])) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
          }
          e.stopPropagation();
        }));
        ui.layer.append(box);
      }
      function open() {
        if (box) return;
        site = L.siteId(); apps = L.bases();
        back = document.activeElement;
        what = "all"; view = q = drawn = told = ""; shown = 0;
        T = { open: false, view: "", first: "", busy: "", stop: false, asked: false, note: "", bad: "", undo: null };
        build();
        ctx.ui.dock.style.visibility = "hidden";
        if (!site || site === "Site") { list = []; problem = "Choose a site first, in the picker above BM's menu."; draw(); } else reads = read();
        els.find.focus();
      }
      function close() {
        if (!box) return;
        shutEdit(); drop();
        if (work) work.abort(); clearTimeout(keepT); keepT = 0; remember(false); if (zipping) zipping.stop(); zipping = null; line = []; clearTimeout(tellT);
        pool.forEach((x) => URL.revokeObjectURL(x.thumb)); fresh.forEach((f) => URL.revokeObjectURL(f.url));
        box.remove(); box = null; list = []; pool = []; waiting = new Map(); fresh = new Map(); held = null; tiles = new Map(); els = {}; pickFile = null;
        ctx.ui.dock.style.visibility = "";
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }
      const busy = () => !!P && (!!P.busy || dirty()) || pool.length > 0 || !!T && !!T.busy;
      // Closing the tab would lose them too.
      window.addEventListener("beforeunload", (e) => { if (busy()) { e.preventDefault(); e.returnValue = ""; } }, { signal });
      L.tools.images = { open, items: [{ id: "images", t: "Product images", s: L.keyText("images"), w: "picture photo missing no image upload bulk pool download all zip replace crop resize contact sheet" }] };
      return {
        update(c) { ctx = c; },
        busy,
        stop() { close(); if (style) style.remove(); delete L.tools.images; },
        ask(msg) {
          if (msg.type === "toggle" && box) { if (!busy()) close(); return { ok: true }; }       // never away from unsaved work
          if (msg.type === "open" || msg.type === "toggle") { open(); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();
