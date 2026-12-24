/* Tools › Your own tools: the sealed box a tool runs in.

   This page is sandboxed: it isn't BM's page and not really the extension's either. It has
   no address, so no cookies, no storage and none of Chrome's extension functions, and
   its rules (content_security_policy.sandbox in manifest.json) refuse every connection:
   no fetch, no pictures, no frames. The tool's code gets even less. It runs in a worker inside this
   page: no page to draw on, nothing to click, nowhere to go, no WebRTC. All it can do is send
   messages, and those go through labs/own.js on the BM page, which checks each one against
   labs/own-lib.js. A tool that hangs only blocks its own worker, and Stop ends it.

   Messages are texts (JSON), so nothing but plain data can get through.
     from the page   { do: "load", code, env }  { do: "run", answers }  { do: "got", n, v or no }  { do: "stop" }
     to the page     { is }  { say }  { ask, n }  { done }  { failed: { m, line } } */
"use strict";
(() => {
  /* ---------- what the tool finds in its worker ----------
     Becomes a file of its own, so it can't use anything from outside. Everything it does
     is a convenience for the tool: the rules are on the other side. */
  function engine() {
    const send = (m) => self.postMessage(JSON.stringify(m)), waiting = new Map();
    let mine = null, n = 0, env = {}, turns = 0;
    // The message, and the line in the tool's own file.
    const tell = (e) => {
      const at = [...String(e && e.stack || "").matchAll(/(blob:[^\s)]+?):(\d+):\d+/g)].find((x) => x[1] !== location.href);
      return { m: String(e && e.message || e), line: at ? +at[2] : 0 };
    };
    const ask = (what) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); send({ ask: what, n }); });
    const read = (path, more) => ask({ path, more });
    const search = (path, body) => ask({ find: true, path, more: body });
    const first = (v) => { if (v && typeof v === "object" && !Array.isArray(v)) v = "default" in v ? v.default : Object.values(v)[0]; return v; };
    const tone = (t) => (v) => Object.assign(v && typeof v === "object" && !Array.isArray(v) ? v : { t: v }, { tone: t });
    const bm = {
      get site() { return env.site; }, get siteName() { return env.siteName; }, get production() { return !!env.production; },
      get: read, search,
      // Every page of a search, up to `most`.
      async all(path, body, most) {
        const max = Math.min(+most || 2000, 20000), part = (start) => search(path, Object.assign({}, body, { start, count: 200 }));
        const one = await part(0), total = Math.min(one.total || 0, max), rest = []; let had = 200;
        for (let s = 200; s < total; s += 200) rest.push(part(s).then((r) => { had += 200; bm.say("Read " + Math.min(had, total) + " of " + total); return r.hits || []; }));
        const lists = await Promise.all(rest);
        return (one.hits || []).concat(...lists).slice(0, max);
      },
      say(t) { const now = Date.now(); if (now - turns > 80) { turns = now; send({ say: String(t) }); } },
      // A value that can differ by site: { default: true, "default@RefArch": false }.
      here(v) { return v && typeof v === "object" && !Array.isArray(v) ? ("default@" + env.site in v ? v["default@" + env.site] : v.default) : v; },
      // A text in the default language. Formatting in it is left out.
      text(v) { v = first(v); if (v && typeof v === "object") v = v.source || v.markup || ""; return String(v == null ? "" : v).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); },
      link: (kind, id, t, catalog) => ({ link: { kind, id, catalog }, t: t == null ? String(id) : t }),
      when: (at) => ({ at: at instanceof Date ? at.getTime() : at }),
      good: tone("good"), bad: tone("bad"), quiet: tone("quiet")
    };
    self.tool = (t) => { mine = t; };
    self.addEventListener("message", async (e) => {
      const m = JSON.parse(e.data);
      if (m.do === "got") { const w = waiting.get(m.n); waiting.delete(m.n); if (w) { if (m.no) w.no(Object.assign(new Error(m.no), { status: m.status || 0 })); else w.ok(m.v); } return; }
      if (m.do === "load") {
        env = m.env || {};
        // Chrome doesn't say on which line a mistake in the writing is. The page can find out.
        try { importScripts(m.url); } catch (x) { if (x instanceof SyntaxError) self.postMessage("syntax"); else send({ failed: tell(x) }); return; }
        const t = mine && typeof mine === "object" ? mine : null;
        send({ is: t && Object.assign({}, t, { run: typeof t.run === "function" }) });
      }
      if (m.do === "run") {
        try { const r = await mine.run(bm, m.answers || {}); send({ done: r === undefined ? null : r }); } catch (x) { send({ failed: tell(x) }); }
      }
    });
    self.addEventListener("unhandledrejection", (e) => { e.preventDefault(); send({ failed: tell(e.reason) }); });
  }

  /* ---------- this page: starts the worker and passes messages on ---------- */
  const LARGE = 12e6, MANY = 30000;
  let port = null, worker = null, urls = [];
  const tell = (m) => port.postMessage(typeof m === "string" ? m : JSON.stringify(m));
  const file = (code) => { const u = URL.createObjectURL(new Blob([code], { type: "text/javascript" })); urls.push(u); return u; };
  function stop() { if (worker) worker.terminate(); worker = null; urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; }
  const fail = (m, line) => { stop(); tell({ failed: { m, line: line || 0 } }); };
  function load(m) {
    stop();
    let count = 0; const w = worker = new Worker(file("(" + engine + ")();"));
    // Out of the worker comes only text, not too much of it and not too often.
    w.onmessage = (e) => {
      if (w !== worker) return;
      if (typeof e.data !== "string") return;
      if (e.data === "syntax") { again(); return; }
      if (++count > MANY) { fail("It sent too many messages."); return; }
      if (e.data.length > LARGE) { fail("It gave back too much at once. Show fewer rows or shorter texts."); return; }
      tell(e.data);
    };
    w.onerror = (e) => { e.preventDefault(); if (w === worker) fail(String(e.message || "It stopped working.").replace(/^Uncaught /, ""), e.lineno); };
    const url = file(String(m.code));
    // On its own the file fails the same way, and then with the line.
    const again = () => { w.terminate(); const x = worker = new Worker(url); x.onerror = (e) => { e.preventDefault(); if (x === worker) fail(String(e.message || "").replace(/^Uncaught (?:SyntaxError: )?/, "") || "There's a mistake in the code.", e.lineno); }; };
    w.postMessage(JSON.stringify({ do: "load", url, env: m.env }));
  }
  // The first message, and only that one, brings the line to labs/own.js.
  addEventListener("message", (e) => {
    if (port || e.source !== parent || e.data !== "sfcc-box" || !e.ports[0]) return;
    port = e.ports[0];
    port.onmessage = (x) => {
      const m = JSON.parse(x.data);
      if (m.do === "stop") stop(); else if (m.do === "load") load(m); else if (worker) worker.postMessage(x.data);
    };
    tell({ ready: true });
  });
})();
