/* Tests for the copies of the code (labs/keep.js), with a small stand-in for the
   browser's IndexedDB. No browser, no dependencies: node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path"), { webcrypto } = require("node:crypto");

// Only what keep.js uses. A transaction ends once nothing was asked of it for a moment.
function indexed() {
  const data = {}, req = (t, fn) => { const r = {}; t.open++; setImmediate(() => { r.result = fn(); if (r.onsuccess) r.onsuccess(); setImmediate(() => { if (!--t.open && t.oncomplete) t.oncomplete(); }); }); return r; };
  const store = (t, s) => ({
    get: (k) => req(t, () => s.map.get(k)), getAll: () => req(t, () => [...s.map.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map((x) => x[1])), getAllKeys: () => req(t, () => [...s.map.keys()].sort()),
    put: (v, k) => req(t, () => { s.map.set(s.key ? v[s.key] : k, v); }), delete: (k) => req(t, () => { s.map.delete(k); }), clear: () => req(t, () => { s.map.clear(); }),
    openCursor() { const l = [...s.map.values()], r = {}; let i = 0; const step = () => { t.open++; setImmediate(() => { r.result = i < l.length ? { value: l[i++], continue: step } : null; r.onsuccess(); setImmediate(() => { if (!--t.open && t.oncomplete) t.oncomplete(); }); }); }; step(); return r; }
  });
  const db = { objectStoreNames: { contains: (n) => n in data }, createObjectStore: (n, o) => { data[n] = { map: new Map(), key: o && o.keyPath }; }, transaction() { const t = { open: 1, objectStore: (n) => store(t, data[n]) }; setImmediate(() => { if (!--t.open && t.oncomplete) t.oncomplete(); }); return t; } };
  return { data, open: () => { const r = { result: db }; setImmediate(() => { r.onupgradeneeded(); r.onsuccess(); }); return r; } };
}
function make() {
  const db = indexed(), self = {}, ctx = vm.createContext({ self, indexedDB: db, crypto: webcrypto, TextEncoder, TextDecoder, Response, Blob, CompressionStream, DecompressionStream, Date, setTimeout });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "keep.js"), "utf8"), ctx, { filename: "keep.js" });
  return { db, ask: (sfccKeep, more) => self.SFCCKEEP.handle(Object.assign({ sfccKeep }, more)), texts: () => db.data.texts.map.size };
}
const list = (id) => ({ app: { "a.js": [3, 1, id] } });

test("a copy, and what's in it", { timeout: 9000 }, async () => {
  const k = make(), [a, b] = await k.ask("put", { host: "one", texts: ["\ufeffvar a;\r\n", "b"] }); assert.deepEqual(JSON.parse(JSON.stringify(await k.ask("read", { ids: [a, b, "none"] }))), ["\ufeffvar a;\r\n", "b", null]);
  await k.ask("add", { host: "one", version: "v1", at: 1, files: { app: { "a.js": [3, 1, a], "b.js": [1, 1, b], "c.js": [1, 1, "lost"] } } });
  const l = await k.ask("last", { host: "one", version: "v1" }); assert.equal(l.n, 2); assert.equal(l.files.app["c.js"].length, 2, "a text that isn't there isn't promised"); assert.equal((await k.ask("all")).copies.length, 1); assert.equal(await k.ask("last", { host: "two", version: "v1" }), null);
});
test("clearing up never takes the texts of a copy that's being made", { timeout: 9000 }, async () => {
  const k = make(), [a] = await k.ask("put", { host: "one", texts: ["first"] }); await k.ask("add", { host: "one", version: "v1", at: 1, files: list(a) });
  const [b] = await k.ask("put", { host: "two", texts: ["second"] });
  await k.ask("drop", { host: "one" }); assert.equal(k.texts(), 1, "the other BM's text is still there, and the deleted one isn't");
  await k.ask("add", { host: "two", version: "v1", at: 2, files: list(b) }); assert.equal((await k.ask("last", { host: "two", version: "v1" })).n, 1);
  // Many copies: the oldest goes, and its text with it.
  for (let i = 3; i < 50; i++) { const [c] = await k.ask("put", { host: "two", texts: ["text " + i] }); await k.ask("add", { host: "two", version: "v1", at: i, files: list(c) }); }
  assert.equal((await k.ask("all")).copies.length, 40); assert.equal(k.texts(), 40);
  await k.ask("drop", {}); assert.equal(k.texts(), 0); assert.equal(k.db.data.fresh.map.size, 0);
});
test("deleting while a copy is being made: its texts go too", { timeout: 9000 }, async () => {
  const k = make(); await k.ask("put", { host: "one", texts: ["x", "y"] }); await k.ask("drop", { host: "one" }); assert.equal(k.texts(), 0);
  await assert.rejects(k.ask("nothing")); await assert.rejects(k.ask("constructor"));
});
