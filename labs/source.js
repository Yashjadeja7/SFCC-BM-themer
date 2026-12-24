/* Tools › Code: reading the code from BM. Used by the Code window and by the Logs.

     versions(again)              which code versions there are, and which is active
     pathOf(site)                 the site's cartridges, in the order BM looks
     filesOf(version, again)      a version's files: names, sizes and times
     textOf(version, cart, rel, size, at)   what's in one of them
     lines(place, n)              the lines around a place that an error names
     keep                         the copies on this computer (labs/keep.js)

   Names and sizes stay in the browser's memory (chrome.storage.session), the code
   itself only in the page, unless somebody switched on copies for this BM. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register || !L.code || !L.api || L.source) return;
  const C = L.code, DATA = "data/v99_9/", enc = encodeURIComponent, MIN = 60e3, FRESH = 5 * MIN, BIG = 1.5e6, KEEP = 3e6, ROOM = 60e6;
  const HOST = location.hostname;
  const said = (text) => Object.assign(new Error(text), { said: text });

  // Everybody gets the same answer while it's being asked, and for a while after.
  const going = new Map(), once = (key, fn) => { if (!going.has(key)) going.set(key, fn().finally(() => going.delete(key))); return going.get(key); };
  const memory = (what) => ["sfccCode", location.host, L.who(), what].join("|"), HOSTS = "sfccCodeHosts";
  const lists = new Map();

  // -> { list: [{ id, active, at, changed, mode }], sure }. sure: BM said which one is active.
  const versions = (again) => once("versions", async () => {
    const ask = async () => {
      let why;
      try {
        const j = await L.api(DATA + "code_versions?select=" + enc("(data.(id,active,activation_time,last_modification_time,compatibility_mode))")), l = (j.data || []).filter((v) => v && v.id);
        if (l.length) return { sure: l.some((v) => v.active), list: l.map((v) => ({ id: String(v.id), active: !!v.active, at: Date.parse(v.activation_time) || 0, changed: Date.parse(v.last_modification_time) || 0, mode: String(v.compatibility_mode || "") })) };
      } catch (e) { if (e.status === 401) throw e; why = e; }
      // The folder has a folder for each version, but not which one is active.
      const l = (await L.dav.list("Cartridges/", false).catch((e) => { throw e.status === 401 || !why ? e : why; })).filter((f) => f.dir && f.path !== "Cartridges").sort((a, b) => b.at - a.at);
      return { sure: false, list: l.map((f) => ({ id: f.name, active: false, at: 0, changed: f.at, mode: "" })) };
    };
    const v = again ? await ask() : await L.kept("code versions", 2 * MIN, ask);
    v.list.sort((a, b) => b.active - a.active || b.changed - a.changed);
    return v;
  });
  // The site's cartridges in their order; [] when BM doesn't say. Then the user can
  // paste them: that's kept until the browser closes.
  const pathOf = (site) => !site || site === "Site" ? Promise.resolve([]) : once("path " + site, async () => {
    const l = await L.kept("cartridge path of " + site, 10 * MIN, async () => C.order((await L.api(DATA + "sites/" + enc(site) + "?select=" + enc("(cartridges)"))).cartridges)).catch((e) => { if (e.status === 401) throw e; return []; });
    return l && l.length ? l : C.order(await L.mem.get(memory("path " + site)));
  });
  const setPath = (site, path) => L.mem.set(memory("path " + site), path.join(":"));
  // A version's files -> { at, files }.
  const filesOf = (version, again) => once("files " + version, async () => {
    const had = lists.get(version) || await L.mem.get(memory(version));
    if (!again && had && had.files && Date.now() - had.at < FRESH) { lists.set(version, had); return had; }
    const dir = "Cartridges/" + version + "/", got = { at: Date.now(), files: C.pack(await L.dav.list(dir, true), dir) };
    lists.set(version, got);
    if (JSON.stringify(got).length < KEEP) L.mem.set(memory(version), got);
    return got;
  });
  // One file in one version, without the rest: [size, time] or null.
  const statOf = async (version, cart, rel) => { try { const l = await L.dav.list("Cartridges/" + version + "/" + cart + "/" + rel, 0), f = l && l[0]; return f && !f.dir ? [f.size, f.at] : null; } catch (e) { if (e.status === 404) return null; throw e; } };

  // One file's text. In this page only, for as long as the file is the same; the
  // ones nobody looked at for the longest time go when it's too much.
  const texts = new Map(); let room = 0;
  const keyOf = (version, cart, rel, size, at) => [version, cart, rel, size, at].join("|");
  const hold = (key, t) => { if (texts.has(key)) room -= texts.get(key).length; texts.delete(key); texts.set(key, t); room += t.length; for (const [k, v] of texts) { if (room <= ROOM || k === key) break; texts.delete(k); room -= v.length; } return t; };
  const textOf = (version, cart, rel, size, at) => {
    const key = keyOf(version, cart, rel, size, at); if (texts.has(key)) return Promise.resolve(hold(key, texts.get(key)));
    return once("text " + key, async () => {
      if (size > BIG) throw said("This file is too big to show here.");
      return hold(key, size === 0 ? "" : (await L.dav.read("Cartridges/" + version + "/" + cart + "/" + rel, 0, size || BIG, undefined, true)).text);
    });
  };
  const putText = (version, cart, rel, size, at, t) => hold(keyOf(version, cart, rel, size, at), t);
  const hasText = (version, cart, rel, size, at) => texts.has(keyOf(version, cart, rel, size, at));

  // The lines around a place that an error names, "app_x/cartridge/a.js:12", as the
  // active version has them -> { version, sure, live, line, lines: [[number, text]] }.
  async function lines(place, n) {
    const m = /^([\w.-]+)\/(cartridge\/.+?)(?::(\d+))?$/.exec(place); if (!m) throw said("This place can't be read.");
    const v = await versions(), now = v.list[0]; if (!now) throw said("There's no code version.");
    const text = await textOf(now.id, m[1], m[2]).catch((e) => { throw e.status === 404 ? said("This file isn't in " + now.id + (v.sure ? ", the active version." : ".")) : e; });
    const all = L.syntax.linesOf(text), line = +m[3] || 0, from = Math.max(1, (line || 1) - n);
    return { version: now.id, sure: v.sure, live: now.at, line, cart: m[1], rel: m[2], text, lines: all.slice(from - 1, (line || 1) + n).map((s, i) => [from + i, s]) };
  }

  /* ---------- other BMs ---------- */
  // What's active on each BM where Code was open: names and sizes, for comparing.
  async function share(version, f) {
    const index = (await L.mem.get(HOSTS)) || {}; if (JSON.stringify(f).length >= KEEP) return;
    index[HOST] = { at: f.at, version, key: memory(version) }; L.mem.set(HOSTS, index);
  }
  const elsewhere = async () => Object.entries((await L.mem.get(HOSTS)) || {}).filter(([host]) => host !== HOST).map(([host, x]) => Object.assign({ host }, x));
  const filesThere = async (x) => { const f = await L.mem.get(x.key); if (!f || !f.files) throw said("That isn't in the browser's memory any more. Open Code there once more."); return f; };

  /* ---------- copies on this computer ---------- */
  const tell = (op, more) => new Promise((ok, no) => { try { chrome.runtime.sendMessage(Object.assign({ sfccKeep: op }, more), (r) => { const e = chrome.runtime.lastError; if (e || !r || r.bad) no(new Error(e && e.message || r && r.bad || "no answer")); else ok(r.v); }); } catch (e) { no(e); } });
  // Which files a copy has the text of: what people write, not what's built or packed.
  const worth = (rel, size) => size <= BIG && L.syntax.isText(rel) && !/^cartridge\/static\/|\.min\.|(^|\/)node_modules\//.test(rel);
  const keep = {
    worth, all: () => tell("all"), files: (id) => tell("files", { id }), drop: (what) => tell("drop", what || {}),
    // Texts of a copy: [fingerprint] -> [text or null].
    read: (ids) => tell("read", { ids }), last: (version) => tell("last", { host: HOST, version }), past: (cart, rel) => tell("past", { host: HOST, cart, rel }),
    /* Makes a copy of a version, or finds that nothing changed. Only what's new is
       read from BM. o: { version, live, at, files, step(done, of), signal }.
       -> { id, fresh: how many files were read, same: nothing changed, was: the copy
       before it and how many files are different: { id, at, n } }. */
    async copy(o) {
      const had = await tell("last", { host: HOST, version: o.version }), old = had ? had.files : {}, out = {}, todo = [];
      for (const c in o.files) { out[c] = {}; for (const r in o.files[c]) { const m = o.files[c][r], x = old[c] && old[c][r]; out[c][r] = m.slice(0, 2); if (!worth(r, m[0])) continue; if (x && x[2] && x[0] === m[0] && x[1] === m[1]) out[c][r].push(x[2]); else todo.push([c, r]); } }
      const save = (part, over) => tell("add", { host: HOST, version: o.version, at: o.at, live: o.live, files: out, part, over });
      let done = 0, batch = [], size = 0, lost = 0, bad = null; const flush = async () => { const b = batch; batch = []; size = 0; if (!b.length) return; const ids = await tell("put", { host: HOST, texts: b.map((x) => x[2]) }); b.forEach(([c, r], i) => { out[c][r][2] = ids[i]; }); };
      const next = todo.values(), off = () => o.signal && o.signal.aborted || bad;
      await Promise.all([1, 2, 3, 4].map(async () => { for (const [c, r] of next) { if (off()) return; try { const t = await textOf(o.version, c, r, out[c][r][0], out[c][r][1]); batch.push([c, r, t]); size += t.length; if (batch.length >= 40 || size > 1e6) await flush(); } catch (e) { if (e.status === 404) lost++; else bad = bad || e; } done++; if (o.step) o.step(done, todo.length); } }));
      if (todo.length) await flush().catch((e) => { bad = bad || e; });
      if (off()) { if (done && !(had && !had.part)) await save(true, had && had.part ? had.id : ""); throw bad || said("Stopped."); }
      const d = had && !had.part ? C.compare(old, out) : null, same = !!d && !(d.changed.length + d.added.length + d.gone.length + d.same.length);
      return { id: await save(false, had && (had.part || same) ? had.id : ""), fresh: todo.length - lost, same, was: d ? { id: had.id, at: had.seen, n: d.changed.length + d.added.length + d.gone.length } : null };
    }
  };

  L.source = { versions, pathOf, setPath, filesOf, statOf, textOf, putText, hasText, lines, share, elsewhere, filesThere, keep, BIG, KEEP, memory };
})();
