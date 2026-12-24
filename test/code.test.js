/* Tests for Code (labs/code-lib.js). No browser, no dependencies: node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const window = {}, ctx = vm.createContext({ window });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "code-lib.js"), "utf8"), ctx, { filename: "code-lib.js" });
const C = window.SFCCLABS.code, plain = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x)), eq = (a, b, m) => assert.deepEqual(plain(a), b, m);

const DIR = "Cartridges/v2/", f = (p, size, at) => ({ path: DIR + p, name: p.split("/").pop(), dir: false, size: size || 10, at: at || 1000 });
const FILES = C.pack([{ path: "Cartridges/v2", dir: true }, { path: DIR + "app_custom", dir: true }, { path: DIR + "empty", dir: true }, f("notes.txt"),
  f("app_custom/cartridge/controllers/Cart.js"), f("app_custom/cartridge/scripts/tax.js", 20, 5000), f("app_custom/cartridge/scripts/hooks/basket.js"), f("app_custom/cartridge/scripts/hooks.json"), f("app_custom/package.json"),
  f("app_custom/cartridge/templates/fr_FR/cart/cart.isml"), f("plugin/cartridge/controllers/Cart.js"), f("plugin/cartridge/controllers/account.js"), f("plugin/steptypes.json"),
  f("base/cartridge/controllers/Cart.js"), f("base/cartridge/controllers/Account.js"), f("base/cartridge/templates/default/cart/cart.isml"), f("base/cartridge/models/cart/index.js"), f("spare/cartridge/controllers/Cart.js"), f("modules/server.js"), f("modules/server/render.js")], DIR);
const PATH = C.order("app_custom:plugin:gone:base");

test("the files of a version, and which one runs", () => {
  eq(Object.keys(FILES).sort(), ["app_custom", "base", "empty", "modules", "plugin", "spare"]);
  eq(FILES.app_custom["cartridge/scripts/tax.js"], [20, 5000]); assert.equal(C.countOf(FILES), 16);
  eq(C.newest(FILES), { at: 5000, cart: "app_custom", rel: "cartridge/scripts/tax.js" });
  const cart = C.layers(FILES, PATH).find((x) => x.rel === "cartridge/controllers/Cart.js");
  eq([cart.on, cart.off], [["app_custom", "plugin", "base"], ["spare"]]);
  eq(C.order(" a:b, a:c "), ["a", "b", "c"]); eq(C.order(undefined), []);
});
test("finding a file by words, by name first, and by what an error says", () => {
  const all = C.layers(FILES, PATH), names = (q) => C.find(all, q).map((x) => x.rel);
  assert.equal(names("cart.js")[0], "cartridge/controllers/Cart.js"); assert.equal(names("cart")[0], "cartridge/controllers/Cart.js");
  eq(names("app_custom/cartridge/scripts/tax.js:12"), ["cartridge/scripts/tax.js"]); eq(names("base account"), ["cartridge/controllers/Account.js"]); eq(names("nothing here"), []); assert.equal(names("accnt")[0].toLowerCase(), "cartridge/controllers/account.js"); eq(names("zqx"), []);
  assert.equal(names("").length, all.length);
});
test("where a require leads", () => {
  const to = (id, cart, rel) => C.lead(FILES, PATH, id, cart || "app_custom", rel || "cartridge/controllers/Cart.js");
  eq(to("*/cartridge/scripts/tax"), { cart: "app_custom", rel: "cartridge/scripts/tax.js" }); eq(to("*/cartridge/models/cart"), { cart: "base", rel: "cartridge/models/cart/index.js" });
  eq(to("~/cartridge/scripts/tax", "base"), { missing: true }); eq(to("../scripts/tax.js"), { cart: "app_custom", rel: "cartridge/scripts/tax.js" }); eq(to("./hooks/basket", "app_custom", "cartridge/scripts/hooks.json"), { cart: "app_custom", rel: "cartridge/scripts/hooks/basket.js" });
  eq(to("base/cartridge/models/cart"), { cart: "base", rel: "cartridge/models/cart/index.js" }); eq(to("server"), { cart: "modules", rel: "server.js" });
  assert.equal(to("dw/order/BasketMgr"), null); assert.equal(to("somethingElse"), null); eq(to("nowhere/cartridge/scripts/x"), { missing: true });
});
test("what a file uses", () => {
  const text = "var a = require('*/cartridge/scripts/tax');\n// require('*/cartridge/old')\nvar b = require(\"dw/web/URLUtils\"), c = require('*/cartridge/scripts/none');\nserver.extend(module.superModule);\nres.render('cart/cart', {});\n<isinclude template=\"cart/none\"/>";
  eq(C.uses(FILES, PATH, "plugin", "cartridge/controllers/Cart.js", text).map((u) => [u.name, u.line, u.to.cart || "missing"]), [["*/cartridge/scripts/tax", 1, "app_custom"], ["*/cartridge/scripts/none", 3, "missing"], ["cart/cart", 5, "app_custom"], ["cart/none", 6, "missing"], ["module.superModule", 0, "base"]]);
  eq(C.routes("server.get('Show', x); server.append('Hide'); server.replace(\"Add\", y); server.extend(module.superModule)"), { names: ["Show", "Add"], extends: true });
});
test("two versions, file by file", () => {
  const other = C.pack([f("app_custom/cartridge/controllers/Cart.js", 11), f("app_custom/cartridge/scripts/tax.js", 20, 6000), f("app_custom/new.js")], DIR), d = C.compare({ app_custom: FILES.app_custom }, other);
  eq([d.added.length, d.changed.map((x) => x.rel), d.same.map((x) => x.rel), d.gone.length], [1, ["cartridge/controllers/Cart.js"], ["cartridge/scripts/tax.js"], 4]);
});
test("two texts, line by line", () => {
  const d = (a, b) => C.diff(a.join("\n"), b.join("\n")).map((x) => x.is + x.s);
  eq(d(["a", "b", "c"], ["a", "x", "c"]), [" a", "-b", "+x", " c"]); eq(d([], ["a"]), ["+a"]); eq(d(["a"], ["a"]), [" a"]); assert.equal(C.diff("a\r\nb\r\n", "a\nb").every((x) => x.is === " "), true, "only the line ends differ");
  // Whatever the change: without the added lines it's the old text, without the removed ones the new.
  let seed = 5; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let i = 0; i < 300; i++) {
    const a = Array.from({ length: rnd(12) }, () => "l" + rnd(4)), b = a.filter(() => rnd(4)).flatMap((x) => rnd(5) ? [x] : [x, "n" + rnd(3)]), out = C.diff(a.join("\n"), b.join("\n"));
    if (a.length) eq(out.filter((x) => x.is !== "+").map((x) => x.s), a); if (b.length) eq(out.filter((x) => x.is !== "-").map((x) => x.s), b);
    out.forEach((x) => { if (x.a) assert.equal(x.s, a[x.a - 1]); if (x.b) assert.equal(x.s, b[x.b - 1]); });
  }
  assert.equal(C.diff(Array.from({ length: 900 }, (x, i) => "a" + i).join("\n"), Array.from({ length: 900 }, (x, i) => "b" + i).join("\n"), 500), null);
  eq(C.around(C.diff("1\n2\n3\n4\n5\n6", "1\n2\n3\nx\n5\n6"), 1).map((x) => x.skip || x.is + x.s), [2, " 3", "-4", "+x", " 5", 1]);
});
test("what's wrong with a version", () => {
  const t = C.troubles(FILES, PATH);
  eq([t.missing, t.spare], [["gone"], ["empty", "spare"]]); eq(t.letters.map((l) => l.map((x) => x.cart + ":" + x.rel.split("/").pop())), [["plugin:account.js", "base:Account.js"]]);
  const r = C.toRead(FILES, PATH); eq(r.config.map((x) => x.cart + "/" + x.rel), ["app_custom/package.json", "plugin/steptypes.json"]); eq(r.controllers.map((x) => x.rel), ["cartridge/controllers/Cart.js"]);
  const file = C.hooksFile(FILES, "app_custom", '{ "hooks": "./cartridge/scripts/hooks.json" }'); eq(file, { cart: "app_custom", rel: "cartridge/scripts/hooks.json", missing: false }); assert.equal(C.hooksFile(FILES, "app_custom", "{}"), null);
  const h = C.hooks(FILES, PATH, "app_custom", file.rel, '{ "hooks": [{ "name": "dw.ocapi.shop.basket.afterPOST", "script": "./hooks/basket.js" }, { "name": "app.tax", "script": "./hooks/none" }] }');
  eq(h.map((x) => [x.fn, x.to.rel || "missing"]), [["afterPOST", "cartridge/scripts/hooks/basket.js"], ["", "missing"]]); assert.equal(C.hooks(FILES, PATH, "app_custom", file.rel, "{ not json"), null);
  eq(C.steps(FILES, PATH, "plugin", '{ "step-types": { "script-module-step": [{ "@type-id": "custom.Tax", "module": "app_custom/cartridge/scripts/tax.js", "function": "run" }, { "@type-id": "custom.Old", "module": "plugin/cartridge/scripts/old.js" }] } }').map((x) => [x.step, x.fn, x.to.rel || "missing"]), [["custom.Tax", "run", "cartridge/scripts/tax.js"], ["custom.Old", "", "missing"]]);
  assert.ok(C.offers("exports.afterPOST = function () {}", "afterPOST")); assert.ok(!C.offers("exports.afterPOSTx = 1", "afterPOST"));
});
test("very different texts, and old controllers", () => {
  const L = (n, f) => Array.from({ length: n }, (x, i) => f(i)).join("\n") + "\n", a = L(6000, (i) => "line " + i), b = L(6000, (i) => i % 3 ? "line " + i : "other " + i), back = (d, sign) => d.filter((x) => x.is !== sign).map((x) => x.s).join("\n") + "\n";
  const t = Date.now(), d = C.diff(a, b); assert.ok(d, "4,000 lines changed, and still side by side"); assert.equal(back(d, "+"), a); assert.equal(back(d, "-"), b); assert.equal(d.filter((x) => x.is === " ").length, 4000); assert.ok(Date.now() - t < 1500, "in " + (Date.now() - t) + " ms");
  assert.equal(C.diff(a, L(6000, (i) => "other " + i)), null); assert.equal(back(C.diff("\ufeffa\nb\n", "a\nc\n"), "-"), "a\nc\n");
  let x = 7; const some = (n) => (x = x * 1103515245 + 12345 & 0x7fffffff) % n; for (let i = 0; i < 300; i++) { const p = L(some(30) + 1, () => "s" + some(6)), q = L(some(30) + 1, () => "s" + some(6)), e = C.diff(p, q, i % 2 ? 4 : 1500); if (e) { assert.equal(back(e, "+"), p); assert.equal(back(e, "-"), q); e.forEach((y) => { if (y.a) assert.equal(p.split("\n")[y.a - 1], y.s); if (y.b) assert.equal(q.split("\n")[y.b - 1], y.s); }); } }
  assert.deepEqual(plain(C.routes("exports.Show = guard.ensure(['get'], show);\n// server.get('No', x)\nserver.get(\n  'Begin', x);").names).sort(), ["Begin", "Show"]);
  const f = { a: { "cartridge/x.js": [1, 1] }, b: { "cartridge/x.js": [1, 1] } }; assert.deepEqual(plain(C.uses(f, C.anywhere(f), "a", "cartridge/x.js", "module.superModule;")), []); assert.equal(C.uses(f, ["a"], "a", "cartridge/x.js", "module.superModule;")[0].to.missing, true);
});
