/* Tools › Export: three things BM only exports with a detour.

     Metadata   only the attributes and object types you tick, across several
                types, with the attribute groups they're in. BM's own export
                has one box for all system types and one for all custom ones.
     Products   the products you tick, with their variations and their image
                files, in one ZIP that BM's Site Import takes.
     Orders     the orders of the list you're looking at, or the one you have
                open, as BM's order XML, with one button.

   The metadata is only read: BM's API, plus BM's own pages for what the API
   doesn't say (which groups really exist, a custom type's settings). It's read
   again just before the file is made. A group is written whole, because an
   import replaces it whole.

   For orders BM's own export writes the file, through the steps of its wizard
   (ViewOrderImpex, ViewOrderExport) and with the user's rights. It never asks
   BM to update the export status, checks that exactly the chosen orders are
   selected, and then gets the file from Impex/src/order.

   Products work the same way: BM's catalog export (ViewCatalogImpex,
   ViewCatalogExport) writes the chosen ones to Impex/src/catalog, one file for
   each catalog they belong to. The images are the files those name.

   Nothing is stored on the computer. The names of the attributes stay in the
   browser's memory for half an hour, so that the list doesn't take a hundred
   requests each time. The part without a page is in export-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.impex || !L.api || !L.images) return;
  const X = L.impex, DATA = "data/v99_9/", enc = encodeURIComponent, DAY = 864e5;
  const PART = 150, EVERY = "*all", NONE = "*none", MOST = 1000, WAIT = 4 * 60e3, BIG = 150e6, FOLDER = "Impex/src/order/";
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const all = (d, s) => { try { return [...d.querySelectorAll(s)]; } catch (e) { return []; } };
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const said = (text) => Object.assign(new Error(text), { said: text });
  const many = (n, one, more) => n.toLocaleString("en") + " " + (n === 1 ? one : more || one + "s");
  const button = (text, cls, fn) => { const b = h("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; };
  const ICONS = { lens: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", x: "M6 6l12 12|M18 6L6 18" };
  const icon = (name) => { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); ICONS[name].split("|").forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }); return s; };
  const cross = (label, fn, cls) => { const b = button("", cls || "ex-x", fn); b.append(icon("x")); b.title = b.ariaLabel = label; return b; };
  const why = (e) => e && e.said || (e && e.status === 401 ? "You're signed out of BM. Sign in again, then retry." : e && e.status === 403 ? "Your BM user isn't allowed to read this." : "BM didn't answer. Try again.");

  /* ---------- BM's pages ---------- */
  // Where BM's menu leads: only what this user has. "" if it isn't there.
  function menuUrl(id) {
    let list = [];
    try { list = JSON.parse(document.querySelector(L.part("menu.data")).textContent); } catch (e) {}
    const e = (Array.isArray(list) ? list : []).find((x) => x && x.id === id), a = e || all(document, 'a[href*="SelectedMenuItem=' + id + '"]')[0];
    if (!a) return "";
    const u = new URL(a.url || a.href, location.href);
    return u.origin === location.origin ? u.href : "";
  }
  // One of BM's pages. fields: [[name, value]], sent like its form does.
  const turn = L.queue(4), page = (url, fields, signal) => turn(() => read(url, fields, signal));
  async function read(url, fields, signal) {
    const u = new URL(url, location.href);
    if (u.origin !== location.origin) throw new Error("elsewhere");
    const r = await fetch(u.href, Object.assign({ signal, cache: "no-store" }, fields ? { method: "POST", body: new URLSearchParams(fields) } : {}));
    if (!r.ok || new URL(r.url).origin !== location.origin) throw Object.assign(new Error("page"), { status: r.status });
    const text = await r.text();
    return Object.assign(new DOMParser().parseFromString(text, "text/html"), { token: X.csrfIn(text) });
  }
  function saveBlob(blob, name, at) {
    const a = h("a"); a.href = URL.createObjectURL(blob); a.download = name;
    at.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  }
  const save = (text, name, at) => saveBlob(new Blob([text], { type: "application/xml" }), name, at);

  /* ---------- the window ---------- */
  function finder(label, fn) {
    const d = h("div", "ex-find"), i = h("input"); i.type = "text"; i.placeholder = label; i.ariaLabel = label; i.spellcheck = false; i.autocomplete = "off"; i.maxLength = 120;
    i.addEventListener("input", () => fn(i.value.trim())); d.append(icon("lens"), i); return [d, i];
  }
  // Metadata and products are two pages of one window.
  function topBar(on, close, swap) {
    const top = h("div", "ex-top"), side = h("div", "ex-side"); side.setAttribute("role", "group"); side.ariaLabel = "What to export";
    [["metadata", "Metadata"], ["products", "Products"]].forEach(([id, name]) => { const b = button(name, "", () => { if (id !== on) swap(id); }); b.setAttribute("aria-pressed", String(id === on)); side.append(b); });
    top.append(L.title("export", "Export"), side, cross("Close (Esc)", close)); return top;
  }
  // Keys stay in the window, which is on top of the page.
  const trap = (box, escape) => ["keydown", "keyup", "keypress"].forEach((k) => box.addEventListener(k, (e) => {
    if (k === "keydown" && e.key === "Escape") { e.preventDefault(); escape(e); }
    if (k === "keydown" && e.key === "Tab") { const f = all(box, "button, select, input").filter((y) => !y.disabled && y.getClientRects().length); if (f.length && e.target === (e.shiftKey ? f[0] : f[f.length - 1])) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); } }
    e.stopPropagation();
  }));

  const STYLE = `
    .ex { position: absolute; inset: 0; pointer-events: auto; display: flex; flex-direction: column; background: var(--bg); color: var(--fg); font-size: 13px; line-height: 18px; }
    .ex [hidden], .ex-done [hidden] { display: none !important; }
    .ex button, .ex select, .ex input { font: inherit; }
    .ex svg, .ex-done svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; flex: none; }
    .ex input[type=checkbox] { width: 15px; height: 15px; margin: 0; accent-color: var(--acc); flex: none; }
    .ex-x { border: 0; background: none; color: var(--mut); cursor: pointer; padding: 3px; border-radius: 5px; display: inline-flex; flex: none; }
    .ex-x:hover { background: var(--bg2); color: var(--fg); }
    .ex-link { border: 0; background: none; padding: 0; color: var(--acc); cursor: pointer; text-align: left; }
    .ex-link:hover { text-decoration: underline; }
    .ex-top { flex: none; display: flex; align-items: center; justify-content: space-between; height: 52px; padding: 0 12px 0 20px; border-bottom: 1px solid var(--line); }
    .ex-top h2 { margin: 0; font-size: 17px; line-height: 24px; font-weight: 600; }
    .ex-top .ex-side { width: 210px; margin: 0 auto 0 18px; }
    .ex-main { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr) 350px; }
    .ex-main.duo { grid-template-columns: minmax(0, 1fr) 350px; }
    .ex-main > * { min-height: 0; min-width: 0; display: flex; flex-direction: column; }
    .ex-scroll { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
    .ex-find { position: relative; }
    .ex-find svg { position: absolute; left: 9px; top: 8px; color: var(--mut); }
    .ex-find input { width: 100%; box-sizing: border-box; height: 32px; padding: 0 10px 0 31px; }
    .ex select { height: 32px; max-width: 210px; }
    .ex-side { display: flex; margin: 12px 12px 0; padding: 3px; border-radius: 17px; background: var(--bg2); }
    .ex-side button { flex: 1; height: 28px; border: 0; border-radius: 14px; background: none; padding: 0; color: var(--mut); cursor: pointer; }
    .ex-side button:hover { color: var(--fg); }
    .ex-side [aria-pressed=true] { background: var(--bg); color: var(--fg); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,.16); }

    .ex-types { background: var(--bg0); border-right: 1px solid var(--line); }
    .ex-types .ex-find { margin: 12px 12px 8px; }
    .ex-types h3 { margin: 14px 0 4px; padding: 0 14px; font-size: 12px; font-weight: 400; color: var(--mut); }
    .ex-t { display: flex; align-items: center; gap: 9px; padding: 0 12px 0 14px; }
    .ex-t button { flex: 1; min-width: 0; display: flex; justify-content: space-between; gap: 8px; border: 0; background: none; color: inherit; text-align: left; padding: 5px 0; cursor: pointer; }
    .ex-t button span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ex-t button span + span { color: var(--acc); font-variant-numeric: tabular-nums; }
    .ex-t:hover { background: var(--bg2); }
    .ex-t.on { background: var(--tint); }
    .ex-t.on button { font-weight: 600; }
    .ex-t.wide { padding-left: 38px; margin-top: 4px; }
    .ex-t.empty:not(.on) button { color: var(--mut); }

    .ex-bar { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 8px; padding: 12px 20px; }
    .ex-by { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; flex-basis: 100%; }
    .ex-by select { height: 30px; border-radius: 15px; padding: 0 8px 0 10px; }
    .ex-by select.on { background: var(--tint); border-color: var(--acc); font-weight: 600; }
    .ex-by .ex-link { margin-left: 4px; }
    .ex-vs { flex-basis: 100%; margin: 0; color: var(--mut); } .ex-r .ex-how { color: var(--warn); }
    .ex-age { margin-left: auto; color: var(--mut); }
    .ex-bar h3 { margin: 0 8px 0 0; font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 60px; }
    .ex-bar .ex-find { flex: 1; min-width: 130px; }
    .ex-r { display: grid; grid-template-columns: 15px minmax(0, 5fr) minmax(0, 2fr) minmax(0, 4fr) 92px; gap: 14px; align-items: center; padding: 7px 20px; cursor: pointer; border-top: 1px solid var(--line); }
    .ex-r > * { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ex-r.two { grid-template-columns: 15px minmax(0, 5fr) minmax(0, 2fr) minmax(0, 3fr) 92px; }
    .ex-r.pr { grid-template-columns: 15px 40px minmax(0, 5fr) minmax(0, 2fr) minmax(0, 2fr) 92px; }
    .ex-r.pr i { display: flex; align-items: center; justify-content: center; height: 40px; border-radius: 6px; } .ex-r.pr:not(.head) i { box-shadow: inset 0 0 0 1px var(--line); }
    .ex-r.pr img { max-width: 100%; max-height: 40px; border-radius: 6px; background: #fff; } .ex-r.pr.head i { height: 0; }
    .ex-bar .ex-side { margin: 0; width: 210px; }
    .ex-r:hover { background: var(--bg2); }
    .ex-r small { display: block; font-size: 12px; line-height: 16px; color: var(--mut); overflow: hidden; text-overflow: ellipsis; }
    .ex-r > span { color: var(--mut); }
    .ex-r > span:last-child { text-align: right; }
    .ex-r.head { border-top: 0; padding: 6px 20px; font-size: 12px; color: var(--mut); position: sticky; top: 0; background: var(--bg); box-shadow: 0 1px 0 var(--line); z-index: 1; }
    .ex-r.head + .ex-r { border-top-color: transparent; }
    .ex-r.head:hover { background: var(--bg); }
    .ex-none { padding: 44px 30px; text-align: center; color: var(--mut); }

    .ex-file { border-left: 1px solid var(--line); }
    .ex-file > h3 { margin: 0; padding: 18px 18px 10px; font-size: 15px; font-weight: 600; }
    .ex-file .ex-scroll { padding: 0 18px; }
    .ex-file .none { color: var(--mut); margin: 0; }
    .ex-g { padding: 0 0 16px; margin: 0 0 14px; border-bottom: 1px solid var(--line); }
    .ex-g:last-child { border-bottom: 0; }
    .ex-g header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .ex-g h4 { margin: 0; font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
    .ex-g h5 { margin: 10px 0 3px; font-size: 12px; font-weight: 400; color: var(--mut); }
    .ex-g ul { list-style: none; margin: 0; padding: 0; }
    .ex-g li { display: flex; align-items: center; gap: 6px; }
    .ex-g li > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ex-g label { display: flex; align-items: baseline; gap: 8px; padding: 3px 0; cursor: pointer; }
    .ex-g label input { position: relative; top: 2px; }
    .ex-g label span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .ex-g label small, .ex-g p { font-size: 12px; line-height: 17px; color: var(--mut); }
    .ex-g p { margin: 0 0 6px 23px; }
    .ex-g p.set { margin: 4px 0 0; }
    .ex-g select { width: 100%; max-width: none; height: 28px; margin-top: 6px; color: var(--mut); }
    .ex-end { flex: none; padding: 12px 18px 16px; border-top: 1px solid var(--line); }
    .ex-end p { margin: 0 0 10px; overflow-wrap: anywhere; white-space: pre-line; }
    .ex-end p:empty { display: none; }
    .ex-end small { display: block; margin: 2px 0 12px; font-size: 12px; line-height: 17px; color: var(--mut); }
    .ex-o { display: flex; align-items: baseline; gap: 9px; padding: 3px 0; cursor: pointer; } .ex-o input { flex: none; position: relative; top: 2px; } .ex-o small { margin: 0; } .ex-o[hidden] { display: none; }
    .ex-end p.bad { color: var(--bad); }
    .ex-end div { display: flex; gap: 8px; }
    .ex-end .btn { height: 34px; }
    .ex-end .primary { flex: 1; }
    @media (max-width: 1080px) { .ex-main { grid-template-columns: 200px minmax(0, 1fr) 290px; } .ex-r { grid-template-columns: 15px minmax(0, 1fr) 84px; } .ex-r.two { grid-template-columns: 15px minmax(0, 3fr) minmax(0, 2fr) 84px; } .ex-r > :nth-child(3), .ex-r:not(.two) > :nth-child(4) { display: none; }
      .ex-main.duo { grid-template-columns: minmax(0, 1fr) 290px; } .ex-r.pr { grid-template-columns: 15px 40px minmax(0, 1fr) 84px; } .ex-r.pr > :nth-child(3) { display: block; } .ex-r.pr > :nth-child(5) { display: none; } }

    .ex-done h2 { font-size: 14px; }
    .ex-done p { margin: 0 0 8px; overflow-wrap: anywhere; }
    .ex-done p:last-child { margin: 0; }
    .ex-done a { color: var(--acc); }
  `;

  /* ==================== metadata ==================== */
  function metadata(getCtx, signal, addStyle, swap) {
    let box = null, els = {}, back = null, work = null, apps = {};
    let types = [], data = new Map(), counts = new Map(), view = "", q = "", tq = "", grp = "", kind = "", side = "", days = 0, shown = 0, rows = [], problem = "", making = false, scan = null, later = 0, stale = false;
    // Another BM to compare with, by the list this browser made there: { host, name, at, list, how }.
    let vs = null, those = [];
    // What's ticked, by type. whole: everything it has when the file is made.
    const picked = new Map();
    const typeOf = (id) => types.find((t) => t.id === id);
    const pickOf = (id) => picked.get(id) || { ids: new Set(), off: new Set(), more: new Set(), whole: false };

    /* ---------- reading ---------- */
    async function readTypes(go) {
      const get = async (item, name, custom) => {
        const url = menuUrl(item) || (apps.admin ? apps.admin + name : "");
        if (!url) throw Object.assign(new Error("menu"), { status: 403 });
        return all(await page(url, null, go), L.part("types.link")).map((a) => ({ id: a.textContent.trim(), uuid: new URL(a.getAttribute("href"), location.href).searchParams.get("ObjectTypeDefinitionUUID"), custom }))
          .filter((t, i, list) => t.id && t.uuid && list.findIndex((x) => x.id === t.id) === i);
      };
      const got = await Promise.allSettled([get("studio_custom_obj", "ViewCustomObjectTypeList-Start", true), get("studio_system_obj", "ViewSystemObjectTypeList-Start", false)]);
      if (go.aborted) return [];
      const list = got.flatMap((r) => r.value || []);
      if (!list.length) throw (got.find((r) => r.reason) || {}).reason || said("BM's list of object types looks different here. You can repair this in the extension: Fix, When BM changes.");
      return list.sort((a, b) => b.custom - a.custom || a.id.localeCompare(b.id));
    }
    const base = (t) => DATA + (t.custom ? "custom" : "system") + "_object_definitions/" + enc(t.id) + "/";
    async function pages(path, go, what) {
      let out = [];
      for (;;) {
        const r = await L.api(path + "&count=1000&start=" + out.length + "&select=" + (what || "(**)"), null, go), got = r.data || [];
        out = out.concat(got);
        if (!got.length || out.length >= (r.total || 0)) return out;
      }
    }
    const readDefs = (t, go, what) => pages(base(t) + "attribute_definitions?", go, what);
    // How many attributes each type has. Without that, everything is read again.
    const readCounts = (go) => L.api(DATA + "system_object_definitions?count=500&select=" + enc("(total,data.(object_type,attribute_definition_count))"), null, go).then((r) => r.data, () => []);
    // The API also lists groups that BM neither shows nor exports. Its own page
    // has the real ones. null: that page can't be read.
    async function shownGroups(t, go) {
      try {
        const d = await page(apps.admin + "ViewObjectTypeScopeList-Start?PageSize=All&ObjectTypeDefinitionUUID=" + enc(t.uuid), null, go);
        const ids = [...new Set(all(d, L.part("groups.id")).map((e) => e.value).filter(Boolean))];
        return ids.length || X.orderIn((d.querySelector(L.part("type.title")) || {}).textContent) === t.id ? ids : null;
      } catch (e) { if (go && go.aborted) throw e; return null; }
    }
    async function readGroups(t, go) {
      const [groups, ids] = await Promise.all([pages(base(t) + "attribute_groups?expand=definition", go), shownGroups(t, go)]);
      return X.realGroups(groups, ids);
    }
    async function readHead(t, go) {
      if (!t.custom) return null;
      const f = {};
      all(await page(apps.admin + "ViewCustomObjectType-Edit?ObjectTypeDefinitionUUID=" + enc(t.uuid), null, go), '[name^="ObjectTypeForm_"]').forEach((e) => { if (!/^(radio|checkbox)$/.test(e.type) || e.checked) f[e.name.slice(15)] = e.value; });
      return X.header(f);
    }
    // Kept while the panel is open: { list, defs, groups, problem }. at: when the
    // list was asked for. read: by this panel, not taken from the memory.
    const known = (t) => { if (!data.has(t.id)) data.set(t.id, {}); return data.get(t.id); };
    function put(d, defs, at) {
      const was = d.list && JSON.stringify(d.list);
      d.list = defs.filter((x) => !x.system && !x.key).map(X.attribute).filter(Boolean).sort((a, b) => b.at - a.at || a.id.localeCompare(b.id)); d.at = at; d.read = true;
      if (was && was !== JSON.stringify(d.list)) soon(true);
    }
    // For the list of all types: what's still in memory, or only what a list shows.
    const SHORT = enc("(total,data.(id,display_name,value_type,multi_value_type,system,key,last_modified))");
    function needList(t) {
      const d = known(t), at = Date.now();
      if (d.list) return Promise.resolve();
      return d.askList = d.askList || d.askAll || readDefs(t, work.signal, SHORT).then((defs) => { if (!d.list) put(d, defs, at); }, (e) => { if (!d.list) { d.problem = why(e); d.list = []; } });
    }
    // For a type that's opened or ticked: everything, and from BM.
    function needAll(t) {
      const d = known(t), at = Date.now(); let bad = null;
      return d.askAll = d.askAll || Promise.all([
        readDefs(t, work.signal).then((defs) => { d.defs = defs; put(d, defs, at); }, (e) => { bad = e; d.defs = []; d.list = d.list || []; }),
        readGroups(t, work.signal).then((g) => { d.groups = g; }, (e) => { bad = bad || e; d.groups = []; })
      ]).then(() => { d.problem = bad ? why(bad) : ""; });
    }
    // Into the browser's memory, for the next time.
    const KEPT = () => "sfccTypes|" + getCtx().host;
    async function remember() {
      const more = {};
      types.forEach((t) => { const d = data.get(t.id), n = counts.get(t.id); if (d && d.read && !d.problem && n) more[t.id] = { at: d.at, n, u: t.uuid, list: d.list }; });
      if (scan && scan.n >= scan.of) more[X.READ] = { at: Date.now(), ids: types.map((t) => t.id) };
      if (Object.keys(more).length) L.mem.set(KEPT(), X.together(await L.mem.get(KEPT()), more));
    }
    const soon = (list) => { if (list) stale = true; if (!later) later = setTimeout(() => { const l = stale; later = 0; stale = false; if (!box) return; if (l && view === EVERY) drawList(true); marks(); }, 150); };
    function scanAll() {
      if (scan) return;
      const todo = types.filter((t) => !known(t).list), me = scan = { n: types.length - todo.length, of: types.length };
      todo.forEach((t) => needList(t).then(() => { if (scan !== me) return; me.n++; soon(true); if (me.n % 24 === 0 || me.n === me.of) remember(); }));
    }
    // How old the oldest part of the list of all types is, in minutes.
    function age() {
      const at = scan && scan.n >= scan.of ? types.map((t) => known(t).at).filter(Boolean) : [];
      return at.length ? Math.floor((Date.now() - Math.min(...at)) / 60e3) : 0;
    }

    /* ---------- another BM ---------- */
    async function readThose() {
      const kept = await L.mem.all(null), doms = getCtx().settings.domains || {}, mine = "sfccTypes|"; if (!box) return;
      those = Object.keys(kept).filter((k) => k.startsWith(mine) && k !== KEPT() && kept[k]).map((k) => { const host = k.slice(mine.length), l = kept[k]; return { host, list: l, at: Math.min(...Object.values(l).filter((x) => Array.isArray(x.list)).map((x) => x.at)), name: doms[host] && doms[host].label || L.envShort(host) || host.split(".")[0] }; }).filter((x) => isFinite(x.at));
      const o = (v, n) => { const e = h("option", "", n); e.value = v; return e; };
      els.vs.replaceChildren(o("", "Compare with another BM"), ...those.map((x) => o(x.host, "Missing or different on " + x.name)));
      if (!those.length) { const e = o("-", "Open Export there first, then here again"); e.disabled = true; els.vs.append(e); }
    }
    function compare(host) { const x = those.find((y) => y.host === host); vs = x ? Object.assign({ how: X.against(x.list) }, x) : null; drawList(); }
    const HOW = { gone: "Not there", type: "Its object type isn't there" };
    const howOf = (r) => { const w = vs.how(r.t, r.a); return w === "kind" ? "There it's " + (((vs.list[r.t.id].list.find((x) => x.id === r.a.id) || {}).type || "").toLowerCase() || "of another kind") : HOW[w] || ""; };
    function noteOf() {
      const all = view === EVERY ? types : types.filter((t) => t.id === view), lists = new Map(all.filter((t) => known(t).list).map((t) => [t.id, known(t).list]));
      const only = X.onlyThere(vs.list, lists), not = all.filter((t) => (known(t).list || []).length && vs.how(t, { id: "" }) === "?").map((t) => t.id);
      const p = h("p", "ex-vs", "Compared by ID and kind of value with what " + vs.name + " had " + (Math.floor((Date.now() - vs.at) / 60e3) < 1 ? "just now" : L.relText(vs.at, Date.now())) + ".");
      if (only.length) { const s = h("span", "", " Only there: " + only.slice(0, 4).join(", ") + (only.length > 4 ? " and " + (only.length - 4) + " more." : ".")); s.title = only.slice(0, 60).join("\n"); p.append(s); }
      if (not.length) { const s = h("span", "", " Not read there: " + not.slice(0, 4).join(", ") + (not.length > 4 ? " and " + (not.length - 4) + " more." : ".")); s.title = not.join("\n"); p.append(s); }
      return p;
    }

    /* ---------- ticking ---------- */
    function change(t, fn) {
      const p = pickOf(t.id); fn(p);
      if (p.ids.size || p.more.size || p.whole) picked.set(t.id, p); else picked.delete(t.id);
      tell(""); const mine = box;
      needAll(t).then(() => { if (box === mine) { fill(t); soon(); } });
    }
    // A whole type stands for all its attributes, also in the list.
    function fill(t) { const p = picked.get(t.id), d = known(t); if (p && p.whole && d.list) p.ids = new Set(d.list.map((a) => a.id)); }
    const set = (t, ids, on) => change(t, (p) => { ids.forEach((i) => { if (on) p.ids.add(i); else p.ids.delete(i); }); if (!on) { p.whole = false; if (!p.ids.size) p.more.clear(); } });
    const tick = (t, ids, on) => { set(t, ids, on); marks(); };
    const tickType = (t, on) => { change(t, (p) => { p.whole = on; p.off.clear(); p.more.clear(); if (!on) p.ids.clear(); }); fill(t); marks(); };
    const inFile = (t, groups, ids) => { const p = pickOf(t.id), own = X.groupsOf(groups, ids); return groups.filter((g) => !p.off.has(g.id) && (p.whole || p.more.has(g.id) || own.includes(g))); };

    /* ---------- the list ---------- */
    const date = (at) => { if (!at) return ""; const d = new Date(at), now = new Date(); return d.toDateString() === now.toDateString() ? "Today" : d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }); };
    const rowsNow = () => { const l = rowsHere(); return vs ? l.filter((r) => { const w = vs.how(r.t, r.a); return w && w !== "?"; }) : l; };
    function rowsHere() {
      const f = { q, kind, since: days ? Date.now() - days * DAY : 0 };
      if (view === EVERY) return X.filter(inView(), Object.assign(f, { side })).sort((x, y) => y.a.at - x.a.at);
      const t = typeOf(view), gs = t && known(t).groups || [], ids = (list) => new Set(list.flatMap(X.members).map((m) => m.id));
      if (grp === NONE) f.not = ids(gs); else if (grp && gs.some((x) => x.id === grp)) f.ids = ids(gs.filter((x) => x.id === grp));
      return X.filter(inView(), f);
    }
    const inView = () => (view === EVERY ? types : types.filter((t) => t.id === view)).flatMap((t) => (known(t).list || []).map((a) => ({ t, a })));
    // "all", "custom" or "system" object types, on the left and in the list of all.
    function sideOf(v) {
      side = v; const t = typeOf(view);
      if (t && v && t.custom !== (v === "custom")) { go(EVERY); return; }
      drawTypes(); drawList();
    }
    const clear = () => { q = els.find.value = grp = kind = els.vs.value = ""; days = 0; vs = null; drawList(); els.find.focus(); };
    function row({ t, a }) {
      const e = h("label", "ex-r" + (view === EVERY ? " two" : "")), c = h("input"), n = h("div"); c.type = "checkbox"; c.dataset.t = t.id; c.dataset.a = a.id;
      n.append(a.name || a.id); if (a.name && a.name !== a.id) n.append(h("small", "", a.id)); if (vs) n.append(h("small", "ex-how", howOf({ t, a }))); n.title = (a.name || a.id) + "\n" + a.id;
      const mine = view === EVERY ? [] : (known(t).groups || []).filter((g) => X.members(g).some((m) => m.id === a.id)).map((g) => X.first(g.display_name) || g.id), last = h("span", "", view === EVERY ? t.id : mine.length > 1 ? mine[0] + " and " + (mine.length - 1) + " more" : mine[0] || (known(t).groups ? "No group" : ""));
      if (mine.length > 1) last.title = mine.join("\n");
      const w = h("span", "", date(a.at)); if (a.at) w.title = new Date(a.at).toLocaleString();
      c.addEventListener("change", () => tick(t, [a.id], c.checked));
      e.append(c, n, h("span", "", a.type), last, w); return e;
    }
    function more() {
      const l = els.list;
      while (shown < rows.length && l.scrollTop + l.clientHeight > l.scrollHeight - 600) { l.append(...rows.slice(shown, shown + PART).map(row)); shown += PART; marks(true); }
    }
    function drawList(stay) {
      const at = stay ? els.list.scrollTop : 0, t = typeOf(view), d = t && known(t), every = view === EVERY, f = focusKey();
      els.name.textContent = every ? "All " + (side ? side + " " : "") + "object types" : t ? t.id : "";
      els.bar.hidden = !every && !t;
      els.days.value = String(days);
      const kinds = X.kinds(X.filter(inView(), { side: every ? side : "" }));
      if (kind && !kinds.includes(kind)) kinds.push(kind);
      els.kind.hidden = kinds.length < 2;
      els.kind.replaceChildren(...["", ...kinds].map((k) => { const o = h("option", "", k || "Any kind"); o.value = k; o.selected = k === kind; return o; }));
      const oldNote = els.bar.querySelector(".ex-vs"); if (oldNote) oldNote.remove(); if (vs) els.bar.append(noteOf());
      [[els.group, grp], [els.kind, kind], [els.days, days], [els.vs, vs]].forEach(([e, on]) => e.classList.toggle("on", !!on));
      els.clear.hidden = !grp && !kind && !days && !vs;
      els.group.hidden = every || !d || !(d.groups || []).length;
      if (!els.group.hidden) { els.group.replaceChildren(...[["", "All groups"], ...d.groups.map((g) => [g.id, X.first(g.display_name) || g.id]), [NONE, "In no group"]].map(([v, n]) => { const o = h("option", "", n); o.value = v; o.selected = v === grp; return o; })); }
      rows = rowsNow(); shown = 0; els.list.replaceChildren();
      const none = (text) => els.list.append(h("p", "ex-none", text));
      if (problem) { none(problem); return; }
      if (!types.length) { none("Reading BM's object types…"); return; }
      if (d && d.problem) { none(d.problem); return; }
      const reading = every ? scan && scan.n < scan.of : d && !d.list, old = every ? age() : 0;
      els.age.hidden = !old; els.age.firstChild.textContent = "Read " + many(old, "minute") + " ago. ";
      if (rows.length) {
        const head = h("label", "ex-r head" + (every ? " two" : "")), c = els.every = h("input"); c.type = "checkbox";
        c.addEventListener("change", () => { const on = c.checked, by = new Map(); rows.forEach((r) => by.set(r.t, (by.get(r.t) || []).concat(r.a.id))); by.forEach((ids, x) => set(x, ids, on)); marks(); });
        head.append(c, h("div", "", (rows.length > 1 ? "All " : "") + many(rows.length, "attribute") + (vs ? " missing or different there" : q || grp || kind || days ? " found" : "") + (every && reading ? " so far, " + scan.n + " of " + scan.of + " object types read" : "")), h("span", "", "Kind"), h("span", "", every ? "Object type" : "Group"), h("span", "", "Changed"));
        els.list.append(head); els.list.append(...rows.slice(0, PART).map(row)); shown = PART;
        els.list.scrollTop = at; more();
      } else if (!reading && vs && !q && !grp && !kind && !days) none("Nothing is missing on " + vs.name + (every ? "." : ", as far as " + view + " goes."));
      else if (!reading && (q || grp || kind || days || vs)) { none("No attribute fits."); els.list.lastChild.append(h("br"), button("Clear the filters", "ex-link", clear)); }
      else none(every && reading ? "Reading " + scan.of + " object types… " + scan.n + " done" : reading ? "Reading…" : every ? side === "custom" && !types.some((x) => x.custom) ? "This BM has no custom object types." : "No attributes of your own yet." : t && !t.custom ? "Only BM's own attributes here. Every BM has them, so there's nothing to take along" + ((d.groups || []).length ? " but the groups: tick " + t.id + " on the left." : ".") : "No attributes yet.");
      marks(true); focusOn(f);
    }
    function drawTypes() {
      const f = focusKey(), w = tq.toLowerCase(), out = [];
      const line = (t) => {
        const e = h("div", "ex-t" + (view === t.id ? " on" : "")), c = h("input"), b = button("", "", () => go(t.id)); e.dataset.type = t.id; c.type = "checkbox"; c.dataset.whole = t.id; c.dataset.k = "w:" + t.id; c.ariaLabel = "All of " + t.id; c.title = "Everything your team added to " + t.id;
        c.addEventListener("change", () => tickType(t, c.checked));
        b.append(h("span", "", t.id), h("span")); b.dataset.k = "t:" + t.id; b.title = t.id; b.dataset.n = t.id; if (view === t.id) b.setAttribute("aria-current", "true");
        e.append(c, b); return e;
      };
      if (types.length && !w) { const e = h("div", "ex-t wide" + (view === EVERY ? " on" : "")), b = button("", "", () => go(EVERY)); b.append(h("span", "", "All" + (side ? " of these" : " object types"))); b.dataset.k = "t:" + EVERY; b.title = "The attributes of all " + (side ? side + " " : "") + "object types, last changed first"; e.append(b); out.push(e); }
      [["Custom object types", true], ["System object types", false]].forEach(([name, custom]) => { if (side && custom !== (side === "custom")) return; const l = types.filter((t) => t.custom === custom && t.id.toLowerCase().includes(w)); if (l.length) out.push(...(side ? [] : [h("h3", "", name)]), ...l.map(line)); });
      if (types.length && !out.some((e) => e.dataset.type)) out.push(h("p", "ex-none", w ? "No object type fits." : "None on this BM."));
      all(els.side, "button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === side)));
      els.types.replaceChildren(...out); marks(true); focusOn(f);
    }
    // The ticks, wherever they show.
    function marks(quiet) {
      if (!box) return;
      all(els.list, "input[data-a]").forEach((c) => { c.checked = pickOf(c.dataset.t).ids.has(c.dataset.a); });
      all(els.types, "input[data-whole]").forEach((c) => {
        const p = picked.get(c.dataset.whole), t = typeOf(c.dataset.whole), n = p ? p.ids.size : 0, d = known(t);
        c.checked = !!p && (p.whole || !!d.list && n > 0 && n === d.list.length); c.indeterminate = !!p && !c.checked;
        c.nextSibling.lastChild.textContent = n ? String(n) : "";
        c.parentNode.classList.toggle("empty", !!d.list && !d.list.length);
      });
      if (els.every && rows.length) { const n = rows.filter((r) => pickOf(r.t.id).ids.has(r.a.id)).length; els.every.checked = n === rows.length; els.every.indeterminate = n > 0 && n < rows.length; }
      if (!quiet) drawFile();
    }
    function go(id) {
      view = id; grp = kind = ""; q = els.find.value = ""; days = 0;
      if (id === EVERY) scanAll();
      drawTypes(); drawList();
      const mine = box, t = typeOf(id);
      if (id !== EVERY && t) needAll(t).then(() => { if (box === mine && view === id) drawList(true); });
    }

    /* ---------- what's in the file ---------- */
    function drawFile() {
      const f = focusKey(), at = els.file.scrollTop, out = [];
      picked.forEach((p, id) => {
        const t = typeOf(id), d = t && known(t), s = h("section", "ex-g"), top = h("header");
        if (!t) return;
        const drop = cross("Leave out " + id, () => { picked.delete(id); tell(""); marks(); }); drop.dataset.k = "d:" + id;
        top.append(h("h4", "", id), drop); s.append(top); out.push(s);
        if (d.problem) { s.append(h("p", "set", d.problem)); return; }
        if (!d.groups || !d.defs) { s.append(h("p", "set", "Reading…")); return; }
        const list = d.list.filter((a) => p.ids.has(a.id));
        if (list.length) {
          s.append(h("h5", "", p.whole && list.length > 1 ? "All " + many(list.length, "attribute") : many(list.length, "attribute"))); const ul = h("ul"), max = p.open || list.length <= 8 ? list.length : 6;
          list.slice(0, max).forEach((a) => { const li = h("li"), n = h("span", "", a.id), x = cross("Leave out " + a.id, () => tick(t, [a.id], false)); n.title = a.name; x.dataset.k = "a:" + id + ":" + a.id; li.append(n, x); ul.append(li); });
          s.append(ul); if (max < list.length) s.append(button("Show " + (list.length - max) + " more", "ex-link", () => { p.open = true; drawFile(); }));
        }
        // A custom type's key always comes along.
        const there = new Set([...p.ids, ...d.defs.filter((x) => x.key).map((x) => x.id)]), own = X.groupsOf(d.groups, p.ids), offer = d.groups.filter((g) => p.whole || p.more.has(g.id) || own.includes(g)), others = d.groups.filter((g) => !offer.includes(g));
        if (offer.length) s.append(h("h5", "", "Attribute groups, each complete"));
        offer.forEach((g) => {
          const l = h("label"), c = h("input"), n = h("span", "", X.first(g.display_name) || g.id), on = !p.off.has(g.id), gone = on ? X.absent(g, there) : []; c.type = "checkbox"; c.checked = on; c.dataset.k = "g:" + id + ":" + g.id; n.title = g.id;
          c.addEventListener("change", () => { if (c.checked) p.off.delete(g.id); else p.off.add(g.id); tell(""); drawFile(); });
          l.append(c, n, h("small", "", many(X.members(g).length, "attribute"))); s.append(l);
          if (gone.length) { const note = h("p", "", (gone.length === 1 ? gone[0] + " isn't" : gone.length + " of these aren't") + " in the file. The other BM must have " + (gone.length === 1 ? "it" : "them") + " already, or "); const b = button(gone.length === 1 ? "add it" : "add them", "ex-link", () => tick(t, gone, true)); b.dataset.k = "m:" + id + ":" + g.id; if (gone.length > 1) note.title = gone.join("\n"); note.append(b, "."); s.append(note); }
        });
        if (list.length && !own.length && d.groups.length) s.append(h("p", "set", (list.length === 1 ? "It's" : "They're") + " in no group, so BM's screens won't show " + (list.length === 1 ? "it." : "them.")));
        if (others.length) { const sel = h("select"); sel.ariaLabel = "Add another group of " + id; sel.dataset.k = "o:" + id; sel.append(h("option", "", "Add another group…"), ...others.map((g) => { const o = h("option", "", X.first(g.display_name) || g.id); o.value = g.id; return o; })); sel.addEventListener("change", () => { change(t, (x) => { x.more.add(sel.value); x.off.delete(sel.value); }); marks(); }); s.append(sel); }
        if (t.custom) s.append(h("p", "set", "The object type itself comes along, with its key and settings. Its objects don't."));
      });
      els.file.replaceChildren(...(out.length ? out : [h("p", "none", "Tick attributes, or a whole object type on the left. The attribute groups they're in come along.")]));
      els.file.scrollTop = at; els.get.disabled = els.copy.disabled = !out.length || making; focusOn(f);
    }
    // Everything ticked, read from BM again.
    async function make(go) {
      const lost = [], parts = await Promise.all([...picked].map(async ([id, p]) => {
        const t = typeOf(id), [defs, groups, head] = await Promise.all([readDefs(t, go), readGroups(t, go), readHead(t, go)]);
        if (t.custom && !head) throw said("Couldn't read the settings of " + id + ", so there's no file.");
        const own = defs.filter((d) => !d.system && !d.key && (p.whole || p.ids.has(d.id)));
        p.ids.forEach((i) => { if (!own.some((d) => d.id === i)) lost.push(i); });
        const attributes = await Promise.all(own.map(async (d) => X.hasValues(d) ? Object.assign({}, d, { value_definitions: (await L.api(base(t) + "attribute_definitions/" + enc(d.id) + "?expand=value&select=(**)", null, go)).value_definitions || [] }) : d));
        return { id, head, key: defs.find((d) => d.key), attributes, groups: inFile(t, groups, new Set(own.map((d) => d.id))) };
      }));
      return { xml: X.metadata(parts), lost, n: parts.reduce((n, x) => n + x.attributes.length, 0), g: parts.reduce((n, x) => n + x.groups.length, 0) };
    }
    async function run(how) {
      if (making || !picked.size) return;
      making = true; els.get.disabled = els.copy.disabled = true; tell("Reading the latest from BM…");
      const mine = box, name = X.metaName([...picked.keys()], Date.now());
      try {
        const got = make(work.signal);
        // Asked for within the click, or the browser won't allow it. If BM is
        // the problem, that's what to say, so its answer comes first.
        const copied = how === "copy" ? navigator.clipboard.write([new ClipboardItem({ "text/plain": got.then((r) => new Blob([r.xml], { type: "text/plain" })) })]).then(() => null, (e) => e) : null;
        const r = await got, no = await copied;
        if (no) await navigator.clipboard.writeText(r.xml).catch(() => { throw no; });
        if (box !== mine) return;
        if (how !== "copy") save(r.xml, name, els.end);
        const what = [r.n && many(r.n, "attribute"), r.g && many(r.g, "group")].filter(Boolean).join(" and ") || "the object type";
        tell((how === "copy" ? "Copied: " : "Saved as " + name + ": ") + what + "." + (r.lost.length ? " No longer in BM: " + r.lost.join(", ") + "." : "") + (how === "copy" ? "" : " Import it under Administration, Site Development, Import & Export."));
      } catch (e) {
        if (box !== mine || work.signal.aborted) return;
        const m = /^(values of|group) (.+)$/.exec(e.message || "");
        tell(m ? "Couldn't read all of " + m[2] + ", and half of it would overwrite the rest on the other BM. So there's no file. Try again." : e.name === "NotAllowedError" ? "The browser didn't allow copying. Download the file instead." : why(e), true);
      } finally { making = false; if (box === mine) drawFile(); }
    }
    function tell(text, bad) { if (!box) return; els.say.textContent = text; els.say.className = bad ? "bad" : ""; }

    /* ---------- opening and closing ---------- */
    // Drawing again mustn't take the keyboard's place away.
    const focusKey = () => { const a = getCtx().ui.root.activeElement; return a && a.dataset ? a.dataset.k || "" : ""; };
    const focusOn = (k) => { if (!k) return; const e = all(box, "[data-k]").find((x) => x.dataset.k === k); if (e && e !== getCtx().ui.root.activeElement) e.focus({ preventScroll: true }); };
    function build() {
      const ui = getCtx().ui; addStyle();
      box = h("div", "ex"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.ariaLabel = "Export metadata";
      const main = h("div", "ex-main"), left = h("nav", "ex-types"), mid = h("section"), right = h("aside", "ex-file");
      const [tf, ti] = finder("Find an object type", (v) => { tq = v; drawTypes(); }), [af, ai] = finder("Find by name or ID", (v) => { q = v; drawList(); });
      left.ariaLabel = "Object types"; els = { types: h("div", "ex-scroll"), list: h("div", "ex-scroll"), file: h("div", "ex-scroll"), typeFind: ti, find: ai, name: h("h3"), bar: h("div", "ex-bar"), group: h("select"), kind: h("select"), days: h("select"), side: h("div", "ex-side"), say: h("p"), end: h("div", "ex-end") };
      els.side.setAttribute("role", "group"); els.side.ariaLabel = "Which object types";
      [["", "All"], ["system", "System"], ["custom", "Custom"]].forEach(([v, n]) => { const b = button(n, "", () => sideOf(v)); b.dataset.v = v; b.dataset.k = "s:" + v; els.side.append(b); });
      els.kind.ariaLabel = "Kind of value"; els.kind.addEventListener("change", () => { kind = els.kind.value; drawList(); });
      els.clear = button("Clear", "ex-link", clear);
      left.append(els.side, tf, els.types);
      els.group.ariaLabel = "Group"; els.group.addEventListener("change", () => { grp = els.group.value; drawList(); });
      els.days.ariaLabel = "Changed"; [[0, "Changed any time"], [1, "Changed in the last day"], [7, "Changed in 7 days"], [30, "Changed in 30 days"], [90, "Changed in 90 days"], [365, "Changed in 12 months"]].forEach(([v, n]) => { const o = h("option", "", n); o.value = v; els.days.append(o); });
      els.days.addEventListener("change", () => { days = +els.days.value; drawList(); });
      els.vs = h("select"); els.vs.ariaLabel = "Compare with another BM"; els.vs.append(h("option", "", "Compare with another BM")); els.vs.addEventListener("change", () => compare(els.vs.value));
      els.age = h("span", "ex-age"); els.age.hidden = true; const again = button("Read again", "ex-link", () => load(true)); again.dataset.k = "again"; again.title = "Someone else may have changed attributes since"; els.age.append("", again);
      const by = h("div", "ex-by"); by.append(els.group, els.kind, els.days, els.vs, els.clear, els.age);
      els.bar.append(els.name, af, by); els.list.addEventListener("scroll", more, { passive: true });
      mid.append(els.bar, els.list);
      els.say.setAttribute("role", "status");
      els.get = button("Download XML", "btn primary", () => run("file")); els.copy = button("Copy", "btn", () => run("copy")); els.get.dataset.k = "get"; els.copy.dataset.k = "copy";
      const two = h("div"); two.append(els.get, els.copy); els.end.append(els.say, two);
      right.append(h("h3", "", "In the file"), els.file, els.end);
      main.append(left, mid, right); box.append(topBar("metadata", close, swap), main);
      trap(box, (e) => { if (e.target === els.find && els.find.value) { q = els.find.value = ""; drawList(); } else if (e.target === els.typeFind && els.typeFind.value) { tq = els.typeFind.value = ""; drawTypes(); } else close(); });
      ui.layer.append(box); ui.dock.style.visibility = "hidden";
    }
    // The type this screen is about.
    function here() {
      if (!/ObjectType/.test(L.bmPath(location.pathname).screen)) return null;
      const id = new URLSearchParams(location.search).get("ObjectTypeDefinitionUUID"), name = X.orderIn((document.querySelector(L.part("type.title")) || {}).textContent);
      return types.find((t) => id && t.uuid === id) || typeOf(name) || null;
    }
    // find: an attribute to look for right away.
    async function open(find) {
      if (box) return;
      back = document.activeElement; work = new AbortController(); apps = L.bases(); types = []; data = new Map(); scan = null; vs = null; those = []; view = q = tq = grp = kind = side = problem = ""; days = 0;
      build(); drawList(); drawFile(); els.typeFind.focus(); readThose();
      if (!await load()) return;
      const t = find ? null : here(); go(t ? t.id : EVERY); drawFile();
      if (find) { q = els.find.value = find; drawList(); els.find.focus(); }
      if (t) { els.find.focus(); const on = all(els.types, "[aria-current]")[0]; if (on) on.scrollIntoView({ block: "center" }); }
    }
    // The object types, and what's still known about them. fresh: nothing is, and
    // the list that's open stays open.
    async function load(fresh) {
      const mine = box, go = work.signal;
      try {
        const [list, n, kept] = await Promise.all([readTypes(go), readCounts(go), fresh ? null : L.mem.get(KEPT())]); if (box !== mine) return false;
        types = list; data = new Map(); scan = null; counts = X.marks(n, types);
        X.usable(kept, Date.now(), counts).forEach((k, id) => { data.set(id, { list: k.list, at: k.at }); });
        [...picked.keys()].forEach((id) => { const t = typeOf(id); if (t) needAll(t).then(() => { if (box === mine) { fill(t); marks(); } }); else picked.delete(id); });
        if (fresh) { if (view === EVERY || !typeOf(view)) { view = EVERY; scanAll(); } drawTypes(); drawList(); drawFile(); els.find.focus(); }
        return true;
      } catch (e) { if (box !== mine || go.aborted) return false; if (fresh) tell(why(e), true); else { problem = why(e); drawList(); } return false; }
    }
    // Called on the screens where attributes are changed: read them again next time.
    async function touched() {
      const at = Date.now(), here = new URLSearchParams(location.search).get("ObjectTypeDefinitionUUID"), ids = here ? [here] : [...new Set(all(document, 'a[href*="ObjectTypeDefinitionUUID="]').map((a) => new URL(a.href, location.href).searchParams.get("ObjectTypeDefinitionUUID")))];
      L.mem.set(KEPT(), X.touched(await L.mem.get(KEPT()), ids.length === 1 ? ids[0] : "", at));
    }
    // An import runs on after its page: for ten minutes nothing that's read is kept.
    async function importing() { L.mem.set(KEPT(), X.touched(await L.mem.get(KEPT()), "", Date.now() + 10 * 60e3)); }
    function close() {
      if (!box) return;
      remember(); work.abort(); clearTimeout(later); later = 0; box.remove(); box = null; els = {}; scan = null; data = new Map(); making = false;
      getCtx().ui.dock.style.visibility = "";
      if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
    }
    return { open, close, shown: () => !!box, touched, importing };
  }

  /* ==================== products ==================== */
  const CATALOGS = "Impex/src/catalog/", MANY = 1000, LIST = 200, ZIP_SIZE = 450e6;      // BM imports files of up to 500 MB
  // BM's own catalog export, up to and with its last button, for these products
  // of one catalog. -> the IDs that BM has selected.
  async function askCatalog(catalog, ids, name, signal) {
    const strange = () => said("BM's catalog export looks different from what this knows, so nothing was exported.");
    let d = await page(menuUrl("prod-cat_impex"), null, signal);
    const send = async (fields, to) => {
      const f = all(d, "form").find((x) => /post/i.test(x.getAttribute("method") || "") && (to || /\/ViewCatalogExport\w*-Dispatch/).test(x.getAttribute("action") || ""));
      if (!f) throw strange();
      d = await page(f.getAttribute("action"), d.token ? fields.concat([["csrf_token", d.token]]) : fields, signal);
    };
    const value = (n) => { const e = all(d, '[name="' + n + '"]').pop(); if (!e) throw strange(); return [n, e.value]; };
    await send([["CatalogExport", "Export"]], /\/ViewCatalogImpex\w*-Dispatch/);
    const pick = all(d, L.part("products.catalog")), mine = pick.find((e) => { const tr = e.closest("tr"); return tr && tr.cells[0].textContent.trim() === catalog; });
    if (!mine) { if (pick.length) return []; throw strange(); }      // a catalog that BM doesn't offer this user
    await send([...["JobDescription", "JobName", "ExportDirectory"].map(value), [mine.name, mine.value], ["CategoryExportForm_ExportFile", name], ["CategoryExportForm_CsvFile", ""], ["CategoryExportForm_Filename", name.replace(/\.xml$/, "")], ["UpdateCatalog", "Export Specific Products >>"]]);
    const FILE = "CatalogProductsExportForm_ExportFile", ready = () => { if (value(FILE)[1] !== name) throw strange(); };
    ready();
    await send([value("OwningCatalogId"), ["CatalogItemType", "Product"], ["SearchType", "list"], ["WFSimpleSearch_IDList", ids.join("\n")], ["WFSimpleSearch_IDList_NewlineSeparatorOnly", "true"], ["DefaultButton", "findIDList"], ["findIDList", "Find"]]);
    const rows = () => all(d, L.part("products.pick")).map((e) => { const tr = e.closest("tr"), a = tr && tr.querySelector(L.part("products.id")); return { uuid: e.value, id: a ? a.textContent.trim() : "" }; });
    // What the list's form keeps between its pages: the file, the catalog, the page.
    const kept = () => { ready(); const n = [...new Set(all(d, "input[type=hidden]").map((e) => e.name))].filter((x) => /^(JobDescription|JobName|ExportDirectory|SearchType|CatalogProductsExportForm_\w+|PageableID|PageableName|CurrentPageNumber|PageNumberPrefix)$/.test(x)); return n.map(value); };
    const size = all(d, '[name="PageSize"]').pop();
    if (size && rows().length < ids.length) await send([...kept(), ["PageSize", size.value || "All"]]);
    const list = rows(), chosen = X.chosenProducts(ids, list);
    if (!chosen.length) return [];
    if (!d.querySelector("[name=ExportSelected]")) throw strange();
    // Never "Export Search Result": only what was asked for.
    await send([...kept(), ...list.map((r) => ["ProductUUID", r.uuid]), ...chosen.map((r) => ["SelectedProductUUID", r.uuid]), ["ExportSelected", "Export Selected Products"]]);
    if (d.querySelector("[name=ExportSelected]")) throw said("BM didn't start the export.");
    return chosen.map((r) => r.id);
  }

  // One window for as long as the page is open: what's ticked stays.
  function products(getCtx, signal, addStyle, swap) {
    let box = null, els = {}, back = null, work = null, site = "", home = "";
    let rows = [], total = 0, asked = 0, reading = false, problem = "", making = false, every = false;
    let q = "", ids = [], online = "", scope = "site", images = true, parts = true, cats = false;
    const picked = new Map();      // id -> its row; stays when the window closes
    const GET = "id,name,type.(**),online_flag,owning_catalog_id,last_modified,image.(**),image_groups.(**)", IN = ",assigned_categories.(catalog_id,category_id),primary_categories.(catalog_id,category_id)";

    /* ---------- the list ---------- */
    const row = (hit) => { const r = X.productRow(hit, site); if (r) r.small = (L.images.product(Object.assign({}, hit, { type: null }), location.origin) || {}).small || ""; if (r) r.cats = X.categoriesOf(hit, home); return r; };
    // deep: with the categories they're in.
    const search = (query, start, count, go, deep) => L.api(DATA + "product_search", { query, start, count, expand: deep ? ["images", "categories"] : ["images"], sorts: [{ field: "last_modified", sort_order: "desc" }], select: "(total,hits.(" + GET + (deep ? IN : "") + "))" }, go);
    // The catalog with this site's categories.
    async function findHome(go) {
      if (!home && site) home = (await L.api(DATA + "sites/" + enc(site) + "?select=" + enc("(site_catalog_id)"), null, go)).site_catalog_id || "";
      return home;
    }
    async function byIds(list, go, deep) {
      const parts = []; for (let i = 0; i < list.length; i += 100) parts.push(list.slice(i, i + 100));
      return (await Promise.all(parts.map((p) => search(X.productQuery({ ids: p }), 0, LIST, go, deep)))).flatMap((r) => r.hits || []).map(row).filter(Boolean);
    }
    // more: the next rows of the same list.
    async function load(more) {
      if (more && (reading || ids.length || rows.length >= total)) return;
      const me = more ? asked : ++asked, mine = box, go = work.signal;
      if (!more) { rows = []; total = 0; problem = ""; }
      reading = true; if (!more) drawList();
      try {
        if (ids.length) { const got = await byIds(ids.slice(0, MANY), go); if (me !== asked || box !== mine) return; rows = got; total = got.length; }
        else {
          if (scope === "site" && !await findHome(go)) throw said("This site has no catalog. Look in all catalogs instead.");
          const r = await search(X.productQuery({ q, catalog: scope === "site" ? home : "", online: online ? online === "on" : undefined }), rows.length, LIST, go);
          if (me !== asked || box !== mine) return;
          const had = new Set(rows.map((x) => x.id)), got = (r.hits || []).map(row).filter((x) => x && !had.has(x.id));
          rows = rows.concat(got); total = got.length ? r.total || 0 : rows.length;
          if (more) els.list.append(...got.map(line));
        }
      } catch (e) { if (me !== asked || box !== mine || go.aborted) return; if (more) total = rows.length; else problem = why(e); }
      reading = false; if (more) marks(); else drawList();
    }
    const date = (at) => { if (!at) return ""; const d = new Date(at), now = new Date(); return d.toDateString() === now.toDateString() ? "Today" : d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }); };
    function line(p) {
      const e = h("label", "ex-r pr"), c = h("input"), pic = h("i"), n = h("div"), kind = h("span", "", p.kind), pics = h("span", "", p.images ? many(p.images, "image") : "No images"), w = h("span", "", date(p.at));
      c.type = "checkbox"; c.dataset.id = p.id; c.addEventListener("change", () => tick([p], c.checked));
      if (p.small) { const i = h("img"); i.loading = "lazy"; i.decoding = "async"; i.alt = ""; i.src = p.small; i.addEventListener("error", () => i.remove()); pic.append(i); }
      n.append(p.name); if (p.name !== p.id) n.append(h("small", "", p.id)); n.title = p.name + "\n" + p.id;
      if (!p.online) kind.append(h("small", "", "Offline")); if (p.catalog) kind.title = "In " + p.catalog;
      if (p.at) w.title = new Date(p.at).toLocaleString();
      e.append(c, pic, n, kind, pics, w); return e;
    }
    function drawList() {
      if (!box) return;
      els.list.replaceChildren(); els.every = null;
      all(els.side, "button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === scope)));
      els.side.hidden = !site || !!ids.length; els.online.hidden = !!ids.length; els.online.classList.toggle("on", !!online);
      const none = (text) => els.list.append(h("p", "ex-none", text));
      if (problem) { none(problem); return; }
      if (!rows.length) { none(reading ? "Reading products…" : ids.length ? "BM has none of these " + ids.length + " IDs." : q || online ? "No product fits." + (scope === "site" && site ? " All catalogs may have it: variations aren't in a site's own catalog." : "") : scope === "site" ? "This site's catalog has no products." : "This BM has no products."); return; }
      const lost = ids.length ? X.lost(ids, rows.map((r) => r.id)) : [], head = h("label", "ex-r pr head"), c = els.every = h("input"); c.type = "checkbox"; c.disabled = total > MANY; if (c.disabled) head.title = "Up to " + MANY.toLocaleString("en") + " products at once. Search for fewer to tick them all.";
      c.addEventListener("change", () => tickAll(c.checked));
      const some = q || online || ids.length, name = h("div", "", (some || total < 2 ? "" : "All ") + many(total, "product") + (some ? " found" : "")); if (lost.length) name.append(h("small", "", "Not in BM: " + lost.slice(0, 5).join(", ") + (lost.length > 5 ? " and " + (lost.length - 5) + " more" : "")));
      head.append(c, h("i"), name, h("span", "", "Kind"), h("span", "", "Images"), h("span", "", "Changed"));
      els.list.append(head, ...rows.map(line)); els.list.scrollTop = 0; marks();
    }
    const near = () => { if (els.list.scrollTop + els.list.clientHeight > els.list.scrollHeight - 900) load(true); };

    /* ---------- ticking ---------- */
    function tick(list, on) { list.forEach((p) => { if (on) picked.set(p.id, p); else picked.delete(p.id); }); tell(""); marks(); drawFile(); }
    // All of them, also those further down that aren't read yet.
    async function tickAll(on) {
      if (every) return;
      const me = asked, mine = box; every = true;
      try { while (on && box === mine && me === asked && rows.length < total) { const n = rows.length; if (reading) await wait(100); else { tell("Reading " + many(total, "product") + "…"); await load(true); if (rows.length === n) break; } } } finally { every = false; }
      if (box === mine && me === asked) tick(rows, on);
    }
    function marks() {
      if (!box) return;
      all(els.list, "input[data-id]").forEach((c) => { c.checked = picked.has(c.dataset.id); });
      if (els.every) { const n = rows.filter((r) => picked.has(r.id)).length; els.every.checked = n > 0 && n === total; els.every.indeterminate = n > 0 && n < total; }
    }

    /* ---------- what's in the ZIP ---------- */
    const SHOWN = 100;
    function drawFile() {
      const list = [...picked.values()], out = [], at = els.file.scrollTop;
      if (list.length) {
        const ul = h("ul");
        list.slice(0, SHOWN).forEach((p) => { const li = h("li"), n = h("span", "", p.name); n.title = p.name + "\n" + p.id; li.append(n, cross("Leave out " + p.name, () => tick([p], false))); ul.append(li); });
        const s = h("section", "ex-g"), top = h("header"); top.append(h("h4", "", many(list.length, "product")), button("Clear", "ex-link", () => tick(list, false))); s.append(top, ul);
        if (list.length > SHOWN) s.append(h("p", "set", "and " + (list.length - SHOWN).toLocaleString("en") + " more")); out.push(s);
      } else out.push(h("p", "none", "Tick products, or paste a list of IDs into the search. Their images come along."));
      els.file.replaceChildren(...out); els.file.scrollTop = at;
      els.get.textContent = images || cats ? "Download ZIP" : "Download"; els.get.disabled = !list.length || making;
      els.images.disabled = els.parts.disabled = els.cats.disabled = making;
    }

    /* ---------- making it ---------- */
    // Variations and what's in a set or bundle are products of their own. BM
    // leaves them out. -> their IDs.
    async function partsOf(p, go) {
      const id = p.id, out = [];
      if (p.type === "set" || p.type === "bundle") { const r = await L.api(DATA + "products/" + enc(id) + "?expand=sets,bundles&select=" + enc("(set_products.(id),bundled_products.(id))"), null, go); return (r.set_products || []).concat(r.bundled_products || []).map((x) => x.id); }
      if (p.type !== "master") return out;
      for (;;) {
        const r = await L.api(DATA + "products/" + enc(id) + "/variations?count=200&start=" + out.length + "&select=" + enc("(total,data.(product_id))"), null, go), got = (r.data || []).map((v) => v.product_id).filter(Boolean);
        out.push(...got);
        if (!got.length || out.length >= (r.total || 0)) return out;
      }
    }
    async function make(go) {
      if (!menuUrl("prod-cat_impex")) throw said("This needs BM's Import & Export for products and catalogs, which isn't in your menu.");
      // Signed out, or no way to get the file? Better to know before BM writes it.
      try { await L.dav.list(CATALOGS, false, go); } catch (e) { if (e.status === 403) throw said("Your BM user can't open Impex/src/catalog, where BM puts the file. So it can't be fetched from here."); if (e.status !== 404) throw e; }
      tell("Reading the latest from BM…");
      const deep = cats && !!await findHome(go), asked = [...picked.keys()], now = await byIds(asked, go, deep), lost = X.lost(asked, now.map((p) => p.id));
      if (!now.length) throw said("BM doesn't have these products any more.");
      const more = parts ? await X.belongings(now, (p) => partsOf(p, go), (l) => byIds(l, go, deep), MANY) : { rows: [], lost: [], n: now.length };
      if (more.n > MANY) throw said("That's more than " + MANY.toLocaleString("en") + " products" + (now.length > MANY ? "" : " with what belongs to them") + ", the most this exports at once. Tick fewer" + (now.length > MANY ? "." : ", or leave out what belongs to them."));
      const want = now.concat(more.rows), extra = more.rows.map((p) => p.id), by = new Map();
      lost.push(...more.lost);
      want.forEach((p) => by.set(p.catalog, (by.get(p.catalog) || []).concat(p.id)));
      const root = X.productName(asked, Date.now()), files = []; let nth = 0, elsewhere = false;
      for (const [catalog, list] of by) {
        const name = root + (by.size > 1 ? "-" + ++nth : "") + ".xml", of = by.size > 1 ? " (catalog " + nth + " of " + by.size + ")" : "";
        tell("Asking BM for " + many(list.length, "product") + of + "…");
        const sel = await askCatalog(catalog, list, name, go);
        if (!sel.length) { lost.push(...list); continue; }
        tell("BM is writing the file" + of + "…");
        const f = await getFile(name, go, CATALOGS, "catalog");
        if (go.aborted) return null;
        if (!f) throw said("BM is still writing. The file will be in Impex/src/catalog as " + name + ", without the images.");
        if (!f.text) throw said("The file is too large for here. It's in Impex/src/catalog as " + name + ", without the images.");
        const got = X.productIds(f.text), pics = X.imagesOf(f.text);
        if (X.lost(got, list).length) throw said("BM's file has products that weren't asked for, so it isn't used. It's in Impex/src/catalog as " + name + ".");
        lost.push(...X.lost(list, got)); elsewhere = elsewhere || pics.elsewhere;
        files.push({ catalog, text: f.text, n: got.length, paths: images && !pics.elsewhere ? pics.paths : [] });
      }
      if (!files.length) throw said("BM's export doesn't offer " + (asked.length === 1 ? "this product." : "these products."));
      let where = null;
      if (cats) {
        // The site's own catalog has them. It only has products too when those belong to it.
        const same = files.find((f) => f.catalog === home), out = new Set(lost);
        where = X.withCategories(home, want.filter((p) => !out.has(p.id)), same && same.text);
        if (same) same.text = where.xml; else if (where.xml) files.push({ catalog: home, text: where.xml, n: 0, paths: [] });
      }
      const n = files.reduce((k, f) => k + f.n, 0), own = extra.filter((i) => !lost.includes(i)).length;
      return { root, files, lost, elsewhere, where, n: n - own, extra: own };
    }
    // One ZIP that BM's Site Import takes, or more when it would be too big for it.
    async function pack(r, go) {
      const todo = r.files.flatMap((f) => f.paths.map((path) => ({ catalog: f.catalog, path }))), next = todo.values(), n = Date.now();
      let part = [], weight = 0, nth = 0, done = 0, sum = 0, gone = 0, failed = 0;
      const add = async (catalog, path, blob) => {
        const crc = L.images.crc32(new Uint8Array(await blob.arrayBuffer()));
        if (go.aborted) return;
        if (part.length && weight + blob.size > ZIP_SIZE) flush();
        part.push({ catalog, path, blob, crc }); weight += blob.size; sum += blob.size;
      };
      const flush = () => {
        const root = r.root + (nth ? "-" + (nth + 1) : ""); nth++;
        saveBlob(new Blob(L.images.zip(part.map((f) => ({ name: X.inZip(root, f.catalog, f.path), blob: f.blob, crc: f.crc }))), { type: "application/zip" }), root + ".zip", els.end);
        part = []; weight = 0;
      };
      for (const f of r.files) await add(f.catalog, "", new Blob([f.text], { type: "application/xml" }));
      const say = () => tell("Getting the images, " + done.toLocaleString("en") + " of " + todo.length.toLocaleString("en") + (sum > 1e6 ? ", " + L.images.size(sum) : "") + "…");
      if (todo.length) say();
      await Promise.all([1, 2, 3, 4, 5, 6].map(async () => {
        for (const f of next) {
          if (go.aborted) return;
          try {
            const a = await fetch(X.imageUrl(f.catalog, f.path, n), { signal: go, cache: "no-store" });
            if (a.ok) await add(f.catalog, f.path, await a.blob()); else if (a.status === 404) gone++; else failed++;
          } catch (e) { if (go.aborted) return; failed++; }
          done++; say();
        }
      }));
      if (go.aborted) return null;
      flush();
      return { nth, got: todo.length - gone - failed, gone, failed };
    }
    async function run() {
      if (making || !picked.size) return;
      const mine = box, go = work.signal; making = true; drawFile();
      try {
        const r = await make(go); if (!r || box !== mine) return;
        const names = (l) => l.slice(0, 5).join(", ") + (l.length > 5 ? " and " + (l.length - 5) + " more" : ""), out = [];
        const what = [many(r.n, "product"), r.extra ? r.extra.toLocaleString("en") + " more that belong" + (r.extra === 1 ? "s" : "") + (r.n === 1 ? " to it" : " to them") : ""].filter(Boolean), list = () => what.length > 1 ? what.slice(0, -1).join(", ") + " and " + what[what.length - 1] : what[0];
        if (!images && !cats && r.files.length === 1) { save(r.files[0].text, r.root + ".xml", els.end); out.push("Saved as " + r.root + ".xml: " + list() + ".", "Import it with Products and Catalogs, Import & Export."); }
        else {
          const z = await pack(r, go); if (!z || box !== mine) return;
          if (images) what.push(many(z.got, "image"));
          out.push("Saved as " + r.root + ".zip" + (z.nth > 1 ? " and " + (z.nth - 1) + " more" : "") + ": " + list() + ".", "Import it under Administration, Site Development, Site Import & Export.");
          if (z.gone) out.push(many(z.gone, "image file isn't", "image files aren't") + " in BM, though the products name " + (z.gone === 1 ? "it." : "them."));
          const odd = images ? r.files.flatMap((f) => f.paths).filter(X.oddName) : [];
          if (odd.length) out.push("A site import can fail on file names with special characters. Rename these first: " + names(odd.map((p) => p.split("/").pop())) + ".");
          if (z.failed) out.push(many(z.failed, "image") + " couldn't be read. Try again.");
          if (images && r.elsewhere) out.push("This catalog keeps its images on another server, so they aren't in the ZIP.");
        }
        if (r.where) out.splice(1, 0, r.where.n ? "Categories: " + r.where.n.toLocaleString("en") + " of " + home + ". The other BM needs to have " + (r.where.n === 1 ? "it" : "them") + " already." : "Categories: none on this site.");
        if (r.lost.length) out.push("Not in it, as BM doesn't offer them: " + names(r.lost) + ".");
        out.push("BM keeps a copy of the data in Impex/src/catalog.");
        tell(out.join("\n"));
      } catch (e) { if (box !== mine || go.aborted) return; tell(why(e), true); }
      finally { making = false; if (box === mine) drawFile(); }
    }
    function tell(text, bad) { if (!box) return; els.say.textContent = text; els.say.className = bad ? "bad" : ""; }

    /* ---------- opening and closing ---------- */
    function build() {
      const ui = getCtx().ui; addStyle();
      box = h("div", "ex"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.ariaLabel = "Export products";
      const main = h("div", "ex-main duo"), mid = h("section"), right = h("aside", "ex-file"), bar = h("div", "ex-bar"); let later = 0;
      const look = (v, now) => { clearTimeout(later); const mine = box, l = X.idsIn(v); later = setTimeout(() => { if (box !== mine) return; q = v; ids = l; load(); }, now ? 0 : 300); };
      const [find, input] = finder("Find by name or ID, or paste a list of IDs", (v) => look(v));
      input.maxLength = 40000;
      // A text field turns the lines of a list into one: keep them apart.
      input.addEventListener("paste", (e) => { const t = e.clipboardData ? e.clipboardData.getData("text/plain") : "", l = X.idsIn(t); if (!l.length) return; e.preventDefault(); input.value = l.join(", "); look(input.value, true); });
      els = { list: h("div", "ex-scroll"), file: h("div", "ex-scroll"), find: input, side: h("div", "ex-side"), online: h("select"), say: h("p"), end: h("div", "ex-end") };
      els.side.setAttribute("role", "group"); els.side.ariaLabel = "Which products";
      [["site", "This site"], ["all", "All catalogs"]].forEach(([v, n]) => { const b = button(n, "", () => { if (scope !== v) { scope = v; load(); } }); b.dataset.v = v; b.title = v === "site" ? "In this site's categories" : "Every product, also variations"; els.side.append(b); });
      els.online.ariaLabel = "Online or offline"; [["", "Online and offline"], ["on", "Online"], ["off", "Offline"]].forEach(([v, n]) => { const o = h("option", "", n); o.value = v; els.online.append(o); }); els.online.value = online;
      els.online.addEventListener("change", () => { online = els.online.value; load(); });
      bar.append(els.side, find, els.online); els.list.addEventListener("scroll", near, { passive: true });
      mid.append(bar, els.list);
      const option = (text, sub, on, fn) => { const l = h("label", "ex-o"), c = h("input"), s = h("span", "", text); c.type = "checkbox"; c.checked = on; if (sub) s.append(h("small", "", sub)); c.addEventListener("change", () => { fn(c.checked); tell(""); drawFile(); }); l.append(c, s); return [l, c]; };
      const [li, ci] = option("Images", "", images, (v) => { images = v; }), [lv, cv] = option("What belongs to them", "Variations, and the products in sets and bundles", parts, (v) => { parts = v; }), [lc, cc] = option("Categories", "Which of this site's categories they're in", cats, (v) => { cats = v; }); els.images = ci; els.parts = cv; els.cats = cc; lc.hidden = !site;
      els.say.setAttribute("role", "status"); els.get = button("Download ZIP", "btn primary", run);
      const two = h("div"); two.append(els.get);
      els.end.append(li, lv, lc, h("small", "", "Prices and stock aren't in it."), els.say, two);
      right.append(h("h3", "", "In the ZIP"), els.file, els.end);
      main.append(mid, right); box.append(topBar("products", close, swap), main);
      trap(box, (e) => { if (e.target === els.find && els.find.value) { els.find.value = ""; look("", true); } else close(); });
      ui.layer.append(box); ui.dock.style.visibility = "hidden";
    }
    async function open() {
      if (box) return;
      back = document.activeElement; work = new AbortController(); site = L.siteId() || ""; home = q = online = problem = ""; ids = []; scope = site ? "site" : "all";
      build(); drawFile(); load(); els.find.focus();
      // On a product's own page: that one.
      const mine = box, sku = /^BMCatalog-EditProduct/.test(L.bmPath(location.pathname).screen) ? new URLSearchParams(location.search).get("sku") : "";
      if (sku && !picked.size) try { const p = await byIds([sku], work.signal); if (box === mine && !picked.size) tick(p, true); } catch (e) {}
    }
    function close() {
      if (!box) return;
      work.abort(); box.remove(); box = null; els = {}; rows = []; making = reading = false; asked++;
      getCtx().ui.dock.style.visibility = "";
      if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
    }
    return { open, close, shown: () => !!box };
  }

  /* ==================== orders ==================== */
  const other = () => said("BM's order export looks different from what this knows, so nothing was exported.");
  // BM's export wizard, up to and with its last button.
  async function askBM(want, name, signal) {
    let d = await page(menuUrl("orders_export"), null, signal);
    const form = () => all(d, "form").find((f) => /post/i.test(f.getAttribute("method") || "") && /\/ViewOrder(Impex|Export)\w*-Dispatch/.test(f.getAttribute("action") || ""));
    const send = async (fields) => { const f = form(); if (!f) throw other(); d = await page(f.getAttribute("action"), d.token ? fields.concat([["csrf_token", d.token]]) : fields, signal); };
    const pager = () => ["PageableID", "PageableName", "CurrentPageNumber", "PageNumberPrefix", "OldPageSize"].flatMap((n) => { const e = all(d, '[name="' + n + '"]').pop(); return e ? [[n, e.value]] : []; });
    const found = () => [...new Set(all(d, L.part("orders.pick")).map((e) => e.value).filter(Boolean))];
    await send([["OrderExport", "Export"]]);
    await send([["SearchType", "orderNoSearch"], ["OrderSearchForm2_SearchType", "orderNoSearch"], ["OrderSearchForm2_OrderNoSearchTerm", want.map((o) => o.no).join("\n")], ["orderNoSearch", "Find"]]);
    const size = all(d, '[name="PageSize"]').pop();
    if (size && found().length < want.length) await send([...pager(), ["PageSize", size.value || "All"]]);
    const ids = found(), mine = X.chosen(want, ids);
    if (!mine.length) return [];
    await send([...pager(), ...mine.map((u) => ["SelectedObjectUUID", u]), ...ids.map((u) => ["ObjectUUID", u]), ["exportOrders", "Next >>"]]);
    // Step 2: only the selected orders, and the box that marks them as exported
    // and changes the inventory stays empty.
    const f = form(), after = (a, b) => !!(a.compareDocumentPosition(b) & 4), next = f && all(d, "form").find((x) => x !== f && after(f, x));
    const fields = !f ? [] : all(d, "input, select, textarea").filter((e) => e.name && after(f, e) && (!next || after(e, next)));
    const has = (n, v) => fields.some((e) => e.name === n && (v === undefined || e.value === v)), file = fields.find((e) => /_ExportFile$/.test(e.name));
    if (!file || !has("ExportSearchResult", "false") || !d.querySelector("[name=export]")) throw other();
    await send([...fields.filter((e) => e !== file && !/^(checkbox|radio|submit|button|image|reset|file)$/.test(e.type) && !/UpdateExportStatus/.test(e.name)).map((e) => [e.name, e.value]), ["ExportSearchResult", "false"], [file.name, name], ["export", "Export"]]);
    if (all(d, '[name="' + file.name + '"]').length) throw said("BM didn't start the export.");
    return mine;
  }
  // The file BM writes, as soon as it's finished. -> { path, text } without
  // text when it's too big for here, null when BM takes too long. root: what
  // the file ends with; a catalog's file has exactly the name it was given.
  async function getFile(name, signal, folder, root) {
    const stem = root ? name : name.replace(/\.xml$/, "");
    for (const end = Date.now() + WAIT; Date.now() < end && !signal.aborted; await wait(1500)) {
      let f = null;
      try { f = (await L.dav.list(folder || FOLDER, false, signal)).find((x) => !x.dir && x.name.startsWith(stem)); } catch (e) { if (e.status !== 404) throw e; }
      if (!f || !f.size || !X.whole((await L.dav.read(f.path, Math.max(0, f.size - 200), f.size, signal)).text, root)) continue;
      return { path: f.path, text: f.size > BIG ? "" : (await L.dav.read(f.path, 0, f.size, signal)).text };
    }
    return null;
  }

  function orders(getCtx, signal, addStyle) {
    let go = null, room = null, panel = null, busy = "";
    const boxes = () => all(document, L.part("orders.box"));
    const numberIn = (b) => { const tr = b.closest("tr"), a = tr && tr.querySelector(L.part("orders.number")); return a ? a.textContent.trim() : ""; };
    const lineOf = (b) => ({ uuid: b.value, no: numberIn(b) });
    // How many the search found, on all pages.
    const total = () => { const e = document.querySelector(L.part("orders.count")); return Math.max(boxes().length, X.countIn(e && e.textContent)); };
    const single = () => { const no = /^ViewOrder-/.test(L.bmPath(location.pathname).screen) ? X.orderIn((document.querySelector(L.part("type.title")) || {}).textContent) : ""; return no ? { no, uuid: new URLSearchParams(location.search).get("OrderUUID") || "" } : null; };
    const ticked = () => boxes().filter((b) => b.checked);

    // All pages of the list, asked for like its own "All" button does. The page
    // you see stays as it is. No boxes are sent: BM's buttons to cancel and to
    // delete orders are in the same form.
    async function everyone() {
      const now = boxes(), n = total();
      if (now.length >= n) return now.map(lineOf);
      const form = now[0].form, size = form && all(form, '[name="PageSize"]').pop();
      if (!size) throw said("Couldn't read all pages of this list. Tick the orders you need instead.");
      const d = await page(form.getAttribute("action"), [...new FormData(form)].filter(([k, v]) => typeof v === "string" && !/^(PageSize|SelectedOrderUUID)$/.test(k)).concat([["PageSize", size.value || "All"]]), signal);
      const list = all(d, L.part("orders.box")).map(lineOf);
      if (list.length < n) throw said("BM gave only " + list.length + " of these " + n + " orders. Search for fewer, or tick the ones you need.");
      return list;
    }
    function label() {
      if (!go) return;
      const one = single(), n = ticked().length, t = total();
      go.textContent = busy || (one ? "Export this order" : n ? "Export " + many(n, "order") : t === 1 ? "Export this order" : "Export all " + t.toLocaleString("en") + " orders");
      go.disabled = !!busy;
    }
    function show(title, lines) {
      if (panel) panel.remove();
      addStyle(); panel = h("div", "panel ex-done"); panel.setAttribute("role", "status");
      const t = h("h2", "", title); t.append(cross("Close", () => { panel.remove(); panel = null; }));
      panel.append(t, ...lines.map((l) => { const p = h("p"); p.append(...[].concat(l)); return p; })); getCtx().ui.layer.append(panel);
      // Under the button, away from BM's own at the bottom.
      const at = go.getBoundingClientRect(), top = Math.min(Math.max(at.bottom + 8, 12), innerHeight - 220);
      Object.assign(panel.style, { top: top + "px", bottom: "auto", right: Math.max(12, innerWidth - at.right) + "px", maxHeight: innerHeight - top - 12 + "px" });
    }
    const names = (list) => list.slice(0, 12).join(", ") + (list.length > 12 ? " and " + (list.length - 12) + " more" : "");
    const own = () => { const a = h("a", "", "BM's own order export"); a.href = menuUrl("orders_export"); return a; };
    async function run() {
      if (busy) return;
      const step = (text) => { busy = text; label(); };
      if (panel) { panel.remove(); panel = null; }
      let started = "";
      try {
        const one = single(), some = ticked(), n = one ? 1 : some.length || total();
        if (n > MOST) throw said("That's " + n.toLocaleString("en") + " orders. This exports up to " + MOST.toLocaleString("en") + " at once: search for fewer, or tick the ones you need.");
        step("Asking BM…");
        // Signed out? Better to know now than halfway.
        let folder = true;
        try { await L.dav.list(FOLDER, false, signal); } catch (e) { if (e.status === 401) throw e; folder = e.status !== 403; }
        const want = (one ? [one] : some.length ? some.map(lineOf) : await everyone()).filter((o) => o.no);
        if (!want.length) throw said("Couldn't read the order numbers on this page.");
        const name = X.orderName(want.map((o) => o.no), Date.now()), asked = want.map((o) => o.no), rule = "BM doesn't export orders with the status Created or Failed, or those of another site.";
        const sel = await askBM(want, name, signal);
        if (!sel.length) throw said((want.length === 1 ? "BM's order export doesn't offer this order. " : "BM's order export offers none of these orders. ") + rule);
        started = name; step("BM is writing the file…");
        if (!folder) { show("BM is exporting " + many(sel.length, "order"), ["The file will be in Impex/src/order as " + name + ". Your BM user can't open that folder, so it can't be downloaded from here."]); return; }
        const f = await getFile(name, signal);
        if (signal.aborted) return;
        if (!f) { show("BM is still working on it", ["The file will be in Impex/src/order as " + name + "."]); return; }
        const where = "Impex/src/order", link = h("a", "", name); link.href = L.dav.url(f.path); link.target = "_blank"; link.rel = "noopener";
        if (!f.text) { show(many(sel.length, "order") + " exported", [["The file is large. Get it from BM: ", link, "."], "It holds customer data. Delete it when you're done."]); return; }
        const got = X.orderNos(f.text), lost = X.lost(asked, got), extra = X.lost(got, asked);
        save(f.text, name, getCtx().ui.layer);
        show(many(got.length, "order") + " exported", [name + " is in your downloads, and in BM under " + where + ".",
          ...(lost.length ? ["Not in the file: " + names(lost) + ". " + rule] : []), ...(extra.length ? ["Also in the file, though you didn't ask for them: " + names(extra) + "."] : []),
          "It holds customer data. Delete both copies when you're done."]);
      } catch (e) {
        if (signal.aborted) return;
        show("Export didn't work", started ? ["BM started writing " + started + ", but it couldn't be fetched. Look in Impex/src/order.", why(e)] : [why(e), ["You can still use ", own(), "."]]);
      } finally { busy = ""; label(); }
    }
    function start() {
      const first = boxes()[0], title = !first && single() && document.querySelector(L.part("type.title")), by = first ? first.closest("form, table") : title && title.closest("table");
      if (!by || !menuUrl("orders_export")) return;
      // In the page and with BM's looks. Not in the corner with the other tools:
      // that's where BM has Cancel Orders and Delete Orders.
      go = button("", "button", run); go.title = "As BM's order XML. The orders stay as they are: no export status, no inventory change.";
      room = h("div"); room.style.cssText = "display:flex;justify-content:flex-end;margin:8px 0"; room.append(go); by.before(room); label();
      // BM's own box for all of them ticks them without a "change".
      document.addEventListener("click", () => setTimeout(label), { capture: true, signal });
      document.addEventListener("change", label, { signal });
      window.addEventListener("pageshow", label, { signal });       // back in the browser keeps the ticks
    }
    return { start, stop() { if (room) room.remove(); if (panel) panel.remove(); go = room = panel = null; } };
  }

  /* ==================== the tool ==================== */
  L.register({
    id: "export",
    frames: "top",
    start(ctx) {
      let style = null, chip = null;
      const addStyle = () => { style = style || ctx.ui.css(STYLE); }, now = () => ctx;
      const swap = (id, find) => { M.close(); R.close(); if (id === "products") R.open(); else M.open(typeof find === "string" ? find : ""); };
      const M = metadata(now, ctx.signal, addStyle, swap), R = products(now, ctx.signal, addStyle, swap), O = orders(now, ctx.signal, addStyle);
      // Without a choice: products where BM is about products.
      const usual = () => swap(/^(ViewProduct|BMCatalog-|VisualMerchandising-|ViewCatalogImpex)/.test(L.bmPath(location.pathname).screen) ? "products" : "metadata");
      ctx.ready(() => {
        const screen = L.bmPath(location.pathname).screen;
        if (/ObjectType/.test(screen) && !/ObjectTypeList/.test(screen)) M.touched();
        else if (/^ViewCustomizationImport|^View(Customization|Site)Impex-Dispatch/.test(screen)) M.importing();
        if (/ObjectType|CustomizationImpex/.test(L.bmPath(location.pathname).screen)) {
          chip = button("Export metadata", "chip", M.open); chip.title = "Only the attributes and object types you choose, with their groups (" + L.keyText("export") + ")";
          ctx.ui.dock.append(chip);
        } else if (/^ViewCatalogImpex\w*-Status/.test(L.bmPath(location.pathname).screen)) {
          chip = button("Export products", "chip", () => swap("products")); chip.title = "Only the products you choose, with their images (" + L.keyText("export") + ")";
          ctx.ui.dock.append(chip);
        }
        O.start();
      });
      L.tools.export = { open: swap, items: [
        { id: "metadata", t: "Export metadata", s: L.keyText("export"), w: "attribute group definition system custom object type xml meta import impex" },
        { id: "products", t: "Export products", w: "catalog product images pictures zip download copy move sandbox import impex" }] };
      return {
        update(c) { ctx = c; },
        stop() { M.close(); R.close(); O.stop(); if (chip) chip.remove(); if (style) style.remove(); delete L.tools.export; },
        ask(msg) {
          if (msg.type === "toggle" && (M.shown() || R.shown())) { M.close(); R.close(); return { ok: true }; }
          if (msg.type === "open" && (M.shown() || R.shown())) return { ok: true };
          if (msg.type === "open" || msg.type === "toggle") { usual(); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();
