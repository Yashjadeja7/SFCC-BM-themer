/* Tests for Product images (labs/images-lib.js). No browser, no dependencies:
   node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), zlib = require("node:zlib");
const window = {};
const ctx = vm.createContext({ window, URL, TextEncoder });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "labs", "images-lib.js"), "utf8"), ctx, { filename: "images-lib.js" });
const I = window.SFCCLABS.images;
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m || "not the same");

/* ---------- the sheet ---------- */
test("a file that was there is believed for half an hour", () => {
  const T = 1e12, kept = { "/a.jpg": T, "/b.jpg": T - 29 * 60e3, "/c.jpg": T - 30 * 60e3, "/d.jpg": T + 1, "/e.jpg": "x" };
  eq(I.recent(kept, T), { "/a.jpg": T, "/b.jpg": T - 29 * 60e3 }); eq(I.recent(undefined, T), {});
});
const img = (n, host) => ({ abs_url: "https://" + (host || "static.example") + "/on/demandware.static/-/Sites-cat/default/images/" + n + ".jpg", dis_base_url: "https://" + (host || "static.example") + "/dw/image/v2/X/on/demandware.static/-/Sites-cat/default/images/" + n + ".jpg" });
const product = (id, groups, o) => Object.assign({ id, name: { default: "Product " + id }, type: { item: true }, image_groups: groups }, o);

test("a product's images", () => {
  const p = I.product(product("1", [{ view_type: "large", images: [img("a"), img("b")] }, { view_type: "small", images: [img("a")] }, { view_type: "large", images: [img("c")], variation_attributes: [{}] }]), "https://bm.example");
  eq([p.id, p.name, p.views, p.n], ["1", "Product 1", { large: 2, small: 1 }, 2]);
  assert.equal(p.file, "https://bm.example/on/demandware.static/-/Sites-cat/default/images/a.jpg", "asked from BM itself");
  assert.equal(p.path, "images/a.jpg");
  assert.equal(I.product(product("6", [{ view_type: "large", images: [{ abs_url: "https://x.example/on/demandware.static/-/Sites-cat/default/dw1a2b3c4d/images/large/a%20b.jpg" }] }]), "").path, "images/large/a b.jpg");
  assert.equal(I.product(product("7", [{ view_type: "large", images: [{ abs_url: "https://x.example/on/demandware.static/-/Sites-cat/default/v0123456789abcdef0123//images/a.jpg" }] }]), "").path, "images/a.jpg");
  assert.match(p.small, /^https:\/\/static\.example\/dw\/image\/v2\/.*\?sw=320&q=80$/);
  eq([I.product(product("2"), "https://bm.example").n, I.product(product("2"), "https://bm.example").file], [0, ""]);
  assert.equal(I.product(product("3", [], { type: { variant: true } }), ""), null, "variants show their master's");
  assert.equal(I.product(product("4", [{ view_type: "large", images: [{ abs_url: "https://cdn.example/x.jpg" }] }]), "https://bm.example").file, "https://cdn.example/x.jpg");
  assert.equal(I.product(product("5", [{ view_type: "large", images: [{ abs_url: "javascript:alert(1)" }] }]), "https://bm.example").file, "");
});

test("sorting out what's missing", () => {
  const list = [product("1", [{ view_type: "large", images: [img("a"), img("b")] }]), product("2"), product("3", [{ view_type: "large", images: [img("c")] }, { view_type: "swatch", images: [img("s")] }])].map((x) => I.product(x, "https://bm.example"));
  const ids = (what, view) => I.pick(list, what, view, new Set(["3"]), "").map((p) => p.id);
  eq([ids("none", ""), ids("gone", ""), ids("one", ""), ids("all", "")], [["2"], ["3"], ["3"], ["1", "2", "3"]]);
  eq(ids("none", "swatch"), ["1", "2"]);
  eq(I.viewTypes(list), ["large", "swatch"]);
  eq(I.pick(list, "all", "", new Set(), "product 3").map((p) => p.id), ["3"]);
});

test("who else shows a file, and where files usually go", () => {
  const O = "https://bm.example", list = [product("1", [{ view_type: "large", images: [img("large/a"), img("large/b")] }]), product("2", [{ view_type: "large", images: [img("large/a")] }]), product("3", [{ view_type: "large", images: [img("other/c")] }, { view_type: "swatch", images: [img("sw/a")] }])].map((h) => I.product(h, O));
  assert.equal(I.usedBy(list, "images/large/a.jpg", "1"), 1);
  assert.equal(I.usedBy(list, "images/large/b.jpg", "1"), 0);
  eq([I.usualFolder(list, "large"), I.usualFolder(list, "swatch"), I.usualFolder(list, "zoom")], ["images/large", "images/sw", ""]);
});

/* ---------- BM's image manager ---------- */
const O = "https://bm.example", at = (n) => "https:\\/\\/bm.example\\/on\\/demandware.store\\/Sites-Site\\/default\\/ViewImageManager-" + n + "?ProductUUID\\x3dabc\\x26csrf_token\\x3dT%3d";
const page = (o) => `<script>Ext.dw.ImageResources = { internalPreviewPath: '${o && o.base || "https://bm.example/on/demandware.static/-/Sites-cat/default/v1700000000000//"}' };
Ext.dw.ImageManagerResources = { title:'It\\'s images',\nfolderURL:'${at("BrowseJSON")}',\nimageSpecURL:'${at("ProductImageSpecificationJSON")}',\nupdateImageSpecURL:'${at("UpdateProductImageSpecificationJSON")}',\nuploadUrl:'${o && o.upload || at("UploadFilesJSON")}',\nwritePermission: ${o && o.no ? "false" : "true"} };</script>`;
test("an address that no cache knows yet", () => {
  const v = "v" + "0".repeat(37) + "3e8", to = "https://x.example/on/demandware.static/-/Sites-cat/default/" + v + "/images/a.jpg";
  eq(["v17ab5d0e3a3e082ec1d6//", "dw1a2b3c4d/", ""].map((x) => I.dated("https://x.example/on/demandware.static/-/Sites-cat/default/" + x + "images/a.jpg", 1000)), [to, to, to]);
  assert.equal(I.dated("https://x.example/dw/image/v2/X/on/demandware.static/-/Sites-cat/default/v0123456789abcdef/images/default/a.jpg?sw=320&q=80", 1000), "https://x.example/dw/image/v2/X/on/demandware.static/-/Sites-cat/default/" + v + "/images/default/a.jpg?sw=320&q=80");
  assert.equal(I.dated("https://img.example/a.jpg", 1000), "https://img.example/a.jpg");
});
test("which product a file is for", () => {
  const list = ["7010001", "701000", "SKU-12/A", "12", "a-1", "A_1", "Sommer Hut"].map((id) => ({ id })), of = I.matcher(list), id = (p) => (of(p) || {}).id || null;
  eq(["7010001.jpg", "7010001_front.jpg", "front-7010001-2.PNG", "hat7010001.jpg", "701000 back.jpg"].map(id), ["7010001", "7010001", "7010001", null, "701000"]);
  eq(["sku_12_a_1.jpg", "sommer-hut.jpg", "SKU 12.jpg"].map(id), ["SKU-12/A", "Sommer Hut", null], "however the ID's signs are written; the longest ID wins");
  eq(["front-12.jpg", "12.jpg"].map(id), [null, "12"], "a short ID has to be the whole name");
  eq(id("a-1.jpg"), null, "two products could be meant");
  eq(["all/7010001/front.jpg", "SKU-12_A/701000.jpg", "new/front.jpg"].map(id), ["7010001", "SKU-12/A", null], "a folder named after a product, as in our ZIPs");
  eq(I.usualView([{ views: { large: 1 } }, { views: { large: 2, swatch: 1 } }]), "large");
});
test("where BM's image manager reads and saves", () => {
  const m = I.manager(page(), O);
  assert.equal(m.spec, "https://bm.example/on/demandware.store/Sites-Site/default/ViewImageManager-ProductImageSpecificationJSON?ProductUUID=abc&csrf_token=T%3d");
  assert.match(m.save, /ViewImageManager-UpdateProductImageSpecificationJSON\?/);
  assert.match(m.upload, /ViewImageManager-UploadFilesJSON\?/);
  assert.equal(m.base, "https://bm.example/on/demandware.static/-/Sites-cat/default/v1700000000000//");
  assert.equal(m.write, true);
  assert.equal(I.manager(page({ no: 1 }), O).write, false);
  assert.equal(I.manager(page({ base: "https://cdn.example/img/" }), O).base, "", "kept on another server");
  assert.equal(I.manager(page({ upload: "https://evil.example/ViewImageManager-UploadFilesJSON" }), O).upload, "", "never send a file elsewhere");
  assert.equal(I.manager("<p>Please sign in</p>", O), null);
});

test("BM's answers", () => {
  eq([I.answer("{success: true}\n"), I.answer('{"a": [1, "x: y"]}'), I.answer("\n{\nsuccess: true,\nresult: {\nimageStatistic:\n\n\"4 images configured. View type(s): 'large'\"\n}\n}")],
    [{ success: true }, { a: [1, "x: y"] }, { success: true, result: { imageStatistic: "4 images configured. View type(s): 'large'" } }]);
  eq(I.answer("{success: false, errors: {'file': 'It\\'s \\x22too big\\x22'}}"), { success: false, errors: { file: "It's \"too big\"" } });
  eq([I.answer("<html>Please sign in</html>"), I.answer(""), I.answer("{a: alert(1)}")], [null, null, null], "never run as a script");
});
const im = (p) => ({ path: p, alt: {}, title: {}, nodeType: "image" });
const spec = () => ({ usedAttributes: ["color"], availableAttributes: [], id: "x", nodeType: "imagespec", version: "7", children: [{ id: "m", text: "Product", nodeType: "master",
  views: [{ id: "large", text: "View Type 'large'", variants: [], nodeType: "imagegroup", children: [im("images/a.jpg"), im("images/b.jpg")] }, { id: "swatch", text: "", variants: [], nodeType: "imagegroup" }],
  children: [{ id: "c1", text: "Red", valueId: "red", nodeType: "variationvalue", children: [], views: [{ id: "large", variants: [], nodeType: "imagegroup", children: [im("images/red.jpg")] }] }] }] });
test("a product's image list as BM keeps it", () => {
  const s = spec(), l = I.levels(s);
  eq(l.map((x) => [x.name, x.views.map((v) => v.children.length)]), [["", [2, 0]], ["Red", [1]]]);
  assert.ok(I.isSpec(s));
  for (const bad of [null, {}, { children: [] }, { children: [{ views: [{ id: "large", children: [{}] }] }] }, { error: "no" }]) assert.equal(I.isSpec(bad), false);
  const t = spec(); assert.ok(I.sameLayout(s, t));
  I.levels(t)[1].views[0].children.push(I.image("images/red-2.jpg"));
  assert.ok(!I.sameLayout(s, t), "added");
  eq(t.children[0].children[0].views[0].children[1], im("images/red-2.jpg"), "in the list itself, so it can be sent back whole");
  const u = spec(); I.levels(u)[0].views[0].children.reverse();
  assert.ok(!I.sameLayout(s, u), "another order");
});

/* ---------- files ---------- */
test("file names that survive a URL", async () => {
  eq([["Hüt (front) 1.JPG", "image/jpeg"], ["a.png", "image/webp"], ["  .x", "image/png"], ["photo", "image/jpeg"], ["a.b.jpeg", "image/jpeg"], ["数.png", "image/png"]].map(([n, t]) => I.fileName(n, t)),
    ["Hut_front_1.jpg", "a.webp", "image.png", "photo.jpg", "a.b.jpeg", "image.png"]);
  const has = (...l) => async (n) => l.includes(n);
  assert.equal(await I.freeName("a.jpg", has()), "a.jpg");
  assert.equal(await I.freeName("a.jpg", has("a.jpg", "a-2.jpg")), "a-3.jpg");
  assert.equal(await I.freeName("a-2.jpg", has("a-2.jpg")), "a-3.jpg");
  eq([I.folderOf("images/large/a.jpg"), I.folderOf("a.jpg"), I.nameOf("images/a.jpg"), I.join("", "a.jpg"), I.join("x", "a.jpg")], ["images/large", "", "a.jpg", "a.jpg", "x/a.jpg"]);
  eq([900, 45600, 1234567, 23456789].map((n) => I.size(n)), ["900 B", "46 KB", "1.2 MB", "23 MB"]);
});

/* ---------- editing ---------- */
test("cut away the background", () => {
  const w = 10, h = 8, d = new Uint8ClampedArray(w * h * 4).fill(255), set = (x, y, c) => d.set(c, (y * w + x) * 4);
  eq(I.trimBox(d, w, h), { x: 0, y: 0, w, h }, "nothing but background");
  set(3, 2, [200, 0, 0, 255]); set(6, 5, [0, 0, 0, 255]); set(1, 1, [250, 250, 250, 255]);
  eq(I.trimBox(d, w, h), { x: 3, y: 2, w: 4, h: 4 }, "nearly white is white");
  const e = new Uint8ClampedArray(w * h * 4); e.set([9, 9, 9, 255], (4 * w + 4) * 4);
  eq(I.trimBox(e, w, h), { x: 4, y: 4, w: 1, h: 1 }, "see-through");
});
test("size, shape and dragging", () => {
  eq(I.outcome({ w: 1000, h: 500 }, true, 0), { w: 1000, h: 1000, dx: 0, dy: 250, dw: 1000, dh: 500 });
  eq(I.outcome({ w: 1000, h: 500 }, false, 400), { w: 400, h: 200, dx: 0, dy: 0, dw: 400, dh: 200 });
  eq(I.outcome({ w: 100, h: 50 }, false, 400), { w: 100, h: 50, dx: 0, dy: 0, dw: 100, dh: 50 }, "never larger than it was");
  eq(I.outcome({ w: 800, h: 400 }, true, 0, 0.1), { w: 1000, h: 1000, dx: 100, dy: 300, dw: 800, dh: 400 }, "a margin all round");
  eq(I.outcome({ w: 800, h: 400 }, false, 500, 0.1), { w: 500, h: 300, dx: 50, dy: 50, dw: 400, dh: 200 });
  eq(I.shapeCut({ x: 0, y: 0, w: 200, h: 100 }, 1), { x: 50, y: 0, w: 100, h: 100 });
  const c = { x: 10, y: 10, w: 50, h: 50 };
  eq(I.dragCut(c, "move", 100, -100, 100, 100, 0), { x: 50, y: 0, w: 50, h: 50 });
  eq(I.dragCut(c, "nw", -30, 5, 100, 100, 0), { x: 0, y: 15, w: 60, h: 45 });
  eq(I.dragCut(c, "se", 10, 0, 100, 100, 1), { x: 10, y: 10, w: 60, h: 60 });
  for (const how of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) for (const r of [0, 1, 0.8, 16 / 9]) for (const [dx, dy] of [[500, 500], [-500, -500], [30, -20]]) {
    const o = I.dragCut(c, how, dx, dy, 100, 80, r);
    assert.ok(o.x >= -1e-9 && o.y >= -1e-9 && o.x + o.w <= 100 + 1e-9 && o.y + o.h <= 80 + 1e-9 && o.w > 0 && o.h > 0, how + " " + r);
    if (r) assert.ok(Math.abs(o.w / o.h - r) < 1e-6, how + " keeps its shape");
  }
});

/* ---------- ZIP ---------- */
test("a ZIP others can open", () => {
  const files = [{ name: "7010004/hat.jpg", bytes: new Uint8Array([1, 2, 3, 4, 5]) }, { name: "é.txt", bytes: new TextEncoder().encode("hello") }];
  const buf = Buffer.concat(I.zip(files, new Date(2026, 11, 23, 13, 14, 16)).map((p) => Buffer.from(p)));
  assert.equal(I.crc32(files[1].bytes), 0x3610a686);
  if (zlib.crc32) assert.equal(I.crc32(files[0].bytes), zlib.crc32(files[0].bytes));
  assert.equal(buf.readUInt32LE(0), 0x04034b50);
  const end = buf.length - 22; assert.equal(buf.readUInt32LE(end), 0x06054b50);
  assert.equal(buf.readUInt16LE(end + 10), 2);
  let o = buf.readUInt32LE(end + 16); assert.equal(o + buf.readUInt32LE(end + 12), end);
  for (const f of files) {
    assert.equal(buf.readUInt32LE(o), 0x02014b50);
    const n = buf.readUInt16LE(o + 28), size = buf.readUInt32LE(o + 24), local = buf.readUInt32LE(o + 42);
    assert.equal(buf.subarray(o + 46, o + 46 + n).toString("utf8"), f.name);
    assert.deepEqual([...buf.subarray(local + 30 + n, local + 30 + n + size)], [...f.bytes]);
    o += 46 + n;
  }
});

test("The list of products fits in memory and comes back as it was", () => {
  const at = (view, n) => ({ abs_url: "https://demo.example/on/demandware.static/-/Sites-m/default/dw0a1b2c3d/images/" + view + "/P" + n + ".jpg", dis_base_url: "https://demo.example/dw/image/v2/AAAA/on/demandware.static/-/Sites-m/default/dw0a1b2c3d/images/" + view + "/P" + n + ".jpg" });
  const list = Array.from({ length: 300 }, (_, n) => I.product({ id: "P" + n, name: { default: "Product " + n }, image_groups: ["large", "medium", "small"].map((v) => ({ view_type: v, images: [at(v, n), at(v, n + "_1")] })) }, "https://demo.example"));
  list.push(I.product({ id: "none", name: "No image" }, "https://demo.example"), I.product({ id: "one", name: "Only one", image: at("large", "ö 1") }, "https://demo.example"),
    I.product({ id: "away", name: "Elsewhere", image_groups: [{ view_type: "large", images: [{ abs_url: "https://pics.example/a.jpg" }] }] }, "https://demo.example"));
  const small = JSON.stringify(I.pack(list));
  assert.deepEqual(JSON.parse(JSON.stringify(I.unpack(JSON.parse(small)))), JSON.parse(JSON.stringify(list)));
  assert.ok(small.length < JSON.stringify(list).length / 4, "a quarter of the size at most");
});
