/* Tools › Code: the copies of the code that people keep on their computer, to see
   later what changed. Runs in background.js, because a page's own storage belongs
   to BM; labs/source.js asks for everything here by message.

   Off until somebody switches it on in the Code window, for each BM on its own.
   Two stores in IndexedDB, in the extension's own corner of the browser:

     texts   what's in a file, packed, under a fingerprint of the text. A file that
             stays the same is there once, however many copies have it.
     lists   one for each time the code had changed: { id, host, version, at, seen,
             live, n, part, z }. z: { cartridge: { file: [size, time, fingerprint] } }.
     fresh   texts of a copy that's still being made: they come before their list,
             and nobody may clear them away meanwhile. "host|fingerprint" -> when.

   Nothing here asks BM or anybody else for anything. */
(function (root) {
  "use strict";
  if (root.SFCCKEEP) return;
  const NAME = "sfccCode", MOST = 40;          // copies of one version; then the oldest goes
  const wait = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const ended = (t) => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
  const DAY = 24 * 36e5;                       // a copy that takes longer than that was given up
  let db = null;
  const open = () => db = db || new Promise((ok, no) => {
    const r = indexedDB.open(NAME, 2);
    r.onupgradeneeded = () => { const has = r.result.objectStoreNames; if (!has.contains("texts")) r.result.createObjectStore("texts"); if (!has.contains("lists")) r.result.createObjectStore("lists", { keyPath: "id" }); if (!has.contains("fresh")) r.result.createObjectStore("fresh"); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); }; r.onerror = () => { db = null; no(r.error); };
  });
  const store = async (name, mode) => { const t = (await open()).transaction(name, mode || "readonly"); return [t.objectStore(name), t]; };

  const through = (data, s) => new Response(new Blob([data]).stream().pipeThrough(s)).arrayBuffer();
  const pack = (text) => through(text, new CompressionStream("gzip"));
  const unpack = async (z) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(await through(z, new DecompressionStream("gzip")));
  const print = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");

  const brief = (l) => ({ id: l.id, host: l.host, version: l.version, at: l.at, seen: l.seen, live: l.live, n: l.n, part: !!l.part });
  const lists = async () => (await wait((await store("lists"))[0].getAll())).sort((a, b) => b.at - a.at);
  const filesOf = async (l) => JSON.parse(await unpack(l.z));

  // Texts that no copy has any more go, except for those of a copy that's being made.
  async function sweep() {
    const used = new Set(); for (const l of await lists()) { const f = await filesOf(l); for (const c in f) for (const r in f[c]) if (f[c][r][2]) used.add(f[c][r][2]); }
    const t = (await open()).transaction(["texts", "fresh"], "readwrite"), s = t.objectStore("texts"), n = t.objectStore("fresh"), [ids, when, keys] = await Promise.all([wait(n.getAllKeys()), wait(n.getAll()), wait(s.getAllKeys())]);
    ids.forEach((id, i) => { if (Date.now() - when[i] < DAY) used.add(id.slice(id.lastIndexOf("|") + 1)); else n.delete(id); }); keys.forEach((k) => { if (!used.has(k)) s.delete(k); }); return ended(t);
  }
  async function settled(host) { const [n, t] = await store("fresh", "readwrite"); (await wait(n.getAllKeys())).forEach((id) => { if (!host || id.startsWith(host + "|")) n.delete(id); }); return ended(t); }
  // What changes the lists or clears up: one after the other.
  let turn = Promise.resolve(); const alone = (fn) => (m) => { const r = turn.then(() => fn(m)); turn = r.catch(() => {}); return r; };

  const DO = {
    // Every copy, the newest first, and how much room they take.
    async all() {
      const l = await lists(); let bytes = 0;
      if (l.length) { const [s] = await store("texts"); await new Promise((ok, no) => { const r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); bytes += c.value.byteLength; c.continue(); }; r.onerror = () => no(r.error); }); }
      return { copies: l.filter((x) => !x.part).map(brief), bytes: l.reduce((n, x) => n + x.z.byteLength, bytes) };
    },
    // The newest one of a version, also one that isn't complete.
    async last({ host, version }) { const l = (await lists()).find((x) => x.host === host && x.version === version); return l ? Object.assign(brief(l), { files: await filesOf(l) }) : null; },
    async files({ id }) { const l = await wait((await store("lists"))[0].get(id)); return l ? Object.assign(brief(l), { files: await filesOf(l) }) : null; },
    // One file through all copies of a BM: [{ id, version, at, live, m }]. m: [size, time, fingerprint] or null.
    async past({ host, cart, rel }) { const out = []; for (const l of await lists()) { if (l.host !== host || l.part) continue; const f = await filesOf(l); out.push({ id: l.id, version: l.version, at: l.at, live: l.live, m: f[cart] && f[cart][rel] || null }); } return out; },
    // texts -> their fingerprints.
    async put({ host, texts }) {
      const ids = await Promise.all(texts.map(print)), z = await Promise.all(texts.map(pack)), t = (await open()).transaction(["texts", "fresh"], "readwrite"), s = t.objectStore("texts"), n = t.objectStore("fresh");
      ids.forEach((id, i) => { s.put(z[i], id); n.put(Date.now(), host + "|" + id); }); await ended(t); return ids;
    },
    async read({ ids }) { const [s] = await store("texts"), z = await Promise.all(ids.map((id) => wait(s.get(id)))); return Promise.all(z.map((x) => x ? unpack(x) : null)); },
    // over: the copy this one takes the place of, because nothing changed since,
    // or because that one wasn't complete.
    add: alone(async ({ host, version, at, live, files, part, over }) => {
      const keys = new Set(await wait((await store("texts"))[0].getAllKeys())); let n = 0;
      for (const c in files) for (const r in files[c]) { const f = files[c][r]; if (f[2] && !keys.has(f[2])) f.length = 2; if (f[2]) n++; }
      const all = await lists(), was = all.find((x) => x.id === over), first = was && !was.part && !part ? was.at : at, id = was && !was.part && !part ? was.id : [host, version, at].join("|"), z = await pack(JSON.stringify(files)), [s, t] = await store("lists", "readwrite");
      if (was && was.id !== id) s.delete(was.id);
      s.put({ id, host, version, at: first, seen: at, live: live || 0, n, part: !!part, z });
      all.filter((x) => x.host === host && x.version === version && x.id !== id && x.id !== over).slice(MOST - 1).forEach((x) => s.delete(x.id));
      await ended(t); await settled(host); if (all.length >= MOST) await sweep(); return id;
    }),
    // One copy, all of one BM, or everything.
    drop: alone(async ({ id, host }) => {
      const all = await lists(), [s, t] = await store("lists", "readwrite"); all.forEach((x) => { if (id ? x.id === id : host ? x.host === host : true) s.delete(x.id); });
      await ended(t); if (!id) await settled(host); await sweep(); return true;
    })
  };
  root.SFCCKEEP = { handle: (msg) => Object.prototype.hasOwnProperty.call(DO, msg.sfccKeep) ? DO[msg.sfccKeep](msg) : Promise.reject(new Error("unknown")) };
})(self);
