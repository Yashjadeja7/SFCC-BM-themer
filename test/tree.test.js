/* Tests for the Category map (labs/tree-lib.js). No browser, no dependencies:
   node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const window = {};
const ctx = vm.createContext({ window });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "tree-lib.js"), "utf8"), ctx, { filename: "tree-lib.js" });
const T = window.SFCCLABS.tree;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m || "not the same");

const cat = (id, parent, position, o) => Object.assign({ id, name: { default: id.replace(/^./, (x) => x.toUpperCase()) }, parent_category_id: parent, position, online: true, catalog_id: "shop" }, o);
const HITS = [cat("boots", "shoes", 2), cat("root", undefined, undefined), cat("mens", "root", 1), cat("sale", "root", 3, { online: false }), cat("womens", "root", 2), cat("shoes", "mens", 1), cat("shirts", "mens", 2), cat("sneakers", "shoes", 1), cat("outlet", "sale", 1)];
const start = (goods) => ({ cats: T.build(HITS).cats, goods: new Map(Object.entries(goods || {}).map(([k, [ids, n]]) => [k, { ids, placed: new Set(ids.slice(0, n === undefined ? ids.length : n)) }])) });
const under = (s, id) => (T.kids(s.cats).get(id) || []).join();
const run = (a, b) => T.steps(a, b).reduce(T.apply, a);

test("a tree from BM's list, whatever its order", () => {
  const { cats, top } = T.build(HITS);
  assert.equal(top, "root");
  eq(T.kids(cats).get("root"), ["mens", "womens", "sale"]);
  eq(T.path(cats, "boots"), ["mens", "shoes", "boots"]);
  assert.equal(T.pathText(cats, "boots"), "Mens › Shoes › Boots");
  const odd = T.build([cat("a", "b", 1), cat("b", "a", 1), cat("lost", "nowhere", 1), cat("c", "root", 1)], "root");
  assert.ok([...odd.cats.keys()].every((id) => id === "root" || T.isUnder(odd.cats, id, "root")), "circles and lost ones can be reached");
  assert.equal(T.build([cat("x", "top", 1)]).top, "top");
  assert.equal(T.build([]).top, "root");
});

test("where each one is drawn", () => {
  const { cats } = T.build(HITS), l = T.layout(cats, "root", new Set(["root", "mens"]));
  eq(l.nodes.map((n) => [n.id, n.x, n.y]), [["root", 0, 0], ["mens", 1, 0], ["shoes", 2, 0], ["shirts", 2, 1], ["womens", 1, 2], ["sale", 1, 3]]);
  eq([l.rows, l.cols], [4, 3]);
  eq(T.layout(cats, "root", new Set(["root", "mens", "shoes"]), T.withParents(cats, ["boots"])).nodes.map((n) => n.id), ["root", "mens", "shoes", "boots"]);
});

test("what's wrong with it", () => {
  const { cats } = T.build(HITS.map((h) => h.id === "shoes" ? Object.assign({}, h, { c_showInMenu: true }) : h));
  const t = T.troubles(cats, "root", new Map([["boots", 0], ["sneakers", 4], ["shoes", 0]]));
  eq([[...t.off], [...t.shut], [...t.empty]], [["sale"], ["outlet"], ["boots"]]);
  assert.ok(t.unlisted.has("mens") && !t.unlisted.has("shoes") && !t.unlisted.has("sale"));
  eq(T.find(cats, "root", "shoe"), ["shoes"]);
});

test("moving a category", () => {
  const a = start();
  let b = T.move(a, "boots", "womens");
  eq(T.steps(a, b), [{ do: "set", id: "boots", to: { parent: "womens", pos: 1 } }]);
  assert.equal(T.move(a, "mens", "boots"), a, "not into itself");
  assert.equal(T.move(a, "root", "mens"), a);
  assert.equal(T.move(a, "sale", "root"), a, "already last");
  assert.equal(T.move(a, "mens", "root", "womens"), a, "already in front of it");
  b = T.move(a, "sale", "root", "mens");
  assert.equal(under(b, "root"), "sale,mens,womens");
  eq(T.steps(a, b).map((s) => [s.id, s.to.pos]), [["sale", 1], ["mens", 2], ["womens", 3]]);
  eq(T.changes(a, b).map((c) => c.t), ["“Root”: its categories in another order"]);
  // Up goes down: shoes becomes the parent of what it was in.
  b = T.move(T.move(a, "shoes", "root"), "mens", "shoes");
  assert.equal(under(b, "shoes"), "sneakers,boots,mens");
  eq(T.steps(a, b).map((s) => s.id), ["shoes", "mens"]);
  eq(T.steps(b, a).map((s) => s.id), ["mens", "shoes"]);
  assert.equal(under(run(a, b), "shoes"), "sneakers,boots,mens");
});

test("a new category, and taking it back", () => {
  const a = start({ boots: [["1", "2"]] });
  assert.equal(T.idFor(a.cats, "root", "shoes", "Winter Boots é"), "shoes-winter-boots-e");
  assert.equal(T.idFor(a.cats, "root", "root", "Sale"), "sale-2");
  let b = T.create(a, "winter", "Winter", "womens");
  b = T.move(T.add(b, "winter", ["1"]), "boots", "winter");
  eq(T.steps(a, b).map((s) => s.do + " " + s.id), ["create winter", "set boots", "add 1"]);
  assert.equal(b.cats.get("winter").online, false);
  assert.equal(T.create(a, "a/b", "x", "root"), a);
  eq(T.steps(b, a).map((s) => s.do + " " + s.id), ["set boots", "delete winter"]);
  const c = T.uncreate(b, a, "winter");
  eq(T.steps(a, c), []);
});

test("products: one that moves is added before it's taken out", () => {
  const a = start({ boots: [["1", "2", "3"]], sale: [["9"]] });
  const b = T.take(T.add(a, "sale", ["2", "9"]), "boots", ["2"]);
  eq(T.steps(a, b), [{ do: "add", cat: "sale", id: "2" }, { do: "take", cat: "boots", id: "2" }]);
  eq(T.changes(a, b).map((c) => c.t), ["“Boots”: 1 product taken out", "“Sale”: 1 product added"]);
  eq(T.touched(a, b), { cats: [], goods: ["sale", "boots"] });
  assert.equal(T.add(a, "sale", ["9"]), a);
});

test("another order costs as few steps as it can", () => {
  const a = start({ boots: [["1", "2", "3", "4", "5"]], sale: [["a", "b", "c", "d"], 2] });
  const go = (cat, ids, before) => T.steps(a, T.sort(a, cat, ids, before)).map((s) => s.id + "→" + s.n);
  eq(go("boots", ["5"], "1"), ["5→1"]);
  eq(go("boots", ["1"]), ["1→5"]);
  assert.equal(go("boots", ["1", "2"], "5").length, 2);
  assert.equal(run(a, T.sort(a, "boots", ["1", "2"], "5")).goods.get("boots").ids.join(""), "34125");
  eq(go("sale", ["d"], "a"), ["d→1"], "the others keep having no position");
  eq(go("sale", ["d"], "c"), ["d→3"]);
  assert.equal(T.sort(a, "boots", ["2"], "3"), a);
});

test("whatever is done, the steps lead there, and back", () => {
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let round = 0; round < 400; round++) {
    const a = start({ boots: [["1", "2", "3", "4", "5", "6"], rnd(7)], sale: [["7", "8", "1"], rnd(4)], shirts: [[]] });
    let b = a;
    for (let i = 0; i < 1 + rnd(7); i++) {
      const ids = [...b.cats.keys()], one = () => ids[rnd(ids.length)], g = ["boots", "sale", "shirts"][rnd(3)], p = [String(1 + rnd(9)), String(1 + rnd(9))];
      b = [() => T.move(b, one(), one(), rnd(2) ? one() : ""), () => T.set(b, one(), { online: !!rnd(2) }), () => T.add(b, g, p), () => T.take(b, g, p), () => T.sort(b, g, p, rnd(3) ? String(1 + rnd(9)) : ""), () => T.create(b, "new" + rnd(3), "New", one())][rnd(6)]();
    }
    for (const [x, y] of [[a, b], [b, a]]) {
      const z = run(x, y);
      eq([...z.cats.keys()].sort(), [...y.cats.keys()].sort());
      y.cats.forEach((c, id) => assert.ok(T.sameCat(z.cats.get(id), c), id));
      y.goods.forEach((w, id) => { if (x.goods.has(id) || !x.cats.has(id)) assert.equal(z.goods.get(id).ids.filter((i) => z.goods.get(id).placed.has(i)).join() , w.ids.slice(0, z.goods.get(id).placed.size).join(), "round " + round + " " + id); });
      assert.ok([...z.cats.keys()].every((id) => T.isUnder(z.cats, id, "root")));
    }
    // Halfway, no product has lost all its categories.
    let s = a; const had = (x, id) => [...x.goods.values()].some((w) => w.ids.includes(id));
    for (const op of T.steps(a, b)) { s = T.apply(s, op); for (const id of ["1", "2", "7"]) if (had(a, id) && had(b, id)) assert.ok(had(s, id)); }
  }
});

test("a step as BM's API wants it", () => {
  eq(T.request({ do: "set", id: "a b", to: { online: false, parent: "root", pos: 2 } }, "my shop"), { method: "PATCH", path: "catalogs/my%20shop/categories/a%20b", body: { online: false, parent_category_id: "root", position: 2 } });
  eq(T.request({ do: "add", cat: "sale", id: "1/2" }, "shop"), { method: "PUT", path: "catalogs/shop/categories/sale/products/1%2F2", body: { catalog_id: "shop", category_id: "sale", product_id: "1/2" } });
  eq(T.request({ do: "rank", cat: "sale", id: "1", n: 3 }, "shop").body, { position: 3 });
  assert.equal(T.request({ do: "take", cat: "sale", id: "1" }, "shop").method, "DELETE");
  eq(T.request({ do: "create", id: "new", c: { id: "new", name: "New", parent: "root", pos: 4, online: false, menu: null } }, "shop").body, { id: "new", name: { default: "New" }, online: false, parent_category_id: "root", position: 4 });
});

test("the same as a file for BM's import", () => {
  const a = start({ boots: [["1", "2", "3"]], sale: [["9"], 0] });
  let b = T.move(T.set(a, "boots", { online: false, name: "Boots & <Co>" }), "boots", "womens");
  b = T.sort(T.take(T.add(b, "sale", ["1"]), "boots", ["1"]), "boots", ["3"], "2");
  const x = T.importFile(a, b, "shop");
  assert.match(x, /<catalog xmlns="http:\/\/www\.demandware\.com\/xml\/impex\/catalog\/2006-10-31" catalog-id="shop">/);
  assert.match(x, /<category category-id="boots">\s*<display-name xml:lang="x-default">Boots &amp; &lt;Co&gt;<\/display-name>\s*<online-flag>false<\/online-flag>\s*<parent>womens<\/parent>\s*<position>1\.0<\/position>\s*<\/category>/);
  assert.match(x, /<category-assignment category-id="sale" product-id="1"\/>/);
  assert.match(x, /category-id="boots" product-id="3">\s*<position>1\.0<[\s\S]*product-id="2">\s*<position>2\.0</);
  assert.match(x, /<category-assignment category-id="boots" product-id="1" mode="delete"\/>/);
  assert.equal((x.match(/<category /g) || []).length, 1, "only what changes");
});

test("BM's answers about products", () => {
  const g = T.goods([{ product_id: "b", position: 2 }, { product_id: "z" }, { product_id: "a", position: 1 }, { product_id: "c" }]);
  eq([g.ids, [...g.placed]], [["a", "b", "c", "z"], ["a", "b"]]);
  assert.ok(T.sameGoods(g, T.goods([{ product_id: "a", position: 5 }, { product_id: "b", position: 9 }, { product_id: "c" }, { product_id: "z" }])));
  eq(T.homes({ assigned_categories: [{ catalog_id: "shop", category_id: "sale" }, { catalog_id: "master", category_id: "x" }], primary_categories: [{ catalog_id: "shop", category_id: "sale" }] }, "shop"), { cats: ["sale"], main: "sale" });
  assert.equal(T.homes({}, "shop").cats, null, "BM didn't say");
  eq(T.readIds(' "123", 456;\n123\t789 '), ["123", "456", "789"]);
});

test("what was read during a save isn't lost, and isn't a change", () => {
  const a = start({ boots: [["1", "2"]] }), later = start({ boots: [["1", "2"]], sale: [["9"]] });
  const b = T.fill(a, later);
  eq(b.goods.get("sale").ids, ["9"]);
  assert.equal(T.fill(b, a), b);
  // Both sides get it: moving a product there still adds it before it's taken out.
  const c = T.take(T.add(b, "sale", ["1"]), "boots", ["1"]);
  eq(T.steps(b, c).map((s) => s.do + " " + s.cat), ["add sale", "take boots"]);
});

test("Undo leaves alone what others changed before you saved anyway", () => {
  const from = start({ boots: [["1", "2"]] }), to = T.set(T.add(from, "boots", ["3"]), "boots", { online: !from.cats.get("boots").online });
  // Meanwhile somebody gave it another name and put product 8 in.
  const cat = Object.assign({}, from.cats.get("boots"), { name: "Winter boots" }), goods = { ids: ["1", "2", "8"], placed: from.goods.get("boots").placed };
  const back = T.base(from, new Map([["boots", cat], ["sale", null]]), new Map([["boots", goods]]));
  let bm = T.base(from, new Map([["boots", cat]]), new Map([["boots", goods]]));
  T.steps(from, to).forEach((op) => { bm = T.apply(bm, op); });
  eq(T.steps(bm, back), [{ do: "set", id: "boots", to: { online: from.cats.get("boots").online } }, { do: "take", cat: "boots", id: "3" }]);
  assert.equal(back.cats.get("sale"), from.cats.get("sale"), "one that's gone stays as we knew it");
});

test("did BM take it?", () => {
  const set = { do: "set", id: "boots", to: { menu: null, pos: 3 } }, c = start({}).cats.get("boots");
  eq(T.request(set, "shop").body, { position: 3, c_showInMenu: null });
  assert.ok(T.took(set, Object.assign({}, c, { menu: null, pos: 9 })), "its place is looked at as an order");
  assert.ok(!T.took(set, Object.assign({}, c, { menu: true })));
  assert.ok(T.took({ do: "create", id: "x", c: { id: "x", name: "X", parent: "root", pos: 1, online: false, menu: null } }, { id: "x", name: "X", parent: "root", pos: 7, online: false, menu: false }));
  assert.ok(!T.took(set, null));
});
