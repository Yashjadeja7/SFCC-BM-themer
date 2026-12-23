/* Tools › Export: two things BM only exports with a detour.

     Metadata   only the attributes and object types you tick, across several
                types, with the attribute groups they're in. BM's own export
                has one box for all system types and one for all custom ones.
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

   Nothing is stored. The part without a page is in export-lib.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.impex || !L.api) return;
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
  function save(text, name, at) {
    const a = h("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/xml" })); a.download = name;
    at.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  }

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
    .ex-main { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr) 350px; }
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
    .ex-bar h3 { margin: 0 8px 0 0; font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 60px; }
    .ex-bar .ex-find { flex: 1; min-width: 130px; }
    .ex-r { display: grid; grid-template-columns: 15px minmax(0, 5fr) minmax(0, 2fr) minmax(0, 4fr) 92px; gap: 14px; align-items: center; padding: 7px 20px; cursor: pointer; border-top: 1px solid var(--line); }
    .ex-r > * { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ex-r.two { grid-template-columns: 15px minmax(0, 5fr) minmax(0, 2fr) minmax(0, 3fr) 92px; }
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
    .ex-end p { margin: 0 0 10px; overflow-wrap: anywhere; }
    .ex-end p:empty { display: none; }
    .ex-end p.bad { color: var(--bad); }
    .ex-end div { display: flex; gap: 8px; }
    .ex-end .btn { height: 34px; }
    .ex-end .primary { flex: 1; }
    @media (max-width: 1080px) { .ex-main { grid-template-columns: 200px minmax(0, 1fr) 290px; } .ex-r { grid-template-columns: 15px minmax(0, 1fr) 84px; } .ex-r.two { grid-template-columns: 15px minmax(0, 3fr) minmax(0, 2fr) 84px; } .ex-r > :nth-child(3), .ex-r:not(.two) > :nth-child(4) { display: none; } }

    .ex-done h2 { font-size: 14px; }
    .ex-done p { margin: 0 0 8px; overflow-wrap: anywhere; }
    .ex-done p:last-child { margin: 0; }
    .ex-done a { color: var(--acc); }
  `;

  /* ==================== metadata ==================== */
  function metadata(getCtx, signal, addStyle) {
    let box = null, els = {}, back = null, work = null, apps = {};
    let types = [], data = new Map(), view = "", q = "", tq = "", grp = "", kind = "", side = "", days = 0, shown = 0, rows = [], problem = "", making = false, scan = null, later = 0, stale = false;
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
    async function pages(path, go) {
      let out = [];
      for (;;) {
        const r = await L.api(path + "&count=1000&start=" + out.length + "&select=(**)", null, go), got = r.data || [];
        out = out.concat(got);
        if (!got.length || out.length >= (r.total || 0)) return out;
      }
    }
    const readDefs = (t, go) => pages(base(t) + "attribute_definitions?", go);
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
    // Kept while the panel is open: { list, defs, groups, problem }.
    const known = (t) => { if (!data.has(t.id)) data.set(t.id, {}); return data.get(t.id); };
    function needDefs(t) {
      const d = known(t);
      return d.askDefs = d.askDefs || readDefs(t, work.signal).then((defs) => { d.defs = defs; d.list = defs.filter((x) => !x.system && !x.key).map(X.attribute).filter(Boolean).sort((a, b) => b.at - a.at || a.id.localeCompare(b.id)); }, (e) => { d.problem = why(e); d.list = []; });
    }
    function needAll(t) {
      const d = known(t);
      return d.askAll = d.askAll || Promise.all([needDefs(t), readGroups(t, work.signal).then((g) => { d.groups = g; }, (e) => { d.problem = d.problem || why(e); d.groups = []; })]);
    }
    const soon = (list) => { if (list) stale = true; if (!later) later = setTimeout(() => { const l = stale; later = 0; stale = false; if (!box) return; if (l && view === EVERY) drawList(true); marks(); }, 150); };
    function scanAll() {
      if (scan) return;
      const me = scan = { n: 0, of: types.length };
      types.forEach((t) => needDefs(t).then(() => { if (scan !== me) return; me.n++; soon(true); }));
    }

    /* ---------- ticking ---------- */
    function change(t, fn) {
      const p = pickOf(t.id); fn(p);
      if (p.ids.size || p.more.size || p.whole) picked.set(t.id, p); else picked.delete(t.id);
      tell(""); const mine = box;
      needAll(t).then(() => { if (box === mine) { fill(t); soon(); } });
    }
    // A whole type stands for all its attributes, also in the list.
    function fill(t) { const p = picked.get(t.id), d = known(t); if (p && p.whole && d.list) d.list.forEach((a) => p.ids.add(a.id)); }
    const set = (t, ids, on) => change(t, (p) => { ids.forEach((i) => { if (on) p.ids.add(i); else p.ids.delete(i); }); if (!on) { p.whole = false; if (!p.ids.size) p.more.clear(); } });
    const tick = (t, ids, on) => { set(t, ids, on); marks(); };
    const tickType = (t, on) => { change(t, (p) => { p.whole = on; p.off.clear(); p.more.clear(); if (!on) p.ids.clear(); }); fill(t); marks(); };
    const inFile = (t, groups, ids) => { const p = pickOf(t.id), own = X.groupsOf(groups, ids); return groups.filter((g) => !p.off.has(g.id) && (p.whole || p.more.has(g.id) || own.includes(g))); };

    /* ---------- the list ---------- */
    const date = (at) => { if (!at) return ""; const d = new Date(at), now = new Date(); return d.toDateString() === now.toDateString() ? "Today" : d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }); };
    function rowsNow() {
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
    const clear = () => { q = els.find.value = grp = kind = ""; days = 0; drawList(); els.find.focus(); };
    function row({ t, a }) {
      const e = h("label", "ex-r" + (view === EVERY ? " two" : "")), c = h("input"), n = h("div"); c.type = "checkbox"; c.dataset.t = t.id; c.dataset.a = a.id;
      n.append(a.name || a.id); if (a.name && a.name !== a.id) n.append(h("small", "", a.id)); n.title = (a.name || a.id) + "\n" + a.id;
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
      [[els.group, grp], [els.kind, kind], [els.days, days]].forEach(([e, on]) => e.classList.toggle("on", !!on));
      els.clear.hidden = !grp && !kind && !days;
      els.group.hidden = every || !d || !(d.groups || []).length;
      if (!els.group.hidden) { els.group.replaceChildren(...[["", "All groups"], ...d.groups.map((g) => [g.id, X.first(g.display_name) || g.id]), [NONE, "In no group"]].map(([v, n]) => { const o = h("option", "", n); o.value = v; o.selected = v === grp; return o; })); }
      rows = rowsNow(); shown = 0; els.list.replaceChildren();
      const none = (text) => els.list.append(h("p", "ex-none", text));
      if (problem) { none(problem); return; }
      if (!types.length) { none("Reading BM's object types…"); return; }
      if (d && d.problem) { none(d.problem); return; }
      const reading = every ? scan && scan.n < scan.of : d && !d.list;
      if (rows.length) {
        const head = h("label", "ex-r head" + (every ? " two" : "")), c = els.every = h("input"); c.type = "checkbox";
        c.addEventListener("change", () => { const on = c.checked, by = new Map(); rows.forEach((r) => by.set(r.t, (by.get(r.t) || []).concat(r.a.id))); by.forEach((ids, x) => set(x, ids, on)); marks(); });
        head.append(c, h("div", "", (rows.length > 1 ? "All " : "") + many(rows.length, "attribute") + (q || grp || kind || days ? " found" : "") + (every && reading ? " so far, " + scan.n + " of " + scan.of + " object types read" : "")), h("span", "", "Kind"), h("span", "", every ? "Object type" : "Group"), h("span", "", "Changed"));
        els.list.append(head); els.list.append(...rows.slice(0, PART).map(row)); shown = PART;
        els.list.scrollTop = at; more();
      } else if (!reading && (q || grp || kind || days)) { none("No attribute fits."); els.list.lastChild.append(h("br"), button("Clear the filters", "ex-link", clear)); }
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
        if (!d.groups || !d.list) { s.append(h("p", "set", "Reading…")); return; }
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
    function finder(label, fn) {
      const d = h("div", "ex-find"), i = h("input"); i.type = "text"; i.placeholder = label; i.ariaLabel = label; i.spellcheck = false; i.autocomplete = "off"; i.maxLength = 120;
      i.addEventListener("input", () => fn(i.value.trim())); d.append(icon("lens"), i); return [d, i];
    }
    function build() {
      const ui = getCtx().ui; addStyle();
      box = h("div", "ex"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.ariaLabel = "Export metadata";
      const top = h("div", "ex-top"), main = h("div", "ex-main"), left = h("nav", "ex-types"), mid = h("section"), right = h("aside", "ex-file");
      top.append(h("h2", "", "Export metadata"), cross("Close (Esc)", close));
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
      const by = h("div", "ex-by"); by.append(els.group, els.kind, els.days, els.clear);
      els.bar.append(els.name, af, by); els.list.addEventListener("scroll", more, { passive: true });
      mid.append(els.bar, els.list);
      els.say.setAttribute("role", "status");
      els.get = button("Download XML", "btn primary", () => run("file")); els.copy = button("Copy", "btn", () => run("copy")); els.get.dataset.k = "get"; els.copy.dataset.k = "copy";
      const two = h("div"); two.append(els.get, els.copy); els.end.append(els.say, two);
      right.append(h("h3", "", "In the file"), els.file, els.end);
      main.append(left, mid, right); box.append(top, main);
      ["keydown", "keyup", "keypress"].forEach((k) => box.addEventListener(k, (e) => {
        if (k === "keydown" && e.key === "Escape") { e.preventDefault(); if (e.target === els.find && els.find.value) { q = els.find.value = ""; drawList(); } else if (e.target === els.typeFind && els.typeFind.value) { tq = els.typeFind.value = ""; drawTypes(); } else close(); }
        if (k === "keydown" && e.key === "Tab") { const f = all(box, "button, select, input").filter((y) => !y.disabled && y.getClientRects().length); if (f.length && e.target === (e.shiftKey ? f[0] : f[f.length - 1])) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); } }
        e.stopPropagation();
      }));
      ui.layer.append(box); ui.dock.style.visibility = "hidden";
    }
    // The type this screen is about.
    function here() {
      if (!/ObjectType/.test(L.bmPath(location.pathname).screen)) return null;
      const id = new URLSearchParams(location.search).get("ObjectTypeDefinitionUUID"), name = X.orderIn((document.querySelector(L.part("type.title")) || {}).textContent);
      return types.find((t) => id && t.uuid === id) || typeOf(name) || null;
    }
    async function open() {
      if (box) return;
      back = document.activeElement; work = new AbortController(); apps = L.bases(); types = []; data = new Map(); scan = null; view = q = tq = grp = kind = side = problem = ""; days = 0;
      build(); drawList(); drawFile(); els.typeFind.focus();
      const mine = box;
      try {
        const list = await readTypes(work.signal); if (box !== mine) return;
        types = list; [...picked.keys()].forEach((id) => { const t = typeOf(id); if (t) needAll(t).then(() => { if (box === mine) marks(); }); else picked.delete(id); });
        const t = here(); go(t ? t.id : EVERY); drawFile();
        if (t) { els.find.focus(); const on = all(els.types, "[aria-current]")[0]; if (on) on.scrollIntoView({ block: "center" }); }
      } catch (e) { if (box !== mine || work.signal.aborted) return; problem = why(e); drawList(); }
    }
    function close() {
      if (!box) return;
      work.abort(); clearTimeout(later); later = 0; box.remove(); box = null; els = {}; scan = null; data = new Map(); making = false;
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
  // text when it's too big for here, null when BM takes too long.
  async function getFile(name, signal) {
    const stem = name.replace(/\.xml$/, "");
    for (const end = Date.now() + WAIT; Date.now() < end && !signal.aborted; await wait(1500)) {
      let f = null;
      try { f = (await L.dav.list(FOLDER, false, signal)).find((x) => !x.dir && x.name.startsWith(stem)); } catch (e) { if (e.status !== 404) throw e; }
      if (!f || !f.size || !X.whole((await L.dav.read(f.path, Math.max(0, f.size - 200), f.size, signal)).text)) continue;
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
      const M = metadata(now, ctx.signal, addStyle), O = orders(now, ctx.signal, addStyle);
      ctx.ready(() => {
        if (/ObjectType|CustomizationImpex/.test(L.bmPath(location.pathname).screen)) {
          chip = button("Export metadata", "chip", M.open); chip.title = "Only the attributes and object types you choose, with their groups (" + L.keyText("export") + ")";
          ctx.ui.dock.append(chip);
        }
        O.start();
      });
      L.tools.export = { open: M.open, items: [{ id: "metadata", t: "Export metadata", s: L.keyText("export"), w: "attribute group definition system custom object type xml meta import impex" }] };
      return {
        update(c) { ctx = c; },
        stop() { M.close(); O.stop(); if (chip) chip.remove(); if (style) style.remove(); delete L.tools.export; },
        ask(msg) {
          if (msg.type === "toggle" && M.shown()) { M.close(); return { ok: true }; }
          if (msg.type === "open" || msg.type === "toggle") { M.open(); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();
