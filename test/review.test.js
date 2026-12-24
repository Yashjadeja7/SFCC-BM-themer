/* Tests for understanding and reviewing code (labs/review-lib.js).
   No browser, no dependencies: node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), { execFileSync } = require("node:child_process");
const window = {}, ctx = vm.createContext({ window });
["code-lib.js", "syntax-lib.js", "review-lib.js"].forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", f), "utf8"), ctx, { filename: f }));
const { code: C, review: R } = window.SFCCLABS, plain = (x) => JSON.parse(JSON.stringify(x)), eq = (a, b, ...m) => assert.deepEqual(plain(a), b, ...m);

test("the folder tree", () => {
  const t = R.tree(["package.json", "cartridge/scripts/b.js", "cartridge/scripts/cart/a10.js", "cartridge/scripts/cart/a9.js", "cartridge/templates/default/cart/cart.isml"]);
  eq(t.files, ["package.json"]); eq(t.dirs.map((d) => d.name), ["cartridge"]);
  eq(t.dirs[0].dirs.map((d) => [d.name, d.path]), [["scripts", "cartridge/scripts"], ["templates/default/cart", "cartridge/templates/default/cart"]], "folders with one folder in them are one line");
  eq(t.dirs[0].dirs[0].dirs[0].files, ["cartridge/scripts/cart/a9.js", "cartridge/scripts/cart/a10.js"]);
  eq(R.tree([]), { name: "", path: "", files: [], dirs: [] });
});
test("what a file is for", () => {
  assert.match(R.whatIs("cartridge/controllers/Cart.js"), /begin with Cart-/); assert.match(R.whatIs("cartridge/templates/resources/cart_de.properties"), /Texts/); assert.match(R.whatIs("cartridge/scripts/helpers/x.js"), /helper/); assert.match(R.whatIs("cartridge/scripts/x.js"), /script/); assert.match(R.whatIs("server/route.js", "modules"), /toolbox/); assert.equal(R.whatIs("cartridge/what.bin"), "");
});
test("a page's address leads to its controller", () => {
  const p = { controller: "Cart", route: "Show" };
  eq(R.pageOf("Cart-Show"), p); eq(R.pageOf("https://shop.example/on/demandware.store/Sites-RefArch-Site/en_US/Cart-Show?pid=1&x=A-B"), p); eq(R.pageOf("/s/RefArch/Cart-Show/"), p);
  ["", "cart", "https://shop.example/mens/red-shirt", "app_x/Cart-Show", "2026-12"].forEach((s) => assert.equal(s === "https://shop.example/mens/red-shirt" ? null : R.pageOf(s), null, s));
});

const BASE = "var server = require('server');\n\nserver.get(\n    'Begin',\n    x);\nserver.get('Show', server.middleware.https, consentTracking.consent, csrfProtection.generateToken, function (req, res, next) {\n    res.render('cart/cart', model);\n    next();\n});\nserver.get('Other', function (req, res, next) {\n    res.render('other');\n});\nmodule.exports = server.exports();";
const PLUGIN = "var server = require('server');\nserver.extend(module.superModule);\nserver.prepend('Show', function (req, res, next) { next(); });\nserver.append('Show', function (req, res, next) {\n    var viewData = res.getViewData();\n    viewData.wish = 1;\n    next();\n});";
const OWN = "server.extend(module.superModule);\nserver.append('Show', cache.applyDefaultCache, function (req, res, next) {\n    next();\n});\nserver.prepend('Show', (req, res, next) => {\n    next();\n});";
test("which code answers a page, in the order it runs", () => {
  eq(R.routeIn(BASE, "Begin").map((x) => [x.line, x.to, x.steps]), [[3, 5, []]], "also when its name is on the next line"); const base = R.routeIn(BASE, "Show")[0]; assert.equal(base.line, 6); eq(base.steps.map((x) => x[0]), ["server.middleware.https", "consentTracking.consent", "csrfProtection.generateToken"]); assert.match(base.steps[0][1], /secure/); eq(base.render, ["cart/cart"], "only what this route shows");
  eq(R.routeIn(PLUGIN, "Show").map((x) => [x.how, x.line, x.data]), [["prepend", 3, []], ["append", 4, ["wish"]]]);
  const all = [{ cart: "own", text: OWN }, { cart: "plugin", text: PLUGIN }, { cart: "base", text: BASE }], c = R.chain(all, "Show");
  eq(c.runs.map((x) => x.cart + " " + x.how), ["own prepend", "plugin prepend", "base get", "plugin append", "own append"]); assert.equal(c.cut, ""); eq(c.never, []);
  const r = R.chain([{ cart: "own", text: "server.extend(module.superModule);\nserver.replace('Show', function (req, res, next) {\n});" }, all[1], all[2]], "Show");
  eq(r.runs.map((x) => x.cart + " " + x.how), ["own replace"]); eq(r.never.map((x) => x.cart), ["plugin", "plugin", "base"]);
  const cut = R.chain([all[0], { cart: "stop", text: "server.get('Show', function (req, res, next) {\n});" }, all[2]], "Show"); assert.equal(cut.cut, "stop"); eq(cut.runs.map((x) => x.cart), ["own", "stop", "own"]); eq(cut.never.map((x) => x.cart), ["base"]);
  eq(R.chain(all, "Nothing"), { runs: [], base: null, never: [], cut: "" });
});

test("what's worth a second look", () => {
  const see = (rel, text, only) => plain(R.look(rel, text, only)).map((x) => x.line + " " + x.what), CTRL = "cartridge/controllers/Order.js", JS = "cartridge/scripts/a.js", T = "cartridge/templates/default/a.isml";
  eq(see(JS, "// debugger\nvar a = 1;\ndebugger;"), ["3 Left over from testing"]);
  eq(see(JS, "var apiKey = 'sk12345678901';\nvar password = 'field.password';\nvar token = getToken();"), ["1 A password or key in the code?"]);
  eq(see(CTRL, "var o = OrderMgr.getOrder(req.querystring.orderNo);\nvar p = OrderMgr.getOrder(no, token);\nvar q = OrderMgr.getOrder(get(1));"), ["1 An order by its number alone", "3 An order by its number alone"]); eq(see(JS, "OrderMgr.getOrder(no);"), []);
  eq(see(JS, "var l = OrderMgr.searchOrders('', null);\nwhile (l.hasNext()) {}"), ["1 A list of records that's never closed"]); eq(see(JS, "var l = OrderMgr.searchOrders('', null);\nwhile (l.hasNext()) {}\nl.close();"), []);
  eq(see(CTRL, "server.post('A', server.middleware.https, function () {});\nserver.post(\n    'B', csrfProtection.validateAjaxRequest,\n    function () {});\nserver.post('C',\n    csrfProtection.validateRequest,\n    function () {});"), ["1 A form that isn't checked for forged requests"]);
  eq(see(T, "<isprint value=\"${pdict.x}\" encoding=\"off\" />\n<a href=\"http://x.example\">"), ["1 Put into the page as it is", "2 An address without https"]);
  eq(see("cartridge/a.json", "{ \"a\": 1, }"), ["1 This isn't valid JSON"]); eq(see("cartridge/a.json", "\ufeff{}"), []);
  eq(see("cartridge/static/default/js/a.js", "debugger;"), []); eq(see("cartridge/scripts/lib/x.js", "debugger;"), []); eq(see(JS, "debugger;\ndebugger;", new Set([2])), ["2 Left over from testing"]);
  R.RULES.concat(R.WHOLE).forEach((r) => { const [what, why] = r.filter((x) => typeof x === "string"); assert.ok(what && why.endsWith(".") && !what.endsWith("."), what); });
});
test("nothing in this extension's own code looks like a mistake", () => { const l = ["code-lib.js", "tree-lib.js", "search-lib.js", "logs-lib.js"].flatMap((f) => R.look("cartridge/scripts/" + f, fs.readFileSync(path.join(__dirname, "..", "labs", f), "utf8")).filter((x) => x.level > 1)); eq(l, []); });

test("where a word comes from", async () => {
  const T = { "own/cartridge/controllers/Cart.js": "var server = require('server');\nvar totals = require('*/cartridge/scripts/totals');\nvar pick = require('*/cartridge/scripts/totals').getTax;\nvar BasketMgr = require('dw/order/BasketMgr');\nvar base = module.superModule;\nfunction mine() {}\n", "own/cartridge/scripts/totals.js": "var base = module.superModule;\nbase.getTax = function () {};\nmodule.exports = base;", "base/cartridge/scripts/totals.js": "function getTotals() {}\nmodule.exports = { getTotals: getTotals };", "base/cartridge/controllers/Cart.js": "function old() {}", "modules/server.js": "module.exports = {};" }, files = {};
  Object.keys(T).forEach((p) => { const i = p.indexOf("/"); (files[p.slice(0, i)] = files[p.slice(0, i)] || {})[p.slice(i + 1)] = [1, 1]; });
  const o = { files, path: ["own", "base"], cart: "own", rel: "cartridge/controllers/Cart.js", text: T["own/cartridge/controllers/Cart.js"], read: async (c, r) => T[c + "/" + r] }, at = async (word, of) => { const w = plain(await R.whereIs(Object.assign({ word, of: of || "" }, o))); return w && (w.api ? w.api + "#" + w.member : w.cart + "/" + w.rel.split("/").pop() + ":" + w.line + (w.sure ? "" : "?")); };
  assert.equal(await at("getTotals", "totals"), "base/totals.js:1", "through the file that builds on it"); assert.equal(await at("getTax", "totals"), "own/totals.js:2"); assert.equal(await at("pick"), "own/totals.js:2"); assert.equal(await at("totals"), "own/totals.js:1"); assert.equal(await at("nothing", "totals"), "own/totals.js:1?");
  o.path = C.anywhere(files); assert.equal(await at("old", "base"), null, "without the path nobody knows what's below"); assert.equal(await at("getTax", "totals"), "own/totals.js:2"); o.path = ["own", "base"];
  assert.equal(await at("getCurrentBasket", "BasketMgr"), "dw.order.BasketMgr#getCurrentBasket"); assert.equal(await at("BasketMgr"), "dw.order.BasketMgr#"); assert.equal(await at("mine"), "own/Cart.js:6"); assert.equal(await at("old", "base"), "base/Cart.js:1"); assert.equal(await at("superModule", "module"), "base/Cart.js:1"); assert.equal(await at("server"), "modules/server.js:1"); assert.equal(await at("who", "knows"), null); assert.equal(await at("unknown"), null);
  assert.match(R.apiOf("dw/order/BasketMgr").says, /basket/); assert.match(R.apiOf("dw/order/BasketMgr").url, /dw\.order\.BasketMgr\.html$/);
});
test("strings that lead somewhere", () => {
  const files = { own: { "cartridge/templates/resources/cart.properties": [1, 1] }, base: { "cartridge/controllers/Cart.js": [1, 1], "cartridge/templates/resources/cart.properties": [1, 1], "cartridge/templates/resources/cart_de.properties": [1, 1] } };
  eq([...R.strings(files, ["own", "base"], "URLUtils.url('Cart-Show', 'a', 1); URLUtils.https('Gone-Show'); Resource.msg('label.cart', 'cart', null)")], [["Cart-Show", { page: { controller: "Cart", route: "Show" } }], ["label.cart", { key: "label.cart", bundle: "cart" }]]);
  eq(R.bundles(files, ["own", "base"], "cart").map((x) => x.cart), ["own", "base"]); eq(R.property("# x\nlabel.cart.a=No\nlabel.cart = Your cart: all\n", "label.cart"), { line: 3, value: "Your cart: all" }); assert.equal(R.property("a=1", "b"), null);
});
test("a patch that git takes", () => {
  const a = Array.from({ length: 30 }, (x, i) => "line " + (i + 1)).join("\n") + "\n", b = a.replace("line 5\n", "line five\nand more\n").replace("line 25\n", ""), d = C.diff(a, b), p = R.patch("app_x/cartridge/a.js", a, b, "changed");
  eq(R.stat(d), { plus: 2, minus: 2 }); assert.match(p, /^diff --git a\/app_x\/cartridge\/a\.js b\/app_x\/cartridge\/a\.js\n--- a\/.*\n\+\+\+ b\/.*\n@@ -2,7 \+2,8 @@\n/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sfcc-patch-")), git = (...x) => execFileSync("git", ["-c", "core.autocrlf=false", ...x], { cwd: dir, encoding: "utf8" });
  try {
    fs.mkdirSync(path.join(dir, "app_x/cartridge"), { recursive: true }); fs.writeFileSync(path.join(dir, "app_x/cartridge/a.js"), a); fs.writeFileSync(path.join(dir, "app_x/cartridge/old.js"), "x\n"); git("init", "-q");
    fs.writeFileSync(path.join(dir, "p.patch"), p + R.patch("app_x/cartridge/new.js", "", "one\ntwo\n", "added") + R.patch("app_x/cartridge/old.js", "x\n", "", "gone")); git("apply", "p.patch");
    assert.equal(fs.readFileSync(path.join(dir, "app_x/cartridge/a.js"), "utf8"), b); assert.equal(fs.readFileSync(path.join(dir, "app_x/cartridge/new.js"), "utf8"), "one\ntwo\n"); assert.ok(!fs.existsSync(path.join(dir, "app_x/cartridge/old.js")));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test("a patch that git takes, whatever the files are like", () => {
  const lines = (n, f) => Array.from({ length: n }, (x, i) => f(i)).join("\n") + "\n", win = (s) => s.replace(/\n/g, "\r\n"), big = lines(3000, (i) => "old " + i), other = lines(3000, (i) => "new " + i);
  // name: [the old file, the new one, what git should have made of it].
  const CASES = {
    "win": [win("a\nb\nc\n"), win("a\nB\nc\n")], "win-to-unix": [win("a\nb\nc\n"), "a\nB\nc\n", win("a\nB\nc\n")], "unix-to-win": ["a\nb\nc\n", win("a\nB\nc\nd\n"), "a\nB\nc\nd\n"], "mixed": ["a\r\nb\nc\r\nd\n", "a\r\nb\nc\r\nD\n"],
    "no-end": ["a\nb", "a\nB"], "gets-end": ["a\nb", "a\nb\nc\n"], "loses-end": ["a\nb\nc\n", "a\nb"], "only-end": ["x\na\nb", "y\na\nb\n"], "bom": ["\ufeffa\nb\nc\n", "\ufeffa\nb\nC\n"], "bom-first": ["\ufeffa\nb\n", "\ufeffA\nb\n"],
    "to-empty": ["a\nb\n", ""], "from-empty": ["", "a\nb\n"], "all-new": [big, other], "top": ["a\nb\nc\nd\ne\nf\n", "x\na\nb\nc\nd\ne\nf\n"], "far": [lines(400, (i) => "l" + i), lines(400, (i) => i === 3 || i === 390 ? "changed" : "l" + i)]
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sfcc-patch-")), git = (...x) => execFileSync("git", ["-c", "core.autocrlf=false", ...x], { cwd: dir, encoding: "utf8" });
  try {
    git("init", "-q"); let all = ""; for (const k in CASES) { fs.writeFileSync(path.join(dir, k), CASES[k][0]); const p = R.patch(k, CASES[k][0], CASES[k][1], "changed"); assert.ok(p, k); all += p; }
    all += R.patch("empty-new", "", "", "added") + R.patch("new", "", "a\r\nb", "added"); fs.writeFileSync(path.join(dir, "gone"), "a\nb"); fs.writeFileSync(path.join(dir, "empty-gone"), ""); all += R.patch("gone", "a\nb", "", "gone") + R.patch("empty-gone", "", "", "gone");
    fs.writeFileSync(path.join(dir, "p.patch"), all); git("apply", "--whitespace=nowarn", "p.patch");
    for (const k in CASES) assert.equal(JSON.stringify(fs.readFileSync(path.join(dir, k), "utf8")), JSON.stringify(CASES[k][2] === undefined ? CASES[k][1] : CASES[k][2]), k);
    assert.equal(fs.readFileSync(path.join(dir, "new"), "utf8"), "a\r\nb"); assert.equal(fs.readFileSync(path.join(dir, "empty-new"), "utf8"), ""); ["gone", "empty-gone"].forEach((f) => assert.ok(!fs.existsSync(path.join(dir, f)), f));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  assert.equal(R.patch("a", win("a\nb\n"), "a\nb\n", "changed"), "", "only the line ends"); assert.equal(R.patch("a", "a\n", "a\n", "changed"), "");
});
test("routes the way SFRA writes them, and the way before it", () => {
  const SFRA = "'use strict';\n\nvar server = require('server');\n\nserver.get(\n    'Begin',\n    server.middleware.https,\n    consentTracking.consent,\n    csrfProtection.generateToken,\n    function (req, res, next) {\n        if (x) {\n            res.redirect(URLUtils.url('Cart-Show'));\n            return next();\n        }\n        res.render('checkout/checkout', { order: y });\n        return next();\n    }\n);\n\nserver.post( // the form\n    // what it is\n    'Submit',\n    function (req, res, next) {\n        res.render('other');\n    }\n);\n\nmodule.exports = server.exports();";
  const b = R.routeIn(SFRA, "Begin"); assert.equal(b.length, 1); assert.equal(b[0].line, 5); eq(b[0].steps.map((x) => x[0]), ["server.middleware.https", "consentTracking.consent", "csrfProtection.generateToken"]); eq(b[0].render, ["checkout/checkout"]); assert.equal(R.routeIn(SFRA, "Submit")[0].line, 20); eq(R.routeIn(SFRA, "Submit")[0].render, ["other"]);
  eq(R.look("cartridge/controllers/A.js", SFRA).map((x) => [x.line, x.what]), [[20, "A form that isn't checked for forged requests"]]);
  const OLD = "'use strict';\nvar guard = require('~/cartridge/scripts/guard');\nfunction show() {\n    app.getView({ Basket: b }).render('checkout/cart/cart');\n}\nfunction save() {\n    require('~/cartridge/scripts/util/Response').renderJSON({});\n}\n// exports.Old = guard.ensure(['get'], show);\nexports.Show = guard.ensure(['get', 'https'], show);\nexports.Save = guard.ensure([\n    'post', 'https', 'loggedIn'\n], save);";
  const s = R.routeIn(OLD, "Show"); assert.equal(s.length, 1); eq([s[0].how, s[0].line, s[0].to, s[0].render, s[0].steps.map((x) => x[0])], ["old", 3, 5, ["checkout/cart/cart"], ["get", "https"]]); eq([R.routeIn(OLD, "Save")[0].line, R.routeIn(OLD, "Save")[0].json, R.routeIn(OLD, "Save")[0].steps.map((x) => x[0])], [6, true, ["post", "https", "loggedIn"]]); eq(R.routeIn(OLD, "Old"), []);
  const c = R.chain([{ cart: "own", text: OLD }, { cart: "base", text: OLD }], "Show"); assert.equal(c.base.cart, "own"); eq(c.never.map((x) => x.cart), ["base"]);
});
test("a note stays with its line", () => {
  assert.equal(R.print("a\nb"), R.print("a\nb")); assert.notEqual(R.print("a\nb"), R.print("a\nc")); assert.match(R.print(""), /^[a-z0-9]+$/);
  assert.equal(R.follow({ line: 2, s: "b" }, "a\n  b\nc"), 2); assert.equal(R.follow({ line: 2, s: "b" }, "x\ny\na\nb"), 4); assert.equal(R.follow({ line: 5, s: "b" }, "b\nx\nx\nb\nx"), 4, "the nearest one"); assert.equal(R.follow({ line: 2, s: "b" }, "a"), 0);
});
test("texts for people and for an AI", () => {
  const r = R.report({ from: "one", to: "two", files: [{ path: "a/x.js", is: "changed", stat: { plus: 1, minus: 2 }, seen: true, notes: [{ line: 3, s: "var a;", text: "Why?" }] }, { path: "a/y.js", is: "added" }] });
  assert.match(r, /2 files, 1 reviewed/); assert.match(r, /a\/x\.js\n  Line 3: Why\?\n    > var a;/); assert.match(r, /New:\n  a\/y\.js/);
  const s = R.forAI({ version: "v1", path: ["own", "base"], ask: "What does this do?", files: [{ path: "own/a.js", text: "var a = '```';\r\n", others: ["own", "base"] }] });
  assert.match(s, /own, base/); assert.match(s, /also in: base/); assert.match(s, /own\/a\.js\n````js\nvar a = '```';\n````/);
  assert.match(R.guide({ version: "v1", live: true, at: 0, path: ["own", "base"], site: "RefArch", left: ["cartridge/static"] }), /own:base/);
});
test("notes and ticks: only the one thing changes", () => {
  const n = (id, text) => ({ id, path: "a/x.js", line: 1, s: "x", text }), start = { other: { notes: [n("z", "z")], seen: {} }, bm: { notes: [n("1", "one")], seen: { p: { "a/x.js": "s1" } } } }, copy = JSON.stringify(start);
  let s = R.change(start, "bm", { note: n("2", "two") }); eq(s.bm.notes.map((x) => x.text), ["one", "two"]); eq(s.other, start.other); assert.equal(JSON.stringify(start), copy, "what was there isn't touched");
  s = R.change(s, "bm", { note: n("1", "uno") }); eq(s.bm.notes.map((x) => x.text), ["uno", "two"]); s = R.change(s, "bm", { drop: "2" }); eq(s.bm.notes.map((x) => x.id), ["1"]);
  s = R.change(s, "bm", { tick: { pair: "p", path: "b/y.js", sig: "s2" } }); eq(s.bm.seen, { p: { "a/x.js": "s1", "b/y.js": "s2" } }); s = R.change(s, "bm", { tick: { pair: "p", path: "a/x.js", sig: "" } }); eq(s.bm.seen, { p: { "b/y.js": "s2" } });
  s = R.change(R.change(s, "bm", { tick: { pair: "p", path: "b/y.js", sig: "" } }), "bm", { drop: "1" }); assert.ok(!("bm" in s), "nothing is left of a BM without any"); eq(R.change(undefined, "bm", { drop: "1" }), {});
  for (let i = 0; i < 20; i++) s = R.change(s, "bm", { tick: { pair: "q" + i, path: "a", sig: "s" } }); eq([Object.keys(s.bm.seen).length, Object.keys(s.bm.seen)[14]], [15, "q19"]);
});
