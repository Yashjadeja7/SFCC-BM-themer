/* Tools › Your own tools: tools anybody can make. A tool is one JavaScript file: drop it
   in, look at what it may read, add it, and it has a place here, on Home and in the search.

   Its code never runs on this page. It runs in the sealed box (box.html, box.js), one
   box for each run, gone when it's done. From there it can only ask for things. What it
   asks BM for goes through request() in labs/own-lib.js: a short list of addresses, only the
   kinds the user allowed, reading only. What it gives back goes through table(), and this
   file draws it as plain text. A tool can't change anything in BM.

   Kept in the browser (sfccThemerOwn): the files that were added and what each may read.
   Not kept: what was typed into a tool, and what it found.
   Opened with Alt+Shift+O, from the popup or from the search. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.own || !L.api) return;
  const P = L.own, KEY = "sfccThemerOwn", DATA = "data/v99_9/", ASKS = 500, PAGE = 200;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const many = (n, one, more) => n.toLocaleString("en") + " " + (n === 1 ? one : more || one + "s");
  const ICONS = { x: "M6 6l12 12|M18 6L6 18", plus: "M12 5v14|M5 12h14", file: "M14 3H6v18h12V7z|M14 3v4h4", up: "M12 19V6|M6 11l6-6 6 6", down: "M12 5v13|M6 13l6 6 6-6" };
  const icon = (name) => { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("class", "i"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); ICONS[name].split("|").forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }); return s; };
  const button = (text, press, cls, title) => { const b = h("button", "btn" + (cls ? " " + cls : ""), text); b.type = "button"; if (title) { b.title = title; if (!text) b.setAttribute("aria-label", title); } if (press) b.addEventListener("click", press); return b; };

  const STYLE = `
    .ot { position: absolute; inset: 0; pointer-events: auto; background: var(--bg0); color: var(--fg); display: flex; flex-direction: column; font-size: 13px; line-height: 19px; }
    .ot [hidden] { display: none !important; } .ot iframe { display: none; }
    .ot svg.i { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .ot button { font: inherit; }
    .ot .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 32px; box-sizing: border-box; padding: 0 12px; border-radius: 7px; white-space: nowrap; }
    .ot .only { width: 32px; padding: 0; } .ot .flat { border-color: transparent; background: transparent; } .ot .flat:hover:not(:disabled) { background: var(--bg2); }
    .ot h2, .ot h3, .ot h4, .ot p, .ot ul { margin: 0; }
    .ot-top { flex: none; display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 0 12px 0 20px; background: var(--bg); border-bottom: 1px solid var(--line); }
    .ot-top h2 { font-size: 18px; line-height: 24px; font-weight: 600; letter-spacing: -.01em; margin-right: auto; }
    .ot-main { flex: 1; min-height: 0; display: flex; }
    .ot-nav { flex: none; width: 232px; box-sizing: border-box; padding: 12px 8px; overflow: auto; background: var(--bg); border-right: 1px solid var(--line); display: flex; flex-direction: column; gap: 2px; }
    .ot-nav button { display: flex; align-items: center; gap: 9px; min-height: 36px; padding: 6px 12px; border: 0; border-radius: 7px; background: none; color: var(--fg); text-align: left; cursor: pointer; overflow-wrap: anywhere; }
    .ot-nav button:hover { background: var(--bg2); } .ot-nav button[aria-current=true] { background: var(--tint); font-weight: 600; } .ot-nav svg { color: var(--mut); }
    .ot-in { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; outline: none; scrollbar-width: thin; }
    .ot-pad { padding: 24px 28px 40px; } .ot-pad > * { max-width: 70ch; } .ot-pad > .wide { max-width: none; }
    .ot h3 { font-size: 20px; line-height: 26px; font-weight: 600; letter-spacing: -.01em; text-wrap: balance; } .ot h4 { font-size: 14px; line-height: 20px; font-weight: 600; margin: 30px 0 4px; }
    .ot .mut { color: var(--mut); } .ot .bad { color: var(--bad); } .ot-about { margin-top: 4px !important; color: var(--mut); }
    .ot-drop { box-sizing: border-box; margin-top: 18px; padding: 34px 24px; border: 1.5px dashed var(--mut); border-radius: 12px; background: var(--bg); display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; } .ot-drop b { display: block; font-size: 15px; } .ot-drop > div { flex: 1 1 240px; }
    .ot.over .ot-drop, .ot.over .ot-in { background: var(--tint); }
    .ot-row { display: flex; align-items: center; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--line); } .ot-row > div { flex: 1; min-width: 0; } .ot-row b { display: block; font-weight: 600; }
    .ot-may { list-style: none; padding: 0; margin: 6px 0 0 !important; } .ot-may li { padding: 7px 0; border-bottom: 1px solid var(--line); } .ot-may em { font-style: normal; color: var(--warn); margin-left: 8px; }
    .ot-go { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; margin-top: 18px; }
    .ot-ask { display: flex; flex-direction: column; gap: 14px; margin-top: 18px; } .ot-ask label, .ot-ask .f { display: block; } .ot-ask label > span:first-child { display: block; font-weight: 600; margin-bottom: 4px; }
    .ot-ask input:not([type=checkbox]), .ot-ask select, .ot-ask textarea { box-sizing: border-box; width: min(440px, 100%); min-height: 34px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 7px; background: var(--bg); color: var(--fg); font: inherit; }
    .ot-ask textarea { min-height: 96px; resize: vertical; display: block; } .ot-ask textarea:focus-visible { outline: 2px solid var(--acc); outline-offset: 1px; } .ot-ask small { display: block; color: var(--mut); font-size: 12px; margin-top: 3px; }
    .ot-ask label.sw { display: flex; align-items: flex-start; gap: 8px; cursor: pointer; } .ot-ask .sw input { width: 16px; height: 16px; margin: 1px 0 0; accent-color: var(--acc); }
    .ot-say { color: var(--mut); min-width: 0; overflow-wrap: anywhere; } .ot-say.bad { color: var(--bad); }
    .ot-note { margin-top: 26px !important; font-size: 15px; line-height: 22px; }
    .ot-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 18px; } .ot-bar .end { margin-left: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; } .ot-bar input { height: 32px; box-sizing: border-box; width: 210px; padding: 0 10px; border-radius: 7px; }
    .ot-pick { border: 0; background: none; color: var(--mut); padding: 5px 10px; border-radius: 7px; cursor: pointer; } .ot-pick:hover { color: var(--fg); background: var(--bg2); } .ot-pick[aria-pressed=true] { color: var(--fg); background: var(--tint); font-weight: 600; } .ot-pick b { font-weight: 400; margin-left: 4px; font-variant-numeric: tabular-nums; }
    .ot-tab { margin-top: 10px; overflow-x: auto; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; scrollbar-width: thin; }
    .ot-tab table { width: 100%; border-collapse: collapse; } .ot-tab th, .ot-tab td { padding: 8px 14px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; min-width: 7ch; } .ot-tab tr:last-child td { border-bottom: 0; } .ot-tab tbody tr:hover { background: var(--bg2); }
    .ot-tab th { padding: 0; font-weight: 600; } .ot-tab th button { display: flex; align-items: center; gap: 4px; width: 100%; padding: 9px 14px; border: 0; background: none; color: var(--mut); font-weight: 600; text-align: left; cursor: pointer; } .ot-tab th button:hover { color: var(--fg); } .ot-tab th svg { width: 13px; height: 13px; }
    .ot-tab .num { text-align: right; font-variant-numeric: tabular-nums; } .ot-tab th.num button { justify-content: flex-end; } .ot-tab a { color: var(--acc); text-decoration: none; } .ot-tab a:hover { text-decoration: underline; }
    .ot-tab .good { color: var(--fg); } .ot-tab .bad { color: var(--bad); } .ot-tab .quiet { color: var(--mut); }
    .ot-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 34px; padding-top: 10px; border-top: 1px solid var(--line); color: var(--mut); font-size: 12px; line-height: 17px; } .ot-foot span { flex: 1 1 260px; }
    @media (max-width: 820px) { .ot-nav { width: 170px; } .ot-pad { padding: 18px 16px 30px; } }
  `;

  L.register({
    id: "own",
    frames: "top",
    start(ctx) {
      let box = null, style = null, els = {}, back = null, tools = {}, ready = null;
      let page = "add", looked = null, note = null;     // page: "add", "look" or a tool's id
      let work = null;                                  // the run that's going on
      const typed = {}, found = {};                     // a tool's answers and what it found, while this page is open
      const turn = L.queue(3);                          // our own tools go first

      /* ---------- the tools that were added ---------- */
      const items = [{ id: "own", t: "Your own tools", s: L.keyText("own"), w: "add make build tool plugin custom script ai claude drop file mine" }];
      const listed = () => { items.splice(1, items.length, ...sorted().map(([id, x]) => ({ id: "own:" + id, t: x.tool.name, s: "Your own tool", w: x.tool.about }))); };
      const sorted = () => Object.entries(tools).sort((a, b) => a[1].tool.name.localeCompare(b[1].tool.name));
      const take = (raw) => { tools = P.stored(raw); listed(); if (box && page !== "add" && page !== "look" && !tools[page]) page = "add"; if (box) paint(); };
      const read = () => new Promise((ok) => { try { chrome.storage.local.get(KEY, (r) => ok(r && r[KEY])); } catch (e) { ok(null); } });
      // Read again first: another tab may have added one.
      async function change(fn) {
        const all = P.stored(await read()); fn(all);
        return new Promise((ok) => { try { chrome.storage.local.set({ [KEY]: all }, () => { const bad = chrome.runtime.lastError; if (!bad) take(all); ok(!bad); }); } catch (e) { ok(false); } });
      }
      const heard = (ch, area) => { if (area === "local" && ch[KEY]) take(ch[KEY].newValue); };
      try { chrome.storage.onChanged.addListener(heard); } catch (e) {}
      ready = read().then(take);
      // Those that come with the extension stay files of it, so an update brings the new one.
      const ours = async (name) => { const r = await fetch(chrome.runtime.getURL("tools/" + name)); if (!r.ok) throw new Error("file"); return r.text(); };
      const codeOf = async (x) => x.file ? ours(x.file) : x.code;
      // Its questions and its version can be new too. One that wants to read more has to ask first: run() does that.
      const checked = {};
      async function renew(id) {
        const x = tools[id]; if (!x || !x.file || checked[id]) return; checked[id] = true;
        try {
          const d = await lookAt(await ours(x.file)), same = (t) => JSON.stringify(t) === JSON.stringify(x.tool);
          if (d.tool && d.tool.id === id && !same(d.tool) && !P.extra(d.tool.reads, x.tool.reads).length) await change((all) => { if (all[id] && all[id].file === x.file) all[id].tool = d.tool; });
        } catch (e) {}
      }

      /* ---------- the sealed box ---------- */
      // hear(m): what comes out. All of it is only text that we read as JSON.
      function openBox(hear) {
        const f = h("iframe"), line = new MessageChannel(), send = (m) => line.port1.postMessage(JSON.stringify(m));
        f.setAttribute("sandbox", "allow-scripts"); f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.src = chrome.runtime.getURL("box.html");
        const up = new Promise((ok, no) => {
          const late = setTimeout(() => no(new Error("box")), 6000);
          line.port1.onmessage = (e) => { let m = null; try { m = JSON.parse(e.data); } catch (x) {} if (!m || typeof m !== "object") return; if (m.ready) { clearTimeout(late); ok(); } else hear(m); };
        });
        f.addEventListener("load", () => f.contentWindow.postMessage("sfcc-box", "*", [line.port2]), { once: true });
        box.append(f);
        return { up, send, end() { line.port1.close(); f.remove(); } };
      }
      const broken = (f) => ({ text: P.text(f && f.m, 400) || "It stopped without saying why.", line: f && f.line > 0 ? Math.floor(f.line) : 0 });
      const NOBOX = "The sealed box didn't start. Reload this page and try again.";
      // What a file says about itself. Its code runs for that, but gets no answers from BM.
      async function lookAt(code) {
        const not = P.notCode(code); if (not) return { problem: not };
        let b = null, late = 0;
        try {
          return await new Promise((ok, no) => {
            b = openBox((m) => { if (m.failed) { const f = broken(m.failed); ok({ problem: f.text, line: f.line }); } else if ("is" in m) ok(P.describe(m.is)); });
            b.up.then(() => { b.send({ do: "load", code, env: {} }); late = setTimeout(() => ok({ problem: "It doesn't finish loading. Is there a loop outside of run()?" }), 4000); }, no);
          });
        } catch (e) { return { problem: NOBOX }; } finally { clearTimeout(late); if (b) b.end(); }
      }

      /* ---------- running one ---------- */
      const bad = (e) => e.status === 401 ? "BM says you're signed out. Sign in and try again." : e.status === 403 ? "BM doesn't let you read this." : "BM didn't answer as expected" + (e.status ? " (" + e.status + ")" : "") + ".";
      const facts = () => { let s = null; try { s = JSON.parse(document.querySelector(L.part("page.state")).textContent); } catch (e) {} const site = L.siteId() || "", known = s && Array.isArray(s.availableSites) && s.availableSites.find((y) => y && y.id === site); return { site, siteName: known && known.displayName || ctx.siteName() || site, production: !!(s && s.isProductionInstance) }; };
      function stop() { if (work) work.end(); }
      async function run(id) {
        stop();
        const x = tools[id]; if (!x) return;
        const env = facts(), go = new AbortController(), asked = []; let b = null;
        const me = work = { id, say: "Working…", end() { go.abort(); if (b) b.end(); if (work === me) work = null; if (box) paint(); } };
        const over = (r) => { if (go.signal.aborted) return; found[id] = Object.assign({ at: Date.now(), site: env.site, pick: null, q: "", by: -1, down: false, shown: PAGE }, r); me.end(); };
        delete found[id]; note = null; paint();
        let code = "", reads = x.tool.reads;
        try { code = await codeOf(x); } catch (e) { over({ bad: { text: "This tool's file isn't in the extension any more.", line: 0 } }); return; }
        if (go.signal.aborted || !box) return;
        b = openBox(async (m) => {
          if (go.signal.aborted) return;
          if (typeof m.say === "string") { me.say = P.text(m.say, 160); if (els.say) els.say.textContent = me.say; }
          else if (m.failed) over({ bad: broken(m.failed), asked });
          else if ("is" in m) {
            const d = P.describe(m.is);
            if (!d.tool) over({ bad: { text: d.problem, line: 0 } });
            // A newer one from us that reads more than you agreed to: ask again.
            else if (P.extra(d.tool.reads, reads).length) { me.end(); looked = { tool: d.tool, file: x.file, code: x.code, had: x.tool }; page = "look"; paint(); }
            else b.send({ do: "run", answers: P.answers(d.tool.ask, typed[id]) });
          } else if (m.ask) {
            const n = +m.n, r = P.request(m.ask, reads), no = (t, status) => b.send({ do: "got", n, no: t, status });
            if (r.no) { asked.push("Refused: " + r.no); no(r.no); return; }
            if (asked.length >= ASKS) { over({ bad: { text: "It asked BM for something more than " + ASKS + " times, so it was stopped. It should ask for more at a time.", line: 0 }, asked: asked.slice(-5) }); return; }
            const mine = asked.push(r.path.split("?")[0]) - 1;
            try { const v = await turn(() => { if (go.signal.aborted) throw new Error("over"); return L.api(DATA + r.path, r.body, go.signal); }); if (!go.signal.aborted) b.send({ do: "got", n, v }); }
            catch (e) { if (go.signal.aborted) return; asked[mine] += " → " + (e.status || "no answer"); if (e.status !== 404) no(bad(e), e.status); else if (r.body) no("BM doesn't have this: " + r.path, 404); else b.send({ do: "got", n, v: null }); }
          } else if ("done" in m) { const t = P.table(m.done); over(t.problem ? { bad: { text: t.problem, line: 0 }, asked } : { tab: t }); }
        });
        try { await b.up; } catch (e) { over({ bad: { text: NOBOX, line: 0 } }); return; }
        if (!go.signal.aborted) b.send({ do: "load", code, env });
      }

      /* ---------- adding ---------- */
      async function offer(code, file) {
        code = P.codeIn(code); note = { text: "Looking at it…" }; page = "add"; paint();
        const d = await lookAt(code); if (!box) return;
        if (!d.tool) { note = { bad: true, text: d.problem + (d.line ? " (line " + d.line + ")" : ""), copy: "This tool for SFCC BM Companion can't be added: " + d.problem + (d.line ? " (line " + d.line + ")" : "") }; paint(); return; }
        note = null; looked = Object.assign({ tool: d.tool, had: (tools[d.tool.id] || {}).tool || null }, file ? { file } : { code }); page = "look"; paint();
        const b = els.in.querySelector(".primary"); if (b) b.focus();
      }
      async function offerFiles(list) {
        const f = [...list].find((x) => /\.(m?js|txt)$/i.test(x.name)) || list[0]; if (!f) return;
        if (f.size > 400000) { note = { bad: true, text: "It's too large. 200 KB is the most." }; page = "add"; paint(); return; }
        offer(await f.text());
      }
      async function add() {
        const l = looked, id = l.tool.id, now = Date.now();
        if (!tools[id] && Object.keys(tools).length >= P.MANY) { note = { bad: true, text: P.MANY + " tools is the most. Remove one first." }; paint(); return; }
        const ok = await change((all) => { all[id] = Object.assign({ tool: l.tool, at: now }, l.file ? { file: l.file } : { code: l.code }); });
        if (!ok) { note = { bad: true, text: "The browser has no room for it. Remove another tool first." }; paint(); return; }
        looked = null; delete found[id]; show_(id);
      }
      async function remove(id) {
        const was = tools[id]; stop(); page = "add";
        await change((all) => { delete all[id]; }); delete found[id];
        note = { text: "“" + was.tool.name + "” is removed.", undo: () => change((all) => { all[id] = was; }).then(() => { note = null; show_(id); }) }; paint();
      }
      function show_(id) { page = id; note = null; renew(id); paint(); els.in.scrollTop = 0; const f = els.in.querySelector("textarea, input, select, .primary"); if (f) f.focus(); }
      const save = (name, content, type) => { const a = h("a"); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; box.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); };
      async function copy(b, text) { const was = b.textContent; try { await navigator.clipboard.writeText(await text); b.textContent = "Copied"; } catch (e) { b.textContent = "Couldn't copy"; } setTimeout(() => { b.textContent = was; }, 1600); }

      /* ---------- drawing ---------- */
      function paint() {
        if (!box) return;
        els.nav.replaceChildren(...sorted().map(([id, x]) => { const b = h("button", "", x.tool.name); b.type = "button"; if (page === id) b.setAttribute("aria-current", "true"); b.addEventListener("click", () => show_(id)); return b; }));
        const plus = h("button"); plus.type = "button"; plus.append(icon("plus"), "Add a tool"); if (page === "add" || page === "look") plus.setAttribute("aria-current", "true"); plus.addEventListener("click", () => { page = "add"; note = null; looked = null; paint(); }); els.nav.append(plus);
        els.say = null;
        const at = els.in.scrollTop, had = els.in.contains(els.root().activeElement) ? els.root().activeElement.dataset.key : "", pad = h("div", "ot-pad");
        if (page === "look" && looked) drawLook(pad); else if (tools[page]) drawTool(pad, page, tools[page]); else drawAdd(pad);
        els.in.replaceChildren(pad); els.in.scrollTop = at;
        if (had) { const f = [...els.in.querySelectorAll("[data-key]")].find((e) => e.dataset.key === had); if (f && !f.disabled) f.focus({ preventScroll: true }); }
      }
      function message(n) {
        const p = h("div", "ot-go"), t = h("span", "ot-say" + (n.bad ? " bad" : ""), n.text); t.setAttribute("role", "status"); p.append(t);
        if (n.copy) p.append(button("Copy this for your AI", (e) => copy(e.currentTarget, n.copy), "", "To paste where the tool was made"));
        if (n.undo) p.append(button("Undo", n.undo)); return p;
      }
      let shipped = null;
      function drawAdd(pad) {
        const drop = h("div", "ot-drop"), said = h("div"), pick = h("input"); pick.type = "file"; pick.accept = ".js,.mjs,.txt"; pick.hidden = true; pick.addEventListener("change", () => { if (pick.files.length) offerFiles(pick.files); });
        said.append(h("b", "", "Drop a tool's file here"), h("span", "mut", "Or copy its code and press " + L.keyText("Ctrl V") + ".")); drop.append(said, button("Choose a file", () => pick.click(), "primary"), pick);
        pad.append(h("h3", "", "Add a tool"), h("p", "ot-about", "A tool is one JavaScript file that anybody can write. You see what it wants to read before you add it. It can't change anything in BM, and it can't send anything anywhere."), drop);
        if (note) pad.append(message(note));
        pad.append(h("h4", "", "Make one with an AI"), h("p", "mut", "Copy our guide, give it to Claude or another AI, and say what you need, like “list the categories that have no products online”. Then bring the code here."));
        const go = h("div", "ot-go"); go.append(button("Copy the guide", (e) => copy(e.currentTarget, ours("README.md")))); pad.append(go);
        const l = (shipped || []).filter((x) => !tools[x.tool.id]);
        if (l.length) pad.append(h("h4", "", "More tools, checked by us"), ...l.map((x) => { const r = h("div", "ot-row"), d = h("div"); d.append(h("b", "", x.tool.name), h("span", "mut", x.tool.about)); r.append(d, button("Look at it", () => { looked = { tool: x.tool, file: x.file, had: null }; page = "look"; note = null; paint(); })); return r; }));
        if (!shipped) { shipped = []; loadShipped(); }
      }
      async function loadShipped() {
        try {
          const out = []; for (const file of JSON.parse(await ours("index.json"))) { if (!box) { shipped = null; return; } const d = await lookAt(await ours(file)); if (d.tool) out.push({ tool: d.tool, file }); }
          shipped = out; if (box && page === "add" && out.length) paint();
        } catch (e) { shipped = null; }
      }
      function drawLook(pad) {
        const { tool, had, code } = looked, l = h("ul", "ot-may"), more = had ? P.extra(tool.reads, had.reads) : [];
        pad.append(h("h3", "", tool.name), h("p", "ot-about", tool.about));
        if (had) pad.append(h("p", "ot-note", more.length ? "You have this tool. This one wants to read more than yours." : "You have this tool. This one takes its place."));
        pad.append(h("h4", "", tool.reads.length ? "It wants to read" : "It reads nothing from BM"));
        P.AREAS.filter((a) => tool.reads.includes(a.id)).forEach((a) => { const li = h("li", "", a.name); if (more.includes(a.id)) li.append(h("em", "", "New")); l.append(li); }); if (tool.reads.length) pad.append(l);
        pad.append(h("p", "ot-about", "It never sees customers, orders or site preferences, it can't change anything in BM, and it can't send anything anywhere."));
        const go = h("div", "ot-go"), yes = button(had ? "Replace mine" : "Add it", add, "primary"); yes.dataset.key = "yes"; go.append(yes, button("Not now", () => { page = had ? tool.id : "add"; looked = null; note = null; paint(); })); pad.append(go);
        if (note) pad.append(message(note));
        const who = [tool.by && "By " + tool.by, tool.version && "Version " + tool.version, code && many(code.split("\n").length, "line")].filter(Boolean).join(" · "); if (who) { const f = h("div", "ot-foot"); f.append(h("span", "", who)); pad.append(f); }
      }
      function field(q, vals) {
        const w = h("label", q.kind === "switch" ? "sw" : ""), v = vals[q.id]; let i = null;
        if (q.kind === "list") { i = h("textarea"); i.rows = 5; i.value = Array.isArray(v) ? v.join("\n") : v || ""; i.spellcheck = false; }
        else if (q.kind === "choice") { i = h("select"); q.options.forEach(([a, t]) => { const o = h("option", "", t); o.value = a; i.append(o); }); i.value = v; }
        else { i = h("input"); i.type = q.kind === "switch" ? "checkbox" : q.kind === "number" ? "number" : "text"; if (q.kind === "switch") i.checked = !!v; else { i.value = v == null ? "" : v; i.autocomplete = "off"; i.spellcheck = false; if (q.kind === "number") i.step = "any"; } }
        i.dataset.key = "q:" + q.id;
        i.addEventListener("input", () => { (typed[page] = typed[page] || {})[q.id] = q.kind === "switch" ? i.checked : i.value; });
        const t = h("span", "", q.label), hint = q.hint ? h("small", "", q.hint) : null;
        if (q.kind === "switch") { const s = h("span"); s.append(t); if (hint) s.append(hint); w.append(i, s); } else { w.append(t, i); if (hint) w.append(hint); }
        return w;
      }
      function drawTool(pad, id, x) {
        const t = x.tool, on = work && work.id === id, r = found[id], form = h("form", "ot-ask"), go = h("div", "ot-go"), vals = Object.assign(P.answers(t.ask, null), typed[id]);
        form.noValidate = true; form.append(...t.ask.map((q) => field(q, vals)));
        const start = button(r ? "Run again" : "Run", null, "primary"); start.type = "submit"; start.disabled = !!on; start.dataset.key = "run"; go.style.marginTop = t.ask.length ? "4px" : "0"; go.append(start);
        if (on) { const s = button("Stop", stop); s.dataset.key = "stop"; els.say = h("span", "ot-say", work.say); els.say.setAttribute("role", "status"); go.append(s, els.say); }
        form.append(go); form.addEventListener("submit", (e) => { e.preventDefault(); run(id); });
        form.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(id); } });
        pad.append(h("h3", "", t.name), h("p", "ot-about", t.about), form);
        if (note) pad.append(message(note));
        if (r && r.bad) pad.append(message({ bad: true, text: "This tool ran into a problem: " + r.bad.text + (r.bad.line ? " (line " + r.bad.line + ")" : ""), copy: report(t, r) }));
        if (r && r.tab) drawFound(pad, id, r);
        const f = h("div", "ot-foot"), del = button("Remove", () => remove(id), "flat"); f.append(h("span", "", (t.reads.length ? "Reads " + P.names(t.reads).join("; ") + ". Changes nothing." : "Reads nothing from BM.") + (t.by ? " By " + t.by + "." : "") + (t.version ? " Version " + t.version + "." : "")), button("Save its file", async () => save(id + ".js", await codeOf(x), "text/javascript"), "flat", "To change it, or to give it to someone"), del); f.classList.add("wide"); pad.append(f);
      }
      // For whoever makes the tool: what went wrong and what it asked for. No data from BM.
      const report = (t, r) => ["The tool \"" + t.name + "\" for SFCC BM Companion stopped with this problem:", r.bad.text + (r.bad.line ? " (line " + r.bad.line + ")" : "")].concat(r.asked && r.asked.length ? ["", "What it asked BM for last:"].concat(r.asked.slice(-8)) : []).join("\n");
      const when = (at) => L.fmt(at, undefined, "full"), whenFile = (at) => new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short" }).format(new Date(at));
      function drawFound(pad, id, r) {
        const tab = r.tab, apps = L.bases(), bar = h("div", "ot-bar wide"), end = h("div", "end"), rows = () => P.view(tab, r, when), wrap = h("div", "ot-tab wide"), under = h("div", "ot-go");
        const said = h("p", "ot-note", tab.note || (tab.cols.length ? tab.rows.length ? many(tab.rows.length, "row") : "Nothing found." : "Done, and it had nothing to show.")); said.setAttribute("role", "status"); pad.append(said);
        if (!tab.rows.length) return;
        const gs = P.groups(tab), pickers = gs.length ? [[null, tab.rows.length]].concat(gs).map(([v, n]) => { const b = h("button", "ot-pick", v == null ? "All" : v || "Empty"); b.type = "button"; b.dataset.key = "g:" + v; b.append(h("b", "", n.toLocaleString("en"))); b.addEventListener("click", () => { r.pick = v; r.shown = PAGE; draw(); }); return [b, v]; }) : [];
        const find = h("input"); find.type = "text"; find.placeholder = "Find in these"; find.setAttribute("aria-label", find.placeholder); find.value = r.q; find.dataset.key = "find"; find.addEventListener("input", () => { r.q = find.value; r.shown = PAGE; draw(); });
        const ids = button("", () => copy(ids, P.idsOf(tab, rows()).ids.join("\n")), "flat"); end.append(find); if (P.idsOf(tab, tab.rows)) end.append(ids);
        end.append(button("Download as list", () => save(id + ".csv", "\ufeff" + P.csv(tab, rows(), whenFile), "text/csv"), "flat", "What's shown below, for Excel"));
        bar.append(...pickers.map((p) => p[0]), end); pad.append(bar, wrap, under);
        function draw() {
          const l = rows(), table = h("table"), top = h("tr"), body = h("tbody"), head = h("thead"), many_ = P.idsOf(tab, l);
          pickers.forEach(([b, v]) => b.setAttribute("aria-pressed", String(r.pick === v)));
          if (many_) ids.textContent = "Copy " + many(many_.ids.length, "ID"); ids.disabled = !many_ || !many_.ids.length;
          tab.cols.forEach((c, i) => { const th = h("th", c.num ? "num" : ""), b = h("button", "", c.t); b.type = "button"; b.title = "Sort by this"; th.scope = "col"; if (r.by === i) { b.append(icon(r.down ? "down" : "up")); th.setAttribute("aria-sort", r.down ? "descending" : "ascending"); } b.addEventListener("click", () => { if (r.by !== i) { r.by = i; r.down = false; } else if (!r.down) r.down = true; else { r.by = -1; r.down = false; } draw(); wrap.querySelectorAll("th button")[i].focus(); }); th.append(b); top.append(th); });
          l.slice(0, r.shown).forEach((x) => { const tr = h("tr"); x.forEach((c, i) => tr.append(cellIn(c, tab.cols[i], apps))); body.append(tr); });
          head.append(top); table.append(head, body); wrap.replaceChildren(table); wrap.hidden = !l.length; under.replaceChildren();
          if (!l.length) under.append(h("span", "ot-say", "Nothing here matches."));
          if (l.length > r.shown) under.append(button("Show more", () => { r.shown += PAGE; draw(); }), h("span", "ot-say", r.shown + " of " + l.length.toLocaleString("en")));
          if (tab.more) under.append(h("span", "ot-say bad", many(tab.more, "more row") + " left out."));
        }
        draw();
      }
      function cellIn(c, col, apps) {
        const td = h("td", [col.num ? "num" : "", c.tone || ""].join(" ").trim()), t = c.at === undefined ? c.t : when(c.at), to = c.go && (c.go.k !== "category" || c.go.g) ? L.search.address(c.go) : null;
        if (to && apps[to.app]) { const a = h("a", "", t); a.href = apps[to.app] + to.path; a.target = "_blank"; a.rel = "noopener"; a.title = "Open in BM"; td.append(a); } else td.textContent = t;
        return td;
      }

      /* ---------- opening and closing ---------- */
      function build() {
        style = style || ctx.ui.css(STYLE);
        box = h("div", "ot"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Your own tools");
        const top = h("div", "ot-top"), main = h("div", "ot-main"), x = button("", close, "only flat", "Close"); x.append(icon("x")); top.append(L.title("own", "Your own tools"), x);
        const nav = h("nav", "ot-nav"); nav.setAttribute("aria-label", "Your tools");
        els = { nav, in: h("div", "ot-in"), root: () => box.getRootNode() }; els.in.tabIndex = -1; main.append(nav, els.in); box.append(top, main);
        ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => {
          if (t === "keydown" && e.key === "Escape") { e.preventDefault(); if (work) stop(); else close(); }
          if (t === "keydown" && e.key === "Tab" && box) { const f = [...box.querySelectorAll("button, select, input, textarea, a[href]")].filter((y) => !y.disabled && y.tabIndex >= 0 && y.getClientRects().length); if (f.length && e.target === f[e.shiftKey ? 0 : f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
          e.stopPropagation();
        }));
        const files = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files"); let over = 0;
        box.addEventListener("dragover", (e) => { if (files(e)) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = "copy"; box.classList.add("over"); clearTimeout(over); over = setTimeout(() => { if (box) box.classList.remove("over"); }, 200); } });
        box.addEventListener("drop", (e) => { if (files(e)) { e.preventDefault(); e.stopPropagation(); box.classList.remove("over"); offerFiles(e.dataTransfer.files); } });
        // The code, copied from a chat. In a text field, pasting is just pasting.
        box.addEventListener("paste", (e) => { e.stopPropagation(); if (/^(TEXTAREA|INPUT)$/.test(e.target.tagName)) return; const d = e.clipboardData; if (d && d.files.length) offerFiles(d.files); else if (d && d.getData("text/plain").trim()) offer(d.getData("text/plain")); });
        ctx.ui.layer.append(box);
      }
      // id: "own:…" for one tool, anything else for the window.
      async function open(id) {
        const want = String(id || "").replace(/^own:?/, "");
        if (!box) { back = document.activeElement; build(); ctx.ui.dock.style.visibility = "hidden"; els.in.focus(); }
        await ready; if (!box) return;
        const go = tools[want] ? want : tools[page] ? page : (sorted()[0] || ["add"])[0];
        if (go === "add") { page = "add"; paint(); els.in.focus(); } else { show_(go); if (want && !tools[go].tool.ask.length && !found[go] && !work) run(go); }
      }
      function close() {
        if (!box) return;
        stop(); box.remove(); box = null; els = {}; looked = null; note = null;
        ctx.ui.dock.style.visibility = "";
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }
      L.tools.own = { open, items };
      ctx.signal.addEventListener("abort", close);
      return {
        update(c) { ctx = c; },
        busy: () => !!work,
        stop() { close(); try { chrome.storage.onChanged.removeListener(heard); } catch (e) {} if (style) style.remove(); delete L.tools.own; },
        ask(msg) {
          if (msg.type === "toggle" && box) { close(); return { ok: true }; }
          if (msg.type === "open" || msg.type === "toggle") { open(msg.tool ? "own:" + msg.tool : ""); return { ok: true }; }
          return { ok: false };
        }
      };
    }
  });
})();
