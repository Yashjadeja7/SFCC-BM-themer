/* Tests for Translations (labs/words-lib.js). No browser, no dependencies:
   node --test test/  (Node 18 or newer). */
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const window = { TextDecoder }, ctx = vm.createContext({ window, TextDecoder, Uint8Array });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "words-lib.js"), "utf8"), ctx, { filename: "words-lib.js" });
const W = window.SFCCLABS.words, plain = (x) => JSON.parse(JSON.stringify(x));

const shoe = W.item("product", { id: "shoe", owning_catalog_id: "master", name: { default: "Red shoe", de: "Roter Schuh", "fr-FR": "Red shoe" }, short_description: { default: { source: "<p>Runs <b>fast</b></p>", markup: "x" } }, page_title: { default: "Shoe", "de-AT": "Schuh" }, page_url: { default: "red-shoe" } });
const hat = W.item("product", { id: "=hat", owning_catalog_id: "master", name: { default: "-Hat; \"big\"" } });
const cat = W.item("category", { id: "mens", catalog_id: "shop", name: { default: "Mens" }, description: "Everything for men" });
const all = [shoe, hat];

test("what's missing follows the storefront's fallback", () => {
  const s = (f, l) => W.look(shoe.vals[f], l).state;
  assert.equal(s("name", "de"), "own"); assert.equal(s("name", "de-AT"), "from", "de stands in for de-AT");
  assert.equal(s("name", "it"), "missing"); assert.equal(s("name", "fr-FR"), "same");
  assert.equal(s("name", "fr"), "missing", "fr-FR doesn't stand in for fr");
  assert.equal(s("long_description", "de"), "", "no original, nothing to translate");
  assert.equal(W.look({ default: "501", de: "501" }, "de").state, "own", "a number is the same in every language");
  assert.deepEqual(plain(W.tally(all, "de")), { missing: 2, same: 0, texts: 3, all: 4 });
  assert.deepEqual(plain(W.tally(all, "de", "name")), { missing: 1, same: 0, texts: 1, all: 2 });
  assert.deepEqual(plain(W.langs(all)), ["de", "de-AT", "fr-FR"]);
  assert.equal(W.item("category", { id: "x", name: { de_CH: "Hallo" } }).vals.name["de-CH"], "Hallo");
});

test("a list goes out and comes back the same", () => {
  const out = W.sheet(all, "de", ["missing"]);
  assert.deepEqual(plain(out[0]), ["ID", "Field", "Original", "de"]);
  assert.equal(out.length, 4);
  assert.deepEqual(plain(W.rows(W.csv(out))), plain(out), "also a cell that starts like a formula");
  assert.ok(!/(^|\n|,)"?[=\-+@]/.test(W.csv(out)), "nothing a spreadsheet would run");
  assert.deepEqual(plain(W.rows('ID;Field\r\na;"b;\n""c"""\r\n;\r\n')), [["ID", "Field"], ["a", 'b;\n"c"']], "semicolons, as Excel does in many countries");
  assert.equal(W.decode(Uint8Array.from([0x47, 0x72, 0xf6, 0xdf, 0x65])), "Größe"); assert.equal(W.decode(new TextEncoder().encode("Größe")), "Größe");
});

test("what a translated list changes, and what's left out", () => {
  const list = [["ID", "Field", "Original", "de"], ["shoe", "Short description", "<p>Runs <b>fast</b></p>", "<p>Läuft <b>schnell</b></p>"], ["shoe", "Name", "Red shoe", "Roter Schuh"], ["=hat", "Name", "-Hat; \"big\"", ""], ["gone", "Name", "x", "y"], ["shoe", "Colour", "x", "y"], ["shoe", "Page title", "Boot", "Stiefel"]];
  const b = W.back(list, all, ["de", "fr-FR"]);
  assert.equal(b.loc, "de"); assert.deepEqual(plain(b.changes.map((c) => [c.it.id, c.field, c.text])), [["shoe", "short_description", "<p>Läuft <b>schnell</b></p>"]]);
  assert.equal(b.empty, 1); assert.equal(b.same, 1); assert.deepEqual(plain(b.left.map((l) => l.why)), ["id", "field", "old"]);
  const broken = W.back([list[0], ["shoe", "Short description", "<p>Runs <b>fast</b></p>", "<p>Läuft schnell"]], all, ["de"]); assert.equal(broken.left[0].why, "tags");
  assert.equal(W.back([["a", "b"]], all, ["de"]), null); assert.equal(W.back([["ID", "Field", "Original", "xx"]], all, ["de"]), null);
});

test("the import file keeps the other languages", () => {
  const f = W.files([{ it: shoe, field: "name", text: "Rode <schoen>" }, { it: shoe, field: "page_title", text: "Schoen" }, { it: cat, field: "description", text: "Alles" }], "nl");
  assert.deepEqual(plain(f.map((x) => [x.catalog, x.texts])), [["master", 2], ["shop", 1]]);
  const x = f[0].xml;
  assert.ok(x.includes('<display-name xml:lang="x-default">Red shoe</display-name>') && x.includes('<display-name xml:lang="de">Roter Schuh</display-name>') && x.includes('<display-name xml:lang="nl">Rode &lt;schoen&gt;</display-name>'));
  assert.ok(x.includes('<page-title xml:lang="de-AT">Schuh</page-title>') && x.includes('<page-url xml:lang="x-default">red-shoe</page-url>'), "page attributes go along whole");
  assert.ok(!x.includes("short-description"), "only what changes");
  assert.ok(x.indexOf("page-title") < x.indexOf("page-url"));
  assert.ok(f[1].xml.includes('<category category-id="mens">\n        <description xml:lang="x-default">Everything for men</description>'));
});
