/* Tests for Pages (labs/pages-lib.js). No browser, no dependencies:
   node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const window = {};
const ctx = vm.createContext({ window });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "pages-lib.js"), "utf8"), ctx, { filename: "pages-lib.js" });
const P = window.SFCCLABS.pages;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m || "not the same");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = ([id, region], i) => `<content-link content-id="${id}" type="page.storePage.${region || "main"}"><position>${i + 1}.0</position></content-link>`;
const page = (id, name, parts, o = {}) => `<content content-id="${id}"><display-name xml:lang="x-default">${esc(name)}</display-name><online-flag>${o.off ? "false" : "true"}</online-flag>${o.on ? `<online-flag site-id="RefArch">${o.on}</online-flag>` : ""}` +
  `<type>page.storePage</type><config>${esc(JSON.stringify(o.config || {}))}</config>${o.more || ""}<content-links>${parts.map((p) => link([].concat(p), parts.indexOf(p))).join("")}</content-links></content>`;
const part = (id, type, data, links = [], more = "") => `<content content-id="${id}"><type>component.commerce_assets.${type}</type><data xml:lang="x-default">${esc(JSON.stringify(data))}</data>${more}${links.length ? `<content-links>${links.map(link).join("")}</content-links>` : ""}</content>`;
const file = (body) => `<?xml version="1.0" encoding="UTF-8"?>\n<library xmlns="http://www.demandware.com/xml/impex/library/2006-10-31" library-id="RefArchShared">\n<folder folder-id="summer"><display-name xml:lang="x-default">Summer &amp; sun</display-name></folder><folder folder-id="empty"/>${body}</library>`;
const NOW = Date.parse("2026-06-15T12:00:00Z"), DAY = 864e5, day = (n) => new Date(NOW + n * DAY).toISOString();
const look = (body, site) => P.look(P.parse(file(body)), NOW, site || "RefArch");
const names = (l) => l.map((x) => x.id);

test("a page with its components, pictures and words, in order", () => {
  const w = look(page("home", "Home & more", ["b", "a"], { more: '<folder-links><classification-link folder-id="summer"/></folder-links>' }) +
    part("a", "editorialRichText", { richText: '<h2>Hello &amp; welcome</h2><p>All <b>new</b></p><img src="images/in.jpg?$staticlink$"/>' }) +
    part("b", "mainBanner", { heading: "Summer sale", image: { image: { path: "/images/hero.jpg" }, focalPoint: { x: .5 } }, size: "large", link: "https://example.com/x" }, [["c", "inner"]]) +
    part("c", "button", { label: "Shop" }));
  const s = w.by.get("home");
  assert.equal(s.name, "Home & more"); assert.equal(s.type, "Store page"); assert.equal(s.title, "Summer sale");
  eq(s.parts.map((p) => [p.it.id, p.deep, p.region]), [["b", 1, "main"], ["c", 2, "inner"], ["a", 1, "main"]]);
  eq(s.pics, ["images/hero.jpg", "images/in.jpg"]);
  eq(s.words, ["Summer sale", "Shop", "Hello & welcome", "All new"]);
  eq(s.folders, ["Summer & sun"]);
  assert.equal(P.typeName("component.commerce_assets.editorialRichText"), "Editorial rich text");
});

test("shown, not shown, not yet, no longer", () => {
  const rule = (a, b, more) => ({ visibility: [Object.assign({ schedule: { valid_from: a, valid_to: b } }, more)] });
  const w = look(page("on", "On", []) + page("off", "Off", [], { off: 1 }) + page("site", "Only here", [], { off: 1, on: "true" }) + page("soon", "Soon", [], { config: rule(day(1), day(3)) }) +
    page("ended", "Ended", [], { config: rule(day(-3), day(-1)) }) + page("some", "Some", [], { config: rule(undefined, undefined, { customer_group_ids: ["VIP"] }) }) +
    page("two", "Two", [], { config: { visibility: [rule(day(-3), day(-1)).visibility[0], rule(day(-1), day(1)).visibility[0]] } }) + page("hid", "Hidden", [], { more: '<visibility-mode xml:lang="x-default">invisible</visibility-mode>' }) + page("odd", "Odd", [], { more: "<config>{oops</config>" }));
  eq(["on", "off", "site", "soon", "ended", "some", "two", "hid", "odd"].map((id) => w.by.get(id).state), ["on", "off", "on", "soon", "ended", "on", "on", "off", "on"]);
  assert.equal(w.by.get("some").some, true); assert.equal(w.by.get("on").some, false); assert.equal(w.by.get("two").to, NOW + DAY);
  assert.equal(look(page("site", "x", [], { off: 1, on: "true" }), "Other").by.get("site").state, "off");
});

test("what links to it, and what nothing links to", () => {
  const w = look(page("home", "Home", ["a", "b", "c"]) + page("about", "About", []) + page("terms", "Terms", []) + page("lost", "Lost", []) + page("plp", "List", [], { more: '<content-object-assignments><content-object-assignment object-id="mens" object-type="category"/></content-object-assignments>' }) +
    page("dyn", "Dynamic", [], { more: "<aspect-type>plp</aspect-type>" }) +
    part("a", "richText", { text: `<a href="$url('Page-Show','cid','about')$">About</a>` }) + part("b", "tile", { page: "terms" }) + part("c", "assetTile", { asset: "footer" }) +
    '<content content-id="footer"><display-name xml:lang="x-default">Footer</display-name><online-flag>true</online-flag><custom-attributes><custom-attribute attribute-id="body" xml:lang="x-default">&lt;p&gt;Call us &amp;amp; ask&lt;/p&gt;</custom-attribute></custom-attributes></content>');
  eq(w.by.get("about").back, ["home"]); eq(w.by.get("terms").back, ["home"]);
  eq(names(w.list.filter((s) => s.kind === "page" && s.alone)), ["home", "lost"]);
  eq(w.by.get("plp").cats, [{ id: "mens", type: "category" }]);
  assert.equal(w.by.get("footer").kind, "content"); eq(w.by.get("footer").words, ["Call us & ask"]); eq(w.by.get("footer").on, ["home"]);
});

test("content blocks and pictures say which pages they're on", () => {
  const block = part("shared", "x", { image: { path: "images/a.jpg" } }).replace("component.commerce_assets.x", "fragment.banner");
  const w = look(page("one", "One", ["shared"]) + page("two", "Two", ["wrap"]) + part("wrap", "grid", {}, [["shared", "inner"]]) + block + part("orphan", "tile", { image: { path: "images/b.jpg" } }));
  assert.equal(w.by.get("shared").kind, "block"); eq(w.by.get("shared").on, ["one", "two"]);
  eq(w.pics.get("images/a.jpg").on.slice().sort(), ["one", "shared", "two"]);
  eq(P.unused(["images/A.jpg", "images/c.png", "docs/x.pdf"], w.pics), ["images/c.png"]);
  assert.equal(P.picture("https://shop.example.com/on/demandware.static/-/Library-Sites-X/default/dw12345678/images/a%20b.jpg?sw=2"), "images/a b.jpg");
  assert.equal(P.picture("https://cdn.example.com/a.jpg"), "https://cdn.example.com/a.jpg");
});

test("copies: the same content under other IDs", () => {
  const body = (p) => part(p + 1, "banner", { heading: "A" }) + part(p + 2, "text", { text: "B b" }) + part(p + 3, "text", { text: "C c" });
  const w = look(page("sale", "Sale", ["s1", "s2", "s3"]) + body("s") + page("sale-2", "Sale copy", ["t1", "t2", "t3", "t4"]) + body("t") + part("t4", "text", { text: "D d" }) + page("other", "Other", ["o1"]) + part("o1", "banner", { heading: "A" }));
  eq(w.by.get("sale").copies, [{ id: "sale-2", share: .75 }]); eq(w.by.get("sale-2").copies.map((c) => c.id), ["sale"]); eq(w.by.get("other").copies, []);
});

test("empty pages, circles and links to nothing", () => {
  const w = look(page("e", "Empty", ["g"]) + part("g", "grid", {}) + page("r", "Round", ["x", "nope"]) + part("x", "grid", { t: "" }, [["y"]]) + part("y", "grid", { text: "hi there" }, [["x"]]));
  assert.equal(w.by.get("e").empty, true); assert.equal(w.by.get("r").empty, false); eq(w.by.get("r").parts.map((p) => p.it.id), ["x", "y"]);
});

test("finding a page by what it says", () => {
  const w = look(page("p1", "Landing 14", ["a"]) + part("a", "text", { text: "Free returns within thirty days of your order, whatever the reason may be" }) + page("p2", "Returns", []));
  eq(names(P.find(w.list, "returns")), ["p2", "p1"]); eq(names(P.find(w.list, "thirty landing")), ["p1"]);
  eq(P.where(w.by.get("p1"), "thirty"), ["Free returns within ", "thirty", " days of your order, whatever the reason may be"]);
  assert.equal(P.where(w.by.get("p2"), "returns"), null);
});

test("files that aren't a library, are cut off, or mark something as deleted", () => {
  assert.throws(() => P.parse("<catalog></catalog>"));
  assert.equal(P.isLibrary(file("")), true); assert.equal(P.isLibrary('<catalog xmlns="x">'), false);
  eq([...P.parse(file(page("a", "A", [])).replace("</library>", '<content content-id="b"><type>page.x')).items.keys()], ["a"]);
  eq([...P.parse(file('<content content-id="gone" mode="delete"/><content content-id="bare"/>')).items.keys()], ["bare"]);
  eq(P.order([{ path: "a/x.xml", at: 5 }, { path: "a/library.xml", at: 1 }, { path: "a/y.zip", at: 9 }]).map((f) => f.path), ["a/library.xml", "a/x.xml"]);
});

test("a big library reads in a moment", () => {
  let s = ""; for (let i = 0; i < 1500; i++) s += page("p" + i, "Page " + i, ["c" + i + "a", "c" + i + "b", "c" + i + "c"]) + ["a", "b", "c"].map((x) => part("c" + i + x, "text", { heading: "Title " + (i % 40) + x, text: "<p>" + "some words here ".repeat(30) + i + "</p>", image: { path: "/images/" + i + x + ".jpg" } })).join("");
  const xml = file(s), t = process.hrtime.bigint(), w = P.look(P.parse(xml), NOW, "RefArch"), ms = Number(process.hrtime.bigint() - t) / 1e6;
  assert.equal(w.list.length, 1500); assert.ok(ms < 4000, ms + " ms for " + xml.length);
  console.log("# " + Math.round(ms) + " ms for " + Math.round(xml.length / 1e6) + " MB");
});
