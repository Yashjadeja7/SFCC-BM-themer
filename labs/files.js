/* Tools › Logs, jobs and files: the Files tab. BM's folders (WebDAV) as folders:
   a tree on the left, what's in one in the middle, and a file you picked on the
   right. Download any file, or drop files on a folder.

   Uploading writes to BM, so nothing goes there by dropping alone: the files are
   listed first, with the ones that would replace something marked, and wait for
   the Upload button. The folder is read again right before, and what was
   replaced is kept in this page for Undo. Logs can't be written to.
   The part without a page is in logs-lib.js, reading and writing in api.js. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.logs || !L.dav || L.filesView) return;
  const G = L.logs, KEEP = 50e6;             // of replaced files, for Undo
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const NS = "http://www.w3.org/2000/svg";
  const ICON = {
    dir: "M3 6.5A1.5 1.5 0 0 1 4.5 5h4.3l2 2.2h8.7A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z", file: "M6 3h8l4 4v14H6zM14 3v4h4", get: "M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14",
    put: "M12 16V5M7.5 9.5 12 5l4.5 4.5M5 20h14", more: "M9 6l6 6-6 6", x: "M6 6l12 12M18 6 6 18"
  };
  function icon(id) {
    const s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", ICON[id]); s.append(p);
    return s;
  }
  const many = (n, one, more) => n + " " + (n === 1 ? one : more);

  const STYLE = `
    .lg-main.files { grid-template-columns: 1fr; } .lg-main.files > :not(.fl), .lg-main:not(.files) > .fl { display: none; }
    .fl { display: grid; grid-template-columns: 220px minmax(0, 1fr); min-height: 0; }
    .fl.has { grid-template-columns: 220px minmax(0, 1fr) minmax(280px, 36%); }
    .fl button { border: 0; background: none; padding: 0; color: inherit; cursor: pointer; text-align: left; }
    .fl-tree, .fl-in { overflow: auto; overscroll-behavior: contain; min-height: 0; scrollbar-width: thin; }
    .fl-tree { background: var(--bg0); padding: 10px 8px; }
    .fl-d { display: flex; align-items: center; border-radius: 8px; }
    .fl-d:hover { background: var(--bg2); }
    .fl-d.on { background: var(--tint); font-weight: 600; }
    .fl .fl-more { flex: none; display: grid; place-items: center; width: 22px; height: 30px; color: var(--mut); }
    .fl .fl-more svg { width: 13px; height: 13px; stroke-width: 2.2; transition: transform .12s; } .fl-more[aria-expanded=true] svg { transform: rotate(90deg); }
    .fl .fl-more.none { visibility: hidden; }
    .fl-d > button:last-child { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; height: 30px; padding-right: 8px; }
    .fl-d span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fl svg { color: var(--mut); } .fl svg.dir { fill: var(--tint); color: var(--acc); }
    .fl-mid { display: flex; flex-direction: column; min-width: 0; min-height: 0; position: relative; }
    .fl-top { display: flex; align-items: center; gap: 12px; flex: none; min-height: 46px; padding: 0 12px 0 18px; }
    .fl-path { flex: 1; min-width: 0; margin-left: -5px; display: flex; align-items: center; overflow: hidden; white-space: nowrap; font-size: 14px; }
    .fl-path button { padding: 3px 5px; border-radius: 6px; color: var(--acc); overflow: hidden; text-overflow: ellipsis; } .fl-path button:hover { background: var(--bg2); }
    .fl-path b { padding: 3px 5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; } .fl-path i { flex: none; color: var(--mut); font-style: normal; }
    .fl .btn { display: inline-flex; align-items: center; gap: 7px; height: 32px; box-sizing: border-box; padding: 0 13px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); white-space: nowrap; }
    .fl .btn:hover:not(:disabled) { background: var(--bg2); } .fl .btn.primary { background: var(--acc); border-color: var(--acc); color: var(--on); } .fl .btn svg { width: 15px; height: 15px; color: inherit; }
    .fl-head, .fl-r { display: grid; grid-template-columns: 20px minmax(0, 1fr) 112px 72px 32px; align-items: center; column-gap: 12px; padding: 0 12px 0 18px; }
    .fl-head, .fl-in { scrollbar-width: thin; scrollbar-gutter: stable; } .fl-head { overflow: hidden; flex: none; height: 28px; border-bottom: 1px solid var(--line); font-size: 12px; color: var(--mut); }
    .fl-head button { grid-column: 3; } .fl-head button:first-child { grid-column: 1 / 3; } .fl-head button:last-child { grid-column: 4; text-align: right; }
    .fl-head button:hover, .fl-head [aria-pressed=true] { color: var(--fg); } .fl-head [aria-pressed=true] { font-weight: 600; }
    .fl-in { flex: 1; padding-bottom: 10px; }
    .fl-r { min-height: 36px; }
    .fl-r:hover { background: var(--bg2); } .fl-r.on { background: var(--tint); }
    .fl-r > button { min-width: 0; min-height: 36px; overflow: hidden; } .fl-r > button span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fl-r.two > button { padding-top: 5px; }
    .fl-r small { display: block; margin-top: -2px; padding-bottom: 5px; font-size: 12px; color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fl-r time, .fl-r > span { font-size: 12px; color: var(--mut); font-variant-numeric: tabular-nums; white-space: nowrap; } .fl-r > span { text-align: right; }
    .fl-r > a, .fl .fl-x { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 15px; } .fl-r > a:hover, .fl .fl-x:hover { background: var(--tint); } .fl-r > a:hover svg { color: var(--acc); }
    .fl :is(button, a):focus-visible { outline: 2px solid var(--acc); outline-offset: -2px; }
    .fl-none { padding: 44px 24px; text-align: center; color: var(--mut); } .fl-none .btn { margin: 12px auto 0; }
    .fl-note { padding: 9px 18px; font-size: 12px; color: var(--mut); }
    .fl.over .fl-mid::after { content: attr(data-drop); position: absolute; inset: 6px; display: grid; place-items: center; border: 2px dashed var(--acc); border-radius: 12px; background: color-mix(in srgb, var(--bg) 88%, transparent); font-size: 15px; font-weight: 600; pointer-events: none; }
    .fl.over.no .fl-mid::after { border-color: var(--line); color: var(--mut); }
    .fl-d.over, .fl-r.over { outline: 2px solid var(--acc); outline-offset: -2px; }
    .fl > .lg-detail { position: relative; border-left: 1px solid var(--line); }
    .fl > .lg-detail > .fl-x { position: absolute; top: 12px; right: 12px; } .fl > .lg-detail h2 { padding-right: 34px; }
    .fl-pic { display: block; max-width: 100%; max-height: 320px; margin-top: 14px; border-radius: 8px; background: repeating-conic-gradient(var(--bg2) 0 25%, var(--bg) 0 50%) 0 0/16px 16px; }
    /* what's about to go to BM */
    .fl-tray { flex: none; display: flex; flex-direction: column; max-height: 62%; margin: 0 12px 12px; padding: 14px 16px; border-radius: 16px; background: var(--bg0); box-shadow: 0 0 0 1px var(--line); }
    .fl-tray h3 { margin: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; } .fl-tray p { margin: 5px 0 0; color: var(--mut); } .fl-tray p.warn { color: var(--warn); } .fl-tray p.bad { color: var(--bad); }
    .fl-up { overflow: auto; margin: 8px 0 0; scrollbar-width: thin; }
    .fl-up > div { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 2px 12px; min-height: 32px; }
    .fl-up > div > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .fl-up .old { color: var(--warn); } .fl-up .size { color: var(--mut); font-variant-numeric: tabular-nums; }
    .fl-up i { position: absolute; left: 0; bottom: 1px; height: 2px; border-radius: 1px; background: var(--acc); }
    .fl-act { display: flex; gap: 8px; margin-top: 12px; }
    @media (max-width: 860px) { .fl, .fl.has { grid-template-columns: minmax(0, 1fr); } .fl-tree { display: none; } .fl.has .fl-mid { display: none; } .fl > .lg-detail { border-left: 0; } .fl-head, .fl-r { grid-template-columns: 20px minmax(0, 1fr) 72px 32px; } .fl-r time, .fl-head button:nth-child(2) { display: none; } .fl-head button:last-child { grid-column: 3; } }
  `;

  // env: { signal, host, files(again), tail(path), why(e, what), stamp(t, sec), gmt(t),
  // clean(text), pre(lines), facts(list), copy(text, button), changed(),
  // known(): the last list of all of Impex, at(words for the find box) }
  L.filesView = function (env) {
    const { signal, why, stamp, clean } = env;
    const dirs = new Map();             // "Impex/src/" -> { list, bad, busy, next }
    const denied = new Set(), known = new Set(["Impex/"]);      // of the top folders
    let el = null, els = {}, cwd = "Impex/", open = new Set(["Impex/"]), pick = null, by = "at", up = false, q = "", drawn = "", shownPick = "", lost = "", tray = null, probed = false, hot = null;
    const MEM = "sfccDavRoots|" + env.host;
    const dir = (path) => { if (!dirs.has(path)) dirs.set(path, { list: null, bad: "", busy: null, next: null }); return dirs.get(path); };
    const parent = (path) => path.replace(/[^/]+\/?$/, "");
    const words = (path) => G.crumbs(path).map((c) => c.name).join(" / ");

    /* ---------- reading ---------- */
    function read(path, again) {
      const d = dir(path);
      // Under way, but maybe from before what you want to see: once more after it.
      if (d.busy) return again ? d.next = d.next || d.busy.then(() => { d.next = null; return read(path, true); }) : d.busy;
      if (d.list && !again) return Promise.resolve(d);
      return d.busy = L.dav.list(path, false, signal).then((l) => { d.list = G.inside(l, path); d.bad = ""; }, (e) => { d.bad = why(e, "this folder"); if (e && e.status === 404) d.list = null; })
        .then(() => { d.busy = null; draw(); return d; });
    }
    // Which of BM's top folders this user has. A refusal counts for five minutes:
    // after that someone may have been given access, or be someone else.
    async function probe() {
      if (probed) return;
      probed = true;
      const was = await L.mem.get(MEM);
      let no = was && Array.isArray(was.no) && Date.now() - was.at < 5 * 60e3 ? was.no : null;
      if (!no) {
        no = [];
        let sure = true;
        await Promise.all(G.ROOTS.map(async ([p]) => { try { await L.dav.list(p, 0, signal); } catch (e) { if (e && (e.status === 403 || e.status === 404)) no.push(p); else sure = false; } }));
        if (sure) L.mem.set(MEM, { at: Date.now(), no }); else probed = false;
      }
      denied.clear(); no.forEach((p) => denied.add(p));
      G.ROOTS.forEach(([p]) => { if (!denied.has(p)) known.add(p); });
      draw();
    }
    // All of Impex, for the find box.
    const seek = (again) => env.files(again).then(() => { lost = ""; draw(); }, (e) => { lost = why(e, "Impex"); draw(); });
    const load = () => Promise.all([read(cwd, true), everywhere() ? seek(true) : null, probe()]);
    function enter(path, focus) {
      cwd = path; pick = null; q = ""; env.at(path.startsWith("Impex/") ? "Find a file in Impex" : "Find a file in this folder");
      for (let p = path; p; p = parent(p)) open.add(p);
      read(path, true); drawn = ""; draw(); els.in.scrollTop = 0;
      if (focus) { const b = els.in.querySelector(".fl-r > button"); (b || els.in).focus(); }
    }
    async function show(path) {              // a file, from elsewhere in the drawer
      probe(); enter(parent(path));
      const d = await read(cwd);
      pick = (d.list || []).find((f) => f.path === path) || null;
      draw();
      const on = els.in && els.in.querySelector(".on"); if (on) on.scrollIntoView({ block: "center" });
    }

    /* ---------- the tree ---------- */
    function drawTree() {
      const had = els.tree.contains(root().activeElement) ? root().activeElement.dataset.k : "", out = [];
      const add = (path, name, deep) => {
        const d = dir(path), is = open.has(path), kids = d.list && d.list.filter((x) => x.dir);
        const row = h("div", "fl-d" + (path === cwd && !q ? " on" : "")), more = h("button", "fl-more" + (kids && !kids.length ? " none" : "")), b = h("button");
        row.dataset.dir = path; row.style.paddingLeft = deep * 14 + "px";
        more.type = b.type = "button"; more.append(icon("more")); more.tabIndex = -1; more.dataset.k = "+" + path; b.dataset.k = path;
        more.setAttribute("aria-expanded", String(is)); more.setAttribute("aria-label", (is ? "Close " : "Open ") + name);
        const pic = icon("dir"); pic.setAttribute("class", "dir"); b.append(pic, h("span", "", clean(name))); b.title = name; b.tabIndex = path === cwd ? 0 : -1;
        if (path === cwd) b.setAttribute("aria-current", "true");
        more.addEventListener("click", () => fold(path)); b.addEventListener("click", () => enter(path));
        row.append(more, b); out.push(row);
        if (is && kids) kids.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })).slice(0, 300).forEach((k) => add(k.path + "/", k.name, deep + 1));
      };
      G.ROOTS.forEach(([p, name]) => { if (known.has(p)) add(p, name, 0); });
      els.tree.replaceChildren(...out);
      if (had) { const b = [...els.tree.querySelectorAll("button")].find((x) => x.dataset.k === had); if (b) b.focus(); }
    }
    function fold(path, to) {
      if (to == null) to = !open.has(path);
      if (to) { open.add(path); read(path); } else open.delete(path);
      drawn = ""; draw();
    }
    function treeKey(e) {
      const all = [...els.tree.querySelectorAll(".fl-d > button:last-child")], i = all.indexOf(e.target), path = e.target.dataset.k;
      if (i < 0) return false;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") (all[i + (e.key === "ArrowDown" ? 1 : -1)] || e.target).focus();
      else if (e.key === "ArrowRight") { if (!open.has(path)) fold(path, true); else if (all[i + 1]) all[i + 1].focus(); }
      else if (e.key === "ArrowLeft") { if (open.has(path)) fold(path, false); else { const up1 = all.find((b) => b.dataset.k === parent(path)); if (up1) up1.focus(); } }
      else return false;
      return true;
    }

    /* ---------- the list ---------- */
    // While you type: all of Impex, or in the other top folders this one folder.
    const everywhere = () => q && cwd.startsWith("Impex/");
    function current() {
      if (everywhere()) { const l = env.known(); return l ? G.sorted(l.filter((f) => G.has(q, [f.path])), by, up) : null; }
      const l = dir(cwd).list;
      return l && G.sorted(q ? l.filter((f) => G.has(q, [f.name])) : l, by, up);
    }
    function row(f) {
      const r = h("div", "fl-r" + (everywhere() ? " two" : "") + (pick && pick.path === f.path ? " on" : "")), b = h("button"), t = h("time", "", stamp(f.at));
      const pic = icon(f.dir ? "dir" : "file"); if (f.dir) { pic.setAttribute("class", "dir"); r.dataset.dir = f.path + "/"; }
      b.type = "button"; b.dataset.k = f.path; b.title = f.name; b.append(h("span", "", clean(f.name))); if (f.at) t.title = env.gmt(f.at);
      if (everywhere()) b.append(h("small", "", clean(words(parent(f.path)))));
      b.addEventListener("click", () => { if (f.dir) enter(f.path + "/", true); else { pick = f; draw(); } });
      r.append(pic, b, t, h("span", "", f.dir ? "" : G.size(f.size)));
      if (!f.dir) { const a = h("a"); a.href = L.dav.url(f.path); a.download = f.name; a.title = "Download"; a.setAttribute("aria-label", "Download " + f.name); a.append(icon("get")); r.append(a); }
      return r;
    }
    function drawList() {
      const d = dir(cwd), bad = everywhere() ? lost : d.bad, all = current(), MAX = 500, can = G.writable(cwd), had = els.in.contains(root().activeElement) ? root().activeElement.dataset.k : "", top = els.in.scrollTop;
      if (!all || !all.length) {
        const e = h("div", "fl-none", bad || (!all || !d.list && !everywhere() ? "Reading…" : q ? "No file matches “" + q + "”." : can ? "This folder is empty. Drop files here to upload them." : "This folder is empty."));
        if (bad) { const b = h("button", "btn", "Try again"); b.type = "button"; b.addEventListener("click", () => { probed = false; load(); }); e.append(h("br"), b); }
        els.in.replaceChildren(e);
        return;
      }
      els.in.replaceChildren(...all.slice(0, MAX).map(row), ...(all.length > MAX ? [h("div", "fl-note", "The first " + MAX + " of " + all.length + ". Type above to find others.")] : []), ...(bad ? [h("div", "fl-note", bad)] : []));
      els.in.scrollTop = top;
      if (had) { const b = [...els.in.querySelectorAll("button")].find((x) => x.dataset.k === had); if (b) b.focus(); }
    }
    function drawTop() {
      const c = q ? [{ name: everywhere() ? "Found in Impex" : "Found in " + words(cwd) }] : G.crumbs(cwd);
      els.path.replaceChildren(...c.flatMap((x, i) => {
        const last = i === c.length - 1, b = h(last ? "b" : "button", "", clean(x.name));
        if (!last) { b.type = "button"; b.dataset.dir = x.path; b.addEventListener("click", () => enter(x.path)); }
        return i ? [h("i", "", "/"), b] : [b];
      }));
      els.put.hidden = !!q || !G.writable(cwd);
      els.head.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.by === by)));
    }

    /* ---------- one file ---------- */
    function drawPick() {
      const f = pick, key = f ? f.path + "|" + f.size + "|" + f.at : "";
      el.classList.toggle("has", !!f);
      if (key === shownPick) return;
      shownPick = key; els.one.replaceChildren(); els.one.hidden = !f;
      if (!f) return;
      const btn = (text, fn, cls) => { const b = h("button", "btn" + (cls || ""), text); b.type = "button"; b.addEventListener("click", () => fn(b)); return b; };
      const x = h("button", "fl-x"); x.type = "button"; x.title = "Close"; x.setAttribute("aria-label", "Close " + f.name); x.append(icon("x")); x.addEventListener("click", shut);
      const when = h("span", "", stamp(f.at, true)), get = h("a", "btn primary", "Download"), acts = h("div", "lg-do"), path = G.apiPath(f.path);
      when.title = env.gmt(f.at); get.href = L.dav.url(f.path); get.download = f.name; get.prepend(icon("get"));
      acts.append(get);
      if (G.writable(parent(f.path))) acts.append(btn("Replace…", () => choose(false, (l) => stage(parent(f.path), [{ name: f.name, file: l[0] }]))));
      acts.append(btn("Copy path", (b) => env.copy(path, b)));
      els.one.append(x, h("h2", "", clean(f.name)), env.facts([["Changed", when], ["Size", G.size(f.size)], ["Path", h("span", "lg-code", clean(path))]]), acts);
      els.one.scrollTop = 0;
      if (!f.size) return;
      if (/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(f.name) && f.size < 15e6) { const i = h("img", "fl-pic"); i.alt = f.name; els.one.append(i);
        // Its folder is asked for through L.dav first: signed out, the picture's address would bring up a password box.
        L.dav.list(parent(f.path), 0, signal).then(() => { if (i.isConnected) i.src = L.dav.url(f.path); }, (e) => { if (i.isConnected) i.replaceWith(h("p", "mut", why(e, "this file"))); });
        return;
      }
      if (!/\.(xml|csv|tsv|txt|log|json|properties|html?|xsd|md|js|ds|isml|css|scss)$/i.test(f.name)) return;
      const part = h("div"), log = /\.log$/i.test(f.name), n = 60e3; els.one.append(part);
      (log ? env.tail(f.path) : L.dav.read(f.path, 0, Math.min(f.size, n), signal).then((r) => ({ text: r.text.slice(0, n), cut: f.size > n }))).then((r) => {
        if (!part.isConnected) return;
        if (r.cut) part.append(h("p", "mut", log ? "The last " + G.size(200e3) + "." : "The first " + G.size(n) + "."));
        part.append(env.pre(r.text.split("\n")));
      }, (e) => { if (part.isConnected) part.append(h("p", "mut", why(e, "this file"))); });
    }
    function shut() { const p = pick && pick.path; pick = null; draw(); const b = [...els.in.querySelectorAll("button")].find((x) => x.dataset.k === p); if (b) b.focus(); }

    /* ---------- uploading ---------- */
    const busy = () => !!tray && tray.step === "busy";
    const said = (e) => e && e.status === 403 ? "BM doesn't let you write to this folder." : e && e.status === 401 ? "BM says you're signed out." : e && e.status === 507 ? "BM has no room left." : e && e.status ? "BM couldn't take it (" + e.status + ")." : "The connection to BM broke off.";
    function choose(several, then) {
      const f = h("input"); f.type = "file"; f.multiple = several;
      f.addEventListener("change", () => { if (f.files.length) then([...f.files]); });
      f.click();
    }
    // items: [{ name, file }]. Listed, and nothing more, until Upload is pressed.
    async function stage(path, items) {
      if (busy() || !items.length) return;
      if (!G.writable(path)) return;
      const d = await read(path, true);
      if (busy()) return;
      if (d.bad) { tray = { step: "done", dir: path, items: [], bad: d.bad }; draw(); return; }
      // More for the same folder: add them to what's waiting.
      const was = tray && tray.step === "ask" && tray.dir === path ? tray.items : [];
      const all = was.concat(items), can = G.plan(all, d.list), not = [...new Set(all.map((x) => x.name))].filter((n) => !can.some((x) => x.name === n));
      const slash = not.filter((n) => /[\\/]/.test(n)), dirs = not.filter((n) => !slash.includes(n));
      const note = [dirs.length && "There's a folder with this name, so it can't be uploaded: " + dirs.join(", ") + ".", slash.length && "A name with a slash in it can't be uploaded: " + slash.join(", ") + "."].filter(Boolean).join(" ");
      tray = can.length ? { step: "ask", dir: path, items: can, note } : { step: "done", dir: path, items: [], bad: note };
      draw();
      const b = els.tray.querySelector(".primary"); if (b) b.focus();
    }
    async function send() {
      const t = tray;
      if (!t || t.step !== "ask") return;
      t.step = "busy"; t.note = ""; draw();
      const d = await read(t.dir, true), now = G.plan(t.items, d.list || []);
      // Someone else put or changed one of them meanwhile: that's another question.
      if (d.bad || now.length !== t.items.length || now.some((x, i) => !G.sameFile(x.old, t.items[i].old))) {
        if (!d.bad) t.items = now; t.step = "ask"; t.note = d.bad || "Something changed in this folder meanwhile. Look at the list again."; draw();
        return;
      }
      const big = G.tooBig(t.items, KEEP);
      try {
        for (const x of t.items) {
          const path = t.dir + x.name;
          t.now = x; x.at = 0; draw();
          if (x.old && !big.includes(x.name)) x.was = await L.dav.blob(path, signal);
          await L.dav.write(path, x.file, (part) => { x.at = part; if (x.bar) x.bar.style.width = part * 100 + "%"; }, signal);
          x.done = true;
        }
      } catch (e) { if (signal.aborted) return; t.half = t.now; const n = t.items.length - t.items.indexOf(t.half) - 1; t.bad = said(e) + " " + (t.items.some((x) => x.done) ? "“" + t.half.name + "” wasn't uploaded" + (n ? ", nor the " + many(n, "file", "files") + " after it." : ".") : "Nothing was uploaded."); }
      const after = await read(t.dir, true);
      const there = (x) => after.list.find((f) => f.name === x.name), add = (text) => { t.bad = (t.bad ? t.bad + " " : "") + text; };
      // Not as it was, and we don't know how: Undo puts the old one back anyway.
      const rescue = (x) => { if (x.old && x.was) { x.made = {}; x.part = x.cut = true; } };
      if (after.bad || !after.list) {
        // No list to compare with. Undo then goes by the size.
        t.items.forEach((x) => { if (x.done) x.made = { size: x.file.size, at: 0 }; });
        if (t.items.some((x) => x.done)) add("Couldn't look at the folder afterwards, so check that everything is there.");
        if (t.half) rescue(t.half);
      } else {
        t.items.forEach((x) => { x.made = x.done && there(x) || null; });
        const odd = t.items.filter((x) => x.made && x.made.size !== x.file.size), gone = t.items.filter((x) => x.done && !x.made);
        if (odd.length) add("Not all of it arrived: " + odd.map((x) => x.name).join(", ") + ".");
        if (gone.length) add("BM took this, but it isn't in the folder: " + gone.map((x) => x.name).join(", ") + ".");
        gone.forEach((x) => { x.done = false; rescue(x); });
        // It broke off in the middle: what arrived of that file can be undone too.
        const half = t.half && there(t.half);
        if (half && !G.sameFile(half, t.half.old)) { t.half.made = half; t.half.part = true; add("Part of it is there."); }
        else if (t.half && !half) rescue(t.half);
      }
      t.items = t.items.filter((x) => x.done || x.part); t.step = "done"; t.now = null;
      if (pick) pick = (after.list || []).find((f) => f.path === pick.path) || (parent(pick.path) === t.dir ? null : pick);
      draw(); env.changed();
    }
    // Back to how it was: old contents where a file was replaced, away with the
    // new ones. Not where someone changed the file after us.
    const undoable = (t) => t.items.filter((x) => x.made && (!x.old || x.was));
    async function undo() {
      const t = tray, todo = undoable(t), left = [];
      t.step = "busy"; t.back = true; t.note = ""; draw();
      try {
        const d = await read(t.dir, true);
        if (d.bad) throw new Error("folder");
        for (const x of todo) {
          t.now = x;
          const is = (d.list || []).find((f) => f.name === x.name);
          if (!is && !x.old) { x.made = null; continue; }          // gone already
          if (!x.cut && !(x.made.at ? G.sameFile(is, x.made) : is && is.size === x.made.size)) { left.push(x.name); continue; }
          if (x.old) await L.dav.write(t.dir + x.name, x.was, null, signal); else await L.dav.remove(t.dir + x.name, signal);
          x.made = null;
        }
        t.now = null; t.bad = left.length ? "Changed by someone since, so left alone: " + left.join(", ") + "." : "";
      } catch (e) { if (signal.aborted) return; t.bad = said(e) + " Not everything was put back."; }
      const after = await read(t.dir, true), x = t.now;
      // Broken off in the middle of this one. As it is now, it's still ours to put back.
      if (x) {
        const is = !after.bad && after.list && after.list.find((f) => f.name === x.name);
        x.cut = !is && !!x.old; if (is) x.made = is;
      }
      t.items = t.items.filter((x) => x.made); t.step = "done"; t.undone = !t.bad; t.back = false; t.now = null;
      pick = null; draw(); env.changed();
    }
    function drawTray() {
      const t = tray, box = els.tray;
      box.hidden = !t;
      if (!t) { box.replaceChildren(); return; }
      const on = L.envShort(env.host), where = words(t.dir) + (/^(PROD|STG)$/.test(on) ? " on " + on : ""), n = t.items.filter((x) => !x.part).length, over = t.items.filter((x) => x.old), acts = h("div", "fl-act"), out = [];
      const btn = (text, fn, cls) => { const b = h("button", "btn" + (cls || ""), text); b.type = "button"; b.addEventListener("click", fn); return b; };
      const close = () => { tray = null; draw(); };
      if (t.step === "done") {
        out.push(h("h3", "", t.undone ? "Put back as it was" : n ? "Uploaded " + (n === 1 ? t.items.find((x) => !x.part).name : many(n, "file", "files")) + " to " + where : "Not uploaded"));
        if (t.bad) out.push(h("p", "bad", t.bad));
        if (t.note) out.push(h("p", "warn", t.note));
        const u = undoable(t).length;
        if (n && u < t.items.length) out.push(h("p", "", u ? "Undo leaves out what was too big to keep: " + t.items.filter((x) => x.made && x.old && !x.was).map((x) => x.name).join(", ") + "." : "What was there was too big to keep for undoing."));
        if (u && !t.undone) acts.append(btn("Undo", undo));
        acts.append(btn("OK", close));
      } else {
        out.push(h("h3", "", (t.back ? "Putting back " : t.step === "busy" ? "Uploading " : "Upload ") + many(n, "file", "files") + " to " + where));
        if (t.step === "ask") {
          if (/^Cartridges\//.test(t.dir)) out.push(h("p", "warn", "This is the site's code. A change to the active version is live at once."));
          if (t.note) out.push(h("p", "warn", t.note));
          if (G.tooBig(t.items, KEEP).length) out.push(h("p", "warn", "Too big to undo afterwards: " + G.tooBig(t.items, KEEP).join(", ") + ". Download the old one first if you may need it."));
        }
        const l = h("div", "fl-up");
        t.items.forEach((x) => {
          const r = h("div"), name = h("span", "", clean(x.name) + (x.file.name === x.name ? "" : " (with your “" + x.file.name + "”)")); name.title = x.name; r.append(name);
          r.append(x.old ? h("span", "old", "Replaces the one from " + stamp(x.old.at) + ", " + G.size(x.old.size)) : h("span"), h("span", "size", G.size(x.file.size)));
          if (t.step === "ask") {
            const o = h("button", "fl-x"); o.type = "button"; o.title = "Leave out"; o.setAttribute("aria-label", "Leave out " + x.name); o.append(icon("x"));
            o.addEventListener("click", () => { t.items = t.items.filter((y) => y !== x); if (!t.items.length) tray = null; draw(); });
            r.append(o); r.style.gridTemplateColumns = "minmax(0, 1fr) auto auto 30px";
          } else if (!t.back) { x.bar = h("i"); x.bar.style.width = (x.done ? 1 : x.at || 0) * 100 + "%"; r.append(x.bar); }
          l.append(r);
        });
        out.push(l);
        if (t.step === "ask") acts.append(btn(over.length ? over.length === n ? "Replace " + (n === 1 ? "it" : "them") : "Upload and replace " + over.length : "Upload", send, " primary"), btn("Cancel", close));
      }
      box.replaceChildren(...out, ...(acts.childNodes.length ? [acts] : []));
    }

    /* ---------- dropping ---------- */
    const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    const under = (e) => { const d = e.target.closest && e.target.closest("[data-dir]"); return d ? d.dataset.dir : cwd; };
    function light(path, on) {
      if (hot) hot.classList.remove("over"); hot = null;
      el.classList.toggle("over", !!path && path === cwd); el.classList.toggle("no", !!path && !G.writable(path));
      if (!path) return;
      els.mid.dataset.drop = G.writable(path) ? "Drop to upload to " + words(path) : "BM writes this folder itself";
      if (path !== cwd && on) { hot = on; on.classList.add("over"); }
    }
    function dropping() {
      let end = 0;
      el.addEventListener("dragover", (e) => {
        if (!hasFiles(e)) return;
        e.preventDefault(); e.stopPropagation();
        const path = under(e), ok = G.writable(path) && !busy();
        e.dataTransfer.dropEffect = ok ? "copy" : "none";
        light(path, e.target.closest("[data-dir]"));
        clearTimeout(end); end = setTimeout(() => light(""), 250);      // no "leave" when it goes out over a child
      });
      el.addEventListener("drop", (e) => {
        if (!hasFiles(e)) return;
        e.preventDefault(); e.stopPropagation(); clearTimeout(end); light("");
        const path = under(e), folders = [...e.dataTransfer.items].filter((i) => { const x = i.webkitGetAsEntry && i.webkitGetAsEntry(); return x && x.isDirectory; }).map((i) => i.webkitGetAsEntry().name);
        const files = [...e.dataTransfer.files].filter((f) => !folders.includes(f.name)).map((file) => ({ name: file.name, file }));
        stage(path, files).then(() => { if (!folders.length || busy()) return;
          // What's waiting in the tray, or can still be undone there, stays.
          const say = "Folders can't be uploaded, only the files in them: " + folders.join(", ") + ".";
          if (tray) tray.note = [tray.note, say].filter((s, i, a) => s && a.indexOf(s) === i).join(" "); else tray = { step: "done", dir: path, items: [], bad: say };
          draw();
        });
      });
    }

    /* ---------- the view ---------- */
    const root = () => el.getRootNode();
    function mount() {
      el = h("div", "fl"); drawn = shownPick = "";
      els = { tree: h("nav", "fl-tree"), mid: h("div", "fl-mid"), path: h("nav", "fl-path"), put: h("button", "btn", "Upload files"), head: h("div", "fl-head"), in: h("div", "fl-in"), tray: h("div", "fl-tray"), one: h("div", "lg-detail") };
      els.tree.setAttribute("aria-label", "Folders"); els.path.setAttribute("aria-label", "Path"); els.in.setAttribute("role", "group"); els.in.setAttribute("aria-label", "Files"); els.in.tabIndex = -1; els.tray.setAttribute("role", "group"); els.tray.setAttribute("aria-label", "Upload"); els.tray.setAttribute("aria-live", "polite");
      els.put.type = "button"; els.put.prepend(icon("put")); els.put.title = "Or drop them on a folder"; els.put.addEventListener("click", () => choose(true, (l) => stage(cwd, l.map((file) => ({ name: file.name, file })))));
      [["name", "Name"], ["at", "Changed"], ["size", "Size"]].forEach(([id, name]) => { const b = h("button", "", name); b.type = "button"; b.dataset.by = id; b.title = "Sort by " + name.toLowerCase(); b.addEventListener("click", () => { if (by === id) up = !up; else { by = id; up = id === "name"; } drawn = ""; draw(); }); els.head.append(b); });
      const top = h("div", "fl-top"); top.append(els.path, els.put);
      els.mid.append(top, els.head, els.in, els.tray); el.append(els.tree, els.mid, els.one); els.one.hidden = true;
      dropping();
      return el;
    }
    function draw() {
      if (!el || !el.isConnected || !el.offsetParent) return;
      const l = current(), d = dir(cwd);
      const now = JSON.stringify([cwd, q, by, up, pick && pick.path, d.bad, lost, [...known], [...open].map((p) => [p, (dir(p).list || []).filter((x) => x.dir).length, !!dir(p).list]), l && l.slice(0, 501).map((f) => [f.path, f.size, stamp(f.at)])]);
      if (now !== drawn) { drawn = now; drawTree(); drawTop(); drawList(); }
      drawPick(); drawTray();
    }
    // True when the key was for this view.
    function key(e) {
      if (els.tree.contains(e.target) && treeKey(e)) return true;
      if (e.key === "Escape") {
        if (busy()) return true;
        if (tray) { tray = null; draw(); return true; }
        if (pick) { shut(); return true; }
        return false;
      }
      const all = [...els.in.querySelectorAll(".fl-r > button")], i = all.indexOf(e.target);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (i < 0 && !e.fromFind) return false;
        const b = all[i < 0 ? 0 : i + (e.key === "ArrowDown" ? 1 : -1)]; if (b) b.focus();
        return true;
      }
      if (e.key === "Backspace" && i >= 0 && parent(cwd)) { enter(parent(cwd), true); return true; }
      return false;
    }
    return { mount, draw, load, show, busy, key, waiting: () => !!tray && tray.step === "ask", find: (text) => { q = text; if (everywhere()) seek(); draw(); } };
  };
  L.filesView.STYLE = STYLE;
})();
