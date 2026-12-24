/* Tests for reading code (labs/syntax-lib.js).
   No browser, no dependencies: node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const window = {}, ctx = vm.createContext({ window });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "syntax-lib.js"), "utf8"), ctx, { filename: "syntax-lib.js" });
const S = window.SFCCLABS.syntax, plain = (x) => JSON.parse(JSON.stringify(x)), eq = (a, b, ...m) => assert.deepEqual(plain(a), b, ...m);
const paint = (s, lang) => plain(S.paint(s.split("\n"), lang)), kinds = (s, lang) => paint(s, lang).map((l) => l.filter((p) => p[0]).map((p) => p[0] + ":" + p[1]));

test("colouring never changes the text", () => {
  const all = { js: "var a = 'x\\'y' / 2 / 3; // c\n/* open\nstill */ var re = /[/]\\/x/g.test(s) ? `a\nb${c}` : 0x1F;\nfoo('unclosed\n`\\`` + 1", html: "<div class=\"a ${b ? \"x\" : 'y'}\"\n  id='z'>\n<iscomment>\n x </iscomment> ${pdict.a} <isscript>\nvar a = \"</b>\"; /* c\n */</isscript><!-- a\n --> a < b <br/>", css: "/* a\n */ .b:hover { color: #fff; $x: 1px; margin: -.5em }\n@media (min-width: 10px) {}", json: "{ \"a\": [1, -2.5, true, \"b\\\"c\"] }", props: "# c\nkey.a=Value = more\nno value", "": "any < thing" };
  Object.entries(all).forEach(([lang, s]) => assert.equal(paint(s, lang).map((l) => l.map((p) => p[1]).join("")).join("\n"), s, lang));
  for (const f of ["syntax-lib.js", "code.js", "search.js"]) { const s = fs.readFileSync(path.join(__dirname, "..", "labs", f), "utf8").replace(/\r\n/g, "\n"); assert.equal(paint(s, "js").map((l) => l.map((p) => p[1]).join("")).join("\n"), s, f); }
});
test("JavaScript", () => {
  eq(kinds("var x = getIt(1); // why", "js"), [["k:var", "f:getIt", "n:1", "c:// why"]]);
  eq(kinds("/* a\nb */ return null;", "js"), [["c:/* a"], ["c:b */", "k:return", "v:null"]]);
  eq(kinds("a = b / 2 / c; d = /x\\/y/i;", "js")[0], ["n:2", "r:/x\\/y/i"]);
  eq(kinds("this.class = x.new;", "js")[0], ["k:this"], "after a dot it's only a name");
  eq(kinds("s = `one\ntwo` + 3;", "js"), [["s:`one"], ["s:two`", "n:3"]]);
});
test("templates", () => {
  eq(kinds('<isif condition="${a == "b"}">', "html")[0], ["t:<isif", "a:condition", 's:"', "t:${", 's:"b"', "t:}", 's:"', "t:>"]);
  eq(kinds("<isscript>\nvar a = 1;\n</isscript>", "html"), [["t:<isscript>"], ["k:var", "n:1"], ["t:</isscript>"]]);
  eq(kinds("<iscomment> <b>\n</b> </iscomment>x", "html"), [["c:<iscomment> <b>"], ["c:</b> </iscomment>"]]);
});
test("what's in a file", () => {
  const js = "'use strict';\nvar server = require('server');\n// function no() {}\nserver.get('Show', server.middleware.https, function (req, res, next) {\n    next();\n});\nserver.append('Add', function () {});\nfunction getIt(a) {\n}\nvar b = function () {};\nconst c = (x) => x;\nexports.d = function () {};\nmodule.exports = {\n    e: function () {},\n    getIt: getIt\n};\nclass F {\n    g(x) {\n        if (x) {\n        }\n    }\n}";
  eq(S.outline(js, "js").map((x) => [x.name, x.kind, x.line]), [["Show", "route", 4], ["Add", "route", 7], ["getIt", "fn", 8], ["b", "fn", 10], ["c", "fn", 11], ["d", "fn", 12], ["e", "fn", 14], ["F", "class", 17], ["g", "fn", 18]]);
  eq(S.outline(js, "js").map((x) => [x.from, x.end]), [[3, 6], [7, 7], [8, 9], [10, 10], [11, 11], [12, 12], [14, 14], [17, 22], [18, 21]]);
  eq([3, 5, 6, 13, 17, 19, 22].map((n) => (S.around(S.outline(js, "js"), n) || { name: null }).name), ["Show", "Show", "Show", null, "F", "g", "F"]);
  eq(S.outline('<isdecorate template="common/layout/page">\n<isinclude url="${URLUtils.url(\'Cart-MiniCart\')}" />\n<isslot id="top" context="global" />', "html").map((x) => [x.name, x.sub]), [["common/layout/page", "the page around it"], ["Cart-MiniCart", "asked for separately"], ["top", "content slot"]]);
});
test("where a name comes from", () => {
  const js = "var totals = require('*/cartridge/scripts/cart/totals');\nvar pick = require('./pick').pick;\nconst { a, b: c } = require('~/cartridge/x');\nvar sum = 0;\n\n/**\n * Adds up the lines\n * of a basket\n * @param {dw.order.Basket} basket - the basket\n * @returns {Object} totals\n */\nfunction getTotals(basket) {\n    return totals.getTotals(basket);\n}\nmodule.exports.other = getTotals;";
  assert.equal(S.define(js, "getTotals"), 12); assert.equal(S.define(js, "sum"), 4); assert.equal(S.define(js, "sum", "js", true), 0); assert.equal(S.define(js, "other", "js", true), 15); assert.equal(S.define(js, "basket"), 12); assert.equal(S.define(js, "nothing"), 0);
  eq(S.required(js, "totals"), { id: "*/cartridge/scripts/cart/totals", name: "" }); eq(S.required(js, "pick"), { id: "./pick", name: "pick" }); eq(S.required(js, "c"), { id: "~/cartridge/x", name: "b" }); assert.equal(S.required(js, "sum"), null);
  eq(S.wordAt("    return totals.getTotals(basket);", 20), { word: "getTotals", from: 18, of: "totals" }); assert.equal(S.wordAt("  = ", 2), null);
  eq(S.about(js, 12), { says: "Adds up the lines of a basket", params: [["basket", "dw.order.Basket", "the basket"]], returns: "Object: totals" }); assert.equal(S.about(js, 4), null);
  eq(S.about("// one\n// two\nfunction a() {}", 3), { says: "one two", params: [], returns: "" });
});
test("searching", () => {
  const t = "getTotals(a);\nvar gettotals = getTotals2;\nx", at = (q, o) => S.hits(t, S.seek(q, o).re).map((h) => h.line + ":" + h.at);
  eq(at("getTotals"), ["1:0", "2:4", "2:16"]); eq(at("getTotals", { cased: true }), ["1:0", "2:16"]); eq(at("getTotals", { cased: true, word: true }), ["1:0"]); eq(at("get\\w+\\(", { re: true }), ["1:0"]); eq(at("(a)"), ["1:9"], "without a pattern, signs are only signs");
  assert.match(S.seek("(", { re: true }).bad, /isn't complete/); assert.match(S.seek("a*", { re: true }).bad, /everywhere/); assert.equal(S.seek("").bad, "");
  const many = S.hits("a a a a", /a/g, 3); assert.equal(many.length, 3); assert.equal(many.more, true);
});
test("which words of a line changed", () => {
  const a = "        var price = line.adjustedPrice;", b = "        var price = line.product.priceModel.price;", r = S.inside(a, b);
  assert.equal(r[0].map(([x, y]) => a.slice(x, y)).join("|"), "adjustedPrice"); assert.equal(r[1].map(([x, y]) => b.slice(x, y)).join("|"), "product.priceModel.price");
  assert.equal(S.inside("return a;", "<div class='x'>"), null);
  eq([...S.pairs([{ is: " " }, { is: "-" }, { is: "-" }, { is: "+" }, { is: " " }, { is: "+" }])], [[1, 3], [3, 1]]);
});
test("comments and texts over several lines", () => {
  const off = (s) => plain(S.commented(S.linesOf(s))).map((x) => x ? "c" : ".").join("");
  assert.equal(off("var re = /[/*]/;\nvar a = 1;\nvar g = 'a/*b';\nfunction b() {}"), "...."); assert.equal(off("/* one\n two */\nvar a; /* x\n y */ var b;\n// c\n  * d"), "cc..c."); assert.equal(off("var s = `\n/* not one\n// this neither\n`;\nvar a;"), ".....");
  assert.equal(off("a = `x ${b /* in here\n still */ + `y`} z`;\n/* c */"), "..c"); assert.equal(off("/*\n" + "x".repeat(4000) + "\nvar a;"), "cc.");
  const inks = (s) => plain(S.paint(S.linesOf(s), "js")).map((l) => l.map(([k, t]) => k + ":" + t).join("|")); assert.deepEqual(inks("`a ${f({ b: 1 })} c`; d"), ["s:`a |t:${|f:f|:({ b: |n:1|: })|t:}|s: c`|:; d"]); assert.deepEqual(inks("`a\n${x}\nb` / 2"), ["s:`a", "t:${|:x|t:}", "s:b`|: / |n:2"]);
});
test("the definition that belongs to this place", () => {
  const T = "var pid = 0;\nfunction one(pid) {\n    return pid;\n}\nfunction two() {\n    var pid = 2;\n    each(function (x) {\n        return pid + x;\n    });\n}\nfunction three() {\n    return pid + x;\n}\nvar four = (x) => {\n    return x;\n};\nserver.get('A', function (req, res, next) {\n    var a = req.b;\n    next();\n});\nserver.get('B', function (req, res, next) {\n    var a = req.c;\n    next(a);\n});";
  const at = (w, n) => S.define(T, w, "js", false, n); assert.equal(at("pid", 3), 2); assert.equal(at("pid", 8), 6); assert.equal(at("pid", 12), 1); assert.equal(at("x", 8), 7); assert.equal(at("x", 15), 14); assert.equal(at("a", 23), 22); assert.equal(at("req", 22), 21); assert.equal(at("two", 3), 5); assert.equal(at("one", 2), 2); assert.equal(S.define(T, "pid", "js"), 1);
});
test("older controllers in the outline, and where a bracket closes", () => {
  assert.deepEqual(plain(S.outline("function show() {\n}\nexports.Show = guard.ensure(['get'], show);\nserver.get(\n    'Begin',\n    x\n);", "js")).map((x) => [x.name, x.kind, x.line, x.end]), [["show", "fn", 1, 2], ["Show", "route", 3, 3], ["Begin", "route", 4, 7]]);
  const L = S.linesOf("a(')', // )\n  [`}${ {} }`],\n  { b: /[)]/ }\n); c()"); assert.equal(S.closes(L, 0), 3); assert.equal(S.closes(["a("], 0), -1);
  assert.deepEqual(plain(S.required("var a = require('x'), b = require('y').z;\nvar { c, d: e } = require('w');", "b")), { id: "y", name: "z" }); assert.deepEqual(plain(S.required("var { c, d: e } = require('w');", "e")), { id: "w", name: "d" }); assert.equal(S.required("{".repeat(20000), "a"), null);
});
