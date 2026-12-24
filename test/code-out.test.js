/* Tests for saving the code to a folder (labs/code-out.js), with a made-up folder.
   No browser, no dependencies: node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");

// A folder the way the browser gives it. bad: a name that can't be written.
function folder(name, bad) {
  const all = new Map(), none = () => Object.assign(new Error("none"), { name: "NotFoundError" });
  const text = (d) => typeof d === "string" ? d : Buffer.from(d).toString("utf8");
  return {
    name, all, async *keys() { yield* all.keys(); },
    async getDirectoryHandle(n, o) { if (!all.has(n)) { if (!o || !o.create) throw none(); all.set(n, folder(n, bad)); } return all.get(n); },
    async getFileHandle(n, o) { if (!all.has(n) && !(o && o.create)) throw none(); return { getFile: async () => ({ text: async () => all.get(n) }), createWritable: async () => { if (bad && bad.has(n)) throw new Error("name"); let s = ""; return { write: async (d) => { s += text(d); }, close: async () => { all.set(n, s); } }; } }; },
    async removeEntry(n) { if (!all.delete(n)) throw none(); }
  };
}
const tree = (d, at = "") => [...d.all].flatMap(([n, x]) => typeof x === "string" ? [at + n] : tree(x, at + n + "/")).sort();
const code = (d) => tree(d).filter((p) => p.startsWith("cartridges/")).map((p) => p.slice(11));
const textAt = (d, p) => p.split("/").reduce((x, n) => x.all.get(n), d);

let dir = null; const BOM = "\ufeff";
const window = { SFCCLABS: { source: { keep: { worth: (r) => /\.js$/.test(r) } }, dav: { blob: async () => new Blob(["picture"]) } }, showDirectoryPicker: async () => dir };
const ctx = vm.createContext({ window, TextEncoder, Uint8Array, Blob });
["code-lib.js", "syntax-lib.js", "review-lib.js", "code-out.js"].forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", f), "utf8"), ctx, { filename: f }));
const O = window.SFCCLABS.codeOut;
const FILES = () => ({ own: { "cartridge/a.js": [3, 1], "cartridge/b.js": [3, 1] }, base: { "cartridge/a.js": [3, 1], "cartridge/p.png": [7, 1] } });
const from = (files, more) => Object.assign({ version: "v1", live: true, at: 0, site: "RefArch", path: ["own", "base"], files, carts: Object.keys(files), built: false, text: async (c, r) => BOM + c + "/" + r }, more);

test("the first time, and again", async () => {
  dir = folder("code"); const r = await O.folder(from(FILES())); assert.equal(r.written, 3); assert.deepEqual(code(dir), ["base/cartridge/a.js", "own/cartridge/a.js", "own/cartridge/b.js"]); assert.equal(textAt(dir, "cartridges/own/cartridge/a.js"), BOM + "own/cartridge/a.js", "exactly as it is in BM"); assert.match(textAt(dir, "ABOUT.md"), /own:base/);
  const f = FILES(); f.own["cartridge/a.js"] = [4, 2]; delete f.own["cartridge/b.js"]; const s = await O.folder(from(f)); assert.deepEqual([s.written, s.kept, s.gone], [1, 1, 1]); assert.deepEqual(code(dir), ["base/cartridge/a.js", "own/cartridge/a.js"]);
});
test("fewer cartridges the next time: the others stay", async () => {
  dir = folder("code"); await O.folder(from(FILES(), { built: true })); assert.equal(code(dir).length, 4);
  const r = await O.folder(from(FILES(), { carts: ["own"] })); assert.equal(code(dir).length, 4); assert.deepEqual([r.gone, [...r.older]], [0, ["base"]]); assert.match(textAt(dir, "ABOUT.md"), /From an earlier copy.*base/);
  const f = FILES(); delete f.base["cartridge/a.js"]; const s = await O.folder(from(f, { carts: ["own"] })); assert.equal(s.gone, 1, "what's gone from BM goes, also there"); assert.equal(code(dir).length, 3);
});
test("stopped halfway, it goes on in the same folder", async () => {
  dir = folder("code"); let n = 0; const stop = () => { if (++n > 1) throw Object.assign(new Error("out"), { status: 401 }); };
  await assert.rejects(O.folder(from(FILES(), { text: async (c, r) => { stop(); return c + r; } }))); assert.ok(dir.all.has(".sfcc-code.json"));
  const r = await O.folder(from(FILES())); assert.equal(r.name, "code"); assert.equal(code(dir).length, 3); assert.ok(!dir.all.has("sfcc-code"));
});
test("a name that can't be written is said, and the rest is saved", async () => {
  dir = folder("code", new Set(["b.js"])); const r = await O.folder(from(FILES())); assert.deepEqual([r.written, [...r.failed], [...r.lost]], [2, ["own/cartridge/b.js"], []]);
  dir = folder("code", new Set([".sfcc-code.json"])); await assert.rejects(O.folder(from(FILES())), /couldn't write to this folder/); assert.equal(code(dir).length, 0);
});
test("somebody's own files are never touched", async () => {
  dir = folder("project"); dir.all.set("mine.txt", "mine"); const r = await O.folder(from(FILES())); assert.equal(r.name, "project/sfcc-code"); assert.equal(textAt(dir, "mine.txt"), "mine"); assert.equal(code(dir.all.get("sfcc-code")).length, 3);
  dir.all.get("sfcc-code").all.set("notes.txt", "x"); await O.folder(from(FILES())); assert.equal(textAt(dir, "sfcc-code/notes.txt"), "x");
  dir = folder("p"); dir.all.set("x", "x"); const inner = folder("sfcc-code"); inner.all.set("y", "y"); dir.all.set("sfcc-code", inner); await assert.rejects(O.folder(from(FILES())), /has other files/);
});
