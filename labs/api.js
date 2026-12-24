/* Tools: how they read from the BM you're signed in to. Used by Search
   everything, Logs, jobs and files, Product images and the Category map.

     L.api(path, body, signal)   the API BM's own screens use (/s/-/dw/…)
     L.send(method, path, body)  the same, to change something there: only for
                                 the Save and Undo buttons in labs/tree.js
                                 and labs/prefs.js
     L.allows(path)              what BM lets you do there: ["GET", "PATCH"]
     L.dav.list / .read / .blob  BM's folders (Logs, Impex, …) over WebDAV
     L.dav.write / .remove       the only two that change something there: for
                                 the Upload and Undo buttons in labs/files.js
     L.bases()                   where BM's two applications are, for links
     L.mem                       chrome.storage.session, gone with the browser
     L.kept(name, ms, load)      what hardly changes, asked once in a while

   The others only read: lists and searches from the API, PROPFIND and GET from
   the folders. BM decides what each user may see, and where they may write. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.lib || L.api) return;

  // Six requests at a time, the rest waits its turn.
  function queue(max) {
    let busy = 0; const line = [];
    return async (job) => {
      if (busy < max) busy++; else await new Promise((go) => line.push(go));
      try { return await job(); } finally { const n = line.shift(); if (n) n(); else busy--; }
    };
  }

  /* ---------- memory that ends with the browser ---------- */
  const mem = {
    get: (key) => new Promise((ok) => { try { chrome.storage.session.get(key, (r) => { void chrome.runtime.lastError; ok(r && r[key]); }); } catch (e) { ok(undefined); } }),
    all: (keys) => new Promise((ok) => { try { chrome.storage.session.get(keys, (r) => { void chrome.runtime.lastError; ok(r || {}); }); } catch (e) { ok({}); } }),
    set: (key, v) => { try { chrome.storage.session.set({ [key]: v }, () => void chrome.runtime.lastError); } catch (e) {} },
    drop: (key) => { try { chrome.storage.session.remove(key, () => void chrome.runtime.lastError); } catch (e) {} }
  };

  // The menu only has what this user may open, so it tells who's asking: what was
  // read for one user isn't shown to the next. "" without a menu.
  function who() {
    try { const l = JSON.parse(document.querySelector(L.part("menu.data")).textContent); return Array.isArray(l) && l.length && L.search ? L.search.menuCode(l.map((e) => e.id)) : ""; } catch (e) { return ""; }
  }
  // Something small that hardly changes: from memory when it's not older than
  // `ms`, else from BM. What goes wrong isn't remembered.
  async function kept(name, ms, load) {
    const key = ["sfccKept", location.host, who(), name].join("|"), had = await mem.get(key);
    if (had && Date.now() - had.at < ms) return had.v;
    const v = await load();
    mem.set(key, { at: Date.now(), v });
    return v;
  }

  /* ---------- BM's API ---------- */
  // The same sign-in BM's screens do (lwccomponents/ecom-request-decorator.js):
  // the session cookie buys a short-lived token. BM's client ID is read from
  // that file, so a release that changes it doesn't break this. The token stays
  // in this variable and is never stored.
  let token = "", tokenEnd = 0, asking = null, client = "", seen = 0;
  async function clientId() {
    const any = document.querySelector('script[src*="/on/demandware.static/Sites-Site/-/default/"], link[href*="/on/demandware.static/Sites-Site/-/default/"]');
    const dir = any && /^.*?\/on\/demandware\.static\/Sites-Site\/-\/default\/[^/]+\//.exec(any.src || any.href);
    if (!dir || new URL(dir[0]).origin !== location.origin) throw new Error("no BM files");
    // The folder's name changes with each release, so this can be kept.
    const key = "sfccClient|" + dir[0], had = await mem.get(key);
    if (had) return client = had;
    const js = await (await fetch(dir[0] + "lwccomponents/ecom-request-decorator.js")).text();
    const id = /client_id['"]\s*,\s*['"]([\w-]{20,60})['"]/.exec(js);
    if (!id) throw new Error("no client");
    mem.set(key, id[1]);
    return client = id[1];
  }
  async function signIn() {
    const r = await fetch("/dw/oauth2/access_token", { method: "POST", body: new URLSearchParams({ client_id: client || await clientId(), grant_type: "urn:demandware:params:oauth:grant-type:client-id:dwsid:dwsecuretoken" }) });
    // Signed out, BM says 400 here.
    if (!r.ok) { seen = 0; throw Object.assign(new Error("sign-in"), { status: r.status === 400 ? 401 : r.status }); }
    const j = await r.json();
    token = j.access_token; tokenEnd = Date.now() + (j.expires_in - 30) * 1000; seen = Date.now();
  }
  const again = () => asking = asking || signIn().finally(() => { asking = null; });
  const signedIn = () => token && Date.now() < tokenEnd ? Promise.resolve() : again();
  // A token lives on after you sign out. This asks whether you still are.
  const stillIn = () => Date.now() - seen < 8000 ? Promise.resolve() : again();
  const apiTurn = queue(6);
  const ask = (method, path, body, signal, more) => apiTurn(async () => {
    for (let tries = 0; ; tries++) {
      await signedIn();
      const mine = token;
      const r = await fetch("/s/-/dw/" + path, { signal, method,
        headers: Object.assign({ Authorization: "Bearer " + mine }, body ? { "Content-Type": "application/json" } : {}, more), body: body ? JSON.stringify(body) : undefined });
      // One of BM's servers can stop accepting a token the others still take.
      // Get a new one, unless another request already did.
      if (r.status === 401 && tries < 2) { if (token === mine) token = ""; continue; }
      return r;
    }
  });
  const api = async (path, body, signal) => {
    const r = await ask(body ? "POST" : "GET", path, body, signal);
    if (!r.ok) throw Object.assign(new Error("api"), { status: r.status });
    return await r.json();
  };
  // Only asks; null when BM doesn't say.
  async function allows(path, signal) {
    const r = await ask("OPTIONS", path, null, signal), l = r.ok && r.headers.get("allow");
    return l ? l.split(",").map((x) => x.trim().toUpperCase()) : null;
  }
  // fault: BM's name for what's wrong ("CategoryNotFoundException"), said: its text.
  // more: headers of its own.
  async function send(method, path, body, more) {
    let r = await ask(method, path, body, null, more), f = r.ok ? null : await faultOf(r);
    // Some things may only be changed by who says which version they have seen.
    if (f && (r.status === 409 || r.status === 412) && /match|state|precondition/i.test(f.type)) {
      const now = await ask("GET", path), doc = now.ok ? await now.json() : {}, tag = now.headers.get("etag");
      if (tag || doc._resource_state) { r = await ask(method, path, body && doc._resource_state ? Object.assign({}, body, { _resource_state: doc._resource_state }) : body, null, Object.assign({}, more, tag ? { "If-Match": tag } : null)); f = r.ok ? null : await faultOf(r); }
    }
    if (f) throw Object.assign(new Error("api"), { status: r.status, fault: f.type, said: f.message });
    const t = await r.text();
    try { return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  async function faultOf(r) { let f = null; try { f = (await r.json()).fault; } catch (e) {} return { type: String(f && f.type || ""), message: String(f && f.message || "").slice(0, 300) }; }

  /* ---------- BM's folders ---------- */
  // Paths are relative to /Sites/: "Logs/", "Impex/src/feed.xml".
  const DAV = "/on/demandware.servlet/webdav/Sites/";
  const davUrl = (path) => DAV + String(path).split("/").map(encodeURIComponent).join("/");
  const davTurn = queue(6);
  // Signed out, these folders ask for a password, and the browser would show
  // its own box for that. So first make sure that you're signed in. (Asking
  // from background.js instead doesn't work: BM refuses an extension's origin
  // with a 403, whatever the user may see.)
  const EXACT = new TextDecoder("utf-8", { ignoreBOM: true });
  const davFetch = (path, o, signal) => davTurn(async () => {
    await stillIn();
    const r = await fetch(davUrl(path), Object.assign({ signal, cache: "no-store", redirect: "error" }, o));
    if (!r.ok) throw Object.assign(new Error("folder"), { status: r.status });
    return o.blob ? r.blob() : { whole: r.status === 200, text: o.exact ? EXACT.decode(await r.arrayBuffer()) : await r.text() };
  });
  // With progress, which fetch can't tell. part: 0-1.
  const davWrite = (path, blob, part, signal) => davTurn(async () => {
    await stillIn();
    await new Promise((ok, no) => {
      const x = new XMLHttpRequest(), fail = (status) => () => no(Object.assign(new Error("write"), { status }));
      x.open("PUT", davUrl(path));
      x.setRequestHeader("Content-Type", "application/octet-stream");
      if (part) x.upload.onprogress = (e) => { if (e.lengthComputable) part(e.loaded / e.total); };
      x.onload = () => x.status >= 200 && x.status < 300 ? ok() : fail(x.status)();
      x.onerror = x.onabort = fail(0);
      if (signal) { if (signal.aborted) return fail(0)(); signal.addEventListener("abort", () => x.abort(), { once: true }); }
      x.send(blob);
    });
  });
  const dav = {
    url: davUrl,
    // deep: everything below it too, in one answer. 0: only whether it's there.
    list: async (path, deep, signal) => L.logs.parseDav((await davFetch(path, { method: "PROPFIND", headers: { Depth: deep === 0 ? "0" : deep ? "infinity" : "1" } }, signal)).text),
    // Bytes from..to of a file. whole: BM sent all of it instead. exact: with the
    // invisible mark that some files begin with (BOM), for comparing and saving them.
    read: async (path, from, to, signal, exact) => {
      const r = await davFetch(path, { exact, headers: { Range: "bytes=" + from + "-" + Math.max(from, to - 1) } }, signal);
      return { text: r.text, whole: r.whole };
    },
    blob: (path, signal) => davFetch(path, { blob: true }, signal),
    write: davWrite,
    remove: async (path, signal) => { await davFetch(path, { method: "DELETE" }, signal); }
  };

  /* ---------- links ---------- */
  // { merchant: "/on/demandware.store/Sites-…/", admin: … }: only the
  // applications in this user's menu.
  function bases() {
    const out = {};
    let list = [];
    try { list = JSON.parse(document.querySelector(L.part("menu.data")).textContent); } catch (e) {}
    (Array.isArray(list) ? list : []).map((e) => e && e.url).concat([...document.querySelectorAll('a[href*="SelectedMenuItem="]')].map((a) => a.href)).forEach((x) => {
      let u; try { u = new URL(x, location.href); } catch (e) { return; }
      const app = L.bmPath(u.pathname).app;
      if (app && !out[app] && u.origin === location.origin) out[app] = u.pathname.replace(/[^/]+$/, "");
    });
    return out;
  }
  // The site the page is about.
  function siteId() {
    try { const s = JSON.parse(document.querySelector(L.part("page.state")).textContent); if (s && s.siteId) return s.siteId; } catch (e) {}
    return L.bmPath(location.pathname).site;
  }

  // Tools that can be opened from the search: id -> { items: [{ id, t, w }], open(id) }.
  Object.assign(L, { api, send, allows, queue, signedIn, mem, who, kept, dav, bases, siteId, tools: {} });
})();
